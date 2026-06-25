# 01 — Planeamento de Sessão (PlannerEngine)

> **Pacote:** `core/learning-engine/src/planner/`  
> **Versão do algoritmo:** `planner_v2.0.0`  
> **Relacionado:** Fase 1 `02_Lesson_Planner.md`, M08 `02_Planner.md`

---

## 1. Objetivo e Escopo

Documentar o **algoritmo completo de planeamento** implementado em `PlannerEngine.createPlan()`. O planner transforma um snapshot do estado do aluno num `ActivityPlan` executável dentro do time budget disponível.

### Responsabilidades

- Normalizar e validar inputs
- Construir candidatos (Review, Reinforcement, New)
- Pontuar e ordenar conceitos
- Alocar time budget por fase
- Montar fases da sessão (warmup → memory_update)
- Validar plano final
- Opcionalmente refinar via Planner Agent (M08)

### Não faz

- Gerar exercícios (Examiner)
- Explicar lições (Teacher)
- Persistir mastery (Memory Engine)

---

## 2. Contexto

O planner é **stateless**: cada invocação recebe snapshot completo e devolve plano. Estado de sessão vive em `SessionOrchestrator`.

```mermaid
flowchart LR
    REQ[PlanRequest] --> PE[PlannerEngine]
    PE --> VAL[PlanValidator]
    VAL --> PLAN[ActivityPlan]
    PE -.->|opcional| LLM[Planner Agent M08]
    LLM -.-> VAL
```

**MVP default:** `LLM_PLANNER_ENABLED=false` — plano 100% determinístico.

---

## 3. Contratos TypeScript

### PlanRequest

```typescript
export interface PlanRequest {
  learnerId: string;
  sessionId: string;
  packId: string;
  goalIds: string[];
  timeBudgetMin: number;
  masterySnapshot: ReadonlyMap<string, number>;
  reviewQueue: readonly ReviewItem[];
  errorConceptIds: readonly string[];
  blockedConceptIds: readonly string[];
  twinHints?: TwinPlanningHints;
  difficultyBias?: number;
  sessionType: SessionType;
  objectiveSelection: ObjectiveSelection;
  curriculum: CurriculumGraph;
}

export interface ReviewItem {
  conceptId: string;
  priority: 'high' | 'medium' | 'low';
  dueAt: Date;
  intervalDays: number;
  easeFactor: number;
}

export interface TwinPlanningHints {
  preferredStyle: TeachingStyle;
  frustrationTolerance: number;
  avgSessionDurationMin: number;
  recentAbortRate: number;
}

export interface CurriculumGraph {
  concepts: Map<string, ConceptNode>;
  edges: PrerequisiteEdge[];
  domains: Map<string, DomainMeta>;
}

export interface ConceptNode {
  id: string;
  title: string;
  importance: number;
  estimatedMinutes: number;
  domainId: string;
  unlockThreshold: number;
}
```

### PlanResult

```typescript
export interface PlanResult {
  plan: ActivityPlan;
  debug: PlannerDebugInfo;
}

export interface PlannerDebugInfo {
  candidateCount: number;
  bucketCounts: { review: number; reinforcement: number; new: number };
  topScored: Array<{ conceptId: string; score: number; bucket: string }>;
  budgetAllocation: Record<SessionPhaseType, number>;
  warnings: PlannerWarning[];
}

export type PlannerWarning =
  | 'REVIEW_FORCED'
  | 'BUDGET_COMPRESSED'
  | 'NO_NEW_CONCEPTS'
  | 'FALLBACK_STYLE';
```

### PlannerPort

```typescript
export interface PlannerPort {
  createPlan(request: PlanRequest): Promise<PlanResult>;
  validatePlan(plan: ActivityPlan, request: PlanRequest): ValidationResult;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  corrections?: Partial<ActivityPlan>;
}
```

---

## 4. Visão Geral do Algoritmo

O planeamento executa **cinco fases internas** em sequência:

```mermaid
flowchart TD
    A["Fase 1: Normalizar inputs"] --> B["Fase 2: Construir candidatos"]
    B --> C["Fase 3: Pontuar e ordenar"]
    C --> D["Fase 4: Alocar time budget"]
    D --> E["Fase 5: Montar fases"]
    E --> F{LLM habilitado?}
    F -->|Sim| G[Refinar via Planner Agent]
    F -->|Não| H[Validar plano]
    G --> H
    H --> I[ActivityPlan]
```

---

## 5. Pseudocódigo Completo

### 5.1 Entry Point

