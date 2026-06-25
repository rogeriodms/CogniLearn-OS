# M11 — Testes de Integração

> **Documento:** 03_Integration.md  
> **Módulo:** M11 Testing  
> **Localização:** `packages/*/tests/integration/`, `tools/integration/`  
> **Alinhamento:** Part 10 `03_Integration_Tests.md`

---

## 1. Objetivo e Escopo

Especificar **testes de integração** entre engines do CogniLearn OS: Memory + Learning + Analytics, pipeline RAG, EventBus, migrations SQLite e consistência cross-context — executados via Vitest com SQLite in-memory e composition root de teste.

### Dentro do escopo

- Infraestrutura `createTestDb()` e `createIntegrationTestApp()`
- Suites INT-ML-*, INT-LA-*, INT-RAG-*, INT-MIG-*, INT-PL-*
- Stub LLM determinístico
- Matriz paths alterados → suites obrigatórias
- CI gate G4

### Fora do escopo

- E2E UI → [04_E2E.md](./04_E2E.md)
- Benchmarks → [01_Benchmarks.md](./01_Benchmarks.md)

---

## 2. Contexto (Fase 1 → Fase 2)

| Fase 1 | Fase 2 | Evolução |
|--------|--------|----------|
| Suites INT-* | IDs mantidos | Rastreabilidade AC |
| SQLite in-memory | Drizzle migrate | `createTestDb()` unificado |
| Composition root | Factory completa | `tools/quality/integration-app.ts` |
| `pnpm test:integration` | turbo task | `dependsOn: build`, cache false |

---

## 3. Mapa de Integrações

| Integração | Prioridade | AC / RF |
|------------|------------|---------|
| Learning → Memory → Analytics | P0 | AC-RF007, AC-RF009-02 |
| Session → Digital Twin | P0 | AC-MEM-001 |
| RAG import → retrieve | P0 | AC-RF004, AC-RF010 |
| EventBus idempotência | P0 | ADR-008 |
| Migrations up/down | P0 | NFR-DATA-002 |
| Auth → Profile | P0 | AC-RF001-02 |
| Planner → Learning | P1 | RF-005 |
| Reflection → Memory | P2 | RF-006 |

```mermaid
flowchart LR
    subgraph IntegrationTests
        INT_ML[INT-ML Memory+Learning]
        INT_LA[INT-LA Learning+Analytics]
        INT_RAG[INT-RAG Pipeline]
        INT_MIG[INT-MIG Migrations]
    end

    LE[learning-engine] --> MEM[memory-engine]
    LE --> AN[analytics-engine]
    LE --> DT[digital-twin]
    RAG[rag-engine] --> CE[content-engine]
    MEM --> DT
    MEM --> AN
```

---

## 4. Infraestrutura de Teste

### SQLite in-memory

```typescript
// tools/quality/create-test-db.ts
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from '../../drizzle/schema';

export interface TestDbContext {
  db: ReturnType<typeof drizzle>;
  sqlite: Database.Database;
  close: () => void;
}

export function createTestDb(): TestDbContext {
  const sqlite = new Database(':memory:');
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: './drizzle/migrations' });

  return {
    db,
    sqlite,
    close: () => sqlite.close(),
  };
}
```

### EventBus in-process

```typescript
// tools/quality/in-process-event-bus.ts
import type { DomainEvent, DomainEventEnvelope } from '@cognilearn/shared';

export class InProcessEventBus {
  private handlers = new Map<string, Array<(e: DomainEventEnvelope) => Promise<void>>>();

  subscribe(eventType: string, handler: (e: DomainEventEnvelope) => Promise<void>): void {
    const list = this.handlers.get(eventType) ?? [];
    list.push(handler);
    this.handlers.set(eventType, list);
  }

  subscribeAll(handler: (e: DomainEventEnvelope) => Promise<void>): void {
    this.subscribe('*', handler);
  }

  async publish(envelope: DomainEventEnvelope): Promise<void> {
    const specific = this.handlers.get(envelope.eventType) ?? [];
    const wildcard = this.handlers.get('*') ?? [];
    await Promise.all([...specific, ...wildcard].map((h) => h(envelope)));
  }
}
```

### Composition root

