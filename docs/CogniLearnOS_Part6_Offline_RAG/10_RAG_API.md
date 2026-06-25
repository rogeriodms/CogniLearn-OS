# RAG API

## Objetivo

Definir as **interfaces TypeScript públicas** do RAG Engine — contrato entre o subsistema de retrieval e consumidores (teacher-engine, examiner-engine, learning-engine, memory-engine, content-engine).

## Localização no Monorepo

```
packages/
└── rag-engine/
    ├── src/
    │   ├── api/              ← interfaces públicas (este documento)
    │   ├── services/
    │   │   ├── ingestion/
    │   │   ├── chunking/
    │   │   ├── embedding/
    │   │   ├── retrieval/
    │   │   ├── ranking/
    │   │   └── context-builder/
    │   ├── index/
    │   └── index.ts
    └── package.json
```

## Tipos Fundamentais

```typescript
type PackId = string;
type DocumentId = string;
type ChunkId = string;
type QueryHash = string;

type DocumentFormat = 'markdown' | 'plain' | 'pdf';
type ChunkStrategy = 'semantic' | 'fixed' | 'recursive';
type ChunkStatus = 'active' | 'tombstone';
type VectorBackend = 'sqlite-vec' | 'hnswlib';
type CitationStyle = 'inline' | 'footer';
```

## RagEngine — Port Principal

```typescript
interface RagEngine {
  /** Query pipeline completo: retrieve → rank → context */
  retrieve(request: RetrievalRequest): Promise<RetrievalResponse>;

  /** Importar e indexar Knowledge Pack */
  importPack(packPath: string, options?: ImportPackOptions): Promise<PackImportResult>;

  /** Indexar documento individual */
  ingestDocument(request: IngestDocumentRequest): Promise<IngestDocumentResult>;

  /** Remover pack e índices associados */
  removePack(packId: PackId): Promise<void>;

  /** Estatísticas do índice */
  getIndexStats(packId: PackId): Promise<IndexStats>;

  /** Verificar integridade */
  verifyIndex(packId: PackId): Promise<IndexVerificationResult>;

  /** Configuração activa */
  getConfig(): RagConfig;
}
```

## Retrieval

```typescript
interface RetrievalRequest {
  query: string;
  packId: PackId;
  topK?: number;
  candidateK?: number;
  tokenBudget?: number;
  hybridWeight?: number;
  filters?: RetrievalFilters;
  contextOptions?: ContextBuildOptions;
}

interface RetrievalFilters {
  conceptIds?: string[];
  documentIds?: string[];
  domains?: string[];
  minChunkImportance?: number;
  language?: string;
  excludeChunkIds?: ChunkId[];
}

interface RetrievalResponse {
  chunks: RankedChunk[];
  context: string;
  citations: Citation[];
  metadata: RetrievalMetadata;
}

interface RankedChunk {
  chunkId: ChunkId;
  documentId: DocumentId;
  packId: PackId;
  content: string;
  finalScore: number;
  vectorScore: number;
  bm25Score: number;
  conceptIds: string[];
  metadata: ChunkMetadata;
}

interface RetrievalMetadata {
  queryHash: QueryHash;
  retrievalLatencyMs: number;
  rankingLatencyMs: number;
  contextBuildLatencyMs: number;
  totalLatencyMs: number;
  totalCandidates: number;
  chunksIncluded: number;
  cacheHit: boolean;
  warnings: RetrievalWarning[];
}

type RetrievalWarning =
  | 'LOW_CONFIDENCE_RETRIEVAL'
  | 'CONTEXT_FALLBACK'
  | 'FILTER_RELAXED'
  | 'EMBEDDING_TRUNCATED'
  | 'PARTIAL_INDEX';
```

## Context Builder

