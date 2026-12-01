import { Cpu, MemoryStick, Timer } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { ScenarioPanel } from './components/ScenarioPanel';
import { VideoCanvas } from './components/VideoCanvas';
import { MapPanel } from './components/MapPanel';
import { AgentConsole } from './components/AgentConsole';
import { RiskReport } from './components/RiskReport';
import { BottomTabs } from './components/BottomTabs';
import { useAppStore } from './store/useAppStore';
import { AGENT_META, EDGE_RESOLUTION_FACTOR } from './utils/constants';

function Telemetry() {
  const { edgeMode, statuses, config, hasRun } = useAppStore();
  const latency = AGENT_META.reduce((s, a) => s + (statuses[a.id]?.durationMs ?? 0), 0);
  const pixels = config.imageWidth * config.imageHeight * (edgeMode ? EDGE_RESOLUTION_FACTOR ** 2 : 1);
  const memoryMb = Math.round((pixels * 4 * 3) / 1e6 + (config.buildings + config.vehicles) * 0.012 + (edgeMode ? 42 : 180));
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-slate-700/70 bg-ink-800/80 px-3 py-2 font-mono text-[10px] text-slate-400">
      <span className="font-bold uppercase tracking-wider text-slate-300">Telemetry</span>
      <span className="inline-flex items-center gap-1"><Cpu size={11} className="text-cyan-400" /> {edgeMode ? 'Jetson-class profile · FP16' : 'Workstation profile · FP32'}</span>
      <span className="inline-flex items-center gap-1"><Timer size={11} className="text-cyan-400" /> Pipeline latency {latency} ms {hasRun ? '' : '(pending)'}</span>
      <span className="inline-flex items-center gap-1"><MemoryStick size={11} className="text-cyan-400" /> Est. memory {memoryMb} MB</span>
      <span>Frame skip {edgeMode ? '1-in-2' : 'none'} · resolution {edgeMode ? `${Math.round(config.imageWidth * EDGE_RESOLUTION_FACTOR)}×${Math.round(config.imageHeight * EDGE_RESOLUTION_FACTOR)}` : `${config.imageWidth}×${config.imageHeight}`}</span>
    </div>
  );
}

export default function App() {
  const error = useAppStore((s) => s.error);
  return (
    <div className="min-h-screen bg-ink-900 text-slate-200">
      <TopBar />
      <main className="mx-auto max-w-[1920px] space-y-3 p-3 md:p-4">
        {error && (
          <div role="alert" className="rounded-lg border border-red-500/50 bg-red-500/10 p-2 text-[11px] text-red-300">Pipeline error: {error}</div>
        )}
        <div className="grid gap-3 xl:grid-cols-[300px_minmax(0,1fr)_330px]">
          <ScenarioPanel />
          <div className="min-w-0 space-y-3">
            <div className="grid gap-3 lg:grid-cols-2">
              <VideoCanvas />
              <MapPanel />
            </div>
            <Telemetry />
            <RiskReport />
          </div>
          <AgentConsole />
        </div>
        <BottomTabs />
        <footer className="pb-4 text-center font-mono text-[9px] text-slate-600">
          PromptWars × TechSpark · Deterministic offline simulation · Real pinhole-camera georeferencing · 8-agent pipeline
        </footer>
      </main>
    </div>
  );
}
