# 03 — Constraints, Triggers e Invariantes

> **Módulo:** M02_SQLite_Design  
> **Documento:** 03_Constraints  
> **Versão:** 2.0.0  
> **Pré-requisito:** [01_ER_Model_Complete.md](./01_ER_Model_Complete.md)

---

## 1. Objetivo

Especificar todas as **restrições de integridade** do schema SQLite Fase 2:

- Foreign keys (FK) com políticas ON DELETE/UPDATE
- CHECK constraints por tabela
- UNIQUE constraints e índices únicos parciais
- **12 triggers** de integridade e automação
- Invariantes de domínio com enforcement layer
- Contratos TypeScript para validação em runtime
- Algoritmos de verificação pós-violação
- Critérios de aceite AC-M02-03-NN

---

## 2. Contexto Fase 1

### 2.1 Constraints Fase 1

A Fase 1 implementou constraints **declarativas** apenas:

| Tipo | Quantidade | Exemplos |
|------|------------|----------|
| PRIMARY KEY | 16 | Todas as tabelas |
| FOREIGN KEY | 28 | learners cascade |
| CHECK | 22 | status enums, score ranges |
| UNIQUE INDEX | 8 | pack slug, mastery topic |
| TRIGGER | 0 | Não documentados |

### 2.2 Expansão Fase 2

| Adição | Quantidade | Motivação |
|--------|------------|-----------|
| FK novas | 18 | 8 tabelas novas |
| CHECK novos | 14 | Enums Fase 2 |
| UNIQUE novos | 6 | Dedup relations, edges |
| TRIGGER | **12** | Append-only, version, timestamps |

### 2.3 PRAGMA obrigatórios

```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;
```

Configurados em `openDatabase()` — ver [04_Migrations.md](./04_Migrations.md).

---

## 3. Diagrama de Enforcement

```mermaid
flowchart TB
    subgraph Declarative["Constraints Declarativas"]
        PK[PRIMARY KEY]
        FK[FOREIGN KEY]
        CHK[CHECK]
        UNQ[UNIQUE / Partial UNIQUE]
    end

    subgraph Procedural["Triggers Procedurais"]
        T1[Timestamps auto]
        T2[Version monotonic]
        T3[Append-only events]
        T4[Snapshot rotation]
        T5[Auth lockout]
    end

    subgraph Application["Camada App"]
        ZOD[Zod schemas]
        REPO[Repository guards]
        DOM[Domain invariants]
    end

    APP[INSERT/UPDATE/DELETE] --> Declarative
    APP --> Procedural
    APP --> Application

    Declarative -->|violação| ERR[SQLite error]
    Procedural -->|violação| ERR
    Application -->|violação| Result Err
```

---

## 4. Foreign Keys — Catálogo Completo

### 4.1 Matriz FK por tabela

