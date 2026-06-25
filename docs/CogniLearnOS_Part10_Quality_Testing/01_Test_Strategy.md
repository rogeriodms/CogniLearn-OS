# Estratégia de Testes — Pirâmide e Processo

## Objetivo

Definir a **estratégia global de testes** do CogniLearn OS: pirâmide de testes, responsabilidades por camada, critérios de entrada/saída de PR e alinhamento com requisitos funcionais e não-funcionais.

## Pirâmide de Testes

```
                         ╱╲
                        ╱  ╲
                       ╱ E2E╲         10% esforço | alto valor UX
                      ╱──────╲        Maestro / Detox | fluxos offline
                     ╱        ╲
                    ╱ Integração╲     25% esforço | contratos entre engines
                   ╱────────────╲     Vitest + SQLite in-memory
                  ╱              ╲
                 ╱     Unit       ╲   65% esforço | rápido, determinístico
                ╱──────────────────╲ Vitest | domínio e application
               ╱────────────────────╲
```

### Distribuição alvo

| Camada | % testes | Tempo execução CI | Quando falha |
|--------|----------|-------------------|--------------|
| Unit | ~65% | < 2 min | Bloqueia merge |
| Integration | ~25% | < 5 min | Bloqueia merge |
| E2E | ~10% | < 15 min | Bloqueia release |
| Benchmarks | Ad-hoc | < 30 min | Bloqueia release se P95 regressão |
| Security | Paralelo | < 3 min | Bloqueia merge |

## Tipos de Teste

### 1. Testes Unitários

**O quê:** Funções puras, entidades de domínio, value objects, mappers, calculadoras de KPI.

**Onde:** `packages/<engine>/tests/unit/`

**Ferramenta:** Vitest

**Características:**
- Sem I/O real (repositórios mockados)
- Execução < 50ms por ficheiro típico
- Cobertura mínima 85% em `domain/` dos core engines

### 2. Testes de Integração

**O quê:** Interacção entre engines, SQLite real (in-memory), EventBus, pipelines completos.

**Onde:** `packages/<engine>/tests/integration/` + `tools/integration/`

**Exemplos:**
- Sessão completa: learning → memory → analytics
- RAG: import pack → embed → retrieve
- Migrations up/down

### 3. Testes E2E

**O quê:** Fluxos de utilizador na app mobile, incluindo modo avião.

**Onde:** `apps/mobile/e2e/`

**Ferramentas:**
- **Maestro** (primário) — YAML flows, CI-friendly
- **Detox** (secundário) — cenários complexos com sincronização nativa

### 4. Contract Tests

**O quê:** Garantir que DTOs e ports públicas não quebram consumidores.

**Onde:** `packages/*/tests/contract/`

**Exemplo:** `analytics-engine` exporta `DashboardDto` compatível com `apps/mobile`.

### 5. Benchmarks

**O quê:** Performance de LLM, embeddings e retrieval — não são testes pass/fail binários excepto em release.

**Onde:** `tools/benchmarks/`

### 6. Security Tests

**O quê:** Prompt injection, encriptação at-rest, zero network egress.

**Onde:** `tools/security/` + integrado em CI

## Matriz de Responsabilidade

| Pacote | Unit | Integration | E2E | Benchmark |
|--------|------|-------------|-----|-----------|
| shared | ✅ alta | — | — | — |
| memory-engine | ✅ alta | ✅ | via app | — |
| learning-engine | ✅ alta | ✅ | ✅ | — |
| analytics-engine | ✅ alta | ✅ | ✅ | — |
| rag-engine | ✅ média | ✅ | — | ✅ |
| llm-runtime | ✅ média | ✅ | — | ✅ |
| digital-twin | ✅ alta | ✅ | — | — |
| apps/mobile | componentes | — | ✅ | — |

## Fluxo de Qualidade no PR

