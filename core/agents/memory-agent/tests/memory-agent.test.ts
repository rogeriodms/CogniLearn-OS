import { describe, expect, it } from 'vitest';
import { MemoryAgent } from '../src/application/memory-agent.js';

describe('MemoryAgent', () => {
  it('extracts memory facts as JSON array', async () => {
    const output = await new MemoryAgent().execute(
      {
        learnerId: 'l1',
        sessionId: 's1',
        reflectionReport: { summary: 'Good progress' },
        transcript: { phases: [], teacherInteractions: 0, hintsUsed: 0, aborts: 0 },
        exerciseResults: [],
        existingMemoriesSummary: '',
        twinSummary: 'Beginner',
      },
      {
        complete: async () => ({
          text: JSON.stringify([
            {
              type: 'semantic',
              content: 'Student knows basic greetings.',
              conceptIds: ['english:greetings'],
              confidence: 0.9,
              salience: 0.7,
            },
          ]),
          tokensUsed: 60,
        }),
      },
    );

    expect(output.valid).toBe(true);
    expect(output.extractions).toHaveLength(1);
  });
});
