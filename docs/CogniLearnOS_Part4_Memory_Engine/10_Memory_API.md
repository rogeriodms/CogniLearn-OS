# Memory API

## Objetivo

Definir as **interfaces TypeScript públicas** do Memory Engine — contrato entre o subsistema de memória e os consumidores (Learning Engine, agentes, UI, Analytics).

## Localização no Monorepo

```
packages/
└── memory-engine/
    ├── src/
    │   ├── api/           ← interfaces públicas (este documento)
    │   ├── services/
    │   ├── repositories/
    │   └── index.ts       ← re-exports
    └── package.json
```

## Tipos Fundamentais

```typescript
/** Identificadores */
type LearnerId = string;
type MemoryId = string;
type SessionId = string;
type TopicId = string;
type ReviewId = string;

/** Tipos de memória */
type MemoryType = 'episodic' | 'semantic' | 'procedural' | 'error';

type MemoryStatus = 'active' | 'archived' | 'merged';

type MemorySource =
  | 'reflection'
  | 'memory_agent'
  | 'exercise'
  | 'onboarding'
  | 'user_input'
  | 'consolidation';

type ReviewPriority = 'high' | 'medium' | 'low';

type ReviewStatus = 'active' | 'suspended' | 'completed';

type ReviewSource =
  | 'reflection'
  | 'error_memory'
  | 'manual'
  | 'planner'
  | 'sm2_auto';
```

## Memory Record — Base e Tipos Específicos

```typescript
interface MemoryRecordBase {
  id: MemoryId;
  learnerId: LearnerId;
  type: MemoryType;
  content: string;
  topicIds: TopicId[];
  importance: number;
  confidence: number;
  embedding?: Float32Array;
  source: MemorySource;
  sourceId?: string;
  decayRate: number;
  accessCount: number;
  status: MemoryStatus;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  lastAccessedAt: Date;
}

interface EpisodicMemory extends MemoryRecordBase {
  type: 'episodic';
  metadata: {
    episode: {
      sessionId?: SessionId;
      phase?: 'warmup' | 'lesson' | 'practice' | 'evaluation' | 'full_session';
      eventType: EpisodicEventType;
      occurredAt: Date;
      durationMin?: number;
      score?: number;
      emotionalTone?: 'positive' | 'neutral' | 'negative' | 'mixed';
      participants?: string[];
    };
    [key: string]: unknown;
  };
}

type EpisodicEventType =
  | 'session_completed'
  | 'session_aborted'
  | 'breakthrough'
  | 'struggle'
  | 'streak_milestone'
  | 'comeback'
  | 'goal_progress'
  | 'review_completed'
  | 'achievement_unlocked'
  | 'custom';

interface SemanticMemory extends MemoryRecordBase {
  type: 'semantic';
  metadata: {
    semantic: {
      conceptId?: string;
      factType: SemanticFactType;
      masteryLevel: number;
      verified: boolean;
      verificationCount: number;
      lastVerifiedAt?: Date;
      relatedConceptIds: string[];
      domain: string;
    };
    [key: string]: unknown;
  };
}

type SemanticFactType =
  | 'definition'
  | 'relation'
  | 'procedure_fact'
  | 'example'
  | 'rule'
  | 'vocabulary'
  | 'in_progress';

interface ProceduralMemory extends MemoryRecordBase {
  type: 'procedural';
  metadata: {
    procedural: {
      category: ProceduralCategory;
      strength: number;
      evidenceCount: number;
      firstObservedAt: Date;
      lastObservedAt: Date;
      context?: string;
      actionable: boolean;
      suggestedActions?: string[];
    };
    [key: string]: unknown;
  };
}

type ProceduralCategory =
  | 'learning_style'
  | 'teaching_response'
  | 'session_preference'
  | 'help_seeking'
  | 'review_strategy'
  | 'pacing'
  | 'motivation_trigger'
  | 'attention_pattern'
  | 'custom';

interface ErrorMemory extends MemoryRecordBase {
  type: 'error';
  metadata: {
    error: {
      misconception: string;
      topicId: TopicId;
      conceptId?: string;
      severity: 'low' | 'medium' | 'high' | 'critical';
      frequency: number;
      firstOccurredAt: Date;
      lastOccurredAt: Date;
      isRecurring: boolean;
      resolved: boolean;
      resolvedAt?: Date;
      evidence: ErrorEvidence[];
      suggestedRemediation: string[];
      relatedErrorIds: MemoryId[];
    };
    [key: string]: unknown;
  };
}

interface ErrorEvidence {
  sessionId: SessionId;
  exerciseId?: string;
  userAnswer: string;
  correctAnswer: string;
  timestamp: Date;
  context?: string;
}

type MemoryRecord =
  | EpisodicMemory
  | SemanticMemory
  | ProceduralMemory
  | ErrorMemory;
```

