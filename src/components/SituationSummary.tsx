import { CheckCircle2, Clock3, Crosshair, MapPinned, Truck, Users } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { OPERATION, TARGET_MEAN_ERROR_M } from '../utils/constants';

export function SituationSummary() {
  const { results, scenario, running, lastRunAt } = useAppStore();
  const affected = results.damage?.affectedPopulation ?? 0;
  const priorityAreas = (results.prioritisation?.zones ?? []).filter((z) => z.score >= 60).length;
  const units = results.planning?.allocations.reduce((n, a) => n + a.units, 0) ?? 0;
  const mean = results.georeferencing?.stats.mean;
  const timestamp = lastRunAt
    ? new Date(lastRunAt).toLocaleTimeString('en-IN', { timeZone: OPERATION.timezone, hour: '2-digit', minute: '2-digit', hour12: false })
    : '—';

  const cards = [
    {
      icon: <Users size={20} />,
      label: 'People affected',
      value: affected ? affected.toLocaleString('en-IN') : '…',
      note: 'Estimated from exposure data',
      color: 'text-amber-300',
      border: 'border-amber-400/25 bg-amber-400/5',
    },
    {
      icon: <MapPinned size={20} />,
      label: 'High-priority areas',
      value: priorityAreas || '…',
      note: `of ${scenario.zones.length} monitored localities`,
      color: 'text-rose-300',
      border: 'border-rose-400/25 bg-rose-400/5',
    },
    {
      icon: <Truck size={20} />,
      label: 'Rescue units deployed',
      value: units || '…',
      note: 'With planned arrival times',
      color: 'text-emerald-300',
      border: 'border-emerald-400/25 bg-emerald-400/5',
    },
    {
      icon: <Crosshair size={20} />,
      label: 'Map accuracy',
      value: mean !== undefined ? `${mean.toFixed(1)} m` : '…',
      note: mean !== undefined && mean <= TARGET_MEAN_ERROR_M ? 'Within the 10 m target' : 'Checking location quality',
      color: mean !== undefined && mean <= TARGET_MEAN_ERROR_M ? 'text-cyan-300' : 'text-amber-300',
      border: 'border-cyan-400/25 bg-cyan-400/5',
    },
  ];

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/20 bg-gradient-to-r from-emerald-500/10 via-cyan-500/5 to-transparent px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
            <CheckCircle2 size={19} />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-50">Situation in {OPERATION.region}</h2>
            <p className="text-xs text-slate-400">Monsoon flooding · continuous AI assessment · no operator input needed</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-300">
          <Clock3 size={14} className="text-cyan-300" />
          {running ? 'Refreshing assessment…' : `Updated ${timestamp} IST`}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className={`rounded-2xl border ${card.border} p-4 transition hover:-translate-y-0.5`}>
            <div className="flex items-start justify-between">
              <span className={`${card.color}`}>{card.icon}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Live</span>
            </div>
            <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-50">{card.value}</p>
            <p className="mt-0.5 text-sm font-semibold text-slate-300">{card.label}</p>
            <p className="mt-1 text-xs text-slate-500">{card.note}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
