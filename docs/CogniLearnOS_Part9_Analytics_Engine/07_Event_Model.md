# Event Model — Catálogo Completo

## Objetivo

Documentar **todos os tipos de evento** ingeridos pelo Analytics Engine: schemas TypeScript, publishers, campos obrigatórios, versionamento e regras de processamento.

## Envelope Padrão

Todos os eventos seguem o contrato partilhado (Parte 2 — DDD):

```typescript
// packages/shared/src/events/domain-event-envelope.ts

export interface DomainEventEnvelope<TPayload = unknown> {
  /** UUID v4 — chave de idempotência */
  eventId: string;
  /** Nome canónico PascalCase */
  eventType: AnalyticsEventType;
  /** ISO-8601 UTC */
  occurredAt: string;
  /** ID do agregado que originou o evento */
  aggregateId: string;
  /** Tipo do agregado */
  aggregateType: AggregateType;
  /** Payload tipado por eventType */
  payload: TPayload;
  /** Versão do schema do payload — incrementar em breaking changes */
  schemaVersion: number;
  /** Metadados opcionais */
  meta?: {
    correlationId?: string;
    causationId?: string;
    deviceId?: string;
  };
}

export type AggregateType =
  | 'LearningSession'
  | 'Attempt'
  | 'MasteryRecord'
  | 'LearnerMemory'
  | 'KnowledgePack'
  | 'RetrievalQuery'
  | 'InferenceJob'
  | 'Review'
  | 'Reflection'
  | 'LearnerProfile';
```

## Persistência — analytics_events

```sql
CREATE TABLE analytics_events (
  id TEXT PRIMARY KEY,           -- = eventId
  learner_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  aggregate_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  schema_version INTEGER NOT NULL,
  occurred_at TEXT NOT NULL,
  ingested_at TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'processed',
  meta_json TEXT
);

CREATE INDEX idx_analytics_events_learner_type
  ON analytics_events(learner_id, event_type, occurred_at);
```

## Catálogo de Eventos

### Eventos de Aprendizagem (learning-engine)

#### SessionStarted

| Atributo | Valor |
|----------|-------|
| Publisher | `learning-engine` |
| aggregateType | `LearningSession` |
| schemaVersion | 1 |

```typescript
interface SessionStartedPayload {
  learnerId: string;
  sessionId: string;
  packId: string;
  planId?: string;
  activityCount: number;
  startedAt: string;
  sessionMode: 'lesson' | 'practice' | 'review' | 'mixed';
}
```

**Processamento analytics:** incrementar contador de sessões iniciadas; não afecta KPIs finais.

---

#### SessionCompleted

| Atributo | Valor |
|----------|-------|
| Publisher | `learning-engine` |
| schemaVersion | 1 |

```typescript
interface SessionCompletedPayload {
  learnerId: string;
  sessionId: string;
  packId: string;
  startedAt: string;
  endedAt: string;
  activeDurationMin: number;
  totalDurationMin: number;
  pauseCount: number;
  activitiesCompleted: number;
  activitiesTotal: number;
  score: number;           // 0-1 média ponderada
  correctAttempts: number;
  totalAttempts: number;
}
```

**Processamento:** study time, streak, accuracy, sessions KPI; trigger recálculo confidence parcial.

---

#### SessionAborted

```typescript
interface SessionAbortedPayload {
  learnerId: string;
  sessionId: string;
  packId: string;
  activeDurationMin: number;
  abortReason: 'user_exit' | 'error' | 'timeout';
  completedActivities: number;
}
```

**Processamento:** study time se `activeDurationMin ≥ 5`; não conta para streak se abort precoce.

---

#### AttemptRecorded

```typescript
type AttemptOutcome = 'correct' | 'incorrect' | 'partial' | 'skipped';

interface AttemptRecordedPayload {
  learnerId: string;
  sessionId: string;
  attemptId: string;
  conceptId: string;
  packId: string;
  exerciseId: string;
  exerciseType: 'multiple_choice' | 'fill_blank' | 'free_text' | 'ordering';
  outcome: AttemptOutcome;
  score: number;           // 0-1
  responseTimeMs: number;
  hintUsed: boolean;
  attemptNumber: number;   // 1-based na mesma actividade
  occurredAt: string;
}
```

**Processamento:** accuracy, confidence (consistency, speed), mastery timeline indirecta.

---

### Eventos de Memória (memory-engine)

#### MasteryUpdated

```typescript
interface MasteryUpdatedPayload {
  learnerId: string;
  conceptId: string;
  packId: string;
  newScore: number;
  previousScore: number;
  attemptId?: string;
  sessionId?: string;
  algorithm: 'bkt_simplified' | 'sm2_adjusted';
}
```

**Processamento:** mastery_timeline, KPIs de mastery, gaps, milestones internos.

---

#### MemoryConsolidated

```typescript
interface MemoryConsolidatedPayload {
  learnerId: string;
  consolidationId: string;
  episodesProcessed: number;
  memoriesCreated: number;
  memoriesMerged: number;
  memoriesArchived: number;
  durationMs: number;
}
```

**Processamento:** métricas operacionais; não afecta KPIs pedagógicos directamente.

---

#### ReviewCompleted

```typescript
interface ReviewCompletedPayload {
  learnerId: string;
  reviewId: string;
  conceptId: string;
  packId: string;
  scheduledAt: string;
  completedAt: string;
  quality: number;
  preMastery: number;
  postMastery: number;
  intervalDays: number;
  nextReviewAt: string;
}
```

