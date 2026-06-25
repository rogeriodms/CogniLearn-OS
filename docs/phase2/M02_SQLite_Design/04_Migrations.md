# 04 — Estratégia de Migrações Drizzle

> **Módulo:** M02_SQLite_Design  
> **Documento:** 04_Migrations  
> **Versão:** 2.0.0  
> **Baseline:** [Part 8 — 05_Migrations.md](../../CogniLearnOS_Part8_Data_Layer/05_Migrations.md)

---

## 1. Objetivo

Definir o **pipeline completo de migrações** SQLite para CogniLearn OS Fase 2:

- Estrutura de ficheiros Drizzle Kit no monorepo
- Sequência de migrations 0001–0005
- Bootstrap no arranque mobile (splash blocking)
- Checksums, journal e idempotência
- Contratos TypeScript do migrator
- Algoritmos de aplicação, recovery e validação
- Tabelas de decisão (additive vs breaking)
- Critérios de aceite AC-M02-04-NN

---

## 2. Contexto Fase 1

### 2.1 Estratégia herdada

A Fase 1 estabeleceu:

| Princípio | Descrição |
|-----------|-----------|
| Forward-only | Sem down migrations no mobile |
| Versionadas em repo | SQL em `packages/shared/infrastructure/migrations/` |
| Idempotentes | `CREATE TABLE IF NOT EXISTS` |
| Bloqueantes no splash | App não navega até migrações OK |
| Checksum | Detectar alteração manual |

### 2.2 Gap Fase 1 → Fase 2

| Aspeto | Fase 1 | Fase 2 |
|--------|--------|--------|
| Migrations | 0001_initial | 0001 + 0002..0005 |
| Tabelas | 16 | 24 |
| Triggers | 0 | 12 |
| Schema semver | Implícito | `settings.schema_semver` |
| Data migrations | Não | 0003 backfill |
| Drizzle location | packages/shared | core/shared (alvo) |

### 2.3 Compatibilidade de paths

Durante transição monorepo Fase 1→2, migrations residem em:

```
core/shared/src/infrastructure/database/migrations/
```

Alias temporário em `packages/shared` aponta para o mesmo path até cutover completo.

---

## 3. Arquitetura do Pipeline

```mermaid
sequenceDiagram
    participant App as apps/mobile
    participant BS as Bootstrap
    participant MIG as migrate.ts
    participant DRZ as Drizzle ORM
    participant DB as SQLite

    App->>BS: bootstrapApp()
    BS->>DRZ: openDatabase()
    DRZ->>DB: PRAGMA foreign_keys=ON
    DRZ->>DB: PRAGMA journal_mode=WAL
    BS->>MIG: runMigrations(db)
    MIG->>DB: SELECT MAX(version) FROM schema_migrations
    loop cada migration pendente
        MIG->>DB: BEGIN IMMEDIATE
        MIG->>DB: execute SQL file
        MIG->>DB: INSERT schema_migrations
        MIG->>DB: COMMIT
    end
    MIG->>BS: MigrationResult
    BS->>BS: verifySchema()
    BS->>App: AppContext ready
```

---

## 4. Estrutura de Ficheiros

```
core/shared/src/infrastructure/database/
├── client.ts                    # openDatabase(), pragmas
├── schema/
│   ├── learners.ts              # learners, learner_auth, settings
│   ├── learning.ts              # packs, concepts, lessons, sessions
│   ├── memory.ts                # memories, relations, events, reviews
│   ├── twin.ts                  # digital_twins, twin_snapshots
│   ├── rag.ts                   # chunks, embeddings
│   ├── analytics.ts             # analytics_events
│   ├── meta.ts                  # schema_migrations, consolidation
│   └── index.ts                 # export * + relations()
├── migrations/
│   ├── 0001_initial.sql         # Fase 1 — 16 tabelas
│   ├── 0002_phase2_extensions.sql
│   ├── 0003_backfill_relations.sql
│   ├── 0004_perf_indexes.sql
│   ├── 0005_compact_events.sql  # administrativa
│   └── meta/
│       ├── _journal.json
│       ├── 0001_snapshot.json
│       └── 0002_snapshot.json
├── migrate.ts                   # runMigrations()
├── verify.ts                    # verifySchema()
└── drizzle.config.ts
```

