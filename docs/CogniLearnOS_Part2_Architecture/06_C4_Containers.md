# C4 Model — Nível 2: Diagrama de Contentores

## Introdução

Este documento apresenta o **Nível 2 do modelo C4 — Containers** para o CogniLearn OS. Um *container* é uma unidade deployável ou processável separadamente: aplicação mobile, pacote de domínio, base de dados, runtime nativo.

O diagrama de contentores responde: *"De que grandes peças o sistema é feito e como comunicam?"*

---

## Diagrama de Contentores

```mermaid
C4Container
    title Diagrama de Contentores — CogniLearn OS

    Person(learner, "Aprendiz", "Utilizador do sistema")

    System_Boundary(cl, "CogniLearn OS") {
        Container(mobile, "Mobile App", "React Native / Expo", "UI, navegação, composition root, gestão de ciclo de vida")
        Container(learning, "Learning Engine", "TypeScript", "Orquestração de sessões pedagógicas")
        Container(planner, "Planner Engine", "TypeScript", "Planeamento adaptativo e scheduling")
        Container(teacher, "Teacher Engine", "TypeScript", "Tutoria, explicações, scaffolding")
        Container(examiner, "Examiner Engine", "TypeScript", "Avaliação e rubricas")
        Container(reflection, "Reflection Engine", "TypeScript", "Metacognição e journaling")
        Container(memory, "Memory Engine", "TypeScript", "Memória episódica/semântica, mastery")
        Container(rag, "RAG Engine", "TypeScript", "Retrieval, embeddings, context builder")
        Container(content, "Content Engine", "TypeScript", "Import e gestão de Knowledge Packs")
        Container(llm, "LLM Runtime", "TypeScript + C++", "Inferência local via llama.cpp bindings")
        Container(analytics, "Analytics Engine", "TypeScript", "Eventos, KPIs, relatórios locais")
        Container(twin, "Digital Twin", "TypeScript", "Projeção do perfil do aprendiz")
        ContainerDb(sqlite, "SQLite Database", "SQLite 3 + Drizzle", "Persistência relacional, vetores, eventos")
        Container(fs, "Local File Store", "SO / Expo FS", "Modelos GGUF, packs, backups")
    }

    Rel(learner, mobile, "Usa", "UI")
    Rel(mobile, learning, "Commands/Queries", "In-process")
    Rel(mobile, analytics, "Dashboard queries", "In-process")
    Rel(learning, planner, "PlanNextActivity", "Port")
    Rel(learning, teacher, "Explain", "Port")
    Rel(learning, examiner, "Evaluate", "Port")
    Rel(learning, reflection, "Reflect", "Port")
    Rel(learning, memory, "RecordAttempt", "Port + Events")
    Rel(teacher, rag, "Retrieve", "Port")
    Rel(teacher, llm, "Complete", "Port")
    Rel(examiner, llm, "Complete", "Port")
    Rel(rag, content, "Pack metadata", "Port")
    Rel(rag, llm, "Embed", "Port")
    Rel(planner, memory, "MasterySnapshot", "Query")
    Rel(planner, twin, "LearnerProfile", "Query")
    Rel(memory, twin, "Events", "Domain Events")
    Rel(memory, analytics, "Events", "Domain Events")
    Rel(learning, analytics, "Events", "Domain Events")
    Rel(memory, sqlite, "Read/Write", "Drizzle ORM")
    Rel(rag, sqlite, "Read/Write", "Drizzle ORM")
    Rel(analytics, sqlite, "Append", "Drizzle ORM")
    Rel(learning, sqlite, "Read/Write", "Drizzle ORM")
    Rel(content, fs, "Import packs", "File I/O")
    Rel(llm, fs, "Load GGUF", "File I/O")
    Rel(rag, fs, "Read chunks", "File I/O")
```

---

## Diagrama Alternativo (flowchart)