```typescript
async function createPlan(request: PlanRequest): Promise<PlanResult> {
  // ── Pré-validação ──
  assert(request.timeBudgetMin >= 15 && request.timeBudgetMin <= 120);
  assert(request.curriculum.concepts.size > 0);

  const warnings: PlannerWarning[] = [];
  const now = clock.now();

  // ═══════════════════════════════════════════════════════════
  // FASE 1 — NORMALIZAÇÃO
  // ═══════════════════════════════════════════════════════════
  const normalized = phase1_normalize(request, now, warnings);

  if (normalized.unlockedConceptIds.length === 0) {
    throw new PlannerError('NO_UNLOCKED_CONCEPTS', request.packId);
  }

  // ═══════════════════════════════════════════════════════════
  // FASE 2 — CANDIDATOS
  // ═══════════════════════════════════════════════════════════
  const candidates = phase2_buildCandidates(normalized, warnings);

  if (candidates.length === 0) {
    throw new PlannerError('NO_CANDIDATES', request.packId);
  }

  // ═══════════════════════════════════════════════════════════
  // FASE 3 — PONTUAÇÃO
  // ═══════════════════════════════════════════════════════════
  const scored = phase3_scoreAndSort(candidates, normalized);

  // ═══════════════════════════════════════════════════════════
  // FASE 4 — BUDGET
  // ═══════════════════════════════════════════════════════════
  const budget = phase4_allocateBudget(
    request.timeBudgetMin,
    request.sessionType,
    normalized.twinHints,
  );

  // ═══════════════════════════════════════════════════════════
  // FASE 5 — MONTAGEM
  // ═══════════════════════════════════════════════════════════
  let plan = phase5_assemblePhases(scored, budget, normalized, warnings);

  // ═══════════════════════════════════════════════════════════
  // REFINAMENTO LLM (opcional)
  // ═══════════════════════════════════════════════════════════
  if (config.planner.llmPlannerEnabled) {
    plan = await tryLlmRefinement(plan, request, warnings);
  }

  // ═══════════════════════════════════════════════════════════
  // VALIDAÇÃO FINAL
  // ═══════════════════════════════════════════════════════════
  const validation = validatePlan(plan, request);
  if (!validation.valid) {
    plan = applyCorrections(plan, validation.corrections!);
  }

  return {
    plan: {
      ...plan,
      metadata: {
        ...plan.metadata,
        algorithmVersion: config.planner.algorithmVersion,
        plannerMode: config.planner.llmPlannerEnabled ? 'llm_refined' : 'deterministic',
      },
    },
    debug: buildDebugInfo(candidates, scored, budget, warnings),
  };
}
```

---

### 5.2 Fase 1 — Normalização

```typescript
interface NormalizedContext {
  unlockedConceptIds: string[];
  relevantConceptIds: string[];
  globalMastery: number;
  reviewQueueActive: ReviewItem[];
  errorSet: Set<string>;
  goalConceptIds: Set<string>;
  difficultyBias: number;
  sessionType: SessionType;
  twinHints: TwinPlanningHints;
  mastery: ReadonlyMap<string, number>;
  curriculum: CurriculumGraph;
  objectiveSelection: ObjectiveSelection;
}

function phase1_normalize(
  request: PlanRequest,
  now: Date,
  warnings: PlannerWarning[],
): NormalizedContext {
  const { curriculum, masterySnapshot, reviewQueue, objectiveSelection } = request;

  // 1.1 — Conceitos desbloqueados
  const unlockedConceptIds = computeUnlockedConcepts(
    curriculum,
    masterySnapshot,
    request.blockedConceptIds,
  );

  // 1.2 — Intersecção com objectivos seleccionados
  const relevantConceptIds = intersect(
    unlockedConceptIds,
    objectiveSelection.priorityConceptIds,
  );
  // Se objectivos vazios, usar todos desbloqueados
  const effectiveRelevant =
    relevantConceptIds.length > 0 ? relevantConceptIds : unlockedConceptIds;

  // 1.3 — Review queue: expirar itens muito futuros
  const reviewQueueActive = reviewQueue
    .filter(item => {
      const daysUntilDue = daysBetween(now, item.dueAt);
      if (daysUntilDue > 7) {
        item = { ...item, priority: 'low' };
      }
      return true;
    })
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());

  // 1.4 — Global mastery ponderado
  let weightedSum = 0;
  let weightTotal = 0;
  for (const id of effectiveRelevant) {
    const concept = curriculum.concepts.get(id)!;
    const m = masterySnapshot.get(id) ?? 0;
    weightedSum += m * concept.importance;
    weightTotal += concept.importance;
  }
  const globalMastery = weightTotal > 0 ? weightedSum / weightTotal : 0;

  // 1.5 — Goal concept set
  const goalConceptIds = new Set(objectiveSelection.priorityConceptIds);

  // 1.6 — Twin hints com defaults
  const twinHints: TwinPlanningHints = {
    preferredStyle: 'interactive',
    frustrationTolerance: 0.5,
    avgSessionDurationMin: request.timeBudgetMin,
    recentAbortRate: 0,
    ...request.twinHints,
  };

  // 1.7 — Difficulty bias clamp
  const difficultyBias = clamp(request.difficultyBias ?? 0, -1, 1);

  return {
    unlockedConceptIds,
    relevantConceptIds: effectiveRelevant,
    globalMastery,
    reviewQueueActive,
    errorSet: new Set(request.errorConceptIds),
    goalConceptIds,
    difficultyBias,
    sessionType: request.sessionType,
    twinHints,
    mastery: masterySnapshot,
    curriculum,
    objectiveSelection,
  };
}

function computeUnlockedConcepts(
  curriculum: CurriculumGraph,
  mastery: ReadonlyMap<string, number>,
  blocked: readonly string[],
): string[] {
  const blockedSet = new Set(blocked);
  const result: string[] = [];

  for (const [id, concept] of curriculum.concepts) {
    if (blockedSet.has(id)) continue;

    const prerequisites = getPrerequisites(curriculum, id);
    const allPrereqsMet = prerequisites.every(prereqId => {
      const prereqMastery = mastery.get(prereqId) ?? 0;
      const prereqNode = curriculum.concepts.get(prereqId)!;
      return prereqMastery >= prereqNode.unlockThreshold;
    });

    if (allPrereqsMet) result.push(id);
  }

  return result;
}
```

