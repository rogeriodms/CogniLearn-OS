# M02 — SQLite Design

> **Módulo:** M02_SQLite_Design  
> **Fase:** 2 — Engenharia Implementável  
> **Versão do módulo:** 2.0.0  
> **Última atualização:** Junho 2025  
> **Estado:** 🟢 Especificação completa

---

## 1. Objetivo e Escopo

Este módulo documenta o **design físico completo** da camada de persistência SQLite do CogniLearn OS na Fase 2. Cobre:

- Modelo entidade-relacionamento expandido (24 tabelas)
- DDL completo com tipos, defaults e comentários de domínio
- Estratégia de índices orientada a workloads reais (mobile offline-first)
- Constraints (FK, CHECK, UNIQUE, triggers de integridade)
- Pipeline de migrações com Drizzle ORM
- Versionamento semântico do schema e compatibilidade retroativa

### Fora de escopo

- Implementação de repositórios (ver M01 + Part 8 `04_Repositories.md`)
- Criptografia SQLCipher (ver M13 + Part 8 `08_Encryption.md`)
- Lógica de domínio dos vetores cognitivos (ver M03)
- Algoritmos de memória (ver M04)

---

## 2. Contexto — Evolução Fase 1 → Fase 2

| Aspeto | Fase 1 (`Part8/02_SQLite_Schema.md`) | Fase 2 (este módulo) |
|--------|--------------------------------------|----------------------|
| Tabelas | 16 | **24** (+8 tabelas de suporte) |
| Índices | ~35 | **~72** (parciais, compostos, JSON) |
| Triggers | 0 documentados | **12** triggers de integridade |
| Event sourcing | Implícito | Tabela `memory_events` explícita |
| Grafo semântico | Em metadata JSON | Tabela `memory_relations` |
| Versionamento twin | Campo `version` | + `twin_snapshots` histórico |
| Schema semver | Não formalizado | `schema_semver` em meta |

### Novas tabelas (Fase 2)

| # | Tabela | Propósito |
|---|--------|-----------|
| 17 | `knowledge_concepts` | Registo canónico de conceitos por pack |
| 18 | `concept_edges` | Grafo de pré-requisitos entre conceitos |
| 19 | `memory_relations` | Arestas semânticas entre memórias |
| 20 | `memory_events` | Event log append-only para memórias |
| 21 | `twin_snapshots` | Histórico versionado do Digital Twin |
| 22 | `consolidation_runs` | Auditoria de execuções de consolidação |
| 23 | `reflection_reports` | Relatórios do Reflection Engine |
| 24 | `learner_auth` | Credenciais locais (PIN hash, biometria flag) |

---

## 3. Arquitetura da Camada de Dados

```mermaid
graph TB
    subgraph App["apps/mobile"]
        UI[UI Screens]
        BS[Bootstrap]
    end

    subgraph Core["core/"]
        REPO[Repositories]
        DOM[Domain Services]
    end

    subgraph Infra["packages/shared/infrastructure"]
        DRZ[Drizzle ORM]
        MIG[migrate.ts]
        SCH[schema/*.ts]
    end

    subgraph SQLite["SQLite (expo-sqlite)"]
        CORE_TBL[(Core: learners, settings)]
        LEARN_TBL[(Learning: packs, lessons, sessions)]
        MEM_TBL[(Memory: memories, relations, events)]
        TWIN_TBL[(Twin: digital_twins, snapshots)]
        RAG_TBL[(RAG: chunks, embeddings)]
        META_TBL[(Meta: migrations, consolidation)]
    end

    UI --> DOM
    BS --> MIG
    DOM --> REPO
    REPO --> DRZ
    MIG --> DRZ
    DRZ --> SCH
    DRZ --> SQLite
```

---

## 4. Convenções Globais

### 4.1 Tipos e formatos

| Convenção | Valor | Notas |
|-----------|-------|-------|
| Primary Key | `TEXT` UUID v4 | `crypto.randomUUID()` |
| Timestamps | `INTEGER` Unix ms UTC | Nunca `DATETIME` string |
| JSON | `TEXT` | `DEFAULT '{}'` ou `'[]'`; validar em app |
| Embeddings | `BLOB` | Float32Array 384 dims = 1536 bytes |
| Booleans | `INTEGER` 0/1 | Sem tipo BOOLEAN nativo |
| Enums | `TEXT` + `CHECK` | Ou tabela lookup se > 8 valores |
| Soft delete | `status` column | Preferir a `DELETE` físico |
| Nomes | `snake_case` | Tabelas plural, FK `{entity}_id` |

### 4.2 Políticas de FK

