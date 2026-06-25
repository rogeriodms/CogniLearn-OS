# 04 — Ranking

> **Pacote:** `core/rag-engine/src/ranking/`  
> **Input:** Candidatos fusionados (k=20)  
> **Output:** Top-K ranked (k=5)

---

## 1. Objetivo

Re-pontuar candidatos com sinais pedagógicos adicionais e seleccionar top-k com penalização de redundância.

---

## 2. Fórmula de Score Final

```
finalScore =
    w_cos × vectorScore
  + w_bm25 × bm25Norm
  + w_fusion × fusionScoreNorm
  + conceptBoost
  + importanceBoost
  + headingBoost
  + documentBoost
  + freshnessBoost
  - redundancyPenalty
```

### Pesos Default

| Componente | Peso |
|------------|------|
| `w_cos` | 0.35 |
| `w_bm25` | 0.30 |
| `w_fusion` | 0.20 |
| Boosts | até +0.15 |
| Penalty | até -0.10 |

---

## 3. Contratos

```typescript
export interface RankingService {
  rank(input: RankingInput): Promise<RankedChunk[]>;
}

export interface RankedChunk {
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

export interface RankingBoosts {
  concept: number;
  importance: number;
  heading: number;
  document: number;
  freshness: number;
  redundancyPenalty: number;
}
```

---

## 4. Boosts Pedagógicos

### Concept Match (+0.08, exact +0.04)

```typescript
function conceptBoost(chunk: Chunk, filters?: RetrievalFilters): number {
  if (!filters?.conceptIds?.length) return 0;
  const overlap = chunk.conceptIds.filter(id => filters.conceptIds!.includes(id));
  if (overlap.length === 0) return 0;
  const exact = chunk.conceptIds[0] === filters.conceptIds[0] ? 0.04 : 0;
  return 0.08 + exact;
}
```

### Importance (+0.05 × importance)

```
importanceBoost = chunk.metadata.importance × 0.05
```

### Heading Overlap (+0.04 max)

```
headingBoost = |queryTokens ∩ headingTokens| / |queryTokens| × 0.04
```

### Document Priority (+0.03)

Chunks de documentos referenciados no `curriculum.json` para o conceito.

### Freshness (user_docs)

```
freshnessBoost = max(0, 0.02 × (1 - daysSinceIngest / 30))
```

---

## 5. Penalização de Redundância

```typescript
function applyDiversityPenalty(
  candidate: RankedChunk,
  selected: RankedChunk[],
): number {
  let penalty = 0;
  for (const s of selected) {
    if (s.documentId === candidate.documentId) penalty += 0.03;
    const sim = jaccardSimilarity(tokenize(s.content), tokenize(candidate.content));
    if (sim > 0.7) penalty += 0.05;
  }
  return Math.min(penalty, 0.10);
}
```

---

## 6. Selecção Greedy Top-K

```mermaid
flowchart TD
    A[Score all candidates] --> B[Sort descending]
    B --> C[selected = empty]
    C --> D{len < topK?}
    D -->|Não| H[Return]
    D -->|Sim| E[Pick best adjusted score]
    E --> F[Add to selected]
    F --> D
```

```typescript
function selectTopK(scored: ScoredCandidate[], topK: number): RankedChunk[] {
  const selected: RankedChunk[] = [];
  const remaining = [...scored].sort((a, b) => b.finalScore - a.finalScore);

  while (selected.length < topK && remaining.length > 0) {
    let bestIdx = 0;
    let bestAdjusted = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const penalty = applyDiversityPenalty(remaining[i], selected);
      const adjusted = remaining[i].finalScore - penalty;
      if (adjusted > bestAdjusted) {
        bestAdjusted = adjusted;
        bestIdx = i;
      }
    }

    selected.push(remaining.splice(bestIdx, 1)[0]);
  }

  return selected;
}
```

---

## 7. Normalização

```typescript
function normalizeBm25(raw: number): number {
  return 1 / (1 + Math.exp(raw / 5.0));
}

function normalizeFusionBatch(scores: number[]): number[] {
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  return scores.map(s => (s - min) / (max - min + 1e-8));
}
```

---

## 8. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M06-04-01 | Top-5 retornado por default | Unit |
| AC-M06-04-02 | conceptBoost aplicado com filtro | Unit |
| AC-M06-04-03 | Redundância penaliza chunks similares | Unit |
| AC-M06-04-04 | Pesos w_cos+w_bm25+w_fusion = 0.85 base | Unit |
| AC-M06-04-05 | Mesmos candidatos → mesma ordem (determinismo) | Unit |

---

## 9. Referências

- [03_Hybrid_Search.md](./03_Hybrid_Search.md)
- [05_Reranking.md](./05_Reranking.md)
- Fase 1 `07_Ranking.md`

---

*Ranking transforma candidatos brutos numa lista pedagógicamente optimizada.*
