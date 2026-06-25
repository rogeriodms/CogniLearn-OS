# RAG Overview

## Objetivo

Apresentar a **arquitectura completa do pipeline RAG offline**: componentes, fluxos de dados, modos de operação e integração com agentes e Knowledge Packs.

## O Que é RAG no CogniLearn OS?

**Retrieval-Augmented Generation** combina:

1. **Retrieval** — busca vectorial e lexical em documentos locais.
2. **Augmentation** — injecção dos trechos relevantes no prompt do LLM.
3. **Generation** — LLM produz explicação/exercício fundamentado.

Sem RAG, o LLM local (4B params) alucina ou generaliza. Com RAG, ancora-se no curriculum do pack.

## Diagrama de Arquitectura

```mermaid
flowchart TB
    subgraph Sources
        KP[Knowledge Pack]
        UP[User documents]
    end

    subgraph IngestionPipeline
        DI[Document Ingestion]
        CH[Chunking]
        EM[Embeddings bge-small-en-v1.5]
        VI[Vector Index]
        FTS[FTS5 BM25 Index]
    end

    subgraph QueryPipeline
        QE[Query Embedding]
        RT[Retrieval top-k]
        RK[Ranking hybrid]
        CB[Context Builder]
    end

    subgraph Consumers
        TE[Teacher Engine]
        EX[Examiner Engine]
        ME[Memory Engine]
    end

    KP --> DI
    UP --> DI
    DI --> CH
    CH --> EM
    EM --> VI
    CH --> FTS

    TE --> RT
    EX --> RT
    RT --> QE
    QE --> VI
    RT --> FTS
    RT --> RK
    RK --> CB
    CB --> TE
    CB --> EX
    ME -.-> EM
```

## Modos de Operação

### 1. Import de Knowledge Pack (Batch)

Disparado pelo `content-engine` na importação:

```
manifest validado → documentos → chunk → embed → index → verify checksums
```

Packs podem incluir **embeddings pré-computados** — skip re-embed se modelo e hash coincidem.

### 2. Indexação Incremental

Quando documento individual é adicionado ou actualizado:

```
diff documento → re-chunk afectado → re-embed chunks novos → update índice
```

Chunks obsoletos marcados `status = tombstone`; purge periódico.

### 3. Query Online (Runtime)

Durante sessão de aprendizagem:

```
query text + filters → embed query → hybrid retrieval → rank → context string
```

Latência crítica — target < 200 ms total.

## Componentes Detalhados

### Document Ingestion

- Parsers para MD, TXT, PDF.
- Normalização Unicode, remoção de boilerplate PDF.
- Metadata: `documentId`, `title`, `conceptIds`, `language`.
- Ver **02_Document_Ingestion**.

### Chunking Service

- Estratégias: semântica (default), fixa, recursiva.
- Overlap configurável para continuidade.
- Ver **03_Chunking**.

### Embedding Service

- Modelo `bge-small-en-v1.5` via `EmbeddingPort`.
- Batch para indexação; single para query.
- L2 normalization obrigatória.
- Ver **04_Embeddings**.

### Vector Index

- Primário: **sqlite-vec** (extensão SQLite).
- Fallback: **hnswlib** em memória com persistência binária.
- Ver **05_Vector_Index**.

### Retrieval Service

- Top-k vector search (default k=20 candidatos).
- Top-k BM25 lexical (default k=20).
- Fusão híbrida antes do ranking final.
- Ver **06_Retrieval**.

### Ranking Service

- Combina BM25 + cosine similarity.
- Boost por `conceptId` match e `importance`.
- Ver **07_Ranking**.

### Context Builder

- Monta bloco de texto dentro do token budget.
- Deduplicação por similaridade e `documentId`.
- Citações estruturadas para UI.
- Ver **09_Context_Builder**.

## Fluxo de Indexação

```mermaid
sequenceDiagram
    participant CE as Content Engine
    participant RG as RAG Engine
    participant LLM as Embedding Runtime
    participant DB as SQLite

    CE->>RG: importPack(packPath)
    RG->>RG: validate manifest
    loop cada documento
        RG->>RG: parse + normalize
        RG->>RG: chunk
        alt embeddings precomputed
            RG->>RG: load vectors from pack
        else
            RG->>LLM: embedBatch(chunks)
            LLM-->>RG: vectors
        end
        RG->>DB: upsert chunks + embeddings
        RG->>DB: update FTS index
    end
    RG->>RG: build vector index
    RG-->>CE: ImportResult
```

## Fluxo de Query

```mermaid
sequenceDiagram
    participant AG as Agent (Teacher/Examiner)
    participant RG as RAG Engine
    participant LLM as Embedding Runtime
    participant DB as SQLite

    AG->>RG: retrieve(RetrievalRequest)
    RG->>LLM: embed(query)
    LLM-->>RG: queryVector
    par Vector search
        RG->>DB: vec_search(k=20)
    and BM25 search
        RG->>DB: fts_search(k=20)
    end
    RG->>RG: fuse + rank
    RG->>RG: contextBuilder(chunks, budget)
    RG-->>AG: RetrievalResponse
```

