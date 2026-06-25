import { describe, expect, it } from 'vitest';
import { TeacherAgent } from '../src/application/teacher-agent.js';
import type { AgentLLMPort } from '../src/domain/types.js';
import { TEACHER_VERSION } from '../src/index.js';

const mockLlm: AgentLLMPort = {
  complete: async () => ({ text: 'What do you think "hello" means?', tokensUsed: 10 }),
};

describe('@cognilearn/teacher smoke', () => {
  it('exports version', () => {
    expect(TEACHER_VERSION).toBe('0.1.0');
  });
});

describe('TeacherAgent', () => {
  it('returns teaching response via LLM port', async () => {
    const agent = new TeacherAgent();
    const output = await agent.execute(
      {
        learnerId: 'learner-1',
        sessionId: 'session-1',
        conceptIds: ['english:greetings'],
        userQuestion: 'What is hello?',
        phase: 'lesson',
        language: 'en',
        topic: 'Greetings',
        masteryLevel: 0.2,
        currentGoal: 'Learn greetings',
        learningStyle: 'interactive',
        ragContext: 'Hello is a common greeting.',
        memories: '',
      },
      mockLlm,
    );

    expect(output.text).toContain('hello');
    expect(output.phase).toBe('lesson');
  });
});
