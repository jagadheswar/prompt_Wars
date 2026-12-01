import { AlertTriangle, ArrowUpRight, MapPin } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Badge, Empty, Stat } from '../ui';

export function PriorityZones() {
  const zones = useAppStore((s) => s.results.prioritisation?.zones);
  const scenario = useAppStore((s) => s.scenario);
  if (!zones) return <Empty text="Areas are being ranked right now." />;

  const critical = zones.filter((z) => z.score >= 60).length;

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <Stat label="Localities assessed" value={zones.length} />
        <Stat label="Need urgent help" value={critical} tone="text-rose-300" />
        <Stat label="Highest score" value={`${Math.round(zones[0]?.score ?? 0)} / 100`} tone="text-amber-300" />
      </div>
      <p className="rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-3 py-2 text-xs leading-relaxed text-slate-300">
        Each locality is scored using damage, number of people exposed, how vulnerable they are, how hard it is to reach and people spotted in the field. Weights are fixed and managed by the response system.
      </p>
      <div className="space-y-2">
        {zones.map((zone, index) => {
          const locality = scenario.zones.find((z) => z.id === zone.zoneId);
          const score = Math.round(zone.score);
          const tone = score >= 60 ? 'text-rose-300' : score >= 40 ? 'text-amber-300' : 'text-emerald-300';
          const bar = score >= 60 ? 'bg-rose-400' : score >= 40 ? 'bg-amber-400' : 'bg-emerald-400';
          return (
            <div key={zone.zoneId} className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-cyan-300">{index + 1}</span>
                  <div>
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-100"><MapPin size={13} className="text-cyan-300" /> {locality?.name ?? zone.zoneId}</h3>
                    <p className="text-[11px] text-slate-500">{locality?.population.toLocaleString('en-IN') ?? 0} residents · {zone.personsDetected} people spotted</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={score >= 60 ? 'red' : score >= 40 ? 'amber' : 'green'}>{score >= 60 ? 'URGENT' : score >= 40 ? 'HIGH' : 'STABLE'}</Badge>
                  <span className={`font-mono text-lg font-bold ${tone}`}>{score}</span>
                </div>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className={`h-full rounded-full ${bar} transition-all duration-700`} style={{ width: `${score}%` }} />
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
                {score >= 60 ? <AlertTriangle size={12} className="text-rose-300" /> : <ArrowUpRight size={12} className="text-emerald-300" />}
                Main reason: {zone.dominantDriver}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
