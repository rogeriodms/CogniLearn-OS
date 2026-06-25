import { describe, expect, it } from 'vitest';
import { PLANNER_AGENT_VERSION } from '../src/index.js';

describe('@cognilearn/planner-agent smoke', () => {
  it('exports version', () => {
    expect(PLANNER_AGENT_VERSION).toBe('0.1.0');
  });
});
