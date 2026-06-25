# 05 — Versionamento Semântico do Schema

> **Módulo:** M02_SQLite_Design  
> **Documento:** 05_Versioning  
> **Versão:** 2.0.0  
> **Relacionado:** [04_Migrations.md](./04_Migrations.md)

---

## 1. Objetivo

Formalizar o **versionamento semântico do schema SQLite** do CogniLearn OS:

- Contrato `schema_semver` (MAJOR.MINOR.PATCH) persistido em `settings`
- Política de compatibilidade retroativa entre versões app e schema
- Processo de deprecação de colunas, tabelas e índices
- Matriz de compatibilidade app ↔ schema ↔ migrations
- Contratos TypeScript para negociação de versão
- Algoritmos de upgrade, downgrade prevention e feature gating
- Critérios de aceite AC-M02-05-NN

---

## 2. Contexto Fase 1

### 2.1 Estado Fase 1

| Aspeto | Fase 1 | Problema |
|--------|--------|----------|
| Versão schema | Implícita (migration 0001) | App não sabe validar |
| Compatibilidade | Não documentada | Risco em upgrades |
| Deprecação | Não formalizada | Colunas órfãs |
| Checksum | Por migration file | Sem checksum global schema |

### 2.2 Introdução Fase 2

| Mecanismo | Localização | Propósito |
|-----------|-------------|-----------|
| `settings.schema_semver` | settings KV | Versão lógica contrato |
| `settings.schema_checksum` | settings KV | Integridade DDL global |
| `schema_migrations.version` | tabela meta | Versão física aplicada |
| `SchemaVersionMeta` TS | core/shared | API runtime |

### 2.3 Relação entre versões

```mermaid
graph LR
    APP[App semver 0.2.x] --> REQ[Required schema >= 2.0.0]
    REQ --> DB[(SQLite DB)]
    DB --> SEM[settings.schema_semver]
    DB --> MIG[schema_migrations MAX]
    SEM --> COMPAT{Compatible?}
    MIG --> COMPAT
    COMPAT -->|Sim| RUN[Engines run]
    COMPAT -->|Não| BLOCK[Bootstrap block]
```

---

## 3. Schema Semver — Definição

### 3.1 Formato

```
MAJOR.MINOR.PATCH

Exemplo: 2.0.1
```

| Componente | Incremento quando | Exemplo Fase 2 |
|------------|-------------------|----------------|
| **MAJOR** | Breaking change incompatível | DROP tabela, rename coluna |
| **MINOR** | Additive compatível | Nova tabela, ADD COLUMN com DEFAULT |
| **PATCH** | Correção sem alterar contrato | Novo índice, data fix, trigger fix |

### 3.2 Persistência

```sql
INSERT OR REPLACE INTO settings (key, value, category, updated_at)
VALUES (
  'schema_semver',
  '{"major":2,"minor":0,"patch":1,"appliedMigrations":[1,2,3]}',
  'schema',
  unixepoch() * 1000
);

INSERT OR REPLACE INTO settings (key, value, category, updated_at)
VALUES (
  'schema_checksum',
  'sha256:a1b2c3d4...',
  'schema',
  unixepoch() * 1000
);
```

### 3.3 Histórico de versões schema

| Schema semver | Migration(s) | Data | Alterações |
|---------------|--------------|------|------------|
| 1.0.0 | 0001 | 2025-05 | 16 tabelas MVP |
| 2.0.0 | 0002 | 2025-06 | +8 tabelas, triggers |
| 2.0.1 | 0003 | 2025-06 | Backfill memory_relations |
| 2.0.2 | 0004 | 2025-06 | Índices performance |
| 2.0.3 | 0005 | 2025-07 | Compactação events |
| 2.1.0 | 0006 (futuro) | TBD | knowledge_concepts v2 fields |

---

## 4. Matriz de Compatibilidade

### 4.1 App ↔ Schema

| App version | Min schema | Max schema | Ação se schema < min |
|-------------|------------|------------|----------------------|
| 0.1.x | 1.0.0 | 1.x.x | Migration 0001 |
| 0.2.0 | 2.0.0 | 2.0.x | Migration 0002 |
| 0.2.1 | 2.0.1 | 2.0.x | Migration 0003 |
| 0.3.0 | 2.0.3 | 2.1.x | Migrations 0004-0005 |

