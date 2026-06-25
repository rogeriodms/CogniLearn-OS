# Repositórios

## Objetivo

Especificar o **padrão Repository** no CogniLearn OS: interfaces por agregado, implementações Drizzle, mapeamento domínio ↔ DB e regras de composição.

---

## Princípios

| Princípio | Descrição |
|-----------|-----------|
| **Uma interface por agregado** | `ISessionRepository`, não `IDatabase` |
| **Engines dependem de portas** | Domain define interface; infra implementa |
| **Mappers isolados** | `mapToX` / `mapToDbX` em ficheiros dedicados |
| **Sem lógica de negócio** | Repositório não calcula mastery nem SM-2 |
| **Transacções no use case** | Repo aceita `tx` opcional para participar |

---

## Localização

```
packages/shared/src/infrastructure/repositories/
├── mappers/
│   ├── session.mapper.ts
│   ├── memory.mapper.ts
│   └── ...
├── LearnerRepository.ts
├── SessionRepository.ts
├── ExerciseAttemptRepository.ts
├── MemoryRepository.ts
├── MasteryScoreRepository.ts
├── ReviewRepository.ts
├── DigitalTwinRepository.ts
├── GoalRepository.ts
├── KnowledgePackRepository.ts
├── LessonRepository.ts
├── ExerciseRepository.ts
├── ChunkRepository.ts
├── EmbeddingRepository.ts
├── AnalyticsEventRepository.ts
├── SettingsRepository.ts
└── index.ts
```

---

## Interfaces por Agregado

### ILearnerRepository

```typescript
export interface ILearnerRepository {
  create(learner: Learner): Promise<Learner>;
  findById(id: string): Promise<Learner | null>;
  findActive(): Promise<Learner[]>;
  update(id: string, partial: Partial<Learner>): Promise<Learner>;
  archive(id: string): Promise<void>;
}
```

### ISessionRepository

```typescript
export interface ISessionRepository {
  create(session: Session, tx?: Transaction): Promise<Session>;
  findById(id: string): Promise<Session | null>;
  findActiveByLearner(learnerId: string): Promise<Session | null>;
  findByLearner(learnerId: string, limit?: number): Promise<Session[]>;
  update(id: string, partial: Partial<Session>, tx?: Transaction): Promise<Session>;
  complete(id: string, endedAt: Date, tx?: Transaction): Promise<Session>;
}
```

### IExerciseAttemptRepository

```typescript
export interface IExerciseAttemptRepository {
  insert(attempt: ExerciseAttempt, tx?: Transaction): Promise<ExerciseAttempt>;
  findBySession(sessionId: string): Promise<ExerciseAttempt[]>;
  findByLearnerAndExercise(learnerId: string, exerciseId: string): Promise<ExerciseAttempt[]>;
  countBySession(sessionId: string): Promise<number>;
}
```

### IMemoryRepository

```typescript
export interface IMemoryRepository {
  insert(memory: MemoryRecord, tx?: Transaction): Promise<MemoryRecord>;
  update(id: string, partial: Partial<MemoryRecord>, tx?: Transaction): Promise<MemoryRecord>;
  findById(id: string): Promise<MemoryRecord | null>;
  findActiveByLearner(learnerId: string, type?: MemoryType): Promise<MemoryRecord[]>;
  findRecent(learnerId: string, since: Date): Promise<MemoryRecord[]>;
  countActive(learnerId: string): Promise<number>;
  archive(id: string, tx?: Transaction): Promise<void>;
}
```

### IMasteryScoreRepository

```typescript
export interface IMasteryScoreRepository {
  upsert(score: MasteryScore, tx?: Transaction): Promise<MasteryScore>;
  findByLearner(learnerId: string): Promise<MasteryScore[]>;
  findByTopic(learnerId: string, packId: string, topicId: string): Promise<MasteryScore | null>;
  incrementAttempts(id: string, correct: boolean, tx?: Transaction): Promise<MasteryScore>;
}
```