```mermaid
flowchart TD
    A[Developer push] --> B[Pre-commit: lint + typecheck]
    B --> C[CI: unit tests]
    C --> D[CI: integration tests]
    D --> E[CI: coverage gate]
    E --> F[CI: security smoke]
    F --> G{Merge to main}
    G --> H[Nightly: E2E + benchmarks]
    H --> I{Release candidate}
    I --> J[Full AC suite RF-001–010]
```

### Critérios de merge (PR)

- [ ] Todos os unit tests passam
- [ ] Integration tests dos pacotes afectados passam
- [ ] Cobertura não diminui > 2% no pacote alterado
- [ ] ESLint zero errors
- [ ] TypeScript strict sem erros
- [ ] Novos RF/AC têm teste associado (se aplicável)

### Critérios de release

- [ ] E2E offline suite verde
- [ ] Benchmarks P95 dentro dos NFRs
- [ ] Todos os AC-RF001 a AC-RF010 verificados
- [ ] Security audit sem findings P0

## Testes por Fase de Implementação

| Fase | Foco de testes |
|------|----------------|
| 1 — Foundation | Perfil, auth, analytics events, migrations |
| 2 — AI Runtime | LLM mock + benchmark real |
| 3 — Memory | Twin consistency, SM-2 |
| 4 — RAG | Import, retrieval precision |
| 5 — Learning | Sessão E2E completa |
| 6 — UI | Maestro flows, a11y |

## Ambientes de Teste

| Ambiente | Uso | SQLite | LLM |
|----------|-----|--------|-----|
| `test:unit` | Unit | Mock | Mock |
| `test:integration` | Integration | :memory: | Mock |
| `test:integration:llm` | Benchmark local | File temp | Real (GGUF) |
| `test:e2e` | E2E | App real | Real ou stubbed |
| `test:e2e:ci` | CI | Seed data | Stubbed (determinístico) |

### LLM em CI

CI usa **stub determinístico** por defeito para velocidade:

```typescript
class StubLlmAdapter implements ILlmPort {
  async complete(req: LlmRequest): Promise<LlmResponse> {
    return { text: STUB_RESPONSES[req.templateId] ?? 'OK', tokens: 10 };
  }
}
```

Benchmarks com modelo real correm em **nightly** ou máquina self-hosted.

## Dados de Teste

| Estratégia | Uso |
|------------|-----|
| Factories | `createLearner()`, `createSession()` |
| Fixtures JSON | Knowledge Pack mini para RAG |
| Snapshots | Outputs de prompts estáveis (cuidado com flakiness) |
| Seed E2E | DB pré-populada no arranque de teste |

Ver [10_Quality_API.md](./10_Quality_API.md).

## Flakiness — Políticas

| Regra | Acção |
|-------|-------|
| Teste falha 1x em 100 | Investigar; não ignorar |
| E2E depende de timing | Usar `waitFor` / Maestro `assertVisible` |
| LLM non-determinístico | Não assert em texto exacto; assert estrutura |
| Retry em CI | Máximo 1 retry apenas em E2E |

## Cobertura — O Que NÃO Conta

- Ficheiros `*.d.ts`
- `index.ts` re-exports puros
- Migrations geradas
- Configs e scripts de build

## Métricas e Reporting

| Output | Ferramenta |
|--------|------------|
| Coverage HTML | Vitest + v8 |
| JUnit XML | CI artifacts |
| Benchmark JSON | Comparação entre runs |
| Maestro report | Vídeo + screenshots em falha |

## Cultura de Qualidade

1. **Teste o comportamento, não a implementação** — especialmente em domain
2. **Um AC = pelo menos um teste** — rastreabilidade em [09_Acceptance_Criteria.md](./09_Acceptance_Criteria.md)
3. **Falha de CI é prioridade P0** — não merge com vermelho
4. **Regressão de performance** — tratar como bug

## Referências

- Unit: [02_Unit_Tests.md](./02_Unit_Tests.md)
- Integration: [03_Integration_Tests.md](./03_Integration_Tests.md)
- E2E: [04_E2E.md](./04_E2E.md)
- CI gates: [08_CI_Quality_Gates.md](./08_CI_Quality_Gates.md)