### 4.1 drizzle.config.ts

```typescript
import type { Config } from 'drizzle-kit';

export default {
  schema: './src/infrastructure/database/schema/index.ts',
  out: './src/infrastructure/database/migrations',
  dialect: 'sqlite',
  driver: 'expo',
} satisfies Config;
```

### 4.2 package.json scripts

```json
{
  "scripts": {
    "db:generate": "drizzle-kit generate",
    "db:check": "drizzle-kit check",
    "db:studio": "drizzle-kit studio",
    "db:migrate:test": "tsx src/infrastructure/database/migrate.ts --test"
  }
}
```

---

## 5. Catálogo de Migrations

### 5.1 Visão geral

| Versão | Ficheiro | Tipo | Conteúdo | Schema semver |
|--------|----------|------|----------|---------------|
| 1 | 0001_initial.sql | DDL | 16 tabelas Fase 1 | 1.0.0 |
| 2 | 0002_phase2_extensions.sql | DDL | 8 tabelas + 12 triggers | 2.0.0 |
| 3 | 0003_backfill_relations.sql | DML | metadata → memory_relations | 2.0.1 |
| 4 | 0004_perf_indexes.sql | DDL | Índices opcionais | 2.0.2 |
| 5 | 0005_compact_events.sql | DML+DDL | Compactação events | 2.0.3 |

### 5.2 0001_initial.sql

Contém DDL completo das 16 tabelas Fase 1 conforme [Part 8 — 02_SQLite_Schema.md](../../CogniLearnOS_Part8_Data_Layer/02_SQLite_Schema.md).

```sql
-- Migration: 0001_initial
-- Description: Schema inicial CogniLearn OS MVP (Fase 1)
-- Checksum: sha256:abc123... (gerado em CI)

-- Ordem FK:
-- learners → settings (independente)
-- knowledge_packs → lessons → exercises
-- learners + packs + lessons → sessions → exercise_attempts
-- learners → mastery_scores, memories, reviews, digital_twins, goals
-- knowledge_packs → chunks → embeddings
-- learners → analytics_events
-- schema_migrations

CREATE TABLE IF NOT EXISTS learners ( ... );
-- ... todas as 16 tabelas ...

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at INTEGER NOT NULL,
  checksum TEXT NOT NULL
);
```

**Nota:** 0001 não auto-insere em schema_migrations — o migrator gere o insert.

### 5.3 0002_phase2_extensions.sql

```sql
-- Migration: 0002_phase2_extensions
-- Description: Fase 2 — 8 tabelas + triggers + schema_semver seed
-- Requires: 0001

-- Novas tabelas (ordem FK):
CREATE TABLE IF NOT EXISTS learner_auth ( ... );
CREATE TABLE IF NOT EXISTS knowledge_concepts ( ... );
CREATE TABLE IF NOT EXISTS concept_edges ( ... );
CREATE TABLE IF NOT EXISTS memory_relations ( ... );
CREATE TABLE IF NOT EXISTS memory_events ( ... );
CREATE TABLE IF NOT EXISTS twin_snapshots ( ... );
CREATE TABLE IF NOT EXISTS consolidation_runs ( ... );
CREATE TABLE IF NOT EXISTS reflection_reports ( ... );

-- Índices novos (ver 02_Indexes.md)
CREATE INDEX IF NOT EXISTS idx_concepts_pack_slug ON knowledge_concepts (pack_id, slug);
-- ... demais índices Fase 2 ...

-- Triggers (ver 03_Constraints.md)
CREATE TRIGGER IF NOT EXISTS trg_memory_events_no_update ...;
-- ... 12 triggers ...

-- Seed schema version
INSERT OR REPLACE INTO settings (key, value, category, updated_at)
VALUES (
  'schema_semver',
  '{"major":2,"minor":0,"patch":0}',
  'schema',
  unixepoch() * 1000
);
```

### 5.4 0003_backfill_relations.sql

Data migration — extrai relações de `memories.metadata` para `memory_relations`:

```sql
-- Migration: 0003_backfill_relations
-- Description: Migrar relations JSON legado para memory_relations
-- Requires: 0002
-- Idempotent: INSERT OR IGNORE

INSERT OR IGNORE INTO memory_relations (
  id, learner_id, source_memory_id, target_memory_id,
  relation_type, strength, bidirectional, metadata, created_at
)
SELECT
  json_extract(value, '$.id'),
  m.learner_id,
  m.id,
  json_extract(value, '$.targetId'),
  json_extract(value, '$.type'),
  COALESCE(json_extract(value, '$.strength'), 0.5),
  0,
  '{}',
  m.updated_at
FROM memories m,
     json_each(m.metadata, '$.relations') AS value
WHERE json_type(m.metadata, '$.relations') = 'array'
  AND json_extract(value, '$.targetId') IS NOT NULL;
```

### 5.5 0004_perf_indexes.sql

```sql
-- Migration: 0004_perf_indexes
-- Description: Índices de performance pós-MVP
-- Requires: 0003

CREATE INDEX IF NOT EXISTS idx_mastery_learner_pack_score
  ON mastery_scores (learner_id, pack_id, score ASC);
```

### 5.6 0005_compact_events.sql

Migration administrativa — excepção a INV-DB-05:

```sql
-- Migration: 0005_compact_events
-- Description: Compactar memory_events > 90 dias
-- Requires: 0004
-- WARNING: Desactiva trigger temporariamente

DROP TRIGGER IF EXISTS trg_memory_events_no_delete;

DELETE FROM memory_events
WHERE created_at < (unixepoch() - 7776000) * 1000;  -- 90 dias

CREATE TRIGGER IF NOT EXISTS trg_memory_events_no_delete
BEFORE DELETE ON memory_events
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'INV-DB-05: memory_events cannot be deleted');
END;
```

---

## 6. Journal Drizzle

### 6.1 _journal.json

```json
{
  "version": "7",
  "dialect": "sqlite",
  "entries": [
    {
      "idx": 0,
      "version": "0001",
      "when": 1719000000000,
      "tag": "0001_initial",
      "breakpoints": true
    },
    {
      "idx": 1,
      "version": "0002",
      "when": 1719100000000,
      "tag": "0002_phase2_extensions",
      "breakpoints": true
    }
  ]
}
```

### 6.2 Regras do journal

| Regra | Descrição |
|-------|-----------|
| J-01 | Nunca editar migration já aplicada em produção |
| J-02 | Novo snapshot JSON por migration DDL |
| J-03 | `db:check` deve passar antes de merge |
| J-04 | Tag = nome ficheiro sem extensão |

---

## 7. Contratos TypeScript

### 7.1 Migration result

```typescript
export interface MigrationRecord {
  version: number;
  name: string;
  appliedAt: number;
  checksum: string;
}

export interface MigrationResult {
  success: boolean;
  fromVersion: number;
  toVersion: number;
  applied: MigrationRecord[];
  durationMs: number;
  error?: DatabaseError;
}

export interface MigrationContext {
  db: DrizzleDatabase;
  journal: JournalEntry[];
  dryRun: boolean;
}
```

### 7.2 migrate.ts — implementação de referência

```typescript
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import migrations from './migrations';
import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import path from 'path';

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

export async function runMigrations(
  db: DrizzleDatabase
): Promise<MigrationResult> {
  const start = Date.now();
  const before = await getCurrentVersion(db);

  try {
    await migrate(db, migrations);

    const after = await getCurrentVersion(db);
    return {
      success: true,
      fromVersion: before,
      toVersion: after,
      applied: await getAppliedMigrations(db),
      durationMs: Date.now() - start,
    };
  } catch (error) {
    return {
      success: false,
      fromVersion: before,
      toVersion: before,
      applied: [],
      durationMs: Date.now() - start,
      error: mapMigrationError(error),
    };
  }
}

function computeChecksum(filename: string): string {
  const content = readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf-8');
  return createHash('sha256').update(content).digest('hex');
}

async function getCurrentVersion(db: DrizzleDatabase): Promise<number> {
  const rows = await db.all<{ max: number | null }>(
    `SELECT MAX(version) as max FROM schema_migrations`
  );
  return rows[0]?.max ?? 0;
}
```

