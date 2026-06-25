# Gestão de Contexto

## Objetivo

Definir como o CogniLearn OS gere a **janela de contexto finita** do Qwen3 4B (32K tokens): priorização de secções do prompt, orçamentos por agente, truncamento inteligente e contagem de tokens.

## O Problema

O modelo tem contexto máximo de **32.768 tokens**, mas uma sessão de estudo pode acumular:

- System prompt do agente (~500–1500 tokens)
- Digital Twin completo (~800–2000 tokens)
- Memórias relevantes (~1000–4000 tokens)
- Chunks RAG (~2000–6000 tokens)
- Histórico da conversa (~2000–10000 tokens)
- Mensagem atual do utilizador (~50–500 tokens)

Sem gestão, o prompt excede `n_ctx` e a inferência falha ou trunca silenciosamente o início — perdendo instruções críticas do system prompt.

## Arquitetura do Context Manager

```
┌─────────────────────────────────────────────────────────┐
│                  ContextManager                          │
├─────────────────────────────────────────────────────────┤
│  TokenCounter (tokenizer Qwen3)                         │
│  BudgetAllocator (por agente)                           │
│  PriorityRanker (ordem de inclusão)                   │
│  TruncationEngine (estratégias de corte)               │
│  ContextSnapshot (debug/audit)                          │
└─────────────────────────────────────────────────────────┘
         │                    │
         ▼                    ▼
   PromptEngine          InferenceService
```

## Prioridade de Secções

Ordem de inclusão no prompt (maior prioridade = nunca truncar primeiro):

| Prioridade | Secção | Descrição | Truncável |
|------------|--------|-----------|-----------|
| P0 (crítica) | System prompt | Identidade e regras do agente | Nunca |
| P1 (alta) | Digital Twin resumo | Estado atual do aluno (compacto) | Resumir, não remover |
| P2 (alta) | Mensagem do utilizador | Input atual | Nunca |
| P3 (média) | Memórias relevantes | Top-K episódios/semântica | Sim, reduzir K |
| P4 (média) | RAG context | Chunks do Knowledge Pack | Sim, reduzir chunks |
| P5 (baixa) | Histórico de conversa | Turnos anteriores | Sim, manter últimos N |
| P6 (baixa) | Digital Twin detalhe | Dimensões secundárias | Sim, omitir |

### Ordem final no prompt

```
[System Prompt]           ← P0
[Digital Twin — resumo]   ← P1 (compactado)
[Memórias relevantes]     ← P3
[RAG context]             ← P4
[Histórico conversa]      ← P5 (mais recente primeiro)
[Mensagem utilizador]     ← P2 (sempre no final antes do assistant)
```

## Orçamentos de Tokens por Agente

Cada agente tem budget total de **prompt** (excluindo completion reservada):

| Agente | prompt_budget | completion_reserva | Total efetivo |
|--------|---------------|-------------------|---------------|
| Teacher | 12.000 | 2.048 | 14.048 |
| Planner | 10.000 | 1.536 | 11.536 |
| Examiner | 8.000 | 1.024 | 9.024 |
| Reflection | 14.000 | 2.048 | 16.048 |
| Memory | 10.000 | 1.024 | 11.024 |
| Motivation | 4.000 | 256 | 4.256 |
| Analytics | 10.000 | 1.024 | 11.024 |

```typescript
interface ContextBudget {
  agent: AgentType;
  maxPromptTokens: number;
  reservedCompletionTokens: number;
  sectionBudgets: SectionBudget[];
}

interface SectionBudget {
  section: ContextSection;
  maxTokens: number;
  minTokens: number;       // mínimo antes de omitir secção
  priority: number;        // P0–P6
}

const TEACHER_BUDGET: ContextBudget = {
  agent: 'teacher',
  maxPromptTokens: 12000,
  reservedCompletionTokens: 2048,
  sectionBudgets: [
    { section: 'system',       maxTokens: 1500, minTokens: 1500, priority: 0 },
    { section: 'twin_summary', maxTokens: 800,  minTokens: 400,  priority: 1 },
    { section: 'memories',     maxTokens: 2000, minTokens: 0,    priority: 3 },
    { section: 'rag',          maxTokens: 4000, minTokens: 0,    priority: 4 },
    { section: 'history',      maxTokens: 3000, minTokens: 0,    priority: 5 },
    { section: 'user',         maxTokens: 500,  minTokens: 50,   priority: 2 },
  ],
};
```

### Mobile: budgets reduzidos

Fator de escala **0.5** aplicado a todos os `maxPromptTokens` quando `platform === 'mobile'`:

| Agente | Desktop prompt | Mobile prompt |
|--------|----------------|---------------|
| Teacher | 12.000 | 6.000 |
| Reflection | 14.000 | 7.000 |
| Motivation | 4.000 | 2.000 |

## Token Counter

Contagem precisa via tokenizer do modelo (não estimativa char/4):

```typescript
interface ITokenCounter {
  count(text: string): number;
  countMessages(messages: ChatMessage[]): number;
  truncateToTokens(text: string, maxTokens: number): string;
}

class Qwen3TokenCounter implements ITokenCounter {
  private tokenizer: LlamaTokenizer;

  count(text: string): number {
    return this.tokenizer.encode(text).length;
  }

  truncateToTokens(text: string, maxTokens: number): string {
    const tokens = this.tokenizer.encode(text);
    if (tokens.length <= maxTokens) return text;
    const truncated = tokens.slice(-maxTokens); // manter final (mais recente)
    return this.tokenizer.decode(truncated);
  }
}
```

## Estratégias de Truncamento

### 1. Histórico de conversa — sliding window

Manter os últimos N turnos que cabem no budget:

