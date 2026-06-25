# Ranking

## Objetivo

Documentar o **ranking** de candidatos RAG: combinação refinada de BM25 e similaridade coseno, boosts pedagógicos, diversidade e produção da lista final top-k entregue ao Context Builder.

## Posição no Pipeline

```
Retrieval (candidatos k=20) → Ranking → Top-K (k=5) → Context Builder
```

O retrieval produz candidatos com `fusionScore` RRF. O ranking **re-pontua** com sinais adicionais e produz ordem final.

## RankingService

```typescript
interface RankingService {
  rank(input: RankingInput): Promise<RankedChunk[]>;
}

interface RankingInput {
  candidates: RetrievalCandidate[];
  chunks: Map<string, Chunk>;
  query: string;
  request: RetrievalRequest;
}

interface RankedChunk {
  chunkId: string;
  content: string;
  documentId: string;
  conceptIds: string[];
  finalScore: number;
  vectorScore: number;
  bm25Score: number;
  boosts: RankingBoosts;
  metadata: ChunkMetadata;
}
```

## Fórmula de Score Final

```
finalScore =
    w_cos × vectorScore
  + w_bm25 × bm25Norm
  + w_fusion × fusionScoreNorm
  + conceptBoost
  + importanceBoost
  + freshnessBoost
  - redundancyPenalty
```

### Pesos Default (MVP)

| Componente | Peso | Descrição |
|------------|------|-----------|
| `w_cos` | 0.35 | Similaridade coseno |
| `w_bm25` | 0.30 | BM25 normalizado |
| `w_fusion` | 0.20 | RRF fusion score normalizado |
| Boosts | até +0.15 | Sinais pedagógicos |
| Penalty | até -0.10 | Redundância |

Todos os scores base normalizados para [0, 1] antes da combinação.

## Normalização de Scores

### Vector Score

Já em [0, 1] via cosine com vectors L2-normalized.

### BM25 Score

```typescript
function normalizeBm25(raw: number): number {
  // SQLite FTS5 bm25 returns negative values
  return 1 / (1 + Math.exp(raw / 5.0));
}
```

### Fusion Score

Min-max normalização no batch de candidatos:

```
fusionScoreNorm = (fusionScore - min) / (max - min + ε)
```

## Boosts Pedagógicos

### Concept Match Boost

Quando `filters.conceptIds` presente:

```
conceptBoost = chunk.conceptIds ∩ filters.conceptIds ≠ ∅ ? 0.08 : 0
```

Match exacto com conceito primário (primeiro da lista): `+0.04` adicional.

### Importance Boost

```
importanceBoost = chunk.metadata.importance × 0.05
```

Chunks de secções introdutórias ou conceitos core do documento pontuam mais.

### Section Heading Boost

Se query tokens overlap com `sectionHeading`:

```
headingOverlap = |queryTokens ∩ headingTokens| / |queryTokens|
headingBoost = headingOverlap × 0.04
```

### Document Priority Boost

Documentos referenciados directamente no `curriculum.json` para o conceito:

```
documentBoost = documentId ∈ concept.documentRefs ? 0.03 : 0
```

### Freshness Boost (User Docs)

Para namespace `user_docs`:

```
freshnessBoost = max(0, 0.02 × (1 - daysSinceIngest / 30))
```

## Penalização de Redundância

Evitar top-k com chunks quase idênticos:

```typescript
function applyDiversityPenalty(
  ranked: RankedChunk[],
  candidate: RankedChunk,
  selected: RankedChunk[],
): number {
  let penalty = 0;
  for (const s of selected) {
    if (s.documentId === candidate.documentId) {
      penalty += 0.03;   // mesmo documento
    }
    const sim = jaccardSimilarity(
      tokenize(s.content),
      tokenize(candidate.content),
    );
    if (sim > 0.7) penalty += 0.05;
  }
  return Math.min(penalty, 0.10);
}
```

### Maximal Marginal Relevance (MMR) — Opcional

Pós-MVP: re-ranking com MMR para diversidade explícita.

MVP: greedy selection com redundancy penalty.

## Algoritmo de Selecção Top-K

```mermaid
flowchart TD
    A[Compute finalScore all candidates] --> B[Sort descending]
    B --> C[selected = empty]
    C --> D{selected.length < topK?}
    D -->|Não| H[Return selected]
    D -->|Sim| E[Pick highest not penalized]
    E --> F[Apply redundancy penalty to rest]
    F --> G[Add to selected]
    G --> D
```

