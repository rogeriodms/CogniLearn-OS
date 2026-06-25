export const ANALYTICS_AGENT_VERSION = '0.1.0' as const;

export type {
  AgentLLMPort,
  AnalyticsAggregates,
  AnalyticsInput,
  AnalyticsInsight,
  AnalyticsOutput,
} from './domain/types.js';
export { ANALYTICS_SYSTEM_PROMPT } from './application/prompts.js';
export { AnalyticsAgent } from './application/analytics-agent.js';