### 7.3 verifySchema.ts

```typescript
const EXPECTED_TABLES = [
  'learners', 'settings', 'learner_auth', 'digital_twins', 'twin_snapshots',
  'goals', 'knowledge_packs', 'knowledge_concepts', 'concept_edges',
  'lessons', 'exercises', 'sessions', 'exercise_attempts',
  'memories', 'memory_relations', 'memory_events',
  'mastery_scores', 'reviews', 'consolidation_runs', 'reflection_reports',
  'chunks', 'embeddings', 'analytics_events', 'schema_migrations',
];

export async function verifySchema(db: Database): Promise<DatabaseBootstrapResult> {
  const tables = await db.all<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`
  );
  const names = new Set(tables.map(t => t.name));
  const missing = EXPECTED_TABLES.filter(t => !names.has(t));

  if (missing.length > 0) {
    return {
      success: false,
      schemaVersion: await readSchemaSemver(db),
      migrationDurationMs: 0,
      tablesVerified: [...names],
      error: {
        code: 'SCHEMA_INCOMPATIBLE',
        message: `Missing tables: ${missing.join(', ')}`,
        recoverable: false,
      },
    };
  }

  const fkViolations = await db.all(`PRAGMA foreign_key_check`);
  if (fkViolations.length > 0) {
    return {
      success: false,
      schemaVersion: await readSchemaSemver(db),
      migrationDurationMs: 0,
      tablesVerified: EXPECTED_TABLES,
      error: {
        code: 'CORRUPTION_DETECTED',
        message: `FK violations: ${fkViolations.length}`,
        recoverable: false,
      },
    };
  }

  return {
    success: true,
    schemaVersion: await readSchemaSemver(db),
    migrationDurationMs: 0,
    tablesVerified: EXPECTED_TABLES,
  };
}
```

### 7.4 Bootstrap integration

```typescript
export async function bootstrapDatabase(): Promise<DatabaseBootstrapResult> {
  const db = await openDatabase({
    filename: 'cognilearn.db',
    enableWAL: true,
    foreignKeys: true,
    busyTimeoutMs: 5000,
    journalMode: 'WAL',
    cacheSizeKb: 8192,
  });

  const migrationResult = await runMigrations(db);
  if (!migrationResult.success) {
    return {
      success: false,
      schemaVersion: { major: 0, minor: 0, patch: 0, appliedMigrations: [], lastMigrationAt: 0, checksum: '' },
      migrationDurationMs: migrationResult.durationMs,
      tablesVerified: [],
      error: migrationResult.error,
    };
  }

  const verifyResult = await verifySchema(db);
  verifyResult.migrationDurationMs = migrationResult.durationMs;
  return verifyResult;
}
```

---

## 8. Algoritmos

### 8.1 Aplicação de migration com checksum

```
ENTRADA: db, migrationFile, version
SAÍDA: success | error

1. checksum_expected = SHA256(file contents)
2. SE EXISTS (SELECT 1 FROM schema_migrations WHERE version = ?):
     a. checksum_stored = SELECT checksum WHERE version = ?
     b. SE checksum_stored != checksum_expected:
        RETORNAR CHECKSUM_MISMATCH (possível tampering)
     c. RETORNAR success (já aplicada)
3. BEGIN IMMEDIATE
4. EXECUTE SQL file (split por ';' respeitando triggers)
5. INSERT schema_migrations (version, name, applied_at, checksum)
6. UPDATE settings schema_semver conforme tabela §5.1
7. COMMIT
```

### 8.2 Recovery após falha parcial

```
ENTRADA: db, failedVersion
SAÍDA: recovery action

