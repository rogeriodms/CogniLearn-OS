# M01 — Domain Model (Modelo de Domínio)

> **Módulo:** M01 · **Fase:** 2 — Engenharia Completa  
> **Versão:** 1.0.0 · **Última actualização:** Junho 2025  
> **Estado:** 🟢 Especificação de referência para implementação

---

## 1. Objetivo e Escopo

Este módulo define o **modelo de domínio canónico** do CogniLearn OS — framework offline-first de aprendizagem adaptativa com IA local. É a fonte de verdade para:

- Entidades e value objects partilhados entre `core/*`
- Agregados, invariantes e ciclo de vida
- Eventos de domínio e contratos do event bus
- Bounded contexts, context map e padrões ACL
- Linguagem ubíqua (glossário PT/EN)
- Casos de uso de aplicação (30+)

**Fora de escopo deste módulo:** DDL SQLite (→ M02), algoritmos de consolidação (→ M04), wireframes (→ M09).

### 1.1 Relação com a Fase 1

| Documento Fase 1 | Evolução na Fase 2 |
|------------------|-------------------|
| [04_DDD.md](../../CogniLearnOS_Part2_Architecture/04_DDD.md) | 11 contextos detalhados, ACLs tipadas |
| Part 4 Memory Engine | Entidades `LearnerMemory`, `EpisodicMemory` expandidas |
| Part 5 Learning Engine | `LearningSession` com máquina de estados completa |
| Part 6 Knowledge Packs | `KnowledgePack` com manifest semver e checksums |
| Part 9 Analytics | Envelope `DomainEventEnvelope` versionado |

### 1.2 Estrutura do Monorepo (Framework)

```
cognilearn-os/
├── core/                         # Núcleo reutilizável (zero UI)
│   ├── ai-runtime/               # llm-runtime — inferência local
│   ├── learning-engine/          # Orquestração de sessões
│   ├── memory-engine/            # Mastery, episódios, consolidação
│   ├── rag-engine/               # Retrieval híbrido offline
│   ├── planner/                  # planner-engine — StudyPlan
│   ├── analytics/                # analytics-engine — event sourcing leve
│   └── digital-twin/             # Read model do perfil cognitivo
├── sdk/
│   ├── react-native/             # Bindings mobile
│   └── node/                     # Bindings desktop/CLI
├── knowledge-packs/              # Bundles versionados por domínio
│   ├── english/
│   ├── aws/
│   ├── nodejs/
│   ├── ai/
│   └── architecture/
└── apps/
    ├── mobile/                   # App CogniLearn MVP
    └── desktop/                  # Futuro
```

Cada pacote em `core/` mapeia **1:1** para um bounded context documentado em [05_Bounded_Contexts.md](./05_Bounded_Contexts.md).

---

## 2. Índice de Documentos

| # | Documento | Conteúdo | Linhas alvo |
|---|-----------|----------|-------------|
| 00 | **README** (este ficheiro) | Índice, convenções, mapa de leitura | 400+ |
| 01 | [01_Entities.md](./01_Entities.md) | Todas as entidades de domínio com interfaces TS, invariantes, lifecycle | 600+ |
| 02 | [02_Value_Objects.md](./02_Value_Objects.md) | VOs tipados: `ConceptId`, `MasteryLevel`, `DifficultyScore`, validação | 500+ |
| 03 | [03_Aggregates.md](./03_Aggregates.md) | Agregados raiz, fronteiras, invariantes AR-*, domain services | 600+ |
| 04 | [04_Domain_Events.md](./04_Domain_Events.md) | Catálogo completo de eventos, payloads, versionamento, bus | 500+ |
| 05 | [05_Bounded_Contexts.md](./05_Bounded_Contexts.md) | 11 contextos, context map Mermaid, ACL, ports | 500+ |
| 06 | [06_Ubiquitous_Language.md](./06_Ubiquitous_Language.md) | Glossário 100+ termos PT/EN, sinónimos proibidos | 500+ |
| 07 | [07_Use_Cases.md](./07_Use_Cases.md) | 30+ casos de uso, actores, pré/pós-condições, fluxos | 600+ |

---

## 3. Mapa Conceptual do Domínio

