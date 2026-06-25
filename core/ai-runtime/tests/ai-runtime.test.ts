import { describe, expect, it } from 'vitest';
import { AgentRouter, ContextManager, InferencePipeline, MockLLMProvider } from '../src/index.js';

describe('ContextManager', () => {
  it('builds prompt within agent budget', () => {
    const cm = new ContextManager();
    const built = cm.buildContext({
      agent: 'motivation',
      systemPrompt: 'You are motivation agent.',
      digitalTwin: { learnerId: 'l1', summary: 'Beginner learner' },
      userMessage: 'Start session',
    });

    expect(built.formattedPrompt).toContain('im_start');
    expect(built.totalTokens).toBeLessThanOrEqual(4000);
  });
});

describe('MockLLMProvider', () => {
  it('returns structured JSON for planner', async () => {
    const llm = new MockLLMProvider();
    await llm.load({ modelPath: 'mock' });

    const response = await llm.complete({
      systemPrompt: 'You are the Planner agent of CogniLearn OS.',
      userMessage: 'Plan session',
      jsonMode: true,
    });

    const parsed = JSON.parse(response.text) as { phases: unknown[] };
    expect(Array.isArray(parsed.phases)).toBe(true);
  });
});

describe('InferencePipeline', () => {
  it('runs inference with context assembly', async () => {
    const llm = new MockLLMProvider();
    await llm.load({ modelPath: 'mock' });
    const pipeline = new InferencePipeline(llm);

    const result = await pipeline.run({
      agent: 'planner',
      systemPrompt: 'You are the Planner agent of CogniLearn OS.',
      context: { digitalTwin: { learnerId: 'l1', summary: 'Beginner' } },
      userMessage: 'Plan my session',
      jsonMode: true,
    });

    expect(result.valid).toBe(true);
    expect(result.structured).toBeDefined();
  });
});

describe('AgentRouter', () => {
  it('dispatches to teacher agent', async () => {
    const llm = new MockLLMProvider();
    await llm.load({ modelPath: 'mock' });
    const router = new AgentRouter({ llm });

    const response = await router.invoke({
      agent: 'teacher',
      learnerId: 'l1',
      sessionId: 's1',
      userMessage: 'What is hello?',
      context: {
        digitalTwin: {
          learnerId: 'l1',
          summary: 'Beginner',
          language: 'en',
          masteryLevel: 0.2,
          currentGoal: 'Greetings',
        },
        agentSpecific: {
          topic: 'Greetings',
          conceptIds: ['english:greetings'],
        },
      },
    });

    expect(response.agent).toBe('teacher');
    expect(response.text.length).toBeGreaterThan(0);
    expect(response.valid).toBe(true);
  });
});
