import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAppStore } from '../../store/useAppStore';
import type { RiskWeights } from '../../types';
import { normaliseWeights } from '../../utils/stats';
import { Slider, Stat } from '../ui';
import { Empty } from '../ui';

const WEIGHT_LABELS: Record<keyof RiskWeights, string> = {
  damage: 'Damage severity',
  population: 'Population exposed',
  vulnerability: 'Vulnerability',
  accessibility: 'Accessibility difficulty',
  persons: 'Detected persons',
};

export function PriorityZones() {
  const zones = useAppStore((s) => s.results.prioritisation?.zones);
  const weights = useAppStore((s) => s.weights);
  const setWeight = useAppStore((s) => s.setWeight);
  if (!zones) return <Empty text="Prioritisation has not run yet." />;
  const normalised = normaliseWeights(weights);
  const top = zones[0];
  const chartData = zones.slice(0, 6).map((z) => {
    const row: Record<string, string | number> = { zone: z.zoneId };
    z.breakdown.forEach((b) => { row[b.label] = Number((b.weighted * 100).toFixed(1)); });
    return row;
  });

  return (
    <div className="grid gap-3 lg:grid-cols-[260px_1fr]">
      <div className="rounded-lg border border-slate-700 bg-slate-900/40 p-3">
        <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-cyan-300">Risk weights (live)</h3>
        <div className="space-y-2">
          {(Object.keys(WEIGHT_LABELS) as (keyof RiskWeights)[]).map((key) => (
            <Slider key={key} label={WEIGHT_LABELS[key]} value={weights[key]} min={0} max={1} step={0.05} onChange={(v) => setWeight(key, v)} />
          ))}
        </div>
        <div className="mt-3 rounded border border-slate-700 bg-black/30 p-2 font-mono text-[10px] text-slate-400">
          Σ normalised = <span className="text-emerald-300">{Object.values(normalised).reduce((s, v) => s + v, 0).toFixed(3)}</span>
          <div className="mt-1 text-[9px] leading-tight">Weights are renormalised to 1.00; downstream plan updates automatically.</div>
        </div>
      </div>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Stat label="Zones scored" value={zones.length} />
          <Stat label="Top zone" value={top?.zoneId ?? '—'} tone="text-cyan-300" />
          <Stat label="Top score" value={top?.score ?? 0} tone="text-amber-300" />
        </div>
        <div className="rounded-lg border border-slate-700 bg-slate-900/40 p-2">
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">Score breakdown (contribution points)</h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="zone" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} domain={[0, 100]} />
                <Tooltip contentStyle={{ background: '#0d1626', border: '1px solid #334155', fontSize: 10 }} />
                <Legend wrapperStyle={{ fontSize: 9 }} />
                {(['damage', 'population', 'vulnerability', 'accessibility', 'persons'] as (keyof RiskWeights)[]).map((key, i) => (
                  <Bar key={key} dataKey={WEIGHT_LABELS[key]} stackId="risk" fill={['#f87171', '#38bdf8', '#a78bfa', '#fbbf24', '#f472b6'][i]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="overflow-auto rounded-lg border border-slate-700">
          <table className="w-full min-w-[560px] text-left font-mono text-[10px]">
            <thead className="bg-ink-700 text-slate-400"><tr><th className="px-2 py-1.5">Zone</th><th className="px-2 py-1.5">Score</th><th className="px-2 py-1.5">Dominant driver</th><th className="px-2 py-1.5">Persons</th></tr></thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {zones.map((z) => <tr key={z.zoneId} className="hover:bg-cyan-500/5"><td className="px-2 py-1 text-cyan-300">{z.zoneId}</td><td className="px-2 py-1">{z.score}</td><td className="px-2 py-1">{z.dominantDriver}</td><td className="px-2 py-1">{z.personsDetected}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
