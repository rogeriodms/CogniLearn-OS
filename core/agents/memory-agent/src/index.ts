export const MEMORY_AGENT_VERSION = '0.1.0' as const;

export type {
  AgentLLMPort,
  MemoryAgentInput,
  MemoryAgentOutput,
  MemoryExtraction,
  MemoryType,
} from './domain/types.js';
export { MEMORY_AGENT_SYSTEM_PROMPT } from './application/prompts.js';
export { MemoryAgent } from './application/memory-agent.js';