```mermaid
flowchart TB
    subgraph mobile_container [Container: Mobile App]
        UI[UI Layer<br/>Expo Router]
        DI[Composition Root]
    end

    subgraph engines [Containers: Engines TypeScript]
        LE[learning-engine]
        PL[planner-engine]
        TE[teacher-engine]
        EX[examiner-engine]
        RF[reflection-engine]
        MEM[memory-engine]
        RAG[rag-engine]
        CE[content-engine]
        AN[analytics-engine]
        DT[digital-twin]
    end

    subgraph native [Container: LLM Runtime]
        LLM[llm-runtime<br/>llama.cpp JNI/JSI]
    end

    subgraph persistence [Containers: Persistência]
        SQL[(SQLite + Drizzle)]
        FILES[Local File Store]
    end

    UI --> DI
    DI --> LE
    DI --> AN
    LE --> PL & TE & EX & RF & MEM
    TE --> RAG & LLM
    EX --> LLM
    RAG --> CE & LLM
    PL --> MEM & DT
    MEM --> DT & AN
    LE --> AN
    MEM & RAG & AN & LE --> SQL
    CE & LLM & RAG --> FILES
```

---

## Catálogo de Contentores

### Mobile App (`apps/mobile`)

| Propriedade | Valor |
|------------|-------|
| **Tecnologia** | React Native 0.76+, Expo SDK 52+ |
| **Responsabilidade** | UI/UX, navegação, ciclo de vida, DI |
| **Protocolo** | In-process calls para engines |
| **Estado** | UI state (Zustand); não é source of truth de domínio |
| **Deploy** | App Store / Google Play via EAS |

**Screens principais (MVP)**:

- Onboarding + download modelo
- Home / dashboard
- Sessão activa
- Biblioteca de packs
- Relatórios de progresso
- Definições

### Learning Engine

| Propriedade | Valor |
|------------|-------|
| **Tipo** | Biblioteca TypeScript (in-process) |
| **Responsabilidade** | Orquestração de sessões |
| **API pública** | `StartSession`, `SubmitAnswer`, `CompleteSession` |
| **Persistência** | Tabelas `sessions`, `activities`, `attempts` |

### Planner Engine

| Propriedade | Valor |
|------------|-------|
| **Responsabilidade** | Curriculum + spaced repetition scheduling |
| **Stateless** | Sim — recebe snapshot, devolve plano |
| **Algoritmos** | SM-2 simplificado, prerequisite graph walk |

### Teacher Engine

| Propriedade | Valor |
|------------|-------|
| **Responsabilidade** | Gerar explicações contextualizadas |
| **Dependências** | RAG Engine, LLM Runtime |
| **Output** | Texto + citações de chunks |

### Examiner Engine

| Propriedade | Valor |
|------------|-------|
| **Responsabilidade** | Avaliar respostas, gerar questões |
| **Modos** | Exact, normalized, semantic (LLM) |

### Reflection Engine

| Propriedade | Valor |
|------------|-------|
| **Responsabilidade** | Prompts metacognitivos pós-sessão |
| **Persistência** | Delegada ao memory-engine |

### Memory Engine

| Propriedade | Valor |
|------------|-------|
| **Responsabilidade** | Mastery, memória episódica/semântica/procedural |
| **Eventos** | Publisher principal (`MasteryUpdated`, etc.) |
| **Tabelas** | `mastery_records`, `episodic_memories`, `procedural_memories` |

### RAG Engine

| Propriedade | Valor |
|------------|-------|
| **Responsabilidade** | Chunk retrieval, ranking, context assembly |
| **Embedding** | bge-small-en-v1.5 via llm-runtime |
| **Índice** | SQLite + tabela `embeddings` ou extensão sqlite-vec |

### Content Engine

| Propriedade | Valor |
|------------|-------|
| **Responsabilidade** | Validar e importar Knowledge Packs |
| **Formato** | ADR-010 — manifest.json + content/ + embeddings/ |
| **I/O** | File system (não SQL para ficheiros raw) |

