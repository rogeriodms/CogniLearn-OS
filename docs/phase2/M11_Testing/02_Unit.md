# M11 — Testes Unitários

> **Documento:** 02_Unit.md  
> **Módulo:** M11 Testing  
> **Ferramenta:** Vitest 2.x + `@vitest/coverage-v8`  
> **Alinhamento:** Part 10 `02_Unit_Tests.md`, Part 2 `02_Monorepo.md`

---

## 1. Objetivo e Escopo

Especificar a organização, configuração e práticas de **testes unitários** com Vitest em cada pacote `@cognilearn/*` do monorepo Turborepo — incluindo estrutura de pastas, thresholds de cobertura, padrões de teste, mocking e integração com pipeline CI.

### Dentro do escopo

- Configuração `vitest.workspace.ts` e configs por pacote
- Matriz de prioridades e cobertura por engine
- Padrões AAA, naming, factories
- Contract tests em `tests/contract/`
- Comandos turbo e tasks `cognify:*`

### Fora do escopo

- Integração multi-engine → [03_Integration.md](./03_Integration.md)
- Componentes React Native completos → [04_E2E.md](./04_E2E.md)

---

## 2. Contexto (Fase 1 → Fase 2)

| Fase 1 | Fase 2 | Evolução |
|--------|--------|----------|
| Vitest por pacote | Workspace unificado | `vitest.workspace.ts` |
| Cobertura 70% global | Thresholds por domain/ | `coverage-check.ts` |
| Exemplos memory-engine | Matriz 12 pacotes | Tabela completa secção 6 |
| `pnpm test:unit` | `pnpm turbo test` | Cache Turborepo |

---

## 3. Stack e Configuração

### Ferramentas

| Aspecto | Escolha | Versão alvo |
|---------|---------|-------------|
| Runner | Vitest | 2.x |
| Assertion | `expect` (jest-compatible) | — |
| Mocking | `vi.fn()`, `vi.mock()`, `vi.spyOn()` | — |
| Coverage | `@vitest/coverage-v8` | v8 provider |
| Environment unit | `node` | — |
| Environment mobile utils | `jsdom` (apps/mobile) | — |
| Workspace | `vitest.workspace.ts` raiz | — |

### Config base partilhada

```typescript
// vitest.config.base.ts
import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/contract/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.d.ts',
        'src/index.ts',
        'src/**/mappers/**',
        'src/infrastructure/persistence/schema/**',
      ],
      thresholds: {
        lines: 70,
        branches: 65,
        functions: 70,
        statements: 70,
      },
    },
    testTimeout: 10_000,
    hookTimeout: 10_000,
  },
  resolve: {
    alias: {
      '@cognilearn/shared': path.resolve(__dirname, 'packages/shared/src'),
    },
  },
});
```

### Workspace

```typescript
// vitest.workspace.ts
import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  'packages/shared/vitest.config.ts',
  'packages/memory-engine/vitest.config.ts',
  'packages/learning-engine/vitest.config.ts',
  'packages/analytics-engine/vitest.config.ts',
  'packages/planner-engine/vitest.config.ts',
  'packages/teacher-engine/vitest.config.ts',
  'packages/examiner-engine/vitest.config.ts',
  'packages/reflection-engine/vitest.config.ts',
  'packages/rag-engine/vitest.config.ts',
  'packages/llm-runtime/vitest.config.ts',
  'packages/content-engine/vitest.config.ts',
  'packages/digital-twin/vitest.config.ts',
  'apps/mobile/vitest.config.ts',
]);
```

### Config por pacote (exemplo)

```typescript
// packages/memory-engine/vitest.config.ts
import { mergeConfig } from 'vitest/config';
import base from '../../vitest.config.base';

export default mergeConfig(base, {
  test: {
    name: '@cognilearn/memory-engine',
    coverage: {
      thresholds: {
        lines: 85,
        branches: 80,
        functions: 85,
        statements: 85,
      },
    },
  },
});
```

---

## 4. Estrutura por Pacote

