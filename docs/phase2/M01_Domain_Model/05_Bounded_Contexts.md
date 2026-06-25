# M01 — Bounded Contexts

> **Documento:** 05_Bounded_Contexts.md · **Módulo:** M01 Domain Model  
> **Versão:** 1.0.0 · **Dependências:** Fase 1 [04_DDD](../../CogniLearnOS_Part2_Architecture/04_DDD.md)

---

## 1. Objetivo e Escopo

Este documento detalha os **11 bounded contexts** do CogniLearn OS:

- Responsabilidades e classificação de subdomínio
- Mapeamento pacote `core/*` ↔ contexto
- Context map com padrões DDD (OHS, ACL, Customer-Supplier, Conformist, PL)
- Ports, ACLs e contratos de integração
- Equipa / ownership futuro

---

## 2. Mapa Global de Contextos

```mermaid
flowchart TB
    subgraph cognition [Cognição — Core]
        MEM[memory-engine<br/>Memória & Mastery]
        DT[digital-twin<br/>Perfil Agregado]
    end

    subgraph pedagogy [Pedagogia]
        LE[learning-engine<br/>Sessões — Core]
        PL[planner-engine<br/>Planeamento]
        TE[teacher-engine<br/>Tutoria]
        EX[examiner-engine<br/>Avaliação — Core]
        RF[reflection-engine<br/>Metacognição]
    end

    subgraph knowledge [Conhecimento]
        CE[content-engine<br/>Packs]
        RAG[rag-engine<br/>Retrieval]
    end

    subgraph platform [Plataforma IA — Generic]
        LLM[llm-runtime / ai-runtime<br/>Inferência]
    end

    subgraph insights [Insights — Supporting]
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

## 3. Context Map — Relações de Integração

```mermaid
flowchart LR
    LE[learning-engine] -->|OHS ActivityPlan| PL[planner-engine]
    LE -->|ACL| TE[teacher-engine]
    LE -->|ACL| EX[examiner-engine]
    LE -->|Customer-Supplier| MEM[memory-engine]
    LE -->|Publisher| AN[analytics-engine]

    PL -->|Customer-Supplier| MEM
    PL -->|Conformist| DT[digital-twin]

    TE -->|ACL| LLM[llm-runtime]
    TE -->|Customer-Supplier| RAG[rag-engine]

    EX -->|ACL| LLM

    RAG -->|Customer-Supplier| CE[content-engine]

    MEM -->|Publisher| AN
    MEM -->|Publisher| DT

    CE -->|Publisher| RAG

    RF -->|Customer-Supplier| MEM

    subgraph legend [Padrões]
        direction TB
        L1[OHS — Open Host Service]
        L2[ACL — Anti-Corruption Layer]
        L3[CS — Customer-Supplier]
        L4[CF — Conformist]
        L5[PL — Published Language]
    end
```

| Relação | De → Para | Padrão | Mecanismo |
|---------|----------|--------|-----------|
| Orquestração | learning → planner | OHS | `IPlannerPort.getNextActivity()` |
| Tutoria | learning → teacher | ACL | `ITeacherPort` |
| Avaliação | learning → examiner | ACL | `IExaminerPort` |
| Memória | learning → memory | Customer-Supplier | Events + commands |
| RAG | teacher → rag | Customer-Supplier | `IRagPort.retrieve()` |
| Packs | rag → content | Customer-Supplier | `IKnowledgePackQuery` |
| Perfil | planner → digital-twin | Conformist | Read model DTO |
| Analytics | * → analytics | Published Language | `DomainEventEnvelope` |
| Reflexão | reflection → memory | Customer-Supplier | `IMemoryReflectionPort` |
| Inferência | teacher/examiner → llm | ACL | `ILlmPort` |

---

## 4. Contexto 1: learning-engine

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `core/learning-engine` |
| **Classificação** | Core domain |
| **Responsabilidade** | Máquina de estados da sessão, ciclo de vida pedagógico |
| **Agregado raiz** | `LearningSession` |
| **Linguagem** | Sessão, Actividade, Tentativa, Fase |

### 4.1 Ports expostos (OHS para apps)

```typescript
export interface ILearningEnginePort {
  startSession(cmd: StartSessionCommand): Promise<SessionDto>;
  submitAttempt(cmd: SubmitAttemptCommand): Promise<AttemptResultDto>;
  pauseSession(sessionId: SessionId): Promise<void>;
  resumeSession(sessionId: SessionId): Promise<void>;
  completeSession(sessionId: SessionId): Promise<SessionSummaryDto>;
  getSession(sessionId: SessionId): Promise<SessionDto | null>;
}
```

### 4.2 Ports consumidos

```typescript
export interface IPlannerPort {
  generatePlan(input: PlanRequestDto): Promise<ActivityPlanDto>;
}

