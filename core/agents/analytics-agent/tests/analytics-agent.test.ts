import { describe, expect, it } from 'vitest';
import { AnalyticsAgent } from '../src/application/analytics-agent.js';

describe('AnalyticsAgent', () => {
  it('returns analytics insights array', async () => {
    const output = await new AnalyticsAgent().execute(
      {
        learnerId: 'l1',
        timeRange: { from: new Date('2025-06-01'), to: new Date('2025-06-07') },
        aggregates: {
          sessionCount: 5,
          avgSessionScore: 0.75,
          totalStudyMinutes: 120,
          masteryDelta: { 'english:greetings': 0.2 },
          accuracyByPhase: { practice: 0.8 },
          retentionRate: 0.7,
          streakDays: 3,
          topWeakConcepts: ['english:articles'],
          topStrongConcepts: ['english:greetings'],
          abortRate: 0.05,
        },
        twinSummary: 'Beginner',
        language: 'en',
      },
      {
        complete: async () => ({
          text: JSON.stringify([
            {
              id: 'i1',
              type: 'trend',
              title: 'Sessions up',
              description: '5 sessions completed.',
              severity: 'success',
            },
          ]),
          tokensUsed: 70,
        }),
      },
    );

    expect(output.valid).toBe(true);
    expect(output.insights[0]?.type).toBe('trend');
  });
});
