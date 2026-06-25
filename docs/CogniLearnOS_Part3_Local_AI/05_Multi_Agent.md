# Arquitetura Multi-Agente

## Objetivo

Especificar o padrão **single-model multi-agent** do CogniLearn OS: sete agentes especializados executados sobre uma única instância do Qwen3 4B, com roteamento, isolamento comportamental e coordenação entre sessões.

## Conceito

Um **agente** no CogniLearn OS não é um processo ou modelo separado. É um **papel lógico** definido por:

1. System prompt dedicado (comportamento e constraints)
2. Perfil de sampling (temperature, max_tokens)
3. Orçamento de contexto (doc 04)
4. Schema de output esperado (quando estruturado)
5. Permissões de acesso a subsistemas

Todos compartilham o mesmo runtime llama.cpp e o mesmo ficheiro GGUF.

## Os Sete Agentes

```
                    ┌─────────────────┐
                    │   AgentRouter   │
                    └────────┬────────┘
         ┌──────────┬────────┼────────┬──────────┐
         ▼          ▼        ▼        ▼          ▼
    ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐
    │ Teacher │ │ Planner │ │Examiner │ │Reflect. │ │ Memory  │
    └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘
         │          │            │           │           │
         └──────────┴────────────┴───────────┴───────────┘
                              │
                    ┌─────────┴─────────┐
                    │ Motivation │ Analytics │
                    └─────────┴─────────┘
                              │
                    ┌─────────▼─────────┐
                    │  Qwen3 4B (único) │
                    └───────────────────┘
```

### Teacher

| Atributo | Valor |
|----------|-------|
| **Função** | Explicar conceitos, responder dúvidas, guiar aprendizagem |
| **Trigger** | Durante lição; chat do aluno |
| **Input** | Pergunta + RAG + Twin + histórico |
| **Output** | Texto natural (streaming) |
| **Temperature** | 0.7 |

Comportamento esperado:
- Adapta linguagem ao nível do aluno (via Digital Twin)
- Usa analogias e exemplos do Knowledge Pack
- Faz perguntas socráticas antes de dar resposta direta
- Nunca revela gabarito de exercício em curso

### Planner

| Atributo | Valor |
|----------|-------|
| **Função** | Criar e ajustar planos de estudo |
| **Trigger** | Início de sessão; após Reflection; mudança de objetivo |
| **Input** | Twin + goals + review queue + mastery map |
| **Output** | JSON `SessionPlan` |
| **Temperature** | 0.4 |

Output estruturado:
```json
{
  "sessionId": "uuid",
  "phases": [
    { "type": "warmup", "durationMin": 5, "topics": ["topic-id"] },
    { "type": "lesson", "durationMin": 20, "topics": ["topic-id"], "style": "socratic" },
    { "type": "practice", "durationMin": 15, "exerciseCount": 5 },
    { "type": "evaluation", "durationMin": 10, "format": "quiz" }
  ],
  "rationale": "string",
  "difficultyLevel": 0.6
}
```

### Examiner

| Atributo | Valor |
|----------|-------|
| **Função** | Gerar exercícios e avaliar respostas |
| **Trigger** | Fase de prática/avaliação |
| **Input** | Tópico + dificuldade + erros históricos + RAG |
| **Output** | JSON `Exercise` ou `EvaluationResult` |
| **Temperature** | 0.3 |

Tipos de exercício suportados:
- `multiple_choice`
- `fill_blank`
- `short_answer`
- `true_false`
- `ordering`

### Reflection

| Atributo | Valor |
|----------|-------|
| **Função** | Análise pós-sessão (Reflection Engine) |
| **Trigger** | Fim de sessão |
| **Input** | Transcript completo + resultados + Twin |
| **Output** | JSON `ReflectionReport` |
| **Temperature** | 0.2 |

Ver documento dedicado: [11_Reflection_Engine.md](./11_Reflection_Engine.md)

### Memory

| Atributo | Valor |
|----------|-------|
| **Função** | Extrair fatos estruturados para o Memory Engine |
| **Trigger** | Após Reflection; eventos significativos |
| **Input** | Reflection report + transcript |
| **Output** | JSON `MemoryExtraction[]` |
| **Temperature** | 0.1 |

Extrai para tipos: episódica, semântica, procedural, erro (Parte 4).

### Motivation

| Atributo | Valor |
|----------|-------|
| **Função** | Mensagens de encorajamento, streaks, celebrações |
| **Trigger** | Conquistas; início de sessão; após falha |
| **Input** | Twin (motivation score) + contexto recente |
| **Output** | Texto curto (< 100 palavras) |
| **Temperature** | 0.8 |

### Analytics

| Atributo | Valor |
|----------|-------|
| **Função** | Resumir métricas; gerar insights para dashboard |
| **Trigger** | Fim de semana; pedido explícito; batch noturno |
| **Input** | Agregados de sessões + Twin |
| **Output** | JSON `AnalyticsInsight[]` |
| **Temperature** | 0.2 |

## Agent Router

Componente central que direciona requests ao agente correto:

```typescript
type AgentType =
  | 'teacher'
  | 'planner'
  | 'examiner'
  | 'reflection'
  | 'memory'
  | 'motivation'
  | 'analytics';

interface AgentRequest {
  agent: AgentType;
  learnerId: string;
  sessionId?: string;
  userMessage?: string;
  context: AgentContext;
}

interface AgentContext {
  digitalTwin: DigitalTwinSnapshot;
  memories?: MemoryRecord[];
  ragChunks?: RetrievedChunk[];
  conversationHistory?: ConversationTurn[];
  sessionData?: SessionData;
}

class AgentRouter {
  constructor(
    private promptEngine: PromptEngine,
    private contextManager: ContextManager,
    private inferenceService: InferenceService,
  ) {}

  async invoke(request: AgentRequest): Promise<AgentResponse> {
    const template = this.promptEngine.getTemplate(request.agent);
    const builtContext = this.contextManager.buildContext({
      agent: request.agent,
      systemPrompt: template.system,
      digitalTwin: request.context.digitalTwin,
      memories: request.context.memories,
      ragChunks: request.context.ragChunks,
      history: request.context.conversationHistory,
      userMessage: request.userMessage ?? template.defaultUserMessage,
    });

    const prompt = this.promptEngine.format(builtContext, template);
    const profile = SAMPLING_PROFILES[request.agent];

    const response = await this.inferenceService.complete({
      agent: request.agent,
      prompt,
      ...profile,
    });

    return this.validateOutput(request.agent, response);
  }
}
```

## Coordenação entre Agentes

### Fluxo de sessão típico

```mermaid
sequenceDiagram
    participant LE as Learning Engine
    participant AR as AgentRouter
    participant P as Planner
    participant T as Teacher
    participant E as Examiner
    participant R as Reflection
    participant M as Memory

    LE->>AR: invoke(planner)
    AR->>P: SessionPlan
    P-->>LE: plano

    loop Cada fase
        LE->>AR: invoke(teacher|examiner)
        AR-->>LE: resposta
    end

    LE->>AR: invoke(reflection)
    AR->>R: ReflectionReport
    R-->>LE: relatório

    LE->>AR: invoke(memory)
    AR->>M: MemoryExtraction[]
    M-->>LE: memórias

    LE->>AR: invoke(motivation)
    AR-->>LE: mensagem
```

### Regras de sequência

| Regra | Descrição |
|-------|-----------|
| R1 | Planner sempre antes de Teacher numa nova sessão |
| R2 | Examiner nunca durante explicação ativa do Teacher (exceto prática) |
| R3 | Reflection apenas após sessão com status `completed` |
| R4 | Memory sempre após Reflection |
| R5 | Motivation pode executar em paralelo (não bloqueia) |
| R6 | Analytics é batch; nunca no hot path da sessão |

### Isolamento de contexto

Cada invocação de agente **reinicia o contexto KV** do llama.cpp (system prompt diferente). Não há carry-over de KV cache entre agentes.

Exceção: múltiplos turnos do **mesmo** agente (ex: chat com Teacher) reutilizam cache.

## Validação de Output

Agentes estruturados passam por validação pós-inferência:

```typescript
const OUTPUT_SCHEMAS: Record<AgentType, ZodSchema | null> = {
  teacher:    null,  // texto livre
  planner:    SessionPlanSchema,
  examiner:   ExerciseSchema,
  reflection: ReflectionReportSchema,
  memory:     MemoryExtractionArraySchema,
  motivation: null,
  analytics:  AnalyticsInsightArraySchema,
};

async function validateOutput(
  agent: AgentType,
  raw: string
): Promise<AgentResponse> {
  const schema = OUTPUT_SCHEMAS[agent];
  if (!schema) return { agent, text: raw, structured: null };

  const json = extractJson(raw);  // tolerante a markdown fences
  const parsed = schema.safeParse(json);

  if (!parsed.success) {
    return retryWithRepairPrompt(agent, raw, parsed.error);
  }
  return { agent, text: raw, structured: parsed.data };
}
```

### Retry com repair prompt

Se JSON inválido, uma segunda inferência com prompt de correção:

```
A resposta anterior não é JSON válido. Erro: {error}
Responda APENAS com JSON válido seguindo o schema: {schema}
```

Máximo **2 retries** por invocação.

## Permissões por Agente

| Agente | Lê Twin | Lê Memory | Lê RAG | Escreve Memory | Escreve Analytics |
|--------|---------|-----------|--------|----------------|-------------------|
| Teacher | ✓ | ✓ | ✓ | ✗ | ✗ |
| Planner | ✓ | ✓ | ✗ | ✗ | ✗ |
| Examiner | ✓ | ✓ (erros) | ✓ | ✗ | ✗ |
| Reflection | ✓ | ✓ | ✗ | ✗ (via Memory agent) | ✗ |
| Memory | ✓ | ✓ | ✗ | ✓ | ✗ |
| Motivation | ✓ | ✗ | ✗ | ✗ | ✗ |
| Analytics | ✓ | ✓ | ✗ | ✗ | ✓ |

## Concorrência e Fila

Inferências são **sequenciais** (um modelo, um contexto):

```typescript
class InferenceQueue {
  private queue: PQueue;

  constructor() {
    this.queue = new PQueue({ concurrency: 1 });
  }

  async enqueue<T>(task: () => Promise<T>): Promise<T> {
    return this.queue.add(task);
  }
}
```

Motivation pode ser enfileirado com prioridade baixa e preemptido por Teacher.

## Extensibilidade

Adicionar novo agente:

1. Definir `AgentType` e system prompt (doc 06)
2. Configurar budget de contexto (doc 04)
3. Definir schema de output (se estruturado)
4. Registar no `AgentRouter`
5. Adicionar testes golden (Parte 10)

Não é necessário novo modelo ou runtime.

## Anti-patterns

| Anti-pattern | Por que evitar |
|--------------|----------------|
| Múltiplos modelos carregados | Esgota RAM; complexidade |
| System prompt genérico para todos | Perde especialização |
| Agentes chamando-se diretamente | Acoplamento; usar Learning Engine como orquestrador |
| Output estruturado sem validação | Corrompe Memory Engine |
| Ignorar fila de inferência | Race conditions no contexto llama.cpp |

## Próximo Documento

[06_Prompt_Engine.md](./06_Prompt_Engine.md) — templates detalhados por agente.