| Tabela | Coluna FK | Referência | ON DELETE | ON UPDATE |
|--------|-----------|------------|-----------|-----------|
| learner_auth | learner_id | learners(id) | CASCADE | NO ACTION |
| digital_twins | learner_id | learners(id) | CASCADE | NO ACTION |
| twin_snapshots | learner_id | learners(id) | CASCADE | NO ACTION |
| goals | learner_id | learners(id) | CASCADE | NO ACTION |
| goals | pack_id | knowledge_packs(id) | SET NULL | NO ACTION |
| knowledge_concepts | pack_id | knowledge_packs(id) | CASCADE | NO ACTION |
| concept_edges | pack_id | knowledge_packs(id) | CASCADE | NO ACTION |
| concept_edges | source_concept_id | knowledge_concepts(id) | CASCADE | NO ACTION |
| concept_edges | target_concept_id | knowledge_concepts(id) | CASCADE | NO ACTION |
| lessons | pack_id | knowledge_packs(id) | CASCADE | NO ACTION |
| exercises | lesson_id | lessons(id) | CASCADE | NO ACTION |
| exercises | pack_id | knowledge_packs(id) | CASCADE | NO ACTION |
| sessions | learner_id | learners(id) | CASCADE | NO ACTION |
| sessions | pack_id | knowledge_packs(id) | RESTRICT | NO ACTION |
| sessions | lesson_id | lessons(id) | RESTRICT | NO ACTION |
| exercise_attempts | session_id | sessions(id) | CASCADE | NO ACTION |
| exercise_attempts | exercise_id | exercises(id) | RESTRICT | NO ACTION |
| exercise_attempts | learner_id | learners(id) | CASCADE | NO ACTION |
| memories | learner_id | learners(id) | CASCADE | NO ACTION |
| memory_relations | learner_id | learners(id) | CASCADE | NO ACTION |
| memory_relations | source_memory_id | memories(id) | CASCADE | NO ACTION |
| memory_relations | target_memory_id | memories(id) | CASCADE | NO ACTION |
| memory_events | learner_id | learners(id) | CASCADE | NO ACTION |
| memory_events | memory_id | memories(id) | SET NULL | NO ACTION |
| mastery_scores | learner_id | learners(id) | CASCADE | NO ACTION |
| mastery_scores | pack_id | knowledge_packs(id) | CASCADE | NO ACTION |
| reviews | learner_id | learners(id) | CASCADE | NO ACTION |
| reviews | pack_id | knowledge_packs(id) | SET NULL | NO ACTION |
| consolidation_runs | learner_id | learners(id) | CASCADE | NO ACTION |
| reflection_reports | learner_id | learners(id) | CASCADE | NO ACTION |
| reflection_reports | session_id | sessions(id) | SET NULL | NO ACTION |
| reflection_reports | pack_id | knowledge_packs(id) | SET NULL | NO ACTION |
| chunks | pack_id | knowledge_packs(id) | CASCADE | NO ACTION |
| embeddings | chunk_id | chunks(id) | CASCADE | NO ACTION |
| embeddings | pack_id | knowledge_packs(id) | CASCADE | NO ACTION |
| analytics_events | learner_id | learners(id) | CASCADE | NO ACTION |
| analytics_events | session_id | sessions(id) | SET NULL | NO ACTION |

**Total: 37 foreign keys.**

### 4.2 Tabela de decisão ON DELETE

| Política | Critério | Tabelas |
|----------|----------|---------|
| CASCADE | Dados do learner ou filho direto sem valor autónomo | memories, sessions, twin_* |
| RESTRICT | Histórico pedagógico não pode perder referência | sessions→lessons |
| SET NULL | Referência opcional, registo sobrevive | goals.pack_id, memory_events.memory_id |

### 4.3 Verificação de integridade

```sql
PRAGMA foreign_key_check;
-- Deve retornar 0 rows

-- Por tabela
PRAGMA foreign_key_check(memories);
```

---

## 5. CHECK Constraints — Por Tabela

### 5.1 Core

| Tabela | Coluna | Constraint |
|--------|--------|------------|
| learners | status | IN ('active', 'archived') |
| settings | category | IN ('general', 'study', 'appearance', 'ai', 'privacy', 'schema') |
| learner_auth | pin_algorithm | IN ('argon2id') |

### 5.2 Learning

| Tabela | Coluna | Constraint |
|--------|--------|------------|
| knowledge_packs | status | IN ('available', 'installing', 'installed', 'failed', 'uninstalled') |
| knowledge_concepts | difficulty | IN ('beginner', 'intermediate', 'advanced') |
| knowledge_concepts | bloom_level | NULL OR IN (remember..create) |
| concept_edges | relation_type | IN ('prerequisite', 'related', 'extends', 'contrasts') |
| concept_edges | weight | > 0 AND <= 1.0 |
| concept_edges | — | source_concept_id != target_concept_id |
| lessons | difficulty | IN ('beginner', 'intermediate', 'advanced') |
| exercises | type | IN ('multiple_choice', 'fill_blank', 'ordering', 'free_text', 'matching') |
| sessions | status | IN ('active', 'paused', 'completed', 'abandoned') |
| goals | type | IN ('daily_minutes', 'weekly_lessons', 'mastery_target', 'streak', 'custom') |
| goals | status | IN ('active', 'completed', 'paused', 'abandoned') |

