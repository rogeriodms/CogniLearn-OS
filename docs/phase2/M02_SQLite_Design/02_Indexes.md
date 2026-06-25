# 02 — Estratégia de Índices e Performance

> **Módulo:** M02_SQLite_Design  
> **Documento:** 02_Indexes  
> **Versão:** 2.0.0  
> **Pré-requisito:** [01_ER_Model_Complete.md](./01_ER_Model_Complete.md)

---

## 1. Objetivo

Definir a **estratégia completa de índices** para o schema SQLite de 24 tabelas do CogniLearn OS Fase 2:

- Catálogo de ~72 índices com justificação por workload
- Exemplos `EXPLAIN QUERY PLAN` com interpretação
- Mapeamento query → índice → módulo consumidor
- Contratos TypeScript para benchmark harness
- Algoritmos de manutenção e análise
- Tabelas de decisão (quando criar índice parcial vs composto)
- Invariantes de performance
- Critérios de aceite AC-M02-02-NN

---

## 2. Contexto Fase 1

### 2.1 Baseline de índices Fase 1

A Fase 1 (`Part8/02_SQLite_Schema.md`) documentou aproximadamente **35 índices** distribuídos assim:

| Domínio | Índices Fase 1 | Padrão predominante |
|---------|----------------|---------------------|
| Core | 4 | status, category |
| Learning | 11 | compostos (pack_id, order) |
| Memory | 11 | partial (WHERE status = 'active') |
| RAG | 3 | pack_id, document_id |
| Analytics | 3 | learner_id + occurred_at DESC |
| Meta | 0 | — |

### 2.2 Expansão Fase 2 (+37 índices)

As 8 novas tabelas introduzem **37 índices adicionais**, elevando o total para **~72**. Os novos workloads críticos são:

| Workload novo | Tabela(s) | Query ID |
|---------------|-----------|----------|
| Grafo de conceitos | concept_edges, knowledge_concepts | Q-11, Q-12 |
| Relações entre memórias | memory_relations | Q-09 |
| Event sourcing replay | memory_events | Q-08 |
| Histórico twin | twin_snapshots | Q-13 |
| Auditoria consolidação | consolidation_runs | Q-14 |
| Relatórios reflection | reflection_reports | Q-15 |
| Auth lockout | learner_auth | Q-16 |

### 2.3 Ambiente de execução

| Parâmetro | Valor MVP | Notas |
|-----------|-----------|-------|
| SQLite | 3.45+ (Expo SDK 52) | WAL mode |
| PRAGMA cache_size | -8192 (8 MB) | Configurável |
| PRAGMA mmap_size | 64 MB | Android/iOS |
| Dispositivo alvo | Mid-range 2023+ | 4 GB RAM |
| Tamanho DB típico | 50–200 MB | 1 learner, 3 packs |

---

## 3. Princípios de Indexação

### 3.1 Hierarquia de decisão

```mermaid
flowchart TD
    Q[Query frequente?] -->|Não| SKIP[Sem índice]
    Q -->|Sim| W[WHERE usa coluna?]
    W -->|Sim| P[Predicado estável?]
    P -->|Sim| PART[Considerar partial index]
    P -->|Não| COMP[Índice composto]
    W -->|Não| COV[Covering index?]
    COV -->|Benefício > custo write| CREATE[Criar índice]
    COV -->|Não| COMP
    PART --> CREATE
    COMP --> CREATE
```

### 3.2 Regras obrigatórias

| Regra | Descrição |
|-------|-----------|
| R-IDX-01 | Toda FK usada em JOIN frequente tem índice na coluna referenciada ou composto |
| R-IDX-02 | Colunas em ORDER BY após WHERE igualdade entram no índice composto |
| R-IDX-03 | Partial index quando > 70% das rows são filtradas pelo WHERE |
| R-IDX-04 | Máximo 8 índices por tabela (exceto memories — justificado) |
| R-IDX-05 | Evitar índice em colunas JSON exceto json_extract documentado |
| R-IDX-06 | DESC em índice só quando ORDER BY DESC é hot path |

### 3.3 Custo de escrita

Cada índice adicional aumenta o custo de INSERT/UPDATE. Estimativa para MVP:

| Tabela | Writes/min (peak) | Índices | Overhead estimado |
|--------|-------------------|---------|-------------------|
| exercise_attempts | 30 | 3 | +15% latência insert |
| memory_events | 20 | 4 | +20% |
| analytics_events | 10 | 3 | +10% |
| memories | 5 | 7 | +25% (aceitável — read-heavy) |

