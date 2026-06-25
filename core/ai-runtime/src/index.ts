export const AI_RUNTIME_VERSION = '0.1.0' as const;

export type {
  AgentContext,
  AgentRequest,
  AgentResponse,
  AgentType,
  BuildContextInput,
  BuiltContext,
  CompletionRequest,
  CompletionResponse,
  ContextBudget,
  ContextSection,
  ConversationTurn,
  DigitalTwinSnapshot,
  InferenceRequest,
  InferenceResult,
  MemoryRecord,
  ModelLoadConfig,
  RetrievedChunk,
  RuntimeStats,
  TokenChunk,
  TruncationReport,
} from './domain/types.js';

export type { ILLMProvider } from './ports/illm-provider.js';
export { MockLLMProvider } from './infrastructure/mock-llm-provider.js';
export { ContextManager } from './context/context-manager.js';
export { InferencePipeline } from './application/inference-pipeline.js';
export { AgentRouter } from './application/agent-router.js';
export type { AgentRouterDeps } from './application/agent-router.js';