### 5.3 Memory

| Tabela | Coluna | Constraint |
|--------|--------|------------|
| memories | type | IN ('episodic', 'semantic', 'procedural', 'error') |
| memories | importance | >= 0 AND <= 1 |
| memories | confidence | >= 0 AND <= 1 |
| memories | status | IN ('active', 'archived', 'merged') |
| memory_relations | relation_type | IN (7 valores) |
| memory_relations | strength | >= 0 AND <= 1 |
| memory_relations | — | source != target |
| memory_events | event_type | IN (10 valores) |
| mastery_scores | score | >= 0 AND <= 1 |
| mastery_scores | confidence | >= 0 AND <= 1 |
| reviews | priority | IN ('high', 'medium', 'low') |
| reviews | status | IN ('active', 'suspended', 'completed') |
| consolidation_runs | status | IN ('running', 'completed', 'failed', 'cancelled') |
| consolidation_runs | trigger_source | IN ('scheduled', 'session_end', 'manual', 'low_memory') |
| reflection_reports | status | IN ('draft', 'published', 'superseded') |
| reflection_reports | report_type | IN ('session', 'weekly', 'diagnostic', 'milestone') |
| reflection_reports | sentiment_score | NULL OR [-1, 1] |

### 5.4 Analytics

| Tabela | Coluna | Constraint |
|--------|--------|------------|
| analytics_events | event_category | IN ('learning', 'engagement', 'system', 'ai', 'content') |

### 5.5 Twin

| Tabela | Coluna | Constraint |
|--------|--------|------------|
| twin_snapshots | trigger_event | IN (6 valores) |

---

## 6. UNIQUE Constraints

### 6.1 UNIQUE explícitos e índices únicos

| Tabela | Colunas | Tipo | Invariante |
|--------|---------|------|------------|
| knowledge_packs | slug | UNIQUE INDEX | Slug global único |
| lessons | pack_id, slug | UNIQUE INDEX | Slug único por pack |
| mastery_scores | learner_id, pack_id, topic_id | UNIQUE INDEX | Um score por tópico |
| reviews | learner_id, topic_id WHERE active | PARTIAL UNIQUE | Uma review ativa/tópico |
| sessions | learner_id WHERE active | PARTIAL UNIQUE | INV-DB-01 |
| knowledge_concepts | pack_id, slug | UNIQUE INDEX | Conceito único por pack |
| concept_edges | pack, source, target, type | UNIQUE INDEX | Sem arestas duplicadas |
| memory_relations | learner, source, target, type | UNIQUE INDEX | Sem relações duplicadas |
| twin_snapshots | learner_id, version | UNIQUE | Versão única por snapshot |

---

## 7. Triggers — 12 Triggers de Integridade

### 7.1 Visão geral

| # | Nome | Tabela | Timing | Propósito |
|---|------|--------|--------|-----------|
| T-01 | trg_learners_updated_at | learners | BEFORE UPDATE | Auto updated_at |
| T-02 | trg_memories_updated_at | memories | BEFORE UPDATE | Auto updated_at |
| T-03 | trg_digital_twins_version | digital_twins | BEFORE UPDATE | INV-DB-04 version++ |
| T-04 | trg_timestamps_order | *várias* | BEFORE INSERT/UPDATE | INV-DB-08 |
| T-05 | trg_memory_events_no_update | memory_events | BEFORE UPDATE | INV-DB-05 |
| T-06 | trg_memory_events_no_delete | memory_events | BEFORE DELETE | INV-DB-05 |
| T-07 | trg_twin_snapshots_rotate | twin_snapshots | AFTER INSERT | Max 50 snapshots |
| T-08 | trg_goals_current_bounds | goals | BEFORE INSERT/UPDATE | current <= target*1.5 |
| T-09 | trg_memories_importance_floor | memories | BEFORE UPDATE | importance >= 0.01 |
| T-10 | trg_learner_auth_lockout | learner_auth | BEFORE UPDATE | Auto lock após 5 fails |
| T-11 | trg_reflection_immutable | reflection_reports | BEFORE UPDATE | Draft→published only |
| T-12 | trg_consolidation_single_run | consolidation_runs | BEFORE INSERT | Max 1 running/learner |

