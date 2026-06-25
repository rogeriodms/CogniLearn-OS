import { MOTIVATION_SYSTEM_PROMPT } from './prompts.js';
import type { AgentLLMPort, MotivationInput, MotivationOutput } from '../domain/types.js';

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export class MotivationAgent {
  async execute(input: MotivationInput, llm: AgentLLMPort): Promise<MotivationOutput> {
    const systemPrompt = `${MOTIVATION_SYSTEM_PROMPT}

STUDENT PROFILE:
${input.twinSummary}

TRIGGER: ${input.trigger}
LANGUAGE: ${input.language}

CONTEXT:
${JSON.stringify(input.context)}`;

    const response = await llm.complete({
      systemPrompt,
      userMessage: `Motivation message for trigger ${input.trigger}, goal: ${input.context.currentGoal ?? 'learning'}`,
      temperature: 0.8,
    });

    return {
      text: response.text,
      wordCount: countWords(response.text),
      trigger: input.trigger,
      tokensUsed: response.tokensUsed,
    };
  }
}
