# Domain-Driven Design (DDD)

## Introdução

O CogniLearn OS aplica **Domain-Driven Design** para modelar a complexidade pedagógica e cognitiva do sistema em **bounded contexts** autónomos — cada um correspondendo a um pacote em `packages/`. DDD garante que equipas (presentes ou futuras) falem a mesma linguagem dentro de cada contexto e que integrações entre contextos sejam explícitas, versionadas e testáveis.

Este documento define os bounded contexts, agregados principais, eventos de domínio, context maps e padrões de integração adoptados.

---

## Linguagem Ubíqua (Glossário Global)

| Termo | Definição acordada | Contexto principal |
|-------|-------------------|-------------------|
| **Aprendiz (Learner)** | Utilizador que estuda via o sistema | Todos |
| **Sessão (Session)** | Unidade de tempo com actividades contíguas | learning-engine |
| **Actividade (Activity)** | Exercício, leitura ou reflexão única | learning-engine |
| **Tentativa (Attempt)** | Resposta do aprendiz a uma actividade | learning-engine, memory-engine |
| **Conceito (Concept)** | Nó no grafo de conhecimento de um pack | content-engine, learning-engine |
| **Mastery** | Grau de domínio [0,1] de um conceito | memory-engine |
| **Knowledge Pack** | Bundle versionado de conteúdo + embeddings | content-engine |
| **Chunk** | Fragmento indexável de um documento | rag-engine |
| **Episódio** | Memória de um evento de aprendizagem | memory-engine |
| **Digital Twin** | Projeção agregada do perfil cognitivo | digital-twin |
| **Plano de estudo** | Sequência recomendada de actividades | planner-engine |
| **Evento analítico** | Facto imutável para métricas | analytics-engine |

---

## Bounded Contexts

```mermaid
flowchart TB
    subgraph cognition [Cognição]
        MEM[memory-engine<br/>Memória & Mastery]
        DT[digital-twin<br/>Perfil Agregado]
    end

    subgraph pedagogy [Pedagogia]
        LE[learning-engine<br/>Sessões]
        PL[planner-engine<br/>Planeamento]
        TE[teacher-engine<br/>Tutoria]
        EX[examiner-engine<br/>Avaliação]
        RF[reflection-engine<br/>Metacognição]
    end

    subgraph knowledge [Conhecimento]
        CE[content-engine<br/>Packs]
        RAG[rag-engine<br/>Retrieval]
    end

    subgraph platform [Plataforma IA]
        LLM[llm-runtime<br/>Inferência]
    end

    subgraph insights [Insights]
        AN[analytics-engine<br/>Métricas]
    end

    LE --> PL
    LE --> TE
    LE --> EX
    LE --> RF
    LE --> MEM
    TE --> RAG
    TE --> LLM
    EX --> LLM
    RAG --> CE
    PL --> MEM
    PL --> DT
    MEM --> DT
    MEM --> AN
    LE --> AN
```

---

## Catálogo de Bounded Contexts

### 1. `learning-engine` — Orquestração de Sessões

| Aspeto | Detalhe |
|--------|---------|
| **Core domain** | Sim — coordena o fluxo pedagógico |
| **Responsabilidade** | Máquina de estados da sessão, ciclo de vida da lição |
| **Agregado raiz** | `LearningSession` |
| **Invariantes** | Sessão só tem um estado activo; tentativas imutáveis após registo |

**Entidades**: `LearningSession`, `Activity`, `Attempt`

### 2. `planner-engine` — Planeamento Adaptativo

| Aspeto | Detalhe |
|--------|---------|
| **Supporting subdomain** | Algoritmos de scheduling e curriculum |
| **Agregado raiz** | `StudyPlan` |
| **Inputs** | Mastery snapshot, goals, time budget, pack curriculum |
| **Output** | `ActivityPlan` (DTO para learning-engine) |

**Domain services**: `SpacedScheduler`, `DifficultyCalibrator`

### 3. `teacher-engine` — Tutoria e Explicações