### 7.2 T-01 — learners updated_at

```sql
CREATE TRIGGER IF NOT EXISTS trg_learners_updated_at
BEFORE UPDATE ON learners
FOR EACH ROW
WHEN NEW.updated_at <= OLD.updated_at
BEGIN
  SELECT RAISE(ABORT, 'updated_at must increase');
  -- Alternativa permissiva: SET NEW.updated_at = unixepoch() * 1000;
END;
```

**Variante permissiva (produção):**

```sql
CREATE TRIGGER IF NOT EXISTS trg_learners_updated_at
BEFORE UPDATE ON learners
FOR EACH ROW
BEGIN
  SELECT CASE
    WHEN NEW.updated_at <= OLD.updated_at
    THEN RAISE(ABORT, 'INV-DB-08: updated_at must be >= created_at and monotonic')
  END;
END;
```

### 7.3 T-02 — memories updated_at

```sql
CREATE TRIGGER IF NOT EXISTS trg_memories_updated_at
BEFORE UPDATE ON memories
FOR EACH ROW
BEGIN
  SELECT CASE
    WHEN NEW.updated_at < OLD.updated_at
    THEN RAISE(ABORT, 'memories.updated_at cannot decrease')
  END;
END;
```

### 7.4 T-03 — digital_twins version monotonic (INV-DB-04)

```sql
CREATE TRIGGER IF NOT EXISTS trg_digital_twins_version
BEFORE UPDATE ON digital_twins
FOR EACH ROW
WHEN NEW.data != OLD.data OR NEW.summary != OLD.summary
BEGIN
  SELECT CASE
    WHEN NEW.version <= OLD.version
    THEN RAISE(ABORT, 'INV-DB-04: version must increment on data change')
  END;
END;
```

**Nota:** App deve incrementar `version` explicitamente; trigger valida.

### 7.5 T-04 — timestamps order (INV-DB-08) — template multi-tabela

Aplicar padrão a: `goals`, `sessions`, `mastery_scores`, `reviews`, `knowledge_concepts`:

```sql
CREATE TRIGGER IF NOT EXISTS trg_goals_timestamps
BEFORE INSERT ON goals
FOR EACH ROW
BEGIN
  SELECT CASE
    WHEN NEW.updated_at < NEW.created_at
    THEN RAISE(ABORT, 'INV-DB-08: updated_at >= created_at')
  END;
END;

CREATE TRIGGER IF NOT EXISTS trg_goals_timestamps_update
BEFORE UPDATE ON goals
FOR EACH ROW
BEGIN
  SELECT CASE
    WHEN NEW.updated_at < NEW.created_at
    THEN RAISE(ABORT, 'INV-DB-08: updated_at >= created_at')
  END;
END;
```

T-04 conta como **1 trigger lógico** com instâncias por tabela (documentado como grupo).

### 7.6 T-05 — memory_events append-only UPDATE block (INV-DB-05)

```sql
CREATE TRIGGER IF NOT EXISTS trg_memory_events_no_update
BEFORE UPDATE ON memory_events
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'INV-DB-05: memory_events is append-only');
END;
```

### 7.7 T-06 — memory_events append-only DELETE block

```sql
CREATE TRIGGER IF NOT EXISTS trg_memory_events_no_delete
BEFORE DELETE ON memory_events
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'INV-DB-05: memory_events cannot be deleted');
END;
```

**Excepção:** Migration administrativa `0005_compact_events.sql` desactiva triggers temporariamente — ver [04_Migrations.md](./04_Migrations.md).

### 7.8 T-07 — twin_snapshots rotation (max 50)

