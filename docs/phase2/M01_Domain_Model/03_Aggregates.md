# M01 — Agregados de Domínio

> **Documento:** 03_Aggregates.md · **Módulo:** M01 Domain Model  
> **Versão:** 1.0.0 · **Dependências:** [01_Entities](./01_Entities.md), [02_Value_Objects](./02_Value_Objects.md), [04_Domain_Events](./04_Domain_Events.md)

---

## 1. Objetivo e Escopo

Um **agregado** é um cluster de entidades e value objects tratado como unidade de consistência transaccional. Este documento define:

- Fronteiras de cada agregado raiz
- Invariantes `AR-{AGG}-{nn}` (aggregate rules)
- Domain services que operam sobre agregados
- Repositórios (ports) e ciclo de vida persistência
- Diagramas de composição e sequência

**Regra de ouro:** Referências cross-agregado por **ID apenas** — nunca por referência de objecto mutável.

---

## 2. Catálogo de Agregados

| # | Agregado | Contexto | Root ID | Consistência |
|---|----------|----------|---------|--------------|
| 1 | `LearningSession` | learning-engine | `SessionId` | Forte |
| 2 | `StudyPlan` | planner-engine | `PlanId` | Forte |
| 3 | `LearnerMemory` | memory-engine | `LearnerId` | Forte |
| 4 | `KnowledgePack` | content-engine | `PackId` | Forte |
| 5 | `Assessment` | examiner-engine | `AssessmentId` | Forte |
| 6 | `ReflectionJournal` | reflection-engine | `JournalId` | Forte |
| 7 | `IndexedCorpus` | rag-engine | `CorpusId` | Forte |
| 8 | `AnalyticsStream` | analytics-engine | `StreamId` | Append-only |
| 9 | `DigitalTwinProjection` | digital-twin | `LearnerId` | Eventual (read) |

---

## 3. LearningSession

### 3.1 Fronteira

```mermaid
flowchart TB
    subgraph agg_LS [Agregado LearningSession]
        LS[LearningSession ROOT]
        ACT[Activity]
        ATT[Attempt]
        PH[SessionPhase]
        LS --> ACT
        LS --> ATT
        LS --> PH
    end

    EXT_PLAN[StudyPlan] -.->|PlanId ref| LS
    EXT_PACK[KnowledgePack] -.->|PackId ref| LS
    EXT_MEM[LearnerMemory] -.->|via eventos| ATT
```

**Dentro:** `LearningSession`, `Activity`, `Attempt`, `SessionPhase`  
**Fora (referência por ID):** `StudyPlan`, `KnowledgePack`, `LearnerMemory`, `Assessment`

### 3.2 Interface do Agregado Raiz

```typescript
// packages/learning-engine/src/domain/aggregates/learning-session.aggregate.ts

export class LearningSessionAggregate {
  private _session: LearningSession;
  private _uncommittedEvents: DomainEvent[] = [];

  private constructor(session: LearningSession) {
    this._session = session;
  }

  static create(params: CreateSessionParams): LearningSessionAggregate {
    const session = LearningSessionFactory.idle(params);
    const agg = new LearningSessionAggregate(session);
    return agg;
  }

  static reconstitute(session: LearningSession): LearningSessionAggregate {
    return new LearningSessionAggregate(session);
  }

  get id(): SessionId {
    return this._session.id;
  }

  get session(): Readonly<LearningSession> {
    return this._session;
  }

  get uncommittedEvents(): readonly DomainEvent[] {
    return this._uncommittedEvents;
  }

  start(at: Date): DomainResult<void> {
    if (!canTransition(this._session.status, 'active')) {
      return err(DomainError.sessionInvalidTransition(this._session.status, 'active'));
    }
    // AR-LS-01 .. AR-LS-07
    this._session = this._session.start(at);
    this.raise(new SessionStarted({ /* payload */ }));
    return ok(undefined);
  }

  recordAttempt(params: RecordAttemptParams): DomainResult<AttemptId> {
    // AR-LS-02, AR-LS-03, AR-LS-06
    const attempt = Attempt.record(params);
    this._session = this._session.recordAttempt(attempt);
    this.raise(new AttemptRecorded({ /* payload from attempt */ }));
    return ok(attempt.id);
  }

  complete(at: Date): DomainResult<void> {
    this._session = this._session.complete(at);
    this.raise(new SessionCompleted({ /* payload */ }));
    return ok(undefined);
  }

  clearEvents(): void {
    this._uncommittedEvents = [];
  }

  private raise(event: DomainEvent): void {
    this._uncommittedEvents.push(event);
  }
}
```

