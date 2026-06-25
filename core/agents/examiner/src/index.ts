export const EXAMINER_VERSION = '0.1.0' as const;

export type {
  AgentLLMPort,
  EvaluationResult,
  ExaminerEvaluateInput,
  ExaminerGenerateInput,
  ExaminerInput,
  ExaminerOutput,
  GeneratedExercise,
} from './domain/types.js';
export { EXAMINER_SYSTEM_PROMPT } from './application/prompts.js';
export { ExaminerAgent } from './application/examiner-agent.js';