---

### 5.3 Fase 2 — Construção de Candidatos

```typescript
type CandidateBucket = 'review' | 'reinforcement' | 'new';

interface ConceptCandidate {
  conceptId: string;
  bucket: CandidateBucket;
  baseWeight: number;
  reviewItem?: ReviewItem;
}

function phase2_buildCandidates(
  ctx: NormalizedContext,
  warnings: PlannerWarning[],
): ConceptCandidate[] {
  const candidates: ConceptCandidate[] = [];
  const now = clock.now();
  const seen = new Set<string>();

  const BUCKET_WEIGHTS: Record<CandidateBucket, number> = {
    review: 1.0,
    reinforcement: 0.85,
    new: 0.70,
  };

  // ── Bucket REVIEW ──
  for (const item of ctx.reviewQueueActive) {
    if (!ctx.relevantConceptIds.includes(item.conceptId)) continue;
    if (item.dueAt > now && ctx.sessionType !== 'exam_prep') {
      // Ainda não vencido — só incluir se alta prioridade
      if (item.priority !== 'high') continue;
    }
    candidates.push({
      conceptId: item.conceptId,
      bucket: 'review',
      baseWeight: BUCKET_WEIGHTS.review,
      reviewItem: item,
    });
    seen.add(item.conceptId);
  }

  // ── Bucket REINFORCEMENT ──
  for (const id of ctx.relevantConceptIds) {
    if (seen.has(id)) continue;
    const m = ctx.mastery.get(id) ?? 0;
    const hasError = ctx.errorSet.has(id);
    const inReinforcementBand = m >= 40 && m < 80;

    if (inReinforcementBand || hasError) {
      candidates.push({
        conceptId: id,
        bucket: 'reinforcement',
        baseWeight: BUCKET_WEIGHTS.reinforcement,
      });
      seen.add(id);
    }
  }

  // ── Bucket NEW ──
  if (ctx.sessionType !== 'review_only') {
    for (const id of ctx.relevantConceptIds) {
      if (seen.has(id)) continue;
      const m = ctx.mastery.get(id) ?? 0;

      // Excluir dominados excepto exam_prep
      if (m >= 80 && ctx.sessionType !== 'exam_prep') continue;

      if (m < 40 || !ctx.mastery.has(id)) {
        candidates.push({
          conceptId: id,
          bucket: 'new',
          baseWeight: BUCKET_WEIGHTS.new,
        });
        seen.add(id);
      }
    }
  }

  if (candidates.filter(c => c.bucket === 'new').length === 0) {
    warnings.push('NO_NEW_CONCEPTS');
  }

  return candidates;
}
```

---

### 5.4 Fase 3 — Pontuação e Ordenação

