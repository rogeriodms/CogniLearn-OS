# Context Builder

## Objetivo

Documentar o **Context Builder** do RAG Engine: montagem do bloco de texto injectado nos prompts LLM, gestão de token budget, deduplicação, formatação de citações e truncagem inteligente.

## Papel no Pipeline

```
RankedChunk[] (top-5) → Context Builder → context string + citations
                                              │
                                              ▼
                                    Teacher / Examiner prompts
```

O Context Builder é a última etapa antes do consumidor — transforma chunks ranked em **prompt-ready context**.

## Requisitos

| Requisito | Origem |
|-----------|--------|
| Respeitar token budget do LLM | RF-004 AC-05 |
| Evitar redundância | Qualidade de geração |
| Citações rastreáveis | UI Lesson + debug |
| Determinismo | Mesmos chunks → mesmo context |
| Priorizar score | Chunks melhor ranked primeiro |

## ContextBuilderService

```typescript
interface ContextBuilderService {
  build(input: ContextBuildInput): Promise<ContextBuildResult>;
  estimateTokens(text: string): number;
}

interface ContextBuildInput {
  chunks: RankedChunk[];
  query: string;
  tokenBudget: number;
  options?: ContextBuildOptions;
}

interface ContextBuildOptions {
  includeCitations?: boolean;       // default true
  citationStyle?: 'inline' | 'footer';
  separator?: string;
  headerTemplate?: string;
  deduplicationThreshold?: number;  // jaccard, default 0.65
  minChunkTokens?: number;          // skip tiny chunks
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
    budgetUtilization: number;      // tokensUsed / tokenBudget
    deduplicationRemoved: number;
  };
}

interface Citation {
  index: number;                    // [1], [2]...
  chunkId: string;
  documentId: string;
  documentTitle?: string;
  sectionHeading?: string;
  excerpt: string;
  score: number;
}

interface DroppedChunk {
  chunkId: string;
  reason: 'budget' | 'duplicate' | 'too_short' | 'low_score';
}
```

## Token Budget

### Defaults por Consumidor

| Consumidor | tokenBudget | Reserva sistema |
|------------|-------------|-----------------|
| Teacher (Lesson) | 1500 | ~500 para prompt template |
| Examiner (Exercise) | 800 | ~400 |
| Planner (indirecto) | 500 | — |
| Memory consolidation | 600 | — |

### Cálculo de Budget Disponível

```
availableBudget = tokenBudget - overhead

overhead =
    templateTokens
  + queryTokens
  + twinSummaryTokens
  + safetyMargin (10%)
```

O Learning Engine passa `tokenBudget` já descontado de overhead quando possível.

### Estimativa de Tokens

MVP: `tokens ≈ ceil(charCount / 4)`

```typescript
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
```

## Formato de Saída

### Template Default

```markdown
## Reference Material

The following excerpts are from the course materials. Use them as the primary source of truth.

[1] (doc-greetings-01 — Saying Hello)
Hello! The most common greeting in English is "hello". In informal situations...

[2] (doc-greetings-01 — Formal Greetings)
In formal contexts, use "Good morning" before noon...

---
Use only information from the excerpts above. If unsure, say so.
```

### citationStyle: inline

```
According to [1], "hello" is the most common greeting...
```

### citationStyle: footer (default)

Corpo com marcadores `[n]` + secção de fontes no final.

## Algoritmo de Construção

```mermaid
flowchart TD
    A[Ranked chunks desc] --> B[Deduplicate]
    B --> C[Filter min tokens / score]
    C --> D[Init context + tokensUsed = overhead]
    D --> E{For each chunk}
    E --> F{tokensUsed + chunk <= budget?}
    F -->|Sim| G[Append formatted chunk]
    G --> H[Add citation]
    H --> E
    F -->|Não| I[Try truncate chunk]
    I --> J{fits?}
    J -->|Sim| G
    J -->|Não| K[Drop: budget]
    K --> E
    E -->|done| L[Append footer]
    L --> M[ContextBuildResult]
```

### Pseudocódigo

```typescript
async function build(input: ContextBuildInput): Promise<ContextBuildResult> {
  const { chunks, tokenBudget, options } = input;
  const deduped = deduplicateChunks(chunks, options?.deduplicationThreshold ?? 0.65);
  const header = renderHeader(options);
  let tokensUsed = estimateTokens(header);
  const included: RankedChunk[] = [];
  const citations: Citation[] = [];
  const skipped: DroppedChunk[] = [];

  for (const chunk of deduped) {
    if (chunk.finalScore < 0.25) {
      skipped.push({ chunkId: chunk.chunkId, reason: 'low_score' });
      continue;
    }

    const formatted = formatChunk(chunk, citations.length + 1, options);
    let chunkTokens = estimateTokens(formatted);

    if (tokensUsed + chunkTokens > tokenBudget) {
      const truncated = truncateToBudget(chunk, tokenBudget - tokensUsed, options);
      if (!truncated) {
        skipped.push({ chunkId: chunk.chunkId, reason: 'budget' });
        continue;
      }
      chunkTokens = estimateTokens(truncated);
      append(truncated);
    } else {
      append(formatted);
    }

    tokensUsed += chunkTokens;
    included.push(chunk);
    citations.push(toCitation(chunk, citations.length + 1));
  }

  const footer = renderFooter(options);
  tokensUsed += estimateTokens(footer);

  return {
    context: header + body + footer,
    citations,
    tokensUsed,
    chunksIncluded: included.length,
    chunksSkipped: skipped,
    metadata: { budgetUtilization: tokensUsed / tokenBudget, ... },
  };
}
```