```typescript
// tools/quality/integration-app.ts
import { createTestDb } from './create-test-db';
import { InProcessEventBus } from './in-process-event-bus';
import { StubLlmAdapter } from './stub-llm-adapter';
import { createMemoryModule } from '@cognilearn/memory-engine';
import { createAnalyticsModule } from '@cognilearn/analytics-engine';
import { createLearningModule } from '@cognilearn/learning-engine';
import { createLearner } from './factories/learner.factory';

export interface IntegrationTestApp {
  db: TestDbContext['db'];
  eventBus: InProcessEventBus;
  learning: ReturnType<typeof createLearningModule>;
  memory: ReturnType<typeof createMemoryModule>;
  analytics: ReturnType<typeof createAnalyticsModule>;
  llm: StubLlmAdapter;
  close: () => void;
}

export function createIntegrationTestApp(): IntegrationTestApp {
  const { db, close: closeDb } = createTestDb();
  const eventBus = new InProcessEventBus();
  const llm = new StubLlmAdapter();

  const memory = createMemoryModule({ db, eventBus });
  const analytics = createAnalyticsModule({
    db,
    eventBus,
    memoryQueryPort: memory.queryPort,
  });
  const learning = createLearningModule({
    db,
    eventBus,
    memoryPort: memory.commandPort,
    memoryQueryPort: memory.queryPort,
    llmPort: llm,
    analyticsPort: analytics.ingestPort,
  });

  analytics.registerEventHandlers(eventBus);
  memory.registerEventHandlers(eventBus);

  return { db, eventBus, learning, memory, analytics, llm, close: closeDb };
}

export async function seedLearner(app: IntegrationTestApp) {
  const learner = createLearner();
  // persist via profile repository
  return learner;
}
```

---

## 5. Suite INT-ML — Memory + Learning

### INT-ML-001 — Attempt actualiza mastery

```typescript
// tools/integration/memory-learning.test.ts
import { describe, it, expect, afterEach } from 'vitest';
import {
  createIntegrationTestApp,
  seedLearner,
} from '../quality/integration-app';

describe('INT-ML: Learning → Memory', () => {
  let app: ReturnType<typeof createIntegrationTestApp>;

  afterEach(() => app?.close());

  it('INT-ML-001: attempt correcto incrementa mastery', async () => {
    app = createIntegrationTestApp();
    const learner = await seedLearner(app);

    const { sessionId } = await app.learning.startSession({
      learnerId: learner.id,
      packId: 'english-mvp',
    });

    await app.learning.submitAnswer({
      sessionId,
      conceptId: 'concept-past-tense',
      answer: 'walked',
      outcome: 'correct',
    });

    const mastery = await app.memory.getMastery(learner.id, 'concept-past-tense');
    expect(mastery).toBeGreaterThan(0);
  });
});
```

### INT-ML-002 — Sessão completa actualiza Twin

```typescript
it('INT-ML-002: sessão completa reflecte no Digital Twin', async () => {
  app = createIntegrationTestApp();
  const learner = await seedLearner(app);

  await runFullSession(app.learning, {
    learnerId: learner.id,
    packId: 'english-mvp',
    activityCount: 5,
  });

  const twin = await app.memory.getDigitalTwin(learner.id);
  expect(twin.engagementHistory.sessionsCompleted).toBe(1);
  expect(twin.mastery.globalScore).toBeGreaterThan(0);
});
```

### INT-ML-003 — Ordem de eventos

```typescript
it('INT-ML-003: emite SessionStarted → AttemptRecorded → MasteryUpdated → SessionCompleted', async () => {
  app = createIntegrationTestApp();
  const events: string[] = [];
  app.eventBus.subscribeAll(async (e) => events.push(e.eventType));

  const learner = await seedLearner(app);
  await runFullSession(app.learning, { learnerId: learner.id, activityCount: 3 });

  expect(events).toContain('SessionStarted');
  expect(events.filter((e) => e === 'AttemptRecorded')).toHaveLength(3);
  expect(events).toContain('MasteryUpdated');
  expect(events).toContain('SessionCompleted');
});
```

### INT-ML-004 — Attempt incorrecto reduz mastery

```typescript
it('INT-ML-004: attempt incorrecto reduz mastery dentro de bounds', async () => {
  app = createIntegrationTestApp();
  const learner = await seedLearner(app);

  await app.memory.setMastery(learner.id, 'concept-past-tense', 0.8);
  const { sessionId } = await app.learning.startSession({ learnerId: learner.id, packId: 'english-mvp' });

  await app.learning.submitAnswer({
    sessionId,
    conceptId: 'concept-past-tense',
    answer: 'walk',
    outcome: 'incorrect',
  });

  const mastery = await app.memory.getMastery(learner.id, 'concept-past-tense');
  expect(mastery).toBeLessThan(0.8);
  expect(mastery).toBeGreaterThanOrEqual(0);
});
```

---

## 6. Suite INT-LA — Learning + Analytics

### INT-LA-001 — Dashboard pós-sessão

