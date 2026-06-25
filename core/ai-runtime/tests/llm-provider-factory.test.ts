import { describe, expect, it } from 'vitest';
import {
  createLLMProvider,
  resolveDefaultModelPath,
  resolveLLMMode,
  LlamaCppProvider,
  isLlamaCppAvailable,
} from '../src/index.js';

describe('LLM provider factory', () => {
  it('defaults to mock mode', () => {
    expect(resolveLLMMode({})).toBe('mock');
    const provider = createLLMProvider({ mode: 'mock' });
    expect(provider).toBeDefined();
  });

  it('resolves default model path', () => {
    const path = resolveDefaultModelPath();
    expect(path).toContain('Qwen3-4B-Instruct-Q4_K_M.gguf');
  });

  it('creates LlamaCppProvider when mode is llama-cpp', () => {
    const provider = createLLMProvider({ mode: 'llama-cpp' });
    expect(provider).toBeInstanceOf(LlamaCppProvider);
  });
});

describe('isLlamaCppAvailable', () => {
  it('returns boolean without throwing', async () => {
    const available = await isLlamaCppAvailable();
    expect(typeof available).toBe('boolean');
  });
});

describe('LlamaCppProvider', () => {
  it('throws clear error when node-llama-cpp is missing', async () => {
    const provider = new LlamaCppProvider({
      importLlama: async () => {
        throw new Error('module not found');
      },
    });

    await expect(provider.load({ modelPath: '/tmp/model.gguf' })).rejects.toThrow(
      'node-llama-cpp is not installed',
    );
  });
});