```
packages/<engine>/
├── src/
│   ├── domain/
│   │   ├── entities/
│   │   ├── value-objects/
│   │   ├── events/
│   │   ├── repositories/        # interfaces only
│   │   └── services/
│   ├── application/
│   │   ├── use-cases/
│   │   ├── dto/
│   │   └── ports/
│   ├── infrastructure/
│   │   ├── persistence/
│   │   ├── adapters/
│   │   └── mappers/
│   └── index.ts                 # API pública — não testar directamente
├── tests/
│   ├── unit/
│   │   ├── domain/
│   │   ├── application/
│   │   └── infrastructure/      # lógica pura sem I/O
│   ├── contract/
│   │   └── public-api.test.ts
│   └── fixtures/
│       ├── learners.ts
│       └── sessions.ts
├── vitest.config.ts
└── package.json
```

### Regras de organização

| Regra | Descrição |
|-------|-----------|
| Espelhar `src/` | `tests/unit/domain/` ↔ `src/domain/` |
| Um ficheiro test por módulo | `mastery-record.test.ts` para `MasteryRecord.ts` |
| Fixtures partilhadas | `tests/fixtures/` no pacote; cross-pacote em `tools/quality/` |
| Contract tests | Validar exports de `index.ts` |
| Sem I/O real | Repositórios mockados via ports |

---

## 5. Comandos Turborepo

```bash
# Todos os unit tests (paralelo, cache)
pnpm turbo test

# Pacote específico
pnpm --filter @cognilearn/memory-engine test

# Watch mode local
pnpm --filter @cognilearn/analytics-engine test:watch

# Com cobertura
pnpm test:unit -- --coverage
pnpm coverage:check

# Pacotes afectados pelo último commit
pnpm turbo test --filter=...[HEAD^1]

# Related tests (pre-commit)
pnpm vitest related --run

# Filtrar por AC
pnpm --filter @cognilearn/learning-engine test -- --grep "AC-RF005"

# UI Vitest (debug)
pnpm vitest --ui
```

### Scripts package.json (raiz)

```json
{
  "scripts": {
    "test": "turbo run test",
    "test:unit": "vitest run --workspace",
    "test:unit:watch": "vitest --workspace",
    "coverage:check": "tsx tools/quality/coverage-check.ts"
  }
}
```

### turbo.json

```json
{
  "test": {
    "dependsOn": ["^build"],
    "outputs": ["coverage/**"],
    "cache": true
  }
}
```

---

## 6. Matriz de Pacotes e Cobertura

### Core engines — domain ≥ 85–90%

#### `@cognilearn/memory-engine`

| Área domain | Testes obrigatórios | AC / regra |
|-------------|---------------------|------------|
| `MasteryRecord` | `applyAttempt` delta, bounds [0,1] | AR-LM-01 |
| `MasteryScore` VO | immutability, clamp | — |
| SM-2 calculator | intervalos por quality 0–5 | AC-MEM-SM2 |
| Consolidation rules | dedup threshold | — |
| Decay functions | half-life por tipo memória | — |
| `EpisodicMemory` | append-only, ordering | — |

```typescript
// tests/unit/domain/mastery-record.test.ts
import { describe, it, expect } from 'vitest';
import { MasteryRecord } from '../../../src/domain/entities/MasteryRecord';
import { AttemptOutcome } from '../../../src/domain/value-objects/AttemptOutcome';
import { createLearnerId, createConceptId } from '@cognilearn/shared';

describe('MasteryRecord', () => {
  const learnerId = createLearnerId('learner-1');
  const conceptId = createConceptId('concept-past-tense');

  it('AR-LM-01: score permanece em [0, 1] após attempt correcto', () => {
    const record = MasteryRecord.create({ learnerId, conceptId, initialScore: 0.95 });
    record.applyAttempt({ outcome: AttemptOutcome.Correct, timestamp: new Date() });
    expect(record.score.value).toBeGreaterThanOrEqual(0);
    expect(record.score.value).toBeLessThanOrEqual(1);
  });

  it('AR-LM-02: attempt incorrecto não reduz abaixo de 0', () => {
    const record = MasteryRecord.create({ learnerId, conceptId, initialScore: 0.05 });
    record.applyAttempt({ outcome: AttemptOutcome.Incorrect, timestamp: new Date() });
    expect(record.score.value).toBeGreaterThanOrEqual(0);
  });

  it('emite MasteryChanged quando delta significativo', () => {
    const record = MasteryRecord.create({ learnerId, conceptId, initialScore: 0.5 });
    const events = record.applyAttempt({ outcome: AttemptOutcome.Correct, timestamp: new Date() });
    expect(events.some((e) => e.type === 'MasteryChanged')).toBe(true);
  });
});
```

