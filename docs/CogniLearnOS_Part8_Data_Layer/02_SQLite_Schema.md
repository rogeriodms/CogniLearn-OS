# SQLite Schema — DDL Completo

## Objetivo

Documentar o **schema físico completo** do CogniLearn OS: todas as tabelas, colunas, tipos, constraints, índices e foreign keys.

---

## Convenções

| Convenção | Valor |
|-----------|-------|
| PK | `TEXT` UUID v4 |
| Timestamps | `INTEGER` Unix milliseconds UTC |
| JSON | `TEXT` com `DEFAULT '{}'` ou `'[]'` |
| Embeddings | `BLOB` — Float32Array 384 dims = 1536 bytes |
| Booleans | `INTEGER` 0/1 |
| Enums | `TEXT` com `CHECK` constraint |

---

## Diagrama ER Completo

```mermaid
erDiagram
    learners ||--o{ sessions : has
    learners ||--|| digital_twins : models
    learners ||--o{ goals : sets
    learners ||--o{ memories : stores
    learners ||--o{ reviews : schedules
    learners ||--o{ mastery_scores : tracks
    learners ||--o{ exercise_attempts : attempts
    learners ||--o{ analytics_events : emits

    knowledge_packs ||--o{ lessons : contains
    knowledge_packs ||--o{ chunks : indexes

    lessons ||--o{ exercises : includes
    sessions }o--|| lessons : studies
    sessions }o--|| knowledge_packs : uses
    sessions ||--o{ exercise_attempts : records

    chunks ||--|| embeddings : vectorizes
    exercises ||--o{ exercise_attempts : receives
```

---

## DDL — Tabelas Core

### learners

```sql
CREATE TABLE IF NOT EXISTS learners (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  avatar_uri TEXT,
  primary_goal TEXT,
  locale TEXT NOT NULL DEFAULT 'pt-PT',
  timezone TEXT NOT NULL DEFAULT 'Europe/Lisbon',
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'archived')),
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_learners_status
  ON learners (status);
```

### settings

```sql
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('general', 'study', 'appearance', 'ai', 'privacy')),
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_settings_category
  ON settings (category);
```

### digital_twins

```sql
CREATE TABLE IF NOT EXISTS digital_twins (
  learner_id TEXT PRIMARY KEY,
  version INTEGER NOT NULL DEFAULT 1,
  data TEXT NOT NULL,
  summary TEXT NOT NULL,
  strengths TEXT NOT NULL DEFAULT '[]',
  weaknesses TEXT NOT NULL DEFAULT '[]',
  learning_style TEXT,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_digital_twins_updated
  ON digital_twins (updated_at DESC);
```

### goals

```sql
CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  type TEXT NOT NULL
    CHECK (type IN ('daily_minutes', 'weekly_lessons', 'mastery_target', 'streak', 'custom')),
  title TEXT NOT NULL,
  target_value REAL NOT NULL,
  current_value REAL NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'minutes',
  pack_id TEXT,
  topic_id TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'completed', 'paused', 'abandoned')),
  due_at INTEGER,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_goals_learner_status
  ON goals (learner_id, status);

CREATE INDEX IF NOT EXISTS idx_goals_due
  ON goals (learner_id, due_at ASC)
  WHERE status = 'active';
```

---

## DDL — Learning Engine

### knowledge_packs

```sql
CREATE TABLE IF NOT EXISTS knowledge_packs (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL DEFAULT '1.0.0',
  language TEXT NOT NULL DEFAULT 'en',
  domain TEXT NOT NULL,
  install_path TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  lesson_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'installing', 'installed', 'failed', 'uninstalled')),
  installed_at INTEGER,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_packs_status
  ON knowledge_packs (status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_packs_slug
  ON knowledge_packs (slug);
```

### lessons

```sql
CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  topic_id TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  estimated_minutes INTEGER NOT NULL DEFAULT 15,
  difficulty TEXT NOT NULL DEFAULT 'beginner'
    CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  prerequisite_lesson_ids TEXT NOT NULL DEFAULT '[]',
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_lessons_pack_order
  ON lessons (pack_id, order_index ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_lessons_pack_slug
  ON lessons (pack_id, slug);
```

### exercises

```sql
CREATE TABLE IF NOT EXISTS exercises (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  type TEXT NOT NULL
    CHECK (type IN ('multiple_choice', 'fill_blank', 'ordering', 'free_text', 'matching')),
  question TEXT NOT NULL,
  options TEXT NOT NULL DEFAULT '[]',
  correct_answer TEXT NOT NULL,
  explanation TEXT NOT NULL DEFAULT '',
  order_index INTEGER NOT NULL DEFAULT 0,
  topic_id TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'beginner',
  points INTEGER NOT NULL DEFAULT 10,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_exercises_lesson_order
  ON exercises (lesson_id, order_index ASC);

CREATE INDEX IF NOT EXISTS idx_exercises_topic
  ON exercises (pack_id, topic_id);
```

### sessions

```sql
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'paused', 'completed', 'abandoned')),
  current_exercise_index INTEGER NOT NULL DEFAULT 0,
  total_exercises INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  paused_at INTEGER,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE RESTRICT,
  FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_sessions_learner_status
  ON sessions (learner_id, status);

CREATE INDEX IF NOT EXISTS idx_sessions_learner_started
  ON sessions (learner_id, started_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_learner_active
  ON sessions (learner_id)
  WHERE status = 'active';
```

### exercise_attempts

