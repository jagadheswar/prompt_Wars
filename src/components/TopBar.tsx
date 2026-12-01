import { useEffect, useState } from 'react';
import { Activity, Download, Radio, Satellite } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { OPERATION } from '../utils/constants';
import { downloadBlob, printableReport } from '../utils/exports';
import { useGps } from '../hooks/useGps';
import { Badge } from './ui';

function istClock(): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: OPERATION.timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date());
}

export function TopBar() {
  const { running, progress, hasRun, scenarioStatus, results, scenario } = useAppStore();
  const { fix } = useGps();
  const [clock, setClock] = useState(istClock);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(istClock()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const status = running
    ? { label: `Analysing ${progress}/8`, tone: 'cyan' as const }
    : scenarioStatus === 'error'
      ? { label: 'Attention needed', tone: 'red' as const }
      : hasRun
        ? { label: 'Live', tone: 'green' as const }
        : { label: 'Connecting', tone: 'amber' as const };

  return (
    <header className="sticky top-0 z-[1200] border-b border-slate-700/70 bg-[#060c18]/95 px-4 py-3 backdrop-blur-md md:px-6">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-400/10 text-emerald-300 shadow-lg shadow-emerald-500/10">
            <Activity size={22} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-slate-50 md:text-xl">
              Disaster Response <span className="text-emerald-400">Command</span>
            </h1>
            <p className="truncate text-xs text-slate-400">
              {OPERATION.event} · {OPERATION.region}, {OPERATION.country}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={status.tone}>
            <span className={`h-2 w-2 rounded-full ${running ? 'animate-pulseSoft bg-cyan-300' : status.tone === 'green' ? 'bg-emerald-400' : status.tone === 'red' ? 'bg-red-400' : 'bg-amber-400'}`} />
            {status.label}
          </Badge>
          <div className="hidden items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 sm:inline-flex">
            <Satellite size={14} className="text-cyan-300" />
            <span className="font-mono text-cyan-200">{fix.lat.toFixed(5)}°N, {fix.lon.toFixed(5)}°E</span>
            <span className="text-slate-500">±{fix.accuracyM.toFixed(1)} m</span>
            <span className="ml-1 rounded bg-cyan-400/10 px-1.5 py-0.5 font-semibold text-[10px] text-cyan-300">{fix.source}</span>
          </div>
          <div className="hidden items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 md:inline-flex">
            <Radio size={13} className="text-emerald-400" />
            <span className="font-mono">{clock} IST</span>
          </div>
          <button
            type="button"
            onClick={() => downloadBlob(
              printableReport(scenario, results.planning, results.qa, results.georeferencing?.detections ?? []),
              'guwahati_flood_response_report.html',
              'text/html',
            )}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-emerald-400 hover:text-emerald-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            <Download size={14} /> <span className="hidden sm:inline">Download report</span><span className="sm:hidden">Report</span>
          </button>
        </div>
      </div>
    </header>
  );
}
