export type ChunkStrategy = 'semantic' | 'fixed' | 'recursive';

export interface ChunkMetadata {
  sectionHeading?: string;
  sectionLevel?: number;
  pageNumber?: number;
  language: string;
  importance: number;
  chunkStrategy: ChunkStrategy;
  overlapTokens?: number;
  parentChunkId?: string;
}

export interface Chunk {
  chunkId: string;
  documentId: string;
  packId: string;
  sequence: number;
  content: string;
  tokenEstimate: number;
  startOffset: number;
  endOffset: number;
  conceptIds: string[];
  metadata: ChunkMetadata;
  status: 'active' | 'tombstone';
  createdAt: Date;
}

export interface DocumentSection {
  heading?: string;
  level?: number;
  content: string;
}

export interface DocumentModel {
  documentId: string;
  packId: string;
  title: string;
  language: string;
  fullText: string;
  sections: DocumentSection[];
  conceptIds: string[];
}

export interface ChunkConfig {
  maxChunkTokens: number;
  minChunkTokens: number;
  overlapTokens: number;
  respectSentenceBoundary: boolean;
}

export const DEFAULT_CHUNK_CONFIG: ChunkConfig = {
  maxChunkTokens: 512,
  minChunkTokens: 64,
  overlapTokens: 64,
  respectSentenceBoundary: true,
};

export type RetrievalMode = 'balanced' | 'semantic' | 'lexical';

export interface RetrievalFilters {
  conceptIds?: string[];
  documentIds?: string[];
  domains?: string[];
  minChunkImportance?: number;
  language?: string;
  excludeChunkIds?: string[];
}

export interface RetrievalCandidate {
  chunkId: string;
  chunk: Chunk;
  vectorScore?: number;
  bm25Score?: number;
  fusionScore: number;
  sources: ('vector' | 'bm25')[];
  rankVector?: number;
  rankBm25?: number;
}

export interface RankedChunk {
  chunk: Chunk;
  score: number;
  rank: number;
}

export interface Citation {
  index: number;
  chunkId: string;
  documentId: string;
  documentTitle?: string;
  sectionHeading?: string;
  excerpt: string;
  score: number;
}

export interface RagQueryRequest {
  query: string;
  packId: string;
  topK?: number;
  tokenBudget?: number;
  filters?: RetrievalFilters;
  mode?: RetrievalMode;
}

export interface RagContextResult {
  context: string;
  citations: Citation[];
  chunks: RankedChunk[];
  metadata: {
    query: string;
    packId: string;
    candidatesFound: number;
    tokensUsed: number;
  };
}

export interface IndexedChunk extends Chunk {
  embedding: number[];
}