### 4.2 Regras de compatibilidade

| Regra | Descrição |
|-------|-----------|
| COMPAT-01 | App **pode** ler schema MINOR superior (campos novos ignorados) |
| COMPAT-02 | App **não pode** ler schema MAJOR superior |
| COMPAT-03 | App **deve** migrar schema PATCH inferior automaticamente |
| COMPAT-04 | Schema MAJOR inferior bloqueia app MAJOR superior |
| COMPAT-05 | Backup restore de schema superior requer app >= mínimo |

### 4.3 Tabela de decisão — bloquear ou migrar

| DB schema | App expects | Decisão |
|-----------|-------------|---------|
| 1.0.0 | 2.0.0 | **Migrar** 0002 |
| 2.0.0 | 2.0.1 | **Migrar** 0003 |
| 2.0.0 | 2.0.0 | **OK** |
| 2.1.0 | 2.0.0 | **OK** (forward compat read) |
| 1.0.0 | 2.0.0 (migration fail) | **BLOCK** |
| 3.0.0 | 2.0.0 | **BLOCK** (force update app) |

---

## 5. Contratos TypeScript

### 5.1 SchemaVersionMeta

```typescript
export interface SchemaVersionMeta {
  major: number;
  minor: number;
  patch: number;
  appliedMigrations: number[];
  lastMigrationAt: number;
  checksum: string;
}

export const SCHEMA_VERSION_V2_0_0: SchemaVersionMeta = {
  major: 2,
  minor: 0,
  patch: 0,
  appliedMigrations: [1, 2],
  lastMigrationAt: 0,
  checksum: '',
};

export type SemverTuple = [major: number, minor: number, patch: number];
```

### 5.2 Comparação semver

```typescript
export function parseSemver(s: string): SemverTuple {
  const [major, minor, patch] = s.split('.').map(Number);
  if ([major, minor, patch].some(n => Number.isNaN(n))) {
    throw new Error(`Invalid semver: ${s}`);
  }
  return [major, minor, patch];
}

export function compareSemver(a: SemverTuple, b: SemverTuple): -1 | 0 | 1 {
  for (let i = 0; i < 3; i++) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }
  return 0;
}

export function semverToString(v: SemverTuple): string {
  return `${v[0]}.${v[1]}.${v[2]}`;
}

export function isCompatible(
  dbVersion: SemverTuple,
  appMinVersion: SemverTuple,
  appMaxVersion: SemverTuple
): boolean {
  return compareSemver(dbVersion, appMinVersion) >= 0
    && compareSemver(dbVersion, appMaxVersion) <= 0;
}
```

### 5.3 App version requirements

```typescript
export interface AppSchemaRequirements {
  appVersion: string;
  minSchema: SemverTuple;
  maxSchema: SemverTuple;
  targetSchema: SemverTuple;
  migrationsRequired: number[];
}

export const APP_SCHEMA_REQUIREMENTS: Record<string, AppSchemaRequirements> = {
  '0.2.0': {
    appVersion: '0.2.0',
    minSchema: [2, 0, 0],
    maxSchema: [2, 1, 99],
    targetSchema: [2, 0, 0],
    migrationsRequired: [1, 2],
  },
  '0.2.1': {
    appVersion: '0.2.1',
    minSchema: [2, 0, 1],
    maxSchema: [2, 1, 99],
    targetSchema: [2, 0, 1],
    migrationsRequired: [1, 2, 3],
  },
};
```

### 5.4 Feature gating por schema

```typescript
export type SchemaFeature =
  | 'memory_relations_table'
  | 'memory_events_replay'
  | 'twin_snapshots'
  | 'knowledge_concepts_graph'
  | 'learner_auth'
  | 'reflection_reports';

export const FEATURE_MIN_SCHEMA: Record<SchemaFeature, SemverTuple> = {
  memory_relations_table: [2, 0, 0],
  memory_events_replay: [2, 0, 0],
  twin_snapshots: [2, 0, 0],
  knowledge_concepts_graph: [2, 0, 0],
  learner_auth: [2, 0, 0],
  reflection_reports: [2, 0, 0],
};

export function isFeatureAvailable(
  feature: SchemaFeature,
  currentSchema: SemverTuple
): boolean {
  return compareSemver(currentSchema, FEATURE_MIN_SCHEMA[feature]) >= 0;
}
```

