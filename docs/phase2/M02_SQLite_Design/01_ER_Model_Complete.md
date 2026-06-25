# 01 — Modelo Entidade-Relacionamento Completo (24 Tabelas)

> **Módulo:** M02_SQLite_Design  
> **Documento:** 01_ER_Model_Complete  
> **Versão:** 2.0.0  
> **Baseline Fase 1:** [Part 8 — 02_SQLite_Schema.md](../../CogniLearnOS_Part8_Data_Layer/02_SQLite_Schema.md)

---

## 1. Objetivo

Este documento especifica o **modelo físico completo** da base de dados SQLite do CogniLearn OS na Fase 2:

- Diagrama entidade-relacionamento (ER) Mermaid com as **24 tabelas**
- DDL executável (`CREATE TABLE`, índices primários por tabela)
- Contratos TypeScript alinhados com Drizzle ORM
- Algoritmos de serialização e importação de grafos
- Tabelas de decisão de modelagem
- Invariantes de persistência
- Critérios de aceite AC-M02-01-NN

O leitor deve conseguir implementar o schema inteiro sem consultar outros documentos além das referências cruzadas indicadas no final.

---

## 2. Contexto Fase 1

### 2.1 Baseline herdado (16 tabelas)

A Fase 1 documentou 16 tabelas em `Part8/02_SQLite_Schema.md`, organizadas em cinco domínios:

| Domínio | Tabelas Fase 1 |
|---------|----------------|
| Core | `learners`, `settings`, `digital_twins`, `goals` |
| Learning | `knowledge_packs`, `lessons`, `exercises`, `sessions`, `exercise_attempts` |
| Memory | `mastery_scores`, `memories`, `reviews` |
| RAG | `chunks`, `embeddings` |
| Analytics + Meta | `analytics_events`, `schema_migrations` |

### 2.2 Expansão Fase 2 (+8 tabelas)

| # | Tabela | Motivação da expansão |
|---|--------|----------------------|
| 17 | `knowledge_concepts` | Conceitos canónicos por pack, desacoplados de `lessons.topic_id` |
| 18 | `concept_edges` | Grafo de pré-requisitos consultável pelo Planner |
| 19 | `memory_relations` | Arestas semânticas entre memórias (substitui JSON em metadata) |
| 20 | `memory_events` | Event sourcing explícito para auditoria e replay parcial |
| 21 | `twin_snapshots` | Histórico versionado do Digital Twin |
| 22 | `consolidation_runs` | Auditoria de execuções do Memory Engine |
| 23 | `reflection_reports` | Persistência estruturada do Reflection Engine |
| 24 | `learner_auth` | Autenticação local (PIN hash, biometria) |

### 2.3 Compatibilidade retroativa

As 16 tabelas Fase 1 **mantêm nomes, tipos e semântica de colunas**. A migração `0002_phase2_extensions.sql` apenas **adiciona** tabelas e índices; não altera colunas existentes. Ver [04_Migrations.md](./04_Migrations.md) e [05_Versioning.md](./05_Versioning.md).

---

## 3. Convenções Globais

| Convenção | Valor | Notas |
|-----------|-------|-------|
| PK | `TEXT` UUID v4 | `crypto.randomUUID()` no runtime |
| Timestamps | `INTEGER` Unix ms UTC | Nunca `DATETIME` string |
| JSON | `TEXT` | `DEFAULT '{}'` ou `'[]'`; validação Zod em app |
| Embeddings | `BLOB` | Float32Array 384 dims = 1536 bytes |
| Booleans | `INTEGER` 0/1 | Sem tipo BOOLEAN nativo SQLite |
| Enums | `TEXT` + `CHECK` | Valores fechados documentados |
| Nomes | `snake_case` | Tabelas no plural; FK `{entity}_id` |
| Soft delete | Coluna `status` | Preferir a `DELETE` físico em entidades de domínio |

### 3.1 Políticas de FK

| Política | Quando | Exemplo |
|----------|--------|---------|
| `ON DELETE CASCADE` | Filho sem sentido sem pai | `memories → learners` |
| `ON DELETE RESTRICT` | Histórico referenciado | `sessions → lessons` |
| `ON DELETE SET NULL` | Referência opcional | `goals.pack_id` |

---

## 4. Diagrama ER Completo (24 Tabelas)