---

## 4. Catálogo Completo de Índices

### 4.1 Domínio Core

#### learners

| Índice | Colunas | Tipo | Workload |
|--------|---------|------|----------|
| PK | id | PRIMARY | Lookup por ID |
| idx_learners_status | status | B-tree | Listar active/archived |

```sql
CREATE INDEX IF NOT EXISTS idx_learners_status ON learners (status);
```

**EXPLAIN — listar learners ativos:**

```sql
EXPLAIN QUERY PLAN
SELECT id, display_name FROM learners WHERE status = 'active';

-- Resultado esperado:
-- SEARCH learners USING INDEX idx_learners_status (status=?)
```

#### settings

| Índice | Colunas | Workload |
|--------|---------|----------|
| PK | key | Lookup KV |
| idx_settings_category | category | UI settings por secção |

#### learner_auth (Fase 2)

| Índice | Colunas | Tipo | Workload |
|--------|---------|------|----------|
| PK | learner_id | PRIMARY | Auth lookup |
| idx_learner_auth_locked | locked_until | Partial | Cleanup lockouts expirados |

```sql
CREATE INDEX IF NOT EXISTS idx_learner_auth_locked
  ON learner_auth (locked_until)
  WHERE locked_until IS NOT NULL;
```

**Query Q-16 — verificar lockout:**

```sql
EXPLAIN QUERY PLAN
SELECT failed_attempts, locked_until
FROM learner_auth
WHERE learner_id = ?;

-- SEARCH learner_auth USING PRIMARY KEY (learner_id=?)
-- Target P95: < 2 ms
```

#### digital_twins

| Índice | Colunas | Workload |
|--------|---------|----------|
| PK | learner_id | Q-01 Twin lookup |
| idx_digital_twins_updated | updated_at DESC | Stale twin detection |

**EXPLAIN Q-01:**

```sql
EXPLAIN QUERY PLAN
SELECT version, data, summary FROM digital_twins WHERE learner_id = ?;

-- SEARCH digital_twins USING PRIMARY KEY (learner_id=?)
-- Target P95: < 5 ms (inclui parse JSON em app)
```

#### twin_snapshots (Fase 2)

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_twin_snapshots_learner_version | learner_id, version DESC | Q-13 histórico |
| idx_twin_snapshots_learner_created | learner_id, created_at DESC | Timeline UI |
| UNIQUE | learner_id, version | Integridade |

**EXPLAIN Q-13 — últimos 10 snapshots:**

```sql
EXPLAIN QUERY PLAN
SELECT version, trigger_event, created_at
FROM twin_snapshots
WHERE learner_id = ?
ORDER BY version DESC
LIMIT 10;

-- SEARCH twin_snapshots USING INDEX idx_twin_snapshots_learner_version
--   (learner_id=?)
-- Target P95: < 10 ms
```

#### goals

| Índice | Colunas | Tipo | Workload |
|--------|---------|------|----------|
| idx_goals_learner_status | learner_id, status | Composto | Dashboard metas |
| idx_goals_due | learner_id, due_at ASC | Partial | Metas com prazo |

```sql
CREATE INDEX IF NOT EXISTS idx_goals_due
  ON goals (learner_id, due_at ASC)
  WHERE status = 'active';
```

---

### 4.2 Domínio Learning

#### knowledge_packs

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_packs_status | status | Pack manager UI |
| idx_packs_slug | slug UNIQUE | Install by slug |

#### knowledge_concepts (Fase 2)

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_concepts_pack_slug | pack_id, slug UNIQUE | Q-11 lookup conceito |
| idx_concepts_pack_domain | pack_id, domain | Filtro por domínio |
| idx_concepts_difficulty | pack_id, difficulty | Planner por nível |

**EXPLAIN Q-11:**

```sql
EXPLAIN QUERY PLAN
SELECT id, label, difficulty
FROM knowledge_concepts
WHERE pack_id = ? AND slug = ?;

-- SEARCH knowledge_concepts USING INDEX idx_concepts_pack_slug
--   (pack_id=? AND slug=?)
-- Target P95: < 5 ms
```

#### concept_edges (Fase 2)

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_concept_edges_unique | pack_id, source, target, type UNIQUE | Dedup |
| idx_concept_edges_source | pack_id, source_concept_id | Q-12 pré-requisitos outgoing |
| idx_concept_edges_target | pack_id, target_concept_id | Q-12 incoming |