```typescript
function truncateHistory(
  turns: ConversationTurn[],
  maxTokens: number,
  counter: ITokenCounter
): ConversationTurn[] {
  const result: ConversationTurn[] = [];
  let used = 0;

  for (let i = turns.length - 1; i >= 0; i--) {
    const turnTokens = counter.count(turns[i].formatted);
    if (used + turnTokens > maxTokens) break;
    result.unshift(turns[i]);
    used += turnTokens;
  }
  return result;
}
```

### 2. RAG — re-ranking por relevância

Se chunks excedem budget, manter top-K por score de similaridade:

```typescript
function truncateRag(
  chunks: RetrievedChunk[],
  maxTokens: number,
  counter: ITokenCounter
): RetrievedChunk[] {
  const sorted = [...chunks].sort((a, b) => b.score - a.score);
  const selected: RetrievedChunk[] = [];
  let used = 0;

  for (const chunk of sorted) {
    const tokens = counter.count(chunk.text);
    if (used + tokens > maxTokens) continue;
    selected.push(chunk);
    used += tokens;
  }
  return selected;
}
```

### 3. Memórias — fusão por relevância temporal + semântica

```typescript
function selectMemories(
  candidates: MemoryRecord[],
  query: string,
  maxTokens: number
): MemoryRecord[] {
  const scored = candidates.map(m => ({
    memory: m,
    score: 0.4 * m.relevanceScore +
           0.3 * m.recencyScore +
           0.3 * m.importanceScore,
  }));
  // ... selecionar até maxTokens
}
```

### 4. Digital Twin — resumo hierárquico

Duas camadas:

- **Resumo** (sempre incluído, ~400 tokens): mastery global, objetivo atual, última sessão
- **Detalhe** (opcional, ~1200 tokens): breakdown por domínio, erros frequentes, preferências

Se budget apertado, incluir apenas resumo.

## Algoritmo de Montagem

```typescript
class ContextManager {
  buildContext(input: ContextBuildInput): BuiltContext {
    const budget = getBudgetForAgent(input.agent);
    const sections: PromptSection[] = [];
    let remaining = budget.maxPromptTokens;

    // P0: System — sempre completo
    const system = input.systemPrompt;
    const systemTokens = this.counter.count(system);
    sections.push({ type: 'system', content: system, tokens: systemTokens });
    remaining -= systemTokens;

    // P1: Twin resumo
    const twinSummary = this.summarizeTwin(input.digitalTwin, budget.sectionBudgets);
    const twinTokens = this.counter.count(twinSummary);
    sections.push({ type: 'twin_summary', content: twinSummary, tokens: twinTokens });
    remaining -= twinTokens;

    // P3–P5: secções truncáveis por prioridade
    const truncatable = ['memories', 'rag', 'history'] as const;
    for (const section of truncatable) {
      const sectionBudget = budget.sectionBudgets.find(s => s.section === section);
      const allocated = Math.min(remaining, sectionBudget?.maxTokens ?? 0);
      if (allocated <= 0) continue;

      const content = this.truncateSection(section, input, allocated);
      const tokens = this.counter.count(content);
      sections.push({ type: section, content, tokens });
      remaining -= tokens;
    }

    // P2: User message — sempre no final
    sections.push({ type: 'user', content: input.userMessage, tokens: this.counter.count(input.userMessage) });

    return {
      sections,
      totalPromptTokens: sections.reduce((s, x) => s + x.tokens, 0),
      truncated: remaining < 0,
      snapshot: this.createSnapshot(sections),
    };
  }
}
```

## Context Snapshot (Debug)

Para diagnóstico sem expor conteúdo sensível em logs:

```typescript
interface ContextSnapshot {
  agent: AgentType;
  totalTokens: number;
  sectionBreakdown: Record<string, number>;
  truncatedSections: string[];
  budgetUtilization: number;  // 0.0–1.0
  timestamp: Date;
}
```

## Limites e Guardrails

| Regra | Valor | Ação se violado |
|-------|-------|-----------------|
| Prompt máximo absoluto | 28.000 tokens | Erro antes de inferir |
| System prompt mínimo | 200 tokens | Erro de configuração |
| User message máxima | 2.000 tokens | Truncar com aviso ao utilizador |
| RAG chunks máximos | 20 chunks | Limitar no retrieval |
| Histórico máximo | 50 turnos | Sliding window |

## Integração com RAG (Parte 6)

O Context Builder da Parte 6 delega contagem e truncamento ao ContextManager:

```mermaid
flowchart TD
    A[Retrieval RAG] --> B[Chunks brutos]
    C[Memory Query] --> D[Memórias candidatas]
    E[Digital Twin] --> F[Resumo + detalhe]
    G[Histórico sessão] --> H[Turnos]

    B --> I[ContextManager.buildContext]
    D --> I
    F --> I
    H --> I
    I --> J[BuiltContext]
    J --> K[PromptEngine.format]
    K --> L[llama.cpp]
```

## Métricas

| Métrica | Descrição | Alvo |
|---------|-----------|------|
| `context_utilization` | tokens_usados / budget | 0.7–0.9 |
| `truncation_rate` | % inferências com truncamento | < 30% |
| `rag_drop_rate` | % chunks descartados por budget | monitorar |
| `history_turns_kept` | média de turnos no histórico | > 5 |

## Testes

| Caso | Input | Expected |
|------|-------|----------|
| `fits_all` | Prompt pequeno | Nenhuma secção truncada |
| `truncate_rag_first` | RAG grande | RAG reduzido; system intacto |
| `truncate_history` | Histórico longo | Mantém últimos turnos |
| `overflow_error` | System > n_ctx | Erro recoverable |
| `mobile_budget` | platform=mobile | Budgets 50% menores |

## Próximo Documento

[05_Multi_Agent.md](./05_Multi_Agent.md) — como cada agente consome o contexto montado.
