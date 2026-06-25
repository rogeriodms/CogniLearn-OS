# Data API — Interfaces Públicas

## Objetivo

Documentar as **interfaces TypeScript públicas** da camada de dados do CogniLearn OS: contratos de repositórios, tipos de domínio, factory de dependências e pontos de entrada para engines e mobile.

---

## Ponto de Entrada

```typescript
// packages/shared/src/infrastructure/index.ts
export { openDatabase, type DrizzleDatabase } from './db/connection';
export { runMigrations } from './migrations/migrate';
export { createRepositories, type Repositories } from './repositories/createRepositories';
export { cacheRegistry } from './cache/cacheRegistry';
export { BackupService, type IBackupService } from './backup/BackupService';
export * from './types';
```

---

## Bootstrap da Camada de Dados

```typescript
// packages/shared/src/infrastructure/bootstrapDataLayer.ts
export interface DataLayerContext {
  db: DrizzleDatabase;
  repos: Repositories;
  backup: IBackupService;
}

export async function bootstrapDataLayer(): Promise<DataLayerContext> {
  const db = await openDatabase();
  const migrationResult = await runMigrations(db);

  if (!migrationResult.success) {
    throw new DataLayerError('MIGRATION_FAILED', migrationResult.error);
  }

  const repos = createRepositories(db);
  const backup = new BackupService(db, repos);

  return { db, repos, backup };
}
```

---

## Tipos de Domínio (Shared)

```typescript
// packages/shared/src/types/learner.ts
export interface Learner {
  id: string;
  displayName: string;
  avatarUri?: string;
  primaryGoal?: string;
  locale: string;
  timezone: string;
  status: 'active' | 'archived';
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

// packages/shared/src/types/session.ts
export interface Session {
  id: string;
  learnerId: string;
  packId: string;
  lessonId: string;
  status: 'active' | 'paused' | 'completed' | 'abandoned';
  currentExerciseIndex: number;
  totalExercises: number;
  correctCount: number;
  startedAt: Date;
  endedAt?: Date;
  pausedAt?: Date;
  durationMs: number;
  metadata: Record<string, unknown>;
}

// packages/shared/src/types/exercise.ts
export interface Exercise {
  id: string;
  lessonId: string;
  packId: string;
  type: 'multiple_choice' | 'fill_blank' | 'ordering' | 'free_text' | 'matching';
  question: string;
  options: ExerciseOption[];
  correctAnswer: string;
  explanation: string;
  orderIndex: number;
  topicId: string;
  difficulty: string;
  points: number;
  metadata: Record<string, unknown>;
}

export interface ExerciseAttempt {
  id: string;
  sessionId: string;
  exerciseId: string;
  learnerId: string;
  answer: string;
  isCorrect: boolean;
  score: number;
  timeSpentMs: number;
  hintUsed: boolean;
  attemptNumber: number;
  feedback?: string;
  createdAt: Date;
}

// packages/shared/src/types/memory.ts
export type MemoryType = 'episodic' | 'semantic' | 'procedural' | 'error';

export interface MemoryRecord {
  id: string;
  learnerId: string;
  type: MemoryType;
  content: string;
  topicIds: string[];
  importance: number;
  confidence: number;
  embedding?: Float32Array;
  source: string;
  sourceId?: string;
  decayRate: number;
  accessCount: number;
  status: 'active' | 'archived' | 'merged';
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  lastAccessedAt: Date;
}

// packages/shared/src/types/mastery.ts
export interface MasteryScore {
  id: string;
  learnerId: string;
  packId: string;
  topicId: string;
  topicName: string;
  score: number;
  confidence: number;
  totalAttempts: number;
  correctAttempts: number;
  lastAttemptAt?: Date;
  metadata: Record<string, unknown>;
  updatedAt: Date;
}

// packages/shared/src/types/review.ts
export interface ReviewItem {
  id: string;
  learnerId: string;
  packId?: string;
  topicId: string;
  topicName: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  quality: number;
  dueAt: Date;
  lastReviewAt?: Date;
  nextReviewAt: Date;
  source: string;
  sourceId?: string;
  priority: 'high' | 'medium' | 'low';
  status: 'active' | 'suspended' | 'completed';
}

// packages/shared/src/types/digital-twin.ts
export interface DigitalTwin {
  learnerId: string;
  version: number;
  data: TwinData;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  learningStyle?: string;
  updatedAt: Date;
}

export interface TwinData {
  masteryProfile: Record<string, number>;
  recentErrors: string[];
  preferredExerciseTypes: string[];
  averageSessionMinutes: number;
  streakDays: number;
}

// packages/shared/src/types/content.ts
export interface KnowledgePack {
  id: string;
  slug: string;
  title: string;
  description: string;
  version: string;
  language: string;
  domain: string;
  installPath?: string;
  sizeBytes: number;
  lessonCount: number;
  status: 'available' | 'installing' | 'installed' | 'failed' | 'uninstalled';
  installedAt?: Date;
  metadata: Record<string, unknown>;
}

export interface Lesson {
  id: string;
  packId: string;
  slug: string;
  title: string;
  description: string;
  content: string;
  orderIndex: number;
  topicId: string;
  topicName: string;
  estimatedMinutes: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  prerequisiteLessonIds: string[];
}

export interface Chunk {
  id: string;
  packId: string;
  documentId: string;
  documentTitle: string;
  content: string;
  chunkIndex: number;
  tokenCount: number;
  topicIds: string[];
}

export interface EmbeddingRecord {
  chunkId: string;
  packId: string;
  modelId: string;
  dimensions: number;
  vector: Float32Array;
  norm?: number;
}

// packages/shared/src/types/analytics.ts
export interface AnalyticsEvent {
  id: string;
  learnerId: string;
  eventType: string;
  eventCategory: 'learning' | 'engagement' | 'system' | 'ai' | 'content';
  payload: Record<string, unknown>;
  sessionId?: string;
  packId?: string;
  lessonId?: string;
  exerciseId?: string;
  occurredAt: Date;
}

// packages/shared/src/types/goal.ts
export interface Goal {
  id: string;
  learnerId: string;
  type: 'daily_minutes' | 'weekly_lessons' | 'mastery_target' | 'streak' | 'custom';
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  packId?: string;
  topicId?: string;
  status: 'active' | 'completed' | 'paused' | 'abandoned';
  dueAt?: Date;
}
```

