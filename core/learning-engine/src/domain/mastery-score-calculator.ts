import { clamp } from '../utils/math.js';
import type { AttemptRecord, MasteryComponents, MasteryRecord, MasteryUpdate } from './types.js';

export const MASTERY_WEIGHTS = {
  accuracy: 0.4,
  responseTime: 0.2,
  retention: 0.25,
  confidence: 0.15,
  decayRate: 0.5,
  masteredThreshold: 80,
} as const;

const ACCURACY_ALPHA: Record<string, number> = {
  evaluation: 0.15,
  practice: 0.1,
  warmup: 0.05,
  lesson: 0.05,
  reflection: 0.05,
};

const PHASE_WEIGHTS: Record<string, number> = {
  evaluation: 1.0,
  practice: 0.7,
  warmup: 0.3,
  lesson: 0,
  reflection: 0,
};

export function composeMastery(
  components: MasteryComponents,
  weights = MASTERY_WEIGHTS,
): number {
  const raw =
    weights.accuracy * components.accuracyNorm +
    weights.responseTime * components.timeNorm +
    weights.retention * components.retentionNorm +
    weights.confidence * components.confidenceNorm;

  return clamp(raw * 100, 0, 100);
}

export function updateAccuracy(prev: number, attempt: AttemptRecord): number {
  const score = attempt.correct ? 1 : (attempt.partialCredit ?? 0);
  const alpha = ACCURACY_ALPHA[attempt.phase] ?? 0.1;
  return alpha * score + (1 - alpha) * prev;
}

export function computeTimeNorm(
  correctAttempts: AttemptRecord[],
  expectedTimeMs: number,
): number {
  const latencies = correctAttempts
    .slice(-10)
    .map((attempt) => attempt.latencyMs)
    .sort((a, b) => a - b);

  if (latencies.length === 0) return 0.5;

  const median = latencies[Math.floor(latencies.length / 2)] ?? expectedTimeMs;
  const timeRatio = median / expectedTimeMs;
  let norm = clamp(1.0 - (timeRatio - 0.5) / 1.5, 0, 1);

  const lastEval = [...correctAttempts].reverse().find((attempt) => attempt.phase === 'evaluation');
  if (lastEval && lastEval.latencyMs > 3 * expectedTimeMs) {
    norm -= 0.1;
  }

  return clamp(norm, 0, 1);
}

export function updateTimeNorm(
  prev: number,
  attempt: AttemptRecord,
  expectedTimeMs: number,
): number {
  if (!attempt.correct) return prev;
  const batch = [attempt];
  return computeTimeNorm(batch, expectedTimeMs);
}

export function updateConfidence(prev: number, attemptScores: number[], selfReport?: number): number {
  if (attemptScores.length === 0) return prev;

  const mean = attemptScores.reduce((sum, score) => sum + score, 0) / attemptScores.length;
  const variance =
    attemptScores.reduce((sum, score) => sum + (score - mean) ** 2, 0) / attemptScores.length;
  const consistencyNorm = 1.0 - clamp(variance * 2, 0, 1);

  if (selfReport === undefined) {
    return clamp(consistencyNorm, 0, 1);
  }

  const selfReportNorm = (selfReport - 1) / 4;
  const accuracyNorm = mean;
  const calibrationPenalty = selfReportNorm > accuracyNorm + 0.3 ? 0.15 : 0;

  return clamp(0.6 * selfReportNorm + 0.4 * consistencyNorm - calibrationPenalty, 0, 1);
}

export function updateRetention(prev: number, correct: boolean, daysSinceLastPractice: number): number {
  let value = correct ? 1 : 0;
  if (correct && daysSinceLastPractice >= 7) {
    value += 0.2;
  }
  return clamp((prev < 0 ? 0 : prev) * 0.7 + value * 0.3, 0, 1);
}

export function applyDecay(
  mastery: number,
  daysSince: number,
  retentionNorm: number,
  decayRate = MASTERY_WEIGHTS.decayRate,
): number {
  if (daysSince <= 3) return mastery;
  const decay = decayRate * (daysSince - 3) * (1 - retentionNorm);
  return Math.max(mastery - Math.min(decay, 5), 0);
}

export interface MasteryCalculatorInput {
  record: MasteryRecord;
  attempt: AttemptRecord;
  expectedTimeMs: number;
  selfReport?: number;
  daysSinceLastPractice?: number;
}

export class MasteryScoreCalculator {
  update(input: MasteryCalculatorInput): MasteryUpdate {
    const { record, attempt, expectedTimeMs, selfReport, daysSinceLastPractice = 0 } = input;
    const components: MasteryComponents = { ...record.components };

    components.accuracyNorm = updateAccuracy(components.accuracyNorm, attempt);

    if (attempt.correct) {
      components.timeNorm = updateTimeNorm(components.timeNorm, attempt, expectedTimeMs);
    }

    const recentScores = [attempt.correct ? 1 : (attempt.partialCredit ?? 0)];
    components.confidenceNorm = updateConfidence(
      components.confidenceNorm,
      recentScores,
      selfReport,
    );

    if (attempt.isReview) {
      components.retentionNorm = updateRetention(
        components.retentionNorm,
        attempt.correct,
        daysSinceLastPractice,
      );
    } else if (components.retentionNorm < 0) {
      components.retentionNorm = components.accuracyNorm * 0.8;
    }

    const mastery = composeMastery(components);

    return {
      conceptId: record.conceptId,
      previousMastery: record.mastery,
      newMastery: mastery,
      components,
    };
  }

  computeBatchAccuracy(attempts: AttemptRecord[]): number {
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
}

export function createDefaultMasteryRecord(
  conceptId: MasteryRecord['conceptId'],
  learnerId: MasteryRecord['learnerId'],
): MasteryRecord {
  const now = new Date();
  return {
    conceptId,
    learnerId,
    mastery: 0,
    components: {
      accuracyNorm: 0.5,
      timeNorm: 0.5,
      retentionNorm: -1,
      confidenceNorm: 0.5,
    },
    lastPracticedAt: now,
    updatedAt: now,
  };
}