| Política | Quando usar | Exemplo |
|----------|-------------|---------|
| `ON DELETE CASCADE` | Filhos sem sentido sem pai | `memories → learners` |
| `ON DELETE RESTRICT` | Conteúdo referenciado historicamente | `sessions → lessons` |
| `ON DELETE SET NULL` | Referência opcional | `goals → pack_id` |

### 4.3 Limites operacionais

| Recurso | Limite MVP | Limite hard |
|---------|------------|-------------|
| Tamanho DB | 500 MB | 2 GB (alerta UI) |
| Memórias ativas/learner | 10 000 | 50 000 (arquivar) |
| Eventos memory_events | 100 000 | Compactar após 90 dias |
| Twin snapshots | 50 | Rotação automática |
| JSON column size | 64 KB | Rejeitar insert |

---

## 5. Mapa de Documentos

| Doc | Título | Conteúdo principal |
|-----|--------|-------------------|
| **00** (este) | README | Visão geral, convenções, mapa |
| **01** | ER Model Complete | Diagrama Mermaid + DDL 24 tabelas |
| **02** | Indexes | Índices por workload + EXPLAIN |
| **03** | Constraints | FK, CHECK, triggers, invariantes |
| **04** | Migrations | Drizzle Kit, journal, bootstrap |
| **05** | Versioning | Schema semver, compat, deprecation |

### Ordem de leitura

```
00_README → 01_ER_Model → 03_Constraints → 02_Indexes → 04_Migrations → 05_Versioning
```

---

## 6. Workloads e Requisitos de Performance

### 6.1 Queries críticas (P95 target)

| ID | Query | Target P95 | Tabela(s) |
|----|-------|------------|-----------|
| Q-01 | Twin por learnerId | < 5 ms | `digital_twins` |
| Q-02 | Reviews due hoje | < 15 ms | `reviews` |
| Q-03 | Memórias ativas por tipo | < 25 ms | `memories` |
| Q-04 | Top-20 memórias por importance | < 30 ms | `memories` |
| Q-05 | Sessão ativa do learner | < 5 ms | `sessions` |
| Q-06 | Mastery por pack | < 20 ms | `mastery_scores` |
| Q-07 | Chunks por pack (RAG) | < 50 ms | `chunks` |
| Q-08 | Eventos memory desde cursor | < 40 ms | `memory_events` |
| Q-09 | Relações de uma memória | < 15 ms | `memory_relations` |
| Q-10 | Analytics últimos 7 dias | < 80 ms | `analytics_events` |

### 6.2 Padrões de acesso

```mermaid
pie title Distribuição de I/O (estimativa MVP)
    "Read: Twin + Memories" : 45
    "Read: Learning content" : 25
    "Write: Attempts + Events" : 20
    "Write: Consolidation batch" : 7
    "Read: RAG retrieval" : 3
```

---

## 7. Contratos TypeScript — Infraestrutura

```typescript
/** Versão semântica do schema persistido em settings */
export interface SchemaVersionMeta {
  major: number;
  minor: number;
  patch: number;
  appliedMigrations: number[];
  lastMigrationAt: number;
  checksum: string;
}

/** Resultado do bootstrap de BD */
export interface DatabaseBootstrapResult {
  success: boolean;
  schemaVersion: SchemaVersionMeta;
  migrationDurationMs: number;
  tablesVerified: string[];
  error?: DatabaseError;
}

export type DatabaseErrorCode =
  | 'MIGRATION_FAILED'
  | 'CHECKSUM_MISMATCH'
  | 'SCHEMA_INCOMPATIBLE'
  | 'CORRUPTION_DETECTED'
  | 'DISK_FULL';

export interface DatabaseError {
  code: DatabaseErrorCode;
  message: string;
  migrationVersion?: number;
  recoverable: boolean;
}

/** Configuração de conexão SQLite */
export interface SqliteConfig {
  filename: string;
  enableWAL: boolean;
  busyTimeoutMs: number;
  foreignKeys: boolean;
  journalMode: 'WAL' | 'DELETE';
  cacheSizeKb: number;
}

export const DEFAULT_SQLITE_CONFIG: SqliteConfig = {
  filename: 'cognilearn.db',
  enableWAL: true,
  busyTimeoutMs: 5000,
  foreignKeys: true,
  journalMode: 'WAL',
  cacheSizeKb: 8192,
};
```

---

## 8. Agrupamento Lógico de Tabelas

### 8.1 Domínio Core (identidade)

- `learners` — perfil do estudante
- `settings` — KV global da app
- `learner_auth` — autenticação local

### 8.2 Domínio Learning (conteúdo + sessões)

