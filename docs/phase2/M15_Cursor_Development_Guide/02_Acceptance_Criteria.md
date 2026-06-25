# Índice Mestre de Critérios de Aceite — AC-Mxx ↔ AC-RFxxx

> **Módulo:** M15 · **Documento:** 02  
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025  
> **Fontes:** M01–M14, [09_Acceptance_Criteria.md](../../CogniLearnOS_Part10_Quality_Testing/09_Acceptance_Criteria.md)

---

## 1. Objetivo

Este documento é o **índice mestre de rastreabilidade** entre:

- **AC-M{module}-{doc}-{nn}** — critérios de aceite da Fase 2 (engenharia por módulo)
- **AC-RF{nnn}-{nn}** — critérios dos requisitos funcionais RF-001 a RF-010 (MVP)

Permite ao Cursor Agent e à QA saber **qual teste implementar**, **em que sprint**, e **como verificar**.

### Legenda de Estado

| Símbolo | Significado |
|---------|-------------|
| ⬜ | Não iniciado |
| 🟡 | Especificado / teste stub |
| 🟢 | Implementado e verde |
| 🔴 | Falha conhecida |

**Estado global MVP:** 🟡 Pré-implementação

---

## 2. Convenções de Nomenclatura

### 2.1 AC-M (Fase 2 — Módulos)

```
AC-M{MM}-{DD}-{NN}
  MM = módulo (01–15)
  DD = documento dentro do módulo (00=README, 01=primeiro tópico)
  NN = número sequencial do critério
```

**Exemplos:**
- `AC-M01-03-12` — M01 Domain Model, doc 03_Aggregates, critério 12
- `AC-M15-02-05` — M15, doc 02 (este índice), critério 5

### 2.2 AC-RF (Fase 1 — Requisitos Funcionais)

```
AC-RF{NNN}-{NN}
  NNN = RF-001 → 001, RF-010 → 010
  NN = critério dentro do RF (01–05)
```

### 2.3 Tagging em Código

```typescript
/**
 * @acceptance AC-RF007-01
 * @acceptance AC-M04-02-03
 * @requirement RF-007
 */
it('MasteryRecord score stays within 0-100', () => { ... });
```

```bash
rg "@acceptance AC-RF" core/ apps/
rg "@acceptance AC-M" core/ apps/ docs/phase2/
```

---

## 3. Mapa Sprint → RF → Módulos

| Sprint | Marco | RF principal | Módulos AC-M |
|--------|-------|--------------|--------------|
| F1 | M1 | RF-001, RF-007 (parcial) | M01, M02 |
| F2 | M2 | RF-003 | M07 |
| F3 | M3 | RF-004, RF-010 | M06, M10 |
| F4 | M4 | RF-007, RF-008, RF-009 (parcial) | M03, M04, M09 |
| F5 | M5 | RF-005, RF-006 | M05, M08 |
| F6 | M6 | RF-001, RF-002, RF-009 | M09 |
| F7 | M7 | RF-001–010 (todos) | M11, M12, M13, M15 |

---

## 4. Matriz RF → Sprint → Verificação

| RF | Título | Sprint | Comando verificação rápida |
|----|--------|--------|---------------------------|
| RF-001 | Perfil de Estudante | F1, F6 | `pnpm test -- --grep "AC-RF001"` |
| RF-002 | Autenticação Local | F6 | `pnpm test:security -- --grep "AC-RF002"` |
| RF-003 | LLM Local | F2 | `pnpm test -- --grep "AC-RF003"` |
| RF-004 | RAG Offline | F3 | `pnpm test:integration -- --grep "AC-RF004"` |
| RF-005 | Planeamento de Lições | F5 | `pnpm test -- --grep "AC-RF005"` |
| RF-006 | Geração de Exercícios | F5 | `pnpm test -- --grep "AC-RF006"` |
| RF-007 | Rastreamento Conhecimento | F1, F4 | `pnpm test -- --grep "AC-RF007"` |
| RF-008 | Digital Twin | F4 | `pnpm test:integration -- --grep "AC-RF008"` |
| RF-009 | Analytics Local | F4, F6 | `pnpm test -- --grep "AC-RF009"` |
| RF-010 | Import Knowledge Pack | F3 | `pnpm test -- --grep "AC-RF010"` |