## Memory Extraction (Memory Agent → Engine)

```typescript
interface MemoryExtraction {
  type: MemoryType;
  content: string;
  topicIds: TopicId[];
  importance: number;
  confidence: number;
  metadata?: Record<string, unknown>;
}

interface MemoryWriteResult {
  created: MemoryRecord[];
  merged: MemoryRecord[];
  rejected: RejectedMemory[];
  consolidationTriggered: boolean;
}

interface RejectedMemory {
  extraction: MemoryExtraction;
  reason: string;
}
```

## Query Types

```typescript
interface MemoryQuery {
  learnerId: LearnerId;
  query?: string;
  types?: MemoryType[];
  topicIds?: TopicId[];
  minImportance?: number;
  minConfidence?: number;
  status?: MemoryStatus;
  maxResults?: number;
  maxTokens?: number;
  includeEmbedding?: boolean;
}

interface MemoryQueryResult {
  memories: ScoredMemory[];
  totalCandidates: number;
  truncated: boolean;
  queryDurationMs: number;
}

interface ScoredMemory {
  memory: MemoryRecord;
  score: number;
  relevanceScore: number;
  recencyScore: number;
  importanceScore: number;
}

interface MemoryFilter {
  learnerId: LearnerId;
  type?: MemoryType;
  topicIds?: { contains?: TopicId };
  status?: MemoryStatus;
  importanceGte?: number;
  metadataFilter?: Record<string, unknown>;
  orderBy?: Record<string, 'asc' | 'desc'>;
  limit?: number;
  offset?: number;
}
```

## IMemoryService — Interface Principal

```typescript
interface IMemoryService {
  /**
   * Escreve memórias extraídas pelo Memory Agent.
   * Dispara consolidação post-ingest.
   */
  writeExtractions(
    learnerId: LearnerId,
    extractions: MemoryExtraction[],
    source: MemorySource,
    sourceId?: string
  ): Promise<MemoryWriteResult>;

  /**
   * Busca semântica + ranking para contexto de agentes.
   */
  query(params: MemoryQuery): Promise<MemoryQueryResult>;

  /**
   * Busca estruturada com filtros.
   */
  find(filter: MemoryFilter): Promise<MemoryRecord[]>;

  /**
   * Obtém memória por ID.
   */
  getById(id: MemoryId): Promise<MemoryRecord | null>;

  /**
   * Regista acesso (atualiza lastAccessedAt, accessCount, importance boost).
   */
  recordAccess(id: MemoryId): Promise<void>;

  /**
   * Arquiva memória manualmente.
   */
  archive(id: MemoryId): Promise<void>;

  /**
   * Conta memórias ativas.
   */
  countActive(learnerId: LearnerId, type?: MemoryType): Promise<number>;

  /**
   * Formata memórias para injeção em prompt.
   */
  formatForPrompt(
    memories: MemoryRecord[],
    maxTokens: number
  ): string;

  /**
   * Extrai memórias a partir de Reflection Report (orquestra Memory Agent).
   */
  extractFromReflection(report: ReflectionReport): Promise<MemoryWriteResult>;
}
```

