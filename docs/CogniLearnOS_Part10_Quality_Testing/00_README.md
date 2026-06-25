# Parte 10 — Quality & Testing

## Visão Geral

A **Parte 10** define a estratégia de qualidade do CogniLearn OS: pirâmide de testes, cobertura por pacote, testes de integração e E2E offline, benchmarks de IA, gates de CI, critérios de aceitação e utilitários de teste.

### Princípios

| Princípio | Descrição |
|-----------|-----------|
| **Shift-left** | Testes acompanham cada PR desde o início |
| **Offline-first** | E2E validam fluxos em modo avião |
| **Contratos estáveis** | APIs públicas têm contract tests |
| **Performance como requisito** | Benchmarks bloqueiam regressões críticas |
| **Segurança contínua** | Prompt injection e encriptação testados automaticamente |

### Stack de Qualidade

```
┌─────────────────────────────────────────────────────────┐
│  CI Pipeline (GitHub Actions / local)                   │
├─────────────────────────────────────────────────────────┤
│  Lint (ESLint) + Typecheck (tsc) + Format (Prettier)    │
│  Unit Tests (Vitest) — por pacote                       │
│  Integration Tests (Vitest + SQLite in-memory)          │
│  Contract Tests — ports e DTOs                          │
│  E2E (Maestro primary / Detox secondary) — offline      │
│  Benchmarks (Vitest bench + custom harness)             │
│  Security Tests — injection, encryption, network        │
└─────────────────────────────────────────────────────────┘
```

### Índice de Documentos

| # | Documento | Conteúdo |
|---|-----------|----------|
| 01 | [Test Strategy](./01_Test_Strategy.md) | Pirâmide, tipos, responsabilidades |
| 02 | [Unit Tests](./02_Unit_Tests.md) | Vitest por pacote do monorepo |
| 03 | [Integration Tests](./03_Integration_Tests.md) | Memory+Learning, pipeline RAG |
| 04 | [E2E](./04_E2E.md) | Detox/Maestro, fluxos offline |
| 05 | [Benchmarks](./05_Benchmarks.md) | LLM, embeddings, retrieval |
| 06 | [Performance](./06_Performance.md) | Targets NFR e verificação |
| 07 | [Security Tests](./07_Security_Tests.md) | Prompt injection, encriptação |
| 08 | [CI Quality Gates](./08_CI_Quality_Gates.md) | Coverage, lint, thresholds |
| 09 | [Acceptance Criteria](./09_Acceptance_Criteria.md) | Mapeamento RF-001 a RF-010 |
| 10 | [Quality API](./10_Quality_API.md) | Utilitários e factories de teste |

### Pirâmide de Testes (resumo)

```
                    ┌───────┐
                    │  E2E  │  ~10% — fluxos críticos offline
                   ┌┴───────┴┐
                   │ Integr. │  ~25% — engines combinados
                  ┌┴─────────┴┐
                  │   Unit    │  ~65% — domínio e lógica pura
                  └───────────┘
```

### Requisitos Rastreados

| Categoria | Documentos |
|-----------|------------|
| RF-001 – RF-010 | [09_Acceptance_Criteria.md](./09_Acceptance_Criteria.md) |
| NFR-PERF / NFR-AI | [06_Performance.md](./06_Performance.md), [05_Benchmarks.md](./05_Benchmarks.md) |
| NFR-SEC | [07_Security_Tests.md](./07_Security_Tests.md) |
| NFR-OFF | [04_E2E.md](./04_E2E.md) |
| NFR-OPS | [08_CI_Quality_Gates.md](./08_CI_Quality_Gates.md) |

### Localização no Monorepo

```
CogniLearn-OS/
├── packages/*/tests/          # unit + integration por pacote
├── apps/mobile/e2e/           # Maestro flows
├── apps/mobile/.detox/        # Detox config (opcional)
├── tools/
│   ├── benchmarks/            # harness LLM/RAG
│   └── quality/               # shared test utilities
└── .github/workflows/ci.yml
```

### Comandos (Tasks do Editor)

| Task | Comando |
|------|---------|
| `cognify:test-all` | Todos os testes unit + integration |
| `cognify:test-e2e` | Maestro offline flows |
| `cognify:benchmark` | Benchmarks de IA |
| `cognify:lint` | ESLint monorepo |
| `cognify:coverage` | Relatório de cobertura |

### Métricas de Sucesso MVP

| Métrica | Target |
|---------|--------|
| Cobertura global (lines) | ≥ 70% |
| Cobertura domain (core engines) | ≥ 85% |
| CI verde em main | 100% |
| E2E críticos passando | 100% |
| Benchmarks P95 dentro NFR | 100% |
| AC RF-001–010 verificados | 100% antes de release |

### Glossário

| Termo | Definição |
|-------|-----------|
| **AC** | Acceptance Criteria — critério verificável de RF |
| **Contract test** | Teste que valida interface entre pacotes |
| **Fixture** | Dados de teste reutilizáveis |
| **Harness** | Ambiente controlado para benchmarks |
| **Quality gate** | Condição obrigatória para merge |

### Estado MVP

| Componente | Status |
|------------|--------|
| Estratégia e pirâmide | Especificado |
| Vitest por pacote | Especificado |
| Integration suites | Especificado |
| Maestro E2E offline | Especificado |
| Benchmarks IA | Especificado |
| CI gates | Especificado |
| Implementação CI | Planeado |

### Leitura Recomendada

1. Parte 1 — `05_Functional_Requirements.md` (RF e AC)
2. Parte 1 — `06_Non_Functional_Requirements.md` (NFR)
3. Parte 2 — `07_Dependency_Rules.md` (limites de import)
4. Parte 9 — Analytics (AC-RF009-*)
