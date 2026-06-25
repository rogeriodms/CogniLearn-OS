# M11 — Testing & Quality Assurance

> **Módulo:** Qualidade transversal · `packages/*/tests/`, `tools/`, `apps/mobile/e2e/`  
> **Fase 2 · Engenharia implementável**  
> **Dependências:** M01 (Domain), M02 (SQLite), M07 (AI Runtime), M09 (UI)  
> **Consumidores:** M12 (DevOps), M15 (Cursor Guide)

---

## 1. Objetivo e Escopo

O módulo **M11** traduz a Parte 10 (`docs/CogniLearnOS_Part10_Quality_Testing/`) em **especificações implementáveis** para o monorepo Turborepo: pirâmide de testes, suites por pacote, harness de benchmarks, gates de CI e rastreabilidade RF → AC → teste.

### Dentro do escopo

| Capacidade | Documento |
|------------|-----------|
| Estratégia global, pirâmide, processo PR/release | Este README |
| Benchmarks LLM, embeddings, RAG, RAM | [01_Benchmarks.md](./01_Benchmarks.md) |
| Vitest unitário por pacote `@cognilearn/*` | [02_Unit.md](./02_Unit.md) |
| Integração entre engines + SQLite in-memory | [03_Integration.md](./03_Integration.md) |
| E2E Maestro/Detox offline-first | [04_E2E.md](./04_E2E.md) |
| NFR de performance e verificação | [05_Performance.md](./05_Performance.md) |

### Fora do escopo

- Testes de segurança detalhados → M13 + Part 10 `07_Security_Tests.md`
- Pipelines CI completos → M12 DevOps
- Critérios de aceite RF-001–010 → Part 10 `09_Acceptance_Criteria.md` (referenciado aqui)

---

## 2. Contexto (Fase 1 → Fase 2)

| Fase 1 (Part 10) | Fase 2 (M11) | Evolução |
|------------------|--------------|----------|
| `01_Test_Strategy.md` | `00_README.md` | Processo PR/release com Turborepo |
| `05_Benchmarks.md` | `01_Benchmarks.md` | Harness TS + targets por device profile |
| `02_Unit_Tests.md` | `02_Unit.md` | Matriz por pacote + tasks `cognify:*` |
| `03_Integration_Tests.md` | `03_Integration.md` | Composition root + suites INT-* |
| `04_E2E.md` | `04_E2E.md` | Flows Maestro P0 + seed CI |
| `06_Performance.md` | `05_Performance.md` | NFR consolidados + gates release |
| `08_CI_Quality_Gates.md` | M11 + M12 | Gates distribuídos entre testes e DevOps |

---

## 3. Princípios de Qualidade

| Princípio | Descrição | Implicação prática |
|-----------|-----------|-------------------|
| **Shift-left** | Testes acompanham cada PR | `lint-staged` + Vitest related |
| **Offline-first** | E2E validam modo avião | Maestro `enable-airplane` obrigatório |
| **Contratos estáveis** | Ports e DTOs não quebram | Contract tests em `tests/contract/` |
| **Performance como requisito** | Benchmarks bloqueiam release | P95 regressão > 20% = fail |
| **Segurança contínua** | Injection e encriptação | Smoke em PR, full em nightly |
| **Determinismo em CI** | LLM stubbed em PR/E2E CI | Modelo real só nightly/self-hosted |

---

## 4. Pirâmide de Testes

```
                         ╱╲
                        ╱  ╲
                       ╱ E2E╲         ~10% — Maestro P0 offline
                      ╱──────╲        Bloqueia release
                     ╱        ╲
                    ╱ Integração╲     ~25% — engines combinados
                   ╱────────────╲     Bloqueia merge
                  ╱              ╲
                 ╱     Unit       ╲   ~65% — domínio puro
                ╱──────────────────╲ Bloqueia merge
               ╱────────────────────╲
```

### Distribuição alvo

| Camada | % testes | Tempo CI (Turborepo) | Gate |
|--------|----------|----------------------|------|
| Unit | ~65% | < 2 min (paralelo) | Merge |
| Integration | ~25% | < 5 min | Merge |
| Contract | ~3% | < 1 min | Merge |
| E2E | ~10% | < 15 min | Release / main |
| Benchmarks | Ad-hoc | < 30 min | Release se regressão |
| Security | Paralelo | < 3 min | Merge (smoke) |

---

## 5. Stack de Qualidade no Monorepo

```
┌─────────────────────────────────────────────────────────────────┐
│  Turborepo Pipeline (turbo.json)                                │
├─────────────────────────────────────────────────────────────────┤
│  lint → typecheck → test → test:integration → coverage:check    │
├─────────────────────────────────────────────────────────────────┤
│  Ferramentas                                                    │
│  · Vitest 2.x (unit + integration + bench)                      │
│  · @vitest/coverage-v8                                          │
│  · Maestro (E2E primário)                                       │
│  · Detox (E2E secundário)                                       │
│  · tools/benchmarks/ (harness custom)                           │
│  · tools/quality/ (factories, createTestDb)                     │
└─────────────────────────────────────────────────────────────────┘
```

