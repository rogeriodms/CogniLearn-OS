# Testes de Integração

## Objetivo

Especificar **testes de integração** entre engines do CogniLearn OS: Memory + Learning, pipeline RAG, fluxo de eventos, migrations e consistência cross-context.

## Escopo

| Integração | Prioridade | AC relacionados |
|------------|------------|-----------------|
| Learning → Memory → Analytics | P0 | AC-RF007, AC-RF009-02 |
| Session → Digital Twin | P0 | AC-MEM-001 |
| RAG import → retrieve | P0 | AC-RF004, AC-RF010 |
| EventBus idempotência | P0 | M4 milestone |
| Migrations up/down | P0 | NFR-DATA-002 |
| Auth → Profile | P0 | AC-RF001-02 |

## Infraestrutura

### SQLite in-memory

```typescript
// tools/quality/create-test-db.ts
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';

export function createTestDb() {
  const sqlite = new Database(':memory:');
  sqlite.pragma('journal_mode = WAL');
  const db = drizzle(sqlite);
  migrate(db, { migrationsFolder: './drizzle/migrations' });
  return { db, sqlite };
}
```

### Composition root de teste

```typescript
export function createIntegrationTestApp() {
  const { db } = createTestDb();
  const eventBus = new InProcessEventBus();
  const llm = new StubLlmAdapter();

  const memory = createMemoryModule({ db, eventBus });
  const analytics = createAnalyticsModule({ db, eventBus, memoryQueryPort: memory.queryPort });
  const learning = createLearningModule({ db, eventBus, memory, llm, analytics });

  analytics.registerEventHandlers(eventBus);
  memory.registerEventHandlers(eventBus);

  return { db, eventBus, learning, memory, analytics, llm };
}
```

## Suite 1 — Memory + Learning

### INT-ML-001 — Attempt actualiza mastery

```typescript
describe('Learning → Memory integration', () => {
  it('INT-ML-001: attempt correcto incrementa mastery', async () => {
    const { learning, memory } = createIntegrationTestApp();
    const { sessionId } = await learning.startSession({ learnerId, packId });

    await learning.submitAnswer({
      sessionId,
      conceptId: 'concept-past-tense',
      answer: 'walked',
      outcome: 'correct',
    });

    const mastery = await memory.getMastery(learnerId, 'concept-past-tense');
    expect(mastery).toBeGreaterThan(0);
  });
});
```

### INT-ML-002 — Sessão completa actualiza Twin

```typescript
it('INT-ML-002: sessão completa reflecte no Digital Twin', async () => {
  const { learning, memory } = createIntegrationTestApp();
  await runFullSession(learning, { activityCount: 5 });

  const twin = await memory.getDigitalTwin(learnerId);
  expect(twin.engagementHistory.sessionsCompleted).toBe(1);
  expect(twin.mastery.globalScore).toBeGreaterThan(0);
});
```

### INT-ML-003 — Eventos emitidos em ordem

```typescript
it('INT-ML-003: fluxo emite SessionStarted → AttemptRecorded → MasteryUpdated → SessionCompleted', async () => {
  const events: string[] = [];
  eventBus.subscribeAll((e) => events.push(e.eventType));

  await runFullSession(learning, { activityCount: 3 });

  expect(events).toContain('SessionStarted');
  expect(events.filter(e => e === 'AttemptRecorded')).toHaveLength(3);
  expect(events).toContain('SessionCompleted');
});
```

## Suite 2 — Learning + Analytics

### INT-LA-001 — Dashboard actualizado pós-sessão

```typescript
it('INT-LA-001: AC-RF009-02 métricas actualizadas após sessão', async () => {
  const { learning, analytics } = createIntegrationTestApp();

  const before = await analytics.getDashboard(learnerId, { period: '7d' });
  await runFullSession(learning, { activityCount: 5 });
  const after = await analytics.getDashboard(learnerId, { period: '7d' });

  expect(after.summary.sessionsCompleted).toBe(before.summary.sessionsCompleted + 1);
  expect(after.summary.studyTime.totalMinutes).toBeGreaterThan(before.summary.studyTime.totalMinutes);
});
```

### INT-LA-002 — Idempotência de eventos

```typescript
it('INT-LA-002: replay de eventId não duplica agregados', async () => {
  const envelope = mockSessionCompletedEvent();
  await analytics.ingest(envelope);
  await analytics.ingest(envelope); // replay

  const dash = await analytics.getDashboard(learnerId, { period: '7d' });
  expect(dash.summary.sessionsCompleted).toBe(1);
});
```

### INT-LA-003 — Mastery timeline consistente

