# Sprint Prompts — F1 a F7 (Copy-Paste para Cursor Agent)

> **Módulo:** M15 · **Documento:** 01  
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025  
> **Fonte:** [10_Implementation_Order.md](../../CogniLearnOS_Part2_Architecture/10_Implementation_Order.md)

---

## Como Usar Este Documento

1. Identificar a **fase activa** (F1–F7) e o **entregável** (ex.: F3.5).
2. Copiar o bloco **PROMPT COMPLETO** ou **PROMPT MICRO** (entregável único).
3. Colar no **Cursor Agent** (modo Agent, não Ask).
4. Anexar contexto via `@` conforme secção **Contexto obrigatório**.
5. Após conclusão, executar **Comandos de verificação** literalmente.
6. Validar ACs em [02_Acceptance_Criteria.md](./02_Acceptance_Criteria.md).

### Legenda dos Prompts

| Secção | Significado |
|--------|-------------|
| **Pré-condições** | O que deve estar verde antes |
| **Scope** | O que implementar |
| **Ficheiros** | Paths permitidos (strict) |
| **Constraints** | Regras invioláveis |
| **Não fazer** | Anti-patterns |
| **Verificação** | Comandos shell |
| **ACs alvo** | Critérios a marcar |

---

## F1 — Data Layer e Shared

**Marco:** M1 — SQLite Migrado  
**Duração:** ~2 semanas · **Depende de:** F0 (M0)  
**ADRs:** ADR-004, ADR-006  
**Módulos Fase 2:** M01, M02

### Pré-condições F1

```bash
pnpm turbo build && pnpm lint && pnpm test
# F0 completo: CI verde, packages scaffolded
```

---

### F1 — PROMPT COMPLETO (Sprint inteira)