**EXPLAIN Q-12 — pré-requisitos de um conceito:**

```sql
EXPLAIN QUERY PLAN
SELECT ce.target_concept_id, ce.weight, kc.label
FROM concept_edges ce
JOIN knowledge_concepts kc ON kc.id = ce.target_concept_id
WHERE ce.pack_id = ?
  AND ce.source_concept_id = ?
  AND ce.relation_type = 'prerequisite';

-- SEARCH concept_edges USING INDEX idx_concept_edges_source
--   (pack_id=? AND source_concept_id=?)
-- SEARCH knowledge_concepts USING PRIMARY KEY (id=?)
-- Target P95: < 15 ms (até 20 edges típico)
```

#### lessons / exercises / sessions / exercise_attempts

Índices herdados Fase 1 — sem alteração de definição:

| Tabela | Índices | Query crítica |
|--------|---------|---------------|
| lessons | pack_order, pack_slug | Curriculum list |
| exercises | lesson_order, topic | Exercise loader |
| sessions | learner_status, learner_started, learner_active UNIQUE | Q-05 |
| exercise_attempts | session, learner_exercise, learner_created | Q-17 histórico |

**EXPLAIN Q-05 — sessão ativa:**

```sql
EXPLAIN QUERY PLAN
SELECT * FROM sessions
WHERE learner_id = ? AND status = 'active';

-- SEARCH sessions USING INDEX idx_sessions_learner_active (learner_id=?)
-- Target P95: < 5 ms
```

---

### 4.3 Domínio Memory

#### memories (7 índices — tabela mais indexada)

| Índice | Colunas | Tipo | Workload |
|--------|---------|------|----------|
| idx_memories_learner | learner_id, status | Composto | Q-03 filtro status |
| idx_memories_learner_type | learner_id, type, status | Composto | Q-03 por tipo |
| idx_memories_importance | learner_id, importance DESC | Partial active | Q-04 top-K |
| idx_memories_accessed | learner_id, last_accessed_at DESC | Partial active | LRU eviction |
| idx_memories_source | learner_id, source, source_id | Composto | Lookup por origem |
| idx_memories_episodic_session | learner_id, source_id | Partial episodic | Sessão → memórias |
| idx_memories_error_unresolved | learner_id, json_extract(...) | Partial error | Erros ativos |

```sql
CREATE INDEX IF NOT EXISTS idx_memories_importance
  ON memories (learner_id, importance DESC)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_memories_error_unresolved
  ON memories (learner_id, json_extract(metadata, '$.error.topicId'))
  WHERE type = 'error' AND status = 'active'
    AND json_extract(metadata, '$.error.resolved') = 0;
```

**EXPLAIN Q-03 — memórias ativas por tipo:**

```sql
EXPLAIN QUERY PLAN
SELECT id, content, importance
FROM memories
WHERE learner_id = ?
  AND type = 'semantic'
  AND status = 'active'
ORDER BY importance DESC
LIMIT 50;

-- SEARCH memories USING INDEX idx_memories_learner_type
--   (learner_id=? AND type=? AND status=?)
-- Target P95: < 25 ms (10k rows learner)
```

**EXPLAIN Q-04 — top 20 por importance:**

```sql
EXPLAIN QUERY PLAN
SELECT id, content, importance
FROM memories
WHERE learner_id = ? AND status = 'active'
ORDER BY importance DESC
LIMIT 20;

-- SEARCH memories USING INDEX idx_memories_importance
--   (learner_id=?)
-- Target P95: < 30 ms
```

#### memory_relations (Fase 2)

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_memory_relations_unique | learner, source, target, type UNIQUE | Dedup |
| idx_memory_relations_source | learner_id, source_memory_id | Q-09 outgoing |
| idx_memory_relations_target | learner_id, target_memory_id | Q-09 incoming |
| idx_memory_relations_type | learner_id, relation_type | Filtro por tipo |

**EXPLAIN Q-09 — relações de uma memória:**

```sql
EXPLAIN QUERY PLAN
SELECT mr.relation_type, mr.strength, m.content
FROM memory_relations mr
JOIN memories m ON m.id = mr.target_memory_id
WHERE mr.learner_id = ?
  AND mr.source_memory_id = ?;

-- SEARCH memory_relations USING INDEX idx_memory_relations_source
--   (learner_id=? AND source_memory_id=?)
-- Target P95: < 15 ms
```

