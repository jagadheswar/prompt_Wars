import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { Badge, Empty } from './ui';

export function RiskReport() {
  const qa = useAppStore((s) => s.results.qa);
  const tone = qa?.overall === 'NO-GO' ? 'red' : qa?.overall === 'CAUTION' ? 'amber' : 'green';

  return (
    <section className="rounded-xl border border-slate-700/70 bg-gradient-to-br from-ink-800 to-ink-700 p-3 shadow-lg shadow-black/20">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert size={16} className={tone === 'red' ? 'text-red-400' : tone === 'amber' ? 'text-amber-400' : 'text-emerald-400'} />
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-100">Risk Report</h2>
            <p className="text-[10px] text-slate-500">QA / critic agent · problems, causes and fixes</p>
          </div>
        </div>
        <Badge tone={tone}>{qa?.overall ?? 'PENDING'}</Badge>
      </div>
      {!qa ? (
        <Empty text="Run the full pipeline to generate the risk report." />
      ) : qa.risks.length === 0 ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-[11px] text-emerald-300"><CheckCircle2 size={14} /> No problems detected. All checks passed.</div>
      ) : (
        <div className="grid gap-1.5 md:grid-cols-2 xl:grid-cols-3">
          {qa.risks.map((risk) => (
            <div key={risk.id} className="rounded-lg border border-slate-700/70 bg-slate-900/50 p-2">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="truncate text-[10px] font-bold text-slate-200">{risk.category}: {risk.cause}</span>
                <Badge tone={risk.severity === 'High' ? 'red' : risk.severity === 'Med' ? 'amber' : 'slate'}>{risk.severity}</Badge>
              </div>
              <p className="text-[10px] leading-snug text-slate-400">{risk.detail}</p>
              <p className="mt-1 flex items-start gap-1 text-[10px] leading-snug text-cyan-300"><AlertTriangle size={10} className="mt-0.5 shrink-0" /> {risk.fix}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