```mermaid
erDiagram
    learners ||--o| learner_auth : authenticates
    learners ||--|| digital_twins : models
    learners ||--o{ twin_snapshots : versions
    learners ||--o{ goals : sets
    learners ||--o{ memories : stores
    learners ||--o{ memory_relations : links
    learners ||--o{ memory_events : emits
    learners ||--o{ reviews : schedules
    learners ||--o{ mastery_scores : tracks
    learners ||--o{ sessions : conducts
    learners ||--o{ exercise_attempts : attempts
    learners ||--o{ analytics_events : emits
    learners ||--o{ consolidation_runs : audits
    learners ||--o{ reflection_reports : receives

    knowledge_packs ||--o{ lessons : contains
    knowledge_packs ||--o{ exercises : includes
    knowledge_packs ||--o{ chunks : indexes
    knowledge_packs ||--o{ knowledge_concepts : defines
    knowledge_packs ||--o{ goals : scopes
    knowledge_packs ||--o{ mastery_scores : scopes

    knowledge_concepts ||--o{ concept_edges : source
    knowledge_concepts ||--o{ concept_edges : target

    lessons ||--o{ exercises : includes
    lessons ||--o{ sessions : studies

    sessions ||--o{ exercise_attempts : records
    exercises ||--o{ exercise_attempts : receives

    memories ||--o{ memory_relations : from
    memories ||--o{ memory_relations : to
    memories ||--o{ memory_events : logs

    chunks ||--|| embeddings : vectorizes

    settings ||--|| settings : kv
    schema_migrations ||--|| schema_migrations : tracks
```

### 4.1 Diagrama por domínio lógico

```mermaid
graph TB
    subgraph Core["Domínio Core"]
        learners
        settings
        learner_auth
    end

    subgraph Learning["Domínio Learning"]
        knowledge_packs
        knowledge_concepts
        concept_edges
        lessons
        exercises
        sessions
        exercise_attempts
        goals
    end

    subgraph Memory["Domínio Memory"]
        memories
        memory_relations
        memory_events
        mastery_scores
        reviews
        consolidation_runs
        reflection_reports
    end

    subgraph Twin["Domínio Twin"]
        digital_twins
        twin_snapshots
    end

    subgraph RAG["Domínio RAG"]
        chunks
        embeddings
    end

    subgraph Analytics["Domínio Analytics"]
        analytics_events
    end

    subgraph Meta["Domínio Meta"]
        schema_migrations
    end

    learners --> learner_auth
    learners --> digital_twins
    learners --> twin_snapshots
    knowledge_packs --> knowledge_concepts
    knowledge_concepts --> concept_edges
    memories --> memory_relations
    memories --> memory_events
```

### 4.2 Cardinalidades críticas

| Relação | Cardinalidade | Enforcement |
|---------|---------------|-------------|
| `learners` → `learner_auth` | 1:0..1 | PK em `learner_id` |
| `learners` → `digital_twins` | 1:0..1 | PK em `learner_id` |
| `learners` → `sessions` (active) | 1:0..1 | UNIQUE partial index |
| `knowledge_concepts` → `concept_edges` | 1:N (source/target) | FK dupla |
| `memories` → `memory_relations` | N:M | Tabela de junção direcionada |
| `digital_twins` → `twin_snapshots` | 1:N | Rotação máx. 50 snapshots |

---

## 5. DDL — Domínio Core

### 5.1 learners

Perfil do estudante. Entidade raiz para cascade delete de todos os dados learner-scoped.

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

**Semântica de domínio:**

- `display_name`: nome visível na UI; pode ser pseudónimo
- `primary_goal`: texto livre do objetivo declarado no onboarding
- `metadata`: extensões futuras (preferências UI, flags de feature)

### 5.2 settings

Key-value global da aplicação (não learner-scoped).

```sql
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('general', 'study', 'appearance', 'ai', 'privacy', 'schema')),
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_settings_category
  ON settings (category);
```

**Chaves reservadas Fase 2:**

| Chave | Valor | Categoria |
|-------|-------|-----------|
| `schema_semver` | `{"major":2,"minor":0,"patch":0}` | `schema` |
| `schema_checksum` | SHA-256 do DDL aplicado | `schema` |
| `last_consolidation_at` | Unix ms | `study` |

### 5.3 learner_auth (NOVA — Fase 2)

Credenciais locais. Nunca armazena PIN em plaintext.

```sql
CREATE TABLE IF NOT EXISTS learner_auth (
  learner_id TEXT PRIMARY KEY,
  pin_hash TEXT,
  pin_salt TEXT,
  pin_algorithm TEXT NOT NULL DEFAULT 'argon2id'
    CHECK (pin_algorithm IN ('argon2id')),
  biometric_enabled INTEGER NOT NULL DEFAULT 0,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER,
  last_auth_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_learner_auth_locked
  ON learner_auth (locked_until)
  WHERE locked_until IS NOT NULL;
```

**Notas de segurança:**

- `pin_hash`: output Argon2id (ver M13 `01_Encryption.md`)
- `biometric_enabled`: flag; chave real no Keychain/Keystore
- `locked_until`: bloqueio temporário após N tentativas falhadas

### 5.4 digital_twins

Vista materializada do perfil cognitivo. Campo `data` contém JSON serializado do `DigitalTwin` (ver M03).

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