```typescript
interface ScoredCandidate extends ConceptCandidate {
  score: number;
  factors: ScoreFactors;
}

interface ScoreFactors {
  goalRelevance: number;
  reviewUrgency: number;
  errorSeverity: number;
  prerequisiteGap: number;
  noveltyBonus: number;
  recentExposure: number;
}

interface ScoringWeights {
  w_goal: number;
  w_review: number;
  w_error: number;
  w_gap: number;
  w_novelty: number;
  w_fatigue: number;
}

const DEFAULT_WEIGHTS: ScoringWeights = {
  w_goal: 0.30,
  w_review: 0.25,
  w_error: 0.20,
  w_gap: 0.10,
  w_novelty: 0.10,
  w_fatigue: 0.05,
};

function phase3_scoreAndSort(
  candidates: ConceptCandidate[],
  ctx: NormalizedContext,
): ScoredCandidate[] {
  const now = clock.now();
  const weights = DEFAULT_WEIGHTS;

  const scored = candidates.map(candidate => {
    const factors = computeScoreFactors(candidate, ctx, now);
    const score =
      weights.w_goal * factors.goalRelevance +
      weights.w_review * factors.reviewUrgency +
      weights.w_error * factors.errorSeverity +
      weights.w_gap * factors.prerequisiteGap +
      weights.w_novelty * factors.noveltyBonus -
      weights.w_fatigue * factors.recentExposure;

    return {
      ...candidate,
      score: score * candidate.baseWeight,
      factors,
    };
  });

  return scored.sort((a, b) => b.score - a.score);
}

function computeScoreFactors(
  candidate: ConceptCandidate,
  ctx: NormalizedContext,
  now: Date,
): ScoreFactors {
  const { conceptId } = candidate;
  const mastery = ctx.mastery.get(conceptId) ?? 0;

  // goalRelevance
  let goalRelevance = 0.0;
  if (ctx.goalConceptIds.has(conceptId)) {
    goalRelevance = 1.0;
  } else if (isAncestorOfAnyGoal(conceptId, ctx.goalConceptIds, ctx.curriculum)) {
    goalRelevance = ctx.objectiveSelection.ancestorWeight;
  }

  // reviewUrgency
  let reviewUrgency = 0.0;
  if (candidate.reviewItem) {
    const daysUntilDue = daysBetween(now, candidate.reviewItem.dueAt);
    reviewUrgency = clamp(1 - daysUntilDue / 7, 0, 1);
    if (daysUntilDue < 0) reviewUrgency = 1.0; // vencido
  }

  // errorSeverity
  const errorCount = ctx.errorSet.has(conceptId) ? 1 : 0;
  const errorSeverity = errorCount * (1 - mastery / 100);

  // prerequisiteGap — filhos bloqueados por este conceito
  const dependents = getDependents(ctx.curriculum, conceptId);
  let gapSum = 0;
  for (const depId of dependents) {
    const depMastery = ctx.mastery.get(depId) ?? 0;
    if (depMastery < 40) gapSum += (40 - depMastery) / 40;
  }
  const prerequisiteGap = dependents.length > 0 ? gapSum / dependents.length : 0;

  // noveltyBonus
  const noveltyBonus = !ctx.mastery.has(conceptId) ? 1.0 : mastery < 20 ? 0.7 : 0.3;

  // recentExposure — penalizar repetição imediata
  const lastPracticed = getLastPracticedAt(conceptId); // do episodic memory
  let recentExposure = 0.0;
  if (lastPracticed) {
    const hoursSince = hoursBetween(lastPracticed, now);
    if (hoursSince < 24) recentExposure = 1.0;
    else if (hoursSince < 168) recentExposure = 0.5;
  }

  return {
    goalRelevance,
    reviewUrgency,
    errorSeverity,
    prerequisiteGap,
    noveltyBonus,
    recentExposure,
  };
}
```

---

### 5.5 Fase 4 — Alocação de Time Budget

