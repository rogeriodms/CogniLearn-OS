import { describe, expect, it } from 'vitest';
import { REFLECTION_VERSION } from '../src/index.js';

describe('@cognilearn/reflection smoke', () => {
  it('exports version', () => {
    expect(REFLECTION_VERSION).toBe('0.1.0');
  });
});