### 5.5 Leitura runtime

```typescript
export async function readSchemaSemver(db: Database): Promise<SchemaVersionMeta> {
  const row = await db.get<{ value: string }>(
    `SELECT value FROM settings WHERE key = 'schema_semver'`
  );
  if (!row) {
    return { major: 1, minor: 0, patch: 0, appliedMigrations: [1], lastMigrationAt: 0, checksum: '' };
  }
  const parsed = JSON.parse(row.value);
  const checksumRow = await db.get<{ value: string }>(
    `SELECT value FROM settings WHERE key = 'schema_checksum'`
  );
  return {
    ...parsed,
    checksum: checksumRow?.value ?? '',
  };
}
```

---

## 6. Política de Deprecação

### 6.1 Ciclo de vida de artefactos schema

```mermaid
stateDiagram-v2
    [*] --> Active: CREATE
    Active --> Deprecated: Release N+1 docs
    Deprecated --> Removed: Release N+3 MAJOR
    Removed --> [*]

    note right of Deprecated
        App ainda lê/escreve
        Warning em dev
    end note

    note right of Removed
        Migration DROP
        MAJOR bump
    end note
```

### 6.2 Níveis de deprecação

| Nível | Duração mínima | App behaviour | Schema change |
|-------|----------------|---------------|---------------|
| D0 Active | — | Normal | — |
| D1 Soft deprecated | 2 minor releases | Console warn dev | Nenhuma |
| D2 Hard deprecated | 1 major release | Read-only campo | COMMENT (docs) |
| D3 Removed | — | Ignorado | DROP COLUMN/TABLE |

### 6.3 Itens deprecados Fase 2

| Artefacto | Estado | Substituto | Remoção prevista |
|-----------|--------|------------|------------------|
| `memories.metadata.relations[]` | D1 | `memory_relations` | 3.0.0 |
| `lessons.topic_id` (uso exclusivo) | D1 | `knowledge_concepts` | 3.0.0 |
| `consolidation_logs` (Part 4 doc) | D2 | `consolidation_runs` | 3.0.0 |
| `digital_twins` sem snapshots | D0 | `twin_snapshots` | — |

### 6.4 Processo de deprecação

```
1. Documentar em 05_Versioning.md + CHANGELOG
2. Adicionar @deprecated JSDoc em tipos TS
3. Migration MINOR: nenhuma alteração DDL
4. Telemetry local (analytics_events): deprecation_warning
5. Após período D1+D2: migration MAJOR com DROP
6. Bump schema MAJOR
```

---

## 7. Backward Compatibility — Padrões

### 7.1 Alterações seguras (MINOR/PATCH)

| Padrão | Exemplo | App antigo |
|--------|---------|------------|
| ADD TABLE | knowledge_concepts | Ignora tabela |
| ADD COLUMN DEFAULT | memories.cognitive_weight DEFAULT 0.5 | INSERT OK |
| ADD INDEX | idx_mastery_pack_score | Transparente |
| ADD TRIGGER | trg_new | Transparente se não viola |
| Relax CHECK | +1 enum value | App antigo não usa valor |

### 7.2 Alterações breaking (MAJOR)

| Padrão | Exemplo | Mitigação |
|--------|---------|-----------|
| DROP COLUMN | remove metadata | Export + migration |
| RENAME COLUMN | topic_id → concept_id | VIEW temporária |
| DROP TABLE | consolidation_logs | Export dados |
| Tighten CHECK | remove enum value | Data migration prévia |
| Change type | TEXT → INTEGER | Multi-step migration |

### 7.3 Padrão expand-contract

Para renomear coluna sem downtime:

```
Release N (MINOR):
  1. ADD COLUMN concept_id
  2. App escreve em topic_id E concept_id
  3. Backfill concept_id FROM topic_id

Release N+1 (MINOR):
  4. App lê concept_id, escreve concept_id
  5. topic_id deprecated D1

Release N+2 (MAJOR):
  6. DROP COLUMN topic_id
```

---

## 8. Algoritmos

### 8.1 Validação no bootstrap

