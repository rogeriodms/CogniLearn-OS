import { TEACHER_SYSTEM_PROMPT } from './prompts.js';
import type { AgentLLMPort, TeacherInput, TeacherOutput } from '../domain/types.js';

export class TeacherAgent {
  async execute(input: TeacherInput, llm: AgentLLMPort): Promise<TeacherOutput> {
    const systemPrompt = `${TEACHER_SYSTEM_PROMPT}

STUDENT PROFILE:
${input.learningStyle} learner, mastery ${input.masteryLevel.toFixed(2)}

CURRENT GOAL: ${input.currentGoal}
TOPIC: ${input.topic}
LANGUAGE: ${input.language}
PHASE: ${input.phase}

RELEVANT MEMORIES:
${input.memories || '(none)'}

KNOWLEDGE CONTEXT:
${input.ragContext || '(none)'}`;

    const response = await llm.complete({
      systemPrompt,
      userMessage: input.userQuestion,
      temperature: 0.7,
    });

    return {
      text: response.text,
      tokensUsed: response.tokensUsed,
      phase: input.phase,
    };
  }
}
