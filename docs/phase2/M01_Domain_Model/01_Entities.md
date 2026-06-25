# M01 — Entidades de Domínio

> **Documento:** 01_Entities.md · **Módulo:** M01 Domain Model  
> **Versão:** 1.0.0 · **Dependências:** [00_README](./00_README.md), Fase 1 [04_DDD](../../CogniLearnOS_Part2_Architecture/04_DDD.md)

---

## 1. Objetivo e Escopo

Este documento especifica **todas as entidades de domínio** do CogniLearn OS com:

- Interfaces TypeScript completas (campos, tipos, opcionalidade)
- Invariantes por entidade (`INV-{ENTITY}-{nn}`)
- Diagramas de ciclo de vida (state machines onde aplicável)
- Relação entidade ↔ agregado ↔ bounded context
- Factories, mutações permitidas e eventos emitidos

**Entidade (DDD):** objecto com identidade persistente que pode mutar ao longo do tempo, protegido por invariantes do agregado raiz.

**Fora de escopo:** Value objects ([02_Value_Objects.md](./02_Value_Objects.md)), fronteiras de agregados ([03_Aggregates.md](./03_Aggregates.md)).

---

## 2. Convenções Transversais

### 2.1 Interface Base

```typescript
// packages/shared/src/domain/entity.ts

export interface Entity<TId> {
  readonly id: TId;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface AuditableEntity<TId> extends Entity<TId> {
  readonly version: number;           // optimistic locking
}
```

### 2.2 Padrão de Implementação

```typescript
// Exemplo: entidade com factory privada
export class Attempt implements Entity<AttemptId> {
  private constructor(
    public readonly id: AttemptId,
    public readonly sessionId: SessionId,
  public readonly activityId: ActivityId,
    private readonly _payload: AttemptPayload,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  static record(params: RecordAttemptParams): Attempt {
    // validação + criação imutável
  }

  get payload(): Readonly<AttemptPayload> {
    return this._payload;
  }
}
```

### 2.3 Prefixos de Invariante

| Prefixo | Âmbito |
|---------|--------|
| `INV-LS-*` | LearningSession e filhas |
| `INV-ACT-*` | Activity |
| `INV-ATT-*` | Attempt |
| `INV-LM-*` | LearnerMemory |
| `INV-MR-*` | MasteryRecord |
| `INV-KP-*` | KnowledgePack |
| `INV-AS-*` | Assessment |

---

## 3. learning-engine {#learning-engine}

### 3.1 Visão Geral

| Entidade | Agregado | Mutável | Identificador |
|----------|----------|---------|---------------|
| `LearningSession` | Raiz | Sim | `SessionId` |
| `Activity` | Filha | Parcial | `ActivityId` |
| `Attempt` | Filha | **Não** (append-only) | `AttemptId` |
| `SessionPhase` | Filha (VO-like) | Sim | `PhaseType` + ordem |

```mermaid
erDiagram
    LearningSession ||--o{ Activity : contains
    LearningSession ||--o{ Attempt : records
    LearningSession ||--o{ SessionPhase : tracks
    Activity ||--o{ Attempt : receives
```

### 3.2 LearningSession

**Responsabilidade:** Orquestrar o ciclo de vida pedagógico de uma unidade de estudo contígua.

