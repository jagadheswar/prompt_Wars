import { Clock3, Navigation, PackageCheck, Route } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Badge, Empty, Stat } from '../ui';

const RESOURCE_LABELS: Record<string, string> = {
  ambulances: 'Ambulance',
  boats: 'Rescue boat',
  rescueTeams: 'Rescue team',
  reliefTrucks: 'Relief truck',
};

export function ResourcePlan() {
  const plan = useAppStore((s) => s.results.planning);
  const scenario = useAppStore((s) => s.scenario);
  if (!plan) return <Empty text="The response plan is being prepared." />;

  const remaining = Object.values(plan.remaining).reduce((sum, n) => sum + n, 0);

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-4">
        <Stat label="Deployments" value={plan.allocations.length} tone="text-cyan-300" />
        <Stat label="Units sent" value={plan.allocations.reduce((n, a) => n + a.units, 0)} />
        <Stat label="Travel planned" value={`${(plan.totalTravelM / 1000).toFixed(1)} km`} />
        <Stat label="Units held back" value={remaining} tone="text-emerald-300" />
      </div>
      {plan.allocations.length === 0 ? (
        <Empty text="No deployment is needed with the current assessment." />
      ) : (
        <ol className="space-y-2">
          {plan.allocations.map((a) => {
            const locality = scenario.zones.find((z) => z.id === a.zoneId)?.name ?? a.zoneId;
            return (
              <li key={a.id} className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-400/15 text-xs font-bold text-emerald-300">{a.rank}</span>
                    <span className="text-sm font-bold text-slate-100">{RESOURCE_LABELS[a.resource] ?? a.resource} × {a.units}</span>
                    <Badge tone="cyan">→ {locality}</Badge>
                    {a.route ? <Badge tone="green"><Route size={10} /> ROUTE READY</Badge> : <Badge tone="red">NO ROUTE</Badge>}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-xs text-amber-300">
                    <Clock3 size={13} /> ETA {a.etaMin} min
                  </div>
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-400">
                  <PackageCheck size={13} className="mt-0.5 shrink-0 text-cyan-300" /> {a.reason}
                </p>
                {a.route && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Navigation size={12} /> Route length {(a.route.distanceM / 1000).toFixed(1)} km · travel time {Math.round(a.route.travelSec / 60)} min
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