```
ENTRADA: db, appRequirements
SAÍDA: BootstrapResult

1. schema = readSchemaSemver(db)
2. SE compareSemver(schema, appRequirements.minSchema) < 0:
     a. runMigrations(db) até targetSchema
     b. schema = readSchemaSemver(db)
3. SE compareSemver(schema, appRequirements.minSchema) < 0:
     RETORNAR SCHEMA_INCOMPATIBLE (migration failed)
4. SE compareSemver(schema, appRequirements.maxSchema) > 0:
     RETORNAR SCHEMA_INCOMPATIBLE (app too old)
5. checksum = computeGlobalSchemaChecksum()
6. SE schema.checksum != '' AND schema.checksum != checksum:
     RETORNAR CHECKSUM_MISMATCH
7. RETORNAR success
```

### 8.2 Global schema checksum

```typescript
export async function computeGlobalSchemaChecksum(db: Database): Promise<string> {
  const ddl = await db.all<{ sql: string }>(
    `SELECT sql FROM sqlite_master
     WHERE type IN ('table', 'index', 'trigger')
       AND name NOT LIKE 'sqlite_%'
     ORDER BY type, name`
  );
  const concatenated = ddl.map(r => r.sql).join('\n');
  return createHash('sha256').update(concatenated).digest('hex');
}
```

Checksum recalculado após cada migration bem-sucedida e persistido em `settings.schema_checksum`.

### 8.3 Bump semver após migration

```typescript
export function bumpSemverForMigration(
  current: SemverTuple,
  migrationType: 'additive_ddl' | 'data_fix' | 'index_only' | 'breaking'
): SemverTuple {
  switch (migrationType) {
    case 'breaking':
      return [current[0] + 1, 0, 0];
    case 'additive_ddl':
      return [current[0], current[1] + 1, 0];
    case 'data_fix':
    case 'index_only':
      return [current[0], current[1], current[2] + 1];
  }
}
```

### 8.4 Negociação restore backup

```
ENTRADA: backupSchema, currentApp
SAÍDA: restore | block | migrate

1. SE backupSchema MAJOR > app.maxSchema: BLOCK (update app)
2. SE backupSchema MAJOR < app.minSchema: MIGRATE após restore
3. SE backupSchema MINOR > app.maxSchema MINOR dentro mesmo MAJOR:
     WARN + feature gate (disable new features)
4. RESTORE backup
5. runMigrations() até app.targetSchema
```

---

## 9. Tabelas de Decisão

### 9.1 Quando incrementar MAJOR

| Pergunta | Se sim → MAJOR |
|----------|----------------|
| App 0.2.x deixa de abrir DB após upgrade? | ✅ |
| Dados existentes requerem transformação destrutiva? | ✅ |
| Coluna removida que app antigo escrevia? | ✅ |
| Apenas novo índice? | ❌ PATCH |
| Nova tabela opcional? | ❌ MINOR |

### 9.2 schema_semver vs schema_migrations.version

| Aspeto | schema_semver | schema_migrations.version |
|--------|---------------|----------------------------|
| Granularidade | Semântica contrato | Ficheiro físico |
| Consumidor | App features, docs | Migrator |
| Pode saltar? | Não sequencial (2.0.0→2.0.2) | Sequencial 1,2,3,4 |
| Fonte de verdade UX | schema_semver | — |
| Fonte de verdade técnica | Ambos (cross-check) | schema_migrations |

### 9.3 Documentar vs implementar versão

| Alteração | Atualizar 05_Versioning | Atualizar migration |
|-----------|-------------------------|---------------------|
| Nova tabela Fase 2 | ✅ | ✅ |
| Fix typo comment | ❌ | ❌ |
| Novo índice perf | ✅ PATCH | ✅ |
| Deprecation D1 | ✅ | ❌ |

---

## 10. Invariantes de Versionamento

| ID | Invariante | Enforcement |
|----|------------|-------------|
| INV-VER-01 | schema_semver presente após 0002 | verifySchema |
| INV-VER-02 | semver monotónico (nunca decrementa) | migrate.ts |
| INV-VER-03 | MAJOR breaking documentado 30 dias antes | Processo |
| INV-VER-04 | checksum atualizado pós-migration | Algorithm §8.2 |
| INV-VER-05 | App declara min/max schema em código | APP_SCHEMA_REQUIREMENTS |
| INV-VER-06 | Feature gate verifica schema antes de usar tabela Fase 2 | isFeatureAvailable |
| INV-VER-07 | Backup metadata inclui schema_semver | M13 export |
| INV-VER-08 | Deprecation D3 só em MAJOR | PR review |

