export const MOTIVATION_VERSION = '0.1.0' as const;

export type {
  AgentLLMPort,
  MotivationContext,
  MotivationInput,
  MotivationOutput,
  MotivationTrigger,
} from './domain/types.js';
export { MOTIVATION_SYSTEM_PROMPT } from './application/prompts.js';
export { MotivationAgent } from './application/motivation-agent.js';
