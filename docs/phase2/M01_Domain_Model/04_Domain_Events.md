# M01 — Eventos de Domínio

> **Documento:** 04_Domain_Events.md · **Módulo:** M01 Domain Model  
> **Versão:** 1.0.0 · **Dependências:** [03_Aggregates](./03_Aggregates.md), ADR-008

---

## 1. Objetivo e Escopo

Este documento é o **catálogo canónico** de eventos de domínio do CogniLearn OS:

- Envelope e metadados (`DomainEventEnvelope`)
- Todos os eventos por bounded context
- Payloads TypeScript versionados (`schemaVersion`)
- Contratos do event bus (`InProcessEventBus`)
- Garantias de entrega, idempotência e evolução

**Naming:** eventos no **passado** — `SessionStarted`, nunca `StartSession`.

---

## 2. Envelope (Published Language)

```typescript
// packages/shared/src/events/domain-event-envelope.ts

export interface DomainEventEnvelope<TPayload = unknown> {
  readonly eventId: EventId;
  readonly eventType: string;
  readonly occurredAt: string;              // ISO-8601 UTC
  readonly aggregateId: string;
  readonly aggregateType: AggregateType;
  readonly payload: TPayload;
  readonly schemaVersion: number;
  readonly correlationId?: string;
  readonly causationId?: EventId;
  readonly metadata?: EventMetadata;
}

export interface EventMetadata {
  readonly sourceContext: string;
  readonly appVersion?: string;
  readonly learnerId?: LearnerId;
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
  | 'DigitalTwinProjection'
  | 'LlmInference'
  | 'RetrievalQuery';
```

### 2.1 Factory de Envelope

```typescript
export function createEnvelope<T>(params: {
  eventType: string;
  aggregateId: string;
  aggregateType: AggregateType;
  payload: T;
  schemaVersion: number;
  correlationId?: string;
  causationId?: EventId;
}): DomainEventEnvelope<T> {
  return {
    eventId: crypto.randomUUID() as EventId,
    eventType: params.eventType,
    occurredAt: new Date().toISOString(),
    aggregateId: params.aggregateId,
    aggregateType: params.aggregateType,
    payload: params.payload,
    schemaVersion: params.schemaVersion,
    correlationId: params.correlationId,
    causationId: params.causationId,
    metadata: { sourceContext: inferContext(params.aggregateType) },
  };
}
```

---

## 3. Event Bus Contract

```typescript
// packages/shared/src/events/event-bus.ts

export type EventHandler<T = unknown> = (
  envelope: DomainEventEnvelope<T>,
) => Promise<void> | void;

export interface IEventBus {
  publish(envelope: DomainEventEnvelope): Promise<void>;
  publishAll(envelopes: readonly DomainEventEnvelope[]): Promise<void>;
  subscribe<T>(eventType: string, handler: EventHandler<T>): Unsubscribe;
  subscribeAll(handler: EventHandler): Unsubscribe;
}

export type Unsubscribe = () => void;
```

### 3.1 InProcessEventBus (MVP)

```typescript
export class InProcessEventBus implements IEventBus {
  private handlers = new Map<string, EventHandler[]>();
  private globalHandlers: EventHandler[] = [];
  private processedIds = new Set<string>();  // idempotência curta

  async publish(envelope: DomainEventEnvelope): Promise<void> {
    const typeHandlers = this.handlers.get(envelope.eventType) ?? [];
    const all = [...typeHandlers, ...this.globalHandlers];
    for (const h of all) {
      if (this.processedIds.has(envelope.eventId)) continue;
      await h(envelope);
    }
    this.processedIds.add(envelope.eventId);
  }

  subscribe<T>(eventType: string, handler: EventHandler<T>): Unsubscribe {
    const list = this.handlers.get(eventType) ?? [];
    list.push(handler as EventHandler);
    this.handlers.set(eventType, list);
    return () => {
      const idx = list.indexOf(handler as EventHandler);
      if (idx >= 0) list.splice(idx, 1);
    };
  }

  subscribeAll(handler: EventHandler): Unsubscribe {
    this.globalHandlers.push(handler);
    return () => {
      const idx = this.globalHandlers.indexOf(handler);
      if (idx >= 0) this.globalHandlers.splice(idx, 1);
    };
  }

  async publishAll(envelopes: readonly DomainEventEnvelope[]): Promise<void> {
    for (const e of envelopes) {
      await this.publish(e);
    }
  }
}
```

