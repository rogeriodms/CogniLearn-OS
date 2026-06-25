import { describe, expect, it } from 'vitest';
import { ANALYTICS_AGENT_VERSION } from '../src/index.js';

describe('@cognilearn/analytics-agent smoke', () => {
  it('exports version', () => {
    expect(ANALYTICS_AGENT_VERSION).toBe('0.1.0');
  });
});
