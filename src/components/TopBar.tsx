import { useEffect, useRef, useState } from 'react';
import { Activity, CloudDownload, Play, RotateCcw, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { downloadBlob, detectionsToCSV, detectionsToGeoJSON, printableReport } from '../utils/exports';
import { Badge } from './ui';

export function TopBar() {
  const { running, progress, hasRun, scenarioStatus, results, scenario, run, loadDemo, edgeMode } = useAppStore();
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setExportOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const detections = results.georeferencing?.detections ?? [];
  const statusTone = scenarioStatus === 'complete' ? 'green' : scenarioStatus === 'error' ? 'red' : running ? 'cyan' : 'slate';
  const exportDetections = (fmt: 'geojson' | 'csv') => {
    downloadBlob(
      fmt === 'geojson' ? detectionsToGeoJSON(detections) : detectionsToCSV(detections),
      `detections.${fmt === 'geojson' ? 'geojson' : 'csv'}`,
      fmt === 'geojson' ? 'application/geo+json' : 'text/csv',
    );
    setExportOpen(false);
  };

  return (
    <header className="sticky top-0 z-[1200] flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/80 bg-ink-900/95 px-3 py-2 backdrop-blur md:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-400/10 text-cyan-300">
          <Activity size={17} />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-100 md:text-base">
            PromptWars <span className="text-cyan-400">·</span> Agentic Disaster Response
          </h1>
          <p className="hidden text-[10px] text-slate-500 sm:block">ISRO Disaster Management Theme · Multi-Agent Assessment Mission Control</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={statusTone}>
          <span className={`h-1.5 w-1.5 rounded-full ${running ? 'animate-pulseSoft bg-cyan-300' : statusTone === 'green' ? 'bg-emerald-400' : 'bg-slate-400'}`} />
          {running ? `Running ${progress}/8` : scenarioStatus === 'complete' ? 'Pipeline Complete' : scenarioStatus === 'error' ? 'Pipeline Error' : 'Scenario Ready'}
        </Badge>
        {edgeMode && <Badge tone="amber">EDGE MODE</Badge>}
        {hasRun && results.qa && (
          <Badge tone={results.qa.overall === 'GO' ? 'green' : results.qa.overall === 'CAUTION' ? 'amber' : 'red'}>
            <ShieldCheck size={10} /> QA {results.qa.overall}
          </Badge>
        )}
        <button
          type="button"
          onClick={run}
          disabled={running}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <Play size={13} fill="currentColor" /> {running ? 'Running…' : 'Run Full Pipeline'}
        </button>
        <button
          type="button"
          onClick={loadDemo}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-cyan-400 hover:text-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <RotateCcw size={12} /> <span className="hidden sm:inline">Load Demo Scenario</span><span className="sm:hidden">Demo</span>
        </button>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            aria-expanded={exportOpen}
            aria-haspopup="menu"
            onClick={() => setExportOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-cyan-400 hover:text-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <CloudDownload size={13} /> Export
          </button>
          {exportOpen && (
            <div role="menu" className="absolute right-0 top-full z-[1300] mt-1 w-48 overflow-hidden rounded-lg border border-slate-600 bg-ink-800 shadow-xl">
              {[
                { label: 'Detections · GeoJSON', action: () => exportDetections('geojson') },
                { label: 'Detections · CSV', action: () => exportDetections('csv') },
                { label: 'Response plan · JSON', action: () => { downloadBlob(JSON.stringify(results.planning ?? {}, null, 2), 'response_plan.json', 'application/json'); setExportOpen(false); } },
                { label: 'Printable report · HTML', action: () => { downloadBlob(printableReport(scenario, results.planning, results.qa, detections), 'response_report.html', 'text/html'); setExportOpen(false); } },
              ].map((item) => (
                <button key={item.label} type="button" role="menuitem" onClick={item.action} className="block w-full px-3 py-2 text-left text-[11px] text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-200">
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
