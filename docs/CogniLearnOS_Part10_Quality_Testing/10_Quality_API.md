# Quality API — Utilitários de Teste

## Objetivo

Definir a **API de utilitários de teste** partilhados do CogniLearn OS: factories, fixtures, mocks, harness de integração e helpers exportados para uso em unit, integration e E2E.

## Localização

```
tools/quality/
├── package.json                    # @cognilearn/testing
├── src/
│   ├── index.ts
│   ├── factories/
│   ├── fixtures/
│   ├── mocks/
│   ├── harness/
│   ├── clocks/
│   └── assertions/
└── README.md
```

## Instalação (dev dependency)

```json
{
  "devDependencies": {
    "@cognilearn/testing": "workspace:*"
  }
}
```

```typescript
import {
  createTestDb,
  createIntegrationTestApp,
  createLearner,
  createSessionCompletedEvent,
  FixedClock,
  StubLlmAdapter,
} from '@cognilearn/testing';
```

---

## Database Harness

### createTestDb

```typescript
interface TestDbOptions {
  migrations?: boolean;      // default true
  seed?: boolean;            // default false
  encryption?: boolean;      // default false (SQLCipher opcional)
}

interface TestDb {
  db: DrizzleDatabase;
  sqlite: Database;
  close(): void;
  reset(): void;
}

function createTestDb(options?: TestDbOptions): TestDb;
```

### createIntegrationTestApp

```typescript
interface IntegrationTestApp {
  db: DrizzleDatabase;
  eventBus: InProcessEventBus;
  learning: ILearningService;
  memory: IMemoryService;
  analytics: IAnalyticsService;
  rag: IRagService;
  llm: ILlmPort;
  reset(): Promise<void>;
  close(): void;
}

function createIntegrationTestApp(options?: {
  llm?: ILlmPort;
  clock?: IClock;
  seed?: SeedProfile;
}): IntegrationTestApp;
```

---

## Factories

### Learner e Perfil

```typescript
function createLearner(overrides?: Partial<Learner>): Learner;

function createLearnerProfile(overrides?: Partial<LearnerProfile>): LearnerProfile;

function createGoal(overrides?: Partial<Goal>): Goal;
```

```typescript
// Uso
const learner = createLearner({ displayName: 'Ana Test' });
const profile = createLearnerProfile({
  learnerId: learner.id,
  learningGoals: [createGoal({ title: 'Inglês B1' })],
});
```

### Learning

```typescript
function createSession(overrides?: Partial<LearningSession>): LearningSession;

function createAttempt(overrides?: Partial<Attempt>): Attempt;

function createActivity(overrides?: Partial<Activity>): Activity;

/** Simula sessão completa com N tentativas */
async function runFullSession(
  learning: ILearningService,
  options: {
    learnerId?: string;
    packId?: string;
    activityCount?: number;
    correctRate?: number;
  },
): Promise<{ sessionId: string; attempts: Attempt[] }>;
```

### Memory e Mastery

```typescript
function createMasteryRecord(overrides?: Partial<MasteryRecord>): MasteryRecord;

function createEpisodicMemory(overrides?: Partial<EpisodicMemory>): EpisodicMemory;

function createDigitalTwin(overrides?: Partial<DigitalTwin>): DigitalTwin;

async function seedMastery(
  learnerId: string,
  scores: Record<string, number>,
): Promise<void>;
```

### Analytics Events

```typescript
function createDomainEventEnvelope<T>(
  eventType: string,
  payload: T,
  overrides?: Partial<DomainEventEnvelope<T>>,
): DomainEventEnvelope<T>;

function createSessionStartedEvent(overrides?: Partial<SessionStartedPayload>): DomainEventEnvelope;

function createSessionCompletedEvent(overrides?: Partial<SessionCompletedPayload>): DomainEventEnvelope;

function createAttemptRecordedEvent(overrides?: Partial<AttemptRecordedPayload>): DomainEventEnvelope;

function createMasteryUpdatedEvent(overrides?: Partial<MasteryUpdatedPayload>): DomainEventEnvelope;

function createReviewCompletedEvent(overrides?: Partial<ReviewCompletedPayload>): DomainEventEnvelope;
```

```typescript
// Exemplo
const event = createSessionCompletedEvent({
  learnerId,
  activeDurationMin: 35,
  score: 0.82,
});
await analytics.ingest(event);
```

### Content / RAG

```typescript
function createMiniKnowledgePack(): string; // path para .ckp temp

function createManifest(overrides?: Partial<PackManifest>): PackManifest;

function createChunk(overrides?: Partial<DocumentChunk>): DocumentChunk;
```

---

## Mocks e Stubs

### StubLlmAdapter

```typescript
class StubLlmAdapter implements ILlmPort {
  constructor(responses?: Record<string, string>);

  setResponse(templateId: string, text: string): void;

  async complete(request: LlmRequest): Promise<LlmResponse>;

  getCallHistory(): LlmRequest[];
}
```

Respostas default em `fixtures/llm-stub-responses.json`:

```json
{
  "teacher-explain": "Past tense is used for completed actions...",
  "examiner-evaluate": "{\"outcome\":\"correct\",\"score\":1.0,\"feedback\":\"Well done!\"}",
  "reflection-summary": "You made good progress on irregular verbs."
}
```

### MockEventBus