```mermaid
flowchart TB
    subgraph learners [Actores de Domínio]
        L[Learner / Aprendiz]
        SYS[Sistema CogniLearn]
    end

    subgraph core_pedagogy [Pedagogia — Core]
        LS[LearningSession]
        SP[StudyPlan]
        AS[Assessment]
    end

    subgraph core_cognition [Cognição — Core]
        LM[LearnerMemory]
        DT[DigitalTwin]
    end

    subgraph knowledge [Conhecimento]
        KP[KnowledgePack]
        IC[IndexedCorpus]
    end

    subgraph support [Suporte]
        RJ[ReflectionJournal]
        AN[AnalyticsStream]
    end

    L -->|inicia| LS
    SYS -->|planeia| SP
    SP -->|alimenta| LS
    LS -->|regista| AS
    LS -->|emite| LM
    LM -->|projeta| DT
    SP -->|consulta| DT
    KP -->|indexa| IC
    LS -->|append| AN
    LS -->|opcional| RJ
```

---

## 4. Camadas DDD por Pacote

Todos os pacotes `core/*` seguem a mesma estrutura hexagonal:

```
packages/{context}/
├── src/
│   ├── domain/
│   │   ├── entities/
│   │   ├── value-objects/
│   │   ├── aggregates/
│   │   ├── events/
│   │   ├── services/
│   │   └── repositories/          # interfaces (ports)
│   ├── application/
│   │   ├── commands/
│   │   ├── queries/
│   │   ├── handlers/
│   │   └── acl/                   # Anti-Corruption Layers
│   └── infrastructure/
│       ├── persistence/
│       ├── event-bus/
│       └── adapters/
└── tests/
    ├── unit/domain/
    └── integration/
```

### 4.1 Regras de Dependência (resumo)

| Camada | Pode importar | Não pode importar |
|--------|---------------|---------------------|
| `domain` | `shared/domain`, VOs do próprio contexto | `infrastructure`, outros `entities` cross-context |
| `application` | `domain` próprio, **ports** de outros contextos | `infrastructure` concreto de outros contextos |
| `infrastructure` | tudo do próprio pacote + adapters | lógica de negócio noutros pacotes |

Documento completo: [07_Dependency_Rules.md](../../CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md).

---

## 5. Pacote Partilhado `shared`

Contratos cross-cutting vivem em `packages/shared`:

```typescript
// packages/shared/src/domain/ids.ts
export type Brand<T, B extends string> = T & { readonly __brand: B };

export type LearnerId = Brand<string, 'LearnerId'>;
export type SessionId = Brand<string, 'SessionId'>;
export type ConceptId = Brand<string, 'ConceptId'>;
export type PackId = Brand<string, 'PackId'>;
export type EventId = Brand<string, 'EventId'>;
```

```typescript
// packages/shared/src/events/domain-event-envelope.ts
export interface DomainEventEnvelope<TPayload = unknown> {
  readonly eventId: EventId;
  readonly eventType: string;
  readonly occurredAt: string;       // ISO-8601 UTC
  readonly aggregateId: string;
  readonly aggregateType: AggregateType;
  readonly payload: TPayload;
  readonly schemaVersion: number;
  readonly correlationId?: string;
  readonly causationId?: EventId;
}

export type AggregateType =
  | 'LearningSession'
  | 'StudyPlan'
  | 'LearnerMemory'
  | 'KnowledgePack'
  | 'Assessment'
  | 'ReflectionJournal'
  | 'IndexedCorpus'
  | 'AnalyticsStream'
  | 'DigitalTwinProjection';
```

---

## 6. Classificação de Subdomínios

```mermaid
pie title Subdomínios CogniLearn OS
    "Core Domain" : 35
    "Supporting" : 40
    "Generic" : 25
```

| Classificação | Contextos | Investimento em modelagem |
|--------------|-----------|---------------------------|
| **Core** | learning-engine, memory-engine, examiner-engine | Máximo — testes exaustivos de invariantes |
| **Supporting** | planner, content, reflection, analytics, digital-twin | Sólido — simplificações permitidas no MVP |
| **Generic** | llm-runtime, rag-engine | Ports finas; adoptar padrões de mercado |

---

## 7. Catálogo Rápido de Agregados