### 3.3 Invariantes AR-LS

| ID | Regra | Implementação |
|----|-------|---------------|
| AR-LS-01 | Tentativas append-only | Sem `removeAttempt`; repo ignora DELETE |
| AR-LS-02 | Actividade actual ∈ pack da sessão | Validar `activity.conceptIds` contra pack query port |
| AR-LS-03 | Transição de estado no agregado | `canTransition()` + métodos nomeados |
| AR-LS-04 | Eventos emitidos no commit | `uncommittedEvents` flush após persist |
| AR-LS-05 | Uma sessão activa por learner (soft) | Application service verifica antes de `start` |
| AR-LS-06 | `attemptNumber` sequencial por activity | Calculado no agregado |
| AR-LS-07 | Fases seguem ordem pedagógica | `SessionOrchestrator` + validação em `advancePhase` |

### 3.4 Domain Service: SessionOrchestrator

```typescript
// packages/learning-engine/src/domain/services/session-orchestrator.ts

export interface ISessionOrchestrator {
  orchestratePhaseTransition(
    session: LearningSessionAggregate,
    plan: ActivityPlanDto,
  ): Promise<DomainResult<PhaseTransitionResult>>;
}

export class SessionOrchestrator implements ISessionOrchestrator {
  constructor(
    private readonly plannerPort: IPlannerPort,
    private readonly examinerPort: IExaminerPort,
  ) {}

  async orchestratePhaseTransition(
    session: LearningSessionAggregate,
    plan: ActivityPlanDto,
  ): Promise<DomainResult<PhaseTransitionResult>> {
    const current = session.session.currentPhase.type;
    const next = this.resolveNextPhase(current, plan);
    if (!this.isValidTransition(current, next)) {
      return err(new DomainError('INVALID_COMBINATION', `${current} → ${next}`));
    }
    return ok({ nextPhase: next, activities: plan.slotsForPhase(next) });
  }

  private resolveNextPhase(current: PhaseType, plan: ActivityPlanDto): PhaseType {
    const order: PhaseType[] = [
      'warmup', 'lesson', 'practice', 'evaluation', 'reflection', 'memory_update',
    ];
    const idx = order.indexOf(current);
    return order[idx + 1] ?? 'memory_update';
  }

  private isValidTransition(from: PhaseType, to: PhaseType): boolean {
    const order: PhaseType[] = [
      'warmup', 'lesson', 'practice', 'evaluation', 'reflection', 'memory_update',
    ];
    return order.indexOf(to) > order.indexOf(from);
  }
}
```

### 3.5 Repositório (Port)

```typescript
export interface ILearningSessionRepository {
  save(aggregate: LearningSessionAggregate): Promise<void>;
  findById(id: SessionId): Promise<LearningSessionAggregate | null>;
  findActiveByLearner(learnerId: LearnerId): Promise<LearningSessionAggregate | null>;
}
```

---

## 4. StudyPlan

### 4.1 Fronteira

```mermaid
flowchart LR
    subgraph agg_SP [Agregado StudyPlan]
        SP[StudyPlan ROOT]
        SLOT[ActivitySlot]
        GOAL[GoalBinding]
        SCH[ScheduleWindow]
        SP --> SLOT
        SP --> GOAL
        SP --> SCH
    end

    DT[DigitalTwin read] -.->|snapshot| SP
    MEM[LearnerMemory read] -.->|mastery| SP
```

### 4.2 Invariantes AR-SP

| ID | Regra |
|----|-------|
| AR-SP-01 | Um plano `active` por (learnerId, packId) |
| AR-SP-02 | `validUntil > generatedAt` |
| AR-SP-03 | Slots ordenados por `sequence` sem gaps |
| AR-SP-04 | `targetDifficulty` ∈ ZPD para conceptIds |
| AR-SP-05 | Plano `superseded` imutável |

### 4.3 Domain Services

#### SpacedScheduler

