import { EXAMINER_SYSTEM_PROMPT } from './prompts.js';
import type {
  AgentLLMPort,
  EvaluationResult,
  ExaminerInput,
  ExaminerOutput,
  GeneratedExercise,
} from '../domain/types.js';

export class ExaminerAgent {
  async execute(input: ExaminerInput, llm: AgentLLMPort): Promise<ExaminerOutput> {
    const modeLabel = input.mode === 'generate' ? 'GENERATION MODE' : 'EVALUATION MODE';
    const systemPrompt = `${EXAMINER_SYSTEM_PROMPT}

${modeLabel}
TOPIC: ${input.mode === 'generate' ? input.topic : input.question}
CONCEPT ID: ${input.conceptId}
LANGUAGE: ${input.language}`;

    const userMessage =
      input.mode === 'generate'
        ? `Generate a ${input.phase} exercise at difficulty ${input.difficulty}`
        : `Evaluate answer "${input.studentAnswer}" for exercise ${input.exerciseId}`;

    const response = await llm.complete({
      systemPrompt:
        input.mode === 'generate'
          ? `${systemPrompt}\n\nKNOWLEDGE CONTEXT:\n${input.ragContext}`
          : systemPrompt,
      userMessage,
      temperature: 0.3,
      jsonMode: true,
    });

    let result: GeneratedExercise | EvaluationResult | null = null;
    let valid = false;
    try {
      result = JSON.parse(response.text) as GeneratedExercise | EvaluationResult;
      valid = input.mode === 'generate' ? 'question' in (result as GeneratedExercise) : 'isCorrect' in (result as EvaluationResult);
    } catch {
      valid = false;
    }

    return { result, rawText: response.text, tokensUsed: response.tokensUsed, valid };
  }
}