export interface ITeacherPort {
  explain(request: ExplainRequestDto): Promise<ExplanationDto>;
}

export interface IExaminerPort {
  evaluateAttempt(request: EvaluateAttemptDto): Promise<EvaluationDto>;
}

export interface IMemoryCommandPort {
  recordLearningSignal(signal: LearningSignalDto): Promise<void>;
}
```

### 4.3 ACLs internos

| ACL | Ficheiro | Traduz |
|-----|----------|--------|
| `TeacherAcl` | `application/acl/teacher.acl.ts` | learning DTOs ↔ teacher |
| `ExaminerAcl` | `application/acl/examiner.acl.ts` | attempt ↔ assessment |
| `MemoryAcl` | `application/acl/memory.acl.ts` | session events ↔ memory commands |
| `PlannerAcl` | `application/acl/planner.acl.ts` | plan slots ↔ activities |

---

## 5. Contexto 2: planner-engine

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `core/planner` |
| **Classificação** | Supporting |
| **Agregado** | `StudyPlan` |
| **Output** | `ActivityPlanDto` para learning-engine |

```typescript
export interface IPlannerEnginePort {
  createPlan(request: PlanRequestDto): Promise<StudyPlanDto>;
  getActivePlan(learnerId: LearnerId, packId: PackId): Promise<StudyPlanDto | null>;
  refreshPlan(planId: PlanId): Promise<StudyPlanDto>;
}

export interface IMasteryQueryPort {
  getSnapshot(learnerId: LearnerId, packId: PackId): Promise<MasterySnapshotDto>;
}

export interface ITwinQueryPort {
  getSummary(learnerId: LearnerId): Promise<TwinSummaryDto>;
}
```

**Conformist para digital-twin:** aceita DTOs do twin sem ACL — modelo do twin é estável e versionado.

---

## 6. Contexto 3: teacher-engine

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `core/learning-engine` submodule ou `core/teacher` |
| **Classificação** | Generic (LLM-assisted) |
| **Agregado** | Stateless — `ExplanationRequest` VO |
| **Integração** | ACL → llm-runtime, CS → rag-engine |

```typescript
export interface ITeacherModule {
  explain(request: TeacherExplainRequest): Promise<TeacherExplainResponse>;
}

export interface TeacherExplainRequest {
  conceptIds: ConceptId[];
  scaffolding: ScaffoldingLevel;
  masteryMap: Record<string, number>;
  locale: string;
  ragContext: string | null;
  maxTokens: number;
}
```

### 6.1 LlmAcl

```typescript
export class LlmAcl implements ILlmPort {
  constructor(private readonly llm: LlmRuntimeModule) {}

  async complete(prompt: TutorPrompt): Promise<LlmCompletion> {
    const technical = LlmRequestMapper.fromTutorPrompt(prompt);
    const raw = await this.llm.complete(technical);
    return LlmResponseMapper.toCompletion(raw);
  }
}
```

---

## 7. Contexto 4: examiner-engine

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `core/learning-engine` submodule ou pacote dedicado |
| **Classificação** | Core |
| **Agregado** | `Assessment` |
| **Modos** | rule-based, fuzzy, LLM-assisted |

```typescript
export interface IExaminerModule {
  createAssessment(spec: AssessmentSpec): Promise<AssessmentDto>;
  evaluate(assessmentId: AssessmentId, answers: AnswerSheet): Promise<EvaluationResultDto>;
  quickEvaluate(attempt: QuickEvaluateRequest): Promise<QuickEvaluateResult>;
}
```

---

## 8. Contexto 5: reflection-engine

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `core/learning-engine` reflection submodule |
| **Classificação** | Supporting |
| **Agregado** | `ReflectionJournal` |
| **Output** | Entradas via port para memory-engine |

```typescript
export interface IReflectionPort {
  getPromptsForPhase(phase: PhaseType, locale: string): Promise<ReflectionPrompt[]>;
  submitEntry(cmd: SubmitReflectionCommand): Promise<ReflectionEntryDto>;
}
```

---

## 9. Contexto 6: memory-engine

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `core/memory-engine` |
| **Classificação** | Core |
| **Agregados** | `LearnerMemory`, `MasteryRecord`, `EpisodicMemory` |
| **Fonte de verdade** | Mastery (ADR-008) |

```typescript
export interface IMemoryEnginePort {
  getMastery(learnerId: LearnerId, conceptId: ConceptId): Promise<MasteryDto | null>;
  getMasteryMap(learnerId: LearnerId, packId: PackId): Promise<MasteryMapDto>;
  applyAttemptEvent(payload: AttemptRecordedPayload): Promise<void>;
  consolidate(learnerId: LearnerId): Promise<ConsolidationResultDto>;
  getReviewQueue(learnerId: LearnerId, packId: PackId): Promise<ConceptId[]>;
}
```

**Publisher:** `MasteryUpdated`, `MemoryConsolidated` → twin, analytics.

---

## 10. Contexto 7: content-engine

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `knowledge-packs/` + `core/content-engine` |
| **Classificação** | Supporting |
| **Agregado** | `KnowledgePack` |

```typescript
export interface IContentEnginePort {
  importPack(source: PackImportSource): Promise<PackImportResult>;
  getPack(packId: PackId): Promise<KnowledgePackDto | null>;
  listPacks(): Promise<PackSummaryDto[]>;
  validateManifest(manifest: PackManifest): Promise<ValidationResult>;
}