## Deduplicação

### Por Similaridade de Conteúdo

```typescript
function deduplicateChunks(
  chunks: RankedChunk[],
  threshold: number,
): RankedChunk[] {
  const kept: RankedChunk[] = [];
  for (const c of chunks) {
    const isDup = kept.some(k =>
      jaccardSimilarity(tokenize(k.content), tokenize(c.content)) >= threshold
    );
    if (!isDup) kept.push(c);
  }
  return kept;
}
```

### Por Overlap de Offset (Mesmo Documento)

Chunks do mesmo `documentId` com `startOffset` overlap > 50%:

→ Manter apenas o de maior `finalScore`.

### Por contentHash

Hash exacto do conteúdo normalizado — duplicata perfeita removida.

## Truncagem Inteligente

Quando chunk não cabe inteiro:

1. Preservar primeira frase completa (contexto).
2. Truncar no último `.` antes do budget.
3. Adicionar `...` e marcador `[truncated]`.
4. Nunca truncar abaixo de `minChunkTokens` (default 40).

```typescript
function truncateToBudget(
  chunk: RankedChunk,
  remainingTokens: number,
  options?: ContextBuildOptions,
): string | null {
  if (remainingTokens < (options?.minChunkTokens ?? 40)) return null;
  const maxChars = remainingTokens * 4;
  // ... sentence-boundary truncation
}
```

## Formatação de Chunk Individual

```typescript
function formatChunk(
  chunk: RankedChunk,
  index: number,
  options?: ContextBuildOptions,
): string {
  const heading = chunk.metadata.sectionHeading
    ? ` — ${chunk.metadata.sectionHeading}`
    : '';
  return `[${index}] (${chunk.documentId}${heading})\n${chunk.content.trim()}\n`;
}
```

## Fallback Sem Chunks

Se `chunksIncluded === 0`:

```typescript
const fallback = `
## Reference Material

No specific excerpts were retrieved for this query.
Use the concept definition: ${concept.title} — ${concept.description}
`;
```

Emitir warning `CONTEXT_FALLBACK` para analytics.

## Integração com Prompt Engine (Parte 3)

```typescript
// Teacher prompt template
const rag = await ragEngine.retrieve({ ... });

const prompt = renderTemplate('teacher_v1.0.0', {
  rag_context: rag.context,
  topic: concept.title,
  // citations disponíveis para UI, não no system prompt
});
```

`rag.context` substitui placeholder `{{rag_context}}`.

## Citações na UI

Lesson screen mostra `citations[]` como chips expansíveis:

```typescript
interface CitationUI {
  index: number;
  title: string;           // documentTitle + section
  excerpt: string;
  onPress: () => void;     // modal com texto completo
}
```

## Deduplicação vs. Diversity

| Etapa | Objectivo |
|-------|-----------|
| Ranking diversity | Variar fontes no top-k |
| Context dedup | Evitar repetir mesmo texto no prompt |

Complementares — não redundantes.

## Performance

| Operação | Target |
|----------|--------|
| Build 5 chunks, budget 1500 | < 30 ms |
| Dedup 20 chunks | < 10 ms |
| Truncate | < 5 ms |

## Configuração

```typescript
interface ContextBuilderConfig {
  defaultTokenBudget: 2048;
  defaultCitationStyle: 'footer';
  deduplicationThreshold: 0.65;
  minChunkTokens: 40;
  headerTemplate: '## Reference Material\n\n...';
  includeTruncationMarker: true;
  fallbackToConceptDescription: true;
}
```

## Testes

| Caso | Assert |
|------|--------|
| 5 chunks cabem | tokensUsed ≤ budget |
| 1 chunk gigante | Truncado ou dropped |
| 2 chunks idênticos | 1 removido na dedup |
| Budget 0 | Fallback ou erro |
| RF-004-05 | Nunca excede budget |

## Exemplo Completo

**Input:** 3 chunks, budget 400 tokens.

**Output:**

```
tokensUsed: 387
chunksIncluded: 3
citations: [
  { index: 1, chunkId: "doc-01#0000", excerpt: "Hello! The most..." },
  { index: 2, chunkId: "doc-01#0002", excerpt: "In formal..." },
  { index: 3, chunkId: "doc-formal#0001", excerpt: "Good morning..." }
]
budgetUtilization: 0.97
```

## Referências

- Ranking produz chunks: **07_Ranking**
- Prompt templates: Parte 3 **06_Prompt_Engine**
- Context management: Parte 3 **04_Context_Management**
- API: **10_RAG_API** (`ContextBuilderPort`)

---

*O Context Builder transforma retrieval em conhecimento utilizável — compacto, citável e dentro dos limites do LLM local.*
