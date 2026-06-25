# Ordem de Implementação

## Introdução

Este documento define a **ordem de implementação** do CogniLearn OS — do fundamento técnico ao MVP funcional — organizada em **fases**, **marcos (milestones)** e **dependências**. A sequência minimiza risco, permite validação incremental e garante que cada fase entrega valor testável antes de avançar.

A ordem reflecte: regras de dependência (`07`), ADRs (`08`), offline-first (`09`) e a necessidade de ter infraestrutura estável antes de features pedagógicas.

---

## Visão Geral das Fases

```mermaid
gantt
    title Roadmap de Implementação CogniLearn OS
    dateFormat YYYY-MM-DD
    section Fase 0
    Fundação monorepo           :f0, 2025-01-01, 14d
    section Fase 1
    Data layer + shared         :f1, after f0, 14d
    section Fase 2
    LLM runtime                 :f2, after f1, 21d
    section Fase 3
    Content + RAG               :f3, after f2, 21d
    section Fase 4
    Memory + Analytics          :f4, after f1, 21d
    section Fase 5
    Engines pedagógicos         :f5, after f3 f4, 28d
    section Fase 6
    Mobile UI + integração      :f6, after f5, 28d
    section Fase 7
    MVP hardening               :f7, after f6, 14d
```

---

## Mapa de Dependências de Implementação

```mermaid
flowchart BT
    F0[Fase 0<br/>Monorepo] --> F1[Fase 1<br/>Data + Shared]
    F1 --> F2[Fase 2<br/>LLM Runtime]
    F1 --> F4[Fase 4<br/>Memory + Analytics]
    F2 --> F3[Fase 3<br/>Content + RAG]
    F3 --> F5[Fase 5<br/>Pedagogia]
    F4 --> F5
    F5 --> F6[Fase 6<br/>Mobile UI]
    F6 --> F7[Fase 7<br/>Hardening]
```

**Caminho crítico**: F0 → F1 → F2 → F3 → F5 → F6 → F7

**Paralelizável**: F4 (Memory + Analytics) em paralelo com F2/F3 após F1.

---

## Fase 0 — Fundação do Monorepo

**Duração estimada**: 2 semanas  
**Marco**: `M0 — Monorepo Builds`

### Objectivos

- Repositório funcional com Turborepo + pnpm
- Tooling de qualidade configurado
- Estrutura de camadas em todos os pacotes (scaffolding)

### Entregáveis