## IDigitalTwinService

```typescript
interface IDigitalTwinService {
  /** Obtém Twin completo */
  get(learnerId: LearnerId): Promise<DigitalTwin>;

  /** Obtém snapshot compacto para agentes */
  getSnapshot(learnerId: LearnerId): Promise<DigitalTwinSnapshot>;

  /** Cria Twin inicial após diagnóstico */
  initialize(learnerId: LearnerId, diagnostic: DiagnosticResult): Promise<DigitalTwin>;

  /** Refresh completo (após consolidação ou sessão) */
  refresh(learnerId: LearnerId, trigger: TwinUpdateTrigger): Promise<DigitalTwin>;

  /** Aplica updates de Reflection Report */
  applyReflection(report: ReflectionReport): Promise<DigitalTwin>;

  /** Atualiza meta campos */
  updateMeta(learnerId: LearnerId, meta: Partial<TwinMetadata>): Promise<void>;

  /** Resumo pré-computado para prompts */
  getSummary(learnerId: LearnerId): Promise<string>;
}

type TwinUpdateTrigger =
  | 'session'
  | 'reflection'
  | 'consolidation'
  | 'review'
  | 'goal'
  | 'manual';

interface DigitalTwinSnapshot {
  learnerId: LearnerId;
  summary: string;
  mastery: {
    global: number;
    weakest: TopicId[];
    strongest: TopicId[];
  };
  motivation: {
    score: number;
    streak: number;
  };
  preferences: {
    learningStyle: string;
    teachingStyle: string;
    sessionDurationMin: number;
    language: string;
  };
  goals: {
    active: Goal | null;
  };
  reviewDue: number;
  activeErrors: number;
}

interface DiagnosticResult {
  overallScore: number;
  topicScores: Record<TopicId, TopicMastery>;
  domainScores: Record<string, number>;
  weakTopics: TopicId[];
  preferences: PreferencesDimension;
}
```

## IReviewService

```typescript
interface IReviewService {
  /** Adiciona tópico à fila de revisão SM-2 */
  enqueue(params: EnqueueReviewParams): Promise<ReviewItem>;

  /** Obtém revisões due até a data */
  getDue(learnerId: LearnerId, before?: Date): Promise<ReviewItem[]>;

  /** Obtém fila completa */
  getQueue(learnerId: LearnerId): Promise<ReviewItem[]>;

  /** Completa revisão com resultado de exercício */
  completeReview(
    reviewId: ReviewId,
    result: ExerciseAttempt
  ): Promise<ReviewItem>;

  /** Suspende revisão */
  suspend(reviewId: ReviewId): Promise<void>;

  /** Reativa revisão suspensa */
  reactivate(reviewId: ReviewId): Promise<void>;

  /** Estatísticas de revisão */
  getStats(learnerId: LearnerId): Promise<ReviewStats>;
}

interface EnqueueReviewParams {
  learnerId: LearnerId;
  topicId: TopicId;
  source: ReviewSource;
  sourceId?: string;
  priority?: ReviewPriority;
  initialIntervalDays?: number;
}

interface ReviewItem {
  id: ReviewId;
  learnerId: LearnerId;
  topicId: TopicId;
  topicName: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  quality: number;
  dueAt: Date;
  lastReviewAt?: Date;
  nextReviewAt: Date;
  source: ReviewSource;
  sourceId?: string;
  priority: ReviewPriority;
  status: ReviewStatus;
  createdAt: Date;
  updatedAt: Date;
}

interface ReviewStats {
  dueToday: number;
  overdue: number;
  completedThisWeek: number;
  averageEaseFactor: number;
  complianceRate: number;
}
```

## IConsolidationService

