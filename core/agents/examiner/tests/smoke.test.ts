import { describe, expect, it } from 'vitest';
import { EXAMINER_VERSION } from '../src/index.js';

describe('@cognilearn/examiner smoke', () => {
  it('exports version', () => {
    expect(EXAMINER_VERSION).toBe('0.1.0');
  });
});
