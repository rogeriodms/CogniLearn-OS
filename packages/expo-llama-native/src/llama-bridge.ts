import type {
  CompletionRequest,
  CompletionResponse,
  ModelLoadConfig,
} from '@cognilearn/ai-runtime';
import { MockLLMProvider } from '@cognilearn/ai-runtime';

import type { CogniLearnLlamaNativeModule } from './CogniLearnLlama.types.js';
import { getCogniLearnLlamaNativeModule } from './native-module.js';

export interface NativeLlamaBridge {
  isAvailable(): Promise<boolean>;
  load(config: ModelLoadConfig): Promise<void>;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
  unload(): Promise<void>;
}

export class ExpoLlamaNativeBridge implements NativeLlamaBridge {
  constructor(private readonly native: CogniLearnLlamaNativeModule) {}

  async isAvailable(): Promise<boolean> {
    return this.native.isAvailable();
  }

  async load(config: ModelLoadConfig): Promise<void> {
    await this.native.loadModel({
      modelPath: config.modelPath,
      ...(config.contextSize !== undefined ? { contextSize: config.contextSize } : {}),
      ...(config.nGpuLayers !== undefined ? { nGpuLayers: config.nGpuLayers } : {}),
    });
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    const result = await this.native.complete({
      systemPrompt: request.systemPrompt,
      userMessage: request.userMessage,
      ...(request.maxTokens !== undefined ? { maxTokens: request.maxTokens } : {}),
      ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
    });

    return {
      text: result.text,
      tokensUsed: result.tokensUsed,
      finishReason: result.finishReason,
    };
  }

  async unload(): Promise<void> {
    await this.native.unloadModel();
  }
}

/** Dev/test bridge that delegates to MockLLM when native JSI is not linked. */
export class MockNativeLlamaBridge implements NativeLlamaBridge {
  private readonly mock = new MockLLMProvider();

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async load(config: ModelLoadConfig): Promise<void> {
    await this.mock.load(config);
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    return this.mock.complete(request);
  }

  async unload(): Promise<void> {
    await this.mock.unload();
  }
}

export async function createLlamaBridge(
  options: { preferMock?: boolean } = {},
): Promise<NativeLlamaBridge | null> {
  if (options.preferMock) {
    return new MockNativeLlamaBridge();
  }

  const native = getCogniLearnLlamaNativeModule();
  if (!native) {
    return null;
  }

  const bridge = new ExpoLlamaNativeBridge(native);
  if (await bridge.isAvailable()) {
    return bridge;
  }

  return null;
}