```sql
CREATE TRIGGER IF NOT EXISTS trg_twin_snapshots_rotate
AFTER INSERT ON twin_snapshots
FOR EACH ROW
BEGIN
  DELETE FROM twin_snapshots
  WHERE learner_id = NEW.learner_id
    AND id NOT IN (
      SELECT id FROM twin_snapshots
      WHERE learner_id = NEW.learner_id
      ORDER BY version DESC
      LIMIT 50
    );
END;
```

### 7.9 T-08 — goals current_value bounds

```sql
CREATE TRIGGER IF NOT EXISTS trg_goals_current_bounds
BEFORE INSERT ON goals
FOR EACH ROW
BEGIN
  SELECT CASE
    WHEN NEW.current_value < 0
    THEN RAISE(ABORT, 'goals.current_value cannot be negative')
    WHEN NEW.current_value > NEW.target_value * 1.5
    THEN RAISE(ABORT, 'goals.current_value exceeds 150% of target')
  END;
END;
```

### 7.10 T-09 — memories importance floor (decay guard INV-DB-03)

```sql
CREATE TRIGGER IF NOT EXISTS trg_memories_importance_floor
BEFORE UPDATE OF importance ON memories
FOR EACH ROW
WHEN NEW.importance < OLD.importance
BEGIN
  SELECT CASE
    WHEN NEW.importance < 0.01
    THEN RAISE(ABORT, 'INV-DB-03: importance floor is 0.01')
  END;
END;
```

Arquivamento automático quando importance < 0.05 é responsabilidade do Memory Engine (app).

### 7.11 T-10 — learner_auth lockout

```sql
CREATE TRIGGER IF NOT EXISTS trg_learner_auth_lockout
BEFORE UPDATE OF failed_attempts ON learner_auth
FOR EACH ROW
WHEN NEW.failed_attempts >= 5 AND OLD.failed_attempts < 5
BEGIN
  UPDATE learner_auth SET
    locked_until = (unixepoch() + 300) * 1000  -- 5 min lockout
  WHERE learner_id = NEW.learner_id;
END;
```

**Nota:** Implementação alternativa em app se trigger aninhado causar problemas — validar em dispositivo.

### 7.12 T-11 — reflection_reports immutability after publish

```sql
CREATE TRIGGER IF NOT EXISTS trg_reflection_immutable
BEFORE UPDATE ON reflection_reports
FOR EACH ROW
WHEN OLD.status = 'published' AND NEW.status = 'published'
BEGIN
  SELECT CASE
    WHEN NEW.content != OLD.content
      OR NEW.insights != OLD.insights
      OR NEW.action_items != OLD.action_items
    THEN RAISE(ABORT, 'Published reflection reports are immutable')
  END;
END;
```

Transição `draft → published` permitida; `published → superseded` permitida (apenas status).

### 7.13 T-12 — consolidation single running run

```sql
CREATE TRIGGER IF NOT EXISTS trg_consolidation_single_run
BEFORE INSERT ON consolidation_runs
FOR EACH ROW
WHEN NEW.status = 'running'
BEGIN
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM consolidation_runs
      WHERE learner_id = NEW.learner_id AND status = 'running'
    )
    THEN RAISE(ABORT, 'Only one consolidation run allowed per learner')
  END;
END;
```

---

## 8. Invariantes Completos

| ID | Invariante | Layer | Enforcement |
|----|------------|-------|-------------|
| INV-DB-01 | 1 sessão active/learner | DB | UNIQUE partial idx_sessions_learner_active |
| INV-DB-02 | mastery score ∈ [0,1] | DB | CHECK |
| INV-DB-03 | importance decay com floor 0.01 | DB+App | T-09 + consolidation |
| INV-DB-04 | twin.version monotónico | DB+App | T-03 |
| INV-DB-05 | memory_events append-only | DB | T-05, T-06 |
| INV-DB-06 | FK enabled | Connection | PRAGMA |
| INV-DB-07 | UUIDs válidos | App | Zod uuid() |
| INV-DB-08 | updated_at >= created_at | DB | T-04 group |
| INV-DB-09 | snapshot só se version subiu | App | TwinService |
| INV-DB-10 | sem self-loop em edges | DB | CHECK |
| INV-DB-11 | sequence_num único/learner | App | Transaction |
| INV-DB-12 | pin nunca plaintext | App | LearnerAuthService |
| INV-DB-13 | max 50 twin_snapshots | DB | T-07 |
| INV-DB-14 | max 1 consolidation running | DB | T-12 |
| INV-DB-15 | published reflection immutable | DB | T-11 |

