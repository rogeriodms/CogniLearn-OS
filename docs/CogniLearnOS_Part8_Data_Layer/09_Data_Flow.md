# Fluxos de Dados

## Objetivo

Documentar os **fluxos de dados end-to-end** no CogniLearn OS: desde acções do utilizador na UI até persistência SQLite, passando por engines, repositórios, cache e eventos.

---

## Visão Geral dos Fluxos

| Fluxo | Trigger | Tabelas afectadas |
|-------|---------|-------------------|
| Onboarding | Primeiro arranque | `learners`, `goals`, `settings` |
| Instalar pack | Utilizador | `knowledge_packs`, `lessons`, `exercises`, `chunks`, `embeddings` |
| Iniciar sessão | Dashboard | `sessions`, `analytics_events` |
| Submeter resposta | Exercise | `exercise_attempts`, `mastery_scores`, `memories?`, `analytics_events` |
| Completar sessão | Lesson end | `sessions`, `reviews`, `memories`, `analytics_events` |
| Revisão SM-2 | Review | `reviews`, `mastery_scores`, `analytics_events` |
| Pergunta tutor | Tutor panel | (sem persist obrigatório) `analytics_events` |
| Actualizar twin | Event handler | `digital_twins` |

---

## Fluxo 1 — Onboarding

```mermaid
sequenceDiagram
    participant UI as OnboardingScreen
    participant F as LearnerFacade
    participant LR as LearnerRepository
    participant GR as GoalRepository
    participant SR as SettingsRepository
    participant DB as SQLite

    UI->>F: createProfile({ name, goal, dailyMinutes })
    F->>DB: transaction
    DB->>LR: INSERT learners
    DB->>GR: INSERT goals
    DB->>SR: INSERT settings (daily_goal, onboarding_complete)
    DB-->>F: commit
    F-->>UI: LearnerViewModel
```

---

## Fluxo 2 — Instalação de Knowledge Pack

```mermaid
sequenceDiagram
    participant UI as PackSelection
    participant CE as ContentEngine
    participant PR as PackRepository
    participant CR as ChunkRepository
    participant ER as EmbeddingRepository
    participant RAG as RagEngine
    participant FS as FileSystem
    participant DB as SQLite

    UI->>CE: installPack(packId)
    CE->>FS: download pack assets
    CE->>DB: transaction
    DB->>PR: UPSERT knowledge_packs (installing)
    CE->>CE: parse manifest + lessons + exercises
    DB->>PR: INSERT lessons, exercises
    CE->>RAG: ingest documents
    RAG->>CR: INSERT BATCH chunks
    RAG->>ER: INSERT BATCH embeddings
    DB->>PR: UPDATE status = installed
    DB-->>CE: commit
    CE-->>UI: PackInstalled event
```

**Cache invalidation**: `packs`, `embeddings:{packId}`, `lessons:*`.

---

## Fluxo 3 — Sessão de Estudo Completa

```mermaid
sequenceDiagram
    participant UI as LessonScreen
    participant LE as LearningEngine
    participant PL as PlannerEngine
    participant TE as TeacherEngine
    participant RAG as RagEngine
    participant LLM as LlmRuntime
    participant SR as SessionRepository
    participant AR as AttemptRepository
    participant MR as MasteryRepository
    participant MEM as MemoryEngine
    participant AN as AnalyticsEngine
    participant DB as SQLite

    UI->>LE: startSession(learnerId, lessonId)
    LE->>SR: findActiveByLearner
    LE->>SR: INSERT sessions
    LE->>AN: append session_started

    loop Cada exercício
        UI->>LE: submitAnswer(...)
        LE->>AR: INSERT exercise_attempts
        LE->>MR: upsert mastery_scores
        alt Resposta errada
            LE->>MEM: INSERT memories (type=error)
        end
        LE->>AN: append answer_submitted
    end

    UI->>LE: completeSession(sessionId)
    LE->>SR: UPDATE sessions (completed)
    LE->>MEM: schedule reviews
    LE->>AN: append session_completed
    LE-->>UI: SessionSummary
```

---

## Fluxo 4 — Tutor IA (RAG + LLM)

```mermaid
sequenceDiagram
    participant UI as TutorPanel
    participant TE as TeacherEngine
    participant RAG as RagEngine
    participant ER as EmbeddingRepository
    participant LLM as LlmRuntime
    participant AN as AnalyticsEngine

    UI->>TE: explain(question, context)
    TE->>RAG: retrieve(query, packId)
    RAG->>LLM: embed(query)
    RAG->>ER: findByPack + similarity
    RAG-->>TE: ranked chunks
    TE->>LLM: complete(prompt + chunks)
    LLM-->>TE: response
    TE->>AN: append tutor_query
    TE-->>UI: TutorMessage
```

**Persistência**: opcional `memories` episódica se conversa relevante (async, pós-resposta).

---

## Fluxo 5 — Revisão Espaçada (SM-2)