#### `@cognilearn/learning-engine`

| Área | Testes |
|------|--------|
| Session state machine | transições válidas/inválidas |
| `StartSession` use case | mock ports, emite evento |
| `SubmitAnswer` | validação input, delega examiner |
| Activity scoring | média ponderada por tipo |
| Session completion | emite SessionCompleted |

```typescript
// tests/unit/application/submit-answer.test.ts
import { describe, it, expect, vi } from 'vitest';
import { SubmitAnswerUseCase } from '../../../src/application/use-cases/SubmitAnswer';
import { createMockSessionRepository } from '../../fixtures/session-repo';

describe('SubmitAnswerUseCase', () => {
  it('AC-RF005-03: rejeita resposta em sessão completa', async () => {
    const repo = createMockSessionRepository({ status: 'completed' });
    const useCase = new SubmitAnswerUseCase({ sessionRepo: repo });

    await expect(
      useCase.execute({ sessionId: 's1', conceptId: 'c1', answer: 'test' }),
    ).rejects.toThrow('Session already completed');
  });
});
```

#### `@cognilearn/analytics-engine`

| Área | Testes | AC |
|------|--------|-----|
| KPI calculators | study time, streak, confidence | RF-009 |
| Streak logic | meia-noite timezone Europe/Lisbon | AC-RF009-03 |
| Mastery global | coerência com memory snapshot | AC-RF009-05 |
| Recommendation rules | ranking, dedup, max 5 | — |
| Downsample | preservação de picos em timeline | — |

#### `@cognilearn/examiner-engine`

| Área | Testes |
|------|--------|
| Rubrics exact match | score 0 ou 1 |
| Partial credit | scoring contínuo 0–1 |
| Normalização resposta | trim, lowercase, unicode NFKC |
| JSON schema output LLM | parse seguro |

### Supporting engines — ≥ 70%

| Pacote | Foco unitário | Cobertura mínima |
|--------|---------------|------------------|
| planner-engine | scheduling, mastery input, time budget | 75% domain |
| reflection-engine | template parsing, variable injection | 70% domain |
| digital-twin | projection mappers, merge rules | 80% domain |
| content-engine | manifest validation, semver check | 75% domain |
| teacher-engine | prompt variable substitution | 70% domain |

### AI / infra — ≥ 60–70%

| Pacote | Foco | Notas |
|--------|------|-------|
| rag-engine | chunking, cosine similarity, hybrid score | Math pura |
| llm-runtime | token counting, queue ordering, stub adapter | Sem modelo real |
| shared | validators, Result<T,E>, branded IDs | 80% |

### `apps/mobile`

| Área | Ferramenta | Localização |
|------|------------|-------------|
| Hooks puros | Vitest + `@testing-library/react-hooks` | `src/ui/hooks/__tests__/` |
| Utils | Vitest node | `src/platform/utils/` |
| Componentes puros | React Testing Library | `src/ui/components/` |
| Screens completas | E2E Maestro | Não unit |

---

## 7. Padrões de Teste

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

### Naming convention

```
describe('<UnitUnderTest>')
  it('<RULE-ID ou AC-ID>: <comportamento esperado>')
```

Exemplos:
- `AR-LM-01: score permanece em [0, 1]`
- `AC-RF009-03: streak quebra após dia sem sessão`

### Mocking de ports