---

## 5. RF-001 — Perfil de Estudante

| AC ID | Critério | Sprint | AC-M ligados | Teste | Estado |
|-------|----------|--------|--------------|-------|--------|
| AC-RF001-01 | Perfil em ≤ 3 passos onboarding | F6 | AC-M09-02-01, AC-M09-05-02 | E2E onboarding.yaml | 🟡 |
| AC-RF001-02 | Dados persistem após reinício | F1 | AC-M02-04-01, AC-M01-01-08 | INT-PER-001 | 🟡 |
| AC-RF001-03 | Metas editáveis e removíveis | F6 | AC-M01-07-15, AC-M09-05-08 | unit/goals.test.ts | 🟡 |
| AC-RF001-04 | Perfil exportável JSON | F6 | AC-M01-07-22, AC-M13-03-02 | integration/export.test.ts | 🟡 |

### Ligação M01/M02

| AC-M | Descrição | Satisfaz RF |
|------|-----------|-------------|
| AC-M01-01-08 | Entity `Learner` persistível | AC-RF001-02 |
| AC-M01-07-15 | UC UpdateLearningGoals | AC-RF001-03 |
| AC-M02-04-01 | Repository `LearnerRepository` round-trip | AC-RF001-02 |
| AC-M02-02-05 | Tabela `learners` com goals JSON | AC-RF001-03 |

---

## 6. RF-002 — Autenticação Local

| AC ID | Critério | Sprint | AC-M ligados | Teste | Estado |
|-------|----------|--------|--------------|-------|--------|
| AC-RF002-01 | PIN configurável onboarding | F6 | AC-M09-02-03, AC-M13-01-04 | setup-pin.yaml | 🟡 |
| AC-RF002-02 | Hash armazenado, nunca plaintext | F6 | AC-M13-02-01, AC-M13-02-03 | SEC-002 | 🟡 |
| AC-RF002-03 | App bloqueada após timeout | F6 | AC-M09-04-06, AC-M13-01-06 | auth.yaml | 🟡 |
| AC-RF002-04 | Biometria se hardware disponível | F6 | AC-M09-04-07 | biometric.yaml | 🟡 |
| AC-RF002-05 | Zero rede durante auth | F6 | AC-M13-04-01 | SEC-001 | 🟡 |

### Ligação M13

| AC-M | Descrição | Satisfaz RF |
|------|-----------|-------------|
| AC-M13-02-01 | PIN hashed com Argon2/bcrypt | AC-RF002-02 |
| AC-M13-04-01 | Threat model: auth offline-only | AC-RF002-05 |
| AC-M13-01-04 | Secure storage para credentials | AC-RF002-01 |

---

## 7. RF-003 — LLM Local

| AC ID | Critério | Sprint | AC-M ligados | Teste | Estado |
|-------|----------|--------|--------------|-------|--------|
| AC-RF003-01 | Inferência sem rede | F2 | AC-M07-03-01, AC-M07-04-02 | session-offline.yaml | 🟡 |
| AC-RF003-02 | Latência P95 < 10s (256 tokens) | F2, F7 | AC-M07-05-01 | BENCH-LLM-01 | 🟡 |
| AC-RF003-03 | Zero HTTP durante inferência | F2 | AC-M07-03-05, AC-M13-04-02 | SEC-001 | 🟡 |
| AC-RF003-04 | Modelo carrega < 30s | F2 | AC-M07-02-04 | Performance NFR-AI-003 | 🟡 |
| AC-RF003-05 | Queue serializa concorrência | F2 | AC-M07-03-03 | queue.test.ts | 🟡 |

### Ligação M07

| AC-M | Descrição | Satisfaz RF |
|------|-----------|-------------|
| AC-M07-01-01 | `LlmPort` interface estável | AC-RF003-01 |
| AC-M07-02-01 | LlamaCppAdapter funcional | AC-RF003-01 |
| AC-M07-03-03 | Serial queue para complete() | AC-RF003-05 |
| AC-M07-04-01 | MockLlmPort para CI | AC-RF003-01 (CI) |
| AC-M07-05-01 | Benchmark harness LLM | AC-RF003-02 |