export interface IKnowledgePackQuery {
  getConceptGraph(packId: PackId): Promise<ConceptGraphDto>;
  getConcept(conceptId: ConceptId): Promise<ConceptNodeDto | null>;
}
```

---

## 11. Contexto 8: rag-engine

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `core/rag-engine` |
| **Classificação** | Generic |
| **Agregado** | `IndexedCorpus` |
| **Sem LLM** | Apenas retrieval + ranking |

```typescript
export interface IRagEnginePort {
  indexPack(packId: PackId): Promise<IndexResult>;
  retrieve(query: RetrievalRequest): Promise<RetrievalResult>;
  getCorpusStatus(packId: PackId): Promise<CorpusStatusDto>;
}

export interface RetrievalRequest {
  query: string;
  packId: PackId;
  conceptFilter?: ConceptId[];
  topK?: number;
  hybridAlpha?: number;
}
```

---

## 12. Contexto 9: llm-runtime (ai-runtime)

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `core/ai-runtime` |
| **Classificação** | Generic |
| **Entidades** | Nenhuma — ports técnicas |
| **Modelo MVP** | Qwen3 4B GGUF via llama.cpp |

```typescript
export interface ILlmRuntimePort {
  complete(request: LlmRequest): Promise<LlmResponse>;
  completeStream(request: LlmRequest): AsyncIterable<LlmStreamChunk>;
  getModelInfo(): Promise<ModelInfo>;
  warmup(): Promise<void>;
}

export interface LlmRequest {
  messages: LlmMessage[];
  maxTokens: number;
  temperature: number;
  stopSequences?: string[];
}
```

**Sem vocabulário pedagógico** — apenas tokens, latência, modelo.

---

## 13. Contexto 10: analytics-engine

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `core/analytics` |
| **Classificação** | Supporting |
| **Padrão** | Event sourcing leve |
| **Agregado** | `AnalyticsStream` |

```typescript
export interface IAnalyticsPort {
  append(envelope: DomainEventEnvelope): Promise<void>;
  queryMetrics(query: MetricsQuery): Promise<MetricsResult>;
  exportReport(learnerId: LearnerId, range: DateRange): Promise<ReportDto>;
}
```

**Published Language:** todos os contextos publicam via envelope comum.

---

## 14. Contexto 11: digital-twin

| Aspeto | Detalhe |
|--------|---------|
| **Pacote** | `core/digital-twin` |
| **Classificação** | Supporting (read model) |
| **Consome** | memory, learning, analytics events |
| **Não escreve** | Em agregados de outros contextos |

```typescript
export interface IDigitalTwinPort {
  getProfile(learnerId: LearnerId): Promise<LearnerProfileDto>;
  getWeaknessMap(learnerId: LearnerId, packId: PackId): Promise<WeaknessMapDto>;
  getLearningVelocity(learnerId: LearnerId): Promise<LearningVelocityDto>;
  rebuild(learnerId: LearnerId): Promise<void>;
}
```

---

## 15. Matriz de Dependências (pacotes)

| Pacote | Depende de (ports) |
|--------|-------------------|
| learning-engine | planner, teacher, examiner, memory, analytics |
| planner | memory (query), digital-twin (query) |
| teacher | rag, llm-runtime |
| examiner | llm-runtime (opcional) |
| memory | — (core) |
| content | — |
| rag | content |
| digital-twin | — (só eventos) |
| analytics | — (só eventos) |
| ai-runtime | — |
| apps/mobile | learning, twin, content, analytics |

**Proibido:** `memory-engine` importar `learning-engine/domain/entities`.

---

## 16. ACL — Implementação de Referência

```typescript
// packages/learning-engine/src/application/acl/teacher.acl.ts

export class TeacherAcl implements ITeacherPort {
  constructor(private readonly teacher: ITeacherModule) {}

