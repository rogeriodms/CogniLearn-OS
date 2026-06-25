export function clamp01(value: number): number {
  if (Number.isNaN(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

export function clampDelta(delta: number, max = 0.25): number {
  return Math.min(max, Math.max(-max, delta));
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function daysSince(from: Date, to: Date): number {
  return Math.max(0, (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function scoreToQuality(score: number, hintsUsed = 0): number {
  let quality: number;
  if (score >= 0.9 && hintsUsed === 0) {
    quality = 5;
  } else if (score >= 0.8) {
    quality = 4;
  } else if (score >= 0.6) {
    quality = 3;
  } else if (score >= 0.4) {
    quality = 2;
  } else {
    quality = score >= 0.2 ? 1 : 0;
  }
  return quality;
}