| # | Entregável | Pacote | Critério de aceite |
|---|-----------|--------|-------------------|
| 0.1 | Workspace pnpm + turbo.json | raiz | `pnpm turbo build` passa |
| 0.2 | tsconfig.base.json + paths | raiz | Project references funcionam |
| 0.3 | ESLint + Prettier shared | tooling | `pnpm lint` passa |
| 0.4 | dependency-cruiser rules | tooling | Violações bloqueiam CI |
| 0.5 | Scaffolding 12 packages | packages/* | Estrutura domain/app/infra |
| 0.6 | Expo app skeleton | apps/mobile | App arranca em simulador |
| 0.7 | CI pipeline (GitLab) | .gitlab-ci.yml | lint + typecheck + test |
| 0.8 | Vitest configurado | todos | `pnpm test` passa (smoke) |

### Ordem interna

```
1. raiz (pnpm, turbo, tsconfig)
2. tooling (eslint, depcruise)
3. packages/shared
4. scaffolding packages/* (vazios com index.ts)
5. apps/mobile (Expo init)
6. CI
```

### Riscos

| Risco | Mitigação |
|-------|-----------|
| Config Expo + monorepo | Seguir expo-monorepo guide; symlinks pnpm |
| CI lento | Turbo cache remoto |

---

## Fase 1 — Data Layer e Shared

**Duração estimada**: 2 semanas  
**Marco**: `M1 — SQLite Migrado`  
**Depende de**: Fase 0  
**ADR**: ADR-004, ADR-006

### Objectivos

- SQLite funcional com Drizzle
- Schemas base e migrações
- Kernel `shared` com tipos transversais

### Entregáveis

| # | Entregável | Critério de aceite |
|---|-----------|-------------------|
| 1.1 | `shared`: IDs branded, Result, errors | Testes unitários |
| 1.2 | `shared`: DomainEventEnvelope | Schema versionado |
| 1.3 | Drizzle schema base (learners, packs) | Migração v001 |
| 1.4 | expo-sqlite driver + connection pool | CRUD smoke test |
| 1.5 | Repository pattern exemplo | MasteryRecord round-trip |
| 1.6 | InProcessEventBus | Pub/sub síncrono testado |
| 1.7 | MMKV wrapper (prefs) | Leitura/escrita em mobile |
| 1.8 | Migração automática no arranque | Idempotente |

### Ordem interna

```
1. shared (tipos, erros, eventos)
2. drizzle schema + migrations
3. database connection (expo-sqlite)
4. repository exemplo (memory-engine infra)
5. event bus
6. integração em apps/mobile (composition root v0)
```

### Milestone M1 — Critérios

- [ ] App arranca e executa migração SQLite
- [ ] Inserir e ler learner funciona
- [ ] Event bus entrega eventos a handlers
- [ ] Zero imports proibidos (depcruise)

---

## Fase 2 — LLM Runtime

**Duração estimada**: 3 semanas  
**Marco**: `M2 — Inferência Local`  
**Depende de**: Fase 1  
**ADR**: ADR-002, ADR-003, ADR-005

### Objectivos

- llama.cpp funcional em iOS e Android
- Qwen3 4B carrega e gera texto
- Ports `LlmPort` e `EmbeddingPort`

### Entregáveis

| # | Entregável | Critério de aceite |
|---|-----------|-------------------|
| 2.1 | Native module llama.cpp (JSI) | Build EAS dev client |
| 2.2 | `LlmPort` + `LlamaCppAdapter` | Complete prompt < 10s (dev) |
| 2.3 | ModelManager (load/unload) | Memory warning handling |
| 2.4 | Qwen3 chat template | Formato instruct correcto |
| 2.5 | `EmbeddingPort` + bge-small | Vector 384-dim |
| 2.6 | `MockLlmPort` para testes | Usado em CI |
| 2.7 | Download/import GGUF UI | Ficheiro local funciona |
| 2.8 | model.config.json | Path e params configuráveis |

### Ordem interna

```
1. llm-runtime: ports (TypeScript)
2. native bindings (iOS primeiro, depois Android)
3. LlamaCppAdapter
4. ModelManager + lifecycle
5. EmbeddingPort
6. MockLlmPort + testes
7. UI download modelo (mobile)
```

### Milestone M2 — Critérios

- [ ] Prompt "Hello" → resposta coerente offline
- [ ] Modelo descarrega para filesystem e recarrega
- [ ] Testes CI usam MockLlmPort (sem GPU)
- [ ] Dev client builda em iOS e Android

### Riscos

| Risco | Mitigação |
|-------|-----------|
| Build nativo falha | Pin llama.cpp version; CI macOS |
| RAM insuficiente | Q4_K_M; unload agressivo |
| Android performance | CPU threads tuning; Vulkan se disponível |

---

## Fase 3 — Content Engine e RAG

**Duração estimada**: 3 semanas  
**Marco**: `M3 — RAG Offline`  
**Depende de**: Fase 2  
**ADR**: ADR-010, ADR-012

### Objectivos

- Formato Knowledge Pack implementado
- Import e indexação offline
- Retrieval funcional com embeddings locais

### Entregáveis

| # | Entregável | Critério de aceite |
|---|-----------|-------------------|
| 3.1 | manifest.json schema v1 + validação | Zod/class-validator |
| 3.2 | Import pack (sideload) | English pack importa |
| 3.3 | Chunking pipeline | Chunks no SQLite |
| 3.4 | Embedding index | bge-small embeddings persistidos |
| 3.5 | Vector search (top-k) | Query → 5 chunks relevantes |
| 3.6 | Context builder | Monta prompt context < 4K tokens |
| 3.7 | English Knowledge Pack v1.0.0 | Pack de referência no repo |
| 3.8 | Pack management API | list, import, delete |

### Ordem interna

```
1. content-engine: manifest + validation
2. content-engine: import pipeline
3. rag-engine: chunking
4. rag-engine: embedding + index
5. rag-engine: retrieval + ranking
6. rag-engine: context builder
7. English pack authoring + fixtures
8. testes integração end-to-end RAG
```

### Milestone M3 — Critérios

- [ ] Import English pack offline
- [ ] Query "present perfect" retorna chunks relevantes
- [ ] Checksum validation rejeita pack corrompido
- [ ] Rollback em import falhado

---

## Fase 4 — Memory e Analytics

**Duração estimada**: 3 semanas (paralelo com F2/F3)  
**Marco**: `M4 — Memória Persistente`  
**Depende de**: Fase 1  
**ADR**: ADR-008, ADR-011

### Objectivos

- Memory engine com mastery e episódios
- Event-driven updates
- Analytics local e digital twin

### Entregáveis

| # | Entregável | Critério de aceite |
|---|-----------|-------------------|
| 4.1 | MasteryRecord aggregate | Invariantes [0,1] |
| 4.2 | RecordAttempt use case | Emite MasteryUpdated |
| 4.3 | EpisodicMemory storage | Append + query recente |
| 4.4 | ConsolidationService | Merge episódios |
| 4.5 | Analytics event ingestion | Append-only events |
| 4.6 | Daily aggregates | Streak, time studied |
| 4.7 | DigitalTwin projections | LearnerProfile atualiza |
| 4.8 | Event handlers wired | learning → memory → twin → analytics |

### Ordem interna

```
1. memory-engine domain (MasteryRecord, events)
2. memory-engine application (RecordAttempt, Consolidate)
3. memory-engine infrastructure (Drizzle repos)
4. analytics-engine (ingest + aggregates)
5. digital-twin (projections + handlers)
6. event bus wiring no composition root
7. testes integração event flow
```

### Milestone M4 — Critérios

- [ ] Attempt actualiza mastery e emite eventos
- [ ] Digital twin reflecte mastery em < 100ms
- [ ] Analytics regista SessionStarted/Completed
- [ ] Handlers idempotentes (replay eventId)

---

## Fase 5 — Engines Pedagógicos

**Duração estimada**: 4 semanas  
**Marco**: `M5 — Sessão End-to-End`  
**Depende de**: Fase 3 + Fase 4  
**ADR**: ADR-005, ADR-008

### Objectivos

- Todos os engines pedagógicos funcionais
- Sessão completa via API (sem UI final)
- Integração LLM + RAG + Memory

### Entregáveis

| # | Entregável | Engine | Critério |
|---|-----------|--------|----------|
| 5.1 | StudyPlan + scheduler | planner | Próxima actividade baseada em mastery |
| 5.2 | Explain + hints | teacher | RAG + LLM com citações |
| 5.3 | Evaluate + rubrics | examiner | Correct/incorrect + feedback |
| 5.4 | Reflection prompts | reflection | Journal entry |
| 5.5 | Session state machine | learning | Start → activities → complete |
| 5.6 | SubmitAnswer flow | learning | Full pipeline integrado |
| 5.7 | ACLs cross-engine | learning | Ports implementadas |
| 5.8 | Integration test suite | todos | Sessão simulada 10 activities |

### Ordem interna

```
1. planner-engine (scheduling, mastery input)
2. examiner-engine (rule-based primeiro, LLM depois)
3. teacher-engine (templates + RAG + LLM)
4. reflection-engine
5. learning-engine (session SM + orchestration)
6. ACLs e composition root completo
7. integration tests end-to-end
```

### Milestone M5 — Critérios

- [ ] `StartSession` → 5 actividades → `CompleteSession` via API
- [ ] Mastery actualizado após sessão
- [ ] Explicação inclui citação de chunk
- [ ] Analytics tem eventos da sessão
- [ ] Funciona 100% offline (teste automatizado)

---

## Fase 6 — Mobile UI e Integração

**Duração estimada**: 4 semanas  
**Marco**: `M6 — App MVP`  
**Depende de**: Fase 5  
**ADR**: ADR-009

### Objectivos

- UI completa do MVP
- Fluxos de utilizador polidos
- Composition root final

### Entregáveis

| # | Entregável | Critério |
|---|-----------|----------|
| 6.1 | Onboarding + model setup | Download/import GGUF |
| 6.2 | Home dashboard | Mastery, streak, próxima sessão |
| 6.3 | Active session screen | Actividades, tutor, input |
| 6.4 | Pack library screen | Import, list, delete |
| 6.5 | Progress/reports screen | Analytics local |
| 6.6 | Settings screen | Storage, backup, about |
| 6.7 | Design system base | Componentes reutilizáveis |
| 6.8 | Offline UX polish | Sem blockers de rede |
| 6.9 | Navigation (Expo Router) | Deep links básicos |

### Ordem interna

```
1. design system + layout base
2. composition root final (DI)
3. onboarding flow
4. home dashboard
5. session flow (core)
6. pack management
7. reports + settings
8. polish + animations
```

### Milestone M6 — Critérios

- [ ] Utilizador completa onboarding → sessão → dashboard
- [ ] Tudo offline após setup
- [ ] UI responsiva iOS + Android
- [ ] Sem crashes em 30 min de uso contínuo

---

## Fase 7 — MVP Hardening

**Duração estimada**: 2 semanas  
**Marco**: `M7 — MVP Release`  
**Depende de**: Fase 6

### Objectivos

- Qualidade, performance, segurança
- Builds de produção
- Documentação actualizada

### Entregáveis

| # | Entregável | Critério |
|---|-----------|----------|
| 7.1 | Performance profiling | Inferência < 3s p95 |
| 7.2 | Memory leak audit | Sem leaks em 1h sessão |
| 7.3 | Backup/restore testado | Recovery funciona |
| 7.4 | Security pass | Sem secrets; input sanitizado |
| 7.5 | E2E tests (Detox/Maestro) | Fluxo crítico coberto |
| 7.6 | App Store / Play assets | Screenshots, descrições |
| 7.7 | EAS production build | .ipa + .aab assinados |
| 7.8 | Docs actualizadas | Partes 1–10 reflectem realidade |

### Milestone M7 — MVP Release

- [ ] Todos os critérios M0–M6 verificados
- [ ] Quality gates Parte 10 passam
- [ ] Beta interno com 5+ utilizadores
- [ ] Submissão às stores (ou TestFlight/Internal testing)

---

## Resumo de Marcos

| Marco | Nome | Fase | Entrega chave |
|-------|------|------|--------------|
| M0 | Monorepo Builds | 0 | CI verde |
| M1 | SQLite Migrado | 1 | DB + event bus |
| M2 | Inferência Local | 2 | Qwen3 responde |
| M3 | RAG Offline | 3 | Pack import + retrieval |
| M4 | Memória Persistente | 4 | Mastery + analytics |
| M5 | Sessão End-to-End | 5 | API pedagógica completa |
| M6 | App MVP | 6 | UI funcional |
| M7 | MVP Release | 7 | Stores / beta |

```mermaid
flowchart LR
    M0 --> M1
    M1 --> M2
    M1 --> M4
    M2 --> M3
    M3 --> M5
    M4 --> M5
    M5 --> M6
    M6 --> M7
```

---

## Priorização MoSCoW (MVP)

| Prioridade | Feature |
|-----------|---------|
| **Must** | Sessão adaptativa offline |
| **Must** | Tutor IA local (Qwen3) |
| **Must** | English Knowledge Pack |
| **Must** | Mastery tracking + dashboard |
| **Must** | Import pack sideload |
| **Should** | Spaced repetition scheduling |
| **Should** | Reflection pós-sessão |
| **Should** | Backup local automático |
| **Could** | CDN pack download |
| **Could** | Gamification badges |
| **Won't (MVP)** | Sync cloud |
| **Won't (MVP)** | Multi-perfil |
| **Won't (MVP)** | Marketplace packs |

---

## Equipa e Paralelização

| Stream | Fases | Perfil |
|--------|-------|--------|
| **Platform** | F0, F1, F2 | Infra, nativo, CI |
| **AI/RAG** | F2, F3 | ML, embeddings, packs |
| **Domain** | F4, F5 | DDD, engines, testes |
| **Mobile** | F6, F7 | UI/UX, Expo, polish |

```mermaid
flowchart TB
    subgraph week1_4 [Semanas 1-4]
        P1[Platform: F0+F1]
    end
    subgraph week5_10 [Semanas 5-10]
        P2[Platform: F2]
        AI[AI/RAG: F3]
        D1[Domain: F4]
    end
    subgraph week11_14 [Semanas 11-14]
        D2[Domain: F5]
    end
    subgraph week15_18 [Semanas 15-18]
        M[Mobile: F6+F7]
    end
    P1 --> P2
    P1 --> D1
    P2 --> AI
    AI --> D2
    D1 --> D2
    D2 --> M
```

---

## Definition of Done (Global)

Cada entregável só está "done" quando:

1. Código mergeado na branch principal
2. Testes unitários (domínio/app) passam
3. dependency-cruiser sem violações
4. Typecheck strict sem erros
5. Documentação da parte afectada actualizada
6. Sem `TODO` críticos no caminho de produção
7. Review aprovado por ≥ 1 engenheiro

---

## Riscos de Cronograma

| Risco | Impacto | Contingência |
|-------|---------|-------------|
| llama.cpp atrasa F2 | +2 semanas | MockLlmPort avança F4/F5 |
| Pack authoring lento | Bloqueia F3 | Pack mínimo (10 docs) |
| Expo + native instável | +1 semana | Pin SDK; dev client fixo |
| Scope creep em F6 | +2 semanas | MoSCoW rigoroso |

---

## Pós-MVP (Fase 8+)

| Fase | Conteúdo | Pré-requisito |
|------|----------|--------------|
| F8 | Segundo Knowledge Pack (AWS) | M7 |
| F9 | Sync cloud opt-in | ADR sync |
| F10 | Modelo 8B + GPU offload | M7 + hardware matrix |
| F11 | Marketplace packs | CDN + authoring tool |
| F12 | Perfil supervisor | Multi-user ADR |

---

## Resumo

A implementação do CogniLearn OS segue **7 fases** com **8 marcos** verificáveis: fundação → dados → IA → RAG → memória → pedagogia → UI → hardening. O caminho crítico passa pelo LLM runtime e RAG antes dos engines pedagógicos. Memory e analytics paralelizam após a data layer. O MVP fecha em **M7** com app offline completa, English pack e sessões adaptativas com tutor local.