#### memory_events (Fase 2)

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_memory_events_learner_seq | learner_id, sequence_num ASC | Q-08 replay |
| idx_memory_events_memory | memory_id, created_at DESC | Partial | Audit por memória |
| idx_memory_events_correlation | correlation_id | Partial | Trace distribuído |
| idx_memory_events_type_created | learner_id, event_type, created_at DESC | Filtro por tipo |

**EXPLAIN Q-08 — eventos desde cursor:**

```sql
EXPLAIN QUERY PLAN
SELECT id, event_type, payload, sequence_num
FROM memory_events
WHERE learner_id = ?
  AND sequence_num > ?
ORDER BY sequence_num ASC
LIMIT 100;

-- SEARCH memory_events USING INDEX idx_memory_events_learner_seq
--   (learner_id=? AND sequence_num>?)
-- Target P95: < 40 ms (100k events total)
```

#### mastery_scores

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_mastery_learner_topic | learner_id, pack_id, topic_id UNIQUE | Upsert |
| idx_mastery_learner_score | learner_id, score ASC | Q-06 weakest topics |

**EXPLAIN Q-06:**

```sql
EXPLAIN QUERY PLAN
SELECT topic_id, topic_name, score, confidence
FROM mastery_scores
WHERE learner_id = ? AND pack_id = ?
ORDER BY score ASC;

-- SEARCH mastery_scores USING INDEX idx_mastery_learner_score
--   (learner_id=?)
-- FILTER adicional pack_id em app ou índice composto futuro
-- Target P95: < 20 ms
```

#### reviews

| Índice | Colunas | Tipo | Workload |
|--------|---------|------|----------|
| idx_reviews_due | learner_id, due_at ASC | Partial active | Q-02 |
| idx_reviews_learner_topic_active | learner_id, topic_id | Partial UNIQUE | Upsert SM-2 |

**EXPLAIN Q-02:**

```sql
EXPLAIN QUERY PLAN
SELECT topic_id, topic_name, due_at, priority
FROM reviews
WHERE learner_id = ?
  AND status = 'active'
  AND due_at <= ?
ORDER BY due_at ASC;

-- SEARCH reviews USING INDEX idx_reviews_due (learner_id=? AND due_at<?)
-- Target P95: < 15 ms
```

#### consolidation_runs (Fase 2)

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_consolidation_runs_learner_started | learner_id, started_at DESC | Histórico |
| idx_consolidation_runs_status | learner_id, status | Partial running | Detectar run ativo |

#### reflection_reports (Fase 2)

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_reflection_reports_learner_created | learner_id, created_at DESC | Timeline |
| idx_reflection_reports_session | session_id | Partial | Por sessão |
| idx_reflection_reports_published | learner_id, published_at DESC | Partial published | Q-15 |

**EXPLAIN Q-15:**

```sql
EXPLAIN QUERY PLAN
SELECT id, report_type, content, published_at
FROM reflection_reports
WHERE learner_id = ?
  AND status = 'published'
ORDER BY published_at DESC
LIMIT 5;

-- SEARCH reflection_reports USING INDEX idx_reflection_reports_published
-- Target P95: < 20 ms
```

---

### 4.4 Domínio RAG

#### chunks

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_chunks_pack | pack_id, document_id, chunk_index | Q-07 pack scan |
| idx_chunks_document | document_id, chunk_index ASC | Document rebuild |

**EXPLAIN Q-07:**

```sql
EXPLAIN QUERY PLAN
SELECT id, content, token_count
FROM chunks
WHERE pack_id = ?
ORDER BY document_id, chunk_index;

-- SEARCH chunks USING INDEX idx_chunks_pack (pack_id=?)
-- Target P95: < 50 ms (5k chunks/pack)
```

#### embeddings

| Índice | Colunas | Workload |
|--------|---------|----------|
| PK | chunk_id | Join com chunks |
| idx_embeddings_pack | pack_id | Bulk delete on uninstall |

**Nota:** Busca vetorial por similaridade executa em memória (core/rag-engine) após carregar candidatos por pack_id. Índice vetorial ANN não está no SQLite MVP.

---

### 4.5 Domínio Analytics

#### analytics_events

| Índice | Colunas | Workload |
|--------|---------|----------|
| idx_analytics_learner_ts | learner_id, occurred_at DESC | Q-10 timeline |
| idx_analytics_type_ts | event_type, occurred_at DESC | Agregados globais |
| idx_analytics_category_learner | learner_id, event_category, occurred_at DESC | Dashboard filtrado |

