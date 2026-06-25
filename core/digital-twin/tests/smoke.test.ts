import { describe, expect, it } from 'vitest';
import { DIGITAL_TWIN_VERSION } from '../src/index.js';

describe('@cognilearn/digital-twin smoke', () => {
  it('exports version', () => {
    expect(DIGITAL_TWIN_VERSION).toBe('0.1.0');
  });
});
