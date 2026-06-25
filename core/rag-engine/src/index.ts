export const RAG_ENGINE_VERSION = '0.1.0' as const;

export type {
  Chunk,
  ChunkConfig,
  ChunkMetadata,
  ChunkStrategy,
  Citation,
  DocumentModel,
  DocumentSection,
  IndexedChunk,
  RagContextResult,
  RagQueryRequest,
  RankedChunk,
  RetrievalCandidate,
  RetrievalFilters,
  RetrievalMode,
} from './domain/types.js';
export { DEFAULT_CHUNK_CONFIG } from './domain/types.js';

export { SemanticChunker } from './chunking/semantic-chunker.js';
export { estimateTokens, splitParagraphs, splitSentences } from './chunking/token-utils.js';

export type { EmbeddingService } from './embeddings/embedding-service.js';
export { MockEmbeddingService } from './embeddings/mock-embedding-service.js';

export { HybridSearch } from './retrieval/hybrid-search.js';
export type { HybridSearchOptions } from './retrieval/hybrid-search.js';

export { ContextBuilder } from './context/context-builder.js';
export type {
  ContextBuildInput,
  ContextBuildOptions,
  ContextBuildResult,
  DroppedChunk,
} from './context/context-builder.js';

export { RagEngineService } from './application/rag-engine-service.js';