```typescript
interface IConsolidationService {
  /** Executa pipeline de consolidação */
  run(
    learnerId: LearnerId,
    scope?: ConsolidationScope
  ): Promise<ConsolidationResult>;

  /** Agenda consolidação noturna */
  scheduleNightly(): void;
}

type ConsolidationScope =
  | 'full'
  | { since: Date }
  | { memoryIds: MemoryId[] };

interface ConsolidationResult {
  learnerId: LearnerId;
  durationMs: number;
  stats: ConsolidationStats;
  timestamp: Date;
}

interface ConsolidationStats {
  validated: number;
  rejected: number;
  embedded: number;
  duplicatesFound: number;
  merged: number;
  decayed: number;
  archived: number;
  conflictsResolved: number;
}
```

## IEmbeddingService

```typescript
interface IEmbeddingService {
  /** Gera embedding para texto */
  encode(text: string): Promise<Float32Array>;

  /** Batch encoding */
  encodeBatch(texts: string[]): Promise<Float32Array[]>;

  /** Similaridade cosine */
  similarity(a: Float32Array, b: Float32Array): number;

  /** Modelo activo */
  getModelId(): string;
}
```

## IMemoryEngine — Facade Principal

Interface unificada para consumidores externos:

```typescript
interface IMemoryEngine {
  memory: IMemoryService;
  twin: IDigitalTwinService;
  review: IReviewService;
  consolidation: IConsolidationService;
  embedding: IEmbeddingService;

  /**
   * Pipeline pós-sessão completo:
   * Reflection → Memory extract → Consolidate → Twin refresh
   */
  processSessionEnd(
    session: CompletedSession,
    reflectionReport: ReflectionReport
  ): Promise<SessionMemoryResult>;

  /**
   * Prepara contexto de memória para agente.
   */
  buildAgentContext(
    learnerId: LearnerId,
    agent: AgentType,
    query: string,
    maxTokens: number
  ): Promise<AgentMemoryContext>;

  /**
   * Export GDPR
   */
  exportLearnerData(learnerId: LearnerId): Promise<MemoryExport>;

  /**
   * Elimina todos os dados do learner
   */
  deleteLearnerData(learnerId: LearnerId): Promise<void>;
}

interface SessionMemoryResult {
  memoriesCreated: number;
  memoriesMerged: number;
  twinVersion: number;
  reviewsEnqueued: number;
  consolidation: ConsolidationResult;
}

interface AgentMemoryContext {
  twin: DigitalTwinSnapshot;
  memories: ScoredMemory[];
  formattedPrompt: string;
  reviewQueue: ReviewItem[];
  errors: ErrorMemory[];
}

interface MemoryExport {
  version: string;
  exportedAt: Date;
  learnerId: LearnerId;
  memories: MemoryRecord[];
  digitalTwin: DigitalTwin;
  reviews: ReviewItem[];
}
```

## Eventos

```typescript
type MemoryEngineEvent =
  | { type: 'memory.created'; memoryId: MemoryId; memoryType: MemoryType; learnerId: LearnerId }
  | { type: 'memory.merged'; sourceIds: MemoryId[]; targetId: MemoryId; learnerId: LearnerId }
  | { type: 'memory.archived'; memoryId: MemoryId; learnerId: LearnerId }
  | { type: 'twin.updated'; learnerId: LearnerId; version: number }
  | { type: 'review.due'; learnerId: LearnerId; count: number }
  | { type: 'review.completed'; reviewId: ReviewId; learnerId: LearnerId; quality: number }
  | { type: 'consolidation.complete'; result: ConsolidationResult };

interface IMemoryEventBus {
  emit(event: MemoryEngineEvent): void;
  on(type: MemoryEngineEvent['type'], handler: (event: MemoryEngineEvent) => void): void;
  off(type: MemoryEngineEvent['type'], handler: (event: MemoryEngineEvent) => void): void;
}
```

## Erros