### 3.2 Garantias MVP

| Garantia | Valor |
|----------|-------|
| Entrega | At-least-once (síncrona, mesmo processo) |
| Ordenação | Por agregado: FIFO no publishAll |
| Idempotência | Handlers devem usar `eventId` |
| Persistência | Eventos persistidos via analytics + opcional outbox |
| Broker externo | Não no MVP |

---

## 4. learning-engine — Eventos

| Evento | schemaVersion | Aggregate | Subscribers |
|--------|---------------|-----------|-------------|
| `SessionStarted` | 1 | LearningSession | analytics, planner (opcional) |
| `SessionPaused` | 1 | LearningSession | analytics |
| `SessionResumed` | 1 | LearningSession | analytics |
| `SessionPhaseChanged` | 1 | LearningSession | analytics |
| `AttemptRecorded` | 1 | LearningSession | memory, analytics |
| `SessionCompleted` | 1 | LearningSession | memory, analytics, digital-twin |
| `SessionAborted` | 1 | LearningSession | analytics |

### 4.1 SessionStarted

```typescript
export interface SessionStartedPayload {
  readonly sessionId: SessionId;
  readonly learnerId: LearnerId;
  readonly packId: PackId;
  readonly planId: PlanId | null;
  readonly timeBudgetMin: number;
  readonly locale: string;
  readonly startedAt: string;
  readonly deviceId: string | null;
}
// schemaVersion: 1
```

### 4.2 AttemptRecorded

```typescript
export interface AttemptRecordedPayload {
  readonly attemptId: AttemptId;
  readonly sessionId: SessionId;
  readonly activityId: ActivityId;
  readonly learnerId: LearnerId;
  readonly conceptId: ConceptId;
  readonly packId: PackId;
  readonly outcome: AttemptOutcome;
  readonly score: number;
  readonly phase: PhaseType;
  readonly responseDurationMs: number;
  readonly hintsConsumed: number;
  readonly recordedAt: string;
}
// schemaVersion: 1
```

### 4.3 SessionCompleted

```typescript
export interface SessionCompletedPayload {
  readonly sessionId: SessionId;
  readonly learnerId: LearnerId;
  readonly packId: PackId;
  readonly totalDurationMs: number;
  readonly activeDurationMs: number;
  readonly attemptCount: number;
  readonly correctCount: number;
  readonly phasesCompleted: readonly PhaseType[];
  readonly sessionScore: number;
  readonly completedAt: string;
}
// schemaVersion: 1
```

### 4.4 SessionPhaseChanged

```typescript
export interface SessionPhaseChangedPayload {
  readonly sessionId: SessionId;
  readonly previousPhase: PhaseType;
  readonly newPhase: PhaseType;
  readonly changedAt: string;
}
```

### 4.5 SessionAborted

```typescript
export interface SessionAbortedPayload {
  readonly sessionId: SessionId;
  readonly learnerId: LearnerId;
  readonly reason: AbortReason;
  readonly abortedAt: string;
  readonly lastPhase: PhaseType;
}
```

---

## 5. memory-engine — Eventos

| Evento | schemaVersion | Subscribers |
|--------|---------------|-------------|
| `MasteryUpdated` | 1 | digital-twin, analytics |
| `MemoryConsolidated` | 1 | digital-twin, analytics |
| `EpisodicMemoryRecorded` | 1 | analytics |
| `ProceduralPatternDetected` | 1 | digital-twin, analytics |
| `MasteryDecayed` | 1 | digital-twin, planner |

