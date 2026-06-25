import { describe, expect, it } from 'vitest';
import { CONTENT_ENGINE_VERSION } from '../src/index.js';

describe('@cognilearn/content-engine smoke', () => {
  it('exports version', () => {
    expect(CONTENT_ENGINE_VERSION).toBe('0.1.0');
  });
});
