# Estratégia de Migrações

## Objetivo

Definir a **estratégia de migrações de schema** SQLite no CogniLearn OS: versionamento, geração com Drizzle Kit, aplicação no arranque da app e rollback seguro offline.

---

## Princípios

| Princípio | Descrição |
|-----------|-----------|
| **Forward-only** | Migrações aplicam-se em sequência; sem down migrations no mobile |
| **Versionadas em repo** | SQL em `packages/shared/infrastructure/migrations/` |
| **Idempotentes quando possível** | `CREATE TABLE IF NOT EXISTS` |
| **Bloqueantes no splash** | App não navega até migrações OK |
| **Checksum** | Detectar alteração manual de migrations aplicadas |

---

## Estrutura de Ficheiros

```
packages/shared/src/infrastructure/migrations/
├── 0001_initial.sql
├── 0002_add_goals_metadata.sql
├── meta/
│   ├── _journal.json
│   └── 0001_snapshot.json
└── migrate.ts
```

---

## Tabela de Controlo

```sql
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at INTEGER NOT NULL,
  checksum TEXT NOT NULL
);
```

---

## Migration Inicial (0001)

O ficheiro `0001_initial.sql` contém **todo o DDL** documentado em [02_SQLite_Schema.md](./02_SQLite_Schema.md):

```sql
-- Migration: 0001_initial
-- Description: Schema inicial CogniLearn OS MVP

-- learners
CREATE TABLE IF NOT EXISTS learners ( ... );

-- settings
CREATE TABLE IF NOT EXISTS settings ( ... );

-- ... todas as tabelas em ordem de FK

-- schema_migrations (bootstrap)
CREATE TABLE IF NOT EXISTS schema_migrations ( ... );

INSERT INTO schema_migrations (version, name, applied_at, checksum)
VALUES (1, '0001_initial', unixepoch() * 1000, '${CHECKSUM}');
```

---

## Geração com Drizzle Kit

```bash
# Após alterar schema TS
cd packages/shared
npm run db:generate

# Verifica consistência
npm run db:check
```

Fluxo:

1. Engenheiro altera `schema/*.ts`.
2. `drizzle-kit generate` produz `000X_*.sql`.
3. PR inclui SQL + snapshot meta.
4. Review verifica ordem FK e impacto em dados existentes.

---

## Aplicação no Arranque (Mobile)

```typescript
// packages/shared/src/infrastructure/migrations/migrate.ts
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import migrations from './migrations';

export async function runMigrations(db: DrizzleDatabase): Promise<MigrationResult> {
  const start = Date.now();

  try {
    await migrate(db, migrations);
    return { success: true, durationMs: Date.now() - start };
  } catch (error) {
    return {
      success: false,
      durationMs: Date.now() - start,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
```

### Integração no Bootstrap

```typescript
export async function bootstrapApp(): Promise<AppContext> {
  const db = await openDatabase();
  const migrationResult = await runMigrations(db);

  if (!migrationResult.success) {
    throw new BootstrapError('MIGRATION_FAILED', migrationResult.error);
  }

  // ... resto do bootstrap
}
```

---

## Versionamento Semântico

| Versão migration | Tipo de alteração |
|------------------|-------------------|
| 0001 | Schema inicial |
| 0002 | ADD COLUMN (compatível) |
| 0003 | CREATE INDEX (compatível) |
| 0004 | Data migration + ALTER |

### Alterações Compatíveis (safe)

- `ADD COLUMN` com `DEFAULT`
- `CREATE INDEX IF NOT EXISTS`
- Nova tabela sem FK para existentes

### Alterações que exigem cuidado

- `DROP COLUMN` — SQLite limitado; preferir deprecate
- `RENAME COLUMN` — migration de dados intermédia
- Alterar `CHECK` constraints
- Mudar tipo de coluna

---

## Data Migrations

Quando schema muda e dados existem:

```sql
-- 0003_migrate_memory_metadata.sql

-- 1. Adicionar coluna
ALTER TABLE memories ADD COLUMN access_count INTEGER NOT NULL DEFAULT 0;

-- 2. Popular a partir de metadata JSON
UPDATE memories
SET access_count = COALESCE(json_extract(metadata, '$.accessCount'), 0)
WHERE access_count = 0;

-- 3. Registar migration
INSERT INTO schema_migrations (version, name, applied_at, checksum)
VALUES (3, '0003_migrate_memory_metadata', unixepoch() * 1000, 'abc123');
```

---

## Checksum e Integridade

```typescript
import { createHash } from 'crypto';
import { readFileSync } from 'fs';

function computeChecksum(sqlPath: string): string {
  const content = readFileSync(sqlPath, 'utf-8');
  return createHash('sha256').update(content).digest('hex').slice(0, 16);
}

async function verifyAppliedMigrations(db: DrizzleDatabase): Promise<void> {
  const applied = await db.select().from(schemaMigrations);
  for (const row of applied) {
    const expected = computeChecksum(`migrations/${row.name}.sql`);
    if (row.checksum !== expected) {
      throw new Error(`Migration checksum mismatch: ${row.name}`);
    }
  }
}
```

---

## Cenários de Falha

| Cenário | Comportamento |
|---------|---------------|
| Migration falha a meio | Transacção SQLite rollback; app mostra erro fatal |
| DB corrupto | Sugerir restore de backup |
| Versão DB > app | Bloquear com "Actualiza a app" |
| Downgrade app | DB forward-only; versão antiga pode falhar — documentar |

---

## Testes de Migrações

```typescript
describe('migrations', () => {
  it('aplica 0001 em DB vazia', async () => {
    const db = await createEmptyTestDb();
    await runMigrations(db);
    const tables = await listTables(db);
    expect(tables).toContain('learners');
    expect(tables).toContain('memories');
  });

  it('aplica 0002 sobre 0001 sem perda', async () => {
    const db = await createDbAtVersion(1);
    await seedLearner(db);
    await runMigrations(db);
    const learner = await db.select().from(learners);
    expect(learner).toHaveLength(1);
  });
});
```

---

## Backup Pré-Migration (Recomendado)

Antes de migrations destrutivas em desenvolvimento:

```typescript
if (__DEV__ && isDestructiveMigration(pending)) {
  await backupDatabase({ reason: 'pre-migration' });
}
```

Em produção: backup automático se migration > v5 ou flag `requires_backup`.

---

## Roadmap de Migrations

| Versão | Conteúdo previsto |
|--------|-------------------|
| 0001 | Schema MVP completo |
| 0002 | `consolidation_logs` (memory engine) |
| 0003 | Índices de performance pós-profiling |
| 0004 | SQLCipher schema prep |
| 0005 | `sync_cursors` (sync futuro) |

---

## Comandos Úteis

```bash
# Gerar migration
npm run db:generate --workspace=@cognilearn/shared

# Inspecionar DB local (dev)
npm run db:studio --workspace=@cognilearn/shared

# Validar schema
npm run db:check --workspace=@cognilearn/shared
```

---

## Próximo Documento

[06_Caching.md](./06_Caching.md) — cache LRU in-memory.