---

## 11. Comunicação de Versão

### 11.1 UI — About screen

```
Base de dados: v2.0.1
Migrações aplicadas: 3
Última migração: 25 Jun 2025
```

### 11.2 Logs diagnóstico

```typescript
logger.info('schema.version', {
  semver: semverToString([schema.major, schema.minor, schema.patch]),
  migrations: schema.appliedMigrations,
  checksum: schema.checksum.slice(0, 8),
});
```

### 11.3 Export GDPR (M13)

Backup JSON inclui secção:

```json
{
  "exportVersion": "1.0",
  "schemaSemver": "2.0.1",
  "exportedAt": "2025-06-25T12:00:00Z",
  "data": { ... }
}
```

---

## 12. Roadmap de Versões

### 12.1 Planeado

| Schema | Release | Conteúdo |
|--------|---------|----------|
| 2.1.0 | Q3 2025 | FTS5 em chunks.content |
| 2.2.0 | Q4 2025 | learner multi-profile (tabela profiles) |
| 3.0.0 | Q1 2026 | Remove metadata.relations, topic_id legacy |

### 12.2 Diagrama evolução

```mermaid
timeline
    title Schema Semver Roadmap
    section 2025 H1
        1.0.0 : MVP 16 tables
    section 2025 H2
        2.0.0 : 24 tables + triggers
        2.0.x : patches + backfill
        2.1.0 : FTS5
    section 2026
        3.0.0 : breaking cleanup
```

---

## 13. Testes de Versionamento

| ID | Teste | Input | Esperado |
|----|-------|-------|----------|
| VER-T-01 | compareSemver equal | 2.0.0 vs 2.0.0 | 0 |
| VER-T-02 | compareSemver less | 2.0.0 vs 2.1.0 | -1 |
| VER-T-03 | isCompatible in range | db 2.0.1, app 2.0.x | true |
| VER-T-04 | block major ahead | db 3.0.0, app 2.0.0 | false |
| VER-T-05 | feature gate | schema 1.0.0, memory_events | false |
| VER-T-06 | checksum match | pós-migration | equal |
| VER-T-07 | semver bump additive | 2.0.0 + MINOR | 2.1.0 |
| VER-T-08 | deprecation warn | metadata.relations write | console warn |

```bash
pnpm test:unit -- --grep "semver"
pnpm test:integration -- --grep "schema-version"
```

---

## 14. Critérios de Aceite — AC-M02-05

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M02-05-01 | schema_semver persistido em settings | Integration |
| AC-M02-05-02 | compareSemver e isCompatible testados | VER-T-01..04 |
| AC-M02-05-03 | Matriz app↔schema documentada | §4 |
| AC-M02-05-04 | Política deprecação D0-D3 | §6 |
| AC-M02-05-05 | FEATURE_MIN_SCHEMA para 6 features | §5.4 |
| AC-M02-05-06 | Global checksum algoritmo | VER-T-06 |
| AC-M02-05-07 | expand-contract exemplificado | §7.3 |
| AC-M02-05-08 | Backup export inclui schemaSemver | M13 cross-test |
| AC-M02-05-09 | Roadmap 2.1.0 e 3.0.0 | §12 |
| AC-M02-05-10 | INV-VER-01 a INV-VER-08 | Review |

---

## 15. Referências Cruzadas

| Documento | Relação |
|-----------|---------|
| [04_Migrations.md](./04_Migrations.md) | Bump semver por migration |
| [01_ER_Model_Complete.md](./01_ER_Model_Complete.md) | Contrato tabelas |
| [00_README.md](./00_README.md) | SchemaVersionMeta |
| [Part 8 — 05_Migrations.md](../../CogniLearnOS_Part8_Data_Layer/05_Migrations.md) | Baseline |
| [M13 Export](../M13_Seguranca/03_Export.md) | schemaSemver em backup |
| [M13 Backup](../M13_Seguranca/02_Backup.md) | Restore negotiation |

