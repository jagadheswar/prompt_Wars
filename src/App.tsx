import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { SituationSummary } from './components/SituationSummary';
import { MapPanel } from './components/MapPanel';
import { LiveGpsCard } from './components/LiveGpsCard';
import { VideoCanvas } from './components/VideoCanvas';
import { MissionPanel } from './components/MissionPanel';
import { HowItWorks } from './components/HowItWorks';
import { AgentConsole } from './components/AgentConsole';
import { RiskReport } from './components/RiskReport';
import { BottomTabs } from './components/BottomTabs';
import { useAppStore } from './store/useAppStore';
import { GpsProvider } from './hooks/useGps';
import { OPERATION } from './utils/constants';

export default function App() {
  const error = useAppStore((s) => s.error);
  const config = useAppStore((s) => s.config);

  // The whole assessment runs by itself on load and refreshes on a timer.
  useEffect(() => {
    void useAppStore.getState().run();
    const timer = window.setInterval(
      () => void useAppStore.getState().run(),
      OPERATION.refreshSeconds * 1000,
    );
    return () => window.clearInterval(timer);
  }, []);

  return (
    <GpsProvider center={{ lat: config.originLat, lon: config.originLon }}>
      <div className="min-h-screen bg-[#050a14] text-slate-200">
        <TopBar />
        <main className="mx-auto max-w-[1600px] space-y-4 p-4 md:p-6">
          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              <AlertTriangle size={16} /> Assessment warning: {error}
            </div>
          )}

          <SituationSummary />

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(340px,0.95fr)]">
            <div className="min-w-0 space-y-4">
              <MapPanel />
              <HowItWorks />
            </div>
            <div className="min-w-0 space-y-4">
              <LiveGpsCard />
              <VideoCanvas />
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(340px,0.95fr)]">
            <div className="min-w-0">
              <AgentConsole />
            </div>
            <div className="min-w-0 space-y-4">
              <MissionPanel />
              <RiskReport />
            </div>
          </div>

          <BottomTabs />

          <footer className="pb-4 pt-1 text-center text-xs text-slate-500">
            Automated flood response · {OPERATION.region}, {OPERATION.country} · Live GPS · AI-assisted decisions
          </footer>
        </main>
      </div>
    </GpsProvider>
  );
}
