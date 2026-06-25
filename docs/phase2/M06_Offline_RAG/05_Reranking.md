# 05 — Reranking (Cross-Encoder Opcional)

> **Pacote:** `core/rag-engine/src/reranking/`  
> **Default MVP:** Desactivado (`RERANK_ENABLED=false`)

---

## 1. Objetivo

Documentar o **reranking opcional** com cross-encoder local para refinamento de ordem após ranking heurístico. Melhora precisão em queries ambíguas ao custo de latência adicional.

---

## 2. Posição no Pipeline

```
Hybrid Search → Ranking (top-20) → Reranking (top-5) → Context Builder
```

```mermaid
flowchart LR
    RANK[Ranked top-20] --> CE{Cross-Encoder?}
    CE -->|Sim| RER[RerankService]
    CE -->|Não| PASS[Pass-through]
    RER --> TOP[Top-5]
    PASS --> TOP
```

---

## 3. Quando Activar

| Condição | Recomendação |
|----------|--------------|
| Desktop, RAM > 8 GB | Opcional ON |
| Mobile | OFF (default) |
| Query ambígua (low top score) | ON se disponível |
| Latência crítica (Teacher streaming) | OFF |

```typescript
function shouldRerank(request: RagQueryRequest, topScore: number): boolean {
  if (!config.rerank.enabled) return false;
  if (request.rerank === false) return false;
  if (request.rerank === true) return true;
  return topScore < 0.6; // heurística ambiguidade
}
```

---

## 4. Modelo Cross-Encoder (Opcional)

| Propriedade | Valor sugerido |
|-------------|----------------|
| Modelo | `cross-encoder/ms-marco-MiniLM-L-6-v2` |
| Input | `(query, chunk_text)` pairs |
| Output | Score relevância ∈ ℝ |
| Tamanho | ~80 MB |
| Runtime | ONNX / llama.cpp classifier head |

**Nota MVP:** O reranking é **opcional**. Sem modelo instalado, pipeline funciona com ranking apenas.

---

## 5. Contratos

```typescript
export interface RerankingService {
  rerank(input: RerankInput): Promise<RankedChunk[]>;
  isAvailable(): boolean;
}

export interface RerankInput {
  query: string;
  candidates: RankedChunk[];
  topK: number;
}

export interface RerankConfig {
  enabled: boolean;
  modelId: string;
  maxPairs: number;       // default 20
  scoreBlend: number;     // 0.7 rerank + 0.3 original
}
```

---

## 6. Algoritmo

```typescript
async function rerank(input: RerankInput): Promise<RankedChunk[]> {
  if (!isAvailable()) return input.candidates.slice(0, input.topK);

  const pairs = input.candidates.slice(0, config.rerank.maxPairs).map(c => ({
    query: input.query,
    document: c.content,
    chunkId: c.chunkId,
  }));

  const ceScores = await crossEncoder.predictBatch(pairs);

  const blended = input.candidates.map((c, i) => {
    const ceScore = ceScores[i] ?? 0;
    const ceNorm = sigmoid(ceScore);
    const blendedScore =
      config.rerank.scoreBlend * ceNorm +
      (1 - config.rerank.scoreBlend) * c.finalScore;
    return { ...c, finalScore: blendedScore, rerankScore: ceNorm };
  });

  return blended
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, input.topK);
}
```

### Blending

```
finalBlended = α × crossEncoderNorm + (1 - α) × rankingScore
```

Default `α = 0.7` — confia mais no cross-encoder quando disponível.

---

## 7. Fallback

| Situação | Comportamento |
|----------|---------------|
| Modelo ausente | Skip rerank, usar ranking |
| Timeout > 200 ms | Skip rerank |
| OOM | Desactivar até restart |
| `RERANK_ENABLED=false` | Pass-through |

```typescript
async function rerankWithFallback(input: RerankInput): Promise<RankedChunk[]> {
  try {
    return await Promise.race([
      rerank(input),
      timeout(200).then(() => { throw new Error('RERANK_TIMEOUT'); }),
    ]);
  } catch {
    return input.candidates.slice(0, input.topK);
  }
}
```

---

## 8. Performance

| Cenário | Target |
|---------|--------|
| 20 pairs rerank | < 200 ms desktop |
| Skip (fallback) | 0 ms overhead |
| Memória modelo | < 150 MB |

---

## 9. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M06-05-01 | Pipeline funciona com rerank OFF | E2E |
| AC-M06-05-02 | Fallback em timeout | Unit |
| AC-M06-05-03 | Blending α=0.7 aplicado | Unit |
| AC-M06-05-04 | `isAvailable()` reflecte modelo | Unit |
| AC-M06-05-05 | topK respeitado após rerank | Unit |

---

## 10. Referências

- [04_Ranking.md](./04_Ranking.md)
- [06_Context_Builder.md](./06_Context_Builder.md)
- M07 AI Runtime

---

*Reranking opcional eleva precisão quando recursos permitem — sem bloquear o MVP offline.*
