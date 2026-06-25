import { clamp01, expDecay } from '../math.js';

export interface InterestVectorState {
  readonly byDomain: Record<string, number>;
  readonly byTopic: Record<string, number>;
  readonly global: number;
  readonly explorationAppetite: number;
}

const BETA = 0.15;

export function bumpInterest(prior: number, dwellMinutes: number): number {
  const factor = Math.min(1, dwellMinutes / 30);
  return clamp01(prior + BETA * factor);
}

export function aggregateDomainInterest(byTopic: Record<string, number>, domain: string): number {
  const topics = Object.entries(byTopic).filter(([topic]) => topic.startsWith(`${domain}:`));
  if (topics.length === 0) {
    return 0;
  }
  return topics.reduce((sum, [, value]) => sum + value, 0) / topics.length;
}

export function aggregateGlobalInterest(byDomain: Record<string, number>): number {
  const values = Object.values(byDomain);
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function decayInterestVector(state: InterestVectorState, days: number): InterestVectorState {
  const halfLife = 21;
  const decay = (value: number) => expDecay(value, days, halfLife);

  const byTopic: Record<string, number> = {};
  for (const [key, value] of Object.entries(state.byTopic)) {
    byTopic[key] = Math.max(0.05, decay(value));
  }

  const byDomain: Record<string, number> = {};
  for (const [key, value] of Object.entries(state.byDomain)) {
    byDomain[key] = Math.max(0.05, decay(value));
  }

  return {
    ...state,
    byTopic,
    byDomain,
    global: aggregateGlobalInterest(byDomain),
    explorationAppetite: clamp01(decay(state.explorationAppetite)),
  };
}

export function createEmptyInterestVector(): InterestVectorState {
  return {
    byDomain: {},
    byTopic: {},
    global: 0,
    explorationAppetite: 0.5,
  };
}