### Localização no repositório

```
CogniLearn-OS/
├── apps/
│   └── mobile/
│       ├── e2e/maestro/flows/       # YAML flows P0
│       ├── e2e/detox/             # Cenários complexos
│       └── e2e-seed/              # cognilearn-e2e.db
├── packages/
│   └── <engine>/
│       └── tests/
│           ├── unit/
│           ├── integration/
│           ├── contract/
│           └── fixtures/
├── tools/
│   ├── benchmarks/                # BENCH-* harness
│   ├── quality/                   # Shared test utilities
│   └── integration/               # Cross-engine suites
├── turbo.json
├── vitest.workspace.ts
└── .github/workflows/
    ├── ci.yml
    ├── nightly.yml
    └── release.yml
```

---

## 6. Comandos Turborepo e Tasks do Editor

### Comandos raiz (pnpm + turbo)

```bash
# Desenvolvimento — testes do pacote alterado e dependentes
pnpm turbo test --filter=...[HEAD^1]

# Todos os unit tests (paralelo via Turborepo)
pnpm turbo test

# Integration global
pnpm test:integration
# equivalente: pnpm turbo test:integration

# Cobertura + gate
pnpm test:unit -- --coverage
pnpm coverage:check

# Benchmarks (requer modelo local ou stub)
pnpm benchmark
pnpm benchmark -- --grep BENCH-LLM
pnpm benchmark:compare --baseline tools/benchmarks/results/baseline.json

# E2E mobile
pnpm --filter @cognilearn/mobile e2e:test
pnpm --filter @cognilearn/mobile e2e:build

# Acceptance suite (release)
pnpm acceptance:report
```

### Tasks do editor (prefixo `cognify:`)

| Task | Comando subjacente | Gate CI |
|------|-------------------|---------|
| `cognify:test-all` | `pnpm turbo test && pnpm test:integration` | 3 + 4 |
| `cognify:test-e2e` | `pnpm --filter mobile e2e:test` | 7 |
| `cognify:benchmark` | `pnpm benchmark` | 8 |
| `cognify:lint` | `pnpm turbo lint` | 1 |
| `cognify:coverage` | `pnpm test:unit -- --coverage && pnpm coverage:check` | 5 |
| `cognify:security-pass` | `pnpm test:security && pnpm audit` | 6 |

### Filtros Turborepo úteis

```bash
# Apenas engines de pedagogia
pnpm turbo test --filter=@cognilearn/learning-engine...

# Pacote único
pnpm --filter @cognilearn/memory-engine test

# Watch local
pnpm --filter @cognilearn/analytics-engine test:watch

# Build antes de test (dependsOn: ^build)
pnpm turbo test --filter=@cognilearn/rag-engine
```

---

## 7. Fluxo de Qualidade

```mermaid
flowchart TD
    A[Developer push] --> B[Pre-commit: lint-staged]
    B --> C[CI: turbo lint + typecheck]
    C --> D[CI: turbo test — matrix packages]
    D --> E[CI: test:integration]
    E --> F[CI: coverage:check]
    F --> G[CI: security smoke]
    G --> H{Merge to main}
    H --> I[CI: E2E Maestro P0]
    I --> J[Nightly: benchmarks + security full]
    J --> K{Release tag}
    K --> L[acceptance:report RF-001–010]
    L --> M[EAS build + store submit]
```

### Critérios de merge (PR)

- [ ] `pnpm turbo lint` — zero errors
- [ ] `pnpm turbo typecheck` — strict sem erros
- [ ] Unit tests dos pacotes afectados passam (100%)
- [ ] Integration suites relacionadas passam (ver matriz em [03_Integration.md](./03_Integration.md))
- [ ] Cobertura não diminui > 2% no pacote alterado
- [ ] Novos RF/AC têm teste associado (`--grep AC-RF`)
- [ ] Zero `it.skip` sem label `flaky` + issue

### Critérios de release

- [ ] E2E offline suite P0 verde (E2E-001, 003, 004, 006)
- [ ] Benchmarks P95 dentro NFR + 10% tolerância
- [ ] Regressão P95 vs baseline < +20%
- [ ] `pnpm acceptance:report` — 100% AC-RF001–010
- [ ] Security audit sem findings P0
- [ ] APK/IPA < 500 MB (NFR-PERF-004)

---

## 8. CI Quality Gates (resumo)

Detalhe completo em M12; resumo operacional para QA:

| Gate | Check | Threshold | Bloqueia |
|------|-------|-----------|----------|
| G1 | ESLint + Prettier | 0 errors | Merge |
| G2 | TypeScript strict | 0 errors | Merge |
| G3 | Unit tests | 100% pass | Merge |
| G4 | Integration P0 | 100% pass | Merge |
| G5 | Coverage global | lines ≥ 70% | Merge |
| G5b | Coverage domain core | lines ≥ 85–90% | Merge |
| G6 | Security smoke | SEC-* sample | Merge |
| G7 | E2E Maestro P0 | 100% pass | Main / Release |
| G8 | Benchmarks | P95 ≤ NFR+10% | Release |
| G9 | Migrations up/down | INT-MIG-* | PR se `drizzle/**` |

### Thresholds de cobertura

| Métrica | Mínimo PR | Mínimo main |
|---------|-----------|-------------|
| Lines | 70% | 72% |
| Branches | 65% | 67% |
| Functions | 70% | 72% |
| Statements | 70% | 72% |

| Pacote (domain/) | Lines mínimo |
|------------------|--------------|
| memory-engine | 90% |
| learning-engine | 90% |
| analytics-engine | 85% |
| examiner-engine | 85% |
| shared | 80% |

---

## 9. Benchmark Targets (resumo)

Referência completa: [01_Benchmarks.md](./01_Benchmarks.md)

| ID | Componente | P50 | P95 |
|----|------------|-----|-----|
| BENCH-LLM-01 | Explicação | 3s | 8s |
| BENCH-LLM-02 | Avaliação | 2s | 5s |
| BENCH-LLM-03 | Reflection | 5s | 12s |
| BENCH-LLM-04 | Plano sessão | 3s | 8s |
| BENCH-EMB-01 | Embed query | 200ms | 500ms |
| BENCH-RAG-01 | Retrieval top-5 | — | 200ms |
| BENCH-RAG-03 | Precision@5 | — | ≥ 80% |
| BENCH-MEM-01 | Pico RAM modelo | — | < 3 GB |

### Regra de regressão

| Mudança P95 vs baseline | Acção |
|---------------------------|-------|
| < +10% | Pass |
| +10% a +20% | Warning + issue |
| > +20% | Fail release |

---

## 10. Ambientes de Teste

| Ambiente | SQLite | LLM | Uso |
|----------|--------|-----|-----|
| `test:unit` | Mock | Mock | PR, local |
| `test:integration` | `:memory:` | Stub | PR, local |
| `test:integration:llm` | File temp | Real GGUF | Local dev |
| `test:e2e` | App real | Real ou stub | Local |
| `test:e2e:ci` | Seed DB | Stub determinístico | CI main |
| `benchmark-full` | — | Real | Nightly self-hosted |

### Stub LLM em CI

```typescript
// tools/quality/stub-llm-adapter.ts
import type { ILlmPort, LlmRequest, LlmResponse } from '@cognilearn/llm-runtime';

const STUB_RESPONSES: Record<string, string> = {
  'teacher-explain': 'Past tense uses -ed for regular verbs.',
  'examiner-evaluate': '{"score":1,"feedback":"Correct"}',
  'reflection-prompt': 'What did you find challenging?',
};

export class StubLlmAdapter implements ILlmPort {
  async complete(req: LlmRequest): Promise<LlmResponse> {
    return {
      text: STUB_RESPONSES[req.templateId] ?? 'OK',
      tokens: 10,
      finishReason: 'stop',
    };
  }
}
```

---

## 11. Matriz Pacote × Tipo de Teste

| Pacote | Unit | Integration | Contract | E2E | Benchmark |
|--------|------|-------------|----------|-----|-----------|
| shared | alta | — | — | — | — |
| memory-engine | alta | P0 | — | via app | — |
| learning-engine | alta | P0 | sim | P0 | — |
| analytics-engine | alta | P0 | sim | P0 | — |
| planner-engine | alta | P1 | — | — | — |
| teacher-engine | média | P1 | — | — | — |
| examiner-engine | alta | P1 | — | — | — |
| reflection-engine | média | P2 | — | — | — |
| rag-engine | média | P0 | — | — | P0 |
| llm-runtime | média | P1 | sim | — | P0 |
| content-engine | média | P1 | sim | — | — |
| digital-twin | alta | P1 | — | — | — |
| apps/mobile | componentes | — | — | P0 | startup |

---

## 12. Rastreabilidade RF → Teste

| RF | AC exemplo | Suite | ID teste |
|----|------------|-------|----------|
| RF-001 Perfil | AC-RF001-01 | E2E | E2E-001 |
| RF-002 Auth PIN | AC-RF002-01 | E2E | E2E-002 |
| RF-004 RAG | AC-RF004-01 | Integration | INT-RAG-001 |
| RF-005 Sessão | AC-RF005-01 | E2E + INT | E2E-003, INT-ML-001 |
| RF-009 Analytics | AC-RF009-02 | Integration | INT-LA-001 |
| RF-010 Import pack | AC-RF010-01 | E2E | E2E-005 |