| Agregado | Contexto | ID raiz | Entidades filhas |
|----------|----------|---------|------------------|
| `LearningSession` | learning-engine | `SessionId` | `Activity`, `Attempt`, `SessionPhase` |
| `StudyPlan` | planner-engine | `PlanId` | `ActivitySlot`, `GoalBinding`, `ScheduleWindow` |
| `LearnerMemory` | memory-engine | `LearnerId` | `MasteryRecord`, `EpisodicMemory`, `ProceduralMemory` |
| `KnowledgePack` | content-engine | `PackId` | `Document`, `ConceptNode`, `PackManifest` |
| `Assessment` | examiner-engine | `AssessmentId` | `Question`, `Rubric`, `EvaluationResult` |
| `ReflectionJournal` | reflection-engine | `JournalId` | `ReflectionEntry` |
| `IndexedCorpus` | rag-engine | `CorpusId` | `Chunk`, `EmbeddingRef` |
| `AnalyticsStream` | analytics-engine | `StreamId` | append-only events |
| `DigitalTwin` | digital-twin | `LearnerId` | projeções read-only |

Detalhe completo: [03_Aggregates.md](./03_Aggregates.md).

---

## 8. Fluxo Event-Driven (Visão Geral)

```mermaid
sequenceDiagram
    participant App as apps/mobile
    participant LE as learning-engine
    participant Bus as InProcessEventBus
    participant MEM as memory-engine
    participant DT as digital-twin
    participant AN as analytics-engine

    App->>LE: StartSessionCommand
    LE->>LE: LearningSession.start()
    LE->>Bus: SessionStarted
    Bus->>AN: append
  App->>LE: SubmitAttemptCommand
    LE->>Bus: AttemptRecorded
    Bus->>MEM: update mastery
    MEM->>Bus: MasteryUpdated
    Bus->>DT: project profile
    Bus->>AN: append
    App->>LE: CompleteSessionCommand
    LE->>Bus: SessionCompleted
    Bus->>MEM: consolidate episode
    Bus->>AN: append
```

**Garantias MVP (ADR-008):**

- Entrega **at-least-once** síncrona em memória
- Handlers **idempotentes** via `eventId`
- Sem broker externo — `InProcessEventBus`
- Consistência eventual memory → twin em < 50 ms (single process)

---

## 9. Convenções de Nomenclatura

### 9.1 Entidades e Agregados

- **PascalCase** em TypeScript: `LearningSession`, `MasteryRecord`
- Nome no **singular** para entidades
- Agregado = entidade raiz + filhas contidas

### 9.2 Value Objects

- Sufixo implícito ou explícito: `MasteryLevel`, `DifficultyScore`
- **Imutáveis** — métodos retornam nova instância (`withDelta`, `clamp`)
- Factory `create()` ou `from()` com validação; falha → `DomainError`

### 9.3 Eventos de Domínio

- **Passado** no tempo: `SessionStarted`, `MasteryUpdated` (nunca `StartSession`)
- Um evento por transição de estado significativa
- Payload mínimo — consumidores não devem precisar de re-fetch completo

### 9.4 Invariantes

Prefixo `AR-{AGG}-{nn}`:

| Exemplo | Significado |
|---------|-------------|
| `AR-LS-01` | Agregado LearningSession, regra 01 |
| `AR-LM-03` | Agregado LearnerMemory, regra 03 |
| `AR-KP-02` | Agregado KnowledgePack, regra 02 |

### 9.5 Critérios de Aceite

```
AC-M{module}-{doc}-{nn}
```

| Exemplo | Significado |
|---------|-------------|
| `AC-M01-01-03` | M01, doc 01_Entities, critério 3 |
| `AC-M01-03-12` | M01, doc 03_Aggregates, critério 12 |

---

## 10. Tabela de Entidades por Contexto

