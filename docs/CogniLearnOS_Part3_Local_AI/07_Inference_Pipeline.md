# Pipeline de Inferência

## Objetivo

Documentar o **pipeline completo de inferência** do CogniLearn OS: desde o input do utilizador até à persistência em memória, incluindo diagrama Mermaid, estados, tratamento de erros e pontos de instrumentação.

## Visão Geral

```
Utilizador → Learning Engine → Agent Router → Context Manager
    → Prompt Engine → Inference Queue → llama.cpp → Validação
    → Response → (Reflection) → Memory Update → UI
```

## Diagrama Principal

```mermaid
flowchart TD
    subgraph Input
        U[Utilizador / Learning Engine]
    end

    subgraph Orchestration
        LE[Learning Engine]
        AR[Agent Router]
        IQ[Inference Queue]
    end

    subgraph ContextAssembly
        DT[Digital Twin Service]
        ME[Memory Query]
        RAG[RAG Retrieval]
        CM[Context Manager]
    end

    subgraph PromptBuild
        PE[Prompt Engine]
        TC[Token Counter]
    end

    subgraph Inference
        LLM[llama.cpp + Qwen3 4B]
        VAL[Output Validator]
    end

    subgraph PostProcess
        RE[Reflection Engine]
        MA[Memory Agent]
        MS[Memory Store]
        AN[Analytics Buffer]
    end

    U --> LE
    LE --> AR
    AR --> DT
    AR --> ME
    AR --> RAG
    DT --> CM
    ME --> CM
    RAG --> CM
    CM --> TC
    TC --> PE
    PE --> IQ
    IQ --> LLM
    LLM --> VAL
    VAL -->|válido| LE
    VAL -->|inválido| PE
    LE -->|fim sessão| RE
    RE --> MA
    MA --> MS
    MS --> DT
    RE --> AN
```

## Diagrama de Sequência — Sessão Completa

```mermaid
sequenceDiagram
    autonumber
    participant User
    participant LE as Learning Engine
    participant AR as Agent Router
    participant CM as Context Manager
    participant PE as Prompt Engine
    participant LLM as llama.cpp
    participant RE as Reflection Engine
    participant Mem as Memory Engine

    User->>LE: startSession()
    LE->>AR: invoke(planner)
    AR->>CM: buildContext(planner)
    CM-->>AR: BuiltContext
    AR->>PE: format(context)
    PE-->>AR: prompt
    AR->>LLM: complete(prompt)
    LLM-->>AR: SessionPlan JSON
    AR-->>LE: plan

    loop Fase da sessão
        User->>LE: interação
        LE->>AR: invoke(teacher|examiner)
        AR->>CM: buildContext(agent)
        AR->>LLM: complete/stream
        LLM-->>User: resposta (via LE)
    end

    User->>LE: endSession()
    LE->>RE: analyze(session)
    RE->>AR: invoke(reflection)
    AR->>LLM: complete
    LLM-->>RE: ReflectionReport
    RE->>AR: invoke(memory)
    AR->>LLM: complete
    LLM-->>Mem: MemoryExtraction[]
    Mem->>Mem: consolidate + persist
    Mem-->>LE: Twin updated
```

## Estados do Pipeline

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> AssemblingContext: request recebido
    AssemblingContext --> BuildingPrompt: contexto OK
    AssemblingContext --> Error: context overflow
    BuildingPrompt --> Queued: prompt montado
    Queued --> Inferring: slot disponível
    Inferring --> Validating: tokens gerados
    Validating --> Complete: output válido
    Validating --> Repairing: JSON inválido (retry < 2)
    Repairing --> Inferring
    Validating --> Error: max retries
    Complete --> Idle
    Error --> Idle
```

## Fases Detalhadas

### Fase 1 — Recepção do Request

```typescript
interface InferencePipelineRequest {
  correlationId: string;
  agent: AgentType;
  learnerId: string;
  sessionId?: string;
  userMessage?: string;
  priority: 'high' | 'normal' | 'low';
  streaming: boolean;
}
```

O Learning Engine é o único entry point autorizado. Requests diretos de UI ao AgentRouter são proibidos.

### Fase 2 — Montagem de Contexto

1. Carregar Digital Twin snapshot (SQLite)
2. Query memórias relevantes (embedding similarity + recency)
3. Se agente usa RAG: retrieval de chunks (bge-small + vector index)
4. Carregar histórico da sessão (se aplicável)
5. ContextManager aplica budgets e truncamento

**Duração alvo:** < 200ms (sem inferência)

### Fase 3 — Construção do Prompt

1. Resolver variáveis do template
2. Formatar no chat template Qwen3
3. Contar tokens finais
4. Rejeitar se > budget (antes de chamar llama.cpp)

### Fase 4 — Enfileiramento

```typescript
class InferenceQueue {
  async process(request: InferencePipelineRequest): Promise<InferenceResult> {
    const priority = request.priority === 'high' ? 1 : request.priority === 'low' ? 3 : 2;
    return this.pQueue.add(() => this.execute(request), { priority });
  }
}
```

Prioridades:
- **high**: Teacher (resposta interativa)
- **normal**: Planner, Examiner, Reflection, Memory
- **low**: Motivation, Analytics

### Fase 5 — Inferência llama.cpp

```typescript
async function executeInference(
  prompt: string,
  agent: AgentType,
  streaming: boolean
): Promise<RawInferenceResult> {
  const profile = SAMPLING_PROFILES[agent];
  const startMs = Date.now();

  if (streaming) {
    const chunks: string[] = [];
    for await (const chunk of llm.stream({ prompt, ...profile })) {
      chunks.push(chunk.text);
      eventBus.emit('token', { agent, chunk: chunk.text });
    }
    return { text: chunks.join(''), durationMs: Date.now() - startMs };
  }

  const response = await llm.complete({ prompt, ...profile });
  return { text: response.text, durationMs: response.durationMs };
}
```

### Fase 6 — Validação de Output

| Agente | Validação |
|--------|-----------|
| Teacher, Motivation | Comprimento máximo; filtro de conteúdo |
| Planner, Examiner, Reflection, Memory, Analytics | JSON schema (Zod) |

Fluxo de repair (máx. 2 tentativas):

```mermaid
flowchart LR
    A[Raw output] --> B{JSON válido?}
    B -->|Sim| C[Complete]
    B -->|Não| D{retries < 2?}
    D -->|Sim| E[Repair prompt]
    E --> F[Re-infer]
    F --> B
    D -->|Não| G[Error + fallback]