```typescript
// packages/learning-engine/src/domain/entities/learning-session.ts

import type {
  LearnerId,
  SessionId,
  PackId,
  PlanId,
} from '@cognilearn/shared/domain/ids';
import type { SessionStatus } from '../value-objects/session-status';
import type { SessionPhase } from './session-phase';
import type { Activity } from './activity';
import type { Attempt } from './attempt';
import type { Duration } from '@cognilearn/shared/domain/duration';

export interface LearningSessionProps {
  readonly id: SessionId;
  readonly learnerId: LearnerId;
  readonly packId: PackId;
  readonly planId: PlanId | null;
  readonly status: SessionStatus;
  readonly currentPhase: SessionPhase;
  readonly activities: ReadonlyMap<ActivityId, Activity>;
  readonly attempts: readonly Attempt[];
  readonly startedAt: Date | null;
  readonly pausedAt: Date | null;
  readonly completedAt: Date | null;
  readonly totalActiveDuration: Duration;
  readonly metadata: SessionMetadata;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface SessionMetadata {
  readonly timeBudgetMin: number;
  readonly deviceId: string | null;
  readonly appVersion: string;
  readonly locale: string;              // BCP-47, ex: pt-BR
  readonly abortReason: AbortReason | null;
}

export type AbortReason =
  | 'user_exit'
  | 'timeout'
  | 'error'
  | 'connectivity';                    // reservado offline-first

export interface LearningSession extends AuditableEntity<SessionId> {
  readonly learnerId: LearnerId;
  readonly packId: PackId;
  readonly planId: PlanId | null;
  readonly status: SessionStatus;
  readonly currentPhase: SessionPhase;
  readonly activities: ReadonlyMap<ActivityId, Activity>;
  readonly attempts: readonly Attempt[];
  readonly startedAt: Date | null;
  readonly pausedAt: Date | null;
  readonly completedAt: Date | null;
  readonly totalActiveDuration: Duration;
  readonly metadata: SessionMetadata;

  /** Domínio: transições validadas */
  start(at: Date): DomainResult<LearningSession>;
  pause(at: Date): DomainResult<LearningSession>;
  resume(at: Date): DomainResult<LearningSession>;
  advancePhase(next: SessionPhase, at: Date): DomainResult<LearningSession>;
  recordAttempt(attempt: Attempt): DomainResult<LearningSession>;
  complete(at: Date): DomainResult<LearningSession>;
  abort(reason: AbortReason, at: Date): DomainResult<LearningSession>;
}
```

#### Invariantes LearningSession

| ID | Regra | Violação |
|----|-------|----------|
| INV-LS-01 | Apenas um estado terminal (`Completed` \| `Aborted`) | `DomainError.sessionAlreadyTerminal` |
| INV-LS-02 | `recordAttempt` só em `Active` | `DomainError.sessionNotActive` |
| INV-LS-03 | Tentativas são append-only; sem remoção | `DomainError.immutableAttempt` |
| INV-LS-04 | `packId` imutável após criação | `DomainError.packImmutable` |
| INV-LS-05 | `completedAt >= startedAt` quando ambos definidos | `DomainError.invalidTimeline` |
| INV-LS-06 | Actividade actual deve pertencer ao `packId` da sessão | `DomainError.activityPackMismatch` |
| INV-LS-07 | Transições de fase seguem ordem pedagógica configurável | `DomainError.invalidPhaseTransition` |

#### Ciclo de Vida

```mermaid
stateDiagram-v2
    [*] --> Idle: create
    Idle --> Active: start
    Active --> Active: recordAttempt / advancePhase
    Active --> Paused: pause
    Paused --> Active: resume
    Active --> Completed: complete
    Active --> Aborted: abort
    Paused --> Aborted: abort
    Completed --> [*]
    Aborted --> [*]
```

#### Eventos Emitidos

| Transição | Evento |
|-----------|--------|
| `start` | `SessionStarted` |
| `recordAttempt` | `AttemptRecorded` |
| `advancePhase` | `SessionPhaseChanged` |
| `complete` | `SessionCompleted` |
| `abort` | `SessionAborted` |
| `pause` / `resume` | `SessionPaused` / `SessionResumed` |

### 3.3 Activity

**Responsabilidade:** Unidade pedagógica única (exercício, leitura, reflexão) dentro de uma sessão.

