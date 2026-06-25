import { describe, expect, it } from 'vitest';
import { PlannerAgent } from '../src/application/planner-agent.js';
import type { AgentLLMPort } from '../src/domain/types.js';

const mockLlm: AgentLLMPort = {
  complete: async () => ({
    text: JSON.stringify({
      sessionId: 's1',
      phases: [{ type: 'lesson', durationMin: 20, topics: ['english:greetings'] }],
      rationale: 'Focus on greetings',
      difficultyLevel: 0.3,
    }),
    tokensUsed: 50,
  }),
};

describe('PlannerAgent', () => {
  it('parses JSON session plan', async () => {
    const output = await new PlannerAgent().execute(
      {
        sessionId: 's1',
        learnerId: 'l1',
        timeBudgetMin: 30,
        sessionType: 'standard',
        basePlan: { phases: [] },
        reviewQueue: [],
        masteryMap: {},
        currentGoal: 'Learn English',
        twinSummary: 'Beginner learner',
      },
      mockLlm,
    );

    expect(output.valid).toBe(true);
    expect(output.plan?.phases).toHaveLength(1);
  });
});