**EXPLAIN Q-10:**

```sql
EXPLAIN QUERY PLAN
SELECT event_type, payload, occurred_at
FROM analytics_events
WHERE learner_id = ?
  AND occurred_at >= ?
ORDER BY occurred_at DESC;

-- SEARCH analytics_events USING INDEX idx_analytics_learner_ts
--   (learner_id=?)
-- Target P95: < 80 ms (7 dias, ~500 events)
```

---

## 5. Mapeamento Workload → Índice → Módulo

| Query ID | Descrição | Índice primário | Módulo | P95 target |
|----------|-----------|-----------------|--------|------------|
| Q-01 | Twin por learnerId | PK digital_twins | M03 Twin | 5 ms |
| Q-02 | Reviews due hoje | idx_reviews_due | M04 Memory | 15 ms |
| Q-03 | Memórias ativas por tipo | idx_memories_learner_type | M04 Memory | 25 ms |
| Q-04 | Top-20 importance | idx_memories_importance | M04 Memory | 30 ms |
| Q-05 | Sessão ativa | idx_sessions_learner_active | M05 Learning | 5 ms |
| Q-06 | Mastery por pack | idx_mastery_learner_score | M05 Learning | 20 ms |
| Q-07 | Chunks por pack | idx_chunks_pack | RAG Engine | 50 ms |
| Q-08 | memory_events cursor | idx_memory_events_learner_seq | M04 Memory | 40 ms |
| Q-09 | Relações memória | idx_memory_relations_source | M04 Memory | 15 ms |
| Q-10 | Analytics 7 dias | idx_analytics_learner_ts | Analytics | 80 ms |
| Q-11 | Conceito por slug | idx_concepts_pack_slug | M10 Packs | 5 ms |
| Q-12 | Pré-requisitos conceito | idx_concept_edges_source | Planner | 15 ms |
| Q-13 | Twin snapshots | idx_twin_snapshots_learner_version | M03 Twin | 10 ms |
| Q-14 | Consolidação running | idx_consolidation_runs_status | M04 Memory | 5 ms |
| Q-15 | Reflections publicados | idx_reflection_reports_published | M08 Agents | 20 ms |
| Q-16 | Auth lockout check | PK learner_auth | M13 Security | 2 ms |
| Q-17 | Attempts por exercício | idx_attempts_learner_exercise | M05 Learning | 10 ms |

```mermaid
graph LR
    subgraph ReadHeavy["Read-heavy 45%"]
        Q01[Q-01 Twin]
        Q03[Q-03 Memories]
        Q04[Q-04 Top-K]
    end

    subgraph LearningFlow["Learning 25%"]
        Q05[Q-05 Session]
        Q06[Q-06 Mastery]
        Q17[Q-17 Attempts]
    end

    subgraph WriteHeavy["Write 20%"]
        Q08[Q-08 Events]
        Q17
    end

    subgraph Batch["Batch 7%"]
        Q14[Q-14 Consolidation]
    end

    subgraph RAGFlow["RAG 3%"]
        Q07[Q-07 Chunks]
    end
```

---

## 6. Contratos TypeScript

### 6.1 Benchmark harness

```typescript
export interface IndexBenchmarkQuery {
  id: string;
  name: string;
  sql: string;
  params: unknown[];
  targetP95Ms: number;
  indexExpected: string;
  warmupRuns: number;
  measureRuns: number;
}

export interface IndexBenchmarkResult {
  queryId: string;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  rowsExamined: number;
  indexUsed: string | null;
  passed: boolean;
}

export interface ExplainPlanRow {
  id: number;
  parent: number;
  detail: string;
}

export function parseIndexFromExplain(rows: ExplainPlanRow[]): string | null {
  for (const row of rows) {
    const match = row.detail.match(/USING INDEX (\S+)/);
    if (match) return match[1];
    const pkMatch = row.detail.match(/USING PRIMARY KEY/);
    if (pkMatch) return 'PRIMARY KEY';
  }
  return null;
}
```

### 6.2 Catálogo programático

```typescript
export const INDEX_CATALOG: Record<string, {
  table: string;
  columns: string[];
  partial?: string;
  unique?: boolean;
  workloads: string[];
}> = {
  idx_memories_importance: {
    table: 'memories',
    columns: ['learner_id', 'importance DESC'],
    partial: "status = 'active'",
    workloads: ['Q-04'],
  },
  idx_memory_events_learner_seq: {
    table: 'memory_events',
    columns: ['learner_id', 'sequence_num ASC'],
    workloads: ['Q-08'],
  },
  idx_concept_edges_source: {
    table: 'concept_edges',
    columns: ['pack_id', 'source_concept_id'],
    workloads: ['Q-12'],
  },
  // ... gerado a partir de 01_ER_Model_Complete.md
};
```

