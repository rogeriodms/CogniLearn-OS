# 02 — Gestão de Contexto

> **Pacote:** `core/ai-runtime/src/context/ContextManager.ts`  
> **Modelo:** Qwen3 4B — 32K tokens

---

## 1. Objetivo

Gerir a janela de contexto finita: priorização de secções, orçamentos por agente, truncamento inteligente e contagem precisa de tokens.

---

## 2. Prioridade de Secções

| Prioridade | Secção | Truncável |
|------------|--------|-----------|
| P0 | System prompt | Nunca |
| P1 | Twin resumo | Resumir |
| P2 | Mensagem utilizador | Nunca |
| P3 | Memórias | Reduzir K |
| P4 | RAG context | Reduzir chunks |
| P5 | Histórico conversa | Últimos N turnos |
| P6 | Twin detalhe | Omitir |

### Ordem no prompt

```
[System] → [Twin resumo] → [Memórias] → [RAG] → [Histórico] → [User]
```

---

## 3. Orçamentos por Agente

| Agente | prompt_budget | completion_reserva |
|--------|---------------|-------------------|
| Teacher | 12.000 | 2.048 |
| Planner | 10.000 | 1.536 |
| Examiner | 8.000 | 1.024 |
| Reflection | 14.000 | 2.048 |
| Memory | 10.000 | 1.024 |
| Motivation | 4.000 | 256 |
| Analytics | 10.000 | 1.024 |

**Mobile:** factor 0.5 em todos `maxPromptTokens`.

```typescript
export interface ContextBudget {
  agent: AgentType;
  maxPromptTokens: number;
  reservedCompletionTokens: number;
  sectionBudgets: SectionBudget[];
}

export interface SectionBudget {
  section: ContextSection;
  maxTokens: number;
  minTokens: number;
  priority: number;
}

export type ContextSection =
  | 'system'
  | 'twin_summary'
  | 'twin_detail'
  | 'memories'
  | 'rag'
  | 'history'
  | 'user';
```

---

## 4. ContextManager

```typescript
export interface ContextManager {
  buildContext(input: BuildContextInput): BuiltContext;
  estimateTokens(text: string): number;
}

export interface BuildContextInput {
  agent: AgentType;
  systemPrompt: string;
  digitalTwin: DigitalTwinSnapshot;
  memories?: MemoryRecord[];
  ragChunks?: RetrievedChunk[];
  history?: ConversationTurn[];
  userMessage: string;
}

export interface BuiltContext {
  sections: ContextSection[];
  totalTokens: number;
  truncated: TruncationReport[];
  formattedPrompt: string;
}
```

---

## 5. Algoritmo de Montagem

```typescript
function buildContext(input: BuildContextInput): BuiltContext {
  const budget = getBudgetForAgent(input.agent);
  const counter = tokenCounter;
  const truncated: TruncationReport[] = [];
  let remaining = budget.maxPromptTokens;

  const sections: Record<ContextSection, string> = {
    system: input.systemPrompt,
    twin_summary: compactTwin(input.digitalTwin),
    twin_detail: '',
    memories: '',
    rag: '',
    history: '',
    user: input.userMessage,
  };

  // P0 — system (nunca truncar)
  const systemTokens = counter.count(sections.system);
  remaining -= systemTokens;

  // P2 — user (reservar)
  const userTokens = counter.count(sections.user);
  remaining -= userTokens;

  // P1 — twin summary
  const twinBudget = Math.min(getSectionBudget('twin_summary', budget), remaining);
  sections.twin_summary = counter.truncateToTokens(sections.twin_summary, twinBudget);
  remaining -= counter.count(sections.twin_summary);

  // P3 — memories
  if (input.memories?.length) {
    const memBudget = getSectionBudget('memories', budget);
    const selected = selectMemories(input.memories, input.userMessage, memBudget);
    sections.memories = formatMemories(selected);
    if (selected.length < input.memories.length) {
      truncated.push({ section: 'memories', reason: 'budget', dropped: input.memories.length - selected.length });
    }
    remaining -= counter.count(sections.memories);
  }

  // P4 — RAG
  if (input.ragChunks?.length) {
    const ragBudget = Math.min(getSectionBudget('rag', budget), remaining);
    const selected = truncateRag(input.ragChunks, ragBudget, counter);
    sections.rag = formatRagChunks(selected);
    remaining -= counter.count(sections.rag);
  }

  // P5 — history
  if (input.history?.length) {
    const histBudget = Math.min(getSectionBudget('history', budget), remaining);
    const turns = truncateHistory(input.history, histBudget, counter);
    sections.history = formatHistory(turns);
    remaining -= counter.count(sections.history);
  }

  const formattedPrompt = assemblePrompt(sections, input.agent);

  return {
    sections: Object.keys(sections) as ContextSection[],
    totalTokens: counter.count(formattedPrompt),
    truncated,
    formattedPrompt,
  };
}
```

---

## 6. Estratégias de Truncamento

### Histórico — sliding window

```typescript
function truncateHistory(
  turns: ConversationTurn[],
  maxTokens: number,
  counter: ITokenCounter,
): ConversationTurn[] {
  const result: ConversationTurn[] = [];
  let used = 0;
  for (let i = turns.length - 1; i >= 0; i--) {
    const t = counter.count(turns[i].formatted);
    if (used + t > maxTokens) break;
    result.unshift(turns[i]);
    used += t;
  }
  return result;
}
```

### RAG — top por score

```typescript
function truncateRag(
  chunks: RetrievedChunk[],
  maxTokens: number,
  counter: ITokenCounter,
): RetrievedChunk[] {
  const sorted = [...chunks].sort((a, b) => b.score - a.score);
  const selected: RetrievedChunk[] = [];
  let used = 0;
  for (const chunk of sorted) {
    const t = counter.count(chunk.text);
    if (used + t > maxTokens) continue;
    selected.push(chunk);
    used += t;
  }
  return selected;
}
```

### Memórias — relevância híbrida

```
score = 0.6 × semanticSimilarity + 0.4 × recencyDecay
```

---

## 7. Token Counter

```typescript
export interface ITokenCounter {
  count(text: string): number;
  truncateToTokens(text: string, maxTokens: number): string;
}

class Qwen3TokenCounter implements ITokenCounter {
  count(text: string): number {
    return this.tokenizer.encode(text).length;
  }

  truncateToTokens(text: string, maxTokens: number): string {
    const tokens = this.tokenizer.encode(text);
    if (tokens.length <= maxTokens) return text;
    return this.tokenizer.decode(tokens.slice(-maxTokens));
  }
}
```

---

## 8. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M07-02-01 | Prompt nunca excede budget + reserva | Unit |
| AC-M07-02-02 | System prompt nunca truncado | Unit |
| AC-M07-02-03 | User message sempre incluída | Unit |
| AC-M07-02-04 | Mobile budgets × 0.5 | Unit |
| AC-M07-02-05 | TruncationReport emitido | Unit |

---

## 9. Referências

- M08 todos os agentes
- M06 Context Builder
- Fase 1 `04_Context_Management.md`

---

*Context Management garante que instruções críticas sobrevivem quando o prompt cresce.*