  async explain(request: ExplainRequestDto): Promise<ExplanationDto> {
    const teacherReq: TeacherExplainRequest = {
      conceptIds: request.conceptIds,
      scaffolding: ScaffoldingLevelVO.fromMastery(
        MasteryLevel.create(request.masteryLevel),
      ).level,
      masteryMap: request.masteryByConcept,
      locale: request.locale,
      ragContext: null,
      maxTokens: request.maxTokens,
    };
    const res = await this.teacher.explain(teacherReq);
    return {
      body: res.text,
      citations: res.citations.map((c) => ({
        title: c.documentTitle,
        excerpt: c.excerpt,
      })),
      scaffoldingUsed: res.scaffolding,
    };
  }
}
```

### 16.1 Catálogo ACL

| ACL | Localização | Traduz entre |
|-----|-------------|-------------|
| `TeacherAcl` | learning-engine | learning ↔ teacher |
| `ExaminerAcl` | learning-engine | attempt ↔ assessment |
| `MemoryAcl` | learning-engine | session ↔ memory commands |
| `PlannerAcl` | learning-engine | plan ↔ session activities |
| `LlmAcl` | teacher-engine | tutor prompt ↔ llm request |
| `RagAcl` | teacher-engine | concept filter ↔ retrieval |
| `ContentAcl` | rag-engine | pack query ↔ corpus |

---

## 17. Shared Kernel

Elementos partilhados (`packages/shared`):

- Branded IDs
- `DomainEventEnvelope`
- `MasteryLevel`, `Duration` (VOs universais)
- `DomainError`, `DomainResult`
- Enums: `PhaseType`, `AttemptOutcome`

**Não partilhar:** entidades de agregado entre contextos.

---

## 18. Estratégias de Consistência por Fronteira

| Fronteira | Consistência | Mecanismo |
|-----------|-------------|-----------|
| learning → memory | Eventual (ms) | `AttemptRecorded` handler |
| memory → twin | Eventual | `MasteryUpdated` projector |
| content → rag | Forte | Transacção SQLite |
| planner → twin | Leitura stale OK | Snapshot com `twinVersion` |
| teacher → llm | Síncrono | Request/response |
| learning → examiner | Síncrono | ACL |

---

## 19. SDK e Apps — Contexto Delimitado Externo

```mermaid
flowchart TB
    subgraph apps [apps/mobile — Delivery Context]
        UI[React Native UI]
        SM[State Management]
    end

    subgraph sdk [sdk/react-native]
        BIND[Bindings]
    end

    subgraph core [core/* — Domain Contexts]
        LE[learning-engine]
        DT[digital-twin]
    end

    UI --> BIND
    BIND -->|ILearningEnginePort| LE
    BIND -->|IDigitalTwinPort| DT
```

Apps **não** contêm lógica de domínio — apenas apresentação e orquestração UI.

---

## 20. knowledge-packs/ — Subdomínio de Conteúdo

Packs são **artefactos** versionados, não código de runtime:

```
knowledge-packs/english/
├── manifest.json
├── concepts/
├── documents/
└── embeddings/
```

Importados pelo `content-engine`; indexados pelo `rag-engine`.

---

## 21. Evolução: Novo Contexto

Checklist para adicionar contexto #12:

1. ADR com justificação
2. Actualizar context map neste documento
3. Novo pacote em `core/`
4. Ports + eventos em [04_Domain_Events](./04_Domain_Events.md)
5. Glossário em [06_Ubiquitous_Language](./06_Ubiquitous_Language.md)
6. Migração M02 se persistência

---

## 22. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M01-05-01 | 11 contextos documentados com pacote core |
| AC-M01-05-02 | Context map Mermaid com 5 padrões de integração |
| AC-M01-05-03 | Tabela relações De→Para completa |
| AC-M01-05-04 | 7 ACLs catalogadas com localização |
| AC-M01-05-05 | Ports ILearning, IMemory, IRag, ILlm especificados |
| AC-M01-05-06 | digital-twin marcado read-only |
| AC-M01-05-07 | Matriz dependências sem ciclos de domain |
| AC-M01-05-08 | apps/sdk como delivery context |
| AC-M01-05-09 | Shared kernel definido |
| AC-M01-05-10 | Checklist novo contexto |

---

## 23. Referências

- [04_Domain_Events.md](./04_Domain_Events.md)
- [06_Ubiquitous_Language.md](./06_Ubiquitous_Language.md)
- [07_Dependency_Rules.md](../../CogniLearnOS_Part2_Architecture/07_Dependency_Rules.md)

---

*Anterior:* [04_Domain_Events](./04_Domain_Events.md) · *Próximo:* [06_Ubiquitous_Language](./06_Ubiquitous_Language.md)
