import { useAppStore } from '../../store/useAppStore';
import { Badge, Empty, Stat } from '../ui';

export function ResourcePlan() {
  const plan = useAppStore((s) => s.results.planning);
  if (!plan) return <Empty text="Response planning has not run yet." />;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Deployments" value={plan.allocations.length} tone="text-cyan-300" />
        <Stat label="Planned travel" value={`${(plan.totalTravelM / 1000).toFixed(1)} km`} />
        <Stat label="Unmet zones" value={plan.unmetZones.length} tone={plan.unmetZones.length ? 'text-red-300' : 'text-emerald-300'} />
        <Stat label="Units remaining" value={Object.values(plan.remaining).reduce((s, n) => s + n, 0)} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(plan.remaining).map(([k, v]) => <Badge key={k} tone={v === 0 ? 'red' : 'slate'}>{k}: {v}</Badge>)}
      </div>
      {plan.allocations.length === 0 ? (
        <Empty text="No resources available — allocate units in the left panel and re-run." />
      ) : (
        <ol className="space-y-2">
          {plan.allocations.map((a) => (
            <li key={a.id} className="rounded-lg border border-slate-700 bg-slate-900/50 p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-500/15 font-mono text-[10px] font-bold text-cyan-300">{a.rank}</span>
                  <span className="text-[11px] font-bold text-slate-100">{a.resource} × {a.units}</span>
                  <Badge tone="cyan">→ {a.zoneId}</Badge>
                  {a.route ? <Badge tone="green">ROUTE OK</Badge> : <Badge tone="red">NO ROUTE</Badge>}
                </div>
                <div className="font-mono text-[10px] text-amber-300">ETA {a.etaMin} min {a.route && `· ${(a.route.distanceM / 1000).toFixed(1)} km`}</div>
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-400">{a.reason}</p>
              {a.route && <p className="mt-1 font-mono text-[9px] text-slate-600">Path: {a.route.nodeIds.join(' → ')}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