```typescript
class MemoryEngineError extends Error {
  constructor(
    public code: MemoryErrorCode,
    message: string,
    public recoverable: boolean = true
  ) {
    super(message);
  }
}

type MemoryErrorCode =
  | 'MEMORY_NOT_FOUND'
  | 'TWIN_NOT_FOUND'
  | 'REVIEW_NOT_FOUND'
  | 'VALIDATION_FAILED'
  | 'DUPLICATE_MEMORY'
  | 'QUOTA_EXCEEDED'
  | 'EMBEDDING_FAILED'
  | 'CONSOLIDATION_FAILED'
  | 'DB_ERROR';
```

## Exemplo de Uso — Pós-Sessão

```typescript
import { MemoryEngine } from '@cognilearn/memory-engine';

const memoryEngine: IMemoryEngine = MemoryEngine.create({ dbPath: './data/cognilearn.db' });

async function onSessionComplete(session: CompletedSession, report: ReflectionReport) {
  const result = await memoryEngine.processSessionEnd(session, report);

  console.log(`Created ${result.memoriesCreated} memories`);
  console.log(`Twin version: ${result.twinVersion}`);
  console.log(`Reviews enqueued: ${result.reviewsEnqueued}`);
}
```

## Exemplo de Uso — Contexto para Teacher

```typescript
async function buildTeacherPrompt(learnerId: LearnerId, question: string) {
  const ctx = await memoryEngine.buildAgentContext(
    learnerId,
    'teacher',
    question,
    2000  // max tokens para memórias
  );

  return {
    twinSummary: ctx.twin.summary,
    memories: ctx.formattedPrompt,
    userQuestion: question,
  };
}
```

## Exemplo de Uso — Query Direta

```typescript
const errors = await memoryEngine.memory.find({
  learnerId: 'learner-uuid',
  type: 'error',
  metadataFilter: { 'error.resolved': false },
  orderBy: { importance: 'desc' },
  limit: 10,
});

const semanticSearch = await memoryEngine.memory.query({
  learnerId: 'learner-uuid',
  query: 'photosynthesis energy conversion',
  types: ['semantic', 'error'],
  maxResults: 5,
  maxTokens: 1500,
});
```

## Alinhamento com Outras Partes

| Consumidor | Interface usada | Parte |
|------------|-----------------|-------|
| Agent Router | `buildAgentContext()` | 3 |
| Reflection Engine | `extractFromReflection()` | 3 |
| Learning Engine | `processSessionEnd()` | 5 |
| Planner | `review.getDue()`, `twin.getSnapshot()` | 5 |
| Analytics | `twin.get()`, eventos | 9 |
| Mobile UI | `twin.get()`, `review.getQueue()` | 7 |
| Data Layer | Repositories internos | 8 |

## Versionamento da API

```typescript
const MEMORY_API_VERSION = '1.0.0';

interface MemoryEngineConfig {
  dbPath: string;
  embeddingModelPath?: string;
  consolidationConfig?: Partial<ConsolidationConfig>;
  reviewConfig?: Partial<ReviewConfig>;
  apiVersion?: string;
}
```

Breaking changes incrementam major version; schemas de memória usam migration (doc 09).

## Testes de Contrato

| Teste | Valida |
|-------|--------|
| `write_extractions_valid` | MemoryWriteResult com created |
| `query_returns_scored` | ScoredMemory com scores 0–1 |
| `twin_snapshot_compact` | summary < 800 tokens |
| `review_sm2_progression` | intervalDays cresce |
| `process_session_end_idempotent` | 2× call não duplica |
| `export_import_roundtrip` | dados preservados |
| `delete_learner_cascades` | zero memórias restantes |

## Conclusão

A Memory API fornece um contrato tipado e estável para todo o ecossistema CogniLearn OS. Consumidores interagem via `IMemoryEngine` facade; detalhes de SQLite, embeddings e SM-2 ficam encapsulados nos services internos.

Referências:
- Schemas detalhados: docs 02–06
- Storage: doc 09
- SM-2: doc 08
- Reflection input: Parte 3, doc 11