### 5.5 twin_snapshots (NOVA — Fase 2)

Histórico versionado do twin para auditoria, rollback e análise longitudinal.

```sql
CREATE TABLE IF NOT EXISTS twin_snapshots (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  data TEXT NOT NULL,
  summary TEXT NOT NULL,
  trigger_event TEXT NOT NULL
    CHECK (trigger_event IN (
      'session_completed', 'consolidation', 'reflection',
      'manual_export', 'mastery_threshold', 'onboarding'
    )),
  trigger_id TEXT,
  data_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
  UNIQUE (learner_id, version)
);

CREATE INDEX IF NOT EXISTS idx_twin_snapshots_learner_version
  ON twin_snapshots (learner_id, version DESC);

CREATE INDEX IF NOT EXISTS idx_twin_snapshots_learner_created
  ON twin_snapshots (learner_id, created_at DESC);
```

### 5.6 goals

Metas do estudante com progresso numérico.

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

## 6. DDL — Domínio Learning

### 6.1 knowledge_packs

Catálogo de packs instalados localmente.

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

### 6.2 knowledge_concepts (NOVA — Fase 2)

Registo canónico de conceitos pedagógicos por pack. Fonte de verdade para o grafo de pré-requisitos.

```sql
CREATE TABLE IF NOT EXISTS knowledge_concepts (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  domain TEXT NOT NULL DEFAULT 'general',
  difficulty TEXT NOT NULL DEFAULT 'beginner'
    CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  bloom_level TEXT
    CHECK (bloom_level IS NULL OR bloom_level IN (
      'remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'
    )),
  lesson_ids TEXT NOT NULL DEFAULT '[]',
  topic_ids TEXT NOT NULL DEFAULT '[]',
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_concepts_pack_slug
  ON knowledge_concepts (pack_id, slug);

CREATE INDEX IF NOT EXISTS idx_concepts_pack_domain
  ON knowledge_concepts (pack_id, domain);

CREATE INDEX IF NOT EXISTS idx_concepts_difficulty
  ON knowledge_concepts (pack_id, difficulty);
```

**Relação com `lessons.topic_id`:**

- `topic_id` em lessons permanece para compatibilidade Fase 1
- `knowledge_concepts` é a fonte canónica; importação de pack popula ambos
- `lesson_ids` JSON liga conceitos a lições explicitamente

### 6.3 concept_edges (NOVA — Fase 2)

Arestas direcionadas do grafo de pré-requisitos entre conceitos.

```sql
CREATE TABLE IF NOT EXISTS concept_edges (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  source_concept_id TEXT NOT NULL,
  target_concept_id TEXT NOT NULL,
  relation_type TEXT NOT NULL DEFAULT 'prerequisite'
    CHECK (relation_type IN ('prerequisite', 'related', 'extends', 'contrasts')),
  weight REAL NOT NULL DEFAULT 1.0
    CHECK (weight > 0 AND weight <= 1.0),
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,

  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE CASCADE,
  FOREIGN KEY (source_concept_id) REFERENCES knowledge_concepts(id) ON DELETE CASCADE,
  FOREIGN KEY (target_concept_id) REFERENCES knowledge_concepts(id) ON DELETE CASCADE,
  CHECK (source_concept_id != target_concept_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_concept_edges_unique
  ON concept_edges (pack_id, source_concept_id, target_concept_id, relation_type);

CREATE INDEX IF NOT EXISTS idx_concept_edges_source
  ON concept_edges (pack_id, source_concept_id);

CREATE INDEX IF NOT EXISTS idx_concept_edges_target
  ON concept_edges (pack_id, target_concept_id);
```

### 6.4 lessons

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

### 6.5 exercises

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

### 6.6 sessions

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

### 6.7 exercise_attempts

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

## 7. DDL — Domínio Memory

### 7.1 memories

```sql
CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  type TEXT NOT NULL
    CHECK (type IN ('episodic', 'semantic', 'procedural', 'error')),
  content TEXT NOT NULL,
  topic_ids TEXT NOT NULL DEFAULT '[]',
  importance REAL NOT NULL DEFAULT 0.5
    CHECK (importance >= 0 AND importance <= 1),
  confidence REAL NOT NULL DEFAULT 0.8
    CHECK (confidence >= 0 AND confidence <= 1),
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
```

### 7.2 memory_relations (NOVA — Fase 2)

Arestas semânticas direcionadas entre memórias do mesmo learner.

