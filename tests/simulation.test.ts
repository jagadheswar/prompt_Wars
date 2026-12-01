import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/utils/constants';
import { generateScenario } from '../src/simulation/generator';
import { detectionsToCSV, detectionsToGeoJSON } from '../src/utils/exports';
import { computeZoneRisk } from '../src/agents/06-prioritisation';
import { errorStats, normaliseWeights } from '../src/utils/stats';
import { DEFAULT_WEIGHTS } from '../src/utils/constants';
import type { Detection } from '../src/types';

const sampleDetection: Detection = {
  id: 'D-01-x-P', className: 'Person', confidence: 0.82,
  bbox: { x: 10, y: 20, w: 30, h: 40 }, frame: 3, timestampSec: 0.25,
  lat: 20.46, lon: 85.88, estimatedErrorM: 2.1, damageLevel: 'Minor',
};

describe('generator determinism', () => {
  it('produces byte-identical scenarios for the same seed', () => {
    const a = generateScenario({ ...DEFAULT_CONFIG, seed: 12345 });
    const b = generateScenario({ ...DEFAULT_CONFIG, seed: 12345 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('produces different scenarios for different seeds', () => {
    const a = generateScenario({ ...DEFAULT_CONFIG, seed: 1 });
    const b = generateScenario({ ...DEFAULT_CONFIG, seed: 2 });
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });

  it('handles extreme severity and area values without NaN', () => {
    for (const [severity, areaKm2] of [[1, 0.5], [10, 100]] as const) {
      const s = generateScenario({ ...DEFAULT_CONFIG, severity, areaKm2 });
      expect(s.objects.length).toBeGreaterThan(0);
      expect(s.areaSideM).toBeGreaterThan(0);
      expect(s.frames).toHaveLength(28);
      expect(s.objects.every((o) => Number.isFinite(o.lat) && Number.isFinite(o.lon))).toBe(true);
    }
  });
});

describe('risk weights', () => {
  it('normalises arbitrary slider values so they sum to 1', () => {
    const w = normaliseWeights({ damage: 3, population: 1, vulnerability: 0, accessibility: 2, persons: 4 });
    expect(Object.values(w).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 10);
    expect(normaliseWeights({ damage: 0, population: 0, vulnerability: 0, accessibility: 0, persons: 0 }))
      .toEqual({ damage: 0.2, population: 0.2, vulnerability: 0.2, accessibility: 0.2, persons: 0.2 });
  });

  it('computes a score as the weighted sum of normalised components', () => {
    const raw = { damage: 1, population: 0.5, vulnerability: 0.4, accessibility: 0.2, persons: 0 };
    const risk = computeZoneRisk(raw, DEFAULT_WEIGHTS, 'Z11', 0);
    const expected = 100 * Object.entries(DEFAULT_WEIGHTS).reduce(
      (s, [k, v]) => s + v * raw[k as keyof typeof raw], 0,
    );
    expect(risk.score).toBeCloseTo(Number(expected.toFixed(1)), 5);
    expect(risk.breakdown.reduce((s, b) => s + b.weighted, 0) * 100).toBeCloseTo(risk.score, 5);
  });
});

describe('exports', () => {
  it('emits a valid GeoJSON FeatureCollection with the required fields', () => {
    const parsed = JSON.parse(detectionsToGeoJSON([sampleDetection]));
    expect(parsed.type).toBe('FeatureCollection');
    expect(Array.isArray(parsed.features)).toBe(true);
    const feature = parsed.features[0];
    expect(feature.type).toBe('Feature');
    expect(feature.geometry.type).toBe('Point');
    expect(feature.geometry.coordinates).toHaveLength(2);
    expect(feature.geometry.coordinates.every(Number.isFinite)).toBe(true);
    ['id', 'class', 'confidence', 'bbox', 'estimated_error_m', 'damage_level', 'timestamp', 'frame']
      .forEach((key) => expect(feature.properties).toHaveProperty(key));
    expect(feature.properties.bbox).toEqual([10, 20, 30, 40]);
  });

  it('emits a CSV with the full schema', () => {
    const csv = detectionsToCSV([sampleDetection]);
    const [header, row] = csv.split('\n');
    expect(header).toBe('id,class,confidence,bbox_x,bbox_y,bbox_w,bbox_h,lat,lon,estimated_error_m,damage_level,timestamp,frame');
    expect(row.split(',')).toHaveLength(13);
  });
});

describe('error statistics', () => {
  it('computes mean, median, RMSE, P90 and pass/fail against the 10 m target', () => {
    const stats = errorStats([1, 2, 3, 4], 10);
    expect(stats.mean).toBeCloseTo(2.5, 8);
    expect(stats.median).toBe(2.5);
    expect(stats.rmse).toBeCloseTo(Math.sqrt(7.5), 8);
    expect(stats.p90).toBe(4);
    expect(stats.pass).toBe(true);
    expect(errorStats([12, 15], 10).pass).toBe(false);
  });
});