```markdown
## Tarefa: Implementar Fase 1 — Data Layer e Shared (Marco M1)

Implementa TODOS os entregáveis F1.1 a F1.8 do CogniLearn OS conforme:
- @docs/CogniLearnOS_Part2_Architecture/10_Implementation_Order.md (secção Fase 1)
- @docs/phase2/M01_Domain_Model/00_README.md
- @docs/phase2/M02_SQLite_Design/00_README.md (se existir)
- @docs/CogniLearnOS_Part8_Data_Layer/
- @docs/CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md

### Scope
1. **F1.1** — `core/shared`: branded IDs, `Result<T,E>`, error types, testes unitários
2. **F1.2** — `DomainEventEnvelope` versionado (schema v1)
3. **F1.3** — Drizzle schema base: `learners`, `knowledge_packs`, migração v001
4. **F1.4** — Driver expo-sqlite + connection pool + CRUD smoke
5. **F1.5** — Repository pattern exemplo: `MasteryRecord` round-trip
6. **F1.6** — `InProcessEventBus` pub/sub síncrono
7. **F1.7** — MMKV wrapper para preferências mobile
8. **F1.8** — Migração automática idempotente no arranque da app

### Ficheiros permitidos
- `core/shared/**`
- `core/memory-engine/src/domain/**`
- `core/memory-engine/src/application/ports/**`
- `core/memory-engine/src/infrastructure/database/**`
- `core/memory-engine/src/infrastructure/event-bus/**`
- `apps/mobile/src/di/**`
- `apps/mobile/src/infrastructure/database/**`
- `apps/mobile/src/infrastructure/preferences/**`
- `tooling/**` (apenas se necessário para testes)
- `docs/` — NÃO criar unless pedido

### Constraints
- `domain/` NUNCA importa `infrastructure/` ou Drizzle
- Branded types: `LearnerId`, `ConceptId`, `PackId` — sem string raw em APIs públicas
- Eventos: payload JSON-serializável, `eventId` UUID, `occurredAt` ISO8601
- Migrações: idempotentes, numeradas `v001_*.sql`
- Testes com `@acceptance` onde aplicável (ver AC-RF001-02, AC-RF007-01)
- Responder em português; código em inglês
- NÃO criar commits

### Não fazer
- Implementar LLM, RAG ou UI screens (fora scope F1)
- fetch/HTTP em qualquer código
- Exportar entities de `index.ts` — só DTOs e use cases
- `any` em `domain/`

### Verificação (executar todos)
pnpm --filter @cognilearn/shared test
pnpm --filter @cognilearn/memory-engine test
pnpm lint
pnpm lint:boundaries
pnpm typecheck
pnpm test:integration -- --grep "F1|M1|migration|event-bus" || pnpm test:integration
cd apps/mobile && pnpm expo start --non-interactive &
# Confirmar migração no log de arranque

### ACs alvo
- AC-M01-01-*, AC-M02-01-*
- AC-RF001-02, AC-RF007-01
- Marco M1 checklist em 03_Implementation_Order.md
```

---

### F1.1 — Micro: Shared kernel

```markdown
## Tarefa: F1.1 — Shared kernel (branded IDs, Result, errors)

Implementa APENAS entregável F1.1 em `core/shared/`.

Referências:
- @docs/phase2/M01_Domain_Model/01_Entities.md
- @docs/phase2/M01_Domain_Model/02_Value_Objects.md
- @docs/CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md

### Scope
- Branded types: `LearnerId`, `ConceptId`, `PackId`, `SessionId`, `EventId`
- `Result<T, E>` com `ok()` / `err()` helpers
- Hierarchy `DomainError` → `ValidationError`, `NotFoundError`, `ConflictError`
- Testes unitários ≥ 90% coverage neste pacote

### Ficheiros
- `core/shared/src/types/**`
- `core/shared/src/errors/**`
- `core/shared/src/result/**`
- `core/shared/tests/**`
- `core/shared/package.json`, `core/shared/tsconfig.json`

### Constraints
- Zero dependências de outros pacotes `@cognilearn/*`
- Strict TypeScript, sem `any`

### Verificação
pnpm --filter @cognilearn/shared test
pnpm --filter @cognilearn/shared test -- --coverage
pnpm lint -- --filter @cognilearn/shared
pnpm typecheck
```

---

### F1.3 — Micro: Drizzle schema

```markdown
## Tarefa: F1.3 — Drizzle schema base + migração v001

Implementa APENAS entregável F1.3.

Referências:
- @docs/CogniLearnOS_Part8_Data_Layer/02_SQLite_Schema.md
- @docs/CogniLearnOS_Part8_Data_Layer/03_Drizzle_ORM.md
- @docs/CogniLearnOS_Part8_Data_Layer/05_Migrations.md

### Scope
- Tabelas: `learners`, `knowledge_packs`, `schema_migrations`
- Drizzle schema em `core/memory-engine/src/infrastructure/database/schema/`
- Migração SQL `v001_initial.sql`
- Script gerar migração documentado no README do pacote

### Ficheiros
- `core/memory-engine/src/infrastructure/database/**`
- `core/memory-engine/drizzle/**` ou `migrations/**`

### Constraints
- PKs UUID text; timestamps ISO stored as integer epoch ou text — consistente
- FK constraints onde aplicável
- Não implementar repositories completos (isso é F1.5)

### Verificação
pnpm --filter @cognilearn/memory-engine test
pnpm typecheck
# Teste integração schema se existir
pnpm test:integration -- --grep "schema|v001"
```

---

### F1.6 — Micro: Event Bus

```markdown
## Tarefa: F1.6 — InProcessEventBus

Implementa APENAS entregável F1.6.

Referências:
- @docs/phase2/M01_Domain_Model/04_Domain_Events.md
- @docs/CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md

### Scope
- Interface `EventBusPort` em application
- Implementação `InProcessEventBus` síncrona
- Subscribe/unsubscribe por `eventType`
- Handler errors não silenciam outros handlers (log + continue)
- Testes: publish → 2 handlers → ambos chamados

### Ficheiros
- `core/shared/src/events/DomainEventEnvelope.ts` (se F1.2 não feito)
- `core/memory-engine/src/application/ports/EventBusPort.ts`
- `core/memory-engine/src/infrastructure/event-bus/InProcessEventBus.ts`
- `core/memory-engine/tests/unit/event-bus.test.ts`

### Verificação
pnpm --filter @cognilearn/memory-engine test -- --grep "event-bus|EventBus"
pnpm lint:boundaries
```

---

## F2 — LLM Runtime

**Marco:** M2 — Inferência Local  
**Duração:** ~3 semanas · **Depende de:** F1  
**ADRs:** ADR-002, ADR-003, ADR-005  
**Módulos Fase 2:** M07

### Pré-condições F2

```bash
pnpm test:integration -- --grep "M1|migration"  # F1 verde
```

---

### F2 — PROMPT COMPLETO

```markdown
## Tarefa: Implementar Fase 2 — LLM Runtime (Marco M2)

Implementa entregáveis F2.1 a F2.8 conforme:
- @docs/CogniLearnOS_Part2_Architecture/10_Implementation_Order.md (Fase 2)
- @docs/phase2/M07_AI_Runtime/00_README.md
- @docs/CogniLearnOS_Part3_Local_AI/
- @docs/CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md

### Scope
1. **F2.1** — Native module llama.cpp via JSI (iOS primeiro, depois Android)
2. **F2.2** — `LlmPort` + `LlamaCppAdapter` — complete prompt < 10s dev
3. **F2.3** — `ModelManager` load/unload + memory warning handling
4. **F2.4** — Qwen3 chat template (instruct format correcto)
5. **F2.5** — `EmbeddingPort` + bge-small — vector 384-dim
6. **F2.6** — `MockLlmPort` + `MockEmbeddingPort` para CI
7. **F2.7** — UI download/import GGUF (mobile)
8. **F2.8** — `model.config.json` paths e params configuráveis

### Ficheiros permitidos
- `core/llm-runtime/**`
- `apps/mobile/modules/llama-cpp/**` ou `apps/mobile/native/**`
- `apps/mobile/src/features/model-setup/**`
- `apps/mobile/model.config.json`
- `apps/mobile/app.json`, `apps/mobile/eas.json` (build config)

### Constraints
- `llm-runtime` depende APENAS de `shared`
- CI NUNCA invoca GPU — usar MockLlmPort
- Queue serializa chamadas LLM concorrentes (AC-RF003-05)
- Zero HTTP durante inferência (AC-RF003-03)
- Native code: pin llama.cpp version documentada

### Não fazer
- Integrar teacher-engine ou RAG (F3/F5)
- Hardcode `/Users/...` paths — usar FileSystem API

### Verificação
pnpm --filter @cognilearn/llm-runtime test
pnpm test -- --grep "MockLlm|AC-RF003"
pnpm lint:boundaries
pnpm typecheck
# Device/simulator manual:
# Prompt "Hello" → resposta coerente offline
eas build --profile development --platform ios --local  # se ambiente disponível

### ACs alvo
- AC-RF003-01 a AC-RF003-05
- AC-M07-01-*
- Marco M2
```

---

### F2.2 — Micro: LlmPort + Adapter

```markdown
## Tarefa: F2.2 — LlmPort + LlamaCppAdapter (TypeScript layer)

Implementa camada TypeScript do LLM (native bindings podem ser stub inicial).

### Scope
- `LlmPort` interface: `complete()`, `stream()` optional MVP
- `CompletionRequest`: prompt, maxTokens, temperature, stopSequences
- `LlamaCppAdapter implements LlmPort` — delega para native module
- `LlamaCppStub` para dev sem native build

### Ficheiros
- `core/llm-runtime/src/application/ports/LlmPort.ts`
- `core/llm-runtime/src/infrastructure/llama/LlamaCppAdapter.ts`
- `core/llm-runtime/tests/unit/llm-port.test.ts`

### Verificação
pnpm --filter @cognilearn/llm-runtime test
pnpm lint:boundaries
```

---

### F2.6 — Micro: MockLlmPort

```markdown
## Tarefa: F2.6 — MockLlmPort para CI

### Scope
- `MockLlmPort` respostas determinísticas por hash do prompt
- `MockEmbeddingPort` vector fixo 384-dim normalizado
- Registar em DI para profile `test` / `ci`
- Testes AC-RF003-05 queue serialization

### Ficheiros
- `core/llm-runtime/src/infrastructure/mock/MockLlmPort.ts`
- `core/llm-runtime/src/infrastructure/mock/MockEmbeddingPort.ts`
- `core/llm-runtime/tests/unit/queue.test.ts`
- `core/llm-runtime/tests/unit/mock-llm.test.ts`

### Verificação
pnpm --filter @cognilearn/llm-runtime test
pnpm test -- --grep "AC-RF003"
```

---

## F3 — Content Engine e RAG

**Marco:** M3 — RAG Offline  
**Duração:** ~3 semanas · **Depende de:** F2  
**ADRs:** ADR-010, ADR-012  
**Módulos Fase 2:** M06, M10

### Pré-condições F3

```bash
pnpm --filter @cognilearn/llm-runtime test  # MockEmbeddingPort disponível
```

---

### F3 — PROMPT COMPLETO

```markdown
## Tarefa: Implementar Fase 3 — Content Engine e RAG (Marco M3)

Referências:
- @docs/CogniLearnOS_Part2_Architecture/10_Implementation_Order.md (Fase 3)
- @docs/phase2/M06_Offline_RAG/00_README.md
- @docs/phase2/M10_Knowledge_Packs/00_README.md
- @docs/CogniLearnOS_Part6_Offline_RAG/
- @docs/CogniLearnOS_Part6_Offline_RAG/08_Knowledge_Packs.md

### Scope
1. **F3.1** — manifest.json schema v1 + validação Zod
2. **F3.2** — Import pack sideload (English)
3. **F3.3** — Chunking pipeline → SQLite
4. **F3.4** — Embedding index persistido (bge-small)
5. **F3.5** — Vector search top-k
6. **F3.6** — Context builder < 4K tokens
7. **F3.7** — English Knowledge Pack v1.0.0 no repo
8. **F3.8** — Pack management API: list, import, delete

### Ficheiros permitidos
- `core/content-engine/**`
- `core/rag-engine/**`
- `knowledge-packs/english/**`
- `core/memory-engine/src/infrastructure/database/schema/` (tabelas chunks)
- `apps/mobile/src/features/packs/**` (mínimo para sideload test)

### Constraints
- `rag-engine` → `shared`, `llm-runtime` (EmbeddingPort only)
- Checksum validation rejeita pack corrompido (AC-RF010-03)
- Rollback transaccional em import falhado
- 100% offline (AC-RF004-01, AC-RF010-05)

### Verificação
pnpm --filter @cognilearn/content-engine test
pnpm --filter @cognilearn/rag-engine test
pnpm test:integration -- --grep "RAG|pack|chunk|AC-RF004|AC-RF010"
pnpm lint:boundaries
pnpm typecheck
# Query integration: "present perfect" → 5 chunks relevantes

### ACs alvo
- AC-RF004-01 a AC-RF004-05
- AC-RF010-01 a AC-RF010-05
- AC-M06-*, AC-M10-*
```

---

### F3.5 — Micro: Vector search

```markdown
## Tarefa: F3.5 — Vector search top-k

### Scope
- `RetrievalPort.retrieve({ query, topK, packId? })`
- Cosine similarity em SQLite (blob vectors) ou extensão sqlite-vec se adoptada
- Ranking básico + dedup por documentId
- Teste: query "present perfect" → ≥3 chunks com score > threshold em fixture English

### Ficheiros
- `core/rag-engine/src/application/ports/RetrievalPort.ts`
- `core/rag-engine/src/infrastructure/retrieval/SqliteVectorRetrieval.ts`
- `core/rag-engine/tests/integration/retrieval.test.ts`

### Verificação
pnpm --filter @cognilearn/rag-engine test
pnpm test:integration -- --grep "INT-RAG|AC-RF004-02"
```

---

## F4 — Memory e Analytics

**Marco:** M4 — Memória Persistente  
**Duração:** ~3 semanas (paralelo F2/F3) · **Depende de:** F1  
**ADRs:** ADR-008, ADR-011  
**Módulos Fase 2:** M03, M04

### Pré-condições F4

```bash
# F1 verde — NÃO requer F2/F3
pnpm test:integration -- --grep "M1|migration"
```

---

### F4 — PROMPT COMPLETO

```markdown
## Tarefa: Implementar Fase 4 — Memory e Analytics (Marco M4)

Referências:
- @docs/CogniLearnOS_Part2_Architecture/10_Implementation_Order.md (Fase 4)
- @docs/phase2/M03_Digital_Twin/00_README.md
- @docs/phase2/M04_Memory_Engine/00_README.md
- @docs/CogniLearnOS_Part4_Memory_Engine/
- @docs/CogniLearnOS_Part9_Analytics_Engine/

### Scope
1. **F4.1** — `MasteryRecord` aggregate, invariantes [0,1]
2. **F4.2** — `RecordAttempt` use case → emite `MasteryUpdated`
3. **F4.3** — `EpisodicMemory` append + query recente
4. **F4.4** — `ConsolidationService` merge episódios
5. **F4.5** — Analytics event ingestion append-only
6. **F4.6** — Daily aggregates: streak, time studied
7. **F4.7** — DigitalTwin projections — `LearnerProfile` actualiza
8. **F4.8** — Event handlers wired: learning → memory → twin → analytics

### Ficheiros permitidos
- `core/memory-engine/**`
- `core/analytics-engine/**`
- `core/digital-twin/**`
- `apps/mobile/src/di/event-handlers/**`

### Constraints
- memory-engine NÃO importa learning-engine
- Handlers idempotentes por `eventId` (replay-safe)
- Twin update < 100ms em teste integração (AC-RF008-02)
- Mastery bounds AC-RF007-01, AC-RF007-02

### Verificação
pnpm --filter @cognilearn/memory-engine test
pnpm --filter @cognilearn/analytics-engine test
pnpm --filter @cognilearn/digital-twin test
pnpm test:integration -- --grep "M4|mastery|twin|AC-RF007|AC-RF008|AC-RF009"
pnpm lint:boundaries

### ACs alvo
- AC-RF007-*, AC-RF008-*, AC-RF009-02
- AC-M03-*, AC-M04-*
```

---

### F4.2 — Micro: RecordAttempt

```markdown
## Tarefa: F4.2 — RecordAttempt use case

### Scope
- Input: learnerId, conceptId, correct, latencyMs, sessionId
- Actualiza MasteryRecord com algoritmo documentado em Part 5
- Emite `MasteryUpdated` via EventBusPort
- Testes unitários + spy event bus

### Ficheiros
- `core/memory-engine/src/domain/MasteryRecord.ts`
- `core/memory-engine/src/application/RecordAttempt.ts`
- `core/memory-engine/tests/unit/record-attempt.test.ts`
- Tag: @acceptance AC-RF007-02

### Verificação
pnpm --filter @cognilearn/memory-engine test -- --grep "RecordAttempt|AC-RF007"
```

---

## F5 — Engines Pedagógicos

**Marco:** M5 — Sessão End-to-End  
**Duração:** ~4 semanas · **Depende de:** F3 + F4  
**ADRs:** ADR-005, ADR-008  
**Módulos Fase 2:** M05, M08

### Pré-condições F5

```bash
pnpm test:integration -- --grep "M3|RAG"      # F3
pnpm test:integration -- --grep "M4|mastery"  # F4
```

---

### F5 — PROMPT COMPLETO

```markdown
## Tarefa: Implementar Fase 5 — Engines Pedagógicos (Marco M5)

Referências:
- @docs/CogniLearnOS_Part2_Architecture/10_Implementation_Order.md (Fase 5)
- @docs/phase2/M05_Learning_Engine/00_README.md
- @docs/phase2/M08_Multi_Agent/00_README.md
- @docs/CogniLearnOS_Part5_Learning_Engine/

### Scope
1. **F5.1** — StudyPlan + scheduler (mastery input)
2. **F5.2** — teacher-engine: Explain + hints (RAG + LLM + citações)
3. **F5.3** — examiner-engine: Evaluate + rubrics
4. **F5.4** — reflection-engine: journal prompts
5. **F5.5** — learning-engine: session state machine
6. **F5.6** — SubmitAnswer flow — pipeline integrado
7. **F5.7** — ACLs cross-engine via ports
8. **F5.8** — Integration test: sessão simulada 10 activities

### Ficheiros permitidos
- `core/planner-engine/**`
- `core/teacher-engine/**`
- `core/examiner-engine/**`
- `core/reflection-engine/**`
- `core/learning-engine/**`
- `apps/mobile/src/di/**` (composition root completo)

### Constraints
- learning-engine importa outros engines APENAS via ports (P6 dependency rules)
- Sessão 100% offline — MockLlmPort em CI, real device em manual QA
- Explicação DEVE incluir chunk citation metadata (AC M5)
- Session SM estados: Idle → Active → Paused → Completed | Aborted

### Verificação
pnpm --filter @cognilearn/learning-engine test
pnpm --filter @cognilearn/planner-engine test
pnpm --filter @cognilearn/teacher-engine test
pnpm --filter @cognilearn/examiner-engine test
pnpm test:integration -- --grep "session|M5|AC-RF005|AC-RF006"
pnpm lint:boundaries
pnpm typecheck
# Script: StartSession → 5 activities → CompleteSession

### ACs alvo
- AC-RF005-*, AC-RF006-*
- AC-M05-00-*, AC-M08-*
- Marco M5
```

---

### F5.5 — Micro: Session State Machine

```markdown
## Tarefa: F5.5 — Learning session state machine

### Scope
- Aggregate `LearningSession` com transições validadas
- Commands: `StartSession`, `PauseSession`, `ResumeSession`, `CompleteSession`, `AbortSession`
- Invariantes INV-LE-01 a INV-LE-08 (ver M05)
- Property tests ou table-driven tests para transições ilegais

### Ficheiros
- `core/learning-engine/src/domain/LearningSession.ts`
- `core/learning-engine/src/domain/session-state-machine.ts`
- `core/learning-engine/tests/unit/session-state-machine.test.ts`

### Verificação
pnpm --filter @cognilearn/learning-engine test -- --grep "session|state"
```

---

### F5.8 — Micro: Integration test suite

```markdown
## Tarefa: F5.8 — Integration test sessão 10 activities

### Scope
- Fixture: learner + English pack importado + MockLlmPort determinístico
- Fluxo: StartSession → 10× SubmitAnswer → CompleteSession
- Assert: mastery updated, analytics events, twin projection, citation in explain step
- Tag tests @acceptance AC-RF005-04, AC-RF006-01

### Ficheiros
- `core/learning-engine/tests/integration/full-session.test.ts`
- `tools/test-fixtures/session-10-activities/**`

### Verificação
pnpm test:integration -- --grep "full-session|10 activities|M5"
```

---

## F6 — Mobile UI e Integração

**Marco:** M6 — App MVP  
**Duração:** ~4 semanas · **Depende de:** F5  
**ADR:** ADR-009  
**Módulos Fase 2:** M09

### Pré-condições F6

```bash
pnpm test:integration -- --grep "M5|full-session"
```

---

### F6 — PROMPT COMPLETO

```markdown
## Tarefa: Implementar Fase 6 — Mobile UI e Integração (Marco M6)

Referências:
- @docs/CogniLearnOS_Part2_Architecture/10_Implementation_Order.md (Fase 6)
- @docs/phase2/M09_UI_Specification/00_README.md
- @docs/CogniLearnOS_Part7_Mobile_UI/
- @docs/CogniLearnOS_Part2_Architecture/09_Offline_First.md

### Scope
1. **F6.1** — Onboarding + model setup (download/import GGUF)
2. **F6.2** — Home dashboard: mastery, streak, próxima sessão
3. **F6.3** — Active session screen: actividades, tutor, input
4. **F6.4** — Pack library: import, list, delete
5. **F6.5** — Progress/reports: analytics local
6. **F6.6** — Settings: storage, backup, about
7. **F6.7** — Design system base (tokens, componentes)
8. **F6.8** — Offline UX polish — sem blockers rede
9. **F6.9** — Navigation Expo Router + deep links básicos

### Ficheiros permitidos
- `apps/mobile/app/**` (Expo Router)
- `apps/mobile/src/ui/**`
- `apps/mobile/src/features/**`
- `apps/mobile/src/di/**`
- `apps/mobile/e2e/maestro/**`
- `packages/ui-tokens/**` se existir

### Constraints
- UI chama APENAS application services / hooks — zero Drizzle na UI
- TanStack Query ou equivalente para cache local
- Acessibilidade: labels em inputs, contrast mínimo (M09)
- Sem fetch excepto download modelo/pack explícito user-initiated

### Verificação
cd apps/mobile && pnpm typecheck
pnpm lint
maestro test apps/mobile/e2e/maestro/flows/onboarding.yaml
maestro test apps/mobile/e2e/maestro/flows/session-offline.yaml
maestro test apps/mobile/e2e/maestro/flows/dashboard.yaml
# Manual: 30 min uso contínuo sem crash

### ACs alvo
- AC-RF001-01, AC-RF002-*, AC-RF009-01
- AC-M09-00-*
- Marco M6
```

---

### F6.3 — Micro: Active session screen

```markdown
## Tarefa: F6.3 — Active session screen

### Scope
- Screen `/session/[id]` com estados loading, active, paused, completed
- Componentes: `ActivityPrompt`, `AnswerInput`, `TutorMessage`, `ProgressBar`
- Wire to `learning-engine` via hook `useLearningSession`
- Suporta MC, fill-blank, free-text (AC-RF006-01)

### Ficheiros
- `apps/mobile/app/session/[id].tsx`
- `apps/mobile/src/features/session/**`
- `apps/mobile/src/ui/components/session/**`

### Verificação
cd apps/mobile && pnpm typecheck
maestro test e2e/maestro/flows/session-offline.yaml
```

---

## F7 — MVP Hardening

**Marco:** M7 — MVP Release  
**Duração:** ~2 semanas · **Depende de:** F6  
**Módulos Fase 2:** M11, M12, M13

### Pré-condições F7

```bash
maestro test apps/mobile/e2e/maestro/flows/onboarding.yaml
maestro test apps/mobile/e2e/maestro/flows/session-offline.yaml
# M6 critérios verdes
```

---

### F7 — PROMPT COMPLETO

```markdown
## Tarefa: Implementar Fase 7 — MVP Hardening (Marco M7)

Referências:
- @docs/CogniLearnOS_Part2_Architecture/10_Implementation_Order.md (Fase 7)
- @docs/CogniLearnOS_Part10_Quality_Testing/
- @docs/phase2/M11_Testing/00_README.md
- @docs/phase2/M12_DevOps/00_README.md
- @docs/phase2/M13_Seguranca/00_README.md
- @docs/phase2/M15_Cursor_Development_Guide/02_Acceptance_Criteria.md

### Scope
1. **F7.1** — Performance profiling: inferência p95 < 3s (release targets)
2. **F7.2** — Memory leak audit — 1h sessão sem crescimento anómalo
3. **F7.3** — Backup/restore testado end-to-end
4. **F7.4** — Security pass: SEC-001 a SEC-003, input sanitization
5. **F7.5** — E2E Maestro: todos fluxos críticos
6. **F7.6** — App Store / Play assets (screenshots, descrições)
7. **F7.7** — EAS production build .ipa + .aab assinados
8. **F7.8** — Docs Partes 1–10 actualizadas vs realidade código

### Ficheiros permitidos
- `tools/quality/**`
- `tools/benchmark/**`
- `apps/mobile/e2e/**`
- `.gitlab-ci.yml`
- `docs/**` (actualização)
- `apps/mobile/eas.json`

### Constraints
- Nenhum AC-RF001–010 em estado fail na branch release
- Benchmark regressions bloqueiam merge
- Secrets nunca commitados — `.env` gitignored

### Verificação
./tools/quality/run-acceptance-suite.sh
pnpm benchmark -- --grep "BENCH-" --fail-on-regression
pnpm test:security
maestro test apps/mobile/e2e/maestro/flows/
pnpm acceptance:report
eas build --profile production --platform all

### ACs alvo
- TODOS AC-RF001–010 (49 critérios)
- Marco M7
- Quality gates Part 10
```

---

### F7.4 — Micro: Security pass

```markdown
## Tarefa: F7.4 — Security pass

### Scope
- Executar e corrigir falhas SEC-001 (zero network offline flows)
- SEC-002 (PIN hashed, never plaintext)
- SEC-003 (wipe on delete removes twin + memories)
- Input sanitization em free-text answers antes de prompt LLM
- Documentar resultados em `docs/security/audit-f7.md` se pedido

### Ficheiros
- `tools/quality/security/**`
- Código identificado pelos testes falhados

### Verificação
pnpm test:security
pnpm test -- --grep "SEC-"
```

---

## Apêndice A — Prompt de Correção Genérico

Usar quando verificação falha:

```markdown
## Fix: Falha verificação F{N} — {comando}

Erro observado:
```
{colar output}
```

Scope: corrigir APENAS a causa raiz. Ficheiros afectados: {lista}.
Não refactorar unrelated.
Re-executar: {comando}
Referência: @docs/phase2/M15_Cursor_Development_Guide/04_Review_Checklist.md
```

---

## Apêndice B — Prompt de Continuação

```markdown
## Continuação F{N} entregável {X.Y}

Estado actual:
- [x] F{N}.1 … F{N}.{Y-1} completos
- [ ] F{N}.{Y} pendente

Implementa APENAS F{N}.{Y}. Não repetir trabalho anterior.
Verificar pré-condições em 01_Sprint_Prompts secção F{N}.
```

---

## Apêndice C — Mapa Entregável → Prompt Micro

| Entregável | Secção micro |
|------------|--------------|
| F1.1 | F1.1 — Shared kernel |
| F1.3 | F1.3 — Drizzle schema |
| F1.6 | F1.6 — Event Bus |
| F2.2 | F2.2 — LlmPort |
| F2.6 | F2.6 — MockLlmPort |
| F3.5 | F3.5 — Vector search |
| F4.2 | F4.2 — RecordAttempt |
| F5.5 | F5.5 — Session SM |
| F5.8 | F5.8 — Integration test |
| F6.3 | F6.3 — Session screen |
| F7.4 | F7.4 — Security pass |

---

## Critérios de Aceite deste Documento

| ID | Critério |
|----|----------|
| AC-M15-01-01 | Prompts F1–F7 completos copy-paste |
| AC-M15-01-02 | Cada fase tem comandos verificação |
| AC-M15-01-03 | Micro-prompts para entregáveis críticos |
| AC-M15-01-04 | Constraints dependency rules em cada prompt |
| AC-M15-01-05 | ACs RF referenciados por fase |
| AC-M15-01-06 | Apêndices fix/continuação incluídos |

---

*Continuar em [02_Acceptance_Criteria.md](./02_Acceptance_Criteria.md)*
