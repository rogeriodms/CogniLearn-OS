# Visão Geral do Memory Engine

## Objetivo

Apresentar a arquitetura, responsabilidades e fluxos do **Memory Engine** — subsistema que constrói e mantém uma compreensão de longo prazo de cada aluno no CogniLearn OS.

## Missão

> Transformar experiências de aprendizagem dispersas em conhecimento estruturado, pesquisável e acionável que personaliza cada sessão futura.

### Objetivos mensuráveis

| Objetivo | Métrica |
|----------|---------|
| Personalização | 100% das sessões usam Twin + memórias no contexto |
| Retenção | Review queue SM-2 com ≥90% itens válidos |
| Qualidade | < 5% memórias duplicadas após consolidação |
| Performance | Query de memórias relevantes < 100ms |
| Privacidade | Zero egress de memórias para cloud |

## Arquitetura em Camadas

```
┌─────────────────────────────────────────────────────────┐
│  Presentation / Agents (Parte 3, 5, 7)                  │
├─────────────────────────────────────────────────────────┤
│  Memory API — interfaces públicas (doc 10)              │
├─────────────────────────────────────────────────────────┤
│  Application Services                                   │
│    MemoryService, TwinService, ReviewService,           │
│    ConsolidationService, EmbeddingService               │
├─────────────────────────────────────────────────────────┤
│  Domain                                                 │
│    MemoryRecord, DigitalTwin, ReviewItem,               │
│    ConsolidationRule, MemoryType                          │
├─────────────────────────────────────────────────────────┤
│  Infrastructure                                         │
│    MemoryRepository, TwinRepository, ReviewRepository   │
│    SQLite + Drizzle, bge-small embeddings               │
└─────────────────────────────────────────────────────────┘
```

## Os Quatro Tipos de Memória

Inspirados em modelos cognitivos (Tulving, ACT-R), adaptados para software:

| Tipo | Analogia cognitiva | O que armazena | Exemplo |
|------|-------------------|----------------|---------|
| **Episodic** | Memória episódica | Eventos temporais, sessões | "Em 12/06 completou lição de fotossíntese com 85%" |
| **Semantic** | Memória semântica | Factos, conceitos, relações | "Sabe que clorofila absorve luz vermelha e azul" |
| **Procedural** | Memória procedimental | Estratégias, preferências de estudo | "Aprende melhor com exemplos visuais e mapas mentais" |
| **Error** | — (extensão pedagógica) | Erros, misconceptions | "Confunde mitose com meiose repetidamente" |

### Quando cada tipo é criado

| Fonte | Tipos gerados |
|-------|---------------|
| Reflection Engine | Todos os 4 |
| Memory Agent | Todos os 4 |
| Exercise grading | Error, Semantic |
| Onboarding | Semantic, Procedural |
| User preferences | Procedural |
| Session events | Episodic |

## Digital Twin

Representação unificada derivada de memórias + métricas + sessões. Não é um tipo de memória — é uma **vista materializada** atualizada continuamente.

Dimensões completas em [06_Digital_Twin.md](./06_Digital_Twin.md):
- mastery, retention, confidence, motivation
- learningSpeed, preferences, goals
- cognitiveProfile, engagementHistory

## Fluxos Principais

### 1. Ingestão pós-sessão

```mermaid
sequenceDiagram
    participant RE as Reflection Engine
    participant MA as Memory Agent
    participant MS as MemoryService
    participant CS as ConsolidationService
    participant DB as SQLite

    RE->>MA: ReflectionReport
    MA->>MS: MemoryExtraction[]
    MS->>MS: validate schema
    MS->>CS: raw memories
    CS->>CS: deduplicate + merge
    CS->>DB: upsert memories
    CS->>DB: update embeddings
    CS->>DB: refresh digital_twin
```

### 2. Consulta para contexto de agente

```mermaid
flowchart TD
    A[Agent request] --> B[MemoryService.query]
    B --> C[Filter by learnerId + type]
    C --> D[Embedding similarity search]
    D --> E[Rank by relevance × recency × importance]
    E --> F[Truncate to token budget]
    F --> G[Format for prompt]
```

### 3. Revisão espaçada

```mermaid
flowchart LR
    A[Reflection reviewItems] --> B[ReviewService.enqueue]
    B --> C[SM-2 schedule]
    C --> D[reviews table]
    D --> E{Due today?}
    E -->|Sim| F[Planner includes in session]
    E -->|Não| G[Wait]
    F --> H[Exercise / review]
    H --> I[SM-2 update quality]
```

## Modelo de Dados Unificado

Todas as memórias partilham campos base:

```typescript
interface MemoryRecordBase {
  id: string;                    // UUID
  learnerId: string;
  type: MemoryType;
  content: string;               // texto natural
  topicIds: string[];
  importance: number;            // 0.0–1.0
  confidence: number;            // 0.0–1.0
  embedding?: Float32Array;      // 384 dims
  source: MemorySource;
  sourceId?: string;             // sessionId, exerciseId, etc.
  createdAt: Date;
  updatedAt: Date;
  lastAccessedAt: Date;
  accessCount: number;
  decayRate: number;             // default por tipo
  metadata: Record<string, unknown>;
  status: 'active' | 'archived' | 'merged';
}

type MemoryType = 'episodic' | 'semantic' | 'procedural' | 'error';

type MemorySource =
  | 'reflection'
  | 'memory_agent'
  | 'exercise'
  | 'onboarding'
  | 'user_input'
  | 'consolidation';
```

Campos específicos por tipo em documentos 02–05.

## Consolidação

Pipeline automático após cada ingestão e batch noturno. Detalhes em [07_Memory_Consolidation.md](./07_Memory_Consolidation.md).

Fases:
1. **Validate** — schema e bounds
2. **Deduplicate** — cosine similarity > 0.92
3. **Merge** — combinar memórias similares do mesmo tipo
4. **Decay** — reduzir importance de memórias antigas não acedidas
5. **Archive** — importance < 0.1 → status archived
6. **Re-embed** — atualizar vetores se content mudou
7. **Refresh Twin** — recalcular Digital Twin

## Embeddings e Busca

| Atributo | Valor |
|----------|-------|
| Modelo | bge-small-en-v1.5 |
| Dimensão | 384 |
| Similaridade | Cosine |
| Index | SQLite BLOB + brute force (MVP); HNSW futuro |
| Top-K default | 20 candidatos → 5–10 após ranking |

```typescript
interface MemoryQuery {
  learnerId: string;
  query: string;                 // texto para embed
  types?: MemoryType[];
  topicIds?: string[];
  minImportance?: number;
  maxResults?: number;
  maxTokens?: number;
}
```

## Decay e Envelhecimento

Cada tipo tem taxa de decay default:

| Tipo | decayRate/dia | Half-life ~|
|------|---------------|------------|
| Episodic | 0.05 | 14 dias |
| Semantic | 0.01 | 70 dias |
| Procedural | 0.008 | 87 dias |
| Error | 0.03 | 23 dias |

```typescript
function applyDecay(memory: MemoryRecord, daysSinceAccess: number): number {
  return memory.importance * Math.exp(-memory.decayRate * daysSinceAccess);
}
```

Memórias acedidas durante sessão têm `lastAccessedAt` atualizado e decay resetado parcialmente.

## Limites e Quotas

| Limite | Valor | Motivo |
|--------|-------|--------|
| Memórias ativas por learner | 10.000 | Performance SQLite |
| Content max length | 2.000 chars | Token budget |
| Extractions por sessão | 10 | Memory Agent cap |
| Embedding batch size | 32 | RAM |
| Consolidation batch | 500 memories | Transaction size |

## Integração com Agentes (Parte 3)

| Agente | Operação Memory |
|--------|-----------------|
| Teacher | READ — memórias relevantes ao tópico |
| Planner | READ — review queue + mastery gaps |
| Examiner | READ — error memories do tópico |
| Reflection | WRITE (via Memory Agent) |
| Memory | WRITE — extractions |
| Motivation | READ — episódios de conquista |
| Analytics | READ — agregados do Twin |

## Eventos

```typescript
type MemoryEvent =
  | { type: 'memory.created'; memoryId: string; memoryType: MemoryType }
  | { type: 'memory.merged'; sourceIds: string[]; targetId: string }
  | { type: 'memory.archived'; memoryId: string }
  | { type: 'twin.updated'; learnerId: string }
  | { type: 'review.due'; learnerId: string; count: number }
  | { type: 'consolidation.complete'; processed: number; durationMs: number };
```

## Métricas de Saúde

| Métrica | Alvo |
|---------|------|
| `memories_per_learner_p50` | 200–800 |
| `dedup_rate` | 10–20% nas consolidações |
| `query_latency_p95` | < 100ms |
| `twin_staleness_max` | < 1 sessão |
| `review_queue_coverage` | 100% tópicos com erro têm review |

## Próximos Documentos

- [02_Episodic_Memory.md](./02_Episodic_Memory.md) — schema episódico
- [06_Digital_Twin.md](./06_Digital_Twin.md) — modelo completo
- [10_Memory_API.md](./10_Memory_API.md) — interfaces TypeScript