| Contexto | Entidades principais | Ver documento |
|----------|---------------------|---------------|
| learning-engine | `LearningSession`, `Activity`, `Attempt`, `SessionPhase` | [01](./01_Entities.md#learning-engine) |
| planner-engine | `StudyPlan`, `ActivitySlot`, `LearningGoal` | [01](./01_Entities.md#planner-engine) |
| memory-engine | `LearnerMemory`, `MasteryRecord`, `EpisodicMemory`, `ProceduralMemory` | [01](./01_Entities.md#memory-engine) |
| examiner-engine | `Assessment`, `Question`, `Rubric`, `EvaluationResult` | [01](./01_Entities.md#examiner-engine) |
| reflection-engine | `ReflectionJournal`, `ReflectionEntry` | [01](./01_Entities.md#reflection-engine) |
| content-engine | `KnowledgePack`, `Document`, `ConceptNode`, `PackManifest` | [01](./01_Entities.md#content-engine) |
| rag-engine | `IndexedCorpus`, `Chunk`, `RetrievalQuery` | [01](./01_Entities.md#rag-engine) |
| analytics-engine | `AnalyticsStream`, `AnalyticsFact` | [01](./01_Entities.md#analytics-engine) |
| digital-twin | `LearnerProfile`, `WeaknessMap`, `LearningVelocity` | [01](./01_Entities.md#digital-twin) |
| teacher-engine | Stateless — `ExplanationRequest` como VO | [02](./02_Value_Objects.md#teacher-engine) |
| llm-runtime | Sem entidades de negócio | [05](./05_Bounded_Contexts.md#llm-runtime) |

---

## 11. Value Objects Fundamentais

| VO | Tipo base | Intervalo / Formato | Contexto |
|----|-----------|---------------------|----------|
| `LearnerId` | UUID v4 | `^[0-9a-f-]{36}$` | Todos |
| `SessionId` | UUID v4 | único por sessão | learning-engine |
| `ConceptId` | string | `{packSlug}:{conceptSlug}` | content, memory |
| `PackId` | string | semver no manifest | content-engine |
| `MasteryLevel` | number | [0, 1] fechado | memory-engine |
| `DifficultyScore` | number | [0, 1] | planner, learning |
| `Duration` | number | ms ou segundos (VO) | vários |
| `SemVer` | string | semver 2.0 | content-engine |

Catálogo completo: [02_Value_Objects.md](./02_Value_Objects.md).

---

## 12. Domain Services (Índice)

| Serviço | Contexto | Responsabilidade |
|---------|----------|------------------|
| `SpacedScheduler` | planner-engine | Intervalos SM-2 / FSRS simplificado |
| `DifficultyCalibrator` | planner-engine | Ajuste ZPD baseado em twin |
| `ConsolidationService` | memory-engine | Merge episódios → semântica |
| `ForgettingCurveCalculator` | memory-engine | Decaimento temporal |
| `ChunkRanker` | rag-engine | Re-ranking híbrido BM25 + vector |
| `ContextAssembler` | rag-engine | Montagem de contexto para LLM |
| `RubricEvaluator` | examiner-engine | Avaliação rule/LLM-assisted |
| `SessionOrchestrator` | learning-engine | Coordena fases da sessão |
| `TwinProjector` | digital-twin | Projeção a partir de eventos |

Implementação de referência nos respectivos módulos M04–M08.

---

## 13. Estratégias de Consistência

| Integração | Consistência | Mecanismo |
|-----------|-------------|-----------|
| Session → Memory | Eventual (ms) | `AttemptRecorded` → command handler |
| Memory → Digital Twin | Eventual | `MasteryUpdated` → projector |
| Pack import → RAG index | **Forte** | Transacção SQLite única |
| Planner → Memory read | Leitura stale OK | Snapshot query |
| Learning → Teacher | Síncrono request/response | ACL port |
| Learning → Examiner | Síncrono | ACL port |

No MVP **não há sagas distribuídas** — SQLite single-database permite transacções locais.

---

## 14. Ordem de Leitura Recomendada

```mermaid
graph TD
    R00[00_README] --> E01[01_Entities]
    R00 --> V02[02_Value_Objects]
    E01 --> A03[03_Aggregates]
    V02 --> A03
    A03 --> EV04[04_Domain_Events]
    EV04 --> BC05[05_Bounded_Contexts]
    BC05 --> GL06[06_Ubiquitous_Language]
    A03 --> UC07[07_Use_Cases]
    GL06 --> UC07

    A03 --> M02[M02 SQLite Design]
    EV04 --> M04[M04 Memory Engine]
    BC05 --> M05[M05 Learning Engine]
```

### Por papel

| Papel | Sequência |
|-------|-----------|
| Domain Architect | 00 → 05 → 03 → 04 → 06 |
| Backend Engineer | 00 → 01 → 02 → 03 → 04 → 07 |
| AI Engineer | 05 (teacher, rag, llm) → 07 (UC tutor) |
| QA | 07 (critérios) + AC-M01-* em cada doc |
| Cursor Agent | 00 → 03 → 04 → 07 → M15 |

---

## 15. Checklist DDD para Pull Requests

- [ ] Terminologia alinhada com [06_Ubiquitous_Language.md](./06_Ubiquitous_Language.md)?
- [ ] Agregado protege invariantes (sem setters públicos em entidades)?
- [ ] Integração cross-context via **port / ACL / evento** (nunca import directo de entity)?
- [ ] Eventos no passado (`MasteryUpdated`, não `UpdateMastery`)?
- [ ] `digital-twin` é read model — não escreve em agregados de outros contextos?
- [ ] Novos VOs têm factory com validação e testes unitários?
- [ ] `schemaVersion` incrementado em breaking changes de payload?
- [ ] Critérios de aceite `AC-M01-xx-yy` actualizados?

---

## 16. Critérios de Aceite do Módulo (M01)

| ID | Critério |
|----|----------|
| AC-M01-00-01 | Índice cobre os 8 documentos com ligações válidas |
| AC-M01-00-02 | Mapa de agregados lista todos os 9 agregados raiz |
| AC-M01-00-03 | Diagrama event-driven inclui os 5 participantes MVP |
| AC-M01-00-04 | Convenções AR-*, AC-M01-* documentadas |
| AC-M01-00-05 | Estrutura `core/`, `sdk/`, `knowledge-packs/`, `apps/` reflectida |
| AC-M01-00-06 | Tabela de consistência cobre integrações críticas |
| AC-M01-00-07 | Checklist PR alinhado com Fase 1 04_DDD.md |
| AC-M01-00-08 | Ordem de leitura por papel definida |

---

## 17. Evolução do Modelo

| Mudança | Processo |
|---------|----------|
| Novo termo no glossário | PR + actualizar [06](./06_Ubiquitous_Language.md) |
| Novo bounded context | ADR + [05](./05_Bounded_Contexts.md) + novo pacote `core/` |
| Breaking change em evento | `schemaVersion++`; handlers dual-read |
| Novo agregado | [03](./03_Aggregates.md) + migração M02 |
| Fusão de contextos | Evitar — preferir ACL |

---

## 18. Referências Cruzadas

| Módulo Fase 2 | Ligação |
|---------------|---------|
| M02 SQLite Design | Persistência de agregados |
| M03 Digital Twin | Projeções e fórmulas |
| M04 Memory Engine | Algoritmos de mastery |
| M05 Learning Engine | Session flow |
| M06 Offline RAG | IndexedCorpus |
| M07 AI Runtime | llm-runtime ports |
| M08 Multi-Agent | Agentes sobre domain services |
| M10 Knowledge Packs | PackManifest |
| M11 Testing | Fixtures de entidades |
| M15 Cursor Guide | Prompts por sprint |

### Fase 1

- [04_DDD.md](../../CogniLearnOS_Part2_Architecture/04_DDD.md)
- [08_ADRs.md](../../CogniLearnOS_Part2_Architecture/08_ADRs.md) — ADR-008 Event Bus
- [09_Session_Flow.md](../../CogniLearnOS_Part5_Learning_Engine/09_Session_Flow.md)
- [06_Digital_Twin.md](../../CogniLearnOS_Part4_Memory_Engine/06_Digital_Twin.md)

---

## 19. Glossário Mínimo (ver doc completo)

| PT | EN | Definição breve |
|----|-----|-----------------|
| Aprendiz | Learner | Utilizador que estuda via o sistema |
| Sessão | Session | Unidade temporal de actividades contíguas |
| Domínio | Mastery | Grau de domínio [0,1] de um conceito |
| Pack | Knowledge Pack | Bundle versionado de conteúdo + embeddings |
| Gêmeo | Digital Twin | Projeção agregada do perfil cognitivo |

→ [06_Ubiquitous_Language.md](./06_Ubiquitous_Language.md) para 100+ entradas.

---

## 20. Resumo Executivo

O módulo **M01 Domain Model** materializa o DDD da Fase 1 em contratos TypeScript implementáveis. Onze bounded contexts em `core/` comunicam via **eventos**, **ports** e **ACLs**. Nove agregados raiz protegem invariantes pedagógicas; value objects garantem tipos seguros; 30+ casos de uso definem o comportamento esperado da aplicação. Este índice é o ponto de entrada — cada documento filho aprofunda uma faceta do modelo até ao nível de engenharia.

---

*Próximo passo:* [01_Entities.md](./01_Entities.md)
