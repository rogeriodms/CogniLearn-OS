import { describe, expect, it } from 'vitest';
import { MOTIVATION_VERSION } from '../src/index.js';

describe('@cognilearn/motivation smoke', () => {
  it('exports version', () => {
    expect(MOTIVATION_VERSION).toBe('0.1.0');
  });
});