### 5.1 MasteryUpdated

```typescript
export interface MasteryUpdatedPayload {
  readonly learnerId: LearnerId;
  readonly conceptId: ConceptId;
  readonly packId: PackId;
  readonly previousScore: number;
  readonly newScore: number;
  readonly delta: number;
  readonly trigger: 'attempt' | 'consolidation' | 'decay' | 'manual';
  readonly attemptId: AttemptId | null;
  readonly updatedAt: string;
}
// schemaVersion: 1
```

### 5.2 MemoryConsolidated

```typescript
export interface MemoryConsolidatedPayload {
  readonly learnerId: LearnerId;
  readonly episodeCount: number;
  readonly semanticFactsCreated: number;
  readonly consolidatedAt: string;
}
```

### 5.3 EpisodicMemoryRecorded

```typescript
export interface EpisodicMemoryRecordedPayload {
  readonly episodeId: EpisodeId;
  readonly learnerId: LearnerId;
  readonly sessionId: SessionId;
  readonly conceptIds: readonly ConceptId[];
  readonly importance: number;
  readonly recordedAt: string;
}
```

### 5.4 ProceduralPatternDetected

```typescript
export interface ProceduralPatternDetectedPayload {
  readonly learnerId: LearnerId;
  readonly conceptId: ConceptId;
  readonly patternType: ProceduralPatternType;
  readonly occurrences: number;
  readonly detectedAt: string;
}
```

### 5.5 MasteryDecayed

```typescript
export interface MasteryDecayedPayload {
  readonly learnerId: LearnerId;
  readonly conceptId: ConceptId;
  readonly previousScore: number;
  readonly newScore: number;
  readonly daysSinceReview: number;
  readonly decayedAt: string;
}
```

---

## 6. planner-engine — Eventos

| Evento | schemaVersion | Subscribers |
|--------|---------------|-------------|
| `StudyPlanGenerated` | 1 | analytics |
| `StudyPlanActivated` | 1 | learning (opcional), analytics |
| `StudyPlanSuperseded` | 1 | analytics |
| `GoalProgressUpdated` | 1 | digital-twin, analytics |

### 6.1 StudyPlanGenerated

```typescript
export interface StudyPlanGeneratedPayload {
  readonly planId: PlanId;
  readonly learnerId: LearnerId;
  readonly packId: PackId;
  readonly slotCount: number;
  readonly timeBudgetMin: number;
  readonly validUntil: string;
  readonly algorithmVersion: string;
  readonly generatedAt: string;
}
```

### 6.2 GoalProgressUpdated

```typescript
export interface GoalProgressUpdatedPayload {
  readonly goalId: GoalId;
  readonly learnerId: LearnerId;
  readonly previousProgress: number;
  readonly newProgress: number;
  readonly status: GoalStatus;
  readonly updatedAt: string;
}
```

---

## 7. content-engine — Eventos

| Evento | Subscribers |
|--------|-------------|
| `PackImportStarted` | analytics |
| `PackImported` | rag-engine, analytics |
| `PackImportFailed` | analytics |
| `PackDeprecated` | rag-engine, analytics |

### 7.1 PackImported

```typescript
export interface PackImportedPayload {
  readonly packId: PackId;
  readonly slug: string;
  readonly version: string;
  readonly conceptCount: number;
  readonly documentCount: number;
  readonly embeddingsHash: string;
  readonly importedAt: string;
}
// schemaVersion: 1
```

### 7.2 PackImportFailed

```typescript
export interface PackImportFailedPayload {
  readonly packId: PackId | null;
  readonly reason: string;
  readonly failedAt: string;
}
```

---

## 8. rag-engine — Eventos

| Evento | Subscribers |
|--------|-------------|
| `CorpusIndexStarted` | analytics |
| `CorpusIndexed` | analytics |
| `CorpusIndexFailed` | analytics |
| `RetrievalPerformed` | analytics |

