# M06 — Offline RAG

> **Módulo:** `core/rag-engine/`  
> **Fase 2 · Engenharia implementável**  
> **Dependências:** M02 (SQLite), M07 (embeddings via AI Runtime)  
> **Consumidores:** M08 (Teacher, Examiner), M10 (Knowledge Packs)

---

## 1. Objetivo e Escopo

O **Offline RAG Engine** indexa documentos de Knowledge Packs localmente e recupera passagens relevantes para fundamentar respostas dos agentes — **100% offline**, sem chamadas de rede.

### Pipeline

```
Ingest → Chunking → Embeddings → Index (Vector + FTS)
    → Query → Hybrid Search → Ranking → Reranking → Context Builder
```

### Documentos do módulo

| # | Documento | Foco |
|---|-----------|------|
| 01 | [Semantic Chunking](./01_Semantic_Chunking.md) | Divisão pedagógica |
| 02 | [Embeddings](./02_Embeddings.md) | bge-small-en-v1.5 |
| 03 | [Hybrid Search](./03_Hybrid_Search.md) | BM25 + vector |
| 04 | [Ranking](./04_Ranking.md) | Score final top-k |
| 05 | [Reranking](./05_Reranking.md) | Cross-encoder opcional |
| 06 | [Context Builder](./06_Context_Builder.md) | Prompt-ready context |

---

## 2. Arquitetura

```mermaid
flowchart TB
    subgraph Ingest
        DOC[Documents] --> CH[ChunkingService]
        CH --> EMB[EmbeddingService]
        EMB --> VEC[VectorIndex]
        EMB --> FTS[FTS5 Index]
    end

    subgraph Query
        Q[Query] --> RET[RetrievalService]
        RET --> VEC
        RET --> FTS
        RET --> FUS[Fusion RRF]
        FUS --> RANK[RankingService]
        RANK --> RER[RerankingService]
        RER --> CTX[ContextBuilder]
    end

    CTX --> AGENTS[M08 Agents]
```

### Estrutura de pastas

```
core/rag-engine/
├── src/
│   ├── chunking/
│   ├── embeddings/
│   ├── retrieval/
│   ├── ranking/
│   ├── reranking/
│   ├── context/
│   ├── ingest/
│   └── ports/RagPort.ts
└── tests/
```

---

## 3. Contrato Principal — RagPort

```typescript
export interface RagPort {
  /** Indexa pack completo */
  indexPack(packId: string): Promise<IndexResult>;

  /** Retrieval + ranking + context numa chamada */
  retrieveContext(request: RagQueryRequest): Promise<RagContextResult>;

  /** Apenas candidatos (debug) */
  retrieveCandidates(request: RagQueryRequest): Promise<RetrievalCandidate[]>;

  /** Estado do índice */
  getIndexStatus(packId: string): Promise<IndexStatus>;
}

export interface RagQueryRequest {
  query: string;
  packId: string;
  topK?: number;
  tokenBudget?: number;
  filters?: RetrievalFilters;
  mode?: RetrievalMode;
  rerank?: boolean;
}

export interface RagContextResult {
  context: string;
  citations: Citation[];
  chunks: RankedChunk[];
  metadata: RagQueryMetadata;
}

export type RetrievalMode = 'balanced' | 'semantic' | 'lexical';
```

---

## 4. Modelo de Dados — Chunk

```typescript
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

export type ChunkStrategy = 'semantic' | 'fixed' | 'recursive';
```

---

## 5. Performance (NFR)

| Operação | Target |
|----------|--------|
| Indexação pack MVP (~500 chunks) | < 2 min |
| `retrieveContext()` | < 300 ms |
| Embedding query | < 50 ms |
| Hybrid search (k=20) | < 100 ms |

---

## 6. Invariantes

| ID | Regra |
|----|-------|
| INV-RAG-01 | Mesmo modelo em index e query (`bge-small-en-v1.5`) |
| INV-RAG-02 | Vectors L2-normalized antes de armazenar |
| INV-RAG-03 | `topK` default = 5 |
| INV-RAG-04 | Context respeita `tokenBudget` |
| INV-RAG-05 | RAG 100% offline — zero network |

---

## 7. Critérios de Aceite do Módulo

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M06-00-01 | Pipeline ingest → retrieve funcional offline | E2E |
| AC-M06-00-02 | Top-5 relevante em queries de teste English MVP | Benchmark |
| AC-M06-00-03 | Indexação < 2 min pack MVP | Performance |
| AC-M06-00-04 | `RagPort` exportado via `core/rag-engine` | Integration |
| AC-M06-00-05 | Import `.ckp` externo indexa correctamente | Integration |

---

## 8. Referências

- Fase 1 Part 6 Offline RAG
- M07 AI Runtime — embedding inference
- M08 Teacher, Examiner
- M10 Knowledge Packs

---

*O RAG offline garante que os agentes fundamentam respostas no material do curso — sem depender de internet.*
