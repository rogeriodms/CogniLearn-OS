import { describe, expect, it } from 'vitest';
import { clamp01, weightedMean, expDecay } from '../src/domain/math.js';
import {
  updateMasteryBKT,
  computeGlobalMastery,
  DEFAULT_BKT,
} from '../src/domain/vectors/mastery-vector.js';
import { computeRelativePace, estimateTimeToMasteryDays } from '../src/domain/vectors/learning-vector.js';
import { updateConfidence, computeCalibration } from '../src/domain/vectors/confidence-vector.js';
import { updateMotivationScore, computeDropoutRisk } from '../src/domain/vectors/motivation-vector.js';
import { bumpInterest } from '../src/domain/vectors/interest-vector.js';
import { createConceptId } from '@cognilearn/shared';
import { createEmptyMotivationVector } from '../src/domain/vectors/motivation-vector.js';

describe('AC-M03 vector math', () => {
  it('clamp01 handles NaN and bounds', () => {
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(2)).toBe(1);
  });

  it('weightedMean ignores zero weights', () => {
    expect(weightedMean([0.8, 0.2], [0, 2])).toBe(0.2);
    expect(weightedMean([], [])).toBe(0);
  });

  it('expDecay reduces value over time', () => {
    expect(expDecay(1, 7, 7)).toBeCloseTo(0.5, 2);
  });
});

describe('AC-M03-03 Mastery vector', () => {
  it('BKT increases mastery on correct answer', () => {
    const next = updateMasteryBKT(0.4, true, 0.55, DEFAULT_BKT);
    expect(next).toBeGreaterThan(0.4);
    expect(next).toBeLessThanOrEqual(1);
  });

  it('global mastery uses practice-weighted mean', () => {
    const conceptA = createConceptId('english', 'a');
    const conceptB = createConceptId('english', 'b');
    const global = computeGlobalMastery({
      [conceptA]: { level: 0.9, practiceCount: 10, lastPracticedAt: null },
      [conceptB]: { level: 0.3, practiceCount: 1, lastPracticedAt: null },
    });
    expect(global).toBeGreaterThan(0.3);
    expect(global).toBeLessThan(0.9);
  });
});

describe('AC-M03-04 Learning vector', () => {
  it('relative pace clamps to [0.25, 4]', () => {
    expect(computeRelativePace(0, 1)).toBe(0.25);
    expect(computeRelativePace(100, 1)).toBe(4);
  });

  it('time to mastery is positive when below threshold', () => {
    expect(estimateTimeToMasteryDays(0.4, 1)).toBeGreaterThan(0);
  });
});

describe('AC-M03-05 Confidence vector', () => {
  it('confidence moves toward observed outcome', () => {
    expect(updateConfidence(0.5, true)).toBeGreaterThan(0.5);
    expect(updateConfidence(0.5, false)).toBeLessThan(0.5);
  });

  it('calibration is high when mastery and confidence align', () => {
    const concept = createConceptId('english', 'verbs');
    const calibration = computeCalibration({ [concept]: 0.7 }, { [concept]: 0.72 });
    expect(calibration).toBeGreaterThan(0.9);
  });
});

describe('AC-M03-06 Motivation vector', () => {
  it('motivation score uses EMA', () => {
    expect(updateMotivationScore(0.5, 1)).toBeCloseTo(0.65, 2);
  });

  it('dropout risk increases with low engagement signals', () => {
    const risk = computeDropoutRisk({
      motivation: {
        ...createEmptyMotivationVector(),
        score: 0.2,
        streak: { current: 0, longest: 0, lastStudyDate: null, atRisk: true },
      },
      minutesPerWeek: 30,
      longestGapDays: 20,
      masteryTrend: 'declining',
    });
    expect(risk).toBeGreaterThan(0.5);
  });
});

describe('AC-M03-07 Interest vector', () => {
  it('bumpInterest increases with dwell time', () => {
    expect(bumpInterest(0.3, 30)).toBeGreaterThan(bumpInterest(0.3, 5));
  });
});