```typescript
export interface ISpacedScheduler {
  computeNextReviewDates(
    records: readonly MasteryRecord[],
  ): Map<ConceptId, Date>;

  buildReviewSlots(
    records: readonly MasteryRecord[],
    budgetMin: number,
  ): ActivitySlot[];
}

export class SpacedScheduler implements ISpacedScheduler {
  computeNextReviewDates(records: readonly MasteryRecord[]): Map<ConceptId, Date> {
    const map = new Map<ConceptId, Date>();
    for (const r of records) {
      const intervalDays = this.sm2Interval(r.reviewCount, r.level.value);
      const next = new Date(r.lastReviewedAt);
      next.setDate(next.getDate() + intervalDays);
      map.set(r.conceptId, next);
    }
    return map;
  }

  private sm2Interval(reviewCount: number, mastery: number): number {
    const base = [1, 3, 7, 14, 30, 60];
    const idx = Math.min(reviewCount, base.length - 1);
    const factor = mastery > 0.8 ? 1.5 : mastery < 0.4 ? 0.7 : 1;
    return Math.round(base[idx] * factor);
  }

  buildReviewSlots(records: readonly MasteryRecord[], budgetMin: number): ActivitySlot[] {
    const due = records
      .filter((r) => r.nextReviewAt <= new Date())
      .sort((a, b) => a.nextReviewAt.getTime() - b.nextReviewAt.getTime());
    const slots: ActivitySlot[] = [];
    let remaining = budgetMin;
    for (const r of due) {
      if (remaining <= 0) break;
      const est = 3;
      slots.push({
        slotId: crypto.randomUUID(),
        sequence: slots.length,
        phase: 'practice',
        conceptIds: [r.conceptId],
        activityType: 'multiple_choice',
        estimatedMin: est,
        targetDifficulty: DifficultyScore.fromMastery(r.level),
        priority: 90,
        source: 'review_queue',
      });
      remaining -= est;
    }
    return slots;
  }
}
```

#### DifficultyCalibrator

```typescript
export class DifficultyCalibrator {
  calibrate(
    conceptId: ConceptId,
    mastery: MasteryLevel,
    twin: TwinSummaryDto,
  ): DifficultyScore {
    let offset = 0.1;
    if (twin.errorProfile?.highErrorConcepts.includes(conceptId)) {
      offset -= 0.05;
    }
    if (twin.learningSpeed?.trend === 'decelerating') {
      offset -= 0.03;
    }
    return DifficultyScore.fromMastery(mastery, offset);
  }
}
```

---

## 5. LearnerMemory

### 5.1 Composição

```
LearnerMemory (ROOT: LearnerId)
├── MasteryRecord[]      keyed by ConceptId
├── EpisodicMemory[]     ordered by occurredAt DESC
├── ProceduralMemory[]   patterns detectados
└── SemanticMemory[]     factos consolidados
```

### 5.2 Invariantes AR-LM

| ID | Regra |
|----|-------|
| AR-LM-01 | Mastery ∈ [0, 1] sempre |
| AR-LM-02 | Consolidation não apaga episódios < 30 dias |
| AR-LM-03 | Um MasteryRecord por (learner, concept) |
| AR-LM-04 | `applyAttempt` idempotente por `attemptId` |
| AR-LM-05 | Delta máximo ±0.25 por evento |

### 5.3 ConsolidationService

```typescript
export class ConsolidationService {
  consolidate(memory: LearnerMemory): DomainResult<ConsolidationResult> {
    const eligible = memory.episodicMemories.filter(
      (e) => !e.consolidated && e.occurredAt < daysAgo(1),
    );
  const facts: SemanticMemory[] = [];
    for (const episode of eligible) {
      facts.push(this.episodeToFacts(episode));
    }
    return ok({ newFacts: facts, consolidatedEpisodeIds: eligible.map((e) => e.id) });
  }

  private episodeToFacts(episode: EpisodicMemory): SemanticMemory {
    // extracção rule-based MVP
    return { /* ... */ } as SemanticMemory;
  }
}
```

### 5.4 ForgettingCurveCalculator

```typescript
export class ForgettingCurveCalculator {
  decay(current: MasteryLevel, daysSinceReview: number, stability: number): MasteryLevel {
    const retention = Math.exp(-daysSinceReview / stability);
    const decayed = current.value * retention;
    return MasteryLevel.create(Math.max(0.05, decayed));
  }
}
```

---

## 6. KnowledgePack

### 6.1 Fronteira

```mermaid
flowchart TB
    subgraph agg_KP [Agregado KnowledgePack]
        KP[KnowledgePack ROOT]
        DOC[Document]
        MAN[PackManifest]
        CG[ConceptGraph]
        KP --> DOC
        KP --> MAN
        KP --> CG
    end

    RAG[IndexedCorpus] -.->|evento PackImported| agg_KP
```

### 6.2 Invariantes AR-KP