```typescript
interface PhaseBudget {
  warmup: number;
  lesson: number;
  practice: number;
  evaluation: number;
  reflection: number;
  memory_update: number;
}

interface BudgetConstraints {
  min: Record<SessionPhaseType, number>;
  max: Record<SessionPhaseType, number>;
  percent: Record<SessionPhaseType, number>;
}

const STANDARD_BUDGET: BudgetConstraints = {
  percent: {
    warmup: 0.10,
    lesson: 0.25,
    practice: 0.35,
    evaluation: 0.15,
    reflection: 0.10,
    memory_update: 0.05,
  },
  min: {
    warmup: 2,
    lesson: 5,
    practice: 8,
    evaluation: 3,
    reflection: 2,
    memory_update: 1,
  },
  max: {
    warmup: 5,
    lesson: 20,
    practice: 30,
    evaluation: 10,
    reflection: 8,
    memory_update: 3,
  },
};

const REVIEW_ONLY_BUDGET: BudgetConstraints = {
  percent: {
    warmup: 0.05,
    lesson: 0.05,
    practice: 0.50,
    evaluation: 0.30,
    reflection: 0.05,
    memory_update: 0.05,
  },
  min: STANDARD_BUDGET.min,
  max: STANDARD_BUDGET.max,
};

const EXAM_PREP_BUDGET: BudgetConstraints = {
  percent: {
    warmup: 0.08,
    lesson: 0.15,
    practice: 0.30,
    evaluation: 0.25,
    reflection: 0.12,
    memory_update: 0.10,
  },
  min: STANDARD_BUDGET.min,
  max: { ...STANDARD_BUDGET.max, evaluation: 15 },
};

function phase4_allocateBudget(
  timeBudgetMin: number,
  sessionType: SessionType,
  twinHints?: TwinPlanningHints,
): PhaseBudget {
  const constraints = selectBudgetConstraints(sessionType);
  let budget: PhaseBudget = {} as PhaseBudget;

  // Cálculo inicial por percentagem
  for (const phase of PHASE_TYPES) {
    const raw = timeBudgetMin * constraints.percent[phase];
    budget[phase] = clamp(raw, constraints.min[phase], constraints.max[phase]);
  }

  // Ajuste por frustração recente — mais reflection
  if (twinHints && twinHints.recentAbortRate > 0.2) {
    budget.reflection = Math.min(budget.reflection + 2, constraints.max.reflection);
    budget.practice = Math.max(budget.practice - 2, constraints.min.practice);
  }

  // Normalizar soma ≤ timeBudgetMin + 5
  const total = sum(Object.values(budget));
  const maxAllowed = timeBudgetMin + 5;
  if (total > maxAllowed) {
    const scale = maxAllowed / total;
    for (const phase of PHASE_TYPES) {
      budget[phase] = Math.max(
        constraints.min[phase],
        Math.floor(budget[phase] * scale),
      );
    }
  }

  return budget;
}

function selectBudgetConstraints(sessionType: SessionType): BudgetConstraints {
  switch (sessionType) {
    case 'review_only': return REVIEW_ONLY_BUDGET;
    case 'exam_prep': return EXAM_PREP_BUDGET;
    default: return STANDARD_BUDGET;
  }
}
```

---

### 5.6 Fase 5 — Montagem de Fases