```mermaid
sequenceDiagram
    participant UI as ReviewSession
    participant MEM as MemoryEngine
    participant RR as ReviewRepository
    participant MR as MasteryRepository
    participant AN as AnalyticsEngine
    participant DB as SQLite

    UI->>MEM: submitReviewQuality(reviewId, quality)
    MEM->>MEM: calculateSM2(quality, current)
    MEM->>DB: transaction
    DB->>RR: UPDATE reviews (interval, due_at, ease_factor)
    DB->>MR: UPDATE mastery_scores (optional boost)
    DB->>AN: append review_completed
    DB-->>MEM: commit
    MEM-->>UI: nextReviewDate
```

---

## Fluxo 6 — Digital Twin Update

```mermaid
sequenceDiagram
    participant EB as EventBus
    participant DT as DigitalTwinEngine
    participant TR as TwinRepository
    participant MR as MasteryRepository
    participant MEM as MemoryRepository
    participant DB as SQLite

    EB->>DT: MasteryUpdated
    EB->>DT: SessionCompleted
    DT->>MR: findByLearner
    DT->>MEM: findRecent
    DT->>DT: aggregateTwinSnapshot()
    DT->>TR: upsert digital_twins
    DT->>EB: TwinUpdated
```

**Padrão**: event-driven, assíncrono, não bloqueia UI.

---

## Fluxo 7 — Analytics Dashboard

```mermaid
sequenceDiagram
    participant UI as AnalyticsScreen
    participant AN as AnalyticsEngine
    participant AER as AnalyticsEventRepository
    participant MR as MasteryRepository
    participant Cache as LruCache

    UI->>AN: getDashboard(learnerId, period)
    AN->>Cache: get analytics:dashboard
    alt cache miss
        AN->>AER: findByLearner (date range)
        AN->>MR: findByLearner
        AN->>AN: aggregate KPIs
        AN->>Cache: set
    end
    AN-->>UI: AnalyticsDashboardViewModel
```

---

## Diagrama de Camadas (Data Flow)

```mermaid
flowchart TB
    subgraph ui [Mobile UI]
        Screens
        Hooks[TanStack Query]
    end

    subgraph app [Application Facades]
        LF[LearningFacade]
        MF[MemoryFacade]
    end

    subgraph engines [Engines]
        LE[learning-engine]
        ME[memory-engine]
        RE[rag-engine]
        AE[analytics-engine]
        DT[digital-twin]
    end

    subgraph data [Data Layer]
        Repos[Repositories]
        Cache[LRU Cache]
        DB[(SQLite)]
        FS[FileSystem]
    end

    Screens --> Hooks --> LF & MF
    LF --> LE
    MF --> ME
    LE & ME & RE & AE & DT --> Repos
    Repos --> Cache
    Repos --> DB
    RE --> FS
```

---

## Write Path vs Read Path

### Write Path

```
UI mutation → Facade → Use Case → Domain validation
  → Repository (tx) → SQLite COMMIT → Event emit → Cache invalidate → Query invalidate
```

### Read Path

```
UI query → Facade → Use Case → Cache check → Repository → SQLite
  → Mapper → ViewModel → TanStack Query cache → Render
```

---

## Consistência Eventual

| Componente | Consistência |
|------------|--------------|
| SQLite após commit | Imediata |
| LRU cache | Imediata após invalidação |
| TanStack Query | Após invalidate/refetch |
| Digital Twin | Eventual (ms–s após sessão) |
| Analytics agregados | Eventual (query-time) |

---

## Transacções Multi-Engine

Quando um fluxo cruza engines, **um engine orquestra** a transacção:

```typescript
// learning-engine orquestra submit answer
await db.transaction(async (tx) => {
  await attemptRepo.insert(attempt, tx);
  await masteryRepo.upsert(score, tx);
  await memoryRepo.insert(errorMemory, tx); // via porta IMemoryWriter
  await analyticsRepo.append(event, tx);
});
```

Memory engine expõe porta `IMemoryWriter` para writes delegados — não inicia transacção própria.

---

## Volume de Dados por Fluxo

| Fluxo | Writes típicos | Tamanho |
|-------|----------------|---------|
| Submit answer | 2–4 rows | ~2 KB |
| Complete session | 3–10 rows | ~5 KB |
| Install pack (médio) | 500–5000 rows | 20–80 MB |
| Review complete | 2 rows | ~1 KB |
| Analytics event | 1 row | ~500 B |

---

## Observabilidade

Eventos `analytics_events` para tracing de fluxos:

- `flow_session_started`
- `flow_answer_submitted` (payload: duration_ms, correct)
- `flow_pack_install_completed` (payload: chunk_count, duration_ms)
- `flow_db_transaction_failed` (payload: error_code)

---

## Próximo Documento

[10_Data_API.md](./10_Data_API.md) — interfaces TypeScript públicas da camada de dados.
