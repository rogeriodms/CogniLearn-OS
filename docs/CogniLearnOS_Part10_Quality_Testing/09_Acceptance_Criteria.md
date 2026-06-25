# Critérios de Aceitação — RF-001 a RF-010

## Objetivo

Mapear **todos os critérios de aceitação (AC)** dos requisitos funcionais RF-001 a RF-010 para testes concretos, localização no repositório e estado de verificação.

## Legenda

| Símbolo | Significado |
|---------|-------------|
| ✅ | Implementado e testado |
| 🟡 | Teste especificado, código pendente |
| ⬜ | Não iniciado |

**Estado MVP global:** 🟡 Especificado (pré-implementação)

## Matriz Resumo

| RF | ACs | Unit | Integration | E2E | Benchmark | Security |
|----|-----|------|-------------|-----|-----------|----------|
| RF-001 | 4 | 1 | 2 | 1 | — | — |
| RF-002 | 5 | — | 1 | 3 | — | 2 |
| RF-003 | 5 | 1 | — | 1 | 2 | 2 |
| RF-004 | 5 | 1 | 2 | 1 | 1 | 1 |
| RF-005 | 5 | 1 | 2 | 2 | 1 | — |
| RF-006 | 5 | 1 | 2 | 1 | 1 | — |
| RF-007 | 5 | 3 | 2 | — | — | — |
| RF-008 | 5 | — | 3 | 2 | — | — |
| RF-009 | 5 | 2 | 1 | 2 | 1 | 1 |
| RF-010 | 5 | 1 | 1 | 2 | 1 | 1 |
| **Total** | **49** | **11** | **16** | **14** | **6** | **7** |

---

## RF-001 — Perfil de Estudante

| AC ID | Critério | Tipo | Teste / Localização | Estado |
|-------|----------|------|---------------------|--------|
| AC-RF001-01 | Perfil criado em ≤ 3 passos no onboarding | E2E | `e2e/maestro/flows/onboarding.yaml` (E2E-001) | 🟡 |
| AC-RF001-02 | Dados persistem após reinício da app | Integration | `INT-PER-001` em `03_Integration_Tests.md` | 🟡 |
| AC-RF001-03 | Metas editáveis e removíveis | Unit | `packages/profile/tests/unit/goals.test.ts` | 🟡 |
| AC-RF001-04 | Perfil exportável em JSON | Integration | `packages/profile/tests/integration/export.test.ts` | 🟡 |

### Script de verificação

```bash
pnpm test -- --grep "AC-RF001"
maestro test apps/mobile/e2e/maestro/flows/onboarding.yaml
```

---

## RF-002 — Autenticação Local

| AC ID | Critério | Tipo | Teste / Localização | Estado |
|-------|----------|------|---------------------|--------|
| AC-RF002-01 | PIN configurável no onboarding | E2E | `subflows/setup-pin.yaml` | 🟡 |
| AC-RF002-02 | Hash armazenado, nunca plain text | Security | `SEC-002` em `07_Security_Tests.md` | 🟡 |
| AC-RF002-03 | App bloqueada após timeout | E2E | `flows/auth.yaml` + timeout config | 🟡 |
| AC-RF002-04 | Biometria funciona se hardware disponível | E2E | `flows/biometric.yaml` (device farm) | 🟡 |
| AC-RF002-05 | Zero chamadas de rede durante auth | Security | `SEC-001` network monitor | 🟡 |

---

## RF-003 — LLM Local

| AC ID | Critério | Tipo | Teste / Localização | Estado |
|-------|----------|------|---------------------|--------|
| AC-RF003-01 | Inferência completa sem rede | E2E | `flows/session-offline.yaml` + SEC-001 | 🟡 |
| AC-RF003-02 | Latência P95 < 10s (256 tokens) | Benchmark | `BENCH-LLM-01` em `05_Benchmarks.md` | 🟡 |
| AC-RF003-03 | Zero requests HTTP durante inferência | Security | `SEC-001` scoped to inference | 🟡 |
| AC-RF003-04 | Modelo carrega em < 30s (mínimo) | Performance | `06_Performance.md` NFR-AI-003 | 🟡 |
| AC-RF003-05 | Queue serializa chamadas concorrentes | Unit | `packages/llm-runtime/tests/unit/queue.test.ts` | 🟡 |