## RetrievalRequest Típico

```typescript
interface RetrievalRequest {
  query: string;
  packId: string;
  topK?: number;                    // default 5 após ranking
  candidateK?: number;              // default 20 pré-ranking
  tokenBudget?: number;               // para context builder
  filters?: RetrievalFilters;
  hybridWeight?: number;              // 0=BM25 only, 1=vector only, 0.5=balanced
}

interface RetrievalFilters {
  conceptIds?: string[];
  documentIds?: string[];
  domains?: string[];
  minChunkImportance?: number;
  language?: string;
}
```

## RetrievalResponse

```typescript
interface RetrievalResponse {
  chunks: RankedChunk[];
  context: string;                    // Pronto para prompt
  citations: Citation[];
  metadata: {
    queryVectorCached: boolean;
    retrievalLatencyMs: number;
    rankingLatencyMs: number;
    totalCandidates: number;
  };
}

interface RankedChunk {
  chunkId: string;
  documentId: string;
  content: string;
  score: number;
  vectorScore: number;
  bm25Score: number;
  conceptIds: string[];
  metadata: ChunkMetadata;
}
```

## Integração com Agentes

### Teacher Engine

```typescript
const rag = await ragEngine.retrieve({
  query: `Explain concept ${conceptId}: ${concept.title}`,
  packId,
  filters: { conceptIds: [conceptId] },
  tokenBudget: 1500,
});
const lesson = await teacher.explain({ context: rag.context, citations: rag.citations });
```

### Examiner Engine

```typescript
const rag = await ragEngine.retrieve({
  query: `Generate ${exerciseType} exercise for ${conceptId}`,
  packId,
  filters: { conceptIds: [conceptId] },
  tokenBudget: 800,
});
```

## Cache

| Cache | TTL | Chave |
|-------|-----|-------|
| Query embedding | 5 min | hash(query normalizada) |
| Retrieval result | 2 min | hash(request) |
| Document parse | Indefinido | documentHash |

Invalidação ao re-indexar pack.

## Falhas e Degradação

| Cenário | Fallback |
|---------|----------|
| sqlite-vec indisponível | hnswlib in-memory |
| Embedding timeout | Retry 1× → curriculum.json excerpt |
| Zero results | Expandir filtros; usar descrição do conceito |
| Pack não indexado | Trigger background index; resposta vazia temporária |
| Token budget excedido | Context builder trunca por score |

## Segurança e Privacidade

- Documentos do utilizador indexados em namespace separado (`user_docs`).
- Nenhum upload automático.
- Chunks de user docs excluídos de telemetria.
- PDF parser sandboxed — limite 50 MB por ficheiro.

## Observabilidade

Eventos locais (analytics-engine):

| Evento | Campos |
|--------|--------|
| `rag_index_completed` | packId, chunkCount, durationMs |
| `rag_query` | latencyMs, resultCount, hybridWeight |
| `rag_cache_hit` | cacheType |
| `rag_fallback` | reason |

## Configuração Global

```typescript
interface RagConfig {
  embeddingModel: 'bge-small-en-v1.5';
  embeddingDimensions: 384;
  defaultTopK: 5;
  defaultCandidateK: 20;
  defaultHybridWeight: 0.5;
  defaultTokenBudget: 2048;
  chunkStrategy: 'semantic' | 'fixed' | 'recursive';
  vectorBackend: 'sqlite-vec' | 'hnswlib';
  maxDocumentSizeMb: 50;
}
```

Defaults em `packages/rag-engine/config/default.json`.

## Métricas de Qualidade

| Métrica | Método | Target |
|---------|--------|--------|
| Recall@5 | Benchmark queries do pack | > 0.85 |
| MRR | Mean reciprocal rank | > 0.70 |
| Latência p95 query | Performance test | < 200 ms |
| Index size | Chunks × 384 × 4 bytes | Monitorar |

Benchmarks em Parte 10 Quality Testing.

## Roadmap

| Versão | Feature |
|--------|---------|
| MVP | MD/TXT/PDF, hybrid retrieval, precomputed embeddings |
| 1.1 | Reranker cross-encoder leve |
| 1.2 | Multilingual embeddings |
| 2.0 | User document RAG na UI |

## Referências

- Ingestão: **02_Document_Ingestion**
- Packs: **08_Knowledge_Packs**
- API: **10_RAG_API**
- RF-004: Parte 1 **05_Functional_Requirements**

---

*O RAG offline é a ponte entre o curriculum estruturado e a geração local — ancorando cada resposta do LLM em evidência recuperável.*
