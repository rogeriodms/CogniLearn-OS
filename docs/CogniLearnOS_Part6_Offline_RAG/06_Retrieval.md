# Retrieval

## Objetivo

Documentar o subsistema de **retrieval** do RAG Engine: busca top-k, estratégia híbrida (vector + lexical), filtros, fusão de candidatos e parâmetros de configuração.

## Definição

**Retrieval** é a fase que, dado um query em linguagem natural, produz um conjunto de **candidatos** (chunks) relevantes antes do ranking fino e da construção de contexto.

```
Query → [Vector k-NN] + [BM25 FTS] → Fusion → Candidate Set (k=20) → Ranking → Top-5
```

## Arquitectura

```mermaid
flowchart TB
    Q[Query text] --> EQ[Embed query]
    Q --> TQ[Tokenize query]

    EQ --> VS[Vector Search k=20]
    TQ --> BM[BM25 FTS k=20]

    VS --> FU[Fusion RRF]
    BM --> FU

    FU --> FT[Metadata filters]
    FT --> RK[→ Ranking Service]
```

## RetrievalService

```typescript
interface RetrievalService {
  retrieve(request: RetrievalRequest): Promise<RetrievalResponse>;
  retrieveCandidates(request: RetrievalRequest): Promise<RetrievalCandidate[]>;
}

interface RetrievalCandidate {
  chunkId: string;
  vectorScore?: number;
  bm25Score?: number;
  fusionScore: number;
  sources: ('vector' | 'bm25')[];
}
```

## Parâmetros Default

| Parâmetro | Default | Descrição |
|-----------|---------|-----------|
| `topK` | 5 | Resultados finais após ranking |
| `candidateK` | 20 | Candidatos por canal (vector, BM25) |
| `hybridWeight` | 0.5 | 0=lexical only, 1=semantic only |
| `minFusionScore` | 0.01 | Descartar candidatos fracos |
| `oversample` | 3 | Vector search oversample para filtros |

## Canal 1 — Vector Retrieval

### Fluxo

1. `embedQuery(query)` → `Float32Array[384]`.
2. `vectorIndex.search({ vector, k: candidateK × oversample, packId })`.
3. Post-filter por metadata.
4. Top `candidateK` por `cosine similarity`.

### Score

```
vectorScore = cosine_similarity(queryVector, chunkVector)  // ∈ [0, 1]
```

## Canal 2 — Lexical Retrieval (BM25)

### FTS5 Schema

```sql
CREATE VIRTUAL TABLE rag_chunks_fts USING fts5(
  chunk_id UNINDEXED,
  content,
  document_id UNINDEXED,
  pack_id UNINDEXED,
  concept_ids,
  tokenize = 'porter unicode61'
);
```

### Query

```sql
SELECT
  chunk_id,
  bm25(rag_chunks_fts) AS bm25_score
FROM rag_chunks_fts
WHERE rag_chunks_fts MATCH ?
  AND pack_id = ?
ORDER BY bm25_score
LIMIT ?;
```

### Preparação da Query

```typescript
function prepareFtsQuery(text: string): string {
  const tokens = tokenize(text)
    .filter(t => !STOPWORDS.has(t))
    .map(t => `"${escape(t)}"`);
  return tokens.join(' OR ');   // permissivo; AND para queries curtas
}
```

### Normalização BM25

BM25 raw scores são negativos no SQLite FTS5. Normalizar:

```
bm25Norm = 1 / (1 + exp(-bm25_raw / scale))
```

`scale` calibrado por pack (~5.0 para English MVP).

## Fusão Híbrida

### Reciprocal Rank Fusion (RRF)

Combina rankings sem normalização de scores directa:

```
RRF_score(d) = Σ 1 / (k + rank_i(d))
```

`k = 60` (constante standard).

Para cada chunk `d`:

```
fusionScore = w_vec × RRF_vector(d) + w_bm25 × RRF_bm25(d)
```

Onde `w_vec = hybridWeight`, `w_bm25 = 1 - hybridWeight`.

### Alternativa — Score Linear (Pós-MVP)

```
fusionScore = hybridWeight × vectorScore + (1 - hybridWeight) × bm25Norm
```

MVP usa **RRF** — mais robusto com escalas diferentes.

### Exemplo

| chunkId | rank vector | rank BM25 | RRF (k=60) |
|---------|-------------|-----------|------------|
| A | 1 | 3 | 1/61 + 1/63 = 0.0323 |
| B | 5 | 1 | 1/65 + 1/61 = 0.0319 |
| C | 2 | — | 1/62 = 0.0161 |

Chunk presente em ambos os canais tende a subir.

## Modos de Retrieval

