import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAppStore } from '../../store/useAppStore';
import type { DamageLevel } from '../../types';
import { Empty, Stat } from '../ui';
import { DAMAGE_COLORS } from '../../utils/constants';

export function DamageReport() {
  const damage = useAppStore((s) => s.results.damage);
  if (!damage) return <Empty text="Damage analysis has not run yet." />;
  const levels: DamageLevel[] = ['No', 'Minor', 'Major', 'Destroyed'];
  const data = levels.map((level) => ({ level, count: damage.counts[level] }));
  const roadCounts = { Passable: 0, Degraded: 0, Blocked: 0 };
  damage.roads.forEach((r) => { roadCounts[r.condition] += 1; });
  const worst = [...damage.buildings].sort((a, b) => b.changeScore - a.changeScore).slice(0, 8);

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Buildings" value={damage.buildings.length} />
          <Stat label="Destroyed" value={damage.counts.Destroyed} tone="text-red-300" />
          <Stat label="Flooded / damaged" value={`${(damage.floodedAreaM2 / 1e6).toFixed(2)} km²`} tone="text-cyan-300" />
          <Stat label="People affected" value={damage.affectedPopulation.toLocaleString()} tone="text-amber-300" />
        </div>
        <div className="rounded-lg border border-slate-700 bg-slate-900/40 p-2">
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">Building damage distribution</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="level" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip contentStyle={{ background: '#0d1626', border: '1px solid #334155', fontSize: 10 }} />
                <Bar dataKey="count" name="Buildings">
                  {data.map((d) => <Cell key={d.level} fill={DAMAGE_COLORS[d.level]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-slate-900/40 p-2">
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">Road network status</h3>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Passable" value={roadCounts.Passable} tone="text-emerald-300" />
            <Stat label="Degraded" value={roadCounts.Degraded} tone="text-amber-300" />
            <Stat label="Blocked" value={roadCounts.Blocked} tone="text-red-300" />
          </div>
        </div>
      </div>
      <div className="overflow-auto rounded-lg border border-slate-700">
        <table className="w-full text-left font-mono text-[10px]">
          <thead className="bg-ink-700 text-slate-400"><tr><th className="px-2 py-1.5">Building</th><th className="px-2 py-1.5">Zone</th><th className="px-2 py-1.5">Change</th><th className="px-2 py-1.5">Level</th><th className="px-2 py-1.5">Occupants</th></tr></thead>
          <tbody className="divide-y divide-slate-800 text-slate-300">
            {worst.map((b) => (
              <tr key={b.id} className="hover:bg-cyan-500/5">
                <td className="px-2 py-1 text-cyan-300">{b.id}</td><td className="px-2 py-1">{b.zoneId}</td>
                <td className="px-2 py-1">{b.changeScore.toFixed(2)}</td>
                <td className="px-2 py-1" style={{ color: DAMAGE_COLORS[b.damageLevel] }}>{b.damageLevel}</td>
                <td className="px-2 py-1">{b.occupants}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
