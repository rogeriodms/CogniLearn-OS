import type {
  CompletionRequest,
  CompletionResponse,
  ModelLoadConfig,
  RuntimeStats,
  TokenChunk,
} from '../domain/types.js';

export interface ILLMProvider {
  load(config: ModelLoadConfig): Promise<void>;
  isReady(): boolean;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
  stream(request: CompletionRequest): AsyncIterable<TokenChunk>;
  unload(): Promise<void>;
  getStats(): RuntimeStats;
}
