import type { CompletionRequest, CompletionResponse, ModelLoadConfig, RuntimeStats, TokenChunk } from '../domain/types.js';
import type { ILLMProvider } from '../ports/illm-provider.js';

export type LlamaCppModule = {
  getLlama: (options?: { gpu?: 'auto' | 'metal' | 'cuda' | false }) => Promise<{
    loadModel: (options: {
      modelPath: string;
      gpuLayers?: number;
    }) => Promise<{
      createContext: (options: { contextSize: number }) => Promise<{
        getSequence: () => {
          clearHistory: () => Promise<void>;
        };
      }>;
      createChatSession: (options: {
        contextSequence: unknown;
        systemPrompt?: string;
      }) => Promise<{
        prompt: (message: string, options?: {
          maxTokens?: number;
          temperature?: number;
          onTextChunk?: (chunk: string) => void;
        }) => Promise<string>;
      }>;
    }>;
  }>;
};

export interface LlamaCppProviderOptions {
  /** Override dynamic import (for tests) */
  importLlama?: () => Promise<LlamaCppModule>;
}

export class LlamaCppProvider implements ILLMProvider {
  private ready = false;
  private modelId = 'qwen3-4b-instruct';
  private totalInferences = 0;
  private chatSession: {
    prompt: (message: string, options?: {
      maxTokens?: number;
      temperature?: number;
      onTextChunk?: (chunk: string) => void;
    }) => Promise<string>;
  } | null = null;

  constructor(private readonly options: LlamaCppProviderOptions = {}) {}

  async load(config: ModelLoadConfig): Promise<void> {
    const importFn =
      this.options.importLlama ??
      (async (): Promise<LlamaCppModule> => {
        const mod = await import('node-llama-cpp');
        return mod as unknown as LlamaCppModule;
      });
    let llamaModule: LlamaCppModule;
    try {
      llamaModule = await importFn();
    } catch {
      throw new Error(
        'node-llama-cpp is not installed. Run: pnpm add node-llama-cpp --filter @cognilearn/ai-runtime',
      );
    }

    const llama = await llamaModule.getLlama({ gpu: 'auto' });
    const model = await llama.loadModel({
      modelPath: config.modelPath,
      gpuLayers: config.nGpuLayers ?? 0,
    });
    const context = await model.createContext({
      contextSize: config.contextSize ?? 8192,
    });
    const sequence = context.getSequence();
    await sequence.clearHistory();

    this.chatSession = await model.createChatSession({
      contextSequence: sequence,
      systemPrompt: 'You are a helpful offline tutor for CogniLearn OS.',
    });

    this.modelId = config.modelPath.split('/').pop() ?? this.modelId;
    this.ready = true;
  }

  isReady(): boolean {
    return this.ready;
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    if (!this.chatSession) {
      return { text: '', tokensUsed: 0, finishReason: 'error' };
    }

    this.totalInferences += 1;
    const userBlock = request.systemPrompt
      ? `[System]\n${request.systemPrompt}\n\n[User]\n${request.userMessage}`
      : request.userMessage;

    try {
      const text = await this.chatSession.prompt(userBlock, {
        maxTokens: request.maxTokens ?? 512,
        temperature: request.temperature ?? 0.7,
      });

      return {
        text: text.trim(),
        tokensUsed: Math.ceil(text.length / 4),
        finishReason: 'stop',
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { text: message, tokensUsed: 0, finishReason: 'error' };
    }
  }

  async *stream(request: CompletionRequest): AsyncIterable<TokenChunk> {
    const chunks: string[] = [];
    if (!this.chatSession) return;

    const userBlock = request.systemPrompt
      ? `[System]\n${request.systemPrompt}\n\n[User]\n${request.userMessage}`
      : request.userMessage;

    await this.chatSession.prompt(userBlock, {
      maxTokens: request.maxTokens ?? 512,
      temperature: request.temperature ?? 0.7,
      onTextChunk: (chunk) => chunks.push(chunk),
    });

    let index = 0;
    for (const chunk of chunks) {
      yield { token: chunk, index: index++ };
    }
  }

  async unload(): Promise<void> {
    this.chatSession = null;
    this.ready = false;
  }

  getStats(): RuntimeStats {
    return {
      modelLoaded: this.ready,
      modelId: this.modelId,
      totalInferences: this.totalInferences,
    };
  }
}

/** Returns true if node-llama-cpp can be resolved at runtime. */
export async function isLlamaCppAvailable(): Promise<boolean> {
  try {
    await import('node-llama-cpp');
    return true;
  } catch {
    return false;
  }
}
