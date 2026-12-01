import type { AgentResult } from './types';
import type { Agent } from './types';
import type { PipelineContext, FusionOutput } from '../types';

const SOURCE_LABELS: Record<string, string> = {
  satelliteBefore: 'Pre-event satellite imagery',
  satelliteAfter: 'Post-event satellite imagery',
  sar: 'SAR / all-weather radar',
  roadNetwork: 'Road network vector',
  populationDensity: 'Population density grid',
  criticalFacilities: 'Critical facilities registry',
  uav: 'UAV video stream',
  resources: 'Resource inventory',
};

export const fusionAgent: Agent<'fusion'> = {
  id: 'fusion',
  title: 'Data Fusion Agent',
  inputs: (c) => [
    `${c.config.disasterType} severity ${c.config.severity}`,
    `Toggles: ${Object.keys(SOURCE_LABELS).filter((k) => (c.config as unknown as Record<string, unknown>)[k] === true).join(', ')}`,
  ],
  async run(context: PipelineContext): Promise<AgentResult<'fusion'>> {
    const c = context.config;
    const sources: FusionOutput['sources'] = [
      { key: 'satelliteBefore', label: SOURCE_LABELS.satelliteBefore, available: c.satelliteBefore, detail: 'Temporal baseline for change detection' },
      { key: 'satelliteAfter', label: SOURCE_LABELS.satelliteAfter, available: c.satelliteAfter, detail: 'Post-event damage extent' },
      { key: 'sar', label: SOURCE_LABELS.sar, available: c.sar, detail: 'Cloud-penetrating flood/wind signal' },
      { key: 'roadNetwork', label: SOURCE_LABELS.roadNetwork, available: c.roadNetwork, detail: 'Routing graph' },
      { key: 'populationDensity', label: SOURCE_LABELS.populationDensity, available: c.populationDensity, detail: 'Exposure denominator' },
      { key: 'criticalFacilities', label: SOURCE_LABELS.criticalFacilities, available: c.criticalFacilities, detail: 'Hospitals and shelters' },
      { key: 'uav', label: SOURCE_LABELS.uav, available: true, detail: `${context.scenario.frames.length} simulated frames` },
      { key: 'resources', label: SOURCE_LABELS.resources, available: Object.values(c.resources).some((n) => n > 0), detail: 'Deployable units' },
    ];
    const gaps: string[] = [];
    const conflicts: string[] = [];
    if (!c.satelliteBefore) gaps.push('Missing pre-event imagery: change scores will be less reliable.');
    if (!c.satelliteAfter) gaps.push('Missing post-event imagery: damage classification degraded.');
    if (!c.sar && (c.disasterType === 'Flood' || c.disasterType === 'Cyclone')) gaps.push('No SAR feed: cloud cover could hide inundation extent.');
    if (!c.roadNetwork) gaps.push('No road network: rerouting and accessibility unavailable.');
    if (!c.populationDensity) gaps.push('No population grid: exposure estimate uses zone defaults.');
    if (!c.criticalFacilities) gaps.push('No facility registry: nearest-facility analysis unavailable.');
    if (Object.values(c.resources).every((n) => n === 0)) gaps.push('Resource inventory is empty: no deployments possible.');

    if (!c.satelliteBefore && c.satelliteAfter) conflicts.push('Post-event imagery present without a temporal baseline.');
    if (c.sar && c.disasterType === 'Earthquake') conflicts.push('SAR included for an earthquake: radar change legend may over-report collapse.');
    if (c.gnssNoise > 8 && c.altitude < 80) conflicts.push('GNSS noise exceeds instrument specification for this low-altitude flight.');

    const available = sources.filter((s) => s.available).length;
    const quality = Math.max(0.1, 1 - gaps.length * 0.09 - conflicts.length * 0.07);
    const output: FusionOutput = { sources, gaps, conflicts, quality };
    const explanation = await context.explanation('fusion', {
      sources: sources.length,
      available,
      gaps: gaps.length,
      quality: quality.toFixed(2),
    });
    return { output, explanation, confidence: quality };
  },
};