---

## 16. Apêndice — CHANGELOG schema

### 2.0.0 (2025-06)

**Added:**
- Tabelas: learner_auth, knowledge_concepts, concept_edges, memory_relations, memory_events, twin_snapshots, consolidation_runs, reflection_reports
- 12 triggers integridade
- settings.schema_semver, settings.schema_checksum

**Deprecated:**
- memories.metadata.relations (usar memory_relations)

**Breaking:** Nenhum (additive release)

### 2.0.1 (2025-06)

**Changed:**
- Data backfill memory_relations desde metadata

### 2.0.2 (2025-06)

**Added:**
- idx_mastery_learner_pack_score

### 1.0.0 (2025-05)

**Added:**
- Schema inicial 16 tabelas MVP

---

## 17. Apêndice — Perguntas frequentes

**P: App 0.2.0 abre DB com schema 2.0.1?**  
R: Sim, COMPAT-01 — campos novos ignorados; migrations 0003 não obrigatórias para leitura.

**P: Posso fazer downgrade de app?**  
R: Sim se schema MAJOR igual. Dados em tabelas Fase 2 ignorados por app 0.1.x mas preservados.

**P: Quando bump MAJOR para 3.0.0?**  
R: Quando remover `memories.metadata.relations` e `lessons.topic_id` após período deprecação.

**P: schema_migrations.version pode divergir de patch semver?**  
R: Sim — version=5 (0005) pode mapear schema 2.0.3; cross-check via appliedMigrations array.

---

## 18. Apêndice — Template ADR breaking change

```markdown
# ADR-0XX: Schema MAJOR bump para 3.0.0

## Status
Proposed

## Context
Remoção de memories.metadata.relations após 2 releases deprecação.

## Decision
- Migration 0006: DROP não aplicável a JSON; limpar key via UPDATE
- MAJOR 3.0.0
- App min 0.4.0

## Consequences
- App < 0.4.0 bloqueado em DB 3.0.0
- Export obrigatório antes de upgrade
```

---

## 19. Glossário Versionamento

| Termo | Definição |
|-------|-----------|
| **Schema semver** | Versão MAJOR.MINOR.PATCH do contrato de dados |
| **Migration version** | Inteiro sequencial em schema_migrations |
| **Forward compatible** | App antigo lê DB novo |
| **Backward compatible** | App novo lê DB antigo (com migration) |
| **Expand-contract** | Padrão migração zero-downtime |
| **Feature gate** | Verificação schema antes de usar feature |

---

## 20. Apêndice — Sincronização CI/CD

O pipeline de release valida alinhamento entre código, migrations e documentação de versão:

| Gate CI | Comando | Falha se |
|---------|---------|----------|
| Schema drift | `pnpm db:check` | SQL ≠ schema TS |
| Semver consistency | script `verify-schema-semver.ts` | APP_SCHEMA_REQUIREMENTS desalinhado com 05 |
| Migration coverage | `verifyMigrationsApplied()` | appliedMigrations incompleto |
| Doc freshness | review manual M02 | MAJOR bump sem update 05 |

Script `verify-schema-semver.ts` (core/shared/tooling):

```typescript
import { APP_SCHEMA_REQUIREMENTS, SCHEMA_VERSION_V2_0_0 } from '../src/infrastructure/database/version';
import { readFileSync } from 'fs';

const doc = readFileSync('docs/phase2/M02_SQLite_Design/05_Versioning.md', 'utf-8');
const match = doc.match(/\| 2\.0\.0 \| 0002 \|/);
if (!match) {
  console.error('05_Versioning.md missing 2.0.0 entry');
  process.exit(1);
}

for (const [appVer, req] of Object.entries(APP_SCHEMA_REQUIREMENTS)) {
  const target = req.targetSchema.join('.');
  if (!doc.includes(target)) {
    console.warn(`Doc may be stale for app ${appVer} target ${target}`);
  }
}
```

Este gate garante que releases não shippem com contratos de versão divergentes da documentação de engenharia.

---

## 21. Changelog do documento

| Versão doc | Data | Alterações |
|------------|------|------------|
| 2.0.0 | 2025-06 | Versão inicial Fase 2 |
| 1.0.0 | 2025-05 | Rascunho baseado Part 8 |