### LLM Runtime

| Propriedade | Valor |
|------------|-------|
| **Tecnologia** | TypeScript facade + llama.cpp (C++) via JSI/Nitro |
| **Modelo MVP** | Qwen3 4B Instruct GGUF Q4_K_M |
| **API** | `LlmPort.complete()`, `EmbeddingPort.embed()` |
| **Ciclo de vida** | Lazy load, unload em memory warning |

### Analytics Engine

| Propriedade | Valor |
|------------|-------|
| **Responsabilidade** | Ingestão de eventos, agregações, KPIs |
| **Padrão** | Append-only `analytics_events` |
| **Queries** | Streak, tempo de estudo, mastery delta |

### Digital Twin

| Propriedade | Valor |
|------------|-------|
| **Responsabilidade** | Read model unificado do aprendiz |
| **Atualização** | Event handlers (não polling) |
| **Tabelas** | `learner_profile_projection` (materialized) |

### SQLite Database

| Propriedade | Valor |
|------------|-------|
| **Tecnologia** | SQLite 3 + Drizzle ORM + expo-sqlite |
| **Ficheiro** | `{documentDirectory}/cognilearn.db` |
| **Migrações** | Drizzle Kit, versionadas em repo |
| **Modo** | WAL (Write-Ahead Logging) |

### Local File Store

| Propriedade | Valor |
|------------|-------|
| **Conteúdo** | `models/*.gguf`, `packs/{packId}/`, `backups/` |
| **Quota** | Monitorizada; alerta UI > 80% |
| **Encriptação** | Planeada fase 2 (SQLCipher / keystore) |

---

## Comunicação entre Contentores

### In-Process (MVP)

Todos os engines correm no **mesmo processo** Node/Hermes da app mobile:

```mermaid
flowchart LR
    Mobile[Mobile App Process]
    subgraph process [Hermes JS Runtime]
        E1[engines...]
        E2[llm-runtime TS]
    end
    subgraph native [Native Thread]
        CPP[llama.cpp]
    end
    Mobile --> E1
    E2 <-->|JSI| CPP
```

| Vantagem | Desvantagem |
|----------|-------------|
| Zero latência de rede | Sem isolamento de falhas entre engines |
| Transacções SQLite partilhadas | Bundle size maior |
| Simplicidade de debug | LLM bloqueia thread se mal gerido |

### Mecanismos de Integração

| Mecanismo | Uso | Exemplo |
|-----------|-----|---------|
| **Port/Adapter** | Chamada síncrona request-response | `teacher.explain()` |
| **Domain Events** | Notificação pós-commit | `MasteryUpdated` → twin |
| **Shared DB** | Persistência | Múltiplos repos, um SQLite |
| **File I/O** | Blobs grandes | GGUF, pack assets |

---

## Fluxo de Dados entre Contentores

### Sessão de Estudo (Container View)

```mermaid
sequenceDiagram
    box Mobile App
        participant UI
    end
    box Engines
        participant LE as learning
        participant PL as planner
        participant TE as teacher
        participant RAG as rag
        participant LLM as llm-runtime
        participant MEM as memory
    end
    box Persistence
        participant SQL as SQLite
        participant FS as File Store
    end

    UI->>LE: StartSession
    LE->>PL: getPlan()
    PL->>MEM: getMastery()
    MEM->>SQL: SELECT mastery
    PL-->>LE: ActivityPlan
    LE->>TE: explain()
    TE->>RAG: retrieve()
    RAG->>SQL: vector search
    RAG->>FS: read chunks
    TE->>LLM: complete()
    LLM->>FS: model inference
    LLM-->>TE: response
    TE-->>LE: explanation
    LE->>MEM: recordAttempt()
    MEM->>SQL: INSERT + UPDATE
    LE-->>UI: render
```

---

## Schema de Contentores × Tabelas SQLite

