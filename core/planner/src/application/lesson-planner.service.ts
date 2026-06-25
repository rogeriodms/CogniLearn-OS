import { createPlanId, ValidationError } from '@cognilearn/shared';
import { PlannerError } from '../domain/planner-error.js';
import {
  allPrerequisitesAbove,
  computeUnlockedConcepts,
  getDependents,
  isAncestorOfAnyGoal,
} from '../domain/curriculum-utils.js';
import type {
  ActivityPlan,
  CandidateBucket,
  ConceptCandidate,
  NormalizedContext,
  PhaseBudget,
  PlanRequest,
  PlanResult,
  PlannedPhase,
  PlannerDebugInfo,
  PlannerWarning,
  ScoredCandidate,
  ScoreFactors,
  SessionPhaseType,
  SessionType,
  TeachingStyle,
  TwinPlanningHints,
  ValidationResult,
} from '../domain/types.js';
import { getClock } from '../utils/clock.js';
import { average, clamp, daysBetween, hoursBetween, sum } from '../utils/math.js';

export const PLANNER_ALGORITHM_VERSION = 'planner_v2.0.0';

const PHASE_TYPES: SessionPhaseType[] = [
  'warmup',
  'lesson',
  'practice',
  'evaluation',
  'reflection',
  'memory_update',
];

const BUCKET_WEIGHTS: Record<CandidateBucket, number> = {
  review: 1.0,
  reinforcement: 0.85,
  new: 0.7,
};

const DEFAULT_WEIGHTS = {
  w_goal: 0.3,
  w_review: 0.25,
  w_error: 0.2,
  w_gap: 0.1,
  w_novelty: 0.1,
  w_fatigue: 0.05,
};

interface BudgetConstraints {
  min: Record<SessionPhaseType, number>;
  max: Record<SessionPhaseType, number>;
  percent: Record<SessionPhaseType, number>;
}

const STANDARD_BUDGET: BudgetConstraints = {
  percent: {
    warmup: 0.1,
    lesson: 0.25,
    practice: 0.35,
    evaluation: 0.15,
    reflection: 0.1,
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
    practice: 0.5,
    evaluation: 0.3,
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
    practice: 0.3,
    evaluation: 0.25,
    reflection: 0.12,
    memory_update: 0.1,
  },
  min: STANDARD_BUDGET.min,
  max: { ...STANDARD_BUDGET.max, evaluation: 15 },
};

const PRACTICE_MIX: Record<SessionType, Record<CandidateBucket, number>> = {
  standard: { reinforcement: 0.6, review: 0.3, new: 0.1 },
  review_only: { reinforcement: 0.5, review: 0.5, new: 0 },
  exam_prep: { reinforcement: 0.4, review: 0.4, new: 0.2 },
};

export interface PlannerPort {
  createPlan(request: PlanRequest): Promise<PlanResult>;
  validatePlan(plan: ActivityPlan, request: PlanRequest): ValidationResult;
}

export class LessonPlannerService implements PlannerPort {
  async createPlan(request: PlanRequest): Promise<PlanResult> {
    if (request.timeBudgetMin < 15 || request.timeBudgetMin > 120) {
      throw new ValidationError('timeBudgetMin must be between 15 and 120');
    }
    if (request.curriculum.concepts.size === 0) {
      throw new ValidationError('curriculum must contain at least one concept');
    }

    const warnings: PlannerWarning[] = [];
    const now = getClock().now();

    const normalized = this.phase1Normalize(request, now, warnings);

    if (normalized.unlockedConceptIds.length === 0) {
      throw new PlannerError('NO_UNLOCKED_CONCEPTS', request.packId);
    }

    const candidates = this.phase2BuildCandidates(normalized, warnings);

    if (candidates.length === 0) {
      throw new PlannerError('NO_CANDIDATES', request.packId);
    }

    const scored = this.phase3ScoreAndSort(candidates, normalized);
    const budget = this.phase4AllocateBudget(
      request.timeBudgetMin,
      request.sessionType,
      normalized.twinHints,
    );

    let plan = this.phase5AssemblePhases(scored, budget, normalized, warnings, request);

    const validation = this.validatePlan(plan, request);
    if (!validation.valid && validation.corrections) {
      plan = this.applyCorrections(plan, validation, request, scored);
    }

    return {
      plan: {
        ...plan,
        metadata: {
          ...plan.metadata,
          algorithmVersion: PLANNER_ALGORITHM_VERSION,
          plannerMode: 'deterministic',
        },
      },
      debug: this.buildDebugInfo(candidates, scored, budget, warnings),
    };
  }