---

## Interfaces de Repositório (Resumo)

Todas exportadas de `packages/shared/src/infrastructure/repositories/ports.ts`:

```typescript
export interface DataRepositories {
  learners: ILearnerRepository;
  sessions: ISessionRepository;
  attempts: IExerciseAttemptRepository;
  lessons: ILessonRepository;
  exercises: IExerciseRepository;
  memories: IMemoryRepository;
  mastery: IMasteryScoreRepository;
  reviews: IReviewRepository;
  twins: IDigitalTwinRepository;
  goals: IGoalRepository;
  packs: IKnowledgePackRepository;
  chunks: IChunkRepository;
  embeddings: IEmbeddingRepository;
  analytics: IAnalyticsEventRepository;
  settings: ISettingsRepository;
}
```

Ver [04_Repositories.md](./04_Repositories.md) para métodos completos.

---

## Erros da Camada de Dados

```typescript
export class DataLayerError extends Error {
  constructor(
    public readonly code: DataLayerErrorCode,
    message?: string,
    public readonly cause?: unknown,
  ) {
    super(message ?? code);
    this.name = 'DataLayerError';
  }
}

export type DataLayerErrorCode =
  | 'MIGRATION_FAILED'
  | 'DB_CORRUPT'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'TRANSACTION_FAILED'
  | 'BACKUP_INVALID'
  | 'ENCRYPTION_ERROR'
  | 'FOREIGN_KEY_VIOLATION';
```

---

## Unit of Work (Transacções)

```typescript
export interface IUnitOfWork {
  transaction<T>(fn: (repos: Repositories, tx: Transaction) => Promise<T>): Promise<T>;
}

export class DrizzleUnitOfWork implements IUnitOfWork {
  constructor(
    private readonly db: DrizzleDatabase,
    private readonly repos: Repositories,
  ) {}

  async transaction<T>(
    fn: (repos: Repositories, tx: Transaction) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => fn(this.repos, tx));
  }
}
```

---

## Eventos de Dados