```typescript
it('INT-LA-001: AC-RF009-02 métricas actualizadas após sessão', async () => {
  app = createIntegrationTestApp();
  const learner = await seedLearner(app);

  const before = await app.analytics.getDashboard(learner.id, { period: '7d' });
  await runFullSession(app.learning, { learnerId: learner.id, activityCount: 5 });
  const after = await app.analytics.getDashboard(learner.id, { period: '7d' });

  expect(after.summary.sessionsCompleted).toBe(before.summary.sessionsCompleted + 1);
  expect(after.summary.studyTime.totalMinutes).toBeGreaterThan(
    before.summary.studyTime.totalMinutes,
  );
});
```

### INT-LA-002 — Idempotência

```typescript
it('INT-LA-002: replay de eventId não duplica agregados', async () => {
  app = createIntegrationTestApp();
  const envelope = mockSessionCompletedEvent();

  await app.analytics.ingest(envelope);
  await app.analytics.ingest(envelope);

  const dash = await app.analytics.getDashboard('learner-test-001', { period: '7d' });
  expect(dash.summary.sessionsCompleted).toBe(1);
});
```

### INT-LA-003 — Mastery timeline consistente

```typescript
it('INT-LA-003: AC-RF009-05 timeline coerente com memory', async () => {
  app = createIntegrationTestApp();
  const learner = await seedLearner(app);

  await runFullSession(app.learning, { learnerId: learner.id, activityCount: 10 });
  const report = await app.analytics.validateMasteryConsistency(learner.id);
  expect(report.valid).toBe(true);
  expect(report.discrepancies).toHaveLength(0);
});
```

### INT-LA-004 — Streak após sessão

```typescript
it('INT-LA-004: streak incrementa após sessão no mesmo dia', async () => {
  app = createIntegrationTestApp();
  const learner = await seedLearner(app);

  await runFullSession(app.learning, { learnerId: learner.id, activityCount: 3 });
  const dash = await app.analytics.getDashboard(learner.id, { period: '7d' });

  expect(dash.summary.streak.current).toBeGreaterThanOrEqual(1);
});
```

---

## 7. Suite INT-RAG — Pipeline RAG

### Fixture Mini Knowledge Pack

```
tools/integration/fixtures/mini-english-pack/
├── manifest.json
├── content/
│   └── past-tense.json
└── embeddings/                   # optional pre-computed
```

```typescript
// tools/integration/rag-pipeline.test.ts
import { createRagIntegrationApp } from '../quality/rag-integration-app';
import { loadMiniPack } from '../quality/fixtures/mini-pack';

describe('INT-RAG: RAG Pipeline', () => {
  it('INT-RAG-001: AC-RF004 import pack indexa chunks', async () => {
    const app = createRagIntegrationApp();
    const pack = loadMiniPack();

    const result = await app.content.importPack(pack);
    expect(result.chunkCount).toBeGreaterThan(0);

    const stats = await app.rag.getIndexStats(pack.id);
    expect(stats.vectorCount).toBe(result.chunkCount);
  });

  it('INT-RAG-002: retrieve retorna conceitos relevantes', async () => {
    const app = createRagIntegrationApp();
    await app.content.importPack(loadMiniPack());

    const results = await app.rag.retrieve({
      query: 'past tense regular verbs',
      topK: 5,
    });

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].conceptIds).toContain('concept-past-tense');
  });

  it('INT-RAG-003: AC-RF010 pack inválido rejeitado', async () => {
    const app = createRagIntegrationApp();
    const invalidPack = { manifest: { version: 'not-semver' } };

    await expect(app.content.importPack(invalidPack as any)).rejects.toThrow(/semver/);
  });
});
```

---

## 8. Suite INT-MIG — Migrations

```typescript
// tools/integration/migrations.test.ts
describe('INT-MIG: Drizzle migrations', () => {
  it('INT-MIG-001: migrate up cria schema completo', () => {
    const { db, sqlite, close } = createTestDb();
    const tables = sqlite.prepare(
      "SELECT name FROM sqlite_master WHERE type='table'",
    ).all() as { name: string }[];

    expect(tables.map((t) => t.name)).toContain('learners');
    expect(tables.map((t) => t.name)).toContain('mastery_records');
    expect(tables.map((t) => t.name)).toContain('analytics_events');
    close();
  });

  it('INT-MIG-002: migrate down/up idempotente', async () => {
    await exec('pnpm db:migrate:down');
    await exec('pnpm db:migrate');
    const app = createIntegrationTestApp();
    const learner = await seedLearner(app);
    expect(learner.id).toBeDefined();
    app.close();
  });
});
```

---

## 9. Suite INT-PL — Planner + Learning