---

## 8. RF-004 — RAG Offline

| AC ID | Critério | Sprint | AC-M ligados | Teste | Estado |
|-------|----------|--------|--------------|-------|--------|
| AC-RF004-01 | Retrieval offline | F3 | AC-M06-04-01, AC-M06-05-01 | session-offline.yaml | 🟡 |
| AC-RF004-02 | Top-5 chunks relevantes | F3 | AC-M06-05-03, AC-M06-06-02 | INT-RAG-002 | 🟡 |
| AC-RF004-03 | Indexação English < 2 min | F3, F7 | AC-M06-04-04, AC-M10-01-05 | BENCH-EMB-03 | 🟡 |
| AC-RF004-04 | Embeddings locais bge-small | F3 | AC-M07-02-05, AC-M06-04-02 | SEC network check | 🟡 |
| AC-RF004-05 | Context builder token limit | F3 | AC-M06-07-01, AC-M06-07-03 | context-builder.test.ts | 🟡 |

### Ligação M06/M10

| AC-M | Descrição | Satisfaz RF |
|------|-----------|-------------|
| AC-M06-03-01 | Chunking pipeline determinístico | AC-RF004-02 |
| AC-M06-05-03 | Cosine top-k retrieval | AC-RF004-02 |
| AC-M06-07-01 | ContextBuilder max 4096 tokens | AC-RF004-05 |
| AC-M10-01-01 | English pack manifest v1 válido | AC-RF004-03 |
| AC-M10-02-03 | Pack checksum SHA256 | AC-RF010-03 |

---

## 9. RF-005 — Planeamento de Lições

| AC ID | Critério | Sprint | AC-M ligados | Teste | Estado |
|-------|----------|--------|--------------|-------|--------|
| AC-RF005-01 | Plano gerado < 5s | F5 | AC-M05-02-04, AC-M05-00-05 | Planner benchmark | 🟡 |
| AC-RF005-02 | Prioriza mastery < 60% | F5 | AC-M05-02-01, AC-M05-03-02 | INT-PL-001 | 🟡 |
| AC-RF005-03 | Pré-requisitos grafo respeitados | F5 | AC-M05-03-05, AC-M01-03-08 | prerequisites.integration | 🟡 |
| AC-RF005-04 | Sessão interrompida retomável | F5, F6 | AC-M05-01-06, AC-M05-04-03 | session-resume.yaml | 🟡 |
| AC-RF005-05 | Plano adapta após 3 sessões erros | F5 | AC-M05-02-06, AC-M04-05-02 | adaptive-plan.yaml | 🟡 |

### Ligação M05

| AC-M | Descrição | Satisfaz RF |
|------|-----------|-------------|
| AC-M05-02-01 | StudyPlan prioriza weak concepts | AC-RF005-02 |
| AC-M05-03-05 | Knowledge graph prerequisites enforced | AC-RF005-03 |
| AC-M05-04-03 | Pause/resume session state | AC-RF005-04 |
| AC-M05-00-02 | Ciclo sessão offline completo | AC-RF005-04 |

---

## 10. RF-006 — Geração de Exercícios

| AC ID | Critério | Sprint | AC-M ligados | Teste | Estado |
|-------|----------|--------|--------------|-------|--------|
| AC-RF006-01 | ≥ 3 tipos exercício MVP | F5, F6 | AC-M08-03-01, AC-M09-03-04 | session-offline.yaml | 🟡 |
| AC-RF006-02 | Feedback < 8s | F5, F7 | AC-M08-04-02, AC-M07-05-02 | BENCH-LLM-02 | 🟡 |
| AC-RF006-03 | Exercício alinhado ao conceito | F5 | AC-M08-04-01, AC-M05-06-02 | concept-alignment.test | 🟡 |
| AC-RF006-04 | Dificuldade escala com mastery | F5 | AC-M05-05-01, AC-M08-04-04 | difficulty-scaling.test | 🟡 |
| AC-RF006-05 | Error memory influencia tipo | F5 | AC-M04-05-03, AC-M08-04-05 | error-memory.integration | 🟡 |