| ID | Regra |
|----|-------|
| AR-KP-01 | `manifest.version` semver válido |
| AR-KP-02 | `checksum embeddings == manifest.embeddingsHash` |
| AR-KP-03 | Import atómico — rollback em falha |
| AR-KP-04 | Grafo de conceitos acíclico (prerequisites) |
| AR-KP-05 | Todo `ConceptNode` referencia ≥0 documentos |

### 6.3 Fluxo de Import

```mermaid
sequenceDiagram
    participant App
    participant KP as KnowledgePack agg
    participant VAL as PackValidator
    participant DB as SQLite tx

    App->>KP: import(manifest, files)
    KP->>VAL: validate()
    VAL-->>KP: OK
    KP->>DB: begin transaction
    KP->>DB: insert pack + docs + concepts
    KP->>DB: commit
    KP-->>App: PackImported event
```

---

## 7. Assessment

### 7.1 Fronteira

```
Assessment (ROOT)
├── Question[]
├── Rubric
└── EvaluationResult[]   (após evaluate)
```

### 7.2 Invariantes AR-AS

| ID | Regra |
|----|-------|
| AR-AS-01 | Summative: sem mutação pós-`evaluated` |
| AR-AS-02 | Cada Question tem `conceptId` válido no pack |
| AR-AS-03 | `rubric.version` imutável após primeira evaluation |
| AR-AS-04 | Score total ≤ rubric.maxScore |

### 7.3 RubricEvaluator (Domain Service)

```typescript
export class RubricEvaluator {
  evaluate(
    question: Question,
    answer: string,
    rubric: Rubric,
    mode: 'rule' | 'fuzzy' | 'llm',
  ): EvaluationResult {
    switch (mode) {
      case 'rule':
        return this.ruleBased(question, answer, rubric);
      case 'fuzzy':
        return this.fuzzyMatch(question, answer, rubric);
      default:
        throw new DomainError('INVALID_COMBINATION', 'LLM via port only');
    }
  }

  private ruleBased(question: Question, answer: string, rubric: Rubric): EvaluationResult {
    const normalized = answer.trim().toLowerCase();
    const expected = Array.isArray(question.correctAnswer)
      ? question.correctAnswer.map((a) => a.toLowerCase())
      : [String(question.correctAnswer).toLowerCase()];
    const correct = expected.includes(normalized);
    return {
      questionId: question.id,
      learnerAnswer: answer,
      score: correct ? question.points : 0,
      maxScore: question.points,
      criterionScores: [],
      feedback: correct ? 'Correct' : 'Incorrect',
      evaluatedBy: 'rule',
    } as EvaluationResult;
  }

  private fuzzyMatch(question: Question, answer: string, rubric: Rubric): EvaluationResult {
    // Levenshtein threshold 0.85 MVP
    return this.ruleBased(question, answer, rubric);
  }
}
```

---

## 8. ReflectionJournal

### 8.1 Invariantes AR-RJ

| ID | Regra |
|----|-------|
| AR-RJ-01 | Entries append-only |
| AR-RJ-02 | `selfRating` ∈ [1,5] quando presente |
| AR-RJ-03 | Máx 10 entries por sessão |

---

## 9. IndexedCorpus

### 9.1 Invariantes AR-IC

| ID | Regra |
|----|-------|
| AR-IC-01 | `packVersion` alinhado com KnowledgePack activo |
| AR-IC-02 | Chunks ordenados por `sequenceInDoc` |
| AR-IC-03 | Re-index marca `stale` até concluir |
| AR-IC-04 | `vectorDimensions` constante por corpus |

### 9.2 Domain Services RAG

```typescript
export class ChunkRanker {
  rank(
    candidates: readonly ScoredChunk[],
    query: RetrievalQuery,
  ): readonly ScoredChunk[] {
    return [...candidates].sort((a, b) => b.combinedScore - a.combinedScore);
  }
}

export class ContextAssembler {
  assemble(chunks: readonly Chunk[], tokenBudget: number): string {
    let tokens = 0;
    const parts: string[] = [];
    for (const c of chunks) {
      if (tokens + c.tokenCount > tokenBudget) break;
      parts.push(c.text);
      tokens += c.tokenCount;
    }
    return parts.join('\n\n---\n\n');
  }
}
```

---

## 10. AnalyticsStream

### 10.1 Padrão Append-Only