### 8.1 CorpusIndexed

```typescript
export interface CorpusIndexedPayload {
  readonly corpusId: CorpusId;
  readonly packId: PackId;
  readonly packVersion: string;
  readonly chunkCount: number;
  readonly vectorDimensions: number;
  readonly indexedAt: string;
}
```

### 8.2 RetrievalPerformed

```typescript
export interface RetrievalPerformedPayload {
  readonly queryId: QueryId;
  readonly corpusId: CorpusId;
  readonly queryHash: string;
  readonly chunkIds: readonly ChunkId[];
  readonly topScore: number;
  readonly latencyMs: number;
  readonly performedAt: string;
}
```

---

## 9. examiner-engine — Eventos

| Evento | Subscribers |
|--------|-------------|
| `AssessmentCreated` | analytics |
| `AssessmentEvaluated` | analytics, memory (summative) |

### 9.1 AssessmentEvaluated

```typescript
export interface AssessmentEvaluatedPayload {
  readonly assessmentId: AssessmentId;
  readonly sessionId: SessionId | null;
  readonly learnerId: LearnerId;
  readonly totalScore: number;
  readonly maxScore: number;
  readonly questionCount: number;
  readonly mode: AssessmentMode;
  readonly evaluatedAt: string;
}
```

---

## 10. reflection-engine — Eventos

| Evento | Subscribers |
|--------|-------------|
| `ReflectionEntryAdded` | memory (port), analytics |

```typescript
export interface ReflectionEntryAddedPayload {
  readonly entryId: ReflectionEntryId;
  readonly journalId: JournalId;
  readonly learnerId: LearnerId;
  readonly sessionId: SessionId | null;
  readonly selfRating: number | null;
  readonly recordedAt: string;
}
```

---

## 11. llm-runtime — Eventos

| Evento | Subscribers |
|--------|-------------|
| `InferenceStarted` | analytics |
| `InferenceCompleted` | analytics |
| `InferenceFailed` | analytics |

```typescript
export interface InferenceCompletedPayload {
  readonly requestId: string;
  readonly modelId: string;
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly latencyMs: number;
  readonly completedAt: string;
}
```

---

## 12. digital-twin — Eventos (projeção)

| Evento | Subscribers |
|--------|-------------|
| `TwinProfileProjected` | analytics (debug) |

```typescript
export interface TwinProfileProjectedPayload {
  readonly learnerId: LearnerId;
  readonly version: number;
  readonly triggeringEventType: string;
  readonly projectedAt: string;
}
```

---

## 13. analytics-engine — Consumo Universal

Todos os eventos acima são também convertidos em `AnalyticsFact`:

```typescript
export interface AnalyticsEventEnvelope extends DomainEventEnvelope {
  readonly payload: unknown;
  readonly normalizedDimensions: Record<string, string>;
  readonly normalizedMetrics: Record<string, number>;
}
```

---

## 14. Fluxos de Sequência

### 14.1 Attempt → Mastery → Twin

```mermaid
sequenceDiagram
    participant LE as learning-engine
    participant Bus
    participant MEM as memory-engine
    participant DT as digital-twin
    participant AN as analytics

    LE->>Bus: AttemptRecorded v1
    Bus->>MEM: UpdateMasteryHandler
    MEM->>Bus: MasteryUpdated v1
    Bus->>DT: TwinProjector
    Bus->>AN: AppendFactHandler
    MEM->>AN: AppendFactHandler
```

### 14.2 Pack Import → Index

```mermaid
sequenceDiagram
    participant CE as content-engine
    participant Bus
    participant RAG as rag-engine
    participant AN as analytics

    CE->>Bus: PackImported v1
    Bus->>RAG: IndexPackHandler
    RAG->>RAG: build corpus
    RAG->>Bus: CorpusIndexed v1
    Bus->>AN: append
```