---

## RF-004 — RAG Offline

| AC ID | Critério | Tipo | Teste / Localização | Estado |
|-------|----------|------|---------------------|--------|
| AC-RF004-01 | Retrieval funciona offline | E2E | `session-offline.yaml` (teacher usa RAG) | 🟡 |
| AC-RF004-02 | Top-5 chunks relevantes | Integration | `INT-RAG-002`, `BENCH-RAG-03` | 🟡 |
| AC-RF004-03 | Indexação pack English < 2 min | Performance | `BENCH-EMB-03` | 🟡 |
| AC-RF004-04 | Embeddings locais bge-small | Security | Verificar zero network + modelo local | 🟡 |
| AC-RF004-05 | Context builder respeita token limit | Unit | `packages/rag-engine/tests/unit/context-builder.test.ts` | 🟡 |

---

## RF-005 — Planeamento de Lições

| AC ID | Critério | Tipo | Teste / Localização | Estado |
|-------|----------|------|---------------------|--------|
| AC-RF005-01 | Plano gerado em < 5s | Performance | Planner benchmark | 🟡 |
| AC-RF005-02 | Prioriza mastery < 60% | Unit | `INT-PL-001` | 🟡 |
| AC-RF005-03 | Pré-requisitos do grafo respeitados | Integration | `planner/prerequisites.integration.test.ts` | 🟡 |
| AC-RF005-04 | Sessão interrompida retomável | E2E | `flows/session-resume.yaml` | 🟡 |
| AC-RF005-05 | Plano adapta após 3 sessões com erros | E2E | `flows/adaptive-plan.yaml` | 🟡 |

---

## RF-006 — Geração de Exercícios

| AC ID | Critério | Tipo | Teste / Localização | Estado |
|-------|----------|------|---------------------|--------|
| AC-RF006-01 | ≥ 3 tipos de exercício no MVP | E2E | `session-offline.yaml` (MC, fill, free-text) | 🟡 |
| AC-RF006-02 | Feedback gerado em < 8s | Performance | `BENCH-LLM-02` | 🟡 |
| AC-RF006-03 | Exercício alinhado ao conceito | Integration | `examiner/concept-alignment.integration.test.ts` | 🟡 |
| AC-RF006-04 | Dificuldade escala com mastery | Unit | `examiner/difficulty-scaling.test.ts` | 🟡 |
| AC-RF006-05 | Error memory influencia tipo | Integration | `examiner/error-memory.integration.test.ts` | 🟡 |

---

## RF-007 — Rastreamento de Conhecimento

| AC ID | Critério | Tipo | Teste / Localização | Estado |
|-------|----------|------|---------------------|--------|
| AC-RF007-01 | Score 0–100 por conceito | Unit | `MasteryRecord` bounds test | 🟡 |
| AC-RF007-02 | Score ↑ acertos, ↓ erros | Unit | `mastery-record.test.ts` | 🟡 |
| AC-RF007-03 | Decay após 7 dias sem prática | Unit | `mastery-decay.test.ts` | 🟡 |
| AC-RF007-04 | Histórico 30 dias consultável | Integration | `mastery-timeline.integration.test.ts` | 🟡 |
| AC-RF007-05 | Pré-requisitos no grafo | Integration | `knowledge-graph.integration.test.ts` | 🟡 |

---

## RF-008 — Digital Twin

| AC ID | Critério | Tipo | Teste / Localização | Estado |
|-------|----------|------|---------------------|--------|
| AC-RF008-01 | Twin criado com perfil | Integration | `twin/on-create.integration.test.ts` | 🟡 |
| AC-RF008-02 | Twin actualizado pós-sessão | E2E | `INT-ML-002` + E2E-003 | 🟡 |
| AC-RF008-03 | Erros sessão N em N+1 | E2E | `flows/error-memory-session.yaml` | 🟡 |
| AC-RF008-04 | Export JSON todas dimensões | Integration | `twin/export.integration.test.ts` | 🟡 |
| AC-RF008-05 | Eliminação remove Twin e memórias | Integration | `SEC-003` wipe | 🟡 |

