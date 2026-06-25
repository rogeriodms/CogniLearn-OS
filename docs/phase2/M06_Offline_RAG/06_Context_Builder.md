# 06 — Context Builder

> **Pacote:** `core/rag-engine/src/context/`  
> **Output:** String prompt-ready + citações

---

## 1. Objetivo

Transformar `RankedChunk[]` num bloco de texto injectável nos prompts LLM, respeitando token budget, deduplicando e formatando citações rastreáveis.

---

## 2. Pipeline

```
RankedChunk[] (top-5) → Deduplicate → Filter → Format → Truncate → Context + Citations
```

```mermaid
flowchart TD
    A[Ranked chunks] --> B[Deduplicate Jaccard]
    B --> C[Filter min score/tokens]
    C --> D[Build header]
    D --> E[For each chunk]
    E --> F{Fits budget?}
    F -->|Sim| G[Append + citation]
    F -->|Não| H[Truncate or drop]
    G --> E
    H --> E
    E -->|done| I[Footer + Result]
```

---

## 3. Contratos

```typescript
export interface ContextBuilderService {
  build(input: ContextBuildInput): Promise<ContextBuildResult>;
  estimateTokens(text: string): number;
}

export interface ContextBuildInput {
  chunks: RankedChunk[];
  query: string;
  tokenBudget: number;
  options?: ContextBuildOptions;
}

export interface ContextBuildOptions {
  includeCitations?: boolean;
  citationStyle?: 'inline' | 'footer';
  separator?: string;
  deduplicationThreshold?: number;
  minChunkTokens?: number;
  language?: string;
  packTitle?: string;
}

export interface ContextBuildResult {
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

export interface Citation {
  index: number;
  chunkId: string;
  documentId: string;
  documentTitle?: string;
  sectionHeading?: string;
  excerpt: string;
  score: number;
}
```

---

## 4. Token Budget por Consumidor

| Consumidor | tokenBudget | Overhead sistema |
|------------|-------------|------------------|
| Teacher (Lesson) | 1500 | ~500 |
| Examiner (Exercise) | 800 | ~400 |
| Planner (indirecto) | 500 | — |
| Memory consolidation | 600 | — |

```
availableBudget = tokenBudget - overhead - safetyMargin(10%)
```

---

## 5. Formato de Saída

```markdown
## Material de Referência

Os excertos seguintes provêm dos materiais do curso. Use-os como fonte primária.

[1] (doc-greetings-01 — Saying Hello)
Hello! The most common greeting in English is "hello"...

[2] (doc-greetings-01 — Formal Greetings)
In formal contexts, use "Good morning" before noon...

---
Use apenas informação dos excertos acima. Se incerto, diga-o.
```

---

## 6. Pseudocódigo

```typescript
async function build(input: ContextBuildInput): Promise<ContextBuildResult> {
  const { chunks, tokenBudget, options } = input;
  const threshold = options?.deduplicationThreshold ?? 0.65;

  const deduped = deduplicateChunks(chunks, threshold);
  const header = renderHeader(options);
  let tokensUsed = estimateTokens(header);
  const citations: Citation[] = [];
  const skipped: DroppedChunk[] = [];
  let body = header;

  for (const chunk of deduped) {
    if (chunk.finalScore < 0.25) {
      skipped.push({ chunkId: chunk.chunkId, reason: 'low_score' });
      continue;
    }

    const formatted = formatChunk(chunk, citations.length + 1, options);
    const chunkTokens = estimateTokens(formatted);

    if (tokensUsed + chunkTokens > tokenBudget) {
      const truncated = truncateToBudget(chunk, tokenBudget - tokensUsed, options);
      if (!truncated) {
        skipped.push({ chunkId: chunk.chunkId, reason: 'budget' });
        continue;
      }
      body += truncated.text;
      tokensUsed += truncated.tokens;
      citations.push(truncated.citation);
    } else {
      body += formatted;
      tokensUsed += chunkTokens;
      citations.push(createCitation(chunk, citations.length + 1));
    }
  }

  body += renderFooter(options);

  return {
    context: body,
    citations,
    tokensUsed,
    chunksIncluded: citations.length,
    chunksSkipped: skipped,
    metadata: {
      budgetUtilization: tokensUsed / tokenBudget,
      deduplicationRemoved: chunks.length - deduped.length,
    },
  };
}
```

### Deduplicação

```typescript
function deduplicateChunks(chunks: RankedChunk[], threshold: number): RankedChunk[] {
  const result: RankedChunk[] = [];
  for (const chunk of chunks) {
    const isDupe = result.some(existing =>
      jaccardSimilarity(tokenize(existing.content), tokenize(chunk.content)) > threshold,
    );
    if (!isDupe) result.push(chunk);
  }
  return result;
}
```

### Truncagem de chunk

```typescript
function truncateToBudget(
  chunk: RankedChunk,
  remainingTokens: number,
  options?: ContextBuildOptions,
): { text: string; tokens: number; citation: Citation } | null {
  if (remainingTokens < 50) return null;

  const sentences = splitSentences(chunk.content);
  let text = '';
  let tokens = 0;

  for (const sentence of sentences) {
    const sTokens = estimateTokens(sentence);
    if (tokens + sTokens > remainingTokens) break;
    text += sentence + ' ';
    tokens += sTokens;
  }

  if (tokens < 30) return null;

  return {
    text: formatTruncatedChunk(chunk, text, options),
    tokens,
    citation: createCitation(chunk, 0, text),
  };
}
```

---

## 7. Estimativa de Tokens

MVP: `tokens ≈ ceil(charCount / 4)`

Pós-MVP: tokenizer Qwen3 via M07.

---

## 8. Determinismo

Mesmos chunks + mesmas opções → mesmo `context` string. Ordem preserva ranking.

---

## 9. Integração M08

```typescript
// Teacher prompt variable
const ragResult = await ragPort.retrieveContext({
  query: userQuestion,
  packId: session.packId,
  tokenBudget: 1500,
  filters: { conceptIds: [currentConceptId] },
});

const prompt = promptEngine.resolve('teacher', {
  rag_context: ragResult.context,
  // ...
});
```

---

## 10. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M06-06-01 | tokensUsed ≤ tokenBudget | Unit |
| AC-M06-06-02 | Citações indexadas [1]..[n] | Unit |
| AC-M06-06-03 | Deduplicação remove sim > 0.65 | Unit |
| AC-M06-06-04 | Chunks low score < 0.25 excluídos | Unit |
| AC-M06-06-05 | Determinismo mesmo input | Unit |
| AC-M06-06-06 | RF-004 AC-05 budget respeitado | Integration |

---

## 11. Referências

- [04_Ranking.md](./04_Ranking.md)
- M07 [02_Context_Management.md](../M07_AI_Runtime/02_Context_Management.md)
- M08 Teacher, Examiner
- Fase 1 `09_Context_Builder.md`

---

*O Context Builder é a ponte entre retrieval e LLM — texto limpo, citável e dentro do budget.*