```typescript
it('INT-LA-003: AC-RF009-05 timeline coerente com memory', async () => {
  await runFullSession(learning, { activityCount: 10 });
  const report = await analytics.validateMasteryConsistency(learnerId);
  expect(report.valid).toBe(true);
});
```

## Suite 3 — RAG Pipeline

### Fixture — Mini Knowledge Pack

```
tests/fixtures/mini-english-pack.ckp/
├── manifest.json
├── knowledge_graph.json
├── lessons/lesson-01.md
└── embeddings/index.bin
```

### INT-RAG-001 — Import e indexação

```typescript
describe('RAG pipeline integration', () => {
  it('INT-RAG-001: import .ckp indexa chunks', async () => {
    const { content, rag } = createRagTestApp();
    const result = await content.importPack('./tests/fixtures/mini-english-pack.ckp');

    expect(result.status).toBe('success');
    expect(result.chunkCount).toBeGreaterThan(0);

    const stats = await rag.getIndexStats(result.packId);
    expect(stats.embeddingCount).toBe(result.chunkCount);
  });
});
```

### INT-RAG-002 — Retrieval relevante

```typescript
it('INT-RAG-002: query retorna chunks do conceito correcto', async () => {
  await content.importPack(MINI_PACK);
  const results = await rag.retrieve({
    packId: 'mini-english',
    query: 'past tense regular verbs',
    topK: 5,
  });

  expect(results.length).toBeGreaterThan(0);
  expect(results[0].similarity).toBeGreaterThan(0.5);
  expect(results[0].conceptIds).toContain('concept-past-tense');
});
```

### INT-RAG-003 — Teacher usa RAG + LLM

```typescript
it('INT-RAG-003: explicação inclui citações de chunks', async () => {
  const explanation = await teacher.explain({
    conceptId: 'concept-past-tense',
    learnerId,
  });

  expect(explanation.citations.length).toBeGreaterThan(0);
  expect(explanation.text).toBeTruthy();
});
```

### INT-RAG-004 — Pack corrompido rejeitado

```typescript
it('INT-RAG-004: AC-RF010 pack inválido não corrompe DB', async () => {
  await expect(content.importPack('./tests/fixtures/corrupt.ckp'))
    .rejects.toThrow(/checksum|schema/i);

  const packs = await content.listPacks();
  expect(packs).toHaveLength(0);
});
```

## Suite 4 — Migrations

### INT-MIG-001 — Up/down reversível

```typescript
it('INT-MIG-001: NFR-DATA-002 migration up/down', async () => {
  const { db, sqlite } = createTestDb();
  const latest = getLatestMigration();

  await migrateDown(db, latest);
  await migrateUp(db, latest);

  const tables = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  expect(tables.map(t => t.name)).toContain('analytics_events');
});
```

## Suite 5 — Persistência e Restart

### INT-PER-001 — Dados sobrevivem reinício

```typescript
it('INT-PER-001: AC-RF001-02 perfil persiste após reabrir DB', async () => {
  const path = tmpFile('test.db');
  const app1 = createAppWithDbPath(path);
  await app1.profile.create({ displayName: 'Ana' });
  app1.close();

  const app2 = createAppWithDbPath(path);
  const profile = await app2.profile.get();
  expect(profile.displayName).toBe('Ana');
});
```

## Suite 6 — Planner + Memory

### INT-PL-001 — Plano adapta com mastery baixo

```typescript
it('INT-PL-001: planner prioriza conceitos com mastery < 0.6', async () => {
  await seedMastery(learnerId, { 'concept-a': 0.3, 'concept-b': 0.9 });
  const plan = await planner.generateNextSession({ learnerId, packId });

  expect(plan.activities[0].conceptId).toBe('concept-a');
});
```

## Configuração Vitest Integration

```typescript
// vitest.config.integration.ts
export default defineConfig({
  test: {
    include: ['tests/integration/**/*.integration.test.ts'],
    testTimeout: 30_000,
    pool: 'forks', // isolamento DB
    sequence: { concurrent: false }, // evitar race em :memory: partilhado
  },
});
```

## Execução

```bash
pnpm test:integration
pnpm test:integration -- --filter memory-learning
```

## CI

| Job | Paralelo | Artefactos |
|-----|----------|------------|
| `integration` | Por suite | Logs, DB dump em falha |

## Debugging

| Problema | Solução |
|----------|---------|
| FK violation | Verificar ordem de seed |
| Evento não processado | Handler registado no setup? |
| Flaky timing | `await eventBus.flush()` |

## Referências

- Unit: [02_Unit_Tests.md](./02_Unit_Tests.md)
- E2E: [04_E2E.md](./04_E2E.md)
- RAG: Parte 6 — RAG Engine
- Quality API: [10_Quality_API.md](./10_Quality_API.md)