---

## 9. Contratos TypeScript

### 9.1 Validação Zod — memory insert

```typescript
import { z } from 'zod';

const uuidSchema = z.string().uuid();

export const memoryInsertSchema = z.object({
  id: uuidSchema,
  learnerId: uuidSchema,
  type: z.enum(['episodic', 'semantic', 'procedural', 'error']),
  content: z.string().min(1).max(16_384),
  topicIds: z.string().refine(s => { try { JSON.parse(s); return true; } catch { return false; } }),
  importance: z.number().min(0).max(1),
  confidence: z.number().min(0).max(1),
  source: z.string().min(1),
  decayRate: z.number().min(0).max(1),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
  lastAccessedAt: z.number().int().positive(),
}).refine(d => d.updatedAt >= d.createdAt, { message: 'INV-DB-08' });
```

### 9.2 Constraint violation mapping

```typescript
export type ConstraintViolationCode =
  | 'FK_VIOLATION'
  | 'CHECK_VIOLATION'
  | 'UNIQUE_VIOLATION'
  | 'TRIGGER_ABORT'
  | 'NOT_NULL_VIOLATION';

export interface ConstraintViolation {
  code: ConstraintViolationCode;
  table: string;
  constraint?: string;
  message: string;
  invariantId?: string;
  recoverable: boolean;
}

export function mapSqliteError(error: Error): ConstraintViolation {
  const msg = error.message;

  if (msg.includes('FOREIGN KEY constraint failed')) {
    return { code: 'FK_VIOLATION', table: 'unknown', message: msg, recoverable: false };
  }
  if (msg.includes('UNIQUE constraint failed')) {
    return { code: 'UNIQUE_VIOLATION', table: 'unknown', message: msg, recoverable: true };
  }
  if (msg.includes('INV-DB-')) {
    const invariantId = msg.match(/INV-DB-\d+/)?.[0];
    return { code: 'TRIGGER_ABORT', table: 'unknown', message: msg, invariantId, recoverable: true };
  }
  if (msg.includes('CHECK constraint failed')) {
    return { code: 'CHECK_VIOLATION', table: 'unknown', message: msg, recoverable: false };
  }

  return { code: 'TRIGGER_ABORT', table: 'unknown', message: msg, recoverable: false };
}
```

### 9.3 Trigger registry

```typescript
export const TRIGGER_REGISTRY = [
  { id: 'T-01', name: 'trg_learners_updated_at', table: 'learners', invariant: 'INV-DB-08' },
  { id: 'T-02', name: 'trg_memories_updated_at', table: 'memories', invariant: 'INV-DB-08' },
  { id: 'T-03', name: 'trg_digital_twins_version', table: 'digital_twins', invariant: 'INV-DB-04' },
  { id: 'T-04', name: 'trg_*_timestamps', table: 'multiple', invariant: 'INV-DB-08' },
  { id: 'T-05', name: 'trg_memory_events_no_update', table: 'memory_events', invariant: 'INV-DB-05' },
  { id: 'T-06', name: 'trg_memory_events_no_delete', table: 'memory_events', invariant: 'INV-DB-05' },
  { id: 'T-07', name: 'trg_twin_snapshots_rotate', table: 'twin_snapshots', invariant: 'INV-DB-13' },
  { id: 'T-08', name: 'trg_goals_current_bounds', table: 'goals', invariant: null },
  { id: 'T-09', name: 'trg_memories_importance_floor', table: 'memories', invariant: 'INV-DB-03' },
  { id: 'T-10', name: 'trg_learner_auth_lockout', table: 'learner_auth', invariant: null },
  { id: 'T-11', name: 'trg_reflection_immutable', table: 'reflection_reports', invariant: 'INV-DB-15' },
  { id: 'T-12', name: 'trg_consolidation_single_run', table: 'consolidation_runs', invariant: 'INV-DB-14' },
] as const;
```

