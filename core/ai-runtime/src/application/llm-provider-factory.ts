import { homedir } from 'node:os';
import { join } from 'node:path';

import type { ILLMProvider } from '../ports/illm-provider.js';
import { LlamaCppProvider } from '../infrastructure/llama-cpp-provider.js';
import { MockLLMProvider } from '../infrastructure/mock-llm-provider.js';

export type LLMRuntimeMode = 'mock' | 'llama-cpp' | 'auto';

export interface LLMProviderConfig {
  mode?: LLMRuntimeMode;
  modelPath?: string;
  contextSize?: number;
  nGpuLayers?: number;
}

export const DEFAULT_MODEL_FILENAME = 'Qwen3-4B-Instruct-Q4_K_M.gguf';

export function resolveDefaultModelPath(): string {
  const fromEnv = process.env.COGNILEARN_MODEL_PATH?.trim();
  if (fromEnv) return fromEnv;
  return join(homedir(), '.cognilearn', 'models', DEFAULT_MODEL_FILENAME);
}

export function resolveLLMMode(config?: LLMProviderConfig): LLMRuntimeMode {
  const fromEnv = process.env.COGNILEARN_LLM_MODE?.trim() as LLMRuntimeMode | undefined;
  if (fromEnv === 'mock' || fromEnv === 'llama-cpp' || fromEnv === 'auto') {
    return fromEnv;
  }
  return config?.mode ?? 'mock';
}

/**
 * Creates an LLM provider. Default is MockLLMProvider (offline dev/tests).
 * Use mode: 'llama-cpp' with a local GGUF path for real inference.
 */
export function createLLMProvider(config: LLMProviderConfig = {}): ILLMProvider {
  const mode = resolveLLMMode(config);

  if (mode === 'mock') {
    return new MockLLMProvider();
  }

  if (mode === 'llama-cpp') {
    return new LlamaCppProvider();
  }

  // auto: mock for now; caller should check isLlamaCppAvailable and upgrade
  return new MockLLMProvider();
}

export async function createLLMProviderAuto(config: LLMProviderConfig = {}): Promise<ILLMProvider> {
  const mode = resolveLLMMode(config);

  if (mode === 'mock') {
    return new MockLLMProvider();
  }

  const { isLlamaCppAvailable } = await import('../infrastructure/llama-cpp-provider.js');
  const llamaAvailable = await isLlamaCppAvailable();

  if (mode === 'llama-cpp' || (mode === 'auto' && llamaAvailable)) {
    const provider = new LlamaCppProvider();
    await provider.load({
      modelPath: config.modelPath ?? resolveDefaultModelPath(),
      contextSize: config.contextSize ?? 8192,
      nGpuLayers: config.nGpuLayers ?? 0,
    });
    return provider;
  }

  return new MockLLMProvider();
}
