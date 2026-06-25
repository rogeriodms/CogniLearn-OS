import type { ConceptId } from '@cognilearn/shared';
import { clamp01, weightedMean } from '../math.js';

export type TrendDirection = 'improving' | 'stable' | 'declining';

export interface ConceptMastery {
  readonly level: number;
  readonly practiceCount: number;
  readonly lastPracticedAt: string | null;
}

export interface MasteryVectorState {
  readonly byConcept: Record<ConceptId, ConceptMastery>;
  readonly global: number;
  readonly trend: TrendDirection;
}

export interface BKTParams {
  readonly pL0: number;
  readonly pT: number;
  readonly pG: number;
  readonly pS: number;
}

export const DEFAULT_BKT: BKTParams = {
  pL0: 0.1,
  pT: 0.15,
  pG: 0.2,
  pS: 0.1,
};

export function updateMasteryBKT(
  prior: number,
  correct: boolean,
  difficulty: number,
  params: BKTParams = DEFAULT_BKT,
): number {
  const pL = clamp01(prior);
  const slip = params.pS * (1 + difficulty * 0.2);
  const guess = params.pG * (1 - difficulty * 0.15);

  let pLn: number;
  if (correct) {
    const num = pL * (1 - slip);
    const den = num + (1 - pL) * guess;
    pLn = den === 0 ? pL : num / den;
    return clamp01(pLn + (1 - pLn) * params.pT);
  }

  const num = pL * slip;
  const den = num + (1 - pL) * (1 - guess);
  pLn = den === 0 ? pL : num / den;
  return clamp01(pLn * (1 - params.pT));
}

export function computeGlobalMastery(byConcept: Record<ConceptId, ConceptMastery>): number {
  const entries = Object.values(byConcept);
  if (entries.length === 0) {
    return 0;
  }
  return weightedMean(
    entries.map((e) => e.level),
    entries.map((e) => Math.max(1, e.practiceCount)),
  );
}

export function patchMasteryDecay(state: MasteryVectorState, days: number): MasteryVectorState {
  const byConcept: Record<ConceptId, ConceptMastery> = {};
  for (const [id, concept] of Object.entries(state.byConcept)) {
    if (concept.level >= 0.8) {
      byConcept[id as ConceptId] = concept;
    } else {
      byConcept[id as ConceptId] = {
        ...concept,
        level: expDecayConcept(concept.level, days),
      };
    }
  }
  return {
    ...state,
    byConcept,
    global: computeGlobalMastery(byConcept),
  };
}

function expDecayConcept(level: number, days: number): number {
  const halfLife = 45;
  const lambda = Math.LN2 / halfLife;
  return clamp01(level * Math.exp(-lambda * days));
}
