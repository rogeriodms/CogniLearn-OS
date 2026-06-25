# 03 — Hybrid Search (BM25 + Vector)

> **Pacote:** `core/rag-engine/src/retrieval/`  
> **Fusão:** Reciprocal Rank Fusion (RRF)

---

## 1. Objetivo

Documentar a **busca híbrida** que combina similaridade vectorial (semântica) e BM25 (lexical) para produzir candidatos robustos antes do ranking fino.

---

## 2. Pipeline

```
Query → embedQuery + tokenize
    → Vector k-NN (k=20) + BM25 FTS (k=20)
    → RRF Fusion → Candidate Set → Ranking
```

```mermaid
flowchart TB
    Q[Query] --> EQ[Embed Query]
    Q --> TQ[Tokenize]
    EQ --> VS[Vector Search k=20]
    TQ --> BM[BM25 FTS k=20]
    VS --> FU[RRF Fusion]
    BM --> FU
    FU --> FT[Metadata Filters]
    FT --> OUT[Candidates]
```

---

## 3. Contratos

```typescript
export interface RetrievalService {
  retrieve(request: RetrievalRequest): Promise<RetrievalResponse>;
  retrieveCandidates(request: RetrievalRequest): Promise<RetrievalCandidate[]>;
}

export interface RetrievalRequest {
  query: string;
  packId: string;
  candidateK?: number;
  hybridWeight?: number;
  filters?: RetrievalFilters;
  mode?: RetrievalMode;
}

export interface RetrievalCandidate {
  chunkId: string;
  vectorScore?: number;
  bm25Score?: number;
  fusionScore: number;
  sources: ('vector' | 'bm25')[];
  rankVector?: number;
  rankBm25?: number;
}

export interface RetrievalFilters {
  conceptIds?: string[];
  documentIds?: string[];
  domains?: string[];
  minChunkImportance?: number;
  language?: string;
  excludeChunkIds?: string[];
}
```

---

## 4. Parâmetros Default

| Parâmetro | Default |
|-----------|---------|
| `topK` (final) | 5 |
| `candidateK` | 20 |
| `hybridWeight` | 0.5 |
| `rrfK` | 60 |
| `minFusionScore` | 0.01 |
| `oversample` | 3 |

---

## 5. Canal Vector

```typescript
async function vectorSearch(
  query: string,
  packId: string,
  k: number,
): Promise<VectorHit[]> {
  const vector = await embeddingService.embedQuery(query);
  const hits = await vectorIndex.search({
    vector,
    k: k * OVERSAMPLE,
    packId,
  });
  return hits.slice(0, k).map((h, i) => ({
    chunkId: h.chunkId,
    vectorScore: h.similarity,
    rank: i + 1,
  }));
}
```

```
vectorScore = cosine_similarity(queryVector, chunkVector)  // ∈ [0, 1]
```

---

## 6. Canal BM25 (FTS5)

```sql
CREATE VIRTUAL TABLE rag_chunks_fts USING fts5(
  chunk_id UNINDEXED,
  content,
  document_id UNINDEXED,
  pack_id UNINDEXED,
  concept_ids,
  tokenize = 'porter unicode61'
);

SELECT chunk_id, bm25(rag_chunks_fts) AS bm25_score
FROM rag_chunks_fts
WHERE rag_chunks_fts MATCH ?
  AND pack_id = ?
ORDER BY bm25_score
LIMIT ?;
```

### Preparação query

```typescript
function prepareFtsQuery(text: string): string {
  const tokens = tokenize(text)
    .filter(t => !STOPWORDS.has(t))
    .map(t => `"${escape(t)}"`);
  return tokens.length <= 2 ? tokens.join(' AND ') : tokens.join(' OR ');
}
```

### Normalização BM25

```
bm25Norm = 1 / (1 + exp(-bm25_raw / scale))
```

`scale ≈ 5.0` para English MVP.

---

## 7. Fusão RRF