### 6.3 Index health check

```typescript
export interface IndexHealthReport {
  table: string;
  indexName: string;
  exists: boolean;
  unique: boolean;
  estimatedRows: number;
  lastAnalyzedAt: number | null;
}

export async function verifyIndexesExist(
  db: Database,
  expected: string[]
): Promise<IndexHealthReport[]> {
  const rows = await db.all<{ name: string; tbl_name: string }>(
    `SELECT name, tbl_name FROM sqlite_master
     WHERE type = 'index' AND name NOT LIKE 'sqlite_%'`
  );
  const existing = new Set(rows.map(r => r.name));
  return expected.map(name => ({
    table: rows.find(r => r.name === name)?.tbl_name ?? 'unknown',
    indexName: name,
    exists: existing.has(name),
    unique: name.includes('unique') || name.includes('_slug') || name.includes('_active'),
    estimatedRows: 0,
    lastAnalyzedAt: null,
  }));
}
```

---

## 7. Algoritmos

### 7.1 ANALYZE scheduling

```
ENTRADA: db, lastAnalyzeAt
SAÍDA: void

1. SE now - lastAnalyzeAt < 7 dias: RETORNAR
2. SE writes desde lastAnalyze > 10 000: EXEC PRAGMA optimize
3. EXEC ANALYZE
4. PERSISTIR settings['last_analyze_at'] = now
```

SQLite 3.45+ `PRAGMA optimize` sugere índices a remover; registar output em log dev.

### 7.2 Detecção de full table scan

```typescript
export function detectFullTableScan(plan: ExplainPlanRow[]): boolean {
  return plan.some(row =>
    row.detail.includes('SCAN ') &&
    !row.detail.includes('USING INDEX') &&
    !row.detail.includes('USING PRIMARY KEY') &&
    !row.detail.includes('USING COVERING INDEX')
  );
}
```

Se detectado em query Q-01 a Q-17 em CI: **falhar build**.

### 7.3 Compactação de memory_events (impacto índices)

Após compactação (delete events > 90 dias):

```
1. DELETE FROM memory_events WHERE created_at < cutoff
2. VACUUM não necessário (WAL)
3. REINDEX opcional se fragmentation > 30%
4. ANALYZE memory_events
```

Índice `idx_memory_events_learner_seq` mantém ordenação; sequence_num não é renumbered.

### 7.4 Benchmark procedure

```typescript
export async function runIndexBenchmark(
  db: Database,
  query: IndexBenchmarkQuery
): Promise<IndexBenchmarkResult> {
  for (let i = 0; i < query.warmupRuns; i++) {
    await db.all(query.sql, query.params);
  }

  const timings: number[] = [];
  let plan: ExplainPlanRow[] = [];

  for (let i = 0; i < query.measureRuns; i++) {
    const start = performance.now();
    await db.all(query.sql, query.params);
    timings.push(performance.now() - start);
  }

  plan = await db.all(`EXPLAIN QUERY PLAN ${query.sql}`, query.params);
  timings.sort((a, b) => a - b);

  const p95 = timings[Math.floor(timings.length * 0.95)] ?? Infinity;
  const indexUsed = parseIndexFromExplain(plan);

  return {
    queryId: query.id,
    p50Ms: timings[Math.floor(timings.length * 0.5)] ?? 0,
    p95Ms: p95,
    p99Ms: timings[Math.floor(timings.length * 0.99)] ?? 0,
    rowsExamined: 0,
    indexUsed,
    passed: p95 <= query.targetP95Ms && indexUsed !== null,
  };
}
```

---

## 8. Tabelas de Decisão

### 8.1 Partial vs full index

| Cenário | Partial? | Exemplo |
|---------|----------|---------|
| > 70% rows filtradas por WHERE constante | ✅ | `WHERE status = 'active'` |
| Enum com 4 valores uniformes | ❌ | memories.type |
| UNIQUE constraint condicional | ✅ | idx_sessions_learner_active |
| ORDER BY em subset | ✅ | idx_memories_importance |

### 8.2 Composto — ordem das colunas

