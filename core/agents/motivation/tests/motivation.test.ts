import { describe, expect, it } from 'vitest';
import { MotivationAgent } from '../src/application/motivation-agent.js';

describe('MotivationAgent', () => {
  it('returns short encouragement text', async () => {
    const output = await new MotivationAgent().execute(
      {
        learnerId: 'l1',
        trigger: 'session_start',
        context: { currentGoal: 'Learn greetings', streakDays: 3 },
        language: 'en',
        twinSummary: 'Motivated beginner',
      },
      {
        complete: async () => ({
          text: 'Welcome back! Your 3-day streak shows real commitment to learning greetings.',
          tokensUsed: 20,
        }),
      },
    );

    expect(output.wordCount).toBeLessThanOrEqual(100);
    expect(output.trigger).toBe('session_start');
  });
});
