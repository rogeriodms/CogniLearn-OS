import type { ActivityPlan } from '@cognilearn/planner';
import { clamp, variance } from '../utils/math.js';
import type {
  AttemptRecord,
  SessionMetadata,
  SessionScore,
  SessionScoreInput,
} from './types.js';
import { scoreToGrade } from './types.js';

export const SESSION_SCORE_WEIGHTS = {
  performance: 0.45,
  engagement: 0.2,
  progress: 0.25,
  consistency: 0.1,
} as const;

const PHASE_WEIGHTS: Record<string, number> = {
  evaluation: 1.0,
  practice: 0.7,
  warmup: 0.3,
  lesson: 0,
  reflection: 0,
};

function computePerformance(attempts: AttemptRecord[]): number {
  const evaluative = attempts.filter((attempt) => attempt.phase !== 'lesson');
  if (evaluative.length === 0) return 0.5;

  let numerator = 0;
  let denominator = 0;

  for (const attempt of evaluative) {
    const phaseWeight = PHASE_WEIGHTS[attempt.phase] ?? 0.7;
    const score = attempt.correct ? 1 : (attempt.partialCredit ?? 0);
    numerator += score * attempt.difficulty * phaseWeight;
    denominator += attempt.difficulty * phaseWeight;
  }

  return denominator > 0 ? numerator / denominator : 0.5;
}

function computeEngagement(meta: SessionMetadata): number {
  const completionRate = meta.phasesCompleted / Math.max(meta.phasesPlanned, 1);
  const activeTimeRatio = clamp(meta.activeDurationMs / Math.max(meta.totalDurationMs, 1), 0, 1);
  const abortRate = meta.abortedExercises / Math.max(meta.totalExercises, 1);

  let engagement =
    0.4 * completionRate + 0.3 * activeTimeRatio + 0.3 * (1 - abortRate);

  const actualMinutes = meta.totalDurationMs / 60_000;
  if (!meta.explicitAbort && actualMinutes < meta.plannedDurationMin * 0.5) {
    engagement -= 0.15;
  }

  return clamp(engagement, 0, 1);
}

function countNewConceptsTouched(attempts: AttemptRecord[], plan: ActivityPlan): number {
  const lessonConcepts = new Set(
    plan.phases
      .filter((phase) => phase.type === 'lesson')
      .flatMap((phase) => phase.conceptIds),
  );
  const touched = new Set(
    attempts
      .filter((attempt) => lessonConcepts.has(attempt.conceptId))
      .map((attempt) => attempt.conceptId),
  );
  return touched.size;
}

function computeProgress(
  masteryDeltas: Map<string, number>,
  plan: ActivityPlan,
  attempts: AttemptRecord[],
): number {
  const deltas = [...masteryDeltas.values()];
  const avgDelta = deltas.length > 0 ? deltas.reduce((sum, delta) => sum + delta, 0) / deltas.length : 0;
  const masteryDeltaNorm = clamp(avgDelta / 10, 0, 1);

  const newPlanned = plan.metadata.newConceptCount;
  const newTouched = countNewConceptsTouched(attempts, plan);
  const newConceptsRatio = newPlanned > 0 ? newTouched / newPlanned : 1;

  const reviewAttempts = attempts.filter((attempt) => attempt.isReview);
  const reviewSuccess = reviewAttempts.filter((attempt) => attempt.correct).length;
  const reviewSuccessRate =
    reviewAttempts.length > 0 ? reviewSuccess / reviewAttempts.length : 1;

  return clamp(
    0.5 * masteryDeltaNorm + 0.3 * newConceptsRatio + 0.2 * reviewSuccessRate,
    0,
    1,
  );
}

function computeConsistency(attempts: AttemptRecord[]): number {
  const scores = attempts
    .filter((attempt) => attempt.phase !== 'lesson')
    .map((attempt) => (attempt.correct ? 1 : (attempt.partialCredit ?? 0)));

  if (scores.length === 0) return 0.5;

  const performanceNorm = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  let consistencyNorm = 1 - clamp(variance(scores) * 2, 0, 1);

  if (performanceNorm > 0.9) {
    consistencyNorm = clamp(consistencyNorm + 0.05, 0, 1);
  }

  return consistencyNorm;
}

export class SessionScoreCalculator {
  compute(input: SessionScoreInput): SessionScore {
    const performance = computePerformance(input.attempts);
    const engagement = computeEngagement(input.metadata);
    const progress = computeProgress(input.masteryDeltas, input.plan, input.attempts);
    const consistency = computeConsistency(input.attempts);

    const score = clamp(
      100 *
        (SESSION_SCORE_WEIGHTS.performance * performance +
          SESSION_SCORE_WEIGHTS.engagement * engagement +
          SESSION_SCORE_WEIGHTS.progress * progress +
          SESSION_SCORE_WEIGHTS.consistency * consistency),
      0,
      100,
    );

    return {
      sessionId: input.sessionId,
      score,
      components: { performance, engagement, progress, consistency },
      grade: scoreToGrade(score),
      computedAt: new Date(),
    };
  }
}

export function sessionScoreWeightsSum(): number {
  return Object.values(SESSION_SCORE_WEIGHTS).reduce((sum, weight) => sum + weight, 0);
}
