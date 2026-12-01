import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAppStore } from '../../store/useAppStore';
import type { DamageLevel } from '../../types';
import { Empty, Stat } from '../ui';
import { DAMAGE_COLORS } from '../../utils/constants';

export function DamageReport() {
  const damage = useAppStore((s) => s.results.damage);
  const scenario = useAppStore((s) => s.scenario);
  if (!damage) return <Empty text="Damage analysis is running now." />;

  const levels: DamageLevel[] = ['No', 'Minor', 'Major', 'Destroyed'];
  const data = levels.map((level) => ({ level, count: damage.counts[level] }));
  const roadCounts = { Passable: 0, Degraded: 0, Blocked: 0 };
  damage.roads.forEach((r) => { roadCounts[r.condition] += 1; });
  const worst = [...damage.buildings].sort((a, b) => b.changeScore - a.changeScore).slice(0, 8);

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Buildings checked" value={damage.buildings.length} />
          <Stat label="Destroyed" value={damage.counts.Destroyed} tone="text-rose-300" />
          <Stat label="Flooded area" value={`${(damage.floodedAreaM2 / 1e6).toFixed(2)} km²`} tone="text-cyan-300" />
          <Stat label="People affected" value={damage.affectedPopulation.toLocaleString('en-IN')} tone="text-amber-300" />
        </div>
        <div className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-300">Building damage</h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="level" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                <YAxis tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#0d1626', border: '1px solid #334155', fontSize: 11 }} />
                <Bar dataKey="count" name="Buildings">
                  {data.map((d) => <Cell key={d.level} fill={DAMAGE_COLORS[d.level]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-300">Road conditions</h3>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Open" value={roadCounts.Passable} tone="text-emerald-300" />
            <Stat label="Slow" value={roadCounts.Degraded} tone="text-amber-300" />
            <Stat label="Blocked" value={roadCounts.Blocked} tone="text-rose-300" />
          </div>
        </div>
      </div>
      <div className="overflow-auto rounded-xl border border-slate-700/70">
        <table className="w-full text-left text-xs">
          <thead className="bg-ink-700 text-[11px] uppercase tracking-wide text-slate-400">
            <tr><th className="px-2 py-2">Locality</th><th className="px-2 py-2">Building</th><th className="px-2 py-2">Change</th><th className="px-2 py-2">Damage</th><th className="px-2 py-2">Occupants</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-300">
            {worst.map((b) => (
              <tr key={b.id} className="hover:bg-emerald-400/5">
                <td className="px-2 py-2">{scenario.zones.find((z) => z.id === b.zoneId)?.name ?? b.zoneId}</td>
                <td className="px-2 py-1 font-mono text-cyan-300">{b.id}</td>
                <td className="px-2 py-1">{(b.changeScore * 100).toFixed(0)}%</td>
                <td className="px-2 py-1 font-semibold" style={{ color: DAMAGE_COLORS[b.damageLevel] }}>{b.damageLevel}</td>
                <td className="px-2 py-1">{b.occupants}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