### Ligação M08 (Multi-Agent)

| AC-M | Descrição | Satisfaz RF |
|------|-----------|-------------|
| AC-M08-03-01 | Examiner gera MC, fill, free-text | AC-RF006-01 |
| AC-M08-04-01 | Examiner valida conceptId | AC-RF006-03 |
| AC-M08-02-02 | Teacher hints via RAG | AC-RF004-01 |
| AC-M08-05-01 | Reflection agent pós-sessão | RF-005 Should |

---

## 11. RF-007 — Rastreamento de Conhecimento

| AC ID | Critério | Sprint | AC-M ligados | Teste | Estado |
|-------|----------|--------|--------------|-------|--------|
| AC-RF007-01 | Score 0–100 por conceito | F1, F4 | AC-M01-02-04, AC-M04-01-01 | MasteryRecord bounds | 🟡 |
| AC-RF007-02 | Score ↑ acertos, ↓ erros | F4 | AC-M04-01-03, AC-M04-02-01 | mastery-record.test.ts | 🟡 |
| AC-RF007-03 | Decay após 7 dias | F4 | AC-M04-01-05, AC-M04-03-02 | mastery-decay.test.ts | 🟡 |
| AC-RF007-04 | Histórico 30 dias | F4 | AC-M02-03-06, AC-M04-02-04 | mastery-timeline.integration | 🟡 |
| AC-RF007-05 | Pré-requisitos no grafo | F4, F5 | AC-M05-03-01, AC-M01-03-08 | knowledge-graph.integration | 🟡 |

### Ligação M04

| AC-M | Descrição | Satisfaz RF |
|------|-----------|-------------|
| AC-M04-01-01 | Aggregate MasteryRecord invariantes | AC-RF007-01 |
| AC-M04-02-01 | RecordAttempt use case | AC-RF007-02 |
| AC-M04-03-02 | Forgetting curve decay | AC-RF007-03 |
| AC-M04-01-03 | MasteryLevel VO 0-100 | AC-RF007-01 |

---

## 12. RF-008 — Digital Twin

| AC ID | Critério | Sprint | AC-M ligados | Teste | Estado |
|-------|----------|--------|--------------|-------|--------|
| AC-RF008-01 | Twin criado com perfil | F4 | AC-M03-01-01, AC-M03-02-01 | twin/on-create.integration | 🟡 |
| AC-RF008-02 | Twin actualizado pós-sessão | F4, F5 | AC-M03-03-02, AC-M03-00-02 | INT-ML-002, E2E-003 | 🟡 |
| AC-RF008-03 | Erros sessão N em N+1 | F5 | AC-M03-04-03, AC-M04-05-01 | error-memory-session.yaml | 🟡 |
| AC-RF008-04 | Export JSON todas dimensões | F4 | AC-M03-05-01, AC-M01-07-24 | twin/export.integration | 🟡 |
| AC-RF008-05 | Eliminação remove twin + memórias | F6, F7 | AC-M03-06-02, AC-M13-03-05 | SEC-003 | 🟡 |

### Ligação M03

| AC-M | Descrição | Satisfaz RF |
|------|-----------|-------------|
| AC-M03-01-01 | LearnerProfile projection schema | AC-RF008-01 |
| AC-M03-03-02 | Handler MasteryUpdated → twin | AC-RF008-02 |
| AC-M03-04-03 | ErrorMemory dimension | AC-RF008-03 |
| AC-M03-00-02 | Twin update latency < 100ms | AC-RF008-02 |

---

## 13. RF-009 — Analytics Local

| AC ID | Critério | Sprint | AC-M ligados | Teste | Estado |
|-------|----------|--------|--------------|-------|--------|
| AC-RF009-01 | Dashboard render < 2s | F6 | AC-M09-03-08, AC-M09-00-05 | dashboard.yaml | 🟡 |
| AC-RF009-02 | Métricas pós-sessão | F4, F6 | AC-M09-07-01, AC-M04-00-03 | INT-LA-001 | 🟡 |
| AC-RF009-03 | Zero dados a servidores | F4–F7 | AC-M09-08-01, AC-M13-04-03 | SEC-001, E2E-006 | 🟡 |
| AC-RF009-04 | Filtro período funcional | F6 | AC-M09-03-06, AC-M09-02-04 | period-filter.test.ts | 🟡 |
| AC-RF009-05 | Mastery global coerente | F4 | AC-M09-04-02, AC-M04-01-04 | INT-LA-003 | 🟡 |

