import type { CompletionRequest, CompletionResponse, ModelLoadConfig, RuntimeStats, TokenChunk } from '@cognilearn/ai-runtime';
import { MockLLMProvider } from '@cognilearn/ai-runtime';
import type { ILLMProvider } from '@cognilearn/ai-runtime';

export interface NativeLlamaBridge {
  isAvailable(): Promise<boolean>;
  load(config: ModelLoadConfig): Promise<void>;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
  unload(): Promise<void>;
}

declare global {
  // Optional native module injected by future Expo module / JSI bridge.
  // eslint-disable-next-line no-var
  var __COGNILEARN_LLAMA_BRIDGE__: NativeLlamaBridge | undefined;
}

async function resolveNativeBridge(): Promise<NativeLlamaBridge | null> {
  if (typeof globalThis.__COGNILEARN_LLAMA_BRIDGE__ !== 'undefined') {
    return globalThis.__COGNILEARN_LLAMA_BRIDGE__;
  }
  return null;
}

/** React Native LLM provider: uses native llama bridge when present, otherwise MockLLM. */
export class ReactNativeLlamaProvider implements ILLMProvider {
  private readonly fallback = new MockLLMProvider();
  private bridge: NativeLlamaBridge | null = null;
  private ready = false;
  private modelId = 'mock';

  async load(config: ModelLoadConfig): Promise<void> {
    const bridge = await resolveNativeBridge();
    if (bridge && (await bridge.isAvailable())) {
      await bridge.load(config);
      this.bridge = bridge;
      this.modelId = config.modelPath;
      this.ready = true;
      return;
    }

    await this.fallback.load(config);
    this.bridge = null;
    this.modelId = 'mock';
    this.ready = true;
  }

  isReady(): boolean {
    return this.ready;
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    if (this.bridge) {
      return this.bridge.complete(request);
    }
    return this.fallback.complete(request);
  }

  async *stream(request: CompletionRequest): AsyncIterable<TokenChunk> {
    if (this.bridge) {
      const result = await this.bridge.complete(request);
      yield { token: result.text, index: 0 };
      return;
    }
    yield* this.fallback.stream(request);
  }

  async unload(): Promise<void> {
    if (this.bridge) {
      await this.bridge.unload();
    } else {
      await this.fallback.unload();
    }
    this.bridge = null;
    this.ready = false;
  }

  getStats(): RuntimeStats {
    if (this.bridge) {
      return { modelLoaded: this.ready, modelId: this.modelId, totalInferences: 0 };
    }
    return this.fallback.getStats();
  }
}

export function isReactNativeRuntime(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    (navigator as { product?: string }).product === 'ReactNative'
  );
}
