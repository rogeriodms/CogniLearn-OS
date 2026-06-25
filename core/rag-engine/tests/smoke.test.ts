import { describe, expect, it } from 'vitest';
import { RAG_ENGINE_VERSION } from '../src/index.js';

describe('@cognilearn/rag-engine smoke', () => {
  it('exports version', () => {
    expect(RAG_ENGINE_VERSION).toBe('0.1.0');
  });
});