```sql
CREATE TABLE IF NOT EXISTS memory_relations (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  source_memory_id TEXT NOT NULL,
  target_memory_id TEXT NOT NULL,
  relation_type TEXT NOT NULL
    CHECK (relation_type IN (
      'supports', 'contradicts', 'elaborates', 'caused_by',
      'duplicate_of', 'prerequisite_for', 'example_of'
    )),
  strength REAL NOT NULL DEFAULT 0.5
    CHECK (strength >= 0 AND strength <= 1),
  bidirectional INTEGER NOT NULL DEFAULT 0,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
  FOREIGN KEY (source_memory_id) REFERENCES memories(id) ON DELETE CASCADE,
  FOREIGN KEY (target_memory_id) REFERENCES memories(id) ON DELETE CASCADE,
  CHECK (source_memory_id != target_memory_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_memory_relations_unique
  ON memory_relations (learner_id, source_memory_id, target_memory_id, relation_type);

CREATE INDEX IF NOT EXISTS idx_memory_relations_source
  ON memory_relations (learner_id, source_memory_id);

CREATE INDEX IF NOT EXISTS idx_memory_relations_target
  ON memory_relations (learner_id, target_memory_id);

CREATE INDEX IF NOT EXISTS idx_memory_relations_type
  ON memory_relations (learner_id, relation_type);
```

### 7.3 memory_events (NOVA — Fase 2)

Event log append-only para mudanças em memórias. Base para replay e debugging.

```sql
CREATE TABLE IF NOT EXISTS memory_events (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  memory_id TEXT,
  event_type TEXT NOT NULL
    CHECK (event_type IN (
      'created', 'updated', 'archived', 'merged', 'accessed',
      'importance_decayed', 'relation_added', 'relation_removed',
      'embedding_computed', 'consolidated'
    )),
  payload TEXT NOT NULL DEFAULT '{}',
  sequence_num INTEGER NOT NULL,
  correlation_id TEXT,
  created_at INTEGER NOT NULL,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
  FOREIGN KEY (memory_id) REFERENCES memories(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_memory_events_learner_seq
  ON memory_events (learner_id, sequence_num ASC);

CREATE INDEX IF NOT EXISTS idx_memory_events_memory
  ON memory_events (memory_id, created_at DESC)
  WHERE memory_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_memory_events_correlation
  ON memory_events (correlation_id)
  WHERE correlation_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_memory_events_type_created
  ON memory_events (learner_id, event_type, created_at DESC);
```

### 7.4 mastery_scores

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

