export const REFLECTION_VERSION = '0.1.0' as const;

export type {
  AgentLLMPort,
  ReflectionInput,
  ReflectionOutput,
  ReflectionReport,
  SessionTranscript,
} from './domain/types.js';
export { REFLECTION_SYSTEM_PROMPT } from './application/prompts.js';
export { ReflectionAgent } from './application/reflection-agent.js';