```
RRF_score(d) = Σ 1 / (k + rank_i(d))
```

Para cada chunk:

```
fusionScore = w_vec × RRF_vector(d) + w_bm25 × RRF_bm25(d)
```

Onde `w_vec = hybridWeight`, `w_bm25 = 1 - hybridWeight`, `k = 60`.

```typescript
function reciprocalRankFusion(
  vectorHits: RankedHit[],
  bm25Hits: RankedHit[],
  hybridWeight: number,
  k = 60,
): RetrievalCandidate[] {
  const scores = new Map<string, RetrievalCandidate>();

  for (const hit of vectorHits) {
    const rrf = 1 / (k + hit.rank);
    const existing = scores.get(hit.chunkId) ?? { chunkId: hit.chunkId, fusionScore: 0, sources: [] };
    existing.fusionScore += hybridWeight * rrf;
    existing.vectorScore = hit.score;
    existing.rankVector = hit.rank;
    existing.sources = [...existing.sources, 'vector'];
    scores.set(hit.chunkId, existing);
  }

  for (const hit of bm25Hits) {
    const rrf = 1 / (k + hit.rank);
    const existing = scores.get(hit.chunkId) ?? { chunkId: hit.chunkId, fusionScore: 0, sources: [] };
    existing.fusionScore += (1 - hybridWeight) * rrf;
    existing.bm25Score = hit.score;
    existing.rankBm25 = hit.rank;
    if (!existing.sources.includes('bm25')) existing.sources.push('bm25');
    scores.set(hit.chunkId, existing);
  }

  return [...scores.values()]
    .filter(c => c.fusionScore >= MIN_FUSION_SCORE)
    .sort((a, b) => b.fusionScore - a.fusionScore);
}
```

### Exemplo

| chunkId | rank vector | rank BM25 | RRF (k=60, w=0.5) |
|---------|-------------|-----------|-------------------|
| A | 1 | 3 | 0.5/61 + 0.5/63 = 0.0161 |
| B | 5 | 1 | 0.5/65 + 0.5/61 = 0.0159 |
| C | 2 | — | 0.5/62 = 0.0081 |

Chunks presentes em **ambos** os canais tendem a subir.

---

## 8. Modos de Retrieval

| Modo | hybridWeight | Uso |
|------|--------------|-----|
| `balanced` | 0.5 | Default |
| `semantic` | 0.85 | Perguntas conceituais |
| `lexical` | 0.15 | Termos exactos, vocabulário |

---

## 9. Filtros de Metadata

```typescript
function applyFilters(
  candidates: RetrievalCandidate[],
  chunks: Map<string, Chunk>,
  filters?: RetrievalFilters,
): RetrievalCandidate[] {
  if (!filters) return candidates;

  return candidates.filter(c => {
    const chunk = chunks.get(c.chunkId)!;
    if (filters.conceptIds?.length) {
      if (!chunk.conceptIds.some(id => filters.conceptIds!.includes(id)))
        return false;
    }
    if (filters.minChunkImportance !== undefined) {
      if (chunk.metadata.importance < filters.minChunkImportance) return false;
    }
    if (filters.excludeChunkIds?.includes(c.chunkId)) return false;
    return true;
  });
}
```

---

## 10. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M06-03-01 | RRF combina ambos canais | Unit |
| AC-M06-03-02 | candidateK=20 por canal | Unit |
| AC-M06-03-03 | Modo semantic usa weight 0.85 | Unit |
| AC-M06-03-04 | Filtros conceptIds aplicados | Integration |
| AC-M06-03-05 | Query híbrida < 100 ms | Benchmark |
| AC-M06-03-06 | Chunk em ambos canais pontua mais alto | Unit |

---

## 11. Referências

- [02_Embeddings.md](./02_Embeddings.md)
- [04_Ranking.md](./04_Ranking.md)
- Fase 1 `06_Retrieval.md`

---

*Hybrid search combina o melhor da semântica e do léxico — robusto a queries variadas.*