```typescript
it('INT-PL-001: plano de sessão respeita mastery baixo prioritário', async () => {
  app = createIntegrationTestApp();
  const learner = await seedLearner(app);

  await app.memory.setMastery(learner.id, 'concept-past-tense', 0.2);
  await app.memory.setMastery(learner.id, 'concept-present-simple', 0.9);

  const plan = await app.learning.previewSessionPlan({
    learnerId: learner.id,
    packId: 'english-mvp',
  });

  const firstActivity = plan.activities[0];
  expect(firstActivity.conceptIds).toContain('concept-past-tense');
});
```

---

## 10. Helper runFullSession

```typescript
// tools/quality/run-full-session.ts
export async function runFullSession(
  learning: LearningModule,
  opts: { learnerId: string; packId?: string; activityCount?: number },
): Promise<{ sessionId: string }> {
  const { sessionId } = await learning.startSession({
    learnerId: opts.learnerId,
    packId: opts.packId ?? 'english-mvp',
  });

  const count = opts.activityCount ?? 5;
  for (let i = 0; i < count; i++) {
    await learning.submitAnswer({
      sessionId,
      conceptId: `concept-${i}`,
      answer: 'test-answer',
      outcome: i % 2 === 0 ? 'correct' : 'incorrect',
    });
  }

  await learning.completeSession({ sessionId });
  return { sessionId };
}
```

---

## 11. Comandos e Turborepo

```bash
# Suite completa
pnpm test:integration
# equivalente: pnpm turbo test:integration

# Filtro por suite
pnpm test:integration -- --grep "INT-ML"
pnpm test:integration -- --grep "INT-RAG"

# Pacote específico
pnpm --filter @cognilearn/memory-engine test:integration

# Com AC
pnpm test:integration -- --grep "AC-RF009"

# Debug single test
pnpm test:integration -- --grep "INT-ML-001" --reporter=verbose
```

### turbo.json

```json
{
  "test:integration": {
    "dependsOn": ["build"],
    "outputs": [],
    "cache": false,
    "env": ["NODE_ENV"]
  }
}
```

---

## 12. CI Gate G4 — Matriz paths → suites

| Paths alterados | Suites obrigatórias |
|-----------------|---------------------|
| `packages/memory-engine/**` | INT-ML-*, INT-LA-* |
| `packages/learning-engine/**` | INT-ML-*, INT-LA-*, INT-PL-* |
| `packages/analytics-engine/**` | INT-LA-* |
| `packages/rag-engine/**` | INT-RAG-* |
| `packages/content-engine/**` | INT-RAG-* |
| `drizzle/**` | INT-MIG-* |
| `packages/digital-twin/**` | INT-ML-002 |

```yaml
integration-test:
  runs-on: ubuntu-latest
  steps:
    - run: pnpm install --frozen-lockfile
    - run: pnpm turbo build
    - run: pnpm test:integration
  timeout-minutes: 10
```

| Critério | Threshold |
|----------|-----------|
| Suites P0 | 100% pass |
| Timeout job | 10 min |
| Flaky | 0 tolerance |

---

## 13. Ambientes

| Variável | Valor test | Descrição |
|----------|------------|-----------|
| `NODE_ENV` | `test` | Desactiva telemetria |
| `LLM_ADAPTER` | `stub` | Default CI |
| `TZ` | `UTC` | Consistência streak tests |
| `SQLITE_PATH` | `:memory:` | Default |

### test:integration:llm (local only)

```bash
LLM_ADAPTER=real LLM_MODEL_PATH=./models/qwen3-4b-q4_k_m.gguf \
  pnpm test:integration -- --grep "INT-LLM"
```

---

## 14. Troubleshooting

| Sintoma | Causa | Fix |
|---------|-------|-----|
| FK constraint fail | Ordem seed wrong | seedLearner antes de session |
| Event handler not called | registerEventHandlers omitido | composition root |
| Flaky streak | TZ local | `TZ=UTC` em vitest config |
| Migration fail | schema drift | `pnpm db:generate` |
| Timeout 10s | Deadlock eventBus | async handlers await |

---

## 15. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M11-03-01 | createIntegrationTestApp exportado | tools/quality |
| AC-M11-03-02 | INT-ML-001..004 passam | CI |
| AC-M11-03-03 | INT-LA-001 AC-RF009-02 | grep |
| AC-M11-03-04 | INT-MIG up/down | drizzle PR gate |
| AC-M11-03-05 | INT-RAG-003 semver validation | content-engine |
| AC-M11-03-06 | Job CI < 10 min | pipeline metrics |

---

## 16. Referências

- Part 10 `03_Integration_Tests.md`
- M02 SQLite Design — schema
- M04 Memory Engine — eventos
- M05 Learning Engine — sessão
- [02_Unit.md](./02_Unit.md)

*Atualizado: Junho 2026*
