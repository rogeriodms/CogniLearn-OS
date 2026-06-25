# Testes Unitários — Vitest por Pacote

## Objetivo

Especificar a organização, configuração e práticas de **testes unitários** com Vitest em cada pacote do monorepo CogniLearn OS.

## Ferramenta — Vitest

| Aspecto | Escolha |
|---------|---------|
| Runner | Vitest 2.x |
| Assertion | `expect` (jest-compatible) |
| Mocking | `vi.fn()`, `vi.mock()` |
| Coverage | `@vitest/coverage-v8` |
| Workspace | `vitest.workspace.ts` na raiz |

### Configuração base

```typescript
// vitest.config.base.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      thresholds: {
        lines: 70,
        branches: 65,
        functions: 70,
        statements: 70,
      },
    },
    testTimeout: 10_000,
  },
});
```

## Estrutura por Pacote

```
packages/<engine>/
├── src/
│   ├── domain/
│   ├── application/
│   └── infrastructure/
└── tests/
    ├── unit/
    │   ├── domain/
    │   ├── application/
    │   └── infrastructure/   # apenas lógica testável sem I/O
    ├── integration/
    └── fixtures/
```

## Pacotes e Prioridades

### Core — cobertura ≥ 85%

#### memory-engine

| Área | Exemplos de teste |
|------|-------------------|
| `MasteryRecord` | `applyAttempt` delta, bounds [0,1] |
| `MasteryScore` | VO immutability |
| SM-2 calculator | intervalos por quality |
| Consolidation rules | dedup threshold |
| Decay functions | half-life por tipo |

```typescript
// tests/unit/domain/mastery-record.test.ts
describe('MasteryRecord', () => {
  it('AR-LM-01: score permanece em [0, 1]', () => {
    const record = MasteryRecord.create(learnerId, conceptId, 0.95);
    const events = record.applyAttempt(AttemptOutcome.Correct);
    expect(record.score.value).toBeLessThanOrEqual(1);
  });
});
```

#### learning-engine

| Área | Testes |
|------|--------|
| Session state machine | transições válidas/inválidas |
| `SubmitAnswer` use case | mock ports |
| Activity scoring | média ponderada |

#### analytics-engine

| Área | Testes |
|------|--------|
| KPI calculators | study time, streak, confidence |
| Streak logic | meia-noite timezone |
| Mastery global | AC-RF009-05 coerência |
| Recommendation rules | ranking e dedup |
| Downsample | preservação de picos |

#### examiner-engine

| Área | Testes |
|------|--------|
| Rubrics | exact match |
| Partial credit | scoring 0-1 |
| Normalização resposta | trim, case |

### Supporting — cobertura ≥ 70%

| Pacote | Foco |
|--------|------|
| planner-engine | scheduling, mastery input |
| reflection-engine | template parsing |
| digital-twin | projection mappers |
| content-engine | manifest validation |
| teacher-engine | prompt variable injection |

### Generic — cobertura ≥ 60%

| Pacote | Foco |
|--------|------|
| rag-engine | chunking, similarity math |
| llm-runtime | queue, token counting |
| shared | validators, error types |

### apps/mobile

| Área | Ferramenta |
|------|------------|
| Hooks | `@testing-library/react-hooks` |
| Utils | Vitest |
| Componentes puros | React Testing Library |
| Screens completas | E2E (não unit) |

## Padrões de Teste

### AAA (Arrange-Act-Assert)

```typescript
it('calcula streak correctamente com sessão hoje', () => {
  // Arrange
  const clock = new FixedClock('2026-06-25T20:00:00+01:00');
  const sessions = [sessionOn('2026-06-24'), sessionOn('2026-06-25')];

  // Act
  const streak = calculateStreak(sessions, clock);

  // Assert
  expect(streak.current).toBe(2);
});
```

### Test doubles

| Tipo | Quando |
|------|--------|
| Stub | Retorno fixo (LLM) |
| Mock | Verificar chamadas (repositories) |
| Fake | SQLite in-memory (integration, não unit) |
| Spy | Logger |

### Naming convention

```
<unidade>.test.ts
describe: nome da classe ou função
it: 'comportamento esperado quando condição'
```

Exemplo: `'incrementa streak quando sessão qualificada no dia actual'`

## Domain — Regras Estrictas

Testes de domínio **não mockam** dentro do agregado:

```typescript
// ✅ Correcto — testar agregado real
const session = LearningSession.start({ learnerId, packId });
session.submitAttempt(attempt);
expect(session.status).toBe('active');

// ❌ Evitar — mockar lógica interna do agregado
vi.spyOn(session, 'calculateScore').mockReturnValue(0.9);
```

## Application — Use Cases

Ports sempre mockadas:

```typescript
const masteryRepo = { save: vi.fn(), findByConcept: vi.fn() };
const useCase = new RecordAttemptUseCase(masteryRepo, eventBus);
await useCase.execute(dto);
expect(eventBus.publish).toHaveBeenCalledWith(expect.objectContaining({
  eventType: 'AttemptRecorded',
}));
```

## Parametrized Tests

```typescript
it.each([
  [AttemptOutcome.Correct, 0.1],
  [AttemptOutcome.Incorrect, -0.05],
  [AttemptOutcome.Partial, 0.03],
])('delta para %s é %f', (outcome, expectedDelta) => {
  expect(calculateDelta(outcome)).toBeCloseTo(expectedDelta);
});
```

## Timezones e Clock

Sempre injectar `IClock` — nunca `new Date()` directo em código testável:

```typescript
export interface IClock {
  now(): Date;
  todayLocal(): string; // YYYY-MM-DD
}
```

Testes de streak e agregados diários usam `FixedClock` ou `TimezoneClock`.

## Execução

```bash
# Todos os pacotes
pnpm test:unit

# Pacote específico
pnpm --filter @cognilearn/analytics-engine test

# Watch mode
pnpm --filter @cognilearn/memory-engine test:watch

# Com cobertura
pnpm test:unit -- --coverage
```

## CI Integration

| Job | Comando | Timeout |
|-----|---------|---------|
| `unit-test` | `pnpm test:unit` | 5 min |
| `unit-coverage` | upload lcov | — |

Shards por pacote em paralelo quando > 10 pacotes.

## Anti-patterns

| Evitar | Alternativa |
|--------|-------------|
| Testar getters/setters triviais | Testar comportamento |
| Snapshot de objetos grandes | Assert campos específicos |
| `setTimeout` em testes | `vi.useFakeTimers()` |
| Dependência entre testes | `beforeEach` isolado |
| Import de infrastructure em domain tests | Manter camada |

## Checklist PR — Unit

- [ ] Novos use cases têm ≥ 3 casos (happy, edge, error)
- [ ] Domain rules têm teste por invariante (AR-*)
- [ ] Sem `it.skip` sem issue linkada
- [ ] Mocks resetados em `afterEach`

## Referências

- Estratégia: [01_Test_Strategy.md](./01_Test_Strategy.md)
- Integration: [03_Integration_Tests.md](./03_Integration_Tests.md)
- Quality API: [10_Quality_API.md](./10_Quality_API.md)