```typescript
// packages/learning-engine/src/domain/entities/activity.ts

import type { ActivityId, ConceptId } from '@cognilearn/shared/domain/ids';
import type { ActivityType } from '../value-objects/activity-type';
import type { DifficultyScore } from '../value-objects/difficulty-score';
import type { ActivityContent } from '../value-objects/activity-content';

export interface ActivityProps {
  readonly id: ActivityId;
  readonly sessionId: SessionId;
  readonly sequenceIndex: number;
  readonly type: ActivityType;
  readonly conceptIds: readonly ConceptId[];
  readonly targetDifficulty: DifficultyScore;
  readonly content: ActivityContent;
  readonly phase: PhaseType;
  readonly status: ActivityStatus;
  readonly maxAttempts: number;
  readonly hintsUsed: number;
  readonly startedAt: Date | null;
  readonly completedAt: Date | null;
}

export type ActivityStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'skipped';

export type PhaseType =
  | 'planning'
  | 'warmup'
  | 'lesson'
  | 'practice'
  | 'evaluation'
  | 'reflection'
  | 'memory_update';

export interface Activity extends Entity<ActivityId> {
  readonly sessionId: SessionId;
  readonly sequenceIndex: number;
  readonly type: ActivityType;
  readonly conceptIds: readonly ConceptId[];
  readonly targetDifficulty: DifficultyScore;
  readonly content: ActivityContent;
  readonly phase: PhaseType;
  readonly status: ActivityStatus;
  readonly maxAttempts: number;
  readonly hintsUsed: number;
  readonly startedAt: Date | null;
  readonly completedAt: Date | null;

  start(at: Date): DomainResult<Activity>;
  complete(at: Date): DomainResult<Activity>;
  skip(at: Date): DomainResult<Activity>;
  useHint(): DomainResult<Activity>;
}
```

#### Invariantes Activity

| ID | Regra |
|----|-------|
| INV-ACT-01 | `sequenceIndex >= 0` e único por sessão |
| INV-ACT-02 | `conceptIds.length >= 1` |
| INV-ACT-03 | `hintsUsed <= maxHints` (definido no content) |
| INV-ACT-04 | `completed` implica `startedAt != null` |
| INV-ACT-05 | `type` compatível com `phase` (tabela de compatibilidade) |

#### Tabela Compatibilidade type × phase

| Phase | Types permitidos |
|-------|------------------|
| warmup | `multiple_choice`, `fill_blank`, `true_false` |
| lesson | `reading`, `interactive_lesson`, `listening` |
| practice | todos os tipos de exercício |
| evaluation | sem hints; `multiple_choice`, `free_text`, `ordering` |
| reflection | `reflection_prompt`, `self_rating` |

### 3.4 Attempt

**Responsabilidade:** Registo imutável da resposta do aprendiz a uma actividade.

```typescript
// packages/learning-engine/src/domain/entities/attempt.ts

import type { AttemptId, ActivityId, SessionId, ConceptId } from '@cognilearn/shared/domain/ids';
import type { AttemptOutcome } from '../value-objects/attempt-outcome';
import type { Duration } from '@cognilearn/shared/domain/duration';

export interface AttemptPayload {
  readonly rawAnswer: string | string[] | Record<string, unknown>;
  readonly normalizedAnswer: string;
  readonly confidence: number | null;     // 0-1 self-reported
  readonly hintsConsumed: number;
  readonly phaseAtAttempt: PhaseType;
}

export interface AttemptEvaluation {
  readonly outcome: AttemptOutcome;
  readonly score: number;                 // 0-1
  readonly feedback: string | null;
  readonly rubricVersion: string | null;
  readonly evaluatedAt: Date;
  readonly evaluator: 'rule' | 'fuzzy' | 'llm' | 'manual';
}

export interface Attempt extends Entity<AttemptId> {
  readonly sessionId: SessionId;
  readonly activityId: ActivityId;
  readonly conceptId: ConceptId;          // primário para mastery
  readonly attemptNumber: number;       // 1-based por activity
  readonly payload: Readonly<AttemptPayload>;
  readonly evaluation: AttemptEvaluation | null;
  readonly responseDuration: Duration;
  readonly recordedAt: Date;

  /** Attempts são imutáveis após criação */
  withEvaluation(evaluation: AttemptEvaluation): Attempt;
}
```

#### Invariantes Attempt

| ID | Regra |
|----|-------|
| INV-ATT-01 | Imutável após `recordedAt` excepto attach de `evaluation` |
| INV-ATT-02 | `attemptNumber >= 1` |
| INV-ATT-03 | `evaluation.score ∈ [0, 1]` quando presente |
| INV-ATT-04 | `responseDuration >= 0` |
| INV-ATT-05 | Uma evaluation por attempt (idempotente) |