```typescript
function selectTopK(
  scored: ScoredCandidate[],
  topK: number,
): RankedChunk[] {
  const selected: RankedChunk[] = [];
  const remaining = [...scored].sort((a, b) => b.finalScore - a.finalScore);

  while (selected.length < topK && remaining.length > 0) {
    let bestIdx = 0;
    let bestAdjusted = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const penalty = applyDiversityPenalty(remaining, remaining[i], selected);
      const adjusted = remaining[i].finalScore - penalty;
      if (adjusted > bestAdjusted) {
        bestAdjusted = adjusted;
        bestIdx = i;
      }
    }

    selected.push(remaining.splice(bestIdx, 1)[0].toRankedChunk());
  }

  return selected;
}
```

## Combinação BM25 + Cosine — Intuição

| Tipo de query | Canal dominante |
|---------------|-----------------|
| "What is present simple?" | Cosine (semântica) |
| "irregular verb go" | BM25 (termos exactos) |
| "greet-hello examples" | BM25 (slug) + concept boost |
| "How to introduce yourself?" | Cosine + heading boost |

A fórmula híbrida equilibra ambos — não depender de um único canal.

## Tabela de Exemplo

Query: `"How do you say hello formally?"`

| chunkId | vector | bm25 | fusion | concept | final |
|---------|--------|------|--------|---------|-------|
| ch-042 | 0.82 | 0.65 | 0.91 | +0.12 | **0.89** |
| ch-017 | 0.78 | 0.72 | 0.85 | +0.08 | 0.84 |
| ch-088 | 0.71 | 0.45 | 0.62 | +0.00 | 0.68 |
| ch-042b | 0.80 | 0.60 | 0.88 | +0.12 | 0.86 (penalized -0.05 duplicate) |

`ch-042` seleccionado; `ch-042b` penalizado por similaridade com `ch-042`.

## Threshold de Corte

Candidatos com `finalScore < 0.25` excluídos mesmo que top-k não preenchido.

Se menos de 2 chunks acima do threshold:

→ Emitir warning `LOW_CONFIDENCE_RETRIEVAL`.
→ Context Builder usa fallback (descrição do conceito do grafo).

## Latência

| Operação | Target |
|----------|--------|
| Score 20 candidatos | < 15 ms |
| Diversity selection k=5 | < 10 ms |
| **Total ranking** | **< 30 ms** |

## Configuração

```typescript
interface RankingConfig {
  weights: {
    cosine: 0.35;
    bm25: 0.30;
    fusion: 0.20;
  };
  boosts: {
    conceptMatch: 0.08;
    conceptPrimary: 0.04;
    importanceMax: 0.05;
    headingMax: 0.04;
    documentRef: 0.03;
  };
  diversity: {
    sameDocumentPenalty: 0.03;
    highJaccardPenalty: 0.05;
    maxPenalty: 0.10;
  };
  minFinalScore: 0.25;
}
```

## Métricas de Avaliação

| Métrica | Descrição | Target |
|---------|-----------|--------|
| MRR@5 | Mean Reciprocal Rank | > 0.70 |
| NDCG@5 | Graded relevance | > 0.75 |
| Diversity@5 | Unique documents in top-5 | ≥ 3 |

Benchmarks com queries anotadas no pack English — Parte 10.

## Debug e Observabilidade

Modo debug (`RAG_DEBUG=true`) inclui no response:

```typescript
interface RankingDebugInfo {
  candidateScores: Array<{
    chunkId: string;
    breakdown: Record<string, number>;
  }>;
  penaltiesApplied: Array<{ chunkId: string; penalty: number; reason: string }>;
}
```

Útil para tuning de pesos sem rede.

## A/B de Pesos (Pós-MVP)

Pesos por domínio:

| Domínio | w_cos | w_bm25 |
|---------|-------|--------|
| vocabulary | 0.30 | 0.40 |
| grammar | 0.40 | 0.30 |
| listening | 0.45 | 0.25 |

Configurável em `pack.metadata.rankingProfile`.

## Referências

- Retrieval produz candidatos: **06_Retrieval**
- Context Builder consome ranked: **09_Context_Builder**
- Concept boosts ligam ao grafo: Parte 5 **03_Knowledge_Graph**
- API: **10_RAG_API** (`RankingServicePort`)

---

*O ranking transforma candidatos brutos numa lista priorizada pedagogicamente — balanceando relevância semântica, lexical e diversidade de fontes.*
