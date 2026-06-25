# CI Quality Gates

## Objetivo

Definir os **quality gates** do pipeline CI/CD do CogniLearn OS: thresholds de cobertura, lint, typecheck, testes obrigatórios e condições de merge/release.

## Pipeline Overview

```mermaid
flowchart LR
    subgraph PR["Pull Request"]
        L[Lint] --> T[Typecheck]
        T --> U[Unit Tests]
        U --> I[Integration]
        I --> C[Coverage Gate]
        C --> S[Security Smoke]
    end

    subgraph Main["Merge to main"]
        M[Full Integration]
        M --> E[E2E Maestro]
    end

    subgraph Nightly["Nightly"]
        B[Benchmarks]
        B --> A[Audit]
        A --> F[Fuzz sample]
    end

    subgraph Release["Release"]
        R[All AC RF-001-010]
        R --> P[Perf + Security full]
    end
```

## Workflow — `.github/workflows/ci.yml`

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm format:check

  typecheck:
    runs-on: ubuntu-latest
    steps:
      - run: pnpm typecheck

  unit-test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        package:
          - shared
          - memory-engine
          - learning-engine
          - analytics-engine
          - rag-engine
          - llm-runtime
    steps:
      - run: pnpm --filter @cognilearn/${{ matrix.package }} test

  integration-test:
    runs-on: ubuntu-latest
    steps:
      - run: pnpm test:integration

  coverage:
    runs-on: ubuntu-latest
    steps:
      - run: pnpm test:unit -- --coverage
      - run: pnpm coverage:check
      - uses: codecov/codecov-action@v4
```

---

## Gate 1 — Lint e Formatação

| Check | Comando | Bloqueia merge |
|-------|---------|----------------|
| ESLint | `pnpm lint` | ✅ Errors |
| Prettier | `pnpm format:check` | ✅ |
| Import boundaries | `pnpm lint:boundaries` | ✅ |

### Regras críticas (ESLint)

| Regra | Descrição |
|-------|-----------|
| `@typescript-eslint/no-explicit-any` | warn (error em domain) |
| `import/no-restricted-paths` | domain não importa infrastructure |
| `no-console` | error em production code |
| `security/detect-eval-with-expression` | error |

---

## Gate 2 — TypeScript

| Check | Comando |
|-------|---------|
| Strict mode | `tsc --noEmit` |
| Project references | Build order correcto |

**Bloqueia merge:** qualquer erro de tipo.

---

## Gate 3 — Unit Tests

| Critério | Threshold |
|----------|-----------|
| Todos passam | 100% |
| Timeout | 5 min job |
| Flaky | 0 `it.skip` sem label `flaky` + issue |

---

## Gate 4 — Integration Tests

| Critério | Threshold |
|----------|-----------|
| Suites P0 passam | 100% |
| Timeout | 10 min job |

Suites obrigatórias em PR que toca engines relacionados:

| Paths alterados | Suites requeridas |
|-----------------|-------------------|
| `packages/memory-engine/**` | INT-ML-*, INT-LA-* |
| `packages/learning-engine/**` | INT-ML-*, INT-LA-*, INT-PL-* |
| `packages/rag-engine/**` | INT-RAG-* |
| `drizzle/**` | INT-MIG-* |

---

## Gate 5 — Cobertura

### Thresholds globais

| Métrica | Mínimo PR | Mínimo main |
|---------|-----------|-------------|
| Lines | 70% | 72% |
| Branches | 65% | 67% |
| Functions | 70% | 72% |
| Statements | 70% | 72% |

### Thresholds por pacote (core)

| Pacote | Lines mínimo |
|--------|--------------|
| memory-engine/domain | 90% |
| learning-engine/domain | 90% |
| analytics-engine/domain | 85% |
| examiner-engine/domain | 85% |
| shared | 80% |

### Script de verificação

```typescript
// tools/quality/coverage-check.ts
import coverage from './coverage/coverage-summary.json';

const THRESHOLDS = { lines: 70, branches: 65, functions: 70, statements: 70 };

for (const [metric, min] of Object.entries(THRESHOLDS)) {
  if (coverage.total[metric].pct < min) {
    throw new Error(`Coverage ${metric} ${coverage.total[metric].pct}% < ${min}%`);
  }
}

// Delta check — não diminuir > 2% no pacote alterado
checkPackageDelta(process.env.CHANGED_PACKAGES);
```

### Excepções

Cobertura abaixo do threshold requer:
- Label `coverage-exception` no PR
- Justificação no corpo do PR
- Issue para recuperar cobertura

---

## Gate 6 — Security Smoke

Executado em todo PR:

| Teste | Tempo |
|-------|-------|
| SEC-004 SDK check | < 10s |
| SEC-VAL-01 pack inválido | < 30s |
| SEC-PI-01 sample (3 payloads) | < 60s |
| pnpm audit (high+) | < 30s |

---

## Gate 7 — E2E (main / release)

| Critério | Quando |
|----------|--------|
| Maestro flows P0 | Push to main |
| Detox subset | Release candidate |
| Airplane mode | Obrigatório |

Flows P0: E2E-001, E2E-003, E2E-004, E2E-006

---

## Gate 8 — Benchmarks (nightly / release)

| Critério | Threshold |
|----------|-----------|
| BENCH-LLM P95 | ≤ NFR + 10% |
| BENCH-EMB P95 | ≤ NFR + 10% |
| BENCH-RAG precision | ≥ 0.80 |
| Regressão vs baseline | < +20% P95 |

---

## Gate 9 — Migrations

```yaml
migration-test:
  steps:
    - run: pnpm db:migrate
    - run: pnpm test:integration -- --grep INT-MIG
    - run: pnpm db:migrate:down
    - run: pnpm db:migrate
```

---

## Branch Protection (GitHub)

| Regra | Setting |
|-------|---------|
| Require PR | ✅ |
| Required checks | lint, typecheck, unit-test, integration-test, coverage |
| Require up to date | ✅ |
| Force push main | ❌ |
| Reviewers | 1 |

---

## Pre-commit Hooks

```json
// .husky/pre-commit
{
  "hooks": {
    "pre-commit": "lint-staged",
    "commit-msg": "commitlint -E HUSKY_GIT_PARAMS"
  }
}
```

```json
// lint-staged
{
  "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
  "*.{ts,tsx}": "vitest related --run"
}
```

---

## Métricas de Pipeline

| Métrica | Target |
|---------|--------|
| PR pipeline duration | < 12 min |
| Main pipeline duration | < 25 min |
| Nightly duration | < 60 min |
| Flaky test rate | < 2% |

---

## Notificações

| Evento | Canal |
|--------|-------|
| Main broken | Slack / Discord |
| Benchmark regression | Issue automática |
| Security audit critical | Block + notify |

Ver `.cursor/DISCORD-NOTIFY.md` para integração opcional.

---

## Tasks do Editor

| Task | Equivalente |
|------|-------------|
| `cognify:lint` | Gate 1 |
| `cognify:test-all` | Gate 3 + 4 |
| `cognify:coverage` | Gate 5 |
| `cognify:security-pass` | Gate 6 completo |

---

## Referências

- Estratégia: [01_Test_Strategy.md](./01_Test_Strategy.md)
- Security: [07_Security_Tests.md](./07_Security_Tests.md)
- Acceptance: [09_Acceptance_Criteria.md](./09_Acceptance_Criteria.md)