| Padrão | Ordem correta | Exemplo |
|--------|---------------|---------|
| Equality + range | EQ primeiro, range depois | (learner_id, due_at) |
| Equality + ORDER BY | EQ, depois ORDER BY col | (learner_id, importance DESC) |
| Covering | Incluir SELECT cols se < 3 | Não usado MVP |

### 8.3 Quando NÃO criar índice

| Situação | Razão |
|----------|-------|
| Tabela < 100 rows estável | Full scan mais rápido |
| Coluna write-heavy sem read | schema_migrations |
| JSON path não estável | Evitar índice json_extract genérico |
| Duplica índice existente prefixo | idx_memories_learner cobre learner_id alone |

### 8.4 json_extract index — apenas casos documentados

| Índice | JSON path | Justificação |
|--------|-----------|--------------|
| idx_memories_error_unresolved | `$.error.topicId`, `$.error.resolved` | Dashboard erros ativos — Q-18 |

Não criar novos índices JSON sem ADR em M02.

---

## 9. Índices por Fase de Migration

| Migration | Índices adicionados | Tabelas |
|-----------|---------------------|---------|
| 0001_initial | 35 | Fase 1 (16 tabelas) |
| 0002_phase2_extensions | 28 | 8 tabelas novas |
| 0003_backfill_relations | 0 | Data only |
| 0004_perf_tuning | 9 | Índices compostos adicionais opcionais |

Migration 0004 (opcional pós-MVP):

```sql
-- Pack-scoped mastery (melhora Q-06)
CREATE INDEX IF NOT EXISTS idx_mastery_learner_pack_score
  ON mastery_scores (learner_id, pack_id, score ASC);
```

---

## 10. Invariantes de Performance

| ID | Invariante | Verificação |
|----|------------|-------------|
| INV-PERF-01 | Q-01 a Q-17 usam índice em P95 | Benchmark CI |
| INV-PERF-02 | Nenhum full scan em hot path com > 1k rows | EXPLAIN CI |
| INV-PERF-03 | Partial indexes têm cláusula WHERE documentada | Schema review |
| INV-PERF-04 | UNIQUE indexes mapeiam invariantes de domínio | 03_Constraints |
| INV-PERF-05 | Total índices ≤ 80 | COUNT sqlite_master |
| INV-PERF-06 | ANALYZE executado semanalmente em produção | settings key |
| INV-PERF-07 | Novo índice requer workload ID | PR template |

---

## 11. Monitorização em Desenvolvimento

### 11.1 Comandos úteis

```bash
# Listar todos os índices
sqlite3 cognilearn.db "SELECT name, tbl_name FROM sqlite_master WHERE type='index' ORDER BY tbl_name;"

# Tamanho por índice (aproximado)
sqlite3 cognilearn.db "PRAGMA index_list('memories');"

# Benchmark suite
pnpm test:integration -- --grep "index-benchmark"
```

### 11.2 PRAGMA integrity

```sql
PRAGMA index_info('idx_memories_importance');
-- cid: 0 = learner_id, 1 = importance DESC
```

---

## 12. Anti-padrões

| Anti-padrão | Problema | Alternativa |
|-------------|----------|-------------|
| Índice em cada coluna | Write amplification | Compostos |
| LIKE '%foo%' indexado | Inútil B-tree | FTS5 (futuro) |
| OR em WHERE sem UNION | Full scan | Rewrite query |
| Função em coluna indexada | Index skip | Coluna gerada STORED |
| Redundant index (a) e (a,b) | Espaço | Manter só (a,b) se b usado |

---

## 13. Critérios de Aceite — AC-M02-02

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M02-02-01 | Catálogo lista ~72 índices com workload | COUNT + review |
| AC-M02-02-02 | Q-01 a Q-17 têm EXPLAIN documentado | Doc review |
| AC-M02-02-03 | Benchmark harness TS exportável | `tsc --noEmit` |
| AC-M02-02-04 | P95 targets definidos para cada Q-* | Tabela §5 |
| AC-M02-02-05 | Partial indexes justificados | Tabela §8.1 |
| AC-M02-02-06 | CI falha em full scan hot path | Integration test |
| AC-M02-02-07 | memory_events index cobre replay cursor | Stress 100k rows |
| AC-M02-02-08 | concept_edges index cobre topological walk | Planner test |
| AC-M02-02-09 | ANALYZE schedule documentado | §7.1 |
| AC-M02-02-10 | Anti-padrões listados | §12 |

---

## 14. Referências Cruzadas