Comando de verificação:

```bash
pnpm test:unit -- --grep "AC-RF"
pnpm test:integration -- --grep "AC-RF|INT-"
pnpm benchmark -- --grep "BENCH-" --fail-on-regression
```

---

## 13. Dados de Teste e Quality API

Factories e utilitários partilhados em `tools/quality/`:

| Utilitário | Função |
|------------|--------|
| `createTestDb()` | SQLite in-memory + migrations |
| `createIntegrationTestApp()` | Composition root |
| `createLearner()` | Factory de perfil |
| `createSession()` | Factory de sessão |
| `loadMiniPack()` | Knowledge Pack fixture |
| `FixedClock` | Tempo determinístico |

Ver Part 10 `10_Quality_API.md` para contratos completos.

---

## 14. Políticas de Flakiness

| Regra | Acção |
|-------|-------|
| Falha 1× em 100 runs | Investigar imediatamente |
| E2E timing-dependent | `extendedWaitUntil`, `assertVisible` |
| LLM non-determinístico | Assert estrutura JSON, não texto exacto |
| Retry CI | Máximo 1 retry — apenas E2E |
| `it.skip` | Proibido sem label `flaky` + issue linkada |

---

## 15. Métricas de Sucesso MVP

| Métrica | Target | Verificação |
|---------|--------|-------------|
| Cobertura global (lines) | ≥ 70% | Gate G5 |
| Cobertura domain core | ≥ 85% | Gate G5b |
| CI verde em main | 100% | Branch protection |
| E2E P0 passando | 100% | Gate G7 |
| Benchmarks P95 | 100% dentro NFR | Gate G8 |
| AC RF-001–010 | 100% antes release | `acceptance:report` |
| PR pipeline duration | < 12 min | Turborepo cache |
| Flaky test rate | < 2% | Tracking semanal |

---

## 16. Configuração Turborepo para Testes

```json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["tsconfig.base.json", "vitest.workspace.ts"],
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"],
      "cache": true
    },
    "test:integration": {
      "dependsOn": ["build"],
      "outputs": [],
      "cache": false
    },
    "test:e2e": {
      "dependsOn": ["build"],
      "cache": false
    },
    "benchmark": {
      "dependsOn": ["build"],
      "cache": false
    },
    "coverage:check": {
      "dependsOn": ["test"],
      "cache": false
    }
  }
}
```

---

## 17. Critérios de Aceite do Módulo

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M11-00-01 | Pirâmide documentada com % e gates | Este README |
| AC-M11-00-02 | Comandos turbo alinhados com CI | `ci.yml` + tasks editor |
| AC-M11-00-03 | Matriz pacote×teste completa | Secção 11 |
| AC-M11-00-04 | Stub LLM disponível em `tools/quality/` | Importável em integration |
| AC-M11-00-05 | Rastreabilidade RF→teste | Secção 12 |
| AC-M11-00-06 | Thresholds cobertura e benchmark resumidos | Secções 8–9 |

---

## 18. Glossário

| Termo | Definição |
|-------|-----------|
| **AC** | Acceptance Criteria — critério verificável de RF |
| **Contract test** | Valida interface entre pacotes (DTO, port) |
| **Fixture** | Dados de teste reutilizáveis |
| **Harness** | Ambiente controlado para benchmarks |
| **Quality gate** | Condição obrigatória para merge/release |
| **P0/P1/P2** | Prioridade de suite (P0 = bloqueia merge) |
| **Device profile** | Perfil hardware para thresholds benchmark |

---

## 19. Leitura Recomendada

1. [01_Benchmarks.md](./01_Benchmarks.md) — harness e targets IA
2. [02_Unit.md](./02_Unit.md) — Vitest por pacote
3. [03_Integration.md](./03_Integration.md) — suites INT-*
4. [04_E2E.md](./04_E2E.md) — Maestro offline
5. [05_Performance.md](./05_Performance.md) — NFR consolidados
6. M12 [DevOps](../M12_DevOps/00_README.md) — CI/CD e release
7. Part 10 `09_Acceptance_Criteria.md` — RF completos
8. Part 2 `02_Monorepo.md` — Turborepo e pacotes

---

## 20. Estado de Implementação

| Componente | Spec Fase 2 | Implementação |
|------------|-------------|---------------|
| vitest.workspace.ts | ✅ | 🟡 |
| tools/quality/ | ✅ | 🟡 |
| tools/benchmarks/ | ✅ | 🟡 |
| Maestro flows P0 | ✅ | 🟡 |
| CI gates | ✅ | 🟡 |
| acceptance:report | ✅ | 🔴 |

*Atualizado: Junho 2026*