| Aspeto | Detalhe |
|--------|---------|
| **Generic subdomain** | LLM-assisted, templates substituíveis |
| **Agregado** | Stateless — `ExplanationRequest` como VO |
| **Integração** | ACL para `llm-runtime` e `rag-engine` |

**Value Objects**: `TutorPrompt`, `ScaffoldingLevel`, `Citation`

### 4. `examiner-engine` — Avaliação

| Aspeto | Detalhe |
|--------|---------|
| **Core domain** | Rubricas e critérios de avaliação |
| **Agregado raiz** | `Assessment` |
| **Modos** | Rule-based, fuzzy match, LLM-assisted rubric |

**Entidades**: `Assessment`, `Rubric`, `Question`

### 5. `reflection-engine` — Metacognição

| Aspeto | Detalhe |
|--------|---------|
| **Supporting subdomain** | Journaling estruturado |
| **Agregado raiz** | `ReflectionJournal` |
| **Output** | Entradas persistidas via port para memory-engine |

### 6. `memory-engine` — Memória e Mastery

| Aspeto | Detalhe |
|--------|---------|
| **Core domain** | Coração da personalização |
| **Agregados** | `LearnerMemory`, `MasteryRecord`, `EpisodicMemory` |
| **Tipos de memória** | Episódica, semântica, procedural |
| **Eventos** | Fonte de verdade para mastery — ADR-008 |

**Domain services**: `ConsolidationService`, `ForgettingCurveCalculator`

### 7. `content-engine` — Gestão de Knowledge Packs

| Aspeto | Detalhe |
|--------|---------|
| **Supporting subdomain** | Import/validação de conteúdo |
| **Agregado raiz** | `KnowledgePack` |
| **Invariantes** | manifest semver; checksum de embeddings |

**Entidades**: `KnowledgePack`, `Document`, `PackManifest`

### 8. `rag-engine` — Retrieval Augmented Generation

| Aspeto | Detalhe |
|--------|---------|
| **Generic subdomain** | Pipeline RAG standard |
| **Agregado** | `IndexedCorpus` (por pack) |
| **Sem LLM ownership** | Apenas retrieval + ranking |

**Domain services**: `ChunkRanker`, `ContextAssembler`

### 9. `llm-runtime` — Runtime de Inferência

| Aspeto | Detalhe |
|--------|---------|
| **Generic subdomain** | Infra de IA isolada |
| **Sem entidades de negócio** | Apenas ports técnicas |
| **Modelo** | Qwen3 4B GGUF via llama.cpp |

### 10. `analytics-engine` — Analytics Local

| Aspeto | Detalhe |
|--------|---------|
| **Supporting subdomain** | Métricas e relatórios |
| **Padrão** | Event sourcing leve |
| **Agregado** | `AnalyticsStream` (append-only) |

### 11. `digital-twin` — Gêmeo Digital do Aprendiz

| Aspeto | Detalhe |
|--------|---------|
| **Read model** | Não é source of truth |
| **Consome** | Eventos de memory, learning, analytics |
| **Projeção** | `LearnerProfile`, `WeaknessMap`, `LearningVelocity` |

---

## Context Map

```mermaid
flowchart LR
    LE[learning-engine] -->|OHS<br/>ActivityPlan| PL[planner-engine]
    LE -->|ACL| TE[teacher-engine]
    LE -->|ACL| EX[examiner-engine]
    LE -->|Customer-Supplier| MEM[memory-engine]
    LE -->|Publisher| AN[analytics-engine]

    PL -->|Customer-Supplier| MEM
    PL -->|Conformist| DT[digital-twin]

    TE -->|ACL| LLM[llm-runtime]
    TE -->|Customer-Supplier| RAG[rag-engine]

    RAG -->|Customer-Supplier| CE[content-engine]

    MEM -->|Publisher| AN
    MEM -->|Publisher| DT

    subgraph legend [Padrões de integração]
        OHS[Open Host Service]
        ACL[Anti-Corruption Layer]
        CS[Customer-Supplier]
        CF[Conformist]
        PLG[Published Language]
    end
```