```typescript
export class AnalyticsStreamAggregate {
  append(envelope: DomainEventEnvelope): void {
    // AR-AN-01: nunca update/delete facts
    // AR-AN-02: dedupe por eventId
    if (this.hasEvent(envelope.eventId)) return;
    this._facts.push(this.toFact(envelope));
  }
}
```

| ID | Regra |
|----|-------|
| AR-AN-01 | Facts imutáveis |
| AR-AN-02 | Idempotência por `eventId` |
| AR-AN-03 | Retenção conforme `retentionPolicyDays` |

---

## 11. DigitalTwinProjection

> **Read model** — não é agregado de escrita tradicional. Actualizado por eventos.

### 11.1 Invariantes AR-DT

| ID | Regra |
|----|-------|
| AR-DT-01 | Nunca fonte de verdade para mastery |
| AR-DT-02 | `version` monotónico crescente |
| AR-DT-03 | Rebuild idempotente a partir de event log |
| AR-DT-04 | Staleness máxima aceite: 5s UI / 50ms intra-process |

### 11.2 TwinProjector

```typescript
export class TwinProjector {
  project(
    profile: LearnerProfile,
    event: DomainEventEnvelope,
  ): LearnerProfile {
    switch (event.eventType) {
      case 'MasteryUpdated':
        return this.onMasteryUpdated(profile, event.payload as MasteryUpdatedPayload);
      case 'SessionCompleted':
        return this.onSessionCompleted(profile, event.payload as SessionCompletedPayload);
      default:
        return profile;
    }
  }

  private onMasteryUpdated(
    profile: LearnerProfile,
    payload: MasteryUpdatedPayload,
  ): LearnerProfile {
    return {
      ...profile,
      version: profile.version + 1,
      updatedAt: new Date(),
      mastery: this.updateMasteryDimension(profile.mastery, payload),
    };
  }
}
```

---

## 12. Tamanhos de Agregado e Performance

| Agregado | Tamanho típico MVP | Estratégia |
|----------|-------------------|------------|
| LearningSession | 5–30 attempts | Carregar sessão completa OK |
| LearnerMemory | 100–500 mastery records | Lazy load episódios |
| KnowledgePack | 50–200 conceitos | Read-mostly após import |
| IndexedCorpus | 1k–10k chunks | Paginar chunks; vectors separados |
| AnalyticsStream | ilimitado | Particionar por mês |

---

## 13. Unit of Work Pattern

```typescript
export interface IUnitOfWork {
  registerNew(aggregate: AggregateRoot): void;
  registerDirty(aggregate: AggregateRoot): void;
  commit(): Promise<readonly DomainEventEnvelope[]>;
  rollback(): void;
}
```

Fluxo:

1. Handler carrega agregado
2. Invoca método de domínio
3. Regista dirty + eventos uncommitted
4. `commit()` persiste + publica no bus

---

## 14. Comparação Agregado vs Entidade Órfã

| Cenário | Agregado | Justificação |
|---------|----------|--------------|
| Attempt isolado | Não — filho de LearningSession | Consistência com sessão |
| MasteryRecord isolado | Não — filho de LearnerMemory | Unicidade (learner, concept) |
| RetrievalQuery | Sim (curta vida) | Auditoria RAG independente |
| ExplanationRequest | Não (VO) | Stateless teacher-engine |

---

## 15. Critérios de Aceite

| ID | Critério |
|----|----------|
| AC-M01-03-01 | 9 agregados documentados com diagramas |
| AC-M01-03-02 | AR-LS-01 a AR-LS-07 implementáveis |
| AC-M01-03-03 | SpacedScheduler com SM-2 simplificado |
| AC-M01-03-04 | KnowledgePack import atómico especificado |
| AC-M01-03-05 | DigitalTwin como read model com AR-DT-* |
| AC-M01-03-06 | SessionOrchestrator com ordem de fases |
| AC-M01-03-07 | RubricEvaluator com 3 modos |
| AC-M01-03-08 | Unit of Work pattern documentado |
| AC-M01-03-09 | Tabela tamanhos e estratégias de load |
| AC-M01-03-10 | ChunkRanker + ContextAssembler |

---

## 16. Referências

- [04_Domain_Events.md](./04_Domain_Events.md)
- [05_Bounded_Contexts.md](./05_Bounded_Contexts.md)
- Fase 1 [04_DDD.md](../../CogniLearnOS_Part2_Architecture/04_DDD.md)

---

*Anterior:* [02_Value_Objects](./02_Value_Objects.md) · *Próximo:* [04_Domain_Events](./04_Domain_Events.md)
