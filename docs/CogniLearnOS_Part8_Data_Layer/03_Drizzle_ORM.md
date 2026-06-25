# Drizzle ORM

## Objetivo

Documentar a **configuração e uso do Drizzle ORM** no CogniLearn OS: setup com expo-sqlite, definição de schema TypeScript, queries type-safe e integração com migrações.

---

## Dependências

```json
{
  "dependencies": {
    "drizzle-orm": "^0.38.0",
    "expo-sqlite": "~15.0.0"
  },
  "devDependencies": {
    "drizzle-kit": "^0.30.0"
  }
}
```

---

## Configuração drizzle-kit

```typescript
// packages/shared/drizzle.config.ts
import type { Config } from 'drizzle-kit';

export default {
  schema: './src/infrastructure/schema/index.ts',
  out: './src/infrastructure/migrations',
  dialect: 'sqlite',
  driver: 'expo',
} satisfies Config;
```

### Scripts (package.json)

```json
{
  "scripts": {
    "db:generate": "drizzle-kit generate",
    "db:studio": "drizzle-kit studio",
    "db:check": "drizzle-kit check"
  }
}
```

---

## Conexão com expo-sqlite

```typescript
// packages/shared/src/infrastructure/db/connection.ts
import * as SQLite from 'expo-sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as schema from '../schema';

const DB_NAME = 'cognilearn.db';

let dbInstance: ReturnType<typeof drizzle> | null = null;

export async function openDatabase() {
  if (dbInstance) return dbInstance;

  const sqlite = await SQLite.openDatabaseAsync(DB_NAME);
  await sqlite.execAsync('PRAGMA foreign_keys = ON;');
  await sqlite.execAsync('PRAGMA journal_mode = WAL;');

  dbInstance = drizzle(sqlite, { schema });
  return dbInstance;
}

export type DrizzleDatabase = Awaited<ReturnType<typeof openDatabase>>;
```

---

## Schema TypeScript — Exemplos

### learners

```typescript
// packages/shared/src/infrastructure/schema/learners.ts
import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

export const learners = sqliteTable('learners', {
  id: text('id').primaryKey(),
  displayName: text('display_name').notNull(),
  avatarUri: text('avatar_uri'),
  primaryGoal: text('primary_goal'),
  locale: text('locale').notNull().default('pt-PT'),
  timezone: text('timezone').notNull().default('Europe/Lisbon'),
  status: text('status', { enum: ['active', 'archived'] }).notNull().default('active'),
  metadata: text('metadata').notNull().default('{}'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
}, (table) => ({
  statusIdx: index('idx_learners_status').on(table.status),
}));
```

### sessions

```typescript
export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  learnerId: text('learner_id').notNull().references(() => learners.id, { onDelete: 'cascade' }),
  packId: text('pack_id').notNull().references(() => knowledgePacks.id, { onDelete: 'restrict' }),
  lessonId: text('lesson_id').notNull().references(() => lessons.id, { onDelete: 'restrict' }),
  status: text('status', { enum: ['active', 'paused', 'completed', 'abandoned'] }).notNull().default('active'),
  currentExerciseIndex: integer('current_exercise_index').notNull().default(0),
  totalExercises: integer('total_exercises').notNull().default(0),
  correctCount: integer('correct_count').notNull().default(0),
  startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
  endedAt: integer('ended_at', { mode: 'timestamp_ms' }),
  pausedAt: integer('paused_at', { mode: 'timestamp_ms' }),
  durationMs: integer('duration_ms').notNull().default(0),
  metadata: text('metadata').notNull().default('{}'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
}, (table) => ({
  learnerStatusIdx: index('idx_sessions_learner_status').on(table.learnerId, table.status),
}));
```

### memories (com blob embedding)

```typescript
import { blob } from 'drizzle-orm/sqlite-core';

export const memories = sqliteTable('memories', {
  id: text('id').primaryKey(),
  learnerId: text('learner_id').notNull().references(() => learners.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['episodic', 'semantic', 'procedural', 'error'] }).notNull(),
  content: text('content').notNull(),
  topicIds: text('topic_ids').notNull().default('[]'),
  importance: real('importance').notNull().default(0.5),
  confidence: real('confidence').notNull().default(0.8),
  embedding: blob('embedding', { mode: 'buffer' }),
  source: text('source').notNull(),
  sourceId: text('source_id'),
  decayRate: real('decay_rate').notNull(),
  accessCount: integer('access_count').notNull().default(0),
  status: text('status', { enum: ['active', 'archived', 'merged'] }).notNull().default('active'),
  metadata: text('metadata').notNull().default('{}'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  lastAccessedAt: integer('last_accessed_at', { mode: 'timestamp_ms' }).notNull(),
});
```

### index.ts — Export unificado