| Relação | De → Para | Padrão | Mecanismo |
|---------|----------|--------|-----------|
| Orquestração | learning → planner | OHS | `IPlannerPort.getNextActivity()` |
| Tutoria | learning → teacher | ACL | `ITeacherPort` traduz DTOs |
| Memória | learning → memory | Customer-Supplier | Commands + events |
| RAG | teacher → rag | Customer-Supplier | `IRagPort.retrieve()` |
| Packs | rag → content | Customer-Supplier | `IKnowledgePackQuery` |
| Perfil | planner → digital-twin | Conformist | Read model DTO |
| Analytics | * → analytics | Published Language | `AnalyticsEvent` envelope |

---

## Agregados Principais

### `LearningSession` (learning-engine)

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Active: StartSession
    Active --> Active: SubmitAttempt
    Active --> Paused: Pause
    Paused --> Active: Resume
    Active --> Completed: Complete
    Completed --> [*]
```

| Regra | Descrição |
|-------|-----------|
| AR-LS-01 | Tentativas são append-only |
| AR-LS-02 | Actividade actual deve pertencer ao pack da sessão |
| AR-LS-03 | Transição de estado validada no agregado |
| AR-LS-04 | Eventos emitidos no commit do agregado |

### `LearnerMemory` (memory-engine)

```
LearnerMemory (root)
├── MasteryRecord[]     # por ConceptId
├── EpisodicMemory[]    # eventos recentes
└── ProceduralMemory[]  # padrões de resposta
```

| Regra | Descrição |
|-------|-----------|
| AR-LM-01 | Mastery ∈ [0, 1] sempre |
| AR-LM-02 | Consolidation não apaga episódios < 30 dias |
| AR-LM-03 | Um MasteryRecord por (learner, concept) |

### `KnowledgePack` (content-engine)

| Regra | Descrição |
|-------|-----------|
| AR-KP-01 | manifest.version semver válido |
| AR-KP-02 | checksum embeddings == manifest.embeddingsHash |
| AR-KP-03 | Import atómico — rollback em falha |

---

## Domain Events

### Catálogo de Eventos

| Evento | Publisher | Subscribers | Payload chave |
|--------|-----------|-------------|---------------|
| `SessionStarted` | learning-engine | analytics-engine | sessionId, packId |
| `SessionCompleted` | learning-engine | analytics-engine, memory-engine | duration, score |
| `AttemptRecorded` | learning-engine | memory-engine, analytics-engine | conceptId, outcome |
| `MasteryUpdated` | memory-engine | digital-twin, analytics-engine | conceptId, newScore |
| `MemoryConsolidated` | memory-engine | digital-twin | episodeCount |
| `PackImported` | content-engine | rag-engine, analytics-engine | packId, version |
| `RetrievalPerformed` | rag-engine | analytics-engine | queryHash, chunkIds |
| `InferenceCompleted` | llm-runtime | analytics-engine | latencyMs, tokenCount |

### Envelope de Evento (Published Language)

```typescript
// packages/shared/src/events/analytics-envelope.ts

export interface DomainEventEnvelope<TPayload = unknown> {
  eventId: string;
  eventType: string;
  occurredAt: string;       // ISO-8601
  aggregateId: string;
  aggregateType: string;
  payload: TPayload;
  schemaVersion: number;
}
```

### Fluxo Event-Driven (ADR-008)

```mermaid
sequenceDiagram
    participant LE as learning-engine
    participant Bus as EventBus
    participant MEM as memory-engine
    participant DT as digital-twin
    participant AN as analytics-engine

    LE->>Bus: AttemptRecorded
    Bus->>MEM: handler: update mastery
    MEM->>Bus: MasteryUpdated
    Bus->>DT: handler: project profile
    Bus->>AN: handler: append event
    LE->>Bus: SessionCompleted
    Bus->>AN: handler: append event
```

**Garantias no MVP**:

- Entrega **at-least-once** em memória (síncrona).
- Handlers idempotentes via `eventId`.
- Sem broker externo — `InProcessEventBus`.

---

## Anti-Corruption Layers (ACL)

Quando um contexto consome outro com modelo diferente, usa-se ACL na camada application:

```typescript
// packages/learning-engine/src/application/acl/teacher.acl.ts