```

### Fase 7 — Pós-processamento

#### Durante sessão
- Resposta retornada ao Learning Engine → UI
- Eventos emitidos para Analytics buffer

#### Fim de sessão
1. **Reflection Engine** analisa transcript + resultados
2. **Memory Agent** extrai memórias estruturadas
3. **Memory Engine** consolida e persiste (Parte 4)
4. **Digital Twin** atualizado
5. **Motivation Agent** (opcional, async)
6. Planner pré-calcula próxima sessão (opcional)

## Token Budget no Pipeline

Resumo de consumo por sessão típica (60 min):

| Etapa | Agente | Prompt tokens | Completion tokens | Chamadas |
|-------|--------|---------------|-------------------|----------|
| Plano | Planner | ~3.000 | ~800 | 1 |
| Lição | Teacher | ~8.000 × N | ~500 × N | 5–15 |
| Prática | Examiner | ~4.000 × M | ~600 × M | 3–8 |
| Avaliação | Examiner | ~4.000 | ~500 | 1 |
| Reflexão | Reflection | ~12.000 | ~1.500 | 1 |
| Memória | Memory | ~6.000 | ~800 | 1 |
| Motivação | Motivation | ~1.500 | ~100 | 1 |

**Total estimado:** 80.000–150.000 tokens por sessão (distribuídos no tempo).

## Tratamento de Erros no Pipeline

| Fase | Erro | Recovery |
|------|------|----------|
| Context | OOM ao carregar memórias | Reduzir K de memórias |
| Context | Token overflow | Truncar RAG/histórico |
| Prompt | Template missing | Fallback para v anterior |
| Inference | Timeout (60s) | Abort; mensagem ao utilizador |
| Inference | Model unloaded | Reload automático |
| Validation | JSON inválido | Repair prompt (2×) |
| Validation | Schema mismatch | Fallback determinístico |
| Post | Memory write fail | Queue para retry; não bloquear UI |

### Fallback determinístico

Se Reflection falhar após retries, gerar relatório mínimo:

```typescript
function minimalReflectionReport(session: SessionData): ReflectionReport {
  return {
    sessionId: session.id,
    overallAssessment: 'Session completed. Automated analysis unavailable.',
    masteryDelta: computeDeterministicMasteryDelta(session.results),
    strengths: [],
    weaknesses: [],
    misconceptions: [],
    engagementScore: session.durationMin / session.plannedMin,
    recommendedActions: ['Review topics with lowest scores'],
    reviewItems: session.results
      .filter(r => r.score < 0.6)
      .map(r => ({ topicId: r.topicId, priority: 'high' as const })),
    reflectionQuestions: [],
  };
}
```

## Instrumentação

Cada execução do pipeline emite eventos:

```typescript
interface PipelineEvent {
  correlationId: string;
  phase: 'context' | 'prompt' | 'inference' | 'validation' | 'post';
  agent: AgentType;
  durationMs: number;
  promptTokens?: number;
  completionTokens?: number;
  success: boolean;
  errorCode?: string;
  timestamp: Date;
}
```

Métricas agregadas (Parte 9):
- `pipeline_latency_p50`, `pipeline_latency_p95`
- `inference_tokens_per_second`
- `validation_failure_rate` por agente
- `repair_retry_rate`

## Configuração

```typescript
const PIPELINE_CONFIG = {
  inferenceTimeoutMs: 60_000,
  maxRepairRetries: 2,
  streamChunkEmitIntervalMs: 50,
  postProcessAsync: true,
  enablePrefixCache: false,  // fase 2
  logPromptContent: false,   // privacidade
};
```

## Integração com Outros Módulos

| Módulo | Parte | Interação no pipeline |
|--------|-------|----------------------|
| Learning Engine | 5 | Orquestrador; inicia/termina sessão |
| Memory Engine | 4 | Fonte e destino de memórias |
| Offline RAG | 6 | Fornece `ragChunks` |
| Data Layer | 8 | Persistência SQLite |
| Analytics | 9 | Consome `PipelineEvent` |
| Mobile UI | 7 | Streaming tokens para render |

## Testes de Integração

| Cenário | Assert |
|---------|--------|
| `full_session_happy_path` | Planner → Teacher → Examiner → Reflection → Memory |
| `teacher_streaming` | ≥10 eventos `token` emitidos |
| `json_repair_success` | Segunda tentativa produz JSON válido |
| `context_truncation` | RAG reduzido; inferência sucede |
| `queue_sequential` | Duas requests; segunda inicia após primeira |
| `reflection_fallback` | LLM falha; relatório mínimo gerado |

## Próximos Documentos

- [08_Performance.md](./08_Performance.md) — otimização de latência e throughput
- [11_Reflection_Engine.md](./11_Reflection_Engine.md) — spec do Reflection Engine
