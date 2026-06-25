# Modelo de Armazenamento Local

## Objetivo

Especificar o **modelo de persistência SQLite** do Memory Engine: tabelas, índices, tipos Drizzle ORM, serialização de embeddings e políticas de retenção.

## Princípios

| Princípio | Descrição |
|-----------|-----------|
| **SQLite único** | Mesma base de dados da Parte 8 (Data Layer) |
| **JSON para extensibilidade** | metadata flexível por tipo de memória |
| **BLOB para embeddings** | Float32Array 384 dims = 1536 bytes |
| **Índices seletivos** | Partial indexes por type |
| **Transações ACID** | Writes críticos em transaction |
| **Sem dados sensíveis em plaintext extra** | content é pedagógico, não PII |

## Diagrama ER

```mermaid
erDiagram
    learners ||--o{ memories : has
    learners ||--|| digital_twins : has
    learners ||--o{ reviews : has
    learners ||--o{ sessions : has
    memories }o--o{ topics : "topic_ids JSON"
    reviews }o--|| topics : references
    sessions ||--o{ memories : "source_id"

    learners {
        text id PK
        text name
        integer created_at
    }

    memories {
        text id PK
        text learner_id FK
        text type
        text content
        text topic_ids
        real importance
        real confidence
        blob embedding
        text source
        text source_id
        real decay_rate
        integer access_count
        text status
        text metadata
        integer created_at
        integer updated_at
        integer last_accessed_at
    }

    digital_twins {
        text learner_id PK_FK
        integer version
        text data
        text summary
        integer updated_at
    }

    reviews {
        text id PK
        text learner_id FK
        text topic_id
        text topic_name
        real ease_factor
        integer interval_days
        integer repetitions
        integer quality
        integer due_at
        integer last_review_at
        integer next_review_at
        text source
        text source_id
        text priority
        text status
        integer created_at
        integer updated_at
    }
```

## Schema SQL Completo

```sql
-- ═══════════════════════════════════════════
-- MEMORIES
-- ═══════════════════════════════════════════

CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('episodic', 'semantic', 'procedural', 'error')),
  content TEXT NOT NULL,
  topic_ids TEXT NOT NULL DEFAULT '[]',
  importance REAL NOT NULL DEFAULT 0.5,
  confidence REAL NOT NULL DEFAULT 0.8,
  embedding BLOB,
  source TEXT NOT NULL,
  source_id TEXT,
  decay_rate REAL NOT NULL,
  access_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'merged')),
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_accessed_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
);

-- Índices gerais
CREATE INDEX IF NOT EXISTS idx_memories_learner
  ON memories (learner_id, status);

CREATE INDEX IF NOT EXISTS idx_memories_learner_type
  ON memories (learner_id, type, status);

CREATE INDEX IF NOT EXISTS idx_memories_importance
  ON memories (learner_id, importance DESC)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_memories_accessed
  ON memories (learner_id, last_accessed_at DESC)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_memories_source
  ON memories (learner_id, source, source_id);

-- Partial indexes por tipo
CREATE INDEX IF NOT EXISTS idx_memories_episodic_session
  ON memories (learner_id, source_id)
  WHERE type = 'episodic' AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_memories_error_unresolved
  ON memories (learner_id, json_extract(metadata, '$.error.topicId'))
  WHERE type = 'error' AND status = 'active'
    AND json_extract(metadata, '$.error.resolved') = 0;

-- ═══════════════════════════════════════════
-- DIGITAL TWINS
-- ═══════════════════════════════════════════

CREATE TABLE IF NOT EXISTS digital_twins (
  learner_id TEXT PRIMARY KEY,
  version INTEGER NOT NULL DEFAULT 1,
  data TEXT NOT NULL,
  summary TEXT NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
);

-- ═══════════════════════════════════════════
-- REVIEWS (SM-2)
-- ═══════════════════════════════════════════

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  ease_factor REAL NOT NULL DEFAULT 2.5,
  interval_days INTEGER NOT NULL DEFAULT 1,
  repetitions INTEGER NOT NULL DEFAULT 0,
  quality INTEGER NOT NULL DEFAULT 0,
  due_at INTEGER NOT NULL,
  last_review_at INTEGER,
  next_review_at INTEGER NOT NULL,
  source TEXT NOT NULL,
  source_id TEXT,
  priority TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reviews_due
  ON reviews (learner_id, due_at ASC)
  WHERE status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_learner_topic_active
  ON reviews (learner_id, topic_id)
  WHERE status = 'active';

-- ═══════════════════════════════════════════
-- CONSOLIDATION LOG
-- ═══════════════════════════════════════════

CREATE TABLE IF NOT EXISTS consolidation_logs (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  stats TEXT NOT NULL,
  duration_ms INTEGER NOT NULL,
  created_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
);
```