```typescript
function phase5_assemblePhases(
  scored: ScoredCandidate[],
  budget: PhaseBudget,
  ctx: NormalizedContext,
  warnings: PlannerWarning[],
): ActivityPlan {
  const phases: PlannedPhase[] = [];
  const targetConceptIds = new Set<string>();

  // ── 5.1 WARM-UP ──
  const warmupConcepts = selectWarmupConcepts(scored, ctx, 3);
  warmupConcepts.forEach(c => targetConceptIds.add(c.conceptId));
  phases.push({
    type: 'warmup',
    durationMin: budget.warmup,
    conceptIds: warmupConcepts.map(c => c.conceptId),
    exerciseCount: Math.min(3, warmupConcepts.length * 2) || 2,
    priority: 1,
  });

  // ── 5.2 LESSON ──
  const lessonConcepts = selectLessonConcepts(scored, ctx, 2);
  lessonConcepts.forEach(c => targetConceptIds.add(c.conceptId));
  const lessonStyle = resolveTeachingStyle(lessonConcepts, ctx);
  phases.push({
    type: 'lesson',
    durationMin: budget.lesson,
    conceptIds: lessonConcepts.map(c => c.conceptId),
    style: lessonStyle,
    priority: 2,
  });

  // ── 5.3 PRACTICE ──
  const practiceConcepts = selectPracticeConcepts(scored, ctx, warnings);
  practiceConcepts.forEach(c => targetConceptIds.add(c.conceptId));
  const exerciseCount = Math.floor(budget.practice * 1.5);
  phases.push({
    type: 'practice',
    durationMin: budget.practice,
    conceptIds: practiceConcepts.map(c => c.conceptId),
    exerciseCount,
    format: 'mixed',
    priority: 3,
  });

  // ── 5.4 EVALUATION ──
  const evalConcepts = selectEvaluationConcepts(
    [...targetConceptIds],
    scored,
    5,
  );
  phases.push({
    type: 'evaluation',
    durationMin: budget.evaluation,
    conceptIds: evalConcepts,
    exerciseCount: Math.min(5, Math.max(3, Math.floor(budget.evaluation * 0.6))),
    format: 'quiz',
    priority: 4,
  });

  // ── 5.5 REFLECTION ──
  phases.push({
    type: 'reflection',
    durationMin: budget.reflection,
    conceptIds: [],
    priority: 5,
  });

  // ── 5.6 MEMORY UPDATE (background) ──
  phases.push({
    type: 'memory_update',
    durationMin: budget.memory_update,
    conceptIds: [],
    priority: 6,
  });

  const difficultyLevel = computeSessionDifficulty(scored, ctx);

  return {
    planId: generateId('plan'),
    sessionId: ctx.objectiveSelection.sessionId,
    packId: ctx.curriculum.packId,
    estimatedDurationMin: sum(phases.map(p => p.durationMin)),
    difficultyLevel,
    targetConceptIds: [...targetConceptIds],
    phases,
    rationale: buildRationale(scored, ctx, warnings),
    metadata: {
      reviewCount: practiceConcepts.filter(c => c.bucket === 'review').length,
      newConceptCount: lessonConcepts.filter(c => c.bucket === 'new').length,
      reinforcementCount: practiceConcepts.filter(c => c.bucket === 'reinforcement').length,
      algorithmVersion: '',
      plannerMode: 'deterministic',
    },
  };
}

// ── Selecção auxiliar ──

function selectWarmupConcepts(
  scored: ScoredCandidate[],
  ctx: NormalizedContext,
  max: number,
): ScoredCandidate[] {
  return scored
    .filter(c => {
      const m = ctx.mastery.get(c.conceptId) ?? 0;
      return m >= 60 && m <= 90;
    })
    .slice(0, max);
}

function selectLessonConcepts(
  scored: ScoredCandidate[],
  ctx: NormalizedContext,
  max: number,
): ScoredCandidate[] {
  const candidates = scored.filter(c => {
    if (c.bucket === 'new') return allPrerequisitesAbove(c.conceptId, ctx, 70);
    if (c.bucket === 'reinforcement') return true;
    return false;
  });
  return candidates.slice(0, max);
}

function selectPracticeConcepts(
  scored: ScoredCandidate[],
  ctx: NormalizedContext,
  warnings: PlannerWarning[],
): ScoredCandidate[] {
  const now = clock.now();
  const hasDueReview = ctx.reviewQueueActive.some(r => r.dueAt <= now);

  // Regra obrigatória: ≥1 review se fila vencida
  let selected: ScoredCandidate[] = [];
  if (hasDueReview) {
    const dueReviews = scored.filter(
      c => c.bucket === 'review' && c.reviewItem!.dueAt <= now,
    );
    if (dueReviews.length > 0) {
      selected.push(dueReviews[0]);
      warnings.push('REVIEW_FORCED');
    }
  }

  // Mistura 60% reinforcement / 30% review / 10% new
  const mixTargets = computePracticeMix(ctx.sessionType);
  const pools = {
    reinforcement: scored.filter(c => c.bucket === 'reinforcement'),
    review: scored.filter(c => c.bucket === 'review'),
    new: scored.filter(c => c.bucket === 'new'),
  };

  for (const [bucket, targetPct] of Object.entries(mixTargets)) {
    const pool = pools[bucket as CandidateBucket];
    const count = Math.ceil(8 * targetPct);
    for (const c of pool) {
      if (selected.length >= 8) break;
      if (!selected.find(s => s.conceptId === c.conceptId)) {
        selected.push(c);
      }
    }
  }

  // Preencher com top scored
  for (const c of scored) {
    if (selected.length >= 8) break;
    if (!selected.find(s => s.conceptId === c.conceptId)) {
      selected.push(c);
    }
  }

  return selected;
}

function resolveTeachingStyle(
  concepts: ScoredCandidate[],
  ctx: NormalizedContext,
): TeachingStyle {
  if (ctx.twinHints.preferredStyle) return ctx.twinHints.preferredStyle;

  const avgMastery = average(
    concepts.map(c => ctx.mastery.get(c.conceptId) ?? 0),
  );
  if (avgMastery < 50) return 'direct';
  if (avgMastery <= 75) return 'interactive';
  return 'socratic';
}

function computeSessionDifficulty(
  scored: ScoredCandidate[],
  ctx: NormalizedContext,
): number {
  const topConcepts = scored.slice(0, 5);
  let weighted = 0;
  let wSum = 0;
  for (const c of topConcepts) {
    const m = ctx.mastery.get(c.conceptId) ?? 0;
    const target = 0.3 + 0.5 * (m / 100) + ctx.difficultyBias * 0.1;
    const importance = ctx.curriculum.concepts.get(c.conceptId)!.importance;
    weighted += target * importance;
    wSum += importance;
  }
  let difficulty = wSum > 0 ? weighted / wSum : 0.5;
  if (ctx.sessionType === 'exam_prep') difficulty = Math.max(difficulty, 0.6);
  return clamp(difficulty, 0, 1);
}
```

