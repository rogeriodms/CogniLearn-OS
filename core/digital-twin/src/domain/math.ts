export function clamp01(x: number): number {
  if (Number.isNaN(x)) {
    return 0;
  }
  return Math.min(1, Math.max(0, x));
}

export function weightedMean(values: number[], weights: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  let num = 0;
  let den = 0;
  for (let k = 0; k < values.length; k += 1) {
    const w = Math.max(0, weights[k] ?? 0);
    num += (values[k] ?? 0) * w;
    den += w;
  }
  return den === 0 ? 0 : num / den;
}

export function expDecay(value: number, daysSince: number, halfLifeDays: number): number {
  const lambda = Math.LN2 / Math.max(1e-6, halfLifeDays);
  return value * Math.exp(-lambda * Math.max(0, daysSince));
}

export function ema(prior: number, next: number, alpha: number): number {
  return prior * (1 - alpha) + next * alpha;
}

export function daysBetween(from: Date, to: Date): number {
  return Math.max(0, (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}