  validatePlan(plan: ActivityPlan, request: PlanRequest): ValidationResult {
    const errors: string[] = [];
    const corrections: Partial<ActivityPlan> = {};

    const totalDuration = plan.phases.reduce((total, phase) => total + phase.durationMin, 0);
    if (totalDuration > request.timeBudgetMin + 5) {
      errors.push('DURATION_EXCEEDED');
      corrections.phases = this.scalePhaseDurations(plan.phases, request.timeBudgetMin);
    }

    const hasContent = plan.phases.some(
      (phase) =>
        (phase.type === 'lesson' || phase.type === 'practice') && phase.conceptIds.length > 0,
    );
    if (!hasContent) {
      errors.push('EMPTY_CONTENT');
    }

    const unlocked = new Set(
      computeUnlockedConcepts(
        request.curriculum,
        request.masterySnapshot,
        request.blockedConceptIds,
      ),
    );
    const invalidConcepts = plan.targetConceptIds.filter((id) => !unlocked.has(id));
    if (invalidConcepts.length > 0) {
      errors.push('INVALID_CONCEPTS');
    }

    if (plan.difficultyLevel < 0 || plan.difficultyLevel > 1) {
      errors.push('INVALID_DIFFICULTY');
      corrections.difficultyLevel = clamp(plan.difficultyLevel, 0, 1);
    }

    const now = getClock().now();
    const hasDueReview = request.reviewQueue.some((item) => item.dueAt <= now);
    if (hasDueReview) {
      const dueIds = request.reviewQueue
        .filter((item) => item.dueAt <= now)
        .map((item) => item.conceptId);
      const planHasReview = plan.phases.some(
        (phase) =>
          (phase.type === 'practice' || phase.type === 'evaluation') &&
          phase.conceptIds.some((id) => dueIds.includes(id)),
      );
      if (!planHasReview) {
        errors.push('MISSING_REQUIRED_REVIEW');
      }
    }

    return { valid: errors.length === 0, errors, corrections };
  }

  private phase1Normalize(
    request: PlanRequest,
    now: Date,
    _warnings: PlannerWarning[],
  ): NormalizedContext {
    const { curriculum, masterySnapshot, reviewQueue, objectiveSelection } = request;

    const unlockedConceptIds = computeUnlockedConcepts(
      curriculum,
      masterySnapshot,
      request.blockedConceptIds,
    );

    const relevantConceptIds = unlockedConceptIds.filter((id) =>
      objectiveSelection.priorityConceptIds.includes(id),
    );
    const effectiveRelevant =
      relevantConceptIds.length > 0 ? relevantConceptIds : unlockedConceptIds;

    const reviewQueueActive = [...reviewQueue]
      .map((item) => {
        const daysUntilDue = daysBetween(now, item.dueAt);
        if (daysUntilDue > 7) {
          return { ...item, priority: 'low' as const };
        }
        return item;
      })
      .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());

    let weightedSum = 0;
    let weightTotal = 0;
    for (const id of effectiveRelevant) {
      const concept = curriculum.concepts.get(id);
      if (!concept) continue;
      const mastery = masterySnapshot.get(id) ?? 0;
      weightedSum += mastery * concept.importance;
      weightTotal += concept.importance;
    }
    const globalMastery = weightTotal > 0 ? weightedSum / weightTotal : 0;

    const twinHints: TwinPlanningHints = {
      preferredStyle: 'interactive',
      frustrationTolerance: 0.5,
      avgSessionDurationMin: request.timeBudgetMin,
      recentAbortRate: 0,
      ...request.twinHints,
    };