| Documento | Relação |
|-----------|---------|
| [01_ER_Model_Complete.md](./01_ER_Model_Complete.md) | DDL com CREATE INDEX |
| [03_Constraints.md](./03_Constraints.md) | UNIQUE indexes como constraints |
| [04_Migrations.md](./04_Migrations.md) | Ordem de criação de índices |
| [00_README.md](./00_README.md) | Workloads P95 overview |
| [M11 Testing](../M11_Testing/00_README.md) | Fixtures stress-memories.db |
| [Part 8 — 02_SQLite_Schema.md](../../CogniLearnOS_Part8_Data_Layer/02_SQLite_Schema.md) | Baseline índices Fase 1 |

---

## 15. Apêndice — Suite de Benchmark (fixture)

Fixture `stress-memories.db`:

| Tabela | Rows | Notas |
|--------|------|-------|
| memories | 10 000 | 1 learner |
| memory_events | 50 000 | sequence 1..50000 |
| memory_relations | 5 000 | grau médio 5 |
| exercise_attempts | 20 000 | 100 sessions |
| analytics_events | 30 000 | 90 dias |

Executar antes de release:

```bash
pnpm test:integration -- --grep "index-benchmark" --fixture stress-memories.db
```

Resultado esperado: 17/17 queries PASS, nenhum full scan.

---

## 16. Apêndice — Índice completo alfabético

| Nome | Tabela |
|------|--------|
| idx_analytics_category_learner | analytics_events |
| idx_analytics_learner_ts | analytics_events |
| idx_analytics_type_ts | analytics_events |
| idx_attempts_learner_created | exercise_attempts |
| idx_attempts_learner_exercise | exercise_attempts |
| idx_attempts_session | exercise_attempts |
| idx_chunks_document | chunks |
| idx_chunks_pack | chunks |
| idx_concept_edges_source | concept_edges |
| idx_concept_edges_target | concept_edges |
| idx_concept_edges_unique | concept_edges |
| idx_concepts_difficulty | knowledge_concepts |
| idx_concepts_pack_domain | knowledge_concepts |
| idx_concepts_pack_slug | knowledge_concepts |
| idx_consolidation_runs_learner_started | consolidation_runs |
| idx_consolidation_runs_status | consolidation_runs |
| idx_digital_twins_updated | digital_twins |
| idx_embeddings_pack | embeddings |
| idx_exercises_lesson_order | exercises |
| idx_exercises_topic | exercises |
| idx_goals_due | goals |
| idx_goals_learner_status | goals |
| idx_learner_auth_locked | learner_auth |
| idx_learners_status | learners |
| idx_lessons_pack_order | lessons |
| idx_lessons_pack_slug | lessons |
| idx_mastery_learner_score | mastery_scores |
| idx_mastery_learner_topic | mastery_scores |
| idx_memories_accessed | memories |
| idx_memories_episodic_session | memories |
| idx_memories_error_unresolved | memories |
| idx_memories_importance | memories |
| idx_memories_learner | memories |
| idx_memories_learner_type | memories |
| idx_memories_source | memories |
| idx_memory_events_correlation | memory_events |
| idx_memory_events_learner_seq | memory_events |
| idx_memory_events_memory | memory_events |
| idx_memory_events_type_created | memory_events |
| idx_memory_relations_source | memory_relations |
| idx_memory_relations_target | memory_relations |
| idx_memory_relations_type | memory_relations |
| idx_memory_relations_unique | memory_relations |
| idx_packs_slug | knowledge_packs |
| idx_packs_status | knowledge_packs |
| idx_reflection_reports_learner_created | reflection_reports |
| idx_reflection_reports_published | reflection_reports |
| idx_reflection_reports_session | reflection_reports |
| idx_reviews_due | reviews |
| idx_reviews_learner_topic_active | reviews |
| idx_sessions_learner_active | sessions |
| idx_sessions_learner_started | sessions |
| idx_sessions_learner_status | sessions |
| idx_settings_category | settings |
| idx_twin_snapshots_learner_created | twin_snapshots |
| idx_twin_snapshots_learner_version | twin_snapshots |

**Total: 52 índices nomeados + PKs implícitas = ~72 entradas no plano de execução.**

---

## 17. Changelog

| Versão | Data | Alterações |
|--------|------|------------|
| 2.0.0 | 2025-06 | Catálogo Fase 2 completo |
| 1.0.0 | 2025-05 | Baseline Fase 1 |
