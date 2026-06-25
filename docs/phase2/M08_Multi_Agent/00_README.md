# M08 — Multi-Agent

> **Módulo:** `core/ai-runtime/src/agents/` + `AgentRouter`  
> **Padrão:** Single-model multi-agent (Qwen3 4B único)  
> **Agentes:** 7 especializados

---

## 1. Objetivo

Especificar os **sete agentes** do CogniLearn OS: prompts, schemas, budgets, exemplos e orquestração via `AgentRouter`.

---

## 2. Os Sete Agentes

```mermaid
flowchart TB
    AR[AgentRouter]
    AR --> T[Teacher]
    AR --> P[Planner]
    AR --> E[Examiner]
    AR --> R[Reflection]
    AR --> M[Memory]
    AR --> MO[Motivation]
    AR --> A[Analytics]
    T & P & E & R & M & MO & A --> LLM[Qwen3 4B]
```

| Agente | Doc | Output | Streaming |
|--------|-----|--------|-----------|
| Teacher | [01_Teacher.md](./01_Teacher.md) | Texto | Sim |
| Planner | [02_Planner.md](./02_Planner.md) | JSON plan | Não |
| Examiner | [03_Examiner.md](./03_Examiner.md) | JSON exercise/eval | Não |
| Reflection | [04_Reflection.md](./04_Reflection.md) | JSON report | Não |
| Motivation | [05_Motivation.md](./05_Motivation.md) | Texto curto | Opcional |
| Analytics | [06_Analytics.md](./06_Analytics.md) | JSON insights | Não |
| Memory | [07_Memory.md](./07_Memory.md) | JSON extractions | Não |

---

## 3. AgentRouter

```typescript
export type AgentType =
  | 'teacher'
  | 'planner'
  | 'examiner'
  | 'reflection'
  | 'memory'
  | 'motivation'
  | 'analytics';

export interface AgentRouter {
  invoke(request: AgentRequest): Promise<AgentResponse>;
}

export interface AgentRequest {
  agent: AgentType;
  learnerId: string;
  sessionId?: string;
  userMessage?: string;
  context: AgentContext;
  priority?: 'high' | 'normal' | 'low';
  streaming?: boolean;
}

export interface AgentContext {
  digitalTwin: DigitalTwinSnapshot;
  memories?: MemoryRecord[];
  ragChunks?: RetrievedChunk[];
  conversationHistory?: ConversationTurn[];
  sessionData?: SessionData;
  agentSpecific?: Record<string, unknown>;
}

export interface AgentResponse {
  agent: AgentType;
  text: string;
  structured?: unknown;
  tokensUsed: number;
  durationMs: number;
  valid: boolean;
}
```

---

## 4. Orquestração de Sessão

```mermaid
sequenceDiagram
    participant LE as Learning Engine
    participant AR as AgentRouter
    participant LLM as llama.cpp

    LE->>AR: planner (início)
    AR->>LLM: complete
    LLM-->>LE: SessionPlan

    loop Sessão
        LE->>AR: teacher | examiner
        AR->>LLM: complete/stream
        LLM-->>LE: resposta
    end

    LE->>AR: reflection (fim)
    AR->>LLM: complete
    LE->>AR: memory
    AR->>LLM: complete
    LE->>AR: motivation (opcional)
```

### Pipeline pós-sessão

```
endSession → Reflection → Memory → Analytics (batch) → Motivation (UI)
```

---

## 5. Formato Qwen3

```
<|im_start|>system
{system_prompt}
<|im_start|>user
{user_message}
<|im_start|>assistant
```

---

## 6. Validação de Output

| Agente | Validador |
|--------|-----------|
| Teacher | Nenhum (texto livre) |
| Planner | JSON Schema SessionPlan |
| Examiner | JSON Schema Exercise/Evaluation |
| Reflection | JSON Schema ReflectionReport |
| Memory | JSON Schema MemoryExtraction[] |
| Motivation | max 100 palavras |
| Analytics | JSON Schema AnalyticsInsight[] |

Retry: máximo 2 tentativas com `temperature -= 0.1`.

---

## 7. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M08-00-01 | 7 agentes invocáveis via AgentRouter | Integration |
| AC-M08-00-02 | Ciclo sessão completo offline | E2E |
| AC-M08-00-03 | JSON agents validam output | Unit |
| AC-M08-00-04 | Teacher streaming funcional | E2E |
| AC-M08-00-05 | Learning Engine único entry point | Architecture test |

---

## 8. Referências

- M07 AI Runtime
- M05 Learning Engine
- Fase 1 `05_Multi_Agent.md`, `06_Prompt_Engine.md`

---

*Sete papéis, um modelo — especialização via prompt, não via infraestrutura.*
