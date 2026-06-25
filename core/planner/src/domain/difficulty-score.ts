import type { SessionPhaseType, SessionType } from './types.js';
import { clamp } from '../utils/math.js';

export const DIFFICULTY_CONSTANTS = {
  BASE: 0.3,
  MASTERY_SLOPE: 0.5,
  BIAS_COEFF: 0.1,
  ERROR_OFFSET: -0.15,
  MIN: 0.15,
  MAX: 0.95,
} as const;

export const PHASE_OFFSET: Record<SessionPhaseType, number> = {
  warmup: -0.15,
  lesson: -0.1,
  practice: 0,
  evaluation: 0.1,
  reflection: 0,
  memory_update: 0,
};

export interface AttemptStreak {
  consecutiveCorrect: number;
  consecutiveIncorrect: number;
}

export interface DifficultyScoreInput {
  mastery: number;
  difficultyBias?: number;
  hasActiveErrorMemory?: boolean;
  phase?: SessionPhaseType;
  sessionType?: SessionType;
  streak?: AttemptStreak;
}

export function computeTargetDifficulty(input: DifficultyScoreInput): number {
  const { mastery, difficultyBias = 0, hasActiveErrorMemory = false } = input;

  let raw =
    DIFFICULTY_CONSTANTS.BASE +
    DIFFICULTY_CONSTANTS.MASTERY_SLOPE * (mastery / 100) +
    DIFFICULTY_CONSTANTS.BIAS_COEFF * clamp(difficultyBias, -1, 1);

  if (hasActiveErrorMemory) {
    raw += DIFFICULTY_CONSTANTS.ERROR_OFFSET;
  }

  return clamp(raw, DIFFICULTY_CONSTANTS.MIN, DIFFICULTY_CONSTANTS.MAX);
}

export function streakAdjustment(streak: AttemptStreak): number {
  if (streak.consecutiveCorrect >= 3) return 0.08;
  if (streak.consecutiveCorrect >= 2) return 0.04;
  if (streak.consecutiveIncorrect >= 3) return -0.18;
  if (streak.consecutiveIncorrect >= 2) return -0.12;
  if (streak.consecutiveIncorrect >= 1) return -0.06;
  return 0;
}

export function sessionTypeModifier(
  sessionType: SessionType | undefined,
  target: number,
): number {
  if (sessionType === 'review_only') return -0.05;
  if (sessionType === 'exam_prep') return Math.max(0, 0.65 - target);
  return 0;
}

export function computeExerciseDifficulty(input: DifficultyScoreInput): number {
  const target = computeTargetDifficulty(input);
  const phaseOffset = input.phase ? PHASE_OFFSET[input.phase] : 0;
  const streak = input.streak ? streakAdjustment(input.streak) : 0;
  const sessionMod = sessionTypeModifier(input.sessionType, target);

  let difficulty = target + phaseOffset + streak + sessionMod;

  if (input.sessionType === 'exam_prep' && input.phase === 'evaluation') {
    difficulty = Math.max(difficulty, 0.55);
  }

  return clamp(difficulty, 0.1, 1.0);
}

export function computeSessionDifficultyFromConcepts(
  conceptIds: string[],
  mastery: ReadonlyMap<string, number>,
  curriculum: { concepts: Map<string, { importance: number }> },
  bias: number,
): number {
  let weighted = 0;
  let weightSum = 0;

  for (const id of conceptIds) {
    const concept = curriculum.concepts.get(id);
    if (!concept) continue;
    const m = mastery.get(id) ?? 0;
    const target = computeTargetDifficulty({ mastery: m, difficultyBias: bias });
    weighted += target * concept.importance;
    weightSum += concept.importance;
  }

  let session = weightSum > 0 ? weighted / weightSum : 0.5;

  if (conceptIds.length > 0) {
    const minMastery = Math.min(...conceptIds.map((id) => mastery.get(id) ?? 0));
    if (minMastery < 30) session = Math.max(session, 0.25);
  }

  return clamp(session, 0, 1);
}

export class DifficultyScore {
  static fromMastery(mastery: number, bias = 0): number {
    return computeTargetDifficulty({ mastery, difficultyBias: bias });
  }

  static forExercise(input: DifficultyScoreInput): number {
    return computeExerciseDifficulty(input);
  }
}
