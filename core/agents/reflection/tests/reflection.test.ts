import { describe, expect, it } from 'vitest';
import { ReflectionAgent } from '../src/application/reflection-agent.js';

describe('ReflectionAgent', () => {
  it('returns structured reflection report', async () => {
    const output = await new ReflectionAgent().execute(
      {
        sessionId: 's1',
        learnerId: 'l1',
        transcript: { phases: [], teacherInteractions: 2, hintsUsed: 1, aborts: 0 },
        exerciseResults: [],
        sessionScore: { overall: 0.8 },
        plan: { phases: [] },
        language: 'en',
        twinSummary: 'Beginner',
      },
      {
        complete: async () => ({
          text: JSON.stringify({
            sessionId: 's1',
            summary: 'Good session.',
            strengths: ['Greetings'],
            weaknesses: [],
            breakthroughs: [],
            recommendedFocus: ['english:articles'],
            emotionalTone: 'positive',
            metacognitiveInsights: [],
            nextSessionSuggestions: { priorityConcepts: ['english:articles'] },
          }),
          tokensUsed: 80,
        }),
      },
    );

    expect(output.valid).toBe(true);
    expect(output.report?.emotionalTone).toBe('positive');
  });
});
