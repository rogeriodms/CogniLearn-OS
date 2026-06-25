# Arquitectura de Dados

## Objetivo

Descrever a **arquitectura da camada de persistência** do CogniLearn OS: posicionamento no monorepo, fronteiras entre engines, padrões de acesso e decisões de modelagem.

---

## Posicionamento no Monorepo

```
packages/shared/
└── src/
    └── infrastructure/
        ├── db/
        │   ├── connection.ts       # openDatabase, pragmas
        │   └── transaction.ts
        ├── schema/
        │   ├── learners.ts
        │   ├── sessions.ts
        │   ├── memories.ts
        │   └── index.ts              # re-export unified schema
        ├── migrations/
        │   ├── 0001_initial.sql
        │   └── meta/
        ├── repositories/
        │   ├── LearnerRepository.ts
        │   ├── SessionRepository.ts
        │   └── ...
        └── cache/
            └── LruCache.ts
```

**Regra**: schema e migrações vivem em `packages/shared` — **não** duplicados em cada engine.

---

## Diagrama de Camadas

```
┌─────────────────────────────────────────────────────────┐
│  Engines (domain + application)                         │
│  learning · memory · rag · content · analytics · twin   │
├─────────────────────────────────────────────────────────┤
│  Port Interfaces (ILearnerRepository, ISessionRepository)│
├─────────────────────────────────────────────────────────┤
│  Repository Implementations (Drizzle)                   │
├─────────────────────────────────────────────────────────┤
│  Drizzle ORM + Schema Types                             │
├─────────────────────────────────────────────────────────┤
│  SQLite 3 (expo-sqlite)                                 │
└─────────────────────────────────────────────────────────┘
```

Os engines dependem de **portas** (interfaces); as implementações Drizzle ficam em `infrastructure/repositories/`.

---

## Single Database, Multiple Bounded Contexts

Um único ficheiro `cognilearn.db` serve todos os engines. Os bounded contexts são separados **logicamente** por:

1. Prefixo de tabela (quando útil).
2. Repositórios dedicados por agregado.
3. Convenções de ownership (quem pode INSERT/UPDATE).

```mermaid
erDiagram
    learners ||--o{ sessions : has
    learners ||--|| digital_twins : has
    learners ||--o{ memories : has
    learners ||--o{ reviews : has
    learners ||--o{ mastery_scores : has
    learners ||--o{ goals : has
    learners ||--o{ exercise_attempts : makes
    knowledge_packs ||--o{ lessons : contains
    lessons ||--o{ exercises : contains
    sessions ||--o{ exercise_attempts : contains
    knowledge_packs ||--o{ chunks : contains
    chunks ||--|| embeddings : has
    learners ||--o{ analytics_events : generates
```

---

## Ownership Matrix

| Tabela | Owner (writes) | Readers |
|--------|----------------|---------|
| `learners` | mobile bootstrap | todos |
| `sessions` | learning-engine | analytics, twin |
| `lessons`, `exercises` | content-engine | learning-engine |
| `exercise_attempts` | learning-engine | analytics, memory |
| `memories` | memory-engine | rag, twin |
| `reviews` | memory-engine, planner | learning |
| `mastery_scores` | memory-engine | planner, analytics, twin |
| `digital_twins` | digital-twin | mobile UI |
| `goals` | planner-engine | mobile UI |
| `knowledge_packs` | content-engine | rag, learning |
| `chunks`, `embeddings` | rag-engine | rag-engine |
| `analytics_events` | analytics-engine | analytics-engine |
| `settings` | mobile, engines | todos |

**Regra**: apenas o owner executa INSERT/UPDATE/DELETE; readers usam SELECT via repositórios expostos.

---

## Padrão Repository

```typescript
// Port (domain layer do engine)
interface ISessionRepository {
  create(session: Session): Promise<Session>;
  findById(id: string): Promise<Session | null>;
  findActiveByLearner(learnerId: string): Promise<Session | null>;
  update(id: string, partial: Partial<Session>): Promise<Session>;
}

// Adapter (shared infrastructure)
class DrizzleSessionRepository implements ISessionRepository {
  constructor(private readonly db: DrizzleDatabase) {}

  async findActiveByLearner(learnerId: string): Promise<Session | null> {
    const row = await this.db.query.sessions.findFirst({
      where: and(
        eq(sessions.learnerId, learnerId),
        eq(sessions.status, 'active'),
      ),
    });
    return row ? mapToSession(row) : null;
  }
}
```