### IReviewRepository

```typescript
export interface IReviewRepository {
  insert(item: ReviewItem, tx?: Transaction): Promise<ReviewItem>;
  update(id: string, partial: Partial<ReviewItem>, tx?: Transaction): Promise<ReviewItem>;
  findByTopic(learnerId: string, topicId: string): Promise<ReviewItem | null>;
  findDue(learnerId: string, before: Date): Promise<ReviewItem[]>;
  findByLearner(learnerId: string): Promise<ReviewItem[]>;
}
```

### IDigitalTwinRepository

```typescript
export interface IDigitalTwinRepository {
  get(learnerId: string): Promise<DigitalTwin | null>;
  upsert(learnerId: string, twin: DigitalTwin, summary: string, tx?: Transaction): Promise<void>;
}
```

### IKnowledgePackRepository

```typescript
export interface IKnowledgePackRepository {
  findAll(): Promise<KnowledgePack[]>;
  findInstalled(): Promise<KnowledgePack[]>;
  findById(id: string): Promise<KnowledgePack | null>;
  findBySlug(slug: string): Promise<KnowledgePack | null>;
  upsert(pack: KnowledgePack, tx?: Transaction): Promise<KnowledgePack>;
  updateStatus(id: string, status: PackStatus, tx?: Transaction): Promise<void>;
  delete(id: string): Promise<void>;
}
```

### IChunkRepository / IEmbeddingRepository

```typescript
export interface IChunkRepository {
  insertBatch(chunks: Chunk[], tx?: Transaction): Promise<void>;
  findByPack(packId: string): Promise<Chunk[]>;
  findByDocument(documentId: string): Promise<Chunk[]>;
  deleteByPack(packId: string, tx?: Transaction): Promise<void>;
}

export interface IEmbeddingRepository {
  insertBatch(embeddings: EmbeddingRecord[], tx?: Transaction): Promise<void>;
  findByPack(packId: string): Promise<EmbeddingRecord[]>;
  findByChunkId(chunkId: string): Promise<EmbeddingRecord | null>;
  deleteByPack(packId: string, tx?: Transaction): Promise<void>;
}
```

### IAnalyticsEventRepository

```typescript
export interface IAnalyticsEventRepository {
  append(event: AnalyticsEvent, tx?: Transaction): Promise<void>;
  appendBatch(events: AnalyticsEvent[], tx?: Transaction): Promise<void>;
  findByLearner(learnerId: string, from: Date, to: Date): Promise<AnalyticsEvent[]>;
  findByType(learnerId: string, eventType: string, limit?: number): Promise<AnalyticsEvent[]>;
}
```

### ISettingsRepository

```typescript
export interface ISettingsRepository {
  get(key: string): Promise<string | null>;
  getAll(): Promise<Record<string, string>>;
  set(key: string, value: string, category?: string, tx?: Transaction): Promise<void>;
  delete(key: string): Promise<void>;
}
```

---

## Implementação Exemplo

```typescript
export class DrizzleSessionRepository implements ISessionRepository {
  constructor(private readonly db: DrizzleDatabase) {}

  private getDb(tx?: Transaction) {
    return tx ?? this.db;
  }

  async findActiveByLearner(learnerId: string): Promise<Session | null> {
    const row = await this.db.query.sessions.findFirst({
      where: and(
        eq(sessions.learnerId, learnerId),
        eq(sessions.status, 'active'),
      ),
    });
    return row ? mapToSession(row) : null;
  }

  async create(session: Session, tx?: Transaction): Promise<Session> {
    const db = this.getDb(tx);
    const row = mapToDbSession(session);
    await db.insert(sessions).values(row);
    return session;
  }

  async update(id: string, partial: Partial<Session>, tx?: Transaction): Promise<Session> {
    const db = this.getDb(tx);
    const existing = await this.findById(id);
    if (!existing) throw new NotFoundError('Session', id);

    const merged = { ...existing, ...partial, updatedAt: new Date() };
    await db.update(sessions)
      .set(mapToDbSession(merged))
      .where(eq(sessions.id, id));
    return merged;
  }
}
```

