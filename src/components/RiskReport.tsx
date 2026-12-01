import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { Badge, Empty, Panel } from './ui';

export function RiskReport() {
  const qa = useAppStore((s) => s.results.qa);
  const tone = qa?.overall === 'NO-GO' ? 'red' : qa?.overall === 'CAUTION' ? 'amber' : 'green';

  return (
    <Panel
      title="Field Alerts"
      subtitle="Things the response team should know"
      action={<Badge tone={tone}>{qa?.overall ?? 'CHECKING'}</Badge>}
    >
      {!qa ? (
        <Empty text="The first live assessment is still running." />
      ) : qa.risks.length === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">
          <CheckCircle2 size={17} /> All checks passed. The plan is ready to use.
        </div>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {qa.risks.map((risk) => (
            <div key={risk.id} className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  {risk.severity === 'High' ? <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-400" />
                    : risk.severity === 'Med' ? <Info size={16} className="mt-0.5 shrink-0 text-amber-400" />
                      : <Info size={16} className="mt-0.5 shrink-0 text-slate-400" />}
                  <div className="text-sm font-bold text-slate-100">{risk.cause}</div>
                </div>
                <Badge tone={risk.severity === 'High' ? 'red' : risk.severity === 'Med' ? 'amber' : 'slate'}>{risk.severity}</Badge>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{risk.detail}</p>
              <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-cyan-400/20 bg-cyan-400/5 px-2 py-1.5 text-xs leading-relaxed text-cyan-200">
                <ShieldCheck size={13} className="mt-0.5 shrink-0" /> {risk.fix}
              </p>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