### 3.5 SessionPhase

```typescript
// packages/learning-engine/src/domain/entities/session-phase.ts

export interface SessionPhase {
  readonly type: PhaseType;
  readonly startedAt: Date | null;
  readonly completedAt: Date | null;
  readonly plannedDurationMin: number;
  readonly actualDurationMin: number;
  readonly activityCount: number;
  readonly completedActivityCount: number;
  readonly phaseWeight: number;           // peso para mastery delta
}
```

---

## 4. planner-engine {#planner-engine}

### 4.1 StudyPlan

```typescript
// packages/planner/src/domain/entities/study-plan.ts

import type { PlanId, LearnerId, PackId } from '@cognilearn/shared/domain/ids';

export interface StudyPlanProps {
  readonly id: PlanId;
  readonly learnerId: LearnerId;
  readonly packId: PackId;
  readonly status: PlanStatus;
  readonly slots: readonly ActivitySlot[];
  readonly goals: readonly GoalBinding[];
  readonly schedule: ScheduleWindow;
  readonly generatedAt: Date;
  readonly validUntil: Date;
  readonly algorithmVersion: string;
  readonly inputs: PlannerInputs;
}

export type PlanStatus =
  | 'draft'
  | 'active'
  | 'superseded'
  | 'expired';

export interface PlannerInputs {
  readonly timeBudgetMin: number;
  readonly masterySnapshotId: string;
  readonly twinVersion: number;
  readonly reviewQueueSize: number;
  readonly focusConceptIds: readonly ConceptId[];
}

export interface StudyPlan extends AuditableEntity<PlanId> {
  readonly learnerId: LearnerId;
  readonly packId: PackId;
  readonly status: PlanStatus;
  readonly slots: readonly ActivitySlot[];
  readonly goals: readonly GoalBinding[];
  readonly schedule: ScheduleWindow;
  readonly generatedAt: Date;
  readonly validUntil: Date;
  readonly algorithmVersion: string;
  readonly inputs: PlannerInputs;

  activate(at: Date): DomainResult<StudyPlan>;
  supersede(byPlanId: PlanId, at: Date): DomainResult<StudyPlan>;
  expire(at: Date): DomainResult<StudyPlan>;
}
```

#### Invariantes StudyPlan

| ID | Regra |
|----|-------|
| INV-SP-01 | Apenas um plano `active` por (learner, pack) |
| INV-SP-02 | `validUntil > generatedAt` |
| INV-SP-03 | `slots.length >= 1` para plano activo |
| INV-SP-04 | Soma `slot.estimatedMin <= timeBudgetMin * 1.1` (10% tolerância) |

### 4.2 ActivitySlot

```typescript
export interface ActivitySlot {
  readonly slotId: string;
  readonly sequence: number;
  readonly phase: PhaseType;
  readonly conceptIds: readonly ConceptId[];
  readonly activityType: ActivityType;
  readonly estimatedMin: number;
  readonly targetDifficulty: DifficultyScore;
  readonly priority: number;              // 0-100
  readonly source: SlotSource;
}

export type SlotSource =
  | 'curriculum'
  | 'review_queue'
  | 'weakness_remediation'
  | 'goal_alignment'
  | 'exploration';
```

### 4.3 LearningGoal

```typescript
export interface LearningGoal extends Entity<GoalId> {
  readonly learnerId: LearnerId;
  readonly packId: PackId;
  readonly title: string;
  readonly targetConceptIds: readonly ConceptId[];
  readonly targetMastery: MasteryLevel;
  readonly deadline: Date | null;
  readonly status: GoalStatus;
  readonly progress: number;              // 0-1
}

export type GoalStatus = 'active' | 'achieved' | 'abandoned' | 'paused';

export interface GoalBinding {
  readonly goalId: GoalId;
  readonly weight: number;
}
```

### 4.4 ScheduleWindow

```typescript
export interface ScheduleWindow {
  readonly preferredStartHour: number;    // 0-23
  readonly preferredEndHour: number;
  readonly daysOfWeek: readonly number[]; // 0=Dom .. 6=Sáb
  readonly sessionFrequencyPerWeek: number;
}
```