```typescript
interface ContextBuildOptions {
  includeCitations?: boolean;
  citationStyle?: CitationStyle;
  separator?: string;
  headerTemplate?: string;
  deduplicationThreshold?: number;
  minChunkTokens?: number;
  language?: string;
  packTitle?: string;
}

interface ContextBuildResult {
  context: string;
  citations: Citation[];
  tokensUsed: number;
  chunksIncluded: number;
  chunksSkipped: DroppedChunk[];
  metadata: {
    budgetUtilization: number;
    deduplicationRemoved: number;
  };
}

interface Citation {
  index: number;
  chunkId: ChunkId;
  documentId: DocumentId;
  documentTitle?: string;
  sectionHeading?: string;
  excerpt: string;
  score: number;
}

interface DroppedChunk {
  chunkId: ChunkId;
  reason: 'budget' | 'duplicate' | 'too_short' | 'low_score';
}
```

## Document e Chunk Models

```typescript
interface DocumentModel {
  documentId: DocumentId;
  packId: PackId;
  title: string;
  sourcePath: string;
  format: DocumentFormat;
  language: string;
  content: string;
  structure: DocumentStructure;
  metadata: DocumentMetadata;
  contentHash: string;
  ingestedAt: Date;
}

interface DocumentStructure {
  sections: Section[];
  pageCount?: number;
  wordCount: number;
}

interface Section {
  id: string;
  heading?: string;
  level?: number;
  startOffset: number;
  endOffset: number;
  content: string;
}

interface DocumentMetadata {
  conceptIds: string[];
  domain?: string;
  level?: string;
  author?: string;
  tags?: string[];
  chunkStrategy?: ChunkStrategy;
  custom?: Record<string, unknown>;
}

interface Chunk {
  chunkId: ChunkId;
  documentId: DocumentId;
  packId: PackId;
  sequence: number;
  content: string;
  tokenEstimate: number;
  startOffset: number;
  endOffset: number;
  conceptIds: string[];
  metadata: ChunkMetadata;
  status: ChunkStatus;
  createdAt: Date;
}

interface ChunkMetadata {
  sectionHeading?: string;
  sectionLevel?: number;
  pageNumber?: number;
  language: string;
  importance: number;
  chunkStrategy: ChunkStrategy;
  overlapTokens?: number;
  parentChunkId?: ChunkId;
}
```

## Ingestion

```typescript
interface IngestDocumentRequest {
  packId: PackId;
  sourcePath: string;
  forceReindex?: boolean;
  chunkStrategy?: ChunkStrategy;
}

interface IngestDocumentResult {
  documentId: DocumentId;
  status: 'created' | 'updated' | 'skipped' | 'failed';
  contentHash: string;
  chunksCreated: number;
  chunksUpdated: number;
  chunksDeleted: number;
  warnings: ParseWarning[];
  error?: IngestionError;
}

type ParseWarning =
  | 'TABLE_DEGRADED'
  | 'MULTI_COLUMN_GUESS'
  | 'PARTIAL_EXTRACTION'
  | 'EMBEDDING_TRUNCATED';

interface ImportPackOptions {
  forceReindex?: boolean;
  skipEmbeddingValidation?: boolean;
  onProgress?: (progress: ImportProgress) => void;
}

interface ImportProgress {
  phase: 'validate' | 'ingest' | 'chunk' | 'embed' | 'index';
  current: number;
  total: number;
  message: string;
}

interface PackImportResult {
  packId: PackId;
  version: string;
  status: 'success' | 'partial' | 'failed';
  documentsIndexed: number;
  chunksIndexed: number;
  embeddingsLoaded: number;
  embeddingsGenerated: number;
  durationMs: number;
  errors: PackImportError[];
}

interface PackImportError {
  code: PackImportErrorCode;
  message: string;
  path?: string;
}

type PackImportErrorCode =
  | 'INCOMPATIBLE_SCHEMA'
  | 'CHECKSUM_MISMATCH'
  | 'EMBEDDING_MODEL_MISMATCH'
  | 'CYCLE_IN_CURRICULUM'
  | 'MISSING_DOCUMENT'
  | 'PACK_TOO_LARGE'
  | 'APP_VERSION_TOO_OLD'
  | 'IMPORT_ATOMIC_FAILED';
```

## Embedding Service Port