```typescript
export type DataDomainEvent =
  | { type: 'LearnerCreated'; learnerId: string }
  | { type: 'SessionCompleted'; sessionId: string; learnerId: string }
  | { type: 'MasteryUpdated'; learnerId: string; topicId: string; score: number }
  | { type: 'ReviewScheduled'; learnerId: string; reviewId: string }
  | { type: 'PackInstalled'; packId: string }
  | { type: 'TwinUpdated'; learnerId: string }
  | { type: 'MemoryCreated'; memoryId: string; learnerId: string; memoryType: MemoryType };

export interface IDataEventBus {
  emit(event: DataDomainEvent): void;
  on<T extends DataDomainEvent['type']>(
    type: T,
    handler: (event: Extract<DataDomainEvent, { type: T }>) => void,
  ): () => void;
}
```

---

## Queries de Agregação (Analytics)

```typescript
export interface IAnalyticsQueryService {
  getStudyTimeByDay(learnerId: string, from: Date, to: Date): Promise<DailyStudyTime[]>;
  getAccuracyTrend(learnerId: string, from: Date, to: Date): Promise<AccuracyPoint[]>;
  getStreak(learnerId: string): Promise<StreakInfo>;
  getMasteryDistribution(learnerId: string, packId?: string): Promise<MasteryDistribution>;
}

export interface DailyStudyTime {
  date: string;
  minutes: number;
  sessionsCount: number;
}

export interface StreakInfo {
  currentDays: number;
  longestDays: number;
  lastStudyDate: Date | null;
}
```

---

## Serialização para Export/Import

```typescript
export interface IDataSerializer {
  serializeLearnerExport(learnerId: string): Promise<LearnerExportBundle>;
  deserializeLearnerImport(bundle: LearnerExportBundle): Promise<void>;
}

export interface LearnerExportBundle {
  version: '1.0';
  exportedAt: string;
  learner: Learner;
  sessions: Session[];
  masteryScores: MasteryScore[];
  memories: MemoryRecord[];
  reviews: ReviewItem[];
  digitalTwin: DigitalTwin | null;
  goals: Goal[];
  analyticsEvents?: AnalyticsEvent[];
}
```

---

## Uso nos Engines

```typescript
// packages/learning-engine/src/createLearningEngine.ts
export function createLearningEngine(deps: {
  repos: DataRepositories;
  db: DrizzleDatabase;
  eventBus: IDataEventBus;
}) {
  return {
    startSession: new StartSessionUseCase(deps.repos.sessions, deps.repos.analytics),
    submitAnswer: new SubmitAnswerUseCase(
      deps.repos.sessions,
      deps.repos.attempts,
      deps.repos.mastery,
      deps.repos.memories,
      deps.repos.analytics,
      deps.db,
    ),
    completeSession: new CompleteSessionUseCase(/* ... */),
  };
}
```

---

## Uso no Mobile

```typescript
// apps/mobile/src/composition/bootstrap.ts
const { db, repos, backup } = await bootstrapDataLayer();
const eventBus = createDataEventBus();
setupQueryInvalidation(eventBus, queryClient);

const learningEngine = createLearningEngine({ repos, db, eventBus });

return {
  facades: {
    learning: new LearningFacade(learningEngine),
  },
  db,
  backup,
};
```

---

## Versionamento da API

| Versão | Alterações |
|--------|------------|
| 1.0 | Interfaces MVP — todas as tabelas documentadas |
| 1.1 | `IDataSerializer` com embeddings opcionais |
| 1.2 | `IEncryptedBackupService` extends `IBackupService` |

Breaking changes requerem bump major interno e migration guide.

---

## Checklist de Integração

- [ ] `bootstrapDataLayer()` chamado no Splash antes da navegação
- [ ] Engines recebem `repos` via factory — não instanciam Drizzle directamente
- [ ] Transacções multi-tabela usam `db.transaction()` ou `IUnitOfWork`
- [ ] Eventos emitidos após commit
- [ ] Cache invalidado nos handlers de evento
- [ ] Tipos de domínio importados de `@cognilearn/shared/types`

---

## Ligação com Parte 7

Os hooks documentados em [Parte 7 — UI API](../CogniLearnOS_Part7_Mobile_UI/10_UI_API.md) consomem facades que dependem desta Data API.

---

## Fim da Parte 8

Documentação da camada de dados completa. Seguinte: [Parte 10 — Quality](../CogniLearnOS_Part10_Quality/00_README.md) (quando disponível).