### Ligação M09 Analytics (Part 9) + M04

| AC-M | Descrição | Satisfaz RF |
|------|-----------|-------------|
| AC-M09-07-01 | Event ingestion SessionCompleted | AC-RF009-02 |
| AC-M09-04-02 | Global mastery weighted average | AC-RF009-05 |
| AC-M09-08-01 | Privacy: local-only analytics | AC-RF009-03 |

---

## 14. RF-010 — Importação Knowledge Pack

| AC ID | Critério | Sprint | AC-M ligados | Teste | Estado |
|-------|----------|--------|--------------|-------|--------|
| AC-RF010-01 | Pack English pré-instalado | F3, F6 | AC-M10-01-02, AC-M10-03-01 | onboarding.yaml | 🟡 |
| AC-RF010-02 | Import .ckp externo < 5 min | F3, F6 | AC-M10-04-01, AC-M06-02-03 | import-pack.yaml | 🟡 |
| AC-RF010-03 | Pack inválido rejeitado | F3 | AC-M10-02-03, AC-M06-01-04 | SEC-VAL-01 | 🟡 |
| AC-RF010-04 | Desinstalação remove dados | F3 | AC-M10-05-02, AC-M06-02-05 | uninstall.integration | 🟡 |
| AC-RF010-05 | Import 100% offline | F3 | AC-M10-04-02, AC-M06-00-01 | import-pack.yaml | 🟡 |

---

## 15. Índice por Módulo Fase 2

### M01 — Domain Model

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M01-00-01 a AC-M01-00-08 | — | Meta |
| AC-M01-01-* | RF-001, RF-007 | F1 |
| AC-M01-02-* | RF-007 | F1 |
| AC-M01-03-* | RF-005, RF-007 | F1, F5 |
| AC-M01-04-* | Todos (eventos) | F1, F4 |
| AC-M01-07-* | RF-001, RF-005 | F5, F6 |

### M02 — SQLite Design

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M02-01-* | RF-001, RF-007 | F1 |
| AC-M02-02-* | RF-010 | F1, F3 |
| AC-M02-03-* | RF-007, RF-009 | F1, F4 |
| AC-M02-04-* | RF-001 | F1 |
| AC-M02-05-* | RF-001 (backup) | F7 |

### M03 — Digital Twin

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M03-00-* | RF-008 | F4 |
| AC-M03-01-* a AC-M03-06-* | RF-008 | F4, F5 |

### M04 — Memory Engine

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M04-00-* | RF-007, RF-008 | F4 |
| AC-M04-01-* | RF-007 | F4 |
| AC-M04-02-* | RF-007 | F4 |
| AC-M04-05-* | RF-006, RF-008 | F4, F5 |

### M05 — Learning Engine

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M05-00-* | RF-005, RF-006 | F5 |
| AC-M05-01-* a AC-M05-06-* | RF-005, RF-006 | F5 |

### M06 — Offline RAG

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M06-00-* | RF-004 | F3 |
| AC-M06-01-* a AC-M06-07-* | RF-004, RF-010 | F3 |

### M07 — AI Runtime

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M07-00-* | RF-003 | F2 |
| AC-M07-01-* a AC-M07-05-* | RF-003, RF-006 | F2, F5 |

### M08 — Multi-Agent

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M08-00-* | RF-005, RF-006 | F5 |
| AC-M08-02-* | RF-004 | F5 |
| AC-M08-03-* a AC-M08-05-* | RF-006 | F5 |

### M09 — UI Specification

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M09-00-* | RF-001, RF-002, RF-009 | F6 |
| AC-M09-01-* a AC-M09-05-* | RF-001–002, RF-009 | F6 |