```typescript
interface EmbeddingServicePort {
  embedQuery(text: string): Promise<Float32Array>;
  embedDocument(text: string): Promise<Float32Array>;
  embedBatch(texts: string[], mode: 'document' | 'query'): Promise<Float32Array[]>;
  getModelInfo(): EmbeddingModelInfo;
  warmup(): Promise<void>;
}

interface EmbeddingModelInfo {
  modelId: 'bge-small-en-v1.5';
  dimensions: 384;
  maxTokens: 512;
  version: string;
}
```

## Vector Index Port

```typescript
interface VectorIndexPort {
  upsert(entry: VectorIndexEntry): Promise<void>;
  upsertBatch(entries: VectorIndexEntry[]): Promise<void>;
  remove(chunkId: ChunkId): Promise<void>;
  removeByPack(packId: PackId): Promise<void>;
  search(query: VectorSearchQuery): Promise<VectorSearchResult[]>;
  count(packId?: PackId): Promise<number>;
  rebuild(packId: PackId): Promise<RebuildStats>;
  getBackend(): VectorBackend;
}

interface VectorIndexEntry {
  chunkId: ChunkId;
  packId: PackId;
  vector: Float32Array;
}

interface VectorSearchQuery {
  vector: Float32Array;
  k: number;
  packId?: PackId;
  filterChunkIds?: ChunkId[];
}

interface VectorSearchResult {
  chunkId: ChunkId;
  score: number;
  distance: number;
}

interface RebuildStats {
  vectorsIndexed: number;
  durationMs: number;
  backend: VectorBackend;
}
```

## Chunking Port

```typescript
interface ChunkingServicePort {
  chunk(document: DocumentModel, strategy?: ChunkStrategy): Promise<Chunk[]>;
  estimateTokens(text: string): number;
  getDefaultStrategy(document: DocumentModel): ChunkStrategy;
}

interface ChunkingConfig {
  semantic: { maxChunkTokens: number; minChunkTokens: number; overlapTokens: number };
  fixed: { maxChunkTokens: number; overlapTokens: number };
  recursive: { maxChunkTokens: number; minChunkTokens: number; overlapTokens: number };
}
```

## Ranking Port

```typescript
interface RankingServicePort {
  rank(input: RankingInput): Promise<RankedChunk[]>;
}

interface RankingInput {
  candidates: RetrievalCandidate[];
  chunks: Map<ChunkId, Chunk>;
  query: string;
  request: RetrievalRequest;
}

interface RetrievalCandidate {
  chunkId: ChunkId;
  vectorScore?: number;
  bm25Score?: number;
  fusionScore: number;
  sources: ('vector' | 'bm25')[];
}

interface RankingBoosts {
  concept: number;
  importance: number;
  heading: number;
  document: number;
  freshness: number;
  redundancyPenalty: number;
}
```

## Index Stats e Verificação

```typescript
interface IndexStats {
  packId: PackId;
  documentCount: number;
  chunkCount: number;
  embeddingCount: number;
  vectorBackend: VectorBackend;
  embeddingModel: string;
  totalSizeBytes: number;
  lastIndexedAt: Date;
}

interface IndexVerificationResult {
  ok: boolean;
  embeddingCountMatch: boolean;
  vectorIndexCountMatch: boolean;
  ftsCountMatch: boolean;
  orphanedEmbeddings: ChunkId[];
  missingEmbeddings: ChunkId[];
  recommendations: string[];
}
```

## Configuração Global

```typescript
interface RagConfig {
  embeddingModel: 'bge-small-en-v1.5';
  embeddingDimensions: 384;
  defaultTopK: number;
  defaultCandidateK: number;
  defaultHybridWeight: number;
  defaultTokenBudget: number;
  chunkStrategy: ChunkStrategy;
  vectorBackend: 'auto' | VectorBackend;
  maxDocumentSizeMb: number;
  retrieval: RetrievalConfig;
  ranking: RankingConfig;
  contextBuilder: ContextBuilderConfig;
}

interface RetrievalConfig {
  rrfK: number;
  vectorOversample: number;
  cacheTtlMs: number;
  enableQueryExpansion: boolean;
  relaxFiltersOnEmpty: boolean;
}

interface RankingConfig {
  weights: { cosine: number; bm25: number; fusion: number };
  minFinalScore: number;
}

interface ContextBuilderConfig {
  defaultCitationStyle: CitationStyle;
  deduplicationThreshold: number;
  minChunkTokens: number;
}
```