    return {
      unlockedConceptIds,
      relevantConceptIds: effectiveRelevant,
      globalMastery,
      reviewQueueActive,
      errorSet: new Set(request.errorConceptIds),
      goalConceptIds: new Set(objectiveSelection.priorityConceptIds),
      difficultyBias: clamp(request.difficultyBias ?? 0, -1, 1),
      sessionType: request.sessionType,
      twinHints,
      mastery: masterySnapshot,
      curriculum,
      objectiveSelection,
      lastPracticedAt: request.lastPracticedAt ?? new Map(),
    };
  }

  private phase2BuildCandidates(
    ctx: NormalizedContext,
    warnings: PlannerWarning[],
  ): ConceptCandidate[] {
    const candidates: ConceptCandidate[] = [];
    const now = getClock().now();
    const seen = new Set<string>();

    for (const item of ctx.reviewQueueActive) {
      if (!ctx.relevantConceptIds.includes(item.conceptId)) continue;
      if (item.dueAt > now && ctx.sessionType !== 'exam_prep') {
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

    for (const id of ctx.relevantConceptIds) {
      if (seen.has(id)) continue;
      const mastery = ctx.mastery.get(id) ?? 0;
      const hasError = ctx.errorSet.has(id);
      const inReinforcementBand = mastery >= 40 && mastery < 80;

      if (inReinforcementBand || hasError) {
        candidates.push({
          conceptId: id,
          bucket: 'reinforcement',
          baseWeight: BUCKET_WEIGHTS.reinforcement,
        });
        seen.add(id);
      }
    }

    if (ctx.sessionType !== 'review_only') {
      for (const id of ctx.relevantConceptIds) {
        if (seen.has(id)) continue;
        const mastery = ctx.mastery.get(id) ?? 0;

        if (mastery >= 80 && ctx.sessionType !== 'exam_prep') continue;

        if (mastery < 40 || !ctx.mastery.has(id)) {
          candidates.push({
            conceptId: id,
            bucket: 'new',
            baseWeight: BUCKET_WEIGHTS.new,
          });
          seen.add(id);
        }
      }
    }

    if (candidates.filter((candidate) => candidate.bucket === 'new').length === 0) {
      warnings.push('NO_NEW_CONCEPTS');
    }

    return candidates;
  }

  private phase3ScoreAndSort(
    candidates: ConceptCandidate[],
    ctx: NormalizedContext,
  ): ScoredCandidate[] {
    const now = getClock().now();

    const scored = candidates.map((candidate) => {
      const factors = this.computeScoreFactors(candidate, ctx, now);
      const score =
        DEFAULT_WEIGHTS.w_goal * factors.goalRelevance +
        DEFAULT_WEIGHTS.w_review * factors.reviewUrgency +
        DEFAULT_WEIGHTS.w_error * factors.errorSeverity +
        DEFAULT_WEIGHTS.w_gap * factors.prerequisiteGap +
        DEFAULT_WEIGHTS.w_novelty * factors.noveltyBonus -
        DEFAULT_WEIGHTS.w_fatigue * factors.recentExposure;

      return {
        ...candidate,
        score: score * candidate.baseWeight,
        factors,
      };
    });

    return scored.sort((a, b) => b.score - a.score);
  }

  private computeScoreFactors(
    candidate: ConceptCandidate,
    ctx: NormalizedContext,
    now: Date,
  ): ScoreFactors {
    const { conceptId } = candidate;
    const mastery = ctx.mastery.get(conceptId) ?? 0;

    let goalRelevance = 0;
    if (ctx.goalConceptIds.has(conceptId)) {
      goalRelevance = 1;
    } else if (isAncestorOfAnyGoal(conceptId, ctx.goalConceptIds, ctx.curriculum)) {
      goalRelevance = ctx.objectiveSelection.ancestorWeight;
    }

    let reviewUrgency = 0;
    if (candidate.reviewItem) {
      const daysUntilDue = daysBetween(now, candidate.reviewItem.dueAt);
      reviewUrgency = clamp(1 - daysUntilDue / 7, 0, 1);
      if (daysUntilDue < 0) reviewUrgency = 1;
    }

    const errorCount = ctx.errorSet.has(conceptId) ? 1 : 0;
    const errorSeverity = errorCount * (1 - mastery / 100);

    const dependents = getDependents(ctx.curriculum, conceptId);
    let gapSum = 0;
    for (const depId of dependents) {
      const depMastery = ctx.mastery.get(depId) ?? 0;
      if (depMastery < 40) gapSum += (40 - depMastery) / 40;
    }
    const prerequisiteGap = dependents.length > 0 ? gapSum / dependents.length : 0;

    const noveltyBonus = !ctx.mastery.has(conceptId) ? 1 : mastery < 20 ? 0.7 : 0.3;

    const lastPracticed = ctx.lastPracticedAt.get(conceptId);
    let recentExposure = 0;
    if (lastPracticed) {
      const hoursSince = hoursBetween(lastPracticed, now);
      if (hoursSince < 24) recentExposure = 1;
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

  private phase4AllocateBudget(
    timeBudgetMin: number,
    sessionType: SessionType,
    twinHints?: TwinPlanningHints,
  ): PhaseBudget {
    const constraints = this.selectBudgetConstraints(sessionType);
    const budget = {} as PhaseBudget;

    for (const phase of PHASE_TYPES) {
      const raw = timeBudgetMin * constraints.percent[phase];
      budget[phase] = clamp(raw, constraints.min[phase], constraints.max[phase]);
    }

    if (twinHints && twinHints.recentAbortRate > 0.2) {
      budget.reflection = Math.min(budget.reflection + 2, constraints.max.reflection);
      budget.practice = Math.max(budget.practice - 2, constraints.min.practice);
    }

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

  private selectBudgetConstraints(sessionType: SessionType): BudgetConstraints {
    switch (sessionType) {
      case 'review_only':
        return REVIEW_ONLY_BUDGET;
      case 'exam_prep':
        return EXAM_PREP_BUDGET;
      default:
        return STANDARD_BUDGET;
    }
  }

  private phase5AssemblePhases(
    scored: ScoredCandidate[],
    budget: PhaseBudget,
    ctx: NormalizedContext,
    warnings: PlannerWarning[],
    request: PlanRequest,
  ): ActivityPlan {
    const phases: PlannedPhase[] = [];
    const targetConceptIds = new Set<string>();

    const warmupConcepts = this.selectWarmupConcepts(scored, ctx, 3);
    warmupConcepts.forEach((candidate) => targetConceptIds.add(candidate.conceptId));
    phases.push({
      type: 'warmup',
      durationMin: budget.warmup,
      conceptIds: warmupConcepts.map((candidate) => candidate.conceptId),
      exerciseCount: Math.min(3, warmupConcepts.length * 2) || 2,
      priority: 1,
    });

    const lessonConcepts = this.selectLessonConcepts(scored, ctx, 2);
    lessonConcepts.forEach((candidate) => targetConceptIds.add(candidate.conceptId));
    phases.push({
      type: 'lesson',
      durationMin: budget.lesson,
      conceptIds: lessonConcepts.map((candidate) => candidate.conceptId),
      style: this.resolveTeachingStyle(lessonConcepts, ctx),
      priority: 2,
    });

    const practiceConcepts = this.selectPracticeConcepts(scored, ctx, warnings);
    practiceConcepts.forEach((candidate) => targetConceptIds.add(candidate.conceptId));
    phases.push({
      type: 'practice',
      durationMin: budget.practice,
      conceptIds: practiceConcepts.map((candidate) => candidate.conceptId),
      exerciseCount: Math.floor(budget.practice * 1.5),
      format: 'mixed',
      priority: 3,
    });

    const evalConcepts = this.selectEvaluationConcepts([...targetConceptIds], scored, 5);
    phases.push({
      type: 'evaluation',
      durationMin: budget.evaluation,
      conceptIds: evalConcepts,
      exerciseCount: Math.min(5, Math.max(3, Math.floor(budget.evaluation * 0.6))),
      format: 'quiz',
      priority: 4,
    });

    phases.push({
      type: 'reflection',
      durationMin: budget.reflection,
      conceptIds: [],
      priority: 5,
    });

    phases.push({
      type: 'memory_update',
      durationMin: budget.memory_update,
      conceptIds: [],
      priority: 6,
    });

    const difficultyLevel = this.computeSessionDifficulty(scored, ctx);

    return {
      planId: createPlanId(crypto.randomUUID()),
      sessionId: request.sessionId,
      packId: request.packId,
      estimatedDurationMin: sum(phases.map((phase) => phase.durationMin)),
      difficultyLevel,
      targetConceptIds: [...targetConceptIds],
      phases,
      rationale: this.buildRationale(scored, ctx, warnings),
      metadata: {
        reviewCount: practiceConcepts.filter((candidate) => candidate.bucket === 'review').length,
        newConceptCount: lessonConcepts.filter((candidate) => candidate.bucket === 'new').length,
        reinforcementCount: practiceConcepts.filter(
          (candidate) => candidate.bucket === 'reinforcement',
        ).length,
        algorithmVersion: '',
        plannerMode: 'deterministic',
      },
    };
  }

  private selectWarmupConcepts(
    scored: ScoredCandidate[],
    ctx: NormalizedContext,
    max: number,
  ): ScoredCandidate[] {
    return scored
      .filter((candidate) => {
        const mastery = ctx.mastery.get(candidate.conceptId) ?? 0;
        return mastery >= 60 && mastery <= 90;
      })
      .slice(0, max);
  }

  private selectLessonConcepts(
    scored: ScoredCandidate[],
    ctx: NormalizedContext,
    max: number,
  ): ScoredCandidate[] {
    const candidates = scored.filter((candidate) => {
      if (candidate.bucket === 'new') {
        return allPrerequisitesAbove(candidate.conceptId, ctx.mastery, ctx.curriculum, 70);
      }
      if (candidate.bucket === 'reinforcement') return true;
      return false;
    });
    return candidates.slice(0, max);
  }

  private selectPracticeConcepts(
    scored: ScoredCandidate[],
    ctx: NormalizedContext,
    warnings: PlannerWarning[],
  ): ScoredCandidate[] {
    const now = getClock().now();
    const hasDueReview = ctx.reviewQueueActive.some((item) => item.dueAt <= now);

    const selected: ScoredCandidate[] = [];

    if (hasDueReview) {
      const dueReviews = scored.filter(
        (candidate) =>
          candidate.bucket === 'review' && candidate.reviewItem && candidate.reviewItem.dueAt <= now,
      );
      if (dueReviews.length > 0) {
        selected.push(dueReviews[0]!);
        warnings.push('REVIEW_FORCED');
      }
    }

    const mixTargets = PRACTICE_MIX[ctx.sessionType];
    const pools = {
      reinforcement: scored.filter((candidate) => candidate.bucket === 'reinforcement'),
      review: scored.filter((candidate) => candidate.bucket === 'review'),
      new: scored.filter((candidate) => candidate.bucket === 'new'),
    };

    for (const [bucket, targetPct] of Object.entries(mixTargets)) {
      const pool = pools[bucket as CandidateBucket];
      const count = Math.ceil(8 * targetPct);
      for (let i = 0; i < count && i < pool.length; i++) {
        const candidate = pool[i]!;
        if (selected.length >= 8) break;
        if (!selected.find((entry) => entry.conceptId === candidate.conceptId)) {
          selected.push(candidate);
        }
      }
    }

    for (const candidate of scored) {
      if (selected.length >= 8) break;
      if (!selected.find((entry) => entry.conceptId === candidate.conceptId)) {
        selected.push(candidate);
      }
    }

    return selected;
  }

  private selectEvaluationConcepts(
    targetIds: string[],
    scored: ScoredCandidate[],
    max: number,
  ): string[] {
    const fromTarget = targetIds.slice(0, max);
    if (fromTarget.length >= max) return fromTarget;

    for (const candidate of scored) {
      if (fromTarget.length >= max) break;
      if (!fromTarget.includes(candidate.conceptId)) {
        fromTarget.push(candidate.conceptId);
      }
    }

    return fromTarget;
  }

  private resolveTeachingStyle(
    concepts: ScoredCandidate[],
    ctx: NormalizedContext,
  ): TeachingStyle {
    if (ctx.twinHints.preferredStyle) return ctx.twinHints.preferredStyle;

    const avgMastery = average(concepts.map((candidate) => ctx.mastery.get(candidate.conceptId) ?? 0));
    if (avgMastery < 50) return 'direct';
    if (avgMastery <= 75) return 'interactive';
    return 'socratic';
  }

  private computeSessionDifficulty(
    scored: ScoredCandidate[],
    ctx: NormalizedContext,
  ): number {
    const topConcepts = scored.slice(0, 5);
    let weighted = 0;
    let weightSum = 0;

    for (const candidate of topConcepts) {
      const mastery = ctx.mastery.get(candidate.conceptId) ?? 0;
      const target = 0.3 + 0.5 * (mastery / 100) + ctx.difficultyBias * 0.1;
      const concept = ctx.curriculum.concepts.get(candidate.conceptId);
      if (!concept) continue;
      weighted += target * concept.importance;
      weightSum += concept.importance;
    }

    let difficulty = weightSum > 0 ? weighted / weightSum : 0.5;
    if (ctx.sessionType === 'exam_prep') difficulty = Math.max(difficulty, 0.6);
    return clamp(difficulty, 0, 1);
  }

  private buildRationale(
    scored: ScoredCandidate[],
    ctx: NormalizedContext,
    warnings: PlannerWarning[],
  ): string {
    const reviewCount = scored.filter((candidate) => candidate.bucket === 'review').length;
    const newCount = scored.filter((candidate) => candidate.bucket === 'new').length;
    const parts = [
      `Prioritized ${reviewCount} reviews and ${newCount} new concepts.`,
      `Global mastery ${ctx.globalMastery.toFixed(0)}%.`,
    ];
    if (warnings.includes('REVIEW_FORCED')) {
      parts.push('Due review items were forced into practice.');
    }
    return parts.join(' ');
  }

  private scalePhaseDurations(phases: PlannedPhase[], timeBudgetMin: number): PlannedPhase[] {
    const total = sum(phases.map((phase) => phase.durationMin));
    if (total <= timeBudgetMin) return phases;

    const constraints = STANDARD_BUDGET;
    const scale = timeBudgetMin / total;

    return phases.map((phase) => ({
      ...phase,
      durationMin: Math.max(
        constraints.min[phase.type],
        Math.floor(phase.durationMin * scale),
      ),
    }));
  }

  private applyCorrections(
    plan: ActivityPlan,
    validation: ValidationResult,
    request: PlanRequest,
    scored: ScoredCandidate[],
  ): ActivityPlan {
    let updated = { ...plan, ...validation.corrections };

    if (validation.errors.includes('EMPTY_CONTENT') && scored.length > 0) {
      const top = scored[0]!;
      updated = {
        ...updated,
        phases: updated.phases.map((phase) =>
          phase.type === 'practice'
            ? { ...phase, conceptIds: [top.conceptId] }
            : phase,
        ),
        targetConceptIds: [...new Set([...updated.targetConceptIds, top.conceptId])],
      };
    }

    if (validation.errors.includes('INVALID_CONCEPTS')) {
      const unlocked = new Set(
        computeUnlockedConcepts(
          request.curriculum,
          request.masterySnapshot,
          request.blockedConceptIds,
        ),
      );
      updated = {
        ...updated,
        targetConceptIds: updated.targetConceptIds.filter((id) => unlocked.has(id)),
        phases: updated.phases.map((phase) => ({
          ...phase,
          conceptIds: phase.conceptIds.filter((id) => unlocked.has(id)),
        })),
      };
    }

    if (validation.errors.includes('MISSING_REQUIRED_REVIEW')) {
      const now = getClock().now();
      const dueReview = request.reviewQueue.find((item) => item.dueAt <= now);
      if (dueReview) {
        updated = {
          ...updated,
          phases: updated.phases.map((phase) =>
            phase.type === 'practice'
              ? {
                  ...phase,
                  conceptIds: [...new Set([...phase.conceptIds, dueReview.conceptId])],
                }
              : phase,
          ),
          targetConceptIds: [...new Set([...updated.targetConceptIds, dueReview.conceptId])],
        };
      }
    }

    return updated;
  }

  private buildDebugInfo(
    candidates: ConceptCandidate[],
    scored: ScoredCandidate[],
    budget: PhaseBudget,
    warnings: PlannerWarning[],
  ): PlannerDebugInfo {
    return {
      candidateCount: candidates.length,
      bucketCounts: {
        review: candidates.filter((candidate) => candidate.bucket === 'review').length,
        reinforcement: candidates.filter((candidate) => candidate.bucket === 'reinforcement')
          .length,
        new: candidates.filter((candidate) => candidate.bucket === 'new').length,
      },
      topScored: scored.slice(0, 5).map((candidate) => ({
        conceptId: candidate.conceptId,
        score: candidate.score,
        bucket: candidate.bucket,
      })),
      budgetAllocation: budget,
      warnings,
    };
  }
}