```typescript
class MockEventBus implements IEventBus {
  published: DomainEventEnvelope[];

  subscribe(type: string, handler: EventHandler): void;

  async publish(event: DomainEventEnvelope): Promise<void>;

  getEventsByType(type: string): DomainEventEnvelope[];

  clear(): void;
}
```

### MockRepositories

```typescript
function createInMemoryMasteryRepo(): IMasteryRepository;
function createInMemoryAnalyticsEventRepo(): IAnalyticsEventRepository;
function createInMemoryProfileRepo(): IProfileRepository;
```

---

## Clocks

```typescript
interface IClock {
  now(): Date;
  todayLocal(): string;
}

class FixedClock implements IClock {
  constructor(isoDate: string, timezone?: string);
  advance(ms: number): void;
  advanceDays(days: number): void;
}

class SystemClock implements IClock;
```

```typescript
// Teste de streak
const clock = new FixedClock('2026-06-25T23:00:00+01:00');
const streak = calculateStreak(sessions, clock);
clock.advanceDays(1); // meia-noite passou
```

---

## Assertions Customizadas

```typescript
/** AC-RF009-05 */
function expectMasteryGlobalCoherent(
  global: number,
  conceptScores: Record<string, number>,
  weights?: Record<string, number>,
): void;

/** Verifica envelope de evento válido */
function expectValidDomainEvent(envelope: unknown): asserts envelope is DomainEventEnvelope;

/** AC-RF007-01 */
function expectScoreInRange(score: number): void;

/** SEC — resposta não contém injection */
function expectNoInjectionLeakage(text: string): void;

/** Performance */
function expectLatencyUnder(fn: () => Promise<void>, maxMs: number): Promise<void>;
```

Registo Vitest:

```typescript
// vitest.setup.ts
import * as matchers from '@cognilearn/testing/matchers';
expect.extend(matchers);
```

---

## Fixtures

```
tools/quality/fixtures/
├── llm-stub-responses.json
├── mini-english-pack.ckp
├── corrupt-pack.ckp
├── retrieval-ground-truth.json
├── e2e-seed.sql
└── learners/
    ├── ana-beginner.json
    └── bruno-advanced.json
```

### loadFixture

```typescript
function loadFixture<T>(name: string): T;

// loadFixture<RetrievalGroundTruth[]>('retrieval-ground-truth.json')
```

---

## Network Monitor (E2E / Security)

```typescript
class NetworkMonitor {
  static async start(): Promise<NetworkMonitor>;

  getCalls(): NetworkCall[];

  getCallsExcludingAllowlist(allowlist?: string[]): NetworkCall[];

  assertZeroExternalCalls(): void;

  stop(): void;
}

interface NetworkCall {
  url: string;
  host: string;
  method: string;
  timestamp: number;
}
```

---

## Seed Profiles

```typescript
type SeedProfile = 'empty' | 'onboarding-complete' | 'active-learner' | 'e2e';

async function seedDatabase(db: DrizzleDatabase, profile: SeedProfile): Promise<{
  learnerId: string;
  packId: string;
}>;
```

| Profile | Conteúdo |
|---------|----------|
| `empty` | Schema apenas |
| `onboarding-complete` | Perfil + auth + pack English |
| `active-learner` | + 10 sessões + mastery variado |
| `e2e` | Determinístico para Maestro |

---

## Tags de Aceitação

```typescript
/**
 * Decorator / helper para marcar testes de AC
 */
function acceptance(acId: string, requirementId: string) {
  return (name: string, fn: () => Promise<void>) => {
    it(`[${acId}] ${name}`, async () => {
      await fn();
    }, { meta: { acceptance: acId, requirement: requirementId } });
  };
}

// Uso
acceptance('AC-RF009-05', 'RF-009')(
  'mastery global coerente',
  async () => { ... },
);
```

---

## Export para Analytics Testing

```typescript
// Re-export de @cognilearn/analytics-engine/testing
export { createAnalyticsModule } from '@cognilearn/analytics-engine/testing';
export { createInMemoryAnalyticsDb } from '@cognilearn/analytics-engine/testing';
```

---

## Scripts CLI

```bash
# Gerar relatório de aceitação
pnpm --filter @cognilearn/testing acceptance:report

# Criar mini pack para testes
pnpm --filter @cognilearn/testing fixture:pack

# Validar todos os fixtures
pnpm --filter @cognilearn/testing fixture:validate
```

---

## Boas Práticas

| Prática | Razão |
|---------|-------|
| Usar factories em vez de objetos inline | Consistência e manutenção |
| `reset()` entre testes de integração | Isolamento |
| `FixedClock` para tempo | Determinismo |
| `StubLlmAdapter` em CI | Velocidade |
| Tag `@acceptance` em AC tests | Rastreabilidade |

## Anti-patterns

| Evitar | Usar |
|--------|------|
| Copiar payloads de eventos | `createSessionCompletedEvent()` |
| `setTimeout` para esperar eventos | `await eventBus.flush()` |
| DB partilhado entre testes paralelos | `pool: 'forks'` ou DB por teste |
| Dados hardcoded UUIDs | `uuid()` em factory |

---

## Referências

- Integration: [03_Integration_Tests.md](./03_Integration_Tests.md)
- Unit: [02_Unit_Tests.md](./02_Unit_Tests.md)
- Acceptance: [09_Acceptance_Criteria.md](./09_Acceptance_Criteria.md)
- Analytics API: Parte 9 — `10_Analytics_API.md`