### M10 — Knowledge Packs

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M10-01-* | RF-010, RF-004 | F3 |
| AC-M10-02-* a AC-M10-05-* | RF-010 | F3 |

### M11 — Testing

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M11-00-* | RF-001–010 | F7 |
| AC-M11-01-* a AC-M11-05-* | Cobertura AC-RF | F7 |

### M12 — DevOps

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M12-01-* | — | F0, F7 |
| AC-M12-02-* | RF-003 (build nativo) | F2, F7 |

### M13 — Segurança

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M13-01-* | RF-002 | F6, F7 |
| AC-M13-02-* | RF-002 | F6 |
| AC-M13-04-* | RF-003, RF-009 | F2–F7 |

### M15 — Cursor Guide (meta)

| AC-M | RF ligado | Sprint |
|------|-----------|--------|
| AC-M15-00-* | — | Contínuo |
| AC-M15-01-* | — | Contínuo |
| AC-M15-02-* | RF-001–010 (índice) | Contínuo |

---

## 16. Matriz de Cobertura de Testes

| Tipo teste | AC-RF count | Localização |
|------------|-------------|-------------|
| Unit | 11 | `core/*/tests/unit/` |
| Integration | 16 | `core/*/tests/integration/` |
| E2E | 14 | `apps/mobile/e2e/maestro/` |
| Benchmark | 6 | `tools/benchmark/` |
| Security | 7 | `tools/quality/security/` |
| **Total RF** | **49** | — |

---

## 17. Suite de Aceitação Release (F7)

```bash
#!/bin/bash
# tools/quality/run-acceptance-suite.sh
set -e

echo "=== AC Suite RF-001 to RF-010 + spot check AC-M ==="

pnpm test:unit -- --grep "AC-RF|AC-M04|AC-M07"
pnpm test:integration -- --grep "AC-RF|INT-"
pnpm test:security
pnpm benchmark -- --grep "BENCH-" --fail-on-regression

maestro test apps/mobile/e2e/maestro/flows/onboarding.yaml
maestro test apps/mobile/e2e/maestro/flows/session-offline.yaml
maestro test apps/mobile/e2e/maestro/flows/dashboard.yaml
maestro test apps/mobile/e2e/maestro/flows/import-pack.yaml
maestro test apps/mobile/e2e/maestro/flows/network-monitor.yaml

pnpm acceptance:report

echo "=== 49 AC-RF + M-module spot checks ==="
```

---

## 18. Relatório de Aceitação

```typescript
interface AcceptanceReport {
  release: string;
  gitSha: string;
  executedAt: string;
  criteria: Array<{
    id: string;           // AC-RF009-01 ou AC-M04-02-01
    requirement?: string; // RF-009
    module?: string;      // M04
    status: 'pass' | 'fail' | 'skip';
    testFile?: string;
    durationMs?: number;
    notes?: string;
  }>;
  summary: {
    rfTotal: 49;
    rfPassed: number;
    rfFailed: number;
    mSpotChecks: number;
  };
}
```

Gerado por `pnpm acceptance:report` — artefacto obrigatório M7.

---

## 19. Definition of Done — AC

Um AC está **done** quando:

1. Teste automatizado existe com tag `@acceptance`
2. Teste passa na branch de release
3. Ligação RF ↔ M documentada neste índice (se nova)
4. CI gate relevante inclui o teste
5. Para E2E-only: sign-off QA manual registado

---

## 20. Critérios de Aceite deste Documento

| ID | Critério | Estado |
|----|----------|--------|
| AC-M15-02-01 | Todos RF-001–010 mapeados | 🟢 |
| AC-M15-02-02 | Ligação AC-M por módulo | 🟢 |
| AC-M15-02-03 | Comandos verificação por RF | 🟢 |
| AC-M15-02-04 | Suite release documentada | 🟢 |
| AC-M15-02-05 | Matriz cobertura testes | 🟢 |
| AC-M15-02-06 | Convenções tagging código | 🟢 |
| AC-M15-02-07 | Mapa sprint → RF | 🟢 |
| AC-M15-02-08 | ≥ 400 linhas | 🟢 |

---

*Continuar em [03_Implementation_Order.md](./03_Implementation_Order.md)*