---

## RF-009 — Analytics Local

| AC ID | Critério | Tipo | Teste / Localização | Estado |
|-------|----------|------|---------------------|--------|
| AC-RF009-01 | Dashboard renderiza em < 2s | Performance | `flows/dashboard.yaml` + perf hook | 🟡 |
| AC-RF009-02 | Métricas actualizadas após sessão | E2E | `INT-LA-001` + E2E-003 | 🟡 |
| AC-RF009-03 | Zero dados enviados a servidores | Security | `SEC-001`, `E2E-006` | 🟡 |
| AC-RF009-04 | Filtro de período funcional | Unit | `analytics/period-filter.test.ts` | 🟡 |
| AC-RF009-05 | Mastery global coerente | Unit | `INT-LA-003`, `AC-RF009-05` | 🟡 |

---

## RF-010 — Importação Knowledge Pack

| AC ID | Critério | Tipo | Teste / Localização | Estado |
|-------|----------|------|---------------------|--------|
| AC-RF010-01 | Pack English pré-instalado | E2E | `onboarding.yaml` assert "English" | 🟡 |
| AC-RF010-02 | Import .ckp externo < 5 min | Performance | `import-pack.yaml` timeout | 🟡 |
| AC-RF010-03 | Pack inválido rejeitado | Unit | `SEC-VAL-01` | 🟡 |
| AC-RF010-04 | Desinstalação remove dados | Integration | `content/uninstall.integration.test.ts` | 🟡 |
| AC-RF010-05 | Import 100% offline | E2E | `flows/import-pack.yaml` | 🟡 |

---

## Suite de Aceitação — Release MVP

Script único executado antes de tag de release:

```bash
#!/bin/bash
# tools/quality/run-acceptance-suite.sh
set -e

echo "=== AC Suite RF-001 to RF-010 ==="

pnpm test:unit -- --grep "AC-RF"
pnpm test:integration -- --grep "AC-RF|INT-"
pnpm test:security
pnpm benchmark -- --grep "BENCH-" --fail-on-regression

maestro test apps/mobile/e2e/maestro/flows/onboarding.yaml
maestro test apps/mobile/e2e/maestro/flows/session-offline.yaml
maestro test apps/mobile/e2e/maestro/flows/dashboard.yaml
maestro test apps/mobile/e2e/maestro/flows/import-pack.yaml
maestro test apps/mobile/e2e/maestro/flows/network-monitor.yaml

echo "=== All acceptance criteria verified ==="
```

## Rastreabilidade em Código

Convencão: comentário ou tag no teste

```typescript
/**
 * @acceptance AC-RF009-05
 * @requirement RF-009
 */
it('mastery global é média ponderada dos conceitos', () => { ... });
```

Ou via grep:

```bash
rg "@acceptance AC-RF" packages/ apps/
```

## Relatório de Aceitação

```typescript
interface AcceptanceReport {
  release: string;
  gitSha: string;
  executedAt: string;
  criteria: Array<{
    id: string;           // AC-RF009-01
    requirement: string;  // RF-009
    status: 'pass' | 'fail' | 'skip';
    testFile?: string;
    durationMs?: number;
    notes?: string;
  }>;
  summary: {
    total: 49;
    passed: number;
    failed: number;
    skipped: number;
  };
}
```

Gerado por `pnpm acceptance:report` — artefacto obrigatório em release.

## Critérios de Saída MVP (Definition of Done)

- [ ] 49/49 AC com teste automatizado associado
- [ ] 0 AC em estado `fail` na branch de release
- [ ] Relatório de aceitação arquivado
- [ ] Sign-off QA manual para ACs E2E-only (UX timing)

## Referências

- RF completos: Parte 1 — `05_Functional_Requirements.md`
- E2E flows: [04_E2E.md](./04_E2E.md)
- CI gates: [08_CI_Quality_Gates.md](./08_CI_Quality_Gates.md)