---

## 5. memory-engine {#memory-engine}

### 5.1 Diagrama de Composição

```mermaid
flowchart TB
    LM[LearnerMemory root]
    LM --> MR[MasteryRecord]
    LM --> EM[EpisodicMemory]
    LM --> PM[ProceduralMemory]
    LM --> SM[SemanticMemory]
```

### 5.2 LearnerMemory

```typescript
// packages/memory-engine/src/domain/entities/learner-memory.ts

export interface LearnerMemory extends AuditableEntity<LearnerId> {
  readonly masteryRecords: ReadonlyMap<ConceptId, MasteryRecord>;
  readonly episodicMemories: readonly EpisodicMemory[];
  readonly proceduralPatterns: readonly ProceduralMemory[];
  readonly semanticFacts: readonly SemanticMemory[];
  readonly lastConsolidatedAt: Date | null;

  applyAttempt(event: AttemptRecordedPayload): DomainResult<LearnerMemory>;
  consolidate(service: ConsolidationService): DomainResult<LearnerMemory>;
  getMastery(conceptId: ConceptId): MasteryRecord | null;
}
```

#### Invariantes LearnerMemory

| ID | Regra |
|----|-------|
| INV-LM-01 | Um `MasteryRecord` por (learner, conceptId) |
| INV-LM-02 | Consolidation não apaga episódios < 30 dias |
| INV-LM-03 | `masteryRecords` keys ⊆ conceitos do pack activo ou histórico |

### 5.3 MasteryRecord

```typescript
export interface MasteryRecord extends Entity<MasteryRecordId> {
  readonly learnerId: LearnerId;
  readonly conceptId: ConceptId;
  readonly packId: PackId;
  readonly level: MasteryLevel;
  readonly confidence: number;            // incerteza da estimativa
  readonly lastReviewedAt: Date;
  readonly nextReviewAt: Date;
  readonly reviewCount: number;
  readonly correctStreak: number;
  readonly incorrectStreak: number;
  readonly history: readonly MasterySnapshot[];

  applyDelta(delta: number, at: Date): DomainResult<MasteryRecord>;
}

export interface MasterySnapshot {
  readonly at: Date;
  readonly level: number;
  readonly trigger: 'attempt' | 'consolidation' | 'decay' | 'manual';
}
```

#### Invariantes MasteryRecord

| ID | Regra |
|----|-------|
| INV-MR-01 | `level.value ∈ [0, 1]` sempre |
| INV-MR-02 | `confidence ∈ [0, 1]` |
| INV-MR-03 | `nextReviewAt >= lastReviewedAt` |
| INV-MR-04 | Delta por attempt limitado a ±0.25 |

### 5.4 EpisodicMemory

```typescript
export interface EpisodicMemory extends Entity<EpisodeId> {
  readonly learnerId: LearnerId;
  readonly sessionId: SessionId;
  readonly occurredAt: Date;
  readonly narrative: string;             // resumo estruturado
  readonly conceptIds: readonly ConceptId[];
  readonly emotionalValence: number;      // -1 a 1
  readonly importance: number;            // 0-1
  readonly consolidated: boolean;
  readonly expiresAt: Date | null;
}
```

### 5.5 ProceduralMemory

```typescript
export interface ProceduralMemory extends Entity<ProceduralMemoryId> {
  readonly learnerId: LearnerId;
  readonly patternType: ProceduralPatternType;
  readonly conceptId: ConceptId;
  readonly occurrences: number;
  readonly lastSeenAt: Date;
  readonly metadata: Record<string, unknown>;
}

export type ProceduralPatternType =
  | 'systematic_error'
  | 'hint_dependency'
  | 'speed_accuracy_tradeoff'
  | 'guessing_pattern';
```

### 5.6 SemanticMemory

```typescript
export interface SemanticMemory extends Entity<SemanticMemoryId> {
  readonly learnerId: LearnerId;
  readonly factKey: string;
  readonly factValue: string;
  readonly sourceConceptId: ConceptId;
  readonly strength: number;              // 0-1
  readonly derivedFromEpisodeIds: readonly EpisodeId[];
}
```