---

### 5.7 Validação do Plano

```typescript
function validatePlan(plan: ActivityPlan, request: PlanRequest): ValidationResult {
  const errors: string[] = [];
  const corrections: Partial<ActivityPlan> = {};

  // Regra 1: soma durações
  const totalDuration = plan.phases.reduce((s, p) => s + p.durationMin, 0);
  if (totalDuration > request.timeBudgetMin + 5) {
    errors.push('DURATION_EXCEEDED');
    corrections.phases = scalePhaseDurations(plan.phases, request.timeBudgetMin);
  }

  // Regra 2: pelo menos 1 conceito em lesson ou practice
  const hasContent = plan.phases.some(
    p => (p.type === 'lesson' || p.type === 'practice') && p.conceptIds.length > 0,
  );
  if (!hasContent) {
    errors.push('EMPTY_CONTENT');
  }

  // Regra 3: conceitos ⊆ desbloqueados
  const unlocked = new Set(
    computeUnlockedConcepts(request.curriculum, request.masterySnapshot, request.blockedConceptIds),
  );
  const invalidConcepts = plan.targetConceptIds.filter(id => !unlocked.has(id));
  if (invalidConcepts.length > 0) {
    errors.push('INVALID_CONCEPTS');
  }

  // Regra 4: difficulty ∈ [0,1]
  if (plan.difficultyLevel < 0 || plan.difficultyLevel > 1) {
    errors.push('INVALID_DIFFICULTY');
    corrections.difficultyLevel = clamp(plan.difficultyLevel, 0, 1);
  }

  // Regra 5: review obrigatória
  const now = clock.now();
  const hasDueReview = request.reviewQueue.some(r => r.dueAt <= now);
  if (hasDueReview) {
    const dueIds = request.reviewQueue
      .filter(r => r.dueAt <= now)
      .map(r => r.conceptId);
    const planHasReview = plan.phases.some(
      p =>
        (p.type === 'practice' || p.type === 'evaluation') &&
        p.conceptIds.some(id => dueIds.includes(id)),
    );
    if (!planHasReview) errors.push('MISSING_REQUIRED_REVIEW');
  }

  return { valid: errors.length === 0, errors, corrections };
}
```

---

### 5.8 Refinamento LLM

```typescript
async function tryLlmRefinement(
  basePlan: ActivityPlan,
  request: PlanRequest,
  warnings: PlannerWarning[],
): Promise<ActivityPlan> {
  try {
    const agentResponse = await plannerAgent.invoke({
      basePlan,
      twinSummary: request.twinHints,
      masteryMap: Object.fromEntries(request.masterySnapshot),
      reviewQueue: request.reviewQueue,
      timeoutMs: config.planner.llmPlannerTimeoutMs,
    });

    const parsed = parseSessionPlanJson(agentResponse.text);
    const merged = mergePlans(basePlan, parsed); // LLM não pode violar invariantes
    return merged;
  } catch {
    warnings.push('LLM_FALLBACK' as PlannerWarning);
    return basePlan;
  }
}

function mergePlans(base: ActivityPlan, refined: LlmSessionPlan): ActivityPlan {
  // LLM pode: reordenar conceptIds, ajustar exerciseCount, tweak durationMin ±20%
  // LLM não pode: remover review obrigatória, adicionar conceitos bloqueados
  return {
    ...base,
    phases: base.phases.map((phase, i) => ({
      ...phase,
      durationMin: clamp(
        refined.phases[i]?.durationMin ?? phase.durationMin,
        phase.durationMin * 0.8,
        phase.durationMin * 1.2,
      ),
      exerciseCount: refined.phases[i]?.exerciseCount ?? phase.exerciseCount,
      conceptIds: validateConceptIds(
        refined.phases[i]?.topics ?? phase.conceptIds,
        base.targetConceptIds,
      ),
    })),
    rationale: refined.rationale || base.rationale,
    difficultyLevel: clamp(refined.difficultyLevel ?? base.difficultyLevel, 0, 1),
    metadata: { ...base.metadata, plannerMode: 'llm_refined' },
  };
}
```

---

## 6. Tabelas de Decisão