```typescript
import { vi } from 'vitest';
import type { IMemoryQueryPort } from '@cognilearn/memory-engine';

export function createMockMemoryQueryPort(
  overrides: Partial<IMemoryQueryPort> = {},
): IMemoryQueryPort {
  return {
    getMastery: vi.fn().mockResolvedValue(0.5),
    getDigitalTwin: vi.fn().mockResolvedValue(createTwinFixture()),
    ...overrides,
  };
}
```

### Test doubles hierarchy

| Tipo | Quando usar |
|------|-------------|
| Stub | Retorno fixo (LLM, clock) |
| Fake | SQLite in-memory (integration, não unit) |
| Spy | Verificar chamadas a port |
| Mock | Comportamento configurável por teste |

### Property-based (opcional P2)

```typescript
import { fc, test } from '@fast-check/vitest';

test.prop([fc.float({ min: 0, max: 1 })])(
  'MasteryScore sempre clamped',
  (value) => {
    const score = MasteryScore.create(value);
    expect(score.value).toBeGreaterThanOrEqual(0);
    expect(score.value).toBeLessThanOrEqual(1);
  },
);
```

---

## 8. Contract Tests

Garantem que API pública (`index.ts`) não quebra consumidores.

```typescript
// packages/analytics-engine/tests/contract/public-api.test.ts
import { describe, it, expect } from 'vitest';
import * as Analytics from '../../src/index';

describe('Analytics public API contract', () => {
  it('exporta getDashboard com assinatura estável', () => {
    expect(typeof Analytics.createAnalyticsModule).toBe('function');
  });

  it('DashboardDto mantém campos obrigatórios', () => {
    const dto: Analytics.DashboardDto = createMinimalDashboardDto();
    expect(dto.summary).toBeDefined();
    expect(dto.summary.sessionsCompleted).toBeTypeOf('number');
    expect(dto.summary.studyTime.totalMinutes).toBeTypeOf('number');
  });
});
```

| Pacote | Contract focus |
|--------|----------------|
| analytics-engine | `DashboardDto`, `createAnalyticsModule` |
| learning-engine | `StartSession`, `SessionDto` |
| content-engine | `PackManifest`, validation errors |
| llm-runtime | `ILlmPort`, `LlmResponse` shape |

---

## 9. Factories e Fixtures

Localização: `tools/quality/` (cross-pacote) + `tests/fixtures/` (local).

```typescript
// tools/quality/factories/learner.factory.ts
import { LearnerProfile } from '@cognilearn/shared';

export function createLearner(overrides: Partial<LearnerProfile> = {}): LearnerProfile {
  return {
    id: 'learner-test-001',
    displayName: 'Ana Test',
    locale: 'pt-PT',
    timezone: 'Europe/Lisbon',
    createdAt: new Date('2026-01-01'),
    ...overrides,
  };
}

export function createSession(overrides: Partial<Session> = {}): Session {
  return {
    id: 'session-test-001',
    learnerId: 'learner-test-001',
    packId: 'english-mvp',
    status: 'active',
    startedAt: new Date(),
    activities: [],
    ...overrides,
  };
}
```

### FixedClock

```typescript
// tools/quality/clock/fixed-clock.ts
export class FixedClock implements IClock {
  constructor(private readonly fixed: Date) {}
  now(): Date { return this.fixed; }
  advance(ms: number): void {
    this.fixed = new Date(this.fixed.getTime() + ms);
  }
}
```

---

## 10. Cobertura — Gates e Excepções

### Thresholds globais (CI Gate G5)

| Métrica | PR mínimo | main mínimo |
|---------|-----------|-------------|
| Lines | 70% | 72% |
| Branches | 65% | 67% |
| Functions | 70% | 72% |
| Statements | 70% | 72% |

### Thresholds domain (Gate G5b)

| Pacote | domain/ lines |
|--------|---------------|
| memory-engine | 90% |
| learning-engine | 90% |
| analytics-engine | 85% |
| examiner-engine | 85% |
| shared | 80% |

### Script coverage-check