---

## 10. Algoritmos

### 10.1 Verificação pós-migration de triggers

```typescript
export async function verifyTriggers(db: Database): Promise<string[]> {
  const expected = TRIGGER_REGISTRY.map(t => t.name).filter(n => !n.includes('*'));
  const rows = await db.all<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'trigger'`
  );
  const existing = new Set(rows.map(r => r.name));
  return expected.filter(name => !existing.has(name));
}
```

### 10.2 Teste de invariante INV-DB-01

```typescript
export async function testSingleActiveSession(db: Database, learnerId: string): Promise<boolean> {
  try {
    await db.run(`INSERT INTO sessions (...) VALUES (...)`); // session 1 active
    await db.run(`INSERT INTO sessions (...) VALUES (...)`); // session 2 active
    return false; // should have thrown
  } catch (e) {
    return mapSqliteError(e as Error).code === 'UNIQUE_VIOLATION';
  }
}
```

### 10.3 Cascade delete verification

```
ENTRADA: learnerId
SAÍDA: boolean

1. COUNT rows em todas tabelas learner-scoped ANTES
2. DELETE FROM learners WHERE id = learnerId
3. COUNT rows DEPOIS — todas devem ser 0
4. PRAGMA foreign_key_check — 0 violations
```

### 10.4 Compactação memory_events (excepção INV-DB-05)

```
1. BEGIN IMMEDIATE
2. DROP TRIGGER trg_memory_events_no_delete
3. DELETE FROM memory_events WHERE created_at < cutoff
4. CREATE TRIGGER trg_memory_events_no_delete ...
5. INSERT INTO memory_events (event_type='compacted', ...) — audit
6. COMMIT
```

Apenas em migration administrativa assinada.

---

## 11. Tabelas de Decisão

### 11.1 Constraint DB vs validação App

| Critério | DB constraint | App validation |
|----------|---------------|----------------|
| Integridade referencial | ✅ FK | Redundante |
| Enum fechado < 10 valores | ✅ CHECK | Zod mirror |
| Regra cross-row | ✅ Trigger | Se performance OK |
| Lógica complexa (DFS ciclo) | ❌ | App only |
| Mensagem UX amigável | ❌ | App first, DB backup |
| JSON structure | ❌ | Zod |

### 11.2 Quando usar trigger vs application

| Situação | Trigger | App |
|----------|---------|-----|
| Append-only log | ✅ T-05/06 | — |
| Auto timestamp | ✅ T-01/02 | Alternativa |
| Rotação de rows | ✅ T-07 | — |
| Business workflow | ❌ | ✅ |
| Lockout UX | Híbrido T-10 | ✅ reset UI |

### 11.3 ON DELETE policy selection

```mermaid
flowchart TD
    A[Delete parent?] --> B{Filho tem valor histórico?}
    B -->|Não| C[CASCADE]
    B -->|Sim, obrigatório| D[RESTRICT]
    B -->|Sim, opcional| E[SET NULL]