**Processamento:** retention curves, KPI-RETENTION-RATE.

---

### Eventos de Conteúdo (content-engine)

#### PackImported

```typescript
interface PackImportedPayload {
  learnerId: string;
  packId: string;
  packTitle: string;
  version: string;
  conceptCount: number;
  lessonCount: number;
  sizeBytes: number;
  importDurationMs: number;
  source: 'bundled' | 'file_picker';
}
```

**Processamento:** baseline de mastery para novos conceitos; evento de onboarding analytics.

---

#### PackRemoved

```typescript
interface PackRemovedPayload {
  learnerId: string;
  packId: string;
  removedAt: string;
}
```

**Processamento:** arquivar séries de mastery do pack; não apagar histórico.

---

### Eventos de RAG (rag-engine)

#### RetrievalPerformed

```typescript
interface RetrievalPerformedPayload {
  learnerId: string;
  sessionId?: string;
  queryHash: string;       // SHA-256 do query — sem texto raw
  packId: string;
  chunkIds: string[];
  topK: number;
  latencyMs: number;
  similarityScores: number[];
}
```

**Processamento:** métricas de performance RAG; **não** expor query text (privacidade).

---

### Eventos de LLM (llm-runtime)

#### InferenceCompleted

```typescript
interface InferenceCompletedPayload {
  learnerId?: string;
  sessionId?: string;
  agentRole: 'teacher' | 'examiner' | 'reflection' | 'planner' | 'memory' | 'motivation';
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  modelId: string;
  temperature: number;
  success: boolean;
  errorCode?: string;
}
```

**Processamento:** benchmarks internos; dashboard dev opcional.

---

### Eventos de Reflection

#### ReflectionSubmitted

```typescript
interface ReflectionSubmittedPayload {
  learnerId: string;
  sessionId: string;
  reflectionId: string;
  confidenceRating: number;  // 1-5
  difficultyRating: number;  // 1-5
  enjoymentRating: number;   // 1-5
  freeTextLength: number;    // chars — sem conteúdo no analytics
  highlights: string[];      // conceptIds
}
```

**Processamento:** KPI-CONFIDENCE-INDEX (self-rating component).

---

### Eventos Internos Analytics

Gerados pelo próprio analytics-engine:

```typescript
type InternalAnalyticsEventType =
  | 'StreakMilestoneReached'
  | 'ConceptMastered'
  | 'MasteryRegression'
  | 'RetentionRiskDetected'
  | 'AnalyticsRebuildCompleted';
```

#### StreakMilestoneReached

```typescript
interface StreakMilestoneReachedPayload {
  learnerId: string;
  milestone: number;
  currentStreak: number;
  reachedAt: string;
}
```

## Tabela Resumo

| eventType | Publisher | KPIs afectados |
|-----------|-----------|----------------|
| SessionStarted | learning | — |
| SessionCompleted | learning | Study time, Streak, Sessions, Accuracy |
| SessionAborted | learning | Study time (condicional) |
| AttemptRecorded | learning | Accuracy, Confidence |
| MasteryUpdated | memory | Mastery*, Gaps |
| ReviewCompleted | memory | Retention |
| MemoryConsolidated | memory | — |
| PackImported | content | Baseline |
| PackRemoved | content | — |
| RetrievalPerformed | rag | Perf (dev) |
| InferenceCompleted | llm | Perf (dev) |
| ReflectionSubmitted | reflection | Confidence |

## Versionamento de Schema

| Mudança | Acção |
|---------|-------|
| Campo opcional novo | Mesma `schemaVersion`; handlers ignoram se ausente |
| Campo obrigatório novo | `schemaVersion++`; handler dual temporário |
| Semântica alterada | Novo `eventType` ou major version |
| Rename campo | Mapper no handler antigo |

```typescript
function handleMasteryUpdated(envelope: DomainEventEnvelope) {
  switch (envelope.schemaVersion) {
    case 1:
      return processV1(envelope.payload as MasteryUpdatedPayload);
  default:
      logger.warn(`Unknown schema ${envelope.schemaVersion}`);
      return persistRawOnly(envelope);
  }
}
```

## Idempotência

```typescript
async function ingestEvent(envelope: DomainEventEnvelope): Promise<void> {
  const exists = await processedEventRepo.exists(envelope.eventId);
  if (exists) return;

  await db.transaction(async (tx) => {
    await analyticsEventRepo.insert(envelope, tx);
    await processEventHandlers(envelope, tx);
    await processedEventRepo.mark(envelope.eventId, tx);
  });
}
```

## Eventos NÃO ingeridos

| Dado | Razão |
|------|-------|
| Texto livre de respostas | Privacidade |
| Conteúdo de prompts LLM | Privacidade + volume |
| Queries RAG em plain text | Apenas `queryHash` |
| Credenciais / tokens | Segurança |

## Testes

| Teste | Verificação |
|-------|-------------|
| Unit | Cada schema valida com Zod |
| Unit | Replay eventId não duplica |
| Integration | Fluxo sessão emite 5+ event types |
| Contract | Publishers respeitam envelope |

## Referências

- DDD events: Parte 2 — `04_DDD.md`
- Privacidade: [08_Privacy.md](./08_Privacy.md)
- API: [10_Analytics_API.md](./10_Analytics_API.md)