```typescript
// tools/quality/coverage-check.ts
import coverage from '../../coverage/coverage-summary.json';

const GLOBAL = { lines: 70, branches: 65, functions: 70, statements: 70 };

for (const [metric, min] of Object.entries(GLOBAL)) {
  const pct = coverage.total[metric as keyof typeof coverage.total].pct;
  if (pct < min) {
    throw new Error(`Global coverage ${metric}: ${pct}% < ${min}%`);
  }
}

checkPackageDelta(process.env.CHANGED_PACKAGES?.split(',') ?? []);
```

### O que NÃO conta para cobertura

- `*.d.ts`
- `index.ts` re-exports puros
- Migrations Drizzle geradas
- Configs de build
- Código `if (import.meta.vitest)` guards

### Excepção de cobertura

Requer no PR:
- Label `coverage-exception`
- Justificação no corpo
- Issue linked para recuperar cobertura em 2 sprints

---

## 11. CI — Matrix de Unit Tests

```yaml
# .github/workflows/ci.yml (excerpt)
unit-test:
  runs-on: ubuntu-latest
  strategy:
    fail-fast: false
    matrix:
      package:
        - shared
        - memory-engine
        - learning-engine
        - analytics-engine
        - planner-engine
        - teacher-engine
        - examiner-engine
        - reflection-engine
        - rag-engine
        - llm-runtime
        - content-engine
        - digital-twin
  steps:
    - uses: actions/checkout@v4
    - uses: pnpm/action-setup@v4
    - run: pnpm install --frozen-lockfile
    - run: pnpm turbo build --filter=@cognilearn/${{ matrix.package }}
    - run: pnpm --filter @cognilearn/${{ matrix.package }} test
    - uses: actions/upload-artifact@v4
      if: always()
      with:
        name: coverage-${{ matrix.package }}
        path: packages/${{ matrix.package }}/coverage/
```

| Critério | Threshold |
|----------|-----------|
| Pass rate | 100% |
| Job timeout | 5 min |
| `it.skip` | 0 sem label `flaky` |

---

## 12. Pre-commit e lint-staged

```json
// lint-staged.config.js
export default {
  '*.{ts,tsx}': ['eslint --fix', 'prettier --write'],
  '*.{ts,tsx}': () => 'vitest related --run',
};
```

---

## 13. Testes por Fase de Implementação

| Fase MVP | Pacotes prioritários | Cobertura alvo |
|----------|---------------------|----------------|
| 1 Foundation | shared, analytics | 80% / 85% |
| 2 AI Runtime | llm-runtime, rag-engine | 70% |
| 3 Memory | memory-engine, digital-twin | 90% / 80% |
| 4 RAG | content-engine, rag-engine | 75% |
| 5 Learning | learning-engine, planner, teacher, examiner | 85%+ |
| 6 UI | apps/mobile utils | 60% |

---

## 14. Anti-padrões

| Anti-padrão | Problema | Alternativa |
|-------------|----------|-------------|
| Testar implementação privada | Refactor quebra testes | Testar comportamento público |
| Mock excessivo em domain | Falso positivo | Domain puro sem mocks |
| Snapshot de LLM output | Flaky | Assert schema JSON |
| `sleep()` em unit | Lento, flaky | `FixedClock`, `vi.useFakeTimers()` |
| Import de infrastructure em domain test | Viola camadas | Testar domain isolado |

---

## 15. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M11-02-01 | vitest.workspace.ts cobre 12 pacotes + mobile | Ficheiro raiz |
| AC-M11-02-02 | memory-engine domain ≥ 90% | coverage-check |
| AC-M11-02-03 | Factories em tools/quality/ | Importável |
| AC-M11-02-04 | Contract tests analytics + learning | CI verde |
| AC-M11-02-05 | Naming AC-RF* em testes RF | grep audit |
| AC-M11-02-06 | turbo test cache funcional | Segundo run < 30s |

---

## 16. Referências

- Part 10 `02_Unit_Tests.md`
- Part 10 `10_Quality_API.md`
- Part 2 `07_Dependency_Rules.md`
- [03_Integration.md](./03_Integration.md)
- M12 DevOps — CI matrix

*Atualizado: Junho 2026*