## Drizzle ORM Schema

```typescript
import { sqliteTable, text, integer, real, blob, index } from 'drizzle-orm/sqlite-core';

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
}, (table) => ({
  learnerIdx: index('idx_memories_learner').on(table.learnerId, table.status),
  learnerTypeIdx: index('idx_memories_learner_type').on(table.learnerId, table.type, table.status),
}));

export const digitalTwins = sqliteTable('digital_twins', {
  learnerId: text('learner_id').primaryKey().references(() => learners.id, { onDelete: 'cascade' }),
  version: integer('version').notNull().default(1),
  data: text('data').notNull(),
  summary: text('summary').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const reviews = sqliteTable('reviews', {
  id: text('id').primaryKey(),
  learnerId: text('learner_id').notNull().references(() => learners.id, { onDelete: 'cascade' }),
  topicId: text('topic_id').notNull(),
  topicName: text('topic_name').notNull(),
  easeFactor: real('ease_factor').notNull().default(2.5),
  intervalDays: integer('interval_days').notNull().default(1),
  repetitions: integer('repetitions').notNull().default(0),
  quality: integer('quality').notNull().default(0),
  dueAt: integer('due_at', { mode: 'timestamp_ms' }).notNull(),
  lastReviewAt: integer('last_review_at', { mode: 'timestamp_ms' }),
  nextReviewAt: integer('next_review_at', { mode: 'timestamp_ms' }).notNull(),
  source: text('source').notNull(),
  sourceId: text('source_id'),
  priority: text('priority', { enum: ['high', 'medium', 'low'] }).notNull().default('medium'),
  status: text('status', { enum: ['active', 'suspended', 'completed'] }).notNull().default('active'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});
```

## Serialização de Embeddings

```typescript
function serializeEmbedding(embedding: Float32Array): Buffer {
  return Buffer.from(embedding.buffer, embedding.byteOffset, embedding.byteLength);
}

function deserializeEmbedding(buffer: Buffer): Float32Array {
  const arrayBuffer = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  );
  return new Float32Array(arrayBuffer);
}

// 384 floats × 4 bytes = 1536 bytes per embedding
```

## Serialização metadata

```typescript
function toDbMemory(record: MemoryRecord): DbMemoryRow {
  return {
    ...record,
    topicIds: JSON.stringify(record.topicIds),
    metadata: JSON.stringify(record.metadata),
    embedding: record.embedding ? serializeEmbedding(record.embedding) : null,
  };
}

function fromDbMemory(row: DbMemoryRow): MemoryRecord {
  return {
    ...row,
    topicIds: JSON.parse(row.topicIds),
    metadata: JSON.parse(row.metadata),
    embedding: row.embedding ? deserializeEmbedding(row.embedding) : undefined,
  };
}
```

## Decay Rates Default por Tipo

```typescript
const DEFAULT_DECAY_RATES: Record<MemoryType, number> = {
  episodic: 0.05,
  semantic: 0.01,
  procedural: 0.008,
  error: 0.03,
};
```

## Repositories