```

---

## 12. Ordem de Criação de Triggers

```
Após todas as tabelas e índices:
1. T-04 group (timestamps) — goals, sessions, mastery_scores, reviews
2. T-01, T-02 (updated_at)
3. T-03 (twin version)
4. T-05, T-06 (memory_events)
5. T-07 (snapshot rotation)
6. T-08 (goals bounds)
7. T-09 (importance floor)
8. T-10 (auth lockout)
9. T-11 (reflection immutable)
10. T-12 (consolidation single)
```

Ficheiro: `migrations/0002_phase2_extensions.sql` secção `-- TRIGGERS`.

---

## 13. Testes de Constraints

### 13.1 Matriz de testes

| Teste | Invariante | Input inválido | Erro esperado |
|-------|------------|----------------|---------------|
| test_fk_memory_orphan | FK | learner_id inexistente | FK_VIOLATION |
| test_check_score_range | INV-DB-02 | score = 1.5 | CHECK_VIOLATION |
| test_unique_active_session | INV-DB-01 | 2 sessions active | UNIQUE_VIOLATION |
| test_events_no_delete | INV-DB-05 | DELETE event | TRIGGER_ABORT |
| test_twin_version | INV-DB-04 | version same on data change | TRIGGER_ABORT |
| test_self_loop_edge | INV-DB-10 | source = target | CHECK_VIOLATION |
| test_snapshot_rotation | INV-DB-13 | insert 51st | count = 50 |
| test_consolidation_dup | INV-DB-14 | 2nd running | TRIGGER_ABORT |

### 13.2 Comando CI

```bash
pnpm test:integration -- --grep "constraints"
```

---

## 14. Critérios de Aceite — AC-M02-03

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M02-03-01 | 37 FKs documentadas com ON DELETE | Matriz §4.1 |
| AC-M02-03-02 | 12 triggers implementados em migration | verifyTriggers() |
| AC-M02-03-03 | INV-DB-01 a INV-DB-15 mapeados | Tabela §8 |
| AC-M02-03-04 | memory_events append-only testado | test_events_no_delete |
| AC-M02-03-05 | twin version trigger testado | test_twin_version |
| AC-M02-03-06 | Zod schemas para inserts críticos | Unit tests |
| AC-M02-03-07 | mapSqliteError cobre todos os códigos | Unit test |
| AC-M02-03-08 | PRAGMA foreign_keys=ON no bootstrap | Integration |
| AC-M02-03-09 | Cascade delete learner limpa 20+ tabelas | test_cascade |
| AC-M02-03-10 | Excepção compactação documentada | §10.4 |

---

## 15. Referências Cruzadas

| Documento | Relação |
|-----------|---------|
| [01_ER_Model_Complete.md](./01_ER_Model_Complete.md) | DDL base |
| [02_Indexes.md](./02_Indexes.md) | UNIQUE indexes |
| [04_Migrations.md](./04_Migrations.md) | Ordem triggers |
| [05_Versioning.md](./05_Versioning.md) | Breaking constraint changes |
| [M13 Seguranca](../M13_Seguranca/01_Encryption.md) | learner_auth |
| [M04 Memory Engine](../M04_Memory_Engine/00_README.md) | INV-DB-03, INV-DB-05 |

---

## 16. Apêndice — SQL completo de triggers (migration bundle)

```sql
-- ═══════════════════════════════════════════
-- TRIGGERS — Fase 2 (colar em 0002_phase2_extensions.sql)
-- ═══════════════════════════════════════════

-- T-01 through T-12 definitions as documented in §7
-- Total: 12 logical triggers (+ T-04 instances per table)

-- Verification query
SELECT name, tbl_name FROM sqlite_master WHERE type = 'trigger' ORDER BY name;
-- Expected: >= 12 trigger names
```

---

## 17. Apêndice — Erros SQLite comuns

| Mensagem SQLite | Causa | Ação |
|-----------------|-------|------|
| FOREIGN KEY constraint failed | FK pai inexistente | Verificar ordem insert |
| UNIQUE constraint failed | Duplicado índice único | Upsert ou skip |
| CHECK constraint failed | Enum/range inválido | Validar Zod antes |
| abort at INV-DB-* | Trigger invariante | Corrigir lógica app |
| database is locked | Concorrência WAL | Retry com busy_timeout |

---

## 18. Changelog

| Versão | Data | Alterações |
|--------|------|------------|
| 2.0.0 | 2025-06 | 12 triggers, 15 invariantes |
| 1.0.0 | 2025-05 | CHECK/FK Fase 1 apenas |
