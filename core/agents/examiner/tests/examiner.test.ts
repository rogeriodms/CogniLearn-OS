import { describe, expect, it } from 'vitest';
import { ExaminerAgent } from '../src/application/examiner-agent.js';
import type { AgentLLMPort } from '../src/domain/types.js';

describe('ExaminerAgent', () => {
  it('generates exercise JSON', async () => {
    const mockLlm: AgentLLMPort = {
      complete: async () => ({
        text: JSON.stringify({
          id: 'ex-1',
          type: 'multiple_choice',
          question: 'She ___ happy.',
          options: ['am', 'is', 'are'],
          correctAnswer: 'is',
          explanation: 'Third person singular.',
          difficulty: 0.3,
          topicId: 'english:verb-to-be',
          hints: ['Subject-verb agreement'],
        }),
        tokensUsed: 40,
      }),
    };

    const output = await new ExaminerAgent().execute(
      {
        mode: 'generate',
        conceptId: 'english:verb-to-be',
        topic: 'Verb to be',
        difficulty: 0.3,
        phase: 'practice',
        language: 'en',
        errorMemories: [],
        recentExerciseIds: [],
        ragContext: 'She is happy.',
      },
      mockLlm,
    );

    expect(output.valid).toBe(true);
    expect(output.result).toHaveProperty('question');
  });
});