---

## Factory de Repositórios

```typescript
// packages/shared/src/infrastructure/repositories/createRepositories.ts
export function createRepositories(db: DrizzleDatabase) {
  return {
    learners: new DrizzleLearnerRepository(db),
    sessions: new DrizzleSessionRepository(db),
    attempts: new DrizzleExerciseAttemptRepository(db),
    memories: new DrizzleMemoryRepository(db),
    mastery: new DrizzleMasteryScoreRepository(db),
    reviews: new DrizzleReviewRepository(db),
    twins: new DrizzleDigitalTwinRepository(db),
    goals: new DrizzleGoalRepository(db),
    packs: new DrizzleKnowledgePackRepository(db),
    lessons: new DrizzleLessonRepository(db),
    exercises: new DrizzleExerciseRepository(db),
    chunks: new DrizzleChunkRepository(db),
    embeddings: new DrizzleEmbeddingRepository(db),
    analytics: new DrizzleAnalyticsEventRepository(db),
    settings: new DrizzleSettingsRepository(db),
  };
}

export type Repositories = ReturnType<typeof createRepositories>;
```

---

## Injeção nos Engines

```typescript
// packages/learning-engine/src/application/SubmitAnswerUseCase.ts
export class SubmitAnswerUseCase {
  constructor(
    private readonly sessions: ISessionRepository,
    private readonly attempts: IExerciseAttemptRepository,
    private readonly mastery: IMasteryScoreRepository,
    private readonly analytics: IAnalyticsEventRepository,
    private readonly db: DrizzleDatabase,
  ) {}

  async execute(input: SubmitAnswerInput): Promise<SubmitAnswerResult> {
    return this.db.transaction(async (tx) => {
      // ... lógica de domínio
      await this.attempts.insert(attempt, tx);
      await this.mastery.incrementAttempts(masteryId, correct, tx);
      await this.analytics.append(event, tx);
      return result;
    });
  }
}
```

---

## Queries Especializadas

### Similarity Search (Memories) — MVP brute force

```typescript
async similaritySearch(
  learnerId: string,
  queryEmbedding: Float32Array,
  options: SimilaritySearchOptions,
): Promise<ScoredMemory[]> {
  const candidates = await this.findActiveByLearner(learnerId, options.type);
  return candidates
    .filter(c => c.embedding != null)
    .map(c => ({ memory: c, score: cosineSimilarity(queryEmbedding, c.embedding!) }))
    .filter(s => s.score >= (options.minSimilarity ?? 0.5))
    .sort((a, b) => b.score - a.score)
    .slice(0, options.topK ?? 20);
}
```

### Due Reviews

```typescript
async findDue(learnerId: string, before: Date): Promise<ReviewItem[]> {
  const rows = await this.db.query.reviews.findMany({
    where: and(
      eq(reviews.learnerId, learnerId),
      eq(reviews.status, 'active'),
      lte(reviews.dueAt, before),
    ),
    orderBy: asc(reviews.dueAt),
  });
  return rows.map(mapToReviewItem);
}
```

---

## Erros de Repositório

```typescript
export class NotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} not found: ${id}`);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}
```

---

## Testes

```typescript
describe('DrizzleSessionRepository', () => {
  let db: DrizzleDatabase;
  let repo: DrizzleSessionRepository;

  beforeEach(async () => {
    db = await createTestDatabase();
    await runMigrations(db);
    repo = new DrizzleSessionRepository(db);
  });

  it('findActiveByLearner retorna null sem sessão activa', async () => {
    const result = await repo.findActiveByLearner('learner-1');
    expect(result).toBeNull();
  });
});
```

---

## Próximo Documento

[05_Migrations.md](./05_Migrations.md) — estratégia de migrações versionadas.