### 7.5 reviews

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
```

### 7.6 consolidation_runs (NOVA — Fase 2)

Auditoria de execuções do processo de consolidação de memórias.

```sql
CREATE TABLE IF NOT EXISTS consolidation_runs (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'completed', 'failed', 'cancelled')),
  trigger_source TEXT NOT NULL
    CHECK (trigger_source IN ('scheduled', 'session_end', 'manual', 'low_memory')),
  stats TEXT NOT NULL DEFAULT '{}',
  memories_processed INTEGER NOT NULL DEFAULT 0,
  memories_merged INTEGER NOT NULL DEFAULT 0,
  memories_archived INTEGER NOT NULL DEFAULT 0,
  relations_created INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  error_message TEXT,
  started_at INTEGER NOT NULL,
  completed_at INTEGER,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_consolidation_runs_learner_started
  ON consolidation_runs (learner_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_consolidation_runs_status
  ON consolidation_runs (learner_id, status)
  WHERE status = 'running';
```

### 7.7 reflection_reports (NOVA — Fase 2)

Relatórios estruturados gerados pelo Reflection Engine após sessões.

```sql
CREATE TABLE IF NOT EXISTS reflection_reports (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  session_id TEXT,
  pack_id TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'superseded')),
  report_type TEXT NOT NULL DEFAULT 'session'
    CHECK (report_type IN ('session', 'weekly', 'diagnostic', 'milestone')),
  content TEXT NOT NULL,
  insights TEXT NOT NULL DEFAULT '[]',
  action_items TEXT NOT NULL DEFAULT '[]',
  sentiment_score REAL
    CHECK (sentiment_score IS NULL OR (sentiment_score >= -1 AND sentiment_score <= 1)),
  token_count INTEGER NOT NULL DEFAULT 0,
  model_id TEXT,
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  published_at INTEGER,

  FOREIGN KEY (learner_id) REFERENCES learners(id) ON DELETE CASCADE,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE SET NULL,
  FOREIGN KEY (pack_id) REFERENCES knowledge_packs(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_reflection_reports_learner_created
  ON reflection_reports (learner_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reflection_reports_session
  ON reflection_reports (session_id)
  WHERE session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_reflection_reports_published
  ON reflection_reports (learner_id, published_at DESC)
  WHERE status = 'published';
```

---

## 8. DDL — Domínio RAG

### 8.1 chunks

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

### 8.2 embeddings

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

## 9. DDL — Domínio Analytics e Meta

### 9.1 analytics_events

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
```

### 9.2 schema_migrations

```sql
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at INTEGER NOT NULL,
  checksum TEXT NOT NULL
);
```

---

## 10. Resumo Quantitativo

| Tabela | Colunas | FKs | Índices (excl. PK) | Fase |
|--------|---------|-----|-------------------|------|
| learners | 9 | 0 | 1 | 1 |
| settings | 4 | 0 | 1 | 1 |
| learner_auth | 9 | 1 | 1 | **2** |
| digital_twins | 8 | 1 | 1 | 1 |
| twin_snapshots | 9 | 1 | 2 | **2** |
| goals | 14 | 2 | 2 | 1 |
| knowledge_packs | 14 | 0 | 2 | 1 |
| knowledge_concepts | 12 | 1 | 3 | **2** |
| concept_edges | 8 | 3 | 3 | **2** |
| lessons | 14 | 1 | 2 | 1 |
| exercises | 15 | 2 | 2 | 1 |
| sessions | 15 | 3 | 3 | 1 |
| exercise_attempts | 13 | 3 | 3 | 1 |
| memories | 16 | 1 | 7 | 1 |
| memory_relations | 9 | 3 | 4 | **2** |
| memory_events | 8 | 2 | 4 | **2** |
| mastery_scores | 13 | 2 | 2 | 1 |
| reviews | 18 | 2 | 2 | 1 |
| consolidation_runs | 12 | 1 | 2 | **2** |
| reflection_reports | 13 | 3 | 3 | **2** |
| chunks | 10 | 1 | 2 | 1 |
| embeddings | 7 | 2 | 1 | 1 |
| analytics_events | 11 | 2 | 3 | 1 |
| schema_migrations | 4 | 0 | 0 | 1 |

**Total:** 24 tabelas, ~248 colunas, ~55 índices documentados (detalhe em [02_Indexes.md](./02_Indexes.md)).

---

## 11. Ordem de Criação (Migrations)

```
1.  learners
2.  settings
3.  knowledge_packs
4.  knowledge_concepts, concept_edges
5.  lessons, exercises
6.  sessions, exercise_attempts
7.  learner_auth
8.  digital_twins, twin_snapshots
9.  goals
10. mastery_scores, memories
11. memory_relations, memory_events
12. reviews, consolidation_runs, reflection_reports
13. chunks, embeddings
14. analytics_events
15. schema_migrations
16. triggers (ver 03_Constraints.md)
17. seed settings (schema_semver)
```

---

## 12. Contratos TypeScript

### 12.1 Tipos base de persistência

```typescript
/** UUID v4 como string */
export type EntityId = string;

/** Unix timestamp em milissegundos UTC */
export type TimestampMs = number;

/** JSON serializado como TEXT no SQLite */
export type JsonText = string;

/** BLOB de embedding Float32 384 dims */
export type EmbeddingBlob = Buffer;

export interface BaseEntity {
  id: EntityId;
  createdAt: TimestampMs;
}

export interface LearnerScoped {
  learnerId: EntityId;
}
```

### 12.2 Domínio Core

```typescript
export type LearnerStatus = 'active' | 'archived';

export interface LearnerRow {
  id: EntityId;
  displayName: string;
  avatarUri: string | null;
  primaryGoal: string | null;
  locale: string;
  timezone: string;
  status: LearnerStatus;
  metadata: JsonText;
  createdAt: TimestampMs;
  updatedAt: TimestampMs;
}

export interface LearnerAuthRow {
  learnerId: EntityId;
  pinHash: string | null;
  pinSalt: string | null;
  pinAlgorithm: 'argon2id';
  biometricEnabled: 0 | 1;
  failedAttempts: number;
  lockedUntil: TimestampMs | null;
  lastAuthAt: TimestampMs | null;
  createdAt: TimestampMs;
  updatedAt: TimestampMs;
}

export interface DigitalTwinRow {
  learnerId: EntityId;
  version: number;
  data: JsonText;
  summary: string;
  strengths: JsonText;
  weaknesses: JsonText;
  learningStyle: string | null;
  updatedAt: TimestampMs;
}

export type TwinSnapshotTrigger =
  | 'session_completed'
  | 'consolidation'
  | 'reflection'
  | 'manual_export'
  | 'mastery_threshold'
  | 'onboarding';

export interface TwinSnapshotRow {
  id: EntityId;
  learnerId: EntityId;
  version: number;
  data: JsonText;
  summary: string;
  triggerEvent: TwinSnapshotTrigger;
  triggerId: EntityId | null;
  dataHash: string;
  createdAt: TimestampMs;
}
```

### 12.3 Domínio Learning — Conceitos

```typescript
export type ConceptDifficulty = 'beginner' | 'intermediate' | 'advanced';

export type BloomLevel =
  | 'remember' | 'understand' | 'apply'
  | 'analyze' | 'evaluate' | 'create';

export interface KnowledgeConceptRow {
  id: EntityId;
  packId: EntityId;
  slug: string;
  label: string;
  description: string;
  domain: string;
  difficulty: ConceptDifficulty;
  bloomLevel: BloomLevel | null;
  lessonIds: JsonText;
  topicIds: JsonText;
  metadata: JsonText;
  createdAt: TimestampMs;
  updatedAt: TimestampMs;
}

export type ConceptRelationType =
  | 'prerequisite' | 'related' | 'extends' | 'contrasts';

export interface ConceptEdgeRow {
  id: EntityId;
  packId: EntityId;
  sourceConceptId: EntityId;
  targetConceptId: EntityId;
  relationType: ConceptRelationType;
  weight: number;
  metadata: JsonText;
  createdAt: TimestampMs;
}
```

### 12.4 Domínio Memory — Event Sourcing

```typescript
export type MemoryType = 'episodic' | 'semantic' | 'procedural' | 'error';
export type MemoryStatus = 'active' | 'archived' | 'merged';

export type MemoryRelationType =
  | 'supports' | 'contradicts' | 'elaborates' | 'caused_by'
  | 'duplicate_of' | 'prerequisite_for' | 'example_of';

export interface MemoryRelationRow {
  id: EntityId;
  learnerId: EntityId;
  sourceMemoryId: EntityId;
  targetMemoryId: EntityId;
  relationType: MemoryRelationType;
  strength: number;
  bidirectional: 0 | 1;
  metadata: JsonText;
  createdAt: TimestampMs;
}

export type MemoryEventType =
  | 'created' | 'updated' | 'archived' | 'merged' | 'accessed'
  | 'importance_decayed' | 'relation_added' | 'relation_removed'
  | 'embedding_computed' | 'consolidated';

export interface MemoryEventRow {
  id: EntityId;
  learnerId: EntityId;
  memoryId: EntityId | null;
  eventType: MemoryEventType;
  payload: JsonText;
  sequenceNum: number;
  correlationId: EntityId | null;
  createdAt: TimestampMs;
}

export interface ConsolidationRunRow {
  id: EntityId;
  learnerId: EntityId;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  triggerSource: 'scheduled' | 'session_end' | 'manual' | 'low_memory';
  stats: JsonText;
  memoriesProcessed: number;
  memoriesMerged: number;
  memoriesArchived: number;
  relationsCreated: number;
  durationMs: number | null;
  errorMessage: string | null;
  startedAt: TimestampMs;
  completedAt: TimestampMs | null;
}

export type ReflectionReportStatus = 'draft' | 'published' | 'superseded';
export type ReflectionReportType = 'session' | 'weekly' | 'diagnostic' | 'milestone';

export interface ReflectionReportRow {
  id: EntityId;
  learnerId: EntityId;
  sessionId: EntityId | null;
  packId: EntityId | null;
  status: ReflectionReportStatus;
  reportType: ReflectionReportType;
  content: string;
  insights: JsonText;
  actionItems: JsonText;
  sentimentScore: number | null;
  tokenCount: number;
  modelId: string | null;
  metadata: JsonText;
  createdAt: TimestampMs;
  publishedAt: TimestampMs | null;
}
```

### 12.3 Schema Drizzle — excerpt knowledge_concepts

```typescript
import { sqliteTable, text, integer, real, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { knowledgePacks } from './learning';

export const knowledgeConcepts = sqliteTable('knowledge_concepts', {
  id: text('id').primaryKey(),
  packId: text('pack_id').notNull().references(() => knowledgePacks.id, { onDelete: 'cascade' }),
  slug: text('slug').notNull(),
  label: text('label').notNull(),
  description: text('description').notNull().default(''),
  domain: text('domain').notNull().default('general'),
  difficulty: text('difficulty').notNull().default('beginner'),
  bloomLevel: text('bloom_level'),
  lessonIds: text('lesson_ids').notNull().default('[]'),
  topicIds: text('topic_ids').notNull().default('[]'),
  metadata: text('metadata').notNull().default('{}'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
}, (t) => ({
  packSlugIdx: uniqueIndex('idx_concepts_pack_slug').on(t.packId, t.slug),
  packDomainIdx: index('idx_concepts_pack_domain').on(t.packId, t.domain),
}));
```

---

## 13. Algoritmos

### 13.1 Importação de grafo de conceitos (pack install)

```
ENTRADA: manifest.concepts[], manifest.conceptEdges[], packId
SAÍDA: rows em knowledge_concepts e concept_edges

1. INICIAR transação
2. PARA cada concept em manifest.concepts:
     a. Gerar id = UUID ou usar manifest.id
     b. INSERT knowledge_concepts (...)
3. Construir mapa slug → id
4. PARA cada edge em manifest.conceptEdges:
     a. Resolver source_id, target_id via mapa
     b. SE source_id == target_id: REJEITAR (INV-DB-10)
     c. INSERT concept_edges (...)
5. Executar detectCycleDFS(packId):
     SE ciclo em arestas 'prerequisite': REJEITAR importação
6. COMMIT
```

### 13.2 Detecção de ciclos em concept_edges

```typescript
export function detectPrerequisiteCycle(
  edges: Array<{ source: string; target: string }>
): string[] | null {
  const adj = new Map<string, string[]>();
  for (const { source, target } of edges) {
    if (!adj.has(source)) adj.set(source, []);
    adj.get(source)!.push(target);
  }

  const visited = new Set<string>();
  const stack = new Set<string>();
  const path: string[] = [];

  function dfs(node: string): string[] | null {
    visited.add(node);
    stack.add(node);
    path.push(node);

    for (const next of adj.get(node) ?? []) {
      if (!visited.has(next)) {
        const cycle = dfs(next);
        if (cycle) return cycle;
      } else if (stack.has(next)) {
        const start = path.indexOf(next);
        return path.slice(start).concat(next);
      }
    }

    path.pop();
    stack.delete(node);
    return null;
  }

  for (const node of adj.keys()) {
    if (!visited.has(node)) {
      const cycle = dfs(node);
      if (cycle) return cycle;
    }
  }
  return null;
}
```

### 13.3 Alocação de sequence_num em memory_events

```
ENTRADA: learnerId, eventType, payload
SAÍDA: MemoryEventRow

1. INICIAR transação IMMEDIATE
2. SELECT COALESCE(MAX(sequence_num), 0) + 1 AS next_seq
   FROM memory_events WHERE learner_id = ?
3. INSERT memory_events (sequence_num = next_seq, ...)
4. COMMIT
5. RETORNAR row
```

Garante ordenação total por learner sem gaps aceitáveis (gaps só em rollback).

### 13.4 Criação de twin_snapshot

```
ENTRADA: learnerId, twinRow, triggerEvent, triggerId
SAÍDA: TwinSnapshotRow | null

1. LER digital_twins WHERE learner_id = ?
2. SE twin.version <= último snapshot.version: RETORNAR null
3. data_hash = SHA256(twin.data)
4. INSERT twin_snapshots (version = twin.version, data_hash, ...)
5. SE COUNT snapshots > 50: DELETE mais antigos (trigger trg_twin_snapshots_rotate)
```

### 13.5 Serialização de embedding

```typescript
export function serializeEmbedding(vector: Float32Array): Buffer {
  if (vector.length !== 384) {
    throw new Error(`Expected 384 dimensions, got ${vector.length}`);
  }
  return Buffer.from(vector.buffer, vector.byteOffset, vector.byteLength);
}

export function deserializeEmbedding(blob: Buffer): Float32Array {
  if (blob.byteLength !== 1536) {
    throw new Error(`Expected 1536 bytes, got ${blob.byteLength}`);
  }
  return new Float32Array(blob.buffer, blob.byteOffset, 384);
}
```

---

## 14. Tabelas de Decisão

### 14.1 Onde persistir relações semânticas?

| Critério | metadata JSON | memory_relations |
|----------|---------------|------------------|
| Query por vizinho | ❌ Lento (full scan) | ✅ Índice |
| Cardinalidade alta | ❌ JSON cresce | ✅ Normalizado |
| Tipagem de aresta | ❌ Fraca | ✅ CHECK enum |
| Migração Fase 1 | ✅ Já existia | N/A |

**Decisão Fase 2:** `memory_relations` para arestas ativas; metadata legado migrado na `0003_backfill_relations.sql`.

### 14.2 topic_id vs knowledge_concepts

| Aspeto | lessons.topic_id | knowledge_concepts |
|--------|------------------|-------------------|
| Granularidade | String por lição | Entidade com metadados |
| Grafo pré-requisitos | ❌ | ✅ via concept_edges |
| Compatibilidade Fase 1 | ✅ Mantido | Aditivo |
| Planner queries | Básico | Avançado (topological sort) |

### 14.3 Event log: memory_events vs analytics_events

| Aspeto | memory_events | analytics_events |
|--------|---------------|------------------|
| Granularidade | Por memória | Por ação de UI/sistema |
| Mutabilidade | Append-only | Append-only (convenção) |
| Replay de estado | ✅ | ❌ |
| Retenção | 90 dias compact | 365 dias |

---

## 15. Invariantes de Persistência

| ID | Invariante | Tabelas | Enforcement |
|----|------------|---------|-------------|
| INV-DB-01 | Máx. 1 sessão active por learner | sessions | UNIQUE partial |
| INV-DB-02 | score ∈ [0,1] | mastery_scores | CHECK |
| INV-DB-03 | importance decresce com decay | memories | Trigger + app |
| INV-DB-04 | twin.version monotónico | digital_twins | Trigger BEFORE UPDATE |
| INV-DB-05 | memory_events append-only | memory_events | Triggers UPDATE/DELETE |
| INV-DB-06 | FK sempre ON | global | PRAGMA |
| INV-DB-07 | UUIDs válidos | todas PKs | App Zod |
| INV-DB-08 | updated_at >= created_at | entidades temporais | Trigger |
| INV-DB-09 | Snapshot só se version subiu | twin_snapshots | App + trigger |
| INV-DB-10 | Sem self-loop em edges | concept_edges, memory_relations | CHECK |
| INV-DB-11 | sequence_num único por learner | memory_events | Transação + índice |
| INV-DB-12 | pin_hash nunca plaintext | learner_auth | App only |

Detalhe de triggers em [03_Constraints.md](./03_Constraints.md).

---

## 16. Critérios de Aceite — AC-M02-01

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M02-01-01 | Diagrama ER inclui 24 entidades com cardinalidades | Review visual Mermaid |
| AC-M02-01-02 | DDL completo executável em SQLite 3.45+ | `sqlite3 < schema.sql` |
| AC-M02-01-03 | 8 tabelas novas documentadas com semântica de colunas | Diff vs Fase 1 |
| AC-M02-01-04 | Ordem de criação respeita todas as FKs | Test migração |
| AC-M02-01-05 | Contratos TS cobrem todas as tabelas Fase 2 | `tsc --noEmit` |
| AC-M02-01-06 | Algoritmo de ciclo em concept_edges implementado | Unit test DFS |
| AC-M02-01-07 | memory_events sequence_num sem duplicados concorrentes | Stress test 100 writers |
| AC-M02-01-08 | twin_snapshots UNIQUE(learner_id, version) | Constraint test |
| AC-M02-01-09 | learner_auth sem coluna de PIN plaintext | Security audit |
| AC-M02-01-10 | Resumo quantitativo alinhado com índices em 02 | Cross-check |

---

## 17. Referências Cruzadas

| Documento | Relação |
|-----------|---------|
| [00_README.md](./00_README.md) | Visão geral do módulo M02 |
| [02_Indexes.md](./02_Indexes.md) | Índices detalhados e EXPLAIN |
| [03_Constraints.md](./03_Constraints.md) | FK, CHECK, 12 triggers |
| [04_Migrations.md](./04_Migrations.md) | Pipeline Drizzle |
| [05_Versioning.md](./05_Versioning.md) | Schema semver |
| [Part 8 — 02_SQLite_Schema.md](../../CogniLearnOS_Part8_Data_Layer/02_SQLite_Schema.md) | Baseline 16 tabelas |
| [M03 Digital Twin](../M03_Digital_Twin/00_README.md) | Serialização `digital_twins.data` |
| [M04 Memory Engine](../M04_Memory_Engine/00_README.md) | Lógica memory_* |
| [M10 Knowledge Packs](../M10_Knowledge_Packs/00_README.md) | Manifest concepts/edges |
| [M13 Seguranca](../M13_Seguranca/01_Encryption.md) | Argon2id em learner_auth |

---

## 18. Apêndice — Queries de Validação Pós-Migration

```sql
-- Contar tabelas user (exclui sqlite_*)
SELECT COUNT(*) FROM sqlite_master
WHERE type = 'table' AND name NOT LIKE 'sqlite_%';
-- Esperado: 24

-- Verificar FK
PRAGMA foreign_key_check;

-- Listar tabelas Fase 2
SELECT name FROM sqlite_master
WHERE type = 'table'
  AND name IN (
    'knowledge_concepts', 'concept_edges', 'memory_relations',
    'memory_events', 'twin_snapshots', 'consolidation_runs',
    'reflection_reports', 'learner_auth'
  );
-- Esperado: 8 rows

-- Verificar settings schema
SELECT value FROM settings WHERE key = 'schema_semver';
```

---

## 19. Apêndice — Mapeamento RF → Tabelas

| RF | Descrição | Tabelas |
|----|-----------|---------|
| RF-001 | Perfil learner | learners, goals, settings |
| RF-002 | Auth local | learner_auth |
| RF-004 | RAG retrieval | chunks, embeddings, knowledge_packs |
| RF-005 | Planeamento adaptativo | concept_edges, mastery_scores, sessions |
| RF-007 | Tracking mastery | mastery_scores, memories |
| RF-008 | Digital Twin | digital_twins, twin_snapshots |
| RF-009 | Analytics | analytics_events, memory_events |
| RF-010 | Knowledge Packs | knowledge_packs, knowledge_concepts |
| RF-012 | Reflection pós-sessão | reflection_reports |
| RF-013 | Consolidação memória | consolidation_runs, memory_relations |

---

## 20. Changelog

| Versão | Data | Alterações |
|--------|------|------------|
| 2.0.0 | 2025-06 | Documento inicial Fase 2 — 24 tabelas |
| 1.0.0 | 2025-05 | Espelho Part 8 (16 tabelas) |