---

## 6. examiner-engine {#examiner-engine}

### 6.1 Assessment

```typescript
// packages/examiner-engine/src/domain/entities/assessment.ts

export interface Assessment extends AuditableEntity<AssessmentId> {
  readonly sessionId: SessionId | null;
  readonly activityId: ActivityId;
  readonly learnerId: LearnerId;
  readonly questions: readonly Question[];
  readonly rubric: Rubric;
  readonly mode: AssessmentMode;
  readonly status: AssessmentStatus;
  readonly results: readonly EvaluationResult[];

  submitAnswer(questionId: QuestionId, answer: string): DomainResult<Assessment>;
  evaluate(): DomainResult<Assessment>;
}

export type AssessmentMode = 'formative' | 'summative' | 'diagnostic';
export type AssessmentStatus = 'pending' | 'in_progress' | 'evaluated' | 'cancelled';
```

### 6.2 Question

```typescript
export interface Question extends Entity<QuestionId> {
  readonly assessmentId: AssessmentId;
  readonly conceptId: ConceptId;
  readonly type: QuestionType;
  readonly stem: string;
  readonly options: readonly QuestionOption[] | null;
  readonly correctAnswer: string | string[];
  readonly points: number;
  readonly difficulty: DifficultyScore;
}

export type QuestionType =
  | 'multiple_choice'
  | 'fill_blank'
  | 'free_text'
  | 'ordering'
  | 'matching'
  | 'true_false';
```

### 6.3 Rubric

```typescript
export interface Rubric extends Entity<RubricId> {
  readonly name: string;
  readonly version: string;
  readonly criteria: readonly RubricCriterion[];
  readonly maxScore: number;
}

export interface RubricCriterion {
  readonly id: string;
  readonly description: string;
  readonly weight: number;
  readonly levels: readonly RubricLevel[];
}

export interface RubricLevel {
  readonly score: number;
  readonly descriptor: string;
}
```

### 6.4 EvaluationResult

```typescript
export interface EvaluationResult extends Entity<EvaluationResultId> {
  readonly questionId: QuestionId;
  readonly learnerAnswer: string;
  readonly score: number;
  readonly maxScore: number;
  readonly criterionScores: readonly CriterionScore[];
  readonly feedback: string;
  readonly evaluatedBy: 'rule' | 'fuzzy' | 'llm';
}
```

#### Invariantes Assessment

| ID | Regra |
|----|-------|
| INV-AS-01 | `results.length == questions.length` após `evaluated` |
| INV-AS-02 | Soma scores ≤ rubric.maxScore |
| INV-AS-03 | Summative: sem re-evaluate após `evaluated` |

---

## 7. reflection-engine {#reflection-engine}

### 7.1 ReflectionJournal

```typescript
export interface ReflectionJournal extends AuditableEntity<JournalId> {
  readonly learnerId: LearnerId;
  readonly sessionId: SessionId | null;
  readonly entries: readonly ReflectionEntry[];
  readonly promptsVersion: string;

  addEntry(entry: ReflectionEntry): DomainResult<ReflectionJournal>;
}
```

### 7.2 ReflectionEntry

```typescript
export interface ReflectionEntry extends Entity<ReflectionEntryId> {
  readonly journalId: JournalId;
  readonly promptId: string;
  readonly promptText: string;
  readonly response: string;
  readonly selfRating: number | null;     // 1-5
  readonly tags: readonly string[];
  readonly recordedAt: Date;
}
```

---

## 8. content-engine {#content-engine}

### 8.1 KnowledgePack

```typescript
// packages/content-engine/src/domain/entities/knowledge-pack.ts

export interface KnowledgePack extends AuditableEntity<PackId> {
  readonly manifest: PackManifest;
  readonly documents: readonly Document[];
  readonly conceptGraph: ConceptGraph;
  readonly status: PackStatus;
  readonly importedAt: Date | null;

  validate(): DomainResult<void>;
  markImported(at: Date): DomainResult<KnowledgePack>;
}

export type PackStatus =
  | 'draft'
  | 'validating'
  | 'ready'
  | 'indexed'
  | 'deprecated'
  | 'failed';
```