1. SE transação falhou: ROLLBACK automático (SQLite)
2. LOG migrationVersion, error, device info
3. SE recoverable (disk full): alertar UI, retry
4. SE corruption: oferecer restore backup (M13)
5. NUNCA aplicar migration seguinte se anterior falhou
```

### 8.3 Fresh install vs upgrade

| Cenário | fromVersion | Ação |
|---------|-------------|------|
| Fresh install | 0 | Aplicar 0001..000N sequencial |
| Upgrade 1.0→2.0 | 1 | Aplicar 0002..000N |
| Reinstall app | 0 | Nova DB (dados perdidos salvo backup) |
| Restore backup | variável | Migrations pendentes após restore |

### 8.4 Geração Drizzle Kit

```
1. Engenheiro altera schema/*.ts
2. pnpm db:generate
3. Review SQL gerado:
   a. Ordem FK correta?
   b. Sem DROP perigoso?
   c. IF NOT EXISTS presente?
4. pnpm db:check — zero drift
5. Commit: schema.ts + SQL + meta/snapshot + journal
```

---

## 9. Tabelas de Decisão

### 9.1 Tipo de migration

| Alteração | Migration type | Semver bump |
|-----------|----------------|-------------|
| Nova tabela | DDL additive | MINOR |
| ADD COLUMN com DEFAULT | DDL additive | MINOR |
| CREATE INDEX | DDL additive | PATCH |
| Data backfill | DML | PATCH |
| DROP COLUMN | Breaking | MAJOR |
| ALTER CHECK restritivo | Breaking | MAJOR |
| Rename tabela | Breaking | MAJOR |

### 9.2 drizzle-kit generate vs manual SQL

| Situação | Abordagem |
|----------|-----------|
| Alteração schema TS routine | `db:generate` |
| Trigger complexo | Manual SQL em migration |
| Data migration | Manual DML |
| Índice partial com JSON | Manual SQL (review) |
| Seed settings | Manual INSERT |

### 9.3 Quando exigir backup pré-migration

| Migration | Backup obrigatório |
|-----------|-------------------|
| 0001 | Não (fresh) |
| 0002 | Recomendado |
| 0003 backfill | **Obrigatório** |
| 0005 compact | **Obrigatório** |

---

## 10. Fluxo de Desenvolvimento

```mermaid
flowchart LR
    A[Alterar schema.ts] --> B[db:generate]
    B --> C[Review SQL]
    C --> D[db:check]
    D --> E[Test integration]
    E --> F[PR com SQL + snapshot]
    F --> G[CI migrate fresh + upgrade]
    G --> H[Merge]
```

### 10.1 PR checklist

- [ ] SQL incluído no PR
- [ ] `_journal.json` atualizado
- [ ] Snapshot JSON gerado
- [ ] `db:check` passa
- [ ] Teste fresh install
- [ ] Teste upgrade desde 0001
- [ ] Documentação M02 atualizada se breaking
- [ ] Schema semver bump em 05_Versioning.md

---

## 11. Testes de Migration

### 11.1 Cenários obrigatórios

| ID | Cenário | Fixture | AC |
|----|---------|---------|-----|
| MIG-T-01 | Fresh install 0001..0005 | empty | 24 tabelas |
| MIG-T-02 | Upgrade 0001→0002 | seed-learner v1 | 8 tabelas novas |
| MIG-T-03 | Backfill relations | memories com metadata | relations > 0 |
| MIG-T-04 | Checksum mismatch | corrupt-checksum.db | CHECKSUM_MISMATCH |
| MIG-T-05 | Idempotência double-run | empty | sem erro |
| MIG-T-06 | FK integrity pós-migration | stress-memories | 0 violations |
| MIG-T-07 | Trigger presence | pós-0002 | 12 triggers |
| MIG-T-08 | Splash blocking | mock failure | UI error screen |

### 11.2 Comandos

```bash
# Fresh
rm -f test.db && pnpm db:migrate:test --db test.db

# Upgrade path
cp fixtures/seed-learner-v1.db test.db
pnpm db:migrate:test --db test.db

# Integration
pnpm test:integration -- --grep "migration"
```

---

## 12. Invariantes de Migration

| ID | Invariante | Enforcement |
|----|------------|-------------|
| INV-MIG-01 | Migrations aplicadas em ordem sequencial | version PK |
| INV-MIG-02 | Checksum verificado em re-run | Algorithm §8.1 |
| INV-MIG-03 | Falha bloqueia app bootstrap | bootstrapDatabase |
| INV-MIG-04 | schema_migrations append-only | App convention |
| INV-MIG-05 | Nunca skip version | Migrator loop |
| INV-MIG-06 | WAL mode antes de migration | openDatabase |
| INV-MIG-07 | Transação por migration file | BEGIN/COMMIT |

---

## 13. Integração Mobile (Expo)

### 13.1 Splash screen flow

```typescript
// apps/mobile/src/bootstrap.ts
export async function initializeApp(): Promise<void> {
  const result = await bootstrapDatabase();

  if (!result.success) {
    navigationRef.navigate('MigrationError', {
      code: result.error?.code,
      recoverable: result.error?.recoverable,
    });
    return;
  }

  // Continuar para auth / home
}
```

### 13.2 UX estados

| Estado | UI | Ação utilizador |
|--------|-----|-----------------|
| Migrating | Splash + progress | Aguardar |
| Success | Transição home | — |
| CHECKSUM_MISMATCH | Erro + suporte | Contactar / reinstall |
| DISK_FULL | Erro + libertar espaço | Retry |
| CORRUPTION | Restore backup | M13 flow |

---

## 14. Critérios de Aceite — AC-M02-04

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M02-04-01 | 5 migrations documentadas com ordem | Catálogo §5 |
| AC-M02-04-02 | runMigrations() retorna MigrationResult | Unit test |
| AC-M02-04-03 | verifySchema() valida 24 tabelas | Integration |
| AC-M02-04-04 | Checksum detecta tampering | MIG-T-04 |
| AC-M02-04-05 | Fresh + upgrade paths testados | MIG-T-01, T-02 |
| AC-M02-04-06 | Triggers criados em 0002 | MIG-T-07 |
| AC-M02-04-07 | schema_semver seed em 0002 | settings query |
| AC-M02-04-08 | Bootstrap bloqueia em falha | MIG-T-08 |
| AC-M02-04-09 | db:check zero drift em CI | Pipeline |
| AC-M02-04-10 | PR checklist documentado | §10.1 |

---

## 15. Referências Cruzadas

| Documento | Relação |
|-----------|---------|
| [01_ER_Model_Complete.md](./01_ER_Model_Complete.md) | DDL referência |
| [03_Constraints.md](./03_Constraints.md) | Triggers em 0002 |
| [05_Versioning.md](./05_Versioning.md) | Semver por migration |
| [Part 8 — 05_Migrations.md](../../CogniLearnOS_Part8_Data_Layer/05_Migrations.md) | Baseline |
| [Part 8 — 03_Drizzle_ORM.md](../../CogniLearnOS_Part8_Data_Layer/03_Drizzle_ORM.md) | Config ORM |
| [M13 Backup](../M13_Seguranca/02_Backup.md) | Pre-migration backup |
| [M11 Testing](../M11_Testing/00_README.md) | Fixtures |

---

## 16. Apêndice — Split SQL para triggers

Triggers contêm `;` internos. Parser de migration:

```typescript
export function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = '';
  let inTrigger = false;

  for (const line of sql.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.match(/^CREATE TRIGGER/i)) inTrigger = true;
    current += line + '\n';
    if (!inTrigger && trimmed.endsWith(';')) {
      statements.push(current.trim());
      current = '';
    }
    if (inTrigger && trimmed === 'END;') {
      statements.push(current.trim());
      current = '';
      inTrigger = false;
    }
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}
```

---

## 17. Apêndice — Timeline de releases

| Release app | Schema semver | Migrations | Notas |
|-------------|---------------|------------|-------|
| 0.1.0 MVP | 1.0.0 | 0001 | Fase 1 |
| 0.2.0 | 2.0.0 | 0001-0002 | Fase 2 schema |
| 0.2.1 | 2.0.1 | +0003 | Backfill |
| 0.2.2 | 2.0.2 | +0004 | Perf indexes |
| 0.3.0 | 2.0.3 | +0005 | Event compaction |

---

## 18. Changelog

| Versão | Data | Alterações |
|--------|------|------------|
| 2.0.0 | 2025-06 | Pipeline Fase 2 completo |
| 1.0.0 | 2025-05 | Baseline Part 8 |
