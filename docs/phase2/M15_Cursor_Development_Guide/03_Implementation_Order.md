# Ordem de Implementação Detalhada — Breakdown por Fase

> **Módulo:** M15 · **Documento:** 03  
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025  
> **Fonte canónica:** [10_Implementation_Order.md](../../CogniLearnOS_Part2_Architecture/10_Implementation_Order.md)

---

## 1. Introdução

Este documento expande a ordem de implementação em **tarefas atómicas** executáveis pelo Cursor Agent — cada tarefa tem:

- ID único (`F{n}.{m}.{k}`)
- Estimativa (horas)
- Dependências
- Ficheiros-alvo
- Definition of Done (DoD)
- Comando de verificação

**Caminho crítico:** F0 → F1 → F2 → F3 → F5 → F6 → F7  
**Paralelo:** F4 após F1 (com F2/F3)

---

## 2. Visão Geral

| Fase | Marco | Duração | Entregáveis | Tarefas totais |
|------|-------|---------|-------------|----------------|
| F0 | M0 | 2 sem | 8 | 24 |
| F1 | M1 | 2 sem | 8 | 28 |
| F2 | M2 | 3 sem | 8 | 32 |
| F3 | M3 | 3 sem | 8 | 30 |
| F4 | M4 | 3 sem | 8 | 28 |
| F5 | M5 | 4 sem | 8 | 36 |
| F6 | M6 | 4 sem | 9 | 40 |
| F7 | M7 | 2 sem | 8 | 24 |
| **Total** | — | ~22 sem | **57** | **242** |

---

## F0 — Fundação do Monorepo (M0)

**Objectivo:** Repositório funcional Turborepo + pnpm, CI verde, scaffolding.

### F0.1 — Workspace raiz

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F0.1.1 | Criar `pnpm-workspace.yaml` | 1 | — | workspaces listados |
| F0.1.2 | Configurar `package.json` raiz scripts | 2 | F0.1.1 | lint, test, build, typecheck |
| F0.1.3 | Adicionar `turbo.json` pipeline | 2 | F0.1.2 | cache hits funcionam |
| F0.1.4 | `tsconfig.base.json` + paths | 3 | F0.1.1 | references resolvem |

**Verificação:** `pnpm turbo build`