### 8.2 PackManifest

```typescript
export interface PackManifest {
  readonly id: PackId;
  readonly name: string;
  readonly slug: string;
  readonly version: SemVer;
  readonly locale: string;
  readonly domain: PackDomain;
  readonly author: string;
  readonly license: string;
  readonly conceptCount: number;
  readonly documentCount: number;
  readonly embeddingsHash: string;
  readonly contentHash: string;
  readonly minAppVersion: string;
  readonly dependencies: readonly PackDependency[];
}

export type PackDomain =
  | 'english'
  | 'aws'
  | 'nodejs'
  | 'ai'
  | 'architecture'
  | 'custom';
```

### 8.3 Document

```typescript
export interface Document extends Entity<DocumentId> {
  readonly packId: PackId;
  readonly title: string;
  readonly sourcePath: string;
  readonly mimeType: string;
  readonly byteSize: number;
  readonly checksum: string;
  readonly language: string;
  readonly chunkCount: number;
}
```

### 8.4 ConceptNode

```typescript
export interface ConceptNode {
  readonly id: ConceptId;
  readonly packId: PackId;
  readonly slug: string;
  readonly label: string;
  readonly description: string;
  readonly prerequisites: readonly ConceptId[];
  readonly difficulty: DifficultyScore;
  readonly tags: readonly string[];
  readonly documentRefs: readonly DocumentId[];
}

export interface ConceptGraph {
  readonly nodes: ReadonlyMap<ConceptId, ConceptNode>;
  readonly edges: readonly ConceptEdge[];
}

export interface ConceptEdge {
  readonly from: ConceptId;
  readonly to: ConceptId;
  readonly relation: 'prerequisite' | 'related' | 'part_of';
}
```

---

## 9. rag-engine {#rag-engine}

### 9.1 IndexedCorpus

```typescript
export interface IndexedCorpus extends AuditableEntity<CorpusId> {
  readonly packId: PackId;
  readonly packVersion: SemVer;
  readonly chunks: readonly Chunk[];
  readonly indexStatus: IndexStatus;
  readonly vectorDimensions: number;
  readonly bm25Indexed: boolean;
  readonly indexedAt: Date | null;
}

export type IndexStatus = 'pending' | 'indexing' | 'ready' | 'stale' | 'failed';
```

### 9.2 Chunk

```typescript
export interface Chunk extends Entity<ChunkId> {
  readonly corpusId: CorpusId;
  readonly documentId: DocumentId;
  readonly conceptIds: readonly ConceptId[];
  readonly text: string;
  readonly tokenCount: number;
  readonly sequenceInDoc: number;
  readonly embeddingRef: EmbeddingRef | null;
  readonly metadata: ChunkMetadata;
}

export interface EmbeddingRef {
  readonly vectorId: string;
  readonly model: string;
  readonly dimensions: number;
}

export interface ChunkMetadata {
  readonly heading: string | null;
  readonly pageNumber: number | null;
  readonly sourceOffset: number;
}
```

### 9.3 RetrievalQuery (entidade de sessão RAG)

```typescript
export interface RetrievalQuery extends Entity<QueryId> {
  readonly corpusId: CorpusId;
  readonly queryText: string;
  readonly queryHash: string;
  readonly conceptFilter: readonly ConceptId[] | null;
  readonly topK: number;
  readonly executedAt: Date;
  readonly resultChunkIds: readonly ChunkId[];
  readonly latencyMs: number;
}
```

---

## 10. analytics-engine {#analytics-engine}

### 10.1 AnalyticsStream

```typescript
export interface AnalyticsStream extends Entity<StreamId> {
  readonly learnerId: LearnerId | null;   // null = global
  readonly facts: readonly AnalyticsFact[];
  readonly lastAppendedAt: Date;
  readonly retentionPolicyDays: number;
}

export interface AnalyticsFact {
  readonly factId: string;
  readonly eventId: EventId;
  readonly eventType: string;
  readonly occurredAt: Date;
  readonly dimensions: Record<string, string>;
  readonly metrics: Record<string, number>;
}
```