| Container | Tabelas principais |
|-----------|-------------------|
| learning-engine | `sessions`, `activities`, `attempts` |
| memory-engine | `mastery_records`, `episodic_memories`, `procedural_memories` |
| rag-engine | `chunks`, `embeddings`, `corpus_index` |
| content-engine | `knowledge_packs`, `pack_documents` |
| analytics-engine | `analytics_events`, `daily_aggregates` |
| digital-twin | `learner_profile_projection` |
| planner-engine | `study_goals`, `curriculum_progress` |

**Nota**: Um único ficheiro SQLite com schemas por namespace lógico; migrações centralizadas em `packages/shared/infrastructure/migrations/`.

---

## Contentor LLM Runtime (Detalhe)

```mermaid
flowchart TB
    subgraph llm_container [LLM Runtime Container]
        API[LlmPort / EmbeddingPort<br/>TypeScript]
        MGR[ModelManager]
        TOK[Tokenizer]
        subgraph native_bridge [Native Bridge]
            JSI[JSI / Nitro Modules]
            CPP[llama.cpp]
        end
    end

    FS[(GGUF Files)]
    API --> MGR
    MGR --> JSI
    JSI --> CPP
    MGR --> FS
    API --> TOK
```

| Componente | Responsabilidade |
|-----------|-----------------|
| `ModelManager` | Load/unload, memory budget, GPU layers |
| `Tokenizer` | Encode/decode alinhado ao Qwen3 chat template |
| `LlamaCppBridge` | Bindings nativos iOS (Metal) / Android (CPU/GPU) |
| `InferenceQueue` | Serializa pedidos; evita concorrência no modelo |

---

## Escalabilidade e Limites por Contentor

| Container | Limite MVP | Mitigação |
|-----------|-----------|-----------|
| LLM Runtime | ~40 tok/s em mid-range | Quantização Q4, contexto limitado |
| RAG Engine | top-k=5, max 4K tokens contexto | Truncagem inteligente |
| SQLite | ~500MB DB confortável | Vacuum, arquivo de episódios antigos |
| Analytics | ~100K eventos | Agregação diária, purge > 1 ano |
| File Store | ~4GB total | Gestão de packs não usados |

---

## Segurança por Contentor

| Container | Superfície | Controlo |
|-----------|-----------|----------|
| Mobile App | UI input | Sanitização, sem eval |
| LLM Runtime | Prompt injection | Templates fixos, output filtering local |
| Content Engine | Pack import | Schema validation, checksum |
| SQLite | SQL injection | Drizzle parameterized queries |
| File Store | Path traversal | Sandbox Expo, paths normalizados |

---

## Evolução de Contentores (Pós-MVP)

| Mudança | Novo contentor? | Notas |
|---------|----------------|-------|
| Sync cloud | `sync-engine` + API externa | ADR futuro |
| Worker background | Headless JS task | Review scheduling |
| Pack authoring app | `apps/authoring` | Separado do mobile |
| LLM server local | WebSocket container | Desktop companion |

---

## Mapeamento Container → Pacote → Deploy

| Container C4 | Pacote monorepo | Unidade de deploy |
|-------------|----------------|-------------------|
| Mobile App | `apps/mobile` | .ipa / .apk |
| *-engine | `packages/*-engine` | Bundle JS (incorporado) |
| LLM Runtime | `packages/llm-runtime` | Bundle JS + .so / .framework |
| SQLite | infra partilhada | Ficheiro no dispositivo |
| File Store | platform adapters | Directório sandbox |

---

## Resumo

O CogniLearn OS decompõe-se em **uma app mobile** que compõe **dez engines TypeScript**, um **runtime LLM nativo**, **SQLite** e **armazenamento de ficheiros**. Toda a comunicação é in-process no MVP, com ports para chamadas e domain events para notificações. O diagrama de contentores é o mapa para implementação: cada caixa corresponde a um pacote com API pública, schema e responsabilidades claras.
