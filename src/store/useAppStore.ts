import { create } from 'zustand';
import demoScenario from '../../sample_data/demo_scenario.json';
import type {
  AgentId,
  AgentMessage,
  AgentStatusMap,
  PipelineResults,
  RiskWeights,
  Scenario,
  ScenarioConfig,
} from '../types';
import { runPipeline, initialStatuses, recomputeDownstream } from '../agents/coordinator';
import { makeExplainer } from '../agents/explanation';
import { generateScenario } from '../simulation/generator';
import { DEFAULT_CONFIG, DEFAULT_WEIGHTS, PRESETS } from '../utils/constants';

export type BottomTab = 'detections' | 'damage' | 'priority' | 'plan' | 'accuracy' | 'validation';

interface AppState {
  config: ScenarioConfig;
  scenario: Scenario;
  activePreset: string | null;
  results: PipelineResults;
  statuses: AgentStatusMap;
  messages: AgentMessage[];
  running: boolean;
  progress: number;
  hasRun: boolean;
  lastRunAt: number | null;
  scenarioStatus: 'idle' | 'ready' | 'running' | 'complete' | 'error';
  error: string | null;
  weights: RiskWeights;
  edgeMode: boolean;
  tab: BottomTab;
  frameIndex: number;
  playing: boolean;
  showTruthOverlay: boolean;
  mapSlider: number;
  setConfig: <K extends keyof ScenarioConfig>(key: K, value: ScenarioConfig[K]) => void;
  setResource: (key: keyof ScenarioConfig['resources'], value: number) => void;
  applyPreset: (id: string) => void;
  loadDemo: () => void;
  randomise: () => void;
  regenerate: () => void;
  run: () => Promise<void>;
  setWeight: (key: keyof RiskWeights, value: number) => void;
  setEdgeMode: (value: boolean) => void;
  setTab: (tab: BottomTab) => void;
  setFrameIndex: (i: number) => void;
  setPlaying: (value: boolean) => void;
  setShowTruthOverlay: (value: boolean) => void;
  setMapSlider: (value: number) => void;
}

const makeConfig = (overrides: Partial<ScenarioConfig>): ScenarioConfig => ({
  ...DEFAULT_CONFIG,
  ...overrides,
  resources: { ...DEFAULT_CONFIG.resources, ...(overrides.resources ?? {}) },
});

let runCounter = 0;

export const useAppStore = create<AppState>((set, get) => ({
  config: { ...DEFAULT_CONFIG },
  scenario: generateScenario(DEFAULT_CONFIG),
  activePreset: null,
  results: {},
  statuses: initialStatuses(),
  messages: [],
  running: false,
  progress: 0,
  hasRun: false,
  lastRunAt: null,
  scenarioStatus: 'ready',
  error: null,
  weights: { ...DEFAULT_WEIGHTS },
  edgeMode: false,
  tab: 'detections',
  frameIndex: 0,
  playing: true,
  showTruthOverlay: false,
  mapSlider: 50,

  setConfig: (key, value) => {
    const config = { ...get().config, [key]: value };
    set({ config, scenario: generateScenario(config), activePreset: null, results: {}, statuses: initialStatuses(), hasRun: false, scenarioStatus: 'ready', error: null });
  },
  setResource: (key, value) => {
    const config = { ...get().config, resources: { ...get().config.resources, [key]: value } };
    set({ config, activePreset: null });
  },
  applyPreset: (id) => {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    const config = makeConfig(preset.overrides);
    set({ config, scenario: generateScenario(config), activePreset: id, results: {}, statuses: initialStatuses(), hasRun: false, scenarioStatus: 'ready', error: null, frameIndex: 0 });
  },
  loadDemo: () => {
    const config = makeConfig(demoScenario as Partial<ScenarioConfig>);
    set({ config, scenario: generateScenario(config), activePreset: 'demo', results: {}, statuses: initialStatuses(), hasRun: false, scenarioStatus: 'ready', error: null, frameIndex: 0 });
  },
  randomise: () => {
    const config = { ...get().config, seed: Math.floor(Math.random() * 1_000_000_000) };
    set({ config, scenario: generateScenario(config), activePreset: null, results: {}, statuses: initialStatuses(), hasRun: false, scenarioStatus: 'ready' });
  },
  regenerate: () => {
    const config = get().config;
    set({ scenario: generateScenario(config), results: {}, statuses: initialStatuses(), hasRun: false, scenarioStatus: 'ready', error: null });
  },
  run: async () => {
    if (get().running) return;
    const token = ++runCounter;
    const state = get();
    const config = { ...state.config, resources: { ...state.config.resources } };
    const scenario = state.scenario;
    if (token !== runCounter) return;
    set({ running: true, progress: 0, hasRun: false, scenarioStatus: 'running', error: null, results: {}, statuses: initialStatuses(), messages: [] });
    const context = {
      scenario,
      config,
      edgeMode: state.edgeMode,
      weights: { ...state.weights },
      results: {},
      explanation: makeExplainer(),
      messages: [],
    };
    try {
      const result = await runPipeline(context, {
        onStatus: (id, status) => {
          if (token === runCounter) set((s) => ({ statuses: { ...s.statuses, [id]: status } }));
        },
        onMessage: (message) => {
          if (token === runCounter) set((s) => ({ messages: [...s.messages, message] }));
        },
        onProgress: (done) => {
          if (token === runCounter) set({ progress: done });
        },
      });
      if (token !== runCounter) return;
      set({ results: result.results, statuses: result.statuses, messages: result.messages, running: false, progress: 8, hasRun: true, lastRunAt: Date.now(), scenarioStatus: 'complete' });
    } catch (error) {
      if (token !== runCounter) return;
      set({ running: false, scenarioStatus: 'error', error: error instanceof Error ? error.message : String(error) });
    }
  },
  setWeight: async (key, value) => {
    const weights = { ...get().weights, [key]: value };
    set({ weights });
    if (!get().hasRun || get().running) return;
    try {
      const state = get();
      const updated = await recomputeDownstream({
        scenario: state.scenario,
        config: state.config,
        edgeMode: state.edgeMode,
        weights,
        results: state.results,
        explanation: makeExplainer(),
        messages: state.messages,
      });
      set((s) => ({ results: { ...s.results, ...updated } }));
    } catch {
      // Keep the last valid plan if live recompute fails.
    }
  },
  setEdgeMode: (value) => set({ edgeMode: value }),
  setTab: (tab) => set({ tab }),
  setFrameIndex: (i) => set({ frameIndex: i }),
  setPlaying: (value) => set({ playing: value }),
  setShowTruthOverlay: (value) => set({ showTruthOverlay: value }),
  setMapSlider: (value) => set({ mapSlider: value }),
}));

export const agentIds = (): AgentId[] => ['fusion', 'interpretation', 'georeferencing', 'damage', 'spatial', 'prioritisation', 'planning', 'qa'];