---

## 11. digital-twin {#digital-twin}

> **Nota:** Entidades aqui são **projeções read-only**, não agregados mutáveis de escrita.

### 11.1 LearnerProfile (projeção)

```typescript
// packages/digital-twin/src/domain/projections/learner-profile.ts

export interface LearnerProfile {
  readonly learnerId: LearnerId;
  readonly version: number;
  readonly updatedAt: Date;
  readonly mastery: MasteryDimension;
  readonly retention: RetentionDimension;
  readonly confidence: ConfidenceDimension;
  readonly motivation: MotivationDimension;
  readonly learningSpeed: LearningSpeedDimension;
  readonly preferences: PreferencesDimension;
  readonly goals: GoalsDimension;
}
```

### 11.2 WeaknessMap

```typescript
export interface WeaknessMap {
  readonly learnerId: LearnerId;
  readonly generatedAt: Date;
  readonly entries: readonly WeaknessEntry[];
  readonly remediationPriority: readonly ConceptId[];
}

export interface WeaknessEntry {
  readonly conceptId: ConceptId;
  readonly masteryGap: number;
  readonly errorRate: number;
  readonly lastErrorAt: Date | null;
  readonly suggestedActivities: readonly ActivityType[];
}
```

### 11.3 LearningVelocity

```typescript
export interface LearningVelocity {
  readonly learnerId: LearnerId;
  readonly conceptsPerWeek: number;
  readonly masteryGainPerHour: number;
  readonly trend: 'accelerating' | 'stable' | 'decelerating';
  readonly comparedToCohortPercentile: number | null;
}
```

---

## 12. Matriz Entidade × Persistência (preview M02)

| Entidade | Tabela principal | FK |
|----------|-----------------|-----|
| LearningSession | `learning_sessions` | `learner_id`, `pack_id` |
| Attempt | `attempts` | `session_id`, `activity_id` |
| MasteryRecord | `mastery_records` | `learner_id`, `concept_id` |
| KnowledgePack | `knowledge_packs` | — |
| Chunk | `rag_chunks` | `corpus_id` |
| LearnerProfile | `twin_profiles` | `learner_id` |

---

## 13. Domain Services Relacionados

| Serviço | Entidades consumidas |
|---------|---------------------|
| `SessionOrchestrator` | LearningSession, Activity, Attempt |
| `SpacedScheduler` | MasteryRecord, StudyPlan |
| `ConsolidationService` | EpisodicMemory, SemanticMemory |
| `TwinProjector` | MasteryRecord, Attempt (via eventos) |
| `RubricEvaluator` | Assessment, Question, Rubric |

---

## 14. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M01-01-01 | Todas as entidades dos 11 contextos documentadas com interface TS |
| AC-M01-01-02 | LearningSession inclui máquina de estados e 7 invariantes |
| AC-M01-01-03 | Attempt documentado como append-only com 5 invariantes |
| AC-M01-01-04 | MasteryRecord com `applyDelta` e histórico de snapshots |
| AC-M01-01-05 | KnowledgePack + PackManifest + ConceptGraph especificados |
| AC-M01-01-06 | IndexedCorpus e Chunk com EmbeddingRef |
| AC-M01-01-07 | Entidades digital-twin marcadas como read-only projections |
| AC-M01-01-08 | Matriz entidade × persistência para entidades core |
| AC-M01-01-09 | Diagramas ER para learning-engine e memory-engine |
| AC-M01-01-10 | Tabela compatibilidade Activity type × phase |

---

## 15. Referências

- [03_Aggregates.md](./03_Aggregates.md) — fronteiras e AR-*
- [02_Value_Objects.md](./02_Value_Objects.md) — tipos referenciados
- [04_Domain_Events.md](./04_Domain_Events.md) — payloads de eventos
- [M02 SQLite Design](../M02_SQLite_Design/00_README.md)

---

*Anterior:* [00_README](./00_README.md) · *Próximo:* [02_Value_Objects](./02_Value_Objects.md)