| Modo | `hybridWeight` | Uso |
|------|----------------|-----|
| Balanced | 0.5 | Default geral |
| Semantic | 0.85 | Perguntas conceituais |
| Lexical | 0.15 | Termos exactos, vocabulário |
| Vector only | 1.0 | Debug |
| BM25 only | 0.0 | Debug |

Agentes podem override por request.

## Filtros de Metadata

```typescript
interface RetrievalFilters {
  conceptIds?: string[];
  documentIds?: string[];
  domains?: string[];
  minChunkImportance?: number;
  language?: string;
  excludeChunkIds?: string[];
}
```

### Aplicação

```typescript
function applyFilters(
  candidates: RetrievalCandidate[],
  chunks: Map<string, Chunk>,
  filters?: RetrievalFilters,
): RetrievalCandidate[] {
  return candidates.filter(c => {
    const chunk = chunks.get(c.chunkId)!;
    if (filters?.conceptIds?.length) {
      if (!chunk.conceptIds.some(id => filters.conceptIds!.includes(id)))
        return false;
    }
    if (filters?.documentIds?.length) {
      if (!filters.documentIds.includes(chunk.documentId)) return false;
    }
    if (filters?.minChunkImportance) {
      if (chunk.metadata.importance < filters.minChunkImportance) return false;
    }
    return true;
  });
}
```

### Relaxação Progressiva

Se `results.length < topK`:

1. Remover `minChunkImportance`.
2. Expandir `conceptIds` para ancestrais no grafo.
3. Remover `documentIds` filter.
4. Log `RETRIEVAL_FILTER_RELAXED`.

## Query Expansion (Opcional MVP)

Para queries curtas (< 4 tokens):

```
expandedQuery = query + " " + concept.title + " " + concept.domain
```

Requer `filters.conceptIds[0]` — comum em Lesson/Exercise.

## Caching

```typescript
interface RetrievalCacheKey {
  queryHash: string;
  packId: string;
  filtersHash: string;
  hybridWeight: number;
}
```

TTL: 2 minutos. Invalidação ao re-indexar pack.

## Pipeline Completo

```mermaid
sequenceDiagram
    participant C as Consumer
    participant R as RetrievalService
    participant E as Embedding
    participant V as VectorIndex
    participant F as FTS5
    participant RK as Ranking

    C->>R: retrieve(request)
    R->>E: embedQuery
    par
        R->>V: search(k=60)
        V-->>R: vector candidates
    and
        R->>F: bm25 search(k=20)
        F-->>R: lexical candidates
    end
    R->>R: RRF fusion
    R->>R: apply filters
    R->>RK: rank(candidates, topK)
    RK-->>R: RankedChunk[]
    R->>R: contextBuilder
    R-->>C: RetrievalResponse
```

## Performance

| Etapa | Target |
|-------|--------|
| Embed query | < 50 ms |
| Vector search | < 80 ms |
| BM25 search | < 30 ms |
| Fusion + filter | < 10 ms |
| **Total retrieval** | **< 150 ms** |

## Qualidade — Recall@K

Conjunto de 50 queries gold do pack English:

| Config | Recall@5 |
|--------|----------|
| Vector only | 0.78 |
| BM25 only | 0.71 |
| Hybrid RRF 0.5 | **0.87** |

Hybrid é default por este motivo.

## Cenários de Borda

| Cenário | Comportamento |
|---------|---------------|
| Query vazia | Erro `INVALID_QUERY` |
| Pack sem índice | Trigger index; return `[]` + warning |
| Zero candidatos | Relax filters → curriculum fallback |
| Query muito longa | Truncar a 512 tokens antes de embed |
| Idioma misto | Usar `filters.language` se detectado |

## Integração com Agentes

### Teacher — Lesson

```typescript
await retrieve({
  query: `Explain: ${concept.title}. ${concept.description}`,
  packId,
  filters: { conceptIds: [concept.id] },
  topK: 5,
  tokenBudget: 1500,
  hybridWeight: 0.6,
});
```

### Examiner — Exercise

```typescript
await retrieve({
  query: `${exerciseType} exercise ${concept.title} examples`,
  packId,
  filters: { conceptIds: [concept.id] },
  topK: 3,
  tokenBudget: 800,
  hybridWeight: 0.5,
});
```

## Configuração

```typescript
interface RetrievalConfig {
  defaultTopK: 5;
  defaultCandidateK: 20;
  defaultHybridWeight: 0.5;
  rrfK: 60;
  vectorOversample: 3;
  cacheTtlMs: 120_000;
  enableQueryExpansion: true;
  relaxFiltersOnEmpty: true;
}
```

## Referências

- Vector index: **05_Vector_Index**
- Ranking fino: **07_Ranking**
- Context assembly: **09_Context_Builder**
- API: **10_RAG_API**

---

*Retrieval híbrido combina semântica vectorial e precisão lexical — maximizando recall antes do ranking e da montagem de contexto.*
