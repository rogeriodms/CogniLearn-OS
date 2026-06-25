export type AgentType =
  | 'teacher'
  | 'planner'
  | 'examiner'
  | 'reflection'
  | 'memory'
  | 'motivation'
  | 'analytics';

export type ContextSection =
  | 'system'
  | 'twin_summary'
  | 'twin_detail'
  | 'memories'
  | 'rag'
  | 'history'
  | 'user';

export interface DigitalTwinSnapshot {
  learnerId: string;
  summary: string;
  detail?: string;
  masteryLevel?: number;
  learningStyle?: string;
  currentGoal?: string;
  language?: string;
}

export interface MemoryRecord {
  id: string;
  content: string;
  conceptIds?: string[];
}

export interface RetrievedChunk {
  chunkId: string;
  content: string;
  score: number;
  sectionHeading?: string;
}

export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentContext {
  digitalTwin: DigitalTwinSnapshot;
  memories?: MemoryRecord[];
  ragChunks?: RetrievedChunk[];
  conversationHistory?: ConversationTurn[];
  agentSpecific?: Record<string, unknown>;
}

export interface AgentRequest {
  agent: AgentType;
  learnerId: string;
  sessionId?: string;
  userMessage?: string;
  context: AgentContext;
  priority?: 'high' | 'normal' | 'low';
  streaming?: boolean;
}

export interface AgentResponse {
  agent: AgentType;
  text: string;
  structured?: unknown;
  tokensUsed: number;
  durationMs: number;
  valid: boolean;
}

export interface ModelLoadConfig {
  modelPath: string;
  contextSize?: number;
  nGpuLayers?: number;
  nThreads?: number;
}

export interface CompletionRequest {
  systemPrompt: string;
  userMessage: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface CompletionResponse {
  text: string;
  tokensUsed: number;
  finishReason: 'stop' | 'length' | 'error';
}

export interface TokenChunk {
  token: string;
  index: number;
}

export interface RuntimeStats {
  modelLoaded: boolean;
  modelId?: string;
  totalInferences: number;
}

export interface ContextBudget {
  agent: AgentType;
  maxPromptTokens: number;
  reservedCompletionTokens: number;
}

export interface BuildContextInput {
  agent: AgentType;
  systemPrompt: string;
  digitalTwin: DigitalTwinSnapshot;
  memories?: MemoryRecord[];
  ragChunks?: RetrievedChunk[];
  history?: ConversationTurn[];
  userMessage: string;
}

export interface TruncationReport {
  section: ContextSection;
  originalTokens: number;
  finalTokens: number;
  action: 'kept' | 'truncated' | 'dropped';
}

export interface BuiltContext {
  sections: ContextSection[];
  totalTokens: number;
  truncated: TruncationReport[];
  formattedPrompt: string;
}

export interface InferenceRequest {
  agent: AgentType;
  systemPrompt: string;
  context: AgentContext;
  userMessage: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface InferenceResult {
  text: string;
  structured?: unknown;
  tokensUsed: number;
  contextTokens: number;
  valid: boolean;
}