```typescript
// packages/shared/src/infrastructure/schema/index.ts
export * from './learners';
export * from './settings';
export * from './digital-twins';
export * from './goals';
export * from './knowledge-packs';
export * from './lessons';
export * from './exercises';
export * from './sessions';
export * from './exercise-attempts';
export * from './mastery-scores';
export * from './memories';
export * from './reviews';
export * from './chunks';
export * from './embeddings';
export * from './analytics-events';
export * from './schema-migrations';
```

---

## Tipos Inferidos

```typescript
import { learners, sessions, memories } from './schema';

export type LearnerRow = typeof learners.$inferSelect;
export type NewLearnerRow = typeof learners.$inferInsert;
export type SessionRow = typeof sessions.$inferSelect;
export type MemoryRow = typeof memories.$inferSelect;
```

---

## Queries Comuns

### Select com relations

```typescript
const sessionWithLesson = await db.query.sessions.findFirst({
  where: eq(sessions.id, sessionId),
  with: {
    lesson: true,
    attempts: {
      orderBy: asc(exerciseAttempts.createdAt),
    },
  },
});
```

### Insert

```typescript
await db.insert(learners).values({
  id: randomUUID(),
  displayName: 'Maria',
  createdAt: new Date(),
  updatedAt: new Date(),
});
```

### Update parcial

```typescript
await db.update(sessions)
  .set({
    correctCount: sql`${sessions.correctCount} + 1`,
    updatedAt: new Date(),
  })
  .where(eq(sessions.id, sessionId));
```

### Transacção

```typescript
await db.transaction(async (tx) => {
  await tx.insert(exerciseAttempts).values(attemptRow);
  await tx.update(masteryScores)
    .set({ score: newScore, updatedAt: new Date() })
    .where(eq(masteryScores.id, masteryId));
});
```

### Agregação

```typescript
const dailyMinutes = await db
  .select({
    day: sql<string>`date(${analyticsEvents.occurredAt} / 1000, 'unixepoch')`,
    total: sql<number>`count(*)`,
  })
  .from(analyticsEvents)
  .where(
    and(
      eq(analyticsEvents.learnerId, learnerId),
      eq(analyticsEvents.eventType, 'session_completed'),
    ),
  )
  .groupBy(sql`day`)
  .orderBy(sql`day`);
```

---

## Mappers Row ↔ Domain

```typescript
function mapToSession(row: SessionRow): Session {
  return {
    id: row.id,
    learnerId: row.learnerId,
    packId: row.packId,
    lessonId: row.lessonId,
    status: row.status,
    currentExerciseIndex: row.currentExerciseIndex,
    totalExercises: row.totalExercises,
    correctCount: row.correctCount,
    startedAt: row.startedAt,
    endedAt: row.endedAt ?? undefined,
    durationMs: row.durationMs,
    metadata: JSON.parse(row.metadata),
  };
}

function mapToDbSession(session: Session): NewSessionRow {
  return {
    ...session,
    metadata: JSON.stringify(session.metadata),
    endedAt: session.endedAt ?? null,
  };
}
```

---

## Serialização de Embeddings

```typescript
function serializeEmbedding(embedding: Float32Array): Buffer {
  return Buffer.from(embedding.buffer, embedding.byteOffset, embedding.byteLength);
}

function deserializeEmbedding(buffer: Buffer): Float32Array {
  const arrayBuffer = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  );
  return new Float32Array(arrayBuffer);
}
```

---

## Validação com Zod

```typescript
import { z } from 'zod';

const MemoryMetadataSchema = z.object({
  error: z.object({
    topicId: z.string(),
    resolved: z.boolean(),
    exerciseId: z.string().optional(),
  }).optional(),
});

function parseMemoryMetadata(json: string): MemoryMetadata {
  return MemoryMetadataSchema.parse(JSON.parse(json));
}
```

---

## Relações Drizzle

```typescript
// schema/relations.ts
import { relations } from 'drizzle-orm';

export const learnersRelations = relations(learners, ({ many, one }) => ({
  sessions: many(sessions),
  memories: many(memories),
  digitalTwin: one(digitalTwins),
  goals: many(goals),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  learner: one(learners, { fields: [sessions.learnerId], references: [learners.id] }),
  lesson: one(lessons, { fields: [sessions.lessonId], references: [lessons.id] }),
  attempts: many(exerciseAttempts),
}));
```

---

## Testes com better-sqlite3

```typescript
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

function createTestDb() {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  // run migrations...
  return db;
}
```

---

## Boas Práticas

1. Schema TS é **fonte de verdade** — SQL gerado via `drizzle-kit generate`.
2. Nunca editar ficheiros em `migrations/` manualmente após aplicados.
3. Usar `.$inferSelect` / `.$inferInsert` em vez de tipos manuais.
4. JSON sempre validado na deserialização.
5. Índices definidos no schema TS (segunda função do `sqliteTable`).

---

## Próximo Documento

[04_Repositories.md](./04_Repositories.md) — padrão repositório por agregado.