- `knowledge_packs`, `lessons`, `exercises`
- `knowledge_concepts`, `concept_edges`
- `sessions`, `exercise_attempts`
- `goals`

### 8.3 Domínio Memory (cognição)

- `memories`, `memory_relations`, `memory_events`
- `mastery_scores`, `reviews`
- `reflection_reports`
- `consolidation_runs`

### 8.4 Domínio Twin (vista materializada)

- `digital_twins`, `twin_snapshots`

### 8.5 Domínio RAG (recuperação)

- `chunks`, `embeddings`

### 8.6 Domínio Analytics

- `analytics_events`

### 8.7 Domínio Meta

- `schema_migrations`

---

## 9. Diagrama de Dependências (ordem de criação)

```mermaid
graph TD
    L[learners] --> LA[learner_auth]
    L --> DT[digital_twins]
    L --> G[goals]
    L --> M[memories]
    L --> R[reviews]
    L --> MS[mastery_scores]
    L --> S[sessions]
    L --> AE[analytics_events]
    L --> CR[consolidation_runs]
    L --> RR[reflection_reports]
    L --> TS[twin_snapshots]

    KP[knowledge_packs] --> LS[lessons]
    KP --> EX[exercises]
    KP --> CH[chunks]
    KP --> KC[knowledge_concepts]
    KP --> G
    KP --> MS

    LS --> EX
    LS --> S
    LS --> CE[concept_edges]

    KC --> CE

    S --> EA[exercise_attempts]
    EX --> EA

    M --> MR[memory_relations]
    M --> ME[memory_events]

    CH --> EM[embeddings]

    SET[settings] 
    SM[schema_migrations]
```

---

## 10. Integração com Drizzle ORM

Localização no monorepo:

```
packages/shared/src/infrastructure/
├── database/
│   ├── client.ts              # openDatabase()
│   ├── schema/
│   │   ├── learners.ts
│   │   ├── learning.ts
│   │   ├── memory.ts
│   │   ├── twin.ts
│   │   ├── rag.ts
│   │   ├── analytics.ts
│   │   └── index.ts           # export * + relations
│   └── migrations/
│       ├── 0001_initial.sql
│       ├── 0002_phase2_extensions.sql
│       └── meta/
└── repositories/
```

### Comando de desenvolvimento

```bash
cd packages/shared
pnpm db:generate    # drizzle-kit generate
pnpm db:check       # verificar drift schema ↔ SQL
pnpm db:studio      # inspeção visual (dev only)
```

---

## 11. Tabelas de Decisão

### 11.1 Quando usar JSON vs coluna normalizada?

| Critério | JSON (`TEXT`) | Coluna normalizada |
|----------|---------------|-------------------|
| Consultado em WHERE frequente | ❌ | ✅ |
| Estrutura variável por tipo | ✅ | ❌ |
| Precisa de FK | ❌ | ✅ |
| Tamanho estável < 5 campos | ❌ | ✅ |
| Metadata extensível | ✅ | ❌ |

**Exemplo:** `digital_twins.data` = JSON (leitura whole-row).  
**Exemplo:** `reviews.due_at` = INTEGER (query diária).

### 11.2 Quando criar tabela auxiliar vs embed em metadata?

| Situação | Decisão Fase 2 |
|----------|----------------|
| Relações N:N entre memórias | `memory_relations` (tabela) |
| Histórico de mastery por dia | `mastery_scores` + analytics events |
| Vetores cognitivos | Dentro de `digital_twins.data` (M03) |
| Pré-requisitos de conceitos | `concept_edges` (tabela) |

---

## 12. Invariantes de Domínio (nível persistência)

| ID | Invariante | Enforcement |
|----|------------|-------------|
| INV-DB-01 | Um learner tem no máximo 1 sessão `active` | UNIQUE partial index |
| INV-DB-02 | `mastery_scores.score` ∈ [0, 1] | CHECK constraint |
| INV-DB-03 | `memories.importance` decresce monotonicamente com decay | Trigger + app |
| INV-DB-04 | `digital_twins.version` incrementa monotonicamente | Trigger BEFORE UPDATE |
| INV-DB-05 | `memory_events` é append-only | Trigger bloqueia UPDATE/DELETE |
| INV-DB-06 | FK sempre habilitadas | PRAGMA foreign_keys=ON |
| INV-DB-07 | UUIDs válidos em todas PKs | CHECK regex app-level |
| INV-DB-08 | Timestamps `updated_at >= created_at` | Trigger |
| INV-DB-09 | Twin snapshot só se version aumentou | App + trigger |
| INV-DB-10 | `concept_edges` sem ciclos diretos | App (DFS na importação) |

---