### 6.1 Estilo de ensino

| Mastery médio | Twin preference | Resultado |
|---------------|-----------------|-----------|
| < 50 | qualquer | `direct` |
| 50–75 | qualquer | `interactive` |
| > 75 | qualquer | `socratic` |
| qualquer | definido | preference override |

### 6.2 Mix Practice por sessionType

| Bucket | standard | review_only | exam_prep |
|--------|----------|-------------|-----------|
| reinforcement | 60% | 50% | 40% |
| review | 30% | 50% | 40% |
| new | 10% | 0% | 20% |

### 6.3 Acções em violação

| Violação | Acção automática |
|----------|------------------|
| DURATION_EXCEEDED | Escalar fases proporcionalmente |
| EMPTY_CONTENT | Inserir top-1 scored em practice |
| INVALID_CONCEPTS | Remover inválidos |
| MISSING_REQUIRED_REVIEW | Inserir 1º review vencido em practice |

---

## 7. Exemplo Completo

**Input:**
- `timeBudgetMin`: 45
- Meta: "English A1 — Greetings"
- 2 reviews vencidas (`greet-hello`, `greet-goodbye`)
- Mastery médio: 55
- `sessionType`: standard

**Output:**

```json
{
  "planId": "plan_abc123",
  "sessionId": "sess_xyz789",
  "packId": "english-a1",
  "estimatedDurationMin": 43,
  "difficultyLevel": 0.52,
  "targetConceptIds": ["greet-hello", "greet-goodbye", "intro-name"],
  "phases": [
    {
      "type": "warmup",
      "durationMin": 4,
      "conceptIds": ["greet-hello"],
      "exerciseCount": 2,
      "priority": 1
    },
    {
      "type": "lesson",
      "durationMin": 11,
      "conceptIds": ["intro-name"],
      "style": "interactive",
      "priority": 2
    },
    {
      "type": "practice",
      "durationMin": 15,
      "conceptIds": ["greet-hello", "greet-goodbye", "intro-name"],
      "exerciseCount": 8,
      "format": "mixed",
      "priority": 3
    },
    {
      "type": "evaluation",
      "durationMin": 7,
      "conceptIds": ["greet-hello", "intro-name"],
      "exerciseCount": 4,
      "format": "quiz",
      "priority": 4
    },
    {
      "type": "reflection",
      "durationMin": 4,
      "conceptIds": [],
      "priority": 5
    },
    {
      "type": "memory_update",
      "durationMin": 2,
      "conceptIds": [],
      "priority": 6
    }
  ],
  "rationale": "Priorizadas 2 revisões vencidas; conceito novo intro-name desbloqueado com greet-hello ≥ 72.",
  "metadata": {
    "reviewCount": 2,
    "newConceptCount": 1,
    "reinforcementCount": 0,
    "algorithmVersion": "planner_v2.0.0",
    "plannerMode": "deterministic"
  }
}
```

---

## 8. Critérios de Aceite

| ID | Critério | Verificação |
|----|----------|-------------|
| AC-M05-01-01 | `createPlan()` completa em < 200 ms (determinístico) | Benchmark |
| AC-M05-01-02 | Fila review vencida → ≥1 conceito em practice/evaluation | Unit test |
| AC-M05-01-03 | Todos bloqueados → `NO_UNLOCKED_CONCEPTS` | Unit test |
| AC-M05-01-04 | Budget 15 min respeita mínimos de fase | Unit test |
| AC-M05-01-05 | `review_only` exclui bucket New | Unit test |
| AC-M05-01-06 | `exam_prep` inclui mastery ≥80 e difficulty ≥0.6 | Unit test |
| AC-M05-01-07 | Error memory alta → conceito em reinforcement | Integration |
| AC-M05-01-08 | LLM timeout → fallback determinístico | Integration |
| AC-M05-01-09 | Validação corrige DURATION_EXCEEDED automaticamente | Unit test |
| AC-M05-01-10 | Pseudocódigo cobre 5 fases internas documentadas | Review |

---

## 9. Referências

- [00_README.md](./00_README.md) — visão do módulo
- [06_Objective_Selection.md](./06_Objective_Selection.md) — input `objectiveSelection`
- [03_Difficulty_Score.md](./03_Difficulty_Score.md) — `difficultyLevel` do plano
- M08 [02_Planner.md](../M08_Multi_Agent/02_Planner.md) — agente LLM
- Fase 1 `02_Lesson_Planner.md`

---

*O PlannerEngine equilibra revisão espaçada, novos conteúdos e reforço de erros — maximizando aprendizagem no tempo disponível.*