## Erros

```typescript
type RagErrorCode =
  | 'INVALID_QUERY'
  | 'PACK_NOT_FOUND'
  | 'PACK_NOT_INDEXED'
  | 'INGESTION_FAILED'
  | 'EMBEDDING_FAILED'
  | 'RETRIEVAL_TIMEOUT'
  | 'INDEX_CORRUPT'
  | 'MODEL_NOT_LOADED';

class RagError extends Error {
  constructor(
    public readonly code: RagErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'RagError';
  }
}
```

## Injeção de Dependências

```typescript
interface RagEngineDependencies {
  embedding: EmbeddingServicePort;
  vectorIndex: VectorIndexPort;
  chunking: ChunkingServicePort;
  ranking: RankingServicePort;
  contextBuilder: ContextBuilderService;
  documentRepository: DocumentRepository;
  chunkRepository: ChunkRepository;
  config: RagConfig;
}

function createRagEngine(deps: RagEngineDependencies): RagEngine;
```

## Eventos de Domínio

```typescript
type RagDomainEvent =
  | { type: 'PackImportStarted'; payload: { packId: PackId } }
  | { type: 'PackImportCompleted'; payload: PackImportResult }
  | { type: 'PackImportFailed'; payload: { packId: PackId; error: PackImportError } }
  | { type: 'DocumentIngested'; payload: IngestDocumentResult }
  | { type: 'RagQueryExecuted'; payload: RetrievalMetadata }
  | { type: 'IndexRebuilt'; payload: RebuildStats };
```

## Exemplo de Uso — Teacher

```typescript
const rag = createRagEngine(deps);

const result = await rag.retrieve({
  query: `Explain the concept: ${concept.title}. ${concept.description ?? ''}`,
  packId: 'english',
  topK: 5,
  tokenBudget: 1500,
  hybridWeight: 0.6,
  filters: { conceptIds: [concept.id] },
  contextOptions: {
    citationStyle: 'footer',
    packTitle: 'English Fundamentals',
  },
});

await teacher.explain({
  topic: concept.title,
  ragContext: result.context,
  citations: result.citations,
});
```

## Exemplo de Uso — Import Pack

```typescript
const importResult = await rag.importPack(
  '/data/packs/english-pack-1.0.0',
  {
    onProgress: (p) => ui.setProgress(p.current / p.total, p.message),
  },
);

if (importResult.status === 'success') {
  console.log(`Indexed ${importResult.chunksIndexed} chunks`);
}
```

## Exemplo de Uso — Examiner

```typescript
const result = await rag.retrieve({
  query: `Examples and definitions for ${concept.id} ${exerciseType}`,
  packId: 'english',
  topK: 3,
  tokenBudget: 800,
  filters: { conceptIds: [concept.id] },
});

const exercise = await examiner.generate({
  conceptId: concept.id,
  type: 'fill_blank',
  difficulty: 0.55,
  ragContext: result.context,
});
```

## Versionamento da API

| Versão | Alterações |
|--------|------------|
| `1.0.0` | MVP — hybrid retrieval, 3 chunk strategies, sqlite-vec/hnswlib |
| `1.1.0` (plan) | Cross-encoder reranker, multilingual embeddings |

```typescript
const RAG_API_VERSION = '1.0.0';
```

## Relação com Outras APIs

| API | Relação |
|-----|---------|
| Learning API (Parte 5) | Consome `retrieve()` indiretamente |
| Memory API (Parte 4) | Partilha `EmbeddingPort` |
| LLM Runtime (Parte 3) | Fornece `EmbeddingPort` |
| Data API (Parte 8) | Repositories SQLite |

## Referências

- Pipeline: **01_RAG_Overview**
- Context Builder: **09_Context_Builder**
- Knowledge Packs: **08_Knowledge_Packs**
- RF-004: Parte 1

---

*A RAG API expõe retrieval offline como serviço tipado — da importação do pack ao contexto pronto para o LLM.*