---

## 15. Versionamento e Evolução

### 15.1 Política

| Mudança | Acção |
|---------|-------|
| Campo opcional novo | `schemaVersion` igual; handlers ignoram |
| Campo obrigatório novo | `schemaVersion++`; dual-write período transição |
| Renomear campo | Novo version; mapper v1→v2 |
| Remover campo | `schemaVersion++`; handlers v1 deprecated |

### 15.2 Exemplo Dual Handler

```typescript
bus.subscribe('AttemptRecorded', async (envelope) => {
  const payload =
    envelope.schemaVersion === 1
      ? envelope.payload as AttemptRecordedPayload
      : mapAttemptRecordedV2ToV1(envelope.payload as AttemptRecordedPayloadV2);
  await masteryHandler.handle(payload);
});
```

---

## 16. Matriz Publisher × Subscriber

| Evento | Pub | Sub |
|--------|-----|-----|
| SessionStarted | LE | AN |
| AttemptRecorded | LE | MEM, AN |
| SessionCompleted | LE | MEM, AN, DT |
| MasteryUpdated | MEM | DT, AN |
| PackImported | CE | RAG, AN |
| CorpusIndexed | RAG | AN |
| RetrievalPerformed | RAG | AN |
| InferenceCompleted | LLM | AN |
| StudyPlanGenerated | PL | AN |
| AssessmentEvaluated | EX | AN, MEM |

*LE=learning, MEM=memory, DT=digital-twin, AN=analytics, CE=content, RAG=rag, PL=planner, EX=examiner, LLM=llm-runtime*

---

## 17. Registo de Handlers (Bootstrap)

```typescript
// packages/app/src/bootstrap/event-handlers.ts

export function registerEventHandlers(bus: IEventBus, deps: HandlerDeps): void {
  bus.subscribe('AttemptRecorded', (e) =>
    deps.updateMasteryHandler.handle(e as DomainEventEnvelope<AttemptRecordedPayload>));
  bus.subscribe('MasteryUpdated', (e) =>
    deps.twinProjector.handle(e as DomainEventEnvelope<MasteryUpdatedPayload>));
  bus.subscribe('PackImported', (e) =>
    deps.indexPackHandler.handle(e as DomainEventEnvelope<PackImportedPayload>));
  bus.subscribeAll((e) => deps.analyticsAppender.handle(e));
}
```

---

## 18. Outbox Pattern (opcional M02)

```typescript
export interface OutboxEntry {
  readonly id: string;
  readonly envelope: DomainEventEnvelope;
  readonly published: boolean;
  readonly createdAt: Date;
}
```

Para garantir persistência + publicação atómica quando SQLite commit e bus divergem.

---

## 19. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M01-04-01 | Envelope com 8 campos obrigatórios documentados |
| AC-M01-04-02 | ≥25 tipos de evento com payload TS |
| AC-M01-04-03 | InProcessEventBus com subscribe/publish |
| AC-M01-04-04 | Fluxo Attempt→Mastery→Twin em diagrama |
| AC-M01-04-05 | Política schemaVersion documentada |
| AC-M01-04-06 | Matriz publisher×subscriber completa |
| AC-M01-04-07 | Idempotência via eventId especificada |
| AC-M01-04-08 | PackImported dispara indexação RAG |
| AC-M01-04-09 | InferenceCompleted para llm-runtime |
| AC-M01-04-10 | Bootstrap handlers exemplo |

---

## 20. Referências

- [03_Aggregates.md](./03_Aggregates.md)
- [08_ADRs.md](../../CogniLearnOS_Part2_Architecture/08_ADRs.md) — ADR-008
- Part 9 [07_Event_Model.md](../../CogniLearnOS_Part9_Analytics_Engine/07_Event_Model.md)

---

*Anterior:* [03_Aggregates](./03_Aggregates.md) · *Próximo:* [05_Bounded_Contexts](./05_Bounded_Contexts.md)