```sql
CREATE TABLE IF NOT EXISTS exercise_attempts (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  learner_id TEXT NOT NULL,
  answer TEXT NOT NULL,
  is_correct INTEGER NOT NULL DEFAULT 0,
  score REAL NOT NULL DEFAULT 0,
  time_spent_ms INTEGER NOT NULL DEFAULT 0,
  hint_used INTEGER NOT NULL DEFAULT 0,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  feedback TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,

  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE RESTRICT,
  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_attempts_session
  ON exercise_attempts (session_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_attempts_learner_exercise
  ON exercise_attempts (learner_id, exercise_id);

CREATE INDEX IF NOT EXISTS idx_attempts_learner_created
  ON exercise_attempts (learner_id, created_at DESC);
```

---

## DDL — Memory Engine

### mastery_scores

```sql
CREATE TABLE IF NOT EXISTS mastery_scores (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  score REAL NOT NULL DEFAULT 0
    CHECK (score >= 0 AND score <= 1),
  confidence REAL NOT NULL DEFAULT 0.5
    CHECK (confidence >= 0 AND confidence <= 1),
  total_attempts INTEGER NOT NULL DEFAULT 0,
  correct_attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at INTEGER,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_mastery_learner_topic
  ON mastery_scores (learner_id, pack_id, topic_id);

CREATE INDEX IF NOT EXISTS idx_mastery_learner_score
  ON mastery_scores (learner_id, score ASC);
```

### memories

```sql
CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  type TEXT NOT NULL
    CHECK (type IN ('episodic', 'semantic', 'procedural', 'error')),
  content TEXT NOT NULL,
  topic_ids TEXT NOT NULL DEFAULT '[]',
  importance REAL NOT NULL DEFAULT 0.5,
  confidence REAL NOT NULL DEFAULT 0.8,
  embedding BLOB,
  source TEXT NOT NULL,
  source_id TEXT,
  decay_rate REAL NOT NULL,
  access_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'archived', 'merged')),
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_accessed_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
);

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

CREATE INDEX IF NOT EXISTS idx_memories_episodic_session
  ON memories (learner_id, source_id)
  WHERE type = 'episodic' AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_memories_error_unresolved
  ON memories (learner_id, json_extract(metadata, '$.error.topicId'))
  WHERE type = 'error' AND status = 'active'
    AND json_extract(metadata, '$.error.resolved') = 0;
```

### reviews

```sql
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  pack_id TEXT,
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
  priority TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('high', 'medium', 'low')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'completed')),
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_reviews_due
  ON reviews (learner_id, due_at ASC)
  WHERE status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_learner_topic_active
  ON reviews (learner_id, topic_id)
  WHERE status = 'active';
```

---

## DDL — RAG Engine

### chunks

```sql
CREATE TABLE IF NOT EXISTS chunks (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  document_id TEXT NOT NULL,
  document_title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  chunk_index INTEGER NOT NULL DEFAULT 0,
  token_count INTEGER NOT NULL DEFAULT 0,
  topic_ids TEXT NOT NULL DEFAULT '[]',
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,

  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_chunks_pack
  ON chunks (pack_id, document_id, chunk_index);

CREATE INDEX IF NOT EXISTS idx_chunks_document
  ON chunks (document_id, chunk_index ASC);
```

### embeddings

```sql
CREATE TABLE IF NOT EXISTS embeddings (
  chunk_id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  model_id TEXT NOT NULL DEFAULT 'bge-small-en-v1.5',
  dimensions INTEGER NOT NULL DEFAULT 384,
  vector BLOB NOT NULL,
  norm REAL,
  created_at INTEGER NOT NULL,

  FOREIGN KEY (chunk_id) REFERENCES chunks(id) ON DELETE CASCADE,
  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_embeddings_pack
  ON embeddings (pack_id);
```

---

## DDL — Analytics Engine

### analytics_events

```sql
CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_category TEXT NOT NULL DEFAULT 'learning'
    CHECK (event_category IN ('learning', 'engagement', 'system', 'ai', 'content')),
  payload TEXT NOT NULL DEFAULT '{}',
  session_id TEXT,
  pack_id TEXT,
  lesson_id TEXT,
  exercise_id TEXT,
  occurred_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_analytics_learner_ts
  ON analytics_events (learner_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_type_ts
  ON analytics_events (event_type, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_category_learner
  ON analytics_events (learner_id, event_category, occurred_at DESC);
```

---

## DDL — Meta

### schema_migrations

```sql
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at INTEGER NOT NULL,
  checksum TEXT NOT NULL
);
```

---

## Resumo de Tabelas

| Tabela | Colunas | FKs | Índices |
|--------|---------|-----|---------|
| learners | 9 | 0 | 1 |
| settings | 4 | 0 | 1 |
| digital_twins | 8 | 1 | 1 |
| goals | 14 | 2 | 2 |
| knowledge_packs | 14 | 0 | 2 |
| lessons | 14 | 1 | 2 |
| exercises | 15 | 2 | 2 |
| sessions | 15 | 3 | 3 |
| exercise_attempts | 13 | 3 | 3 |
| mastery_scores | 13 | 2 | 2 |
| memories | 16 | 1 | 7 |
| reviews | 18 | 2 | 2 |
| chunks | 10 | 1 | 2 |
| embeddings | 7 | 2 | 1 |
| analytics_events | 11 | 2 | 3 |
| schema_migrations | 4 | 0 | 0 |

**Total**: 16 tabelas, ~200 colunas.

---

## Ordem de Criação (Migrations)

```
1. learners
2. settings
3. knowledge_packs
4. lessons, exercises
5. sessions, exercise_attempts
6. mastery_scores, memories, reviews, digital_twins, goals
7. chunks, embeddings
8. analytics_events
9. schema_migrations
```

---

## Próximo Documento

[03_Drizzle_ORM.md](./03_Drizzle_ORM.md) — configuração Drizzle e schema TypeScript.
