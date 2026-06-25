import { describe, expect, it } from 'vitest';
import { MEMORY_AGENT_VERSION } from '../src/index.js';

describe('@cognilearn/memory-agent smoke', () => {
  it('exports version', () => {
    expect(MEMORY_AGENT_VERSION).toBe('0.1.0');
  });
});