## 13. Critérios de Aceite — M02

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M02-00-01 | README lista 24 tabelas e mapa de docs | Review doc |
| AC-M02-00-02 | Convenções alinhadas com Part 8 | Diff com Fase 1 |
| AC-M02-00-03 | Workloads têm targets P95 definidos | Benchmark suite |
| AC-M02-00-04 | Contratos TS exportáveis em `packages/shared` | `tsc --noEmit` |
| AC-M02-00-05 | Ordem de criação respeita FKs | Migration test |
| AC-M02-00-06 | Invariantes INV-DB-01 a INV-DB-10 documentadas | Constraint tests |
| AC-M02-00-07 | Diagrama ER referencia todos os módulos dependentes | Cross-ref M03/M04 |
| AC-M02-00-08 | Limites operacionais têm alertas UI especificados | M09 wireframe |

---

## 14. Rastreabilidade RF

| Requisito | Tabelas relacionadas |
|-----------|---------------------|
| RF-001 Perfil | `learners`, `goals`, `settings` |
| RF-002 Auth local | `learner_auth` |
| RF-004 RAG | `chunks`, `embeddings`, `knowledge_packs` |
| RF-005 Planeamento | `sessions`, `mastery_scores`, `concept_edges` |
| RF-007 Mastery | `mastery_scores`, `memories` |
| RF-008 Digital Twin | `digital_twins`, `twin_snapshots` |
| RF-009 Analytics | `analytics_events` |
| RF-010 Knowledge Packs | `knowledge_packs`, `knowledge_concepts` |

---

## 15. Segurança e Privacidade (persistência)

| Aspeto | Implementação |
|--------|---------------|
| PIN | Apenas hash Argon2id em `learner_auth.pin_hash` |
| PII mínima | `learners.display_name` opcional anonimizado |
| Export | JSON de todas tabelas learner-scoped |
| Wipe | `DELETE FROM` cascade a partir de `learners` |
| Backup | Encriptado AES-256-GCM (M13) |

---

## 16. Testes de Schema

```bash
# Suite de schema (M11)
pnpm test:integration -- --grep "schema"

# Verificar integridade FK
sqlite3 cognilearn.db "PRAGMA foreign_key_check;"

# Verificar índices usados
sqlite3 cognilearn.db "EXPLAIN QUERY PLAN SELECT ..."
```

### Fixtures

| Fixture | Descrição |
|---------|-----------|
| `empty.db` | Pós-migration sem dados |
| `seed-learner.db` | 1 learner, 1 pack, 10 memórias |
| `stress-memories.db` | 10k memórias para benchmark índices |
| `corrupt-checksum.db` | Migration checksum inválido (teste recovery) |

---

## 17. Glossário

| Termo | Definição |
|-------|-----------|
| **DDL** | Data Definition Language — CREATE TABLE, INDEX, etc. |
| **WAL** | Write-Ahead Logging — modo journal SQLite para concorrência |
| **Partial index** | Índice com cláusula WHERE |
| **Materialized view** | `digital_twins` — computada, persistida |
| **Event sourcing** | `memory_events` — log imutável de mudanças |
| **Schema semver** | Versão MAJOR.MINOR.PATCH do contrato de dados |

---

## 18. Referências Cruzadas

| Documento | Relação |
|-----------|---------|
| [Part 8 — 02_SQLite_Schema.md](../../CogniLearnOS_Part8_Data_Layer/02_SQLite_Schema.md) | Baseline Fase 1 (16 tabelas) |
| [Part 8 — 03_Drizzle_ORM.md](../../CogniLearnOS_Part8_Data_Layer/03_Drizzle_ORM.md) | Config Drizzle |
| [Part 8 — 05_Migrations.md](../../CogniLearnOS_Part8_Data_Layer/05_Migrations.md) | Estratégia base |
| [M01 Domain Model](../M01_Domain_Model/00_README.md) | Entidades de domínio |
| [M03 Digital Twin](../M03_Digital_Twin/00_README.md) | Serialização em `digital_twins.data` |
| [M04 Memory Engine](../M04_Memory_Engine/00_README.md) | Tabelas memory_* |
| [M11 Testing](../M11_Testing/00_README.md) | Fixtures e benchmarks |

---

## 19. Changelog do Módulo

| Versão | Data | Alterações |
|--------|------|------------|
| 2.0.0 | 2025-06 | Expansão 16→24 tabelas, triggers, event sourcing |
| 1.0.0 | 2025-05 | Espelho Part 8 (pré-Fase 2) |

---

## 20. Próximo Documento

➡️ [01_ER_Model_Complete.md](./01_ER_Model_Complete.md) — diagrama ER completo e DDL das 24 tabelas.
