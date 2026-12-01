import type { ErrorStats, RiskWeights } from '../types';

const percentile = (sorted: number[], p: number): number => {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[idx];
};

export function errorStats(errors: number[], passThreshold = 10): ErrorStats {
  const sorted = [...errors].sort((a, b) => a - b);
  const mean = errors.length ? errors.reduce((s, e) => s + e, 0) / errors.length : 0;
  const rmse = errors.length
    ? Math.sqrt(errors.reduce((s, e) => s + e * e, 0) / errors.length)
    : 0;
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length === 0
    ? 0
    : sorted.length % 2 === 1
      ? sorted[mid]
      : (sorted[mid - 1] + sorted[mid]) / 2;
  return {
    count: errors.length,
    mean,
    median,
    rmse,
    p90: percentile(sorted, 0.9),
    max: sorted[sorted.length - 1] ?? 0,
    pass: errors.length > 0 && mean <= passThreshold,
  };
}

/** Weights are user-adjustable sliders; normalise so they always sum to exactly 1. */
export function normaliseWeights(weights: RiskWeights): RiskWeights {
  const total = Object.values(weights).reduce((s, v) => s + Math.max(0, v), 0);
  if (total <= 0) {
    return { damage: 0.2, population: 0.2, vulnerability: 0.2, accessibility: 0.2, persons: 0.2 };
  }
  return {
    damage: Math.max(0, weights.damage) / total,
    population: Math.max(0, weights.population) / total,
    vulnerability: Math.max(0, weights.vulnerability) / total,
    accessibility: Math.max(0, weights.accessibility) / total,
    persons: Math.max(0, weights.persons) / total,
  };
}
