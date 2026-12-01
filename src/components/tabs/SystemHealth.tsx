import { CheckCircle2, Clock3, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { OPERATION } from '../../utils/constants';
import { Badge, Empty } from '../ui';

export function SystemHealth() {
  const { results, lastRunAt } = useAppStore();
  const qa = results.qa;
  if (!qa) return <Empty text="The first automatic health check is still running." />;

  const time = lastRunAt
    ? new Date(lastRunAt).toLocaleTimeString('en-IN', { timeZone: OPERATION.timezone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
    : '—';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900/50 p-3">
        <div className="flex items-center gap-2">
          <ShieldCheck size={18} className="text-emerald-300" />
          <div>
            <p className="text-sm font-bold text-slate-100">Overall assessment</p>
            <p className="text-xs text-slate-400">Checks run automatically with every assessment</p>
          </div>
        </div>
        <Badge tone={qa.overall === 'GO' ? 'green' : qa.overall === 'CAUTION' ? 'amber' : 'red'}>{qa.overall}</Badge>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {qa.checks.map((check) => (
          <div key={check.label} className="flex items-start gap-2 rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
            {check.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-400" /> : <XCircle size={16} className="mt-0.5 shrink-0 text-red-400" />}
            <div>
              <p className="text-sm font-semibold text-slate-100">{check.label}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{check.detail}</p>
            </div>
          </div>
        ))}
      </div>

      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Connected data sources</h3>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(results.fusion?.sources ?? []).map((source) => (
            <div key={source.key} className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/70 bg-slate-900/50 px-3 py-2">
              <span className="text-xs text-slate-200">{source.label}</span>
              {source.available
                ? <Badge tone="green">ONLINE</Badge>
                : <Badge tone="red">MISSING</Badge>}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-emerald-400/20 bg-emerald-400/5 px-3 py-2 text-xs text-slate-300">
        <span className="inline-flex items-center gap-1.5"><RefreshCw size={13} className="text-emerald-300" /> Auto refresh every {OPERATION.refreshSeconds}s</span>
        <span className="inline-flex items-center gap-1.5"><Clock3 size={13} className="text-cyan-300" /> Last run {time} IST</span>
      </div>
    </div>
  );
}
