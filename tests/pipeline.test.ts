import { describe, expect, it } from 'vitest';
import { runPipeline } from '../src/agents/coordinator';
import { templateExplanation } from '../src/agents/explanation';
import { generateScenario } from '../src/simulation/generator';
import { DEFAULT_CONFIG, DEFAULT_WEIGHTS } from '../src/utils/constants';
import type { PipelineContext } from '../src/types';

const explainer: PipelineContext['explanation'] = async (key, facts) => templateExplanation(key, facts);

async function run(config = DEFAULT_CONFIG) {
  const scenario = generateScenario(config);
  const context: PipelineContext = {
    scenario, config, edgeMode: false, weights: { ...DEFAULT_WEIGHTS }, results: {},
    explanation: explainer, messages: [],
  };
  return runPipeline(context, { onStatus: () => {}, onMessage: () => {}, onProgress: () => {} });
}

describe('8-agent pipeline', () => {
  it('completes every agent and produces coherent outputs', async () => {
    const { results, statuses } = await run();
    expect(Object.values(statuses).every((s) => s.status === 'done')).toBe(true);
    expect(Object.keys(results).sort()).toEqual([
      'damage', 'fusion', 'georeferencing', 'interpretation', 'planning', 'prioritisation', 'qa', 'spatial',
    ]);
    expect(results.interpretation!.detections.length).toBeGreaterThan(0);
    expect(results.georeferencing!.stats.count).toBeGreaterThan(0);
    expect(Number.isFinite(results.georeferencing!.stats.mean)).toBe(true);
    expect(results.prioritisation!.zones).toHaveLength(9);
    expect(results.planning!.allocations.length).toBeGreaterThan(0);
    expect(results.qa!.risks).toBeInstanceOf(Array);
  }, 20000);

  it('flags extreme GNSS noise and zero-resource scenarios in the QA report', async () => {
    const noisy = await run({ ...DEFAULT_CONFIG, gnssNoise: 40, seed: 77 });
    expect(noisy.results.qa!.risks.some((r) => r.id === 'qa-gnss-drift')).toBe(true);
    expect(noisy.results.qa!.overall).toBe('NO-GO');

    const empty = await run({
      ...DEFAULT_CONFIG, seed: 88,
      resources: { ambulances: 0, boats: 0, rescueTeams: 0, reliefTrucks: 0 },
    });
    expect(empty.results.qa!.risks.some((r) => r.id === 'qa-resources')).toBe(true);
    expect(empty.results.planning!.allocations).toHaveLength(0);
  }, 20000);
});
