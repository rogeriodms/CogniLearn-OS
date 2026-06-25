import type { ConceptId } from '@cognilearn/shared';
import { clamp01, ema, expDecay } from '../math.js';

export type PaceTrend = 'accelerating' | 'stable' | 'decelerating';

export interface LearningVectorState {
  readonly relativePace: number;
  readonly acceleration: number;
  readonly topicsPerWeek: number;
  readonly minutesPerWeek: number;
  readonly averageSessionDurationMin: number;
  readonly paceTrend: PaceTrend;
  readonly timeToMasteryDays: Record<ConceptId, number>;
}

export function computeRelativePace(
  conceptsGained: number,
  baselinePace: number,
  windowDays = 14,
): number {
  const weeks = windowDays / 7;
  const pace = conceptsGained / Math.max(0.5, weeks);
  if (baselinePace <= 0) {
    return 1;
  }
  return Math.min(4, Math.max(0.25, pace / baselinePace));
}

export function estimateTimeToMasteryDays(
  currentMastery: number,
  pace: number,
  gainPerHour = 0.05,
): number {
  const gap = Math.max(0, 0.8 - currentMastery);
  const effectiveRate = Math.max(1e-6, pace * gainPerHour);
  return (gap / effectiveRate) * 24;
}

export function updateLearningFromSession(
  state: LearningVectorState,
  durationMin: number,
  conceptsGained: number,
): LearningVectorState {
  const minutesPerWeek = ema(state.minutesPerWeek, durationMin, 0.2);
  const topicsPerWeek = ema(state.topicsPerWeek, conceptsGained, 0.2);
  const relativePace = computeRelativePace(conceptsGained, Math.max(0.1, state.topicsPerWeek));

  return {
    ...state,
    minutesPerWeek,
    topicsPerWeek,
    averageSessionDurationMin: ema(state.averageSessionDurationMin, durationMin, 0.2),
    relativePace,
    acceleration: relativePace - state.relativePace,
    paceTrend:
      relativePace - state.relativePace > 0.05
        ? 'accelerating'
        : relativePace - state.relativePace < -0.05
          ? 'decelerating'
          : 'stable',
  };
}

export function decayLearningVector(state: LearningVectorState, days: number): LearningVectorState {
  return {
    ...state,
    minutesPerWeek: expDecay(state.minutesPerWeek, days, 21),
  };
}

export function createEmptyLearningVector(): LearningVectorState {
  return {
    relativePace: 1,
    acceleration: 0,
    topicsPerWeek: 0,
    minutesPerWeek: 0,
    averageSessionDurationMin: 0,
    paceTrend: 'stable',
    timeToMasteryDays: {},
  };
}
