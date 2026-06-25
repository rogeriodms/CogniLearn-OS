export const TEACHER_VERSION = '0.1.0' as const;

export type { AgentLLMPort, TeacherInput, TeacherOutput } from './domain/types.js';
export { TEACHER_SYSTEM_PROMPT } from './application/prompts.js';
export { TeacherAgent } from './application/teacher-agent.js';
