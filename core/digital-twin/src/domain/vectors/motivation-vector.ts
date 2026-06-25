import { clamp01, ema, expDecay } from '../math.js';
import { daysBetween } from '../math.js';

export interface StreakInfo {
  readonly current: number;
  readonly longest: number;
  readonly lastStudyDate: string | null;
  readonly atRisk: boolean;
}

export interface MotivationTrigger {
  readonly type: string;
  readonly effective: boolean;
  readonly lastUsedAt: string;
}

export interface MotivationVectorState {
  readonly score: number;
  readonly riskOfDropout: number;
  readonly streak: StreakInfo;
  readonly triggers: MotivationTrigger[];
}

export function updateMotivationScore(prior: number, engagement: number, alpha = 0.3): number {
  return clamp01(ema(prior, engagement, alpha));
}

export function updateStreak(streak: StreakInfo, studiedToday: boolean, now: Date): StreakInfo {
  if (!studiedToday) {
    const last = streak.lastStudyDate ? new Date(streak.lastStudyDate) : null;
    const atRisk = last ? daysBetween(last, now) >= 1 : true;
    return { ...streak, atRisk };
  }

  const last = streak.lastStudyDate ? new Date(streak.lastStudyDate) : null;
  const continued = last ? daysBetween(last, now) === 1 : false;
  const current = continued ? streak.current + 1 : 1;
  return {
    current,
    longest: Math.max(streak.longest, current),
    lastStudyDate: now.toISOString(),
    atRisk: false,
  };
}

export function computeDropoutRisk(params: {
  motivation: MotivationVectorState;
  minutesPerWeek: number;
  longestGapDays: number;
  masteryTrend: 'improving' | 'stable' | 'declining';
}): number {
  let risk = 0;
  if (params.motivation.streak.atRisk) {
    risk += 0.3;
  }
  if (params.minutesPerWeek / 60 < 1) {
    risk += 0.25;
  }
  if (params.motivation.score < 0.4) {
    risk += 0.2;
  }
  if (params.longestGapDays > 14) {
    risk += 0.15;
  }
  if (params.masteryTrend === 'declining') {
    risk += 0.1;
  }
  return Math.min(1, risk);
}

export function decayMotivationVector(state: MotivationVectorState, days: number): MotivationVectorState {
  return {
    ...state,
    score: expDecay(state.score, days, 14),
  };
}

export function createEmptyMotivationVector(): MotivationVectorState {
  return {
    score: 0.5,
    riskOfDropout: 0,
    streak: {
      current: 0,
      longest: 0,
      lastStudyDate: null,
      atRisk: false,
    },
    triggers: [],
  };
}
