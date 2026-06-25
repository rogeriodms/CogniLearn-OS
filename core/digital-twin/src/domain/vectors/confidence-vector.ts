import type { ConceptId } from '@cognilearn/shared';
import { clamp01, expDecay } from '../math.js';

export interface ConfidenceVectorState {
  readonly byConcept: Record<ConceptId, number>;
  readonly global: number;
  readonly calibration: number;
  readonly brierScore: number;
}

export function updateConfidence(prior: number, correct: boolean, alpha = 0.25): number {
  const observed = correct ? 1 : 0;
  return clamp01(alpha * observed + (1 - alpha) * prior);
}

export function computeCalibration(
  mastery: Record<ConceptId, number>,
  confidence: Record<ConceptId, number>,
): number {
  const ids = Object.keys(mastery);
  if (ids.length === 0) {
    return 0.5;
  }
  const meanGap =
    ids.reduce((sum, id) => {
      return sum + Math.abs((confidence[id as ConceptId] ?? 0.5) - (mastery[id as ConceptId] ?? 0));
    }, 0) / ids.length;
  return clamp01(1 - meanGap);
}

export function computeBrierScore(
  confidence: Record<ConceptId, number>,
  outcomes: Record<ConceptId, boolean>,
): number {
  const ids = Object.keys(outcomes);
  if (ids.length === 0) {
    return 0;
  }
  const total = ids.reduce((sum, id) => {
    const c = confidence[id as ConceptId] ?? 0.5;
    const y = outcomes[id as ConceptId] ? 1 : 0;
    return sum + (c - y) ** 2;
  }, 0);
  return total / ids.length;
}

export function computeGlobalConfidence(byConcept: Record<ConceptId, number>): number {
  const values = Object.values(byConcept);
  if (values.length === 0) {
    return 0.5;
  }
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function decayConfidenceVector(
  state: ConfidenceVectorState,
  days: number,
): ConfidenceVectorState {
  const halfLife = 30;
  const byConcept: Record<ConceptId, number> = {};
  for (const [id, value] of Object.entries(state.byConcept)) {
    const decayed = expDecay(value, days, halfLife);
    byConcept[id as ConceptId] = clamp01(decayed + 0.5 * (1 - Math.exp(-(Math.LN2 / halfLife) * days)));
  }
  return {
    ...state,
    byConcept,
    global: computeGlobalConfidence(byConcept),
  };
}

export function createEmptyConfidenceVector(): ConfidenceVectorState {
  return {
    byConcept: {},
    global: 0.5,
    calibration: 0.5,
    brierScore: 0,
  };
}