export class TeacherAcl implements ITeacherPort {
  constructor(private readonly teacherModule: TeacherModule) {}

  async explain(request: ExplainRequestDto): Promise<ExplanationDto> {
    const teacherRequest = TeacherRequestMapper.fromLearning(request);
    const result = await this.teacherModule.explain(teacherRequest);
    return ExplanationMapper.toLearning(result);
  }
}
```

**Onde existem ACLs**:

| ACL | Localização | Traduz entre |
|-----|-------------|-------------|
| `TeacherAcl` | learning-engine | learning DTOs ↔ teacher DTOs |
| `ExaminerAcl` | learning-engine | attempt ↔ assessment |
| `MemoryAcl` | learning-engine | session events ↔ memory commands |
| `LlmAcl` | teacher-engine | tutor prompt ↔ llm request |

---

## Subdomínios: Core, Supporting, Generic

```mermaid
pie title Classificação de Subdomínios
    "Core" : 35
    "Supporting" : 40
    "Generic" : 25
```

| Classificação | Contextos | Estratégia |
|--------------|-----------|------------|
| **Core** | learning, memory, examiner | Investimento máximo em modelagem; testes exaustivos |
| **Supporting** | planner, content, reflection, analytics, digital-twin | Modelagem sólida; pode simplificar no MVP |
| **Generic** | llm-runtime, rag-engine | Comprar/adoptar padrões de mercado; ports finas |

---

## Estratégias de Consistência

| Integração | Consistência | Mecanismo |
|-----------|-------------|-----------|
| Session → Memory | Eventual (ms) | Domain event síncrono |
| Memory → Digital Twin | Eventual | Projeção no handler |
| Pack import → RAG index | Forte | Transacção única SQLite |
| Planner → Memory read | Leitura | Query snapshot (pode estar ligeiramente stale) |

No MVP não há sagas distribuídas — o SQLite single-database permite transacções locais quando necessário.

---

## Modelo de Mastery (Exemplo de Domínio Rico)

```typescript
// packages/memory-engine/src/domain/entities/mastery-record.ts

export class MasteryRecord {
  private constructor(
    public readonly learnerId: LearnerId,
    public readonly conceptId: ConceptId,
    private score: MasteryScore,
    private lastReviewedAt: Date,
    private reviewCount: number,
  ) {}

  applyAttempt(outcome: AttemptOutcome): DomainEvent[] {
    const delta = this.calculateDelta(outcome);
    this.score = this.score.applyDelta(delta);
    this.lastReviewedAt = new Date();
    this.reviewCount += 1;

    return [
      new MasteryUpdated({
        learnerId: this.learnerId,
        conceptId: this.conceptId,
        newScore: this.score.value,
        previousScore: this.score.value - delta,
      }),
    ];
  }

  private calculateDelta(outcome: AttemptOutcome): number {
    // Algoritmo BKT simplificado ou tabela de lookup
    return outcome === AttemptOutcome.Correct ? 0.1 : -0.05;
  }
}
```

---

## Evolução do Modelo

| Mudança | Processo |
|---------|----------|
| Novo conceito no glossário | PR + actualização deste doc |
| Novo bounded context | ADR + context map + pacote |
| Breaking change em evento | Incrementar `schemaVersion`; handlers dual |
| Fusão de contextos | Raro — preferir ACL sobre merge |

---

## Checklist DDD para PRs

- [ ] Linguagem ubíqua consistente com este glossário?
- [ ] Agregado protege invariantes (não setters públicos)?
- [ ] Integração cross-context via port/ACL/evento (não import de entity)?
- [ ] Eventos nomeados no passado (`MasteryUpdated`, não `UpdateMastery`)?
- [ ] Read models (`digital-twin`) não escrevem em agregados de outros contextos?

---

## Resumo

DDD no CogniLearn OS decompõe o sistema em **11 bounded contexts** mapeados 1:1 para pacotes do monorepo. Agregados protegem invariantes pedagógicas; **domain events** desacoplam memória, analytics e digital twin; **ACLs** traduzem entre modelos. O context map documenta quem é customer, supplier ou publisher em cada relação — evitando acoplamento estrutural entre domínios.