**Ficheiros:** `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `package.json`

---

### F0.2 — Tooling qualidade

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F0.2.1 | ESLint shared config | 4 | F0.1 | `pnpm lint` passa |
| F0.2.2 | Prettier shared | 2 | F0.2.1 | `pnpm format:check` |
| F0.2.3 | dependency-cruiser rules | 6 | F0.2.1 | violações = error |
| F0.2.4 | Husky/lint-staged (opcional) | 2 | F0.2.1 | pre-commit lint |

**Verificação:** `pnpm lint && pnpm lint:boundaries`

**Ficheiros:** `tooling/eslint-config/**`, `.dependency-cruiser.js`

---

### F0.3 — Scaffolding packages

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F0.3.1 | Scaffold `core/shared` | 2 | F0.1.4 | build passa |
| F0.3.2 | Scaffold 11 engines vazios | 8 | F0.3.1 | domain/app/infra dirs |
| F0.3.3 | `index.ts` export placeholder | 2 | F0.3.2 | sem circular deps |
| F0.3.4 | Vitest config por pacote | 4 | F0.3.2 | smoke test cada |

**Pacotes:** shared, llm-runtime, content-engine, rag-engine, memory-engine, analytics-engine, digital-twin, planner-engine, teacher-engine, examiner-engine, reflection-engine, learning-engine

**Verificação:** `pnpm test` (smoke)

---

### F0.4 — Expo mobile skeleton

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F0.4.1 | Init Expo app em `apps/mobile` | 4 | F0.1 | expo start funciona |
| F0.4.2 | Monorepo symlinks config | 4 | F0.4.1 | import @cognilearn/shared |
| F0.4.3 | Expo Router placeholder | 2 | F0.4.2 | `/` renderiza |
| F0.4.4 | EAS config dev client | 4 | F0.4.2 | eas.json válido |

**Verificação:** `cd apps/mobile && pnpm expo start`

---

### F0.5 — CI GitLab

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F0.5.1 | Pipeline lint + typecheck | 4 | F0.2 | job verde |
| F0.5.2 | Matrix unit tests | 4 | F0.3.4 | shared passa |
| F0.5.3 | Turbo remote cache (opcional) | 4 | F0.5.1 | cache remoto |

**Verificação:** push branch → pipeline verde

**Ficheiros:** `.gitlab-ci.yml`

---

### Marco M0 — Checklist

- [ ] `pnpm turbo build` passa
- [ ] `pnpm lint` + `lint:boundaries` passa
- [ ] `pnpm test` smoke passa
- [ ] App arranca em simulador
- [ ] CI pipeline verde
- [ ] 12 packages com estrutura domain/app/infra

**Prompt Cursor:** Ver F0 em [01_Sprint_Prompts.md](./01_Sprint_Prompts.md) (criar se necessário)

---

## F1 — Data Layer e Shared (M1)

**ADRs:** ADR-004, ADR-006  
**Docs:** M01, M02, Part 8

### F1.1 — Shared kernel (entregável 1.1)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F1.1.1 | Branded IDs types | 3 | M0 | LearnerId, ConceptId, … |
| F1.1.2 | Result<T,E> + helpers | 3 | F1.1.1 | ok/err typed |
| F1.1.3 | DomainError hierarchy | 3 | F1.1.2 | Validation, NotFound |
| F1.1.4 | Unit tests shared | 4 | F1.1.3 | coverage ≥ 90% |

**Verificação:** `pnpm --filter @cognilearn/shared test`

**AC:** AC-M01-02-*, AC-RF007-01 (parcial)

---

### F1.2 — DomainEventEnvelope (entregável 1.2)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F1.2.1 | Envelope schema v1 | 3 | F1.1 | eventId, type, payload, version |
| F1.2.2 | Event type constants | 2 | F1.2.1 | catalog stub |
| F1.2.3 | Serialization tests | 2 | F1.2.1 | round-trip JSON |

**Verificação:** `pnpm --filter @cognilearn/shared test -- --grep Event`

**AC:** AC-M01-04-01

---

### F1.3 — Drizzle schema (entregável 1.3)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F1.3.1 | Schema learners | 4 | F1.1 | Drizzle table |
| F1.3.2 | Schema knowledge_packs | 3 | F1.3.1 | FK ready |
| F1.3.3 | Migration v001 | 3 | F1.3.2 | SQL idempotente |
| F1.3.4 | schema_migrations table | 2 | F1.3.3 | tracking |

**Verificação:** `pnpm test:integration -- --grep v001`

**AC:** AC-M02-01-*, AC-M02-02-*

---

### F1.4 — expo-sqlite connection (entregável 1.4)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F1.4.1 | SqliteConnection singleton | 4 | F1.3 | open/close |
| F1.4.2 | Connection pool wrapper | 4 | F1.4.1 | serialized writes |
| F1.4.3 | CRUD smoke learner | 3 | F1.4.2 | insert/select |

**Verificação:** integration test CRUD

**AC:** AC-RF001-02

---

### F1.5 — Repository exemplo (entregável 1.5)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F1.5.1 | MasteryRecord domain entity | 4 | F1.1 | invariantes |
| F1.5.2 | MasteryRepositoryPort | 2 | F1.5.1 | interface |
| F1.5.3 | DrizzleMasteryRepository | 6 | F1.4, F1.5.2 | round-trip |
| F1.5.4 | Mapper domain ↔ persistence | 4 | F1.5.3 | no leak |

**Verificação:** `pnpm --filter @cognilearn/memory-engine test`

**AC:** AC-M02-04-*, AC-RF007-01

---

### F1.6 — Event Bus (entregável 1.6)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F1.6.1 | EventBusPort | 2 | F1.2 | publish/subscribe |
| F1.6.2 | InProcessEventBus | 4 | F1.6.1 | sync dispatch |
| F1.6.3 | Handler error isolation | 2 | F1.6.2 | test proof |
| F1.6.4 | Unit tests | 3 | F1.6.3 | multi-handler |

**Verificação:** `pnpm test -- --grep event-bus`

---

### F1.7 — MMKV prefs (entregável 1.7)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F1.7.1 | PreferencesPort | 2 | M0 | interface |
| F1.7.2 | MmkvPreferencesAdapter | 4 | F1.7.1 | read/write |
| F1.7.3 | Mobile integration test | 3 | F1.7.2 | device/sim |

**Verificação:** manual + unit mock

---

### F1.8 — Auto migration (entregável 1.8)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F1.8.1 | MigrationRunner | 4 | F1.3 | ordered apply |
| F1.8.2 | Idempotent guard | 2 | F1.8.1 | re-run safe |
| F1.8.3 | Wire app startup | 3 | F1.8.2, F0.4 | log success |

**Verificação:** restart app 2× — sem duplicate errors

---

### Marco M1 — Checklist

- [ ] App arranca + migração SQLite
- [ ] Insert/read learner funciona
- [ ] Event bus entrega a handlers
- [ ] Zero imports proibidos (depcruise)
- [ ] AC-RF001-02 teste verde
- [ ] AC-RF007-01 bounds test verde

---

## F2 — LLM Runtime (M2)

**ADRs:** ADR-002, ADR-003, ADR-005  
**Docs:** M07, Part 3

### F2.1 — Native llama.cpp (entregável 2.1)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F2.1.1 | Pin llama.cpp version | 2 | M1 | doc ADR |
| F2.1.2 | iOS JSI module | 16 | F2.1.1 | build sim |
| F2.1.3 | Android JNI/JSI | 16 | F2.1.2 | build emu |
| F2.1.4 | Expo module config | 8 | F2.1.3 | autolinking |

**Verificação:** EAS dev client build

**Risco:** +2 sem se native falha — usar stub TS

---

### F2.2 — LlmPort (entregável 2.2)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F2.2.1 | LlmPort interface | 3 | M1 | complete() |
| F2.2.2 | LlamaCppAdapter | 8 | F2.1, F2.2.1 | delegates native |
| F2.2.3 | CompletionRequest validation | 2 | F2.2.1 | Zod optional |
| F2.2.4 | Integration test stub | 4 | F2.2.2 | mock native |

**Verificação:** `pnpm --filter @cognilearn/llm-runtime test`

**AC:** AC-RF003-01

---

### F2.3 — ModelManager (entregável 2.3)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F2.3.1 | load/unload lifecycle | 6 | F2.2 | state machine |
| F2.3.2 | Memory warning handler | 4 | F2.3.1 | unloads model |
| F2.3.3 | Singleton guard | 2 | F2.3.1 | one model |

**Verificação:** simulate memory warning iOS

**AC:** AC-RF003-04

---

### F2.4 — Qwen3 template (entregável 2.4)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F2.4.1 | Chat template strings | 4 | F2.2 | Qwen3 instruct |
| F2.4.2 | Template unit tests | 3 | F2.4.1 | snapshot |
| F2.4.3 | System/user/assistant roles | 3 | F2.4.1 | formatted |

---

### F2.5 — EmbeddingPort (entregável 2.5)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F2.5.1 | EmbeddingPort interface | 2 | M1 | embed(text) |
| F2.5.2 | BgeSmallAdapter | 8 | F2.1 | 384-dim |
| F2.5.3 | Vector normalization | 2 | F2.5.2 | L2 norm |

**Verificação:** assert vector.length === 384

**AC:** AC-RF004-04

---

### F2.6 — MockLlmPort (entregável 2.6)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F2.6.1 | MockLlmPort deterministic | 4 | F2.2 | hash prompt |
| F2.6.2 | MockEmbeddingPort | 3 | F2.5 | fixed vector |
| F2.6.3 | DI registration test/ci | 2 | F2.6.1 | CI uses mock |
| F2.6.4 | Queue serialization test | 4 | F2.6.1 | AC-RF003-05 |

**Verificação:** `pnpm test -- --grep "AC-RF003"`

---

### F2.7 — Download UI (entregável 2.7)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F2.7.1 | File picker / download flow | 6 | F2.3 | GGUF local |
| F2.7.2 | Progress indicator | 4 | F2.7.1 | UX |
| F2.7.3 | Validate GGUF header | 3 | F2.7.1 | reject bad file |

---

### F2.8 — model.config.json (entregável 2.8)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F2.8.1 | Config schema | 2 | F2.3 | paths, params |
| F2.8.2 | Config loader | 3 | F2.8.1 | runtime read |
| F2.8.3 | Defaults documentados | 1 | F2.8.2 | README |

---

### Marco M2 — Checklist

- [ ] Prompt "Hello" → resposta offline
- [ ] Modelo persiste filesystem + reload
- [ ] CI usa MockLlmPort
- [ ] Dev client iOS + Android buildam
- [ ] AC-RF003-01 a 05 verdes

---

## F3 — Content + RAG (M3)

**ADRs:** ADR-010, ADR-012  
**Docs:** M06, M10, Part 6

### F3.1 — Manifest schema (entregável 3.1)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F3.1.1 | manifest.json Zod schema v1 | 4 | M2 | semver, checksum |
| F3.1.2 | Validation service | 3 | F3.1.1 | reject invalid |
| F3.1.3 | Unit tests fixtures | 3 | F3.1.2 | good/bad packs |

**AC:** AC-RF010-03, AC-M10-02-03

---

### F3.2 — Import pipeline (entregável 3.2)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F3.2.1 | ImportPack use case | 6 | F3.1 | transactional |
| F3.2.2 | Sideload file URI | 4 | F3.2.1 | mobile |
| F3.2.3 | Rollback on failure | 4 | F3.2.1 | no partial |
| F3.2.4 | English pack import test | 4 | F3.2.3 | integration |

**AC:** AC-RF010-02, AC-RF010-05

---

### F3.3 — Chunking (entregável 3.3)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F3.3.1 | ChunkingStrategy interface | 2 | F3.2 | pluggable |
| F3.3.2 | Semantic chunker MVP | 8 | F3.3.1 | 512 tokens target |
| F3.3.3 | Persist chunks SQLite | 4 | F3.3.2, F1.3 | schema |
| F3.3.4 | Metadata: docId, position | 2 | F3.3.3 | indexed |

---

### F3.4 — Embedding index (entregável 3.4)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F3.4.1 | Batch embed on import | 6 | F2.5, F3.3 | all chunks |
| F3.4.2 | Store vectors blob | 4 | F3.4.1 | SQLite |
| F3.4.3 | Re-index job | 4 | F3.4.2 | idempotent |

**AC:** AC-RF004-03

---

### F3.5 — Vector search (entregável 3.5)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F3.5.1 | RetrievalPort | 2 | F3.4 | topK |
| F3.5.2 | Cosine search impl | 8 | F3.5.1 | ranked |
| F3.5.3 | Query embedding | 2 | F3.5.2 | embed query |
| F3.5.4 | Test "present perfect" | 4 | F3.5.3 | ≥3 relevant |

**AC:** AC-RF004-02

---

### F3.6 — Context builder (entregável 3.6)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F3.6.1 | Token counter | 4 | F3.5 | approx tiktoken |
| F3.6.2 | ContextBuilder assemble | 6 | F3.6.1 | max 4096 |
| F3.6.3 | Citation metadata | 3 | F3.6.2 | chunk refs |

**AC:** AC-RF004-05

---

### F3.7 — English pack (entregável 3.7)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F3.7.1 | Author 10+ docs MVP | 8 | F3.1 | content |
| F3.7.2 | manifest v1.0.0 | 2 | F3.7.1 | checksum |
| F3.7.3 | Fixture in repo | 2 | F3.7.2 | CI uses |

**AC:** AC-RF010-01

---

### F3.8 — Pack API (entregável 3.8)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F3.8.1 | listPacks | 3 | F3.2 | query |
| F3.8.2 | deletePack | 4 | F3.2 | cascade |
| F3.8.3 | Application service export | 2 | F3.8.1 | index.ts |

**AC:** AC-RF010-04

---

### Marco M3 — Checklist

- [ ] English pack import offline
- [ ] Query "present perfect" → 5 chunks
- [ ] Checksum reject corrupt
- [ ] Rollback import failed
- [ ] AC-RF004-* + AC-RF010-* verdes

---

## F4 — Memory + Analytics (M4)

**Paralelo com F2/F3 após F1**

### F4.1 — MasteryRecord (entregável 4.1)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F4.1.1 | Aggregate completo | 6 | F1.5 | [0,100] |
| F4.1.2 | Invariant tests | 4 | F4.1.1 | property |
| F4.1.3 | Decay algorithm | 4 | F4.1.1 | 7-day |

**AC:** AC-RF007-01, AC-RF007-03

---

### F4.2 — RecordAttempt (entregável 4.2)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F4.2.1 | Use case | 6 | F4.1, F1.6 | emits event |
| F4.2.2 | MasteryUpdated event | 2 | F4.2.1 | payload |
| F4.2.3 | Integration test | 4 | F4.2.2 | DB + event |

**AC:** AC-RF007-02

---

### F4.3 — EpisodicMemory (entregável 4.3)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F4.3.1 | EpisodicEntry entity | 4 | F1.1 | append-only |
| F4.3.2 | Repository | 6 | F4.3.1, F1.4 | query recent |
| F4.3.3 | Query last N days | 3 | F4.3.2 | 30 days |

**AC:** AC-RF007-04

---

### F4.4 — Consolidation (entregável 4.4)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F4.4.1 | ConsolidationService | 8 | F4.3 | merge episodes |
| F4.4.2 | Schedule/trigger | 4 | F4.4.1 | post-session |
| F4.4.3 | Tests | 4 | F4.4.2 | deterministic |

---

### F4.5 — Analytics ingest (entregável 4.5)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F4.5.1 | AnalyticsEvent schema | 3 | F1.2 | append-only |
| F4.5.2 | IngestionPort | 4 | F4.5.1 | write |
| F4.5.3 | Drizzle repo | 4 | F4.5.2 | persist |

---

### F4.6 — Daily aggregates (entregável 4.6)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F4.6.1 | Streak calculator | 4 | F4.5 | consecutive days |
| F4.6.2 | Time studied sum | 3 | F4.5 | minutes |
| F4.6.3 | Query API | 3 | F4.6.1 | dashboard ready |

**AC:** AC-RF009-02

---

### F4.7 — DigitalTwin (entregável 4.7)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F4.7.1 | LearnerProfile projection | 6 | F1.1 | read model |
| F4.7.2 | MasteryUpdated handler | 4 | F4.2, F4.7.1 | <100ms |
| F4.7.3 | Export JSON | 4 | F4.7.1 | all dimensions |

**AC:** AC-RF008-01, AC-RF008-02, AC-RF008-04

---

### F4.8 — Event wiring (entregável 4.8)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F4.8.1 | Register handlers DI | 4 | F4.7 | composition |
| F4.8.2 | Idempotent handler | 4 | F4.8.1 | eventId dedup |
| F4.8.3 | Integration event flow | 6 | F4.8.2 | end-to-end |

---

### Marco M4 — Checklist

- [ ] Attempt → mastery + events
- [ ] Twin update < 100ms
- [ ] Analytics SessionStarted/Completed
- [ ] Handlers idempotent replay
- [ ] AC-RF007-*, AC-RF008-*, AC-RF009-02

---

## F5 — Engines Pedagógicos (M5)

**Depende F3 + F4**

### F5.1 — Planner (entregável 5.1)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F5.1.1 | StudyPlan aggregate | 6 | F4.1 | concepts queue |
| F5.1.2 | Scheduler algorithm | 8 | F5.1.1 | mastery input |
| F5.1.3 | Prerequisite check | 6 | F5.1.2 | graph |
| F5.1.4 | Benchmark < 5s | 2 | F5.1.3 | perf |

**AC:** AC-RF005-01, AC-RF005-02, AC-RF005-03

---

### F5.2 — Teacher (entregável 5.2)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F5.2.1 | ExplainUseCase | 8 | F3.6, F2.2 | RAG+LLM |
| F5.2.2 | Hint ladder | 6 | F5.2.1 | 3 levels |
| F5.2.3 | Citation in response | 4 | F5.2.1 | chunk meta |

---

### F5.3 — Examiner (entregável 5.3)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F5.3.1 | EvaluateUseCase | 8 | F2.2 | rubrics |
| F5.3.2 | MC generator | 6 | F5.3.1 | 1 of N |
| F5.3.3 | Fill blank generator | 6 | F5.3.1 | template |
| F5.3.4 | Free-text evaluate | 8 | F5.3.1 | LLM |

**AC:** AC-RF006-01, AC-RF006-03

---

### F5.4 — Reflection (entregável 5.4)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F5.4.1 | ReflectionPrompt service | 4 | M1 | journal |
| F5.4.2 | Post-session trigger | 3 | F5.4.1 | wired |

---

### F5.5 — Session SM (entregável 5.5)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F5.5.1 | LearningSession aggregate | 8 | F1.1 | states |
| F5.5.2 | Start/Pause/Resume/Complete | 6 | F5.5.1 | commands |
| F5.5.3 | Illegal transition tests | 4 | F5.5.2 | table |

**AC:** AC-RF005-04

---

### F5.6 — SubmitAnswer (entregável 5.6)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F5.6.1 | SubmitAnswer orchestration | 10 | F5.3, F5.2, F4.2 | pipeline |
| F5.6.2 | Next activity selection | 6 | F5.1, F5.5 | planner |
| F5.6.3 | Session complete side effects | 4 | F5.6.1 | events |

---

### F5.7 — ACLs (entregável 5.7)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F5.7.1 | Port interfaces cross-engine | 6 | F5.6 | learning-engine |
| F5.7.2 | Adapters in composition root | 8 | F5.7.1 | mobile DI |
| F5.7.3 | depcruise clean | 2 | F5.7.2 | zero violations |

---

### F5.8 — Integration suite (entregável 5.8)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F5.8.1 | Fixture full stack | 6 | F5.7 | mock LLM |
| F5.8.2 | 10 activity session test | 8 | F5.8.1 | automated |
| F5.8.3 | Offline assertion | 2 | F5.8.2 | no network |

**AC:** AC-RF005-*, AC-RF006-*, M5 all

---

### Marco M5 — Checklist

- [ ] StartSession → 5+ activities → CompleteSession
- [ ] Mastery updated
- [ ] Explanation has citation
- [ ] Analytics events
- [ ] 100% offline test green

---

## F6 — Mobile UI (M6)

### F6.1 — Onboarding (entregável 6.1)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F6.1.1 | 3-step flow UI | 8 | M5 | profile |
| F6.1.2 | Model setup screen | 8 | F2.7 | GGUF |
| F6.1.3 | PIN setup | 6 | — | RF-002 prep |

**AC:** AC-RF001-01, AC-RF002-01

---

### F6.2 — Home dashboard (entregável 6.2)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F6.2.1 | Mastery summary card | 6 | F4 | visual |
| F6.2.2 | Streak display | 4 | F4.6 | analytics |
| F6.2.3 | Next session CTA | 4 | F5.1 | navigates |

---

### F6.3 — Session screen (entregável 6.3)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F6.3.1 | Activity renderer | 10 | F5 | 3 types |
| F6.3.2 | Tutor message panel | 6 | F5.2 | citations |
| F6.3.3 | Answer input components | 8 | F6.3.1 | MC/fill/text |

**AC:** AC-RF006-01

---

### F6.4 — Pack library (entregável 6.4)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F6.4.1 | List packs | 4 | F3.8 | UI |
| F6.4.2 | Import flow | 6 | F3.2 | sideload |
| F6.4.3 | Delete confirm | 4 | F3.8 | cascade |

**AC:** AC-RF010-*

---

### F6.5 — Reports (entregável 6.5)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F6.5.1 | Charts MVP | 8 | F4.6 | local |
| F6.5.2 | Period filter | 4 | F4.6 | week/month |
| F6.5.3 | Render perf | 2 | F6.5.1 | <2s |

**AC:** AC-RF009-01, AC-RF009-04

---

### F6.6 — Settings (entregável 6.6)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F6.6.1 | Storage usage | 4 | F2.3 | model size |
| F6.6.2 | Backup trigger | 6 | F7 prep | export |
| F6.6.3 | About/legal | 2 | — | static |

---

### F6.7 — Design system (entregável 6.7)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F6.7.1 | tokens.json | 4 | M09 | colors/type |
| F6.7.2 | Button, Card, Input | 8 | F6.7.1 | 40+ components path |
| F6.7.3 | Storybook optional | 4 | F6.7.2 | dev only |

**AC:** AC-M09-00-*

---

### F6.8 — Offline UX (entregável 6.8)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F6.8.1 | Remove network blockers | 4 | F6.* | no spinner forever |
| F6.8.2 | Offline banner optional | 2 | F6.8.1 | subtle |
| F6.8.3 | Error states local | 4 | F6.8.1 | retry local |

---

### F6.9 — Navigation (entregável 6.9)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F6.9.1 | Expo Router structure | 6 | F6.* | tabs+stack |
| F6.9.2 | Deep links | 4 | F6.9.1 | cognilearn:// |
| F6.9.3 | Type-safe routes | 4 | F6.9.1 | no any |

---

### Marco M6 — Checklist

- [ ] Onboarding → session → dashboard flow
- [ ] Offline após setup
- [ ] iOS + Android responsive
- [ ] 30 min sem crash
- [ ] Maestro flows verdes

---

## F7 — MVP Hardening (M7)

### F7.1 — Performance (entregável 7.1)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F7.1.1 | Profile LLM inference | 8 | M6 | p95 <3s release |
| F7.1.2 | Profile dashboard | 4 | M6 | p95 <2s |
| F7.1.3 | Fix regressions | 8 | F7.1.1 | benchmark green |

---

### F7.2 — Memory audit (entregável 7.2)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F7.2.1 | Instrument heap | 4 | M6 | metrics |
| F7.2.2 | 1h session test | 4 | F7.2.1 | no leak |
| F7.2.3 | Fix leaks | 8 | F7.2.2 | stable |

---

### F7.3 — Backup/restore (entregável 7.3)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F7.3.1 | Export DB + models path | 6 | M6 | zip |
| F7.3.2 | Import restore | 6 | F7.3.1 | recovery |
| F7.3.3 | Integration test | 4 | F7.3.2 | automated |

---

### F7.4 — Security (entregável 7.4)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F7.4.1 | SEC-001 network monitor | 4 | M6 | pass |
| F7.4.2 | SEC-002 PIN hash | 2 | M6 | pass |
| F7.4.3 | SEC-003 wipe | 4 | M6 | pass |
| F7.4.4 | Input sanitization | 4 | F5 | LLM injection |

---

### F7.5 — E2E (entregável 7.5)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F7.5.1 | Maestro critical flows | 8 | M6 | 5+ flows |
| F7.5.2 | CI E2E job | 4 | F7.5.1 | macOS runner |
| F7.5.3 | Flake fix | 4 | F7.5.2 | stable 3 runs |

---

### F7.6 — Store assets (entregável 7.6)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F7.6.1 | Screenshots iOS/Android | 4 | M6 | 6 each |
| F7.6.2 | Descriptions PT/EN | 4 | — | store listing |
| F7.6.3 | Privacy policy | 4 | M13 | URL |

---

### F7.7 — Production build (entregável 7.7)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F7.7.1 | EAS production profile | 4 | M6 | eas.json |
| F7.7.2 | iOS .ipa signed | 4 | F7.7.1 | TestFlight |
| F7.7.3 | Android .aab signed | 4 | F7.7.1 | internal track |

---

### F7.8 — Docs sync (entregável 7.8)

| ID | Tarefa | h | Dep | DoD |
|----|--------|---|-----|-----|
| F7.8.1 | Audit Part 1-10 vs code | 8 | M7 | gap list |
| F7.8.2 | Update outdated docs | 8 | F7.8.1 | PR docs |
| F7.8.3 | phase2 status 🟢 | 2 | F7.8.2 | README |

---

### Marco M7 — Checklist

- [ ] M0–M6 reverificados
- [ ] 49/49 AC-RF pass
- [ ] Quality gates Part 10
- [ ] Beta 5+ users
- [ ] TestFlight / Internal testing

---

## Apêndice — Estimativas por Stream

| Stream | Fases | Horas estimadas |
|--------|-------|-----------------|
| Platform | F0, F1, F2 | ~320h |
| AI/RAG | F2, F3 | ~280h |
| Domain | F4, F5 | ~360h |
| Mobile | F6, F7 | ~400h |
| **Total** | — | **~1360h** (~8.5 dev-meses) |

---

## Critérios de Aceite deste Documento

| ID | Critério |
|----|----------|
| AC-M15-03-01 | Breakdown F0–F7 com tarefas atómicas |
| AC-M15-03-02 | Cada entregável tem DoD + verificação |
| AC-M15-03-03 | Marcos M0–M7 checklist |
| AC-M15-03-04 | Dependências explícitas |
| AC-M15-03-05 | Estimativas horas |
| AC-M15-03-06 | ≥ 400 linhas |

---

*Continuar em [04_Review_Checklist.md](./04_Review_Checklist.md)*
