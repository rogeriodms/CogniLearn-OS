import { describe, expect, it } from 'vitest';
import { TEACHER_VERSION } from '../src/index.js';

describe('@cognilearn/teacher smoke', () => {
  it('exports version', () => {
    expect(TEACHER_VERSION).toBe('0.1.0');
  });
});