---

## Modelagem de IDs e Timestamps

```typescript
// Geração de ID
import { randomUUID } from 'expo-crypto';
const id = randomUUID();

// Timestamps — sempre INTEGER milliseconds UTC
const now = Date.now();
```

| Campo | Tipo SQL | Tipo TS |
|-------|----------|---------|
| `id` | `TEXT PRIMARY KEY` | `string` |
| `created_at` | `INTEGER NOT NULL` | `Date` (mode: timestamp_ms) |
| `updated_at` | `INTEGER NOT NULL` | `Date` |
| `metadata` | `TEXT DEFAULT '{}'` | `Record<string, unknown>` |

---

## Transacções

Operações multi-tabela **obrigam** transacção:

```typescript
await db.transaction(async (tx) => {
  await tx.insert(exerciseAttempts).values(attempt);
  await tx.update(masteryScores).set({ score: newScore, updatedAt: now })
    .where(eq(masteryScores.id, masteryId));
  await tx.insert(analyticsEvents).values(event);
});
```

### Casos que exigem transacção

| Operação | Tabelas |
|----------|---------|
| Submit answer | `exercise_attempts`, `mastery_scores`, `memories?`, `analytics_events` |
| Complete session | `sessions`, `reviews`, `analytics_events` |
| Install pack | `knowledge_packs`, `lessons`, `exercises`, `chunks` |
| Consolidate memory | `memories`, `digital_twins` |

---

## Separação SQL vs FileSystem

| Dado | SQLite | FileSystem |
|------|--------|------------|
| Texto de lições | ✓ (`lessons.content`) | |
| Metadados de pack | ✓ | |
| Assets (imagens, áudio) | | ✓ `packs/{id}/` |
| Modelo GGUF | | ✓ `models/` |
| Embeddings | ✓ (BLOB) | |
| Backup export | | ✓ `backups/*.zip` |

---

## Integridade Referencial

- `FOREIGN KEY ... ON DELETE CASCADE` para dados dependentes do learner.
- `ON DELETE RESTRICT` para `lessons` referenciados por `sessions` activas.
- `knowledge_packs` → `lessons`: CASCADE ao desinstalar pack.

```sql
PRAGMA foreign_keys = ON; -- obrigatório em cada conexão
```

---

## Concorrência

| Cenário | Estratégia |
|---------|------------|
| Leitura durante escrita | WAL mode |
| Duas writes simultâneas | SQLite serializa; retry com backoff |
| UI + background ingest | Fila de writes no content-engine |

```typescript
async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (e) {
      if (!isSqliteBusy(e) || i === maxRetries - 1) throw e;
      await sleep(50 * (i + 1));
    }
  }
  throw new Error('unreachable');
}
```

---

## Eventos de Domínio e Persistência

Fluxo padrão:

1. Use case valida regras de domínio.
2. Repository persiste em transacção.
3. Após commit, emite evento (`SessionCompleted`).
4. Handlers (twin, analytics) reagem com writes adicionais.

**Nunca** emitir evento antes do commit.

---

## Versionamento de Schema

Tabela meta:

```sql
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL,
  checksum TEXT NOT NULL
);
```

Versão actual do MVP: **1** (migration `0001_initial`).

---

## Performance — Directrizes

| Query | Índice |
|-------|--------|
| Sessão activa por learner | `idx_sessions_learner_status` |
| Reviews due | `idx_reviews_due` |
| Mastery por learner | `idx_mastery_learner` |
| Analytics por período | `idx_analytics_learner_ts` |
| Chunks por pack | `idx_chunks_pack` |

Ver [02_SQLite_Schema.md](./02_SQLite_Schema.md) para DDL completo de índices.

---

## Testes da Camada de Dados

| Nível | Abordagem |
|-------|-----------|
| Unit | Repositórios com SQLite in-memory (`better-sqlite3` em Node) |
| Integration | Migrations + seed + queries reais |
| Mobile | Detox com DB de teste em `tmp/` |

---

## Anti-Patterns

1. SQL raw espalhado nos engines.
2. Múltiplos ficheiros `.db` por feature.
3. JSON sem validação Zod na deserialização.
4. Deletes em cascata sem confirmação UI (packs).
5. Analytics com UPDATE (deve ser append-only).

---

## Próximo Documento

[02_SQLite_Schema.md](./02_SQLite_Schema.md) — DDL completo de todas as tabelas.