```typescript
interface MemoryRepository {
  insert(memory: MemoryRecord): Promise<MemoryRecord>;
  update(id: string, partial: Partial<MemoryRecord>): Promise<MemoryRecord>;
  findById(id: string): Promise<MemoryRecord | null>;
  findActiveByLearner(learnerId: string, type?: MemoryType): Promise<MemoryRecord[]>;
  findRecent(learnerId: string, since: Date): Promise<MemoryRecord[]>;
  countActive(learnerId: string): Promise<number>;
  delete(id: string): Promise<void>;
}

interface TwinRepository {
  get(learnerId: string): Promise<DigitalTwin | null>;
  upsert(learnerId: string, twin: DigitalTwin, summary: string): Promise<void>;
}

interface ReviewRepository {
  insert(item: ReviewItem): Promise<ReviewItem>;
  update(id: string, partial: Partial<ReviewItem>): Promise<ReviewItem>;
  findByTopic(learnerId: string, topicId: string): Promise<ReviewItem | null>;
  findDue(learnerId: string, before: Date): Promise<ReviewItem[]>;
}
```

## Busca por Similaridade (MVP)

Sem vector index dedicado no MVP — brute force com pré-filtro:

```typescript
async function similaritySearch(
  learnerId: string,
  queryEmbedding: Float32Array,
  options: SimilaritySearchOptions
): Promise<ScoredMemory[]> {
  const candidates = await memoryRepo.findActiveByLearner(learnerId, options.type);

  const scored = candidates
    .filter(c => c.embedding != null)
    .map(c => ({
      memory: c,
      score: cosineSimilarity(queryEmbedding, c.embedding!),
    }))
    .filter(s => s.score >= (options.minSimilarity ?? 0.5))
    .sort((a, b) => b.score - a.score)
    .slice(0, options.topK ?? 20);

  return scored;
}
```

**Futuro:** sqlite-vec ou HNSW index para > 10K memórias.

## Políticas de Retenção

| Dado | Retenção | Ação |
|------|----------|------|
| memories active | Indefinida | Decay + archive |
| memories archived | 1 ano | Purge em batch |
| memories merged | 90 dias | Purge |
| digital_twins | Sempre | Versioned overwrite |
| reviews completed | 6 meses | Archive |
| consolidation_logs | 30 dias | Purge |

```typescript
async function purgeStaleData(): Promise<void> {
  const oneYearAgo = subYears(new Date(), 1);
  const ninetyDaysAgo = subDays(new Date(), 90);

  await db.delete(memories).where(
    and(
      eq(memories.status, 'archived'),
      lt(memories.updatedAt, oneYearAgo)
    )
  );

  await db.delete(memories).where(
    and(
      eq(memories.status, 'merged'),
      lt(memories.updatedAt, ninetyDaysAgo)
    )
  );
}
```

## Backup e Export

Integração com Parte 8:

```typescript
async function exportLearnerMemory(learnerId: string): Promise<MemoryExport> {
  return {
    version: '1.0',
    exportedAt: new Date(),
    learnerId,
    memories: await memoryRepo.findActiveByLearner(learnerId),
    digitalTwin: await twinRepo.get(learnerId),
    reviews: await reviewRepo.findByLearner(learnerId),
    // embeddings incluídos como base64
  };
}
```

## Migrations

```typescript
// drizzle/migrations/0002_memory_engine.sql
// Gerado via drizzle-kit generate

export const memoryEngineMigration = `
  -- Ver schema SQL acima
`;
```

Ordem de migration: `learners` → `memories` → `digital_twins` → `reviews` → `consolidation_logs`.

## Estimativas de Tamanho

| Entidade | Tamanho médio | Por learner (1 ano) |
|----------|---------------|---------------------|
| Memory row | ~2 KB (com embedding) | ~1 MB (500 memórias) |
| Digital Twin | ~15 KB | 15 KB |
| Review row | ~500 B | ~50 KB (100 reviews) |
| **Total** | — | **~1.1 MB/learner/ano** |

## Próximo Documento

[10_Memory_API.md](./10_Memory_API.md) — interfaces TypeScript públicas.
