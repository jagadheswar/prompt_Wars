import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { useAppStore } from '../../store/useAppStore';
import { TARGET_MEAN_ERROR_M } from '../../utils/constants';
import { Badge, Empty, Stat } from '../ui';

export function GeoAccuracy() {
  const geo = useAppStore((s) => s.results.georeferencing);
  if (!geo) return <Empty text="Location accuracy is being measured." />;
  const s = geo.stats;
  const originLon = geo.scatter[0]?.truth.lon ?? 0;
  const originLat = geo.scatter[0]?.truth.lat ?? 0;
  const scatterData = geo.scatter.slice(0, 120).map((p) => ({ x: (p.truth.lon - originLon) * 111320, y: (p.truth.lat - originLat) * 111000 }));
  const scatterEst = geo.scatter.slice(0, 120).map((p) => ({ x: (p.estimated.lon - originLon) * 111320, y: (p.estimated.lat - originLat) * 111000 }));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-3 py-2">
        <Badge tone={s.pass ? 'green' : 'red'}>{s.pass ? 'WITHIN TARGET' : 'REVIEW NEEDED'}</Badge>
        <span className="text-xs text-slate-300">
          Average location error is <strong className="text-slate-50">{s.mean.toFixed(2)} m</strong>; the response target is ≤ {TARGET_MEAN_ERROR_M} m.
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Mean error" value={`${s.mean.toFixed(2)} m`} tone={s.pass ? 'text-emerald-300' : 'text-rose-300'} />
        <Stat label="Typical error" value={`${s.median.toFixed(2)} m`} />
        <Stat label="Worst cases" value={`${s.p90.toFixed(2)} m`} />
        <Stat label="Maximum" value={`${s.max.toFixed(2)} m`} />
        <Stat label="Objects checked" value={s.count} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <ChartCard title="How often each error size occurs">
          <BarChart data={geo.histogram}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="bin" tick={{ fill: '#cbd5e1', fontSize: 10 }} />
            <YAxis tick={{ fill: '#cbd5e1', fontSize: 10 }} />
            <Tooltip contentStyle={{ background: '#0d1626', border: '1px solid #334155', fontSize: 11 }} />
            <Bar dataKey="count" fill="#22d3ee" name="Objects" />
          </BarChart>
        </ChartCard>
        <ChartCard title="Mapped position vs ground truth (metres)">
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis type="number" dataKey="x" name="East (m)" tick={{ fill: '#cbd5e1', fontSize: 10 }} />
            <YAxis type="number" dataKey="y" name="North (m)" tick={{ fill: '#cbd5e1', fontSize: 10 }} />
            <ZAxis range={[22, 22]} />
            <Tooltip contentStyle={{ background: '#0d1626', border: '1px solid #334155', fontSize: 11 }} />
            <Scatter name="Ground truth" data={scatterData} fill="#4ade80" />
            <Scatter name="Mapped" data={scatterEst} fill="#fb7185" />
          </ScatterChart>
        </ChartCard>
      </div>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <div className="rounded-xl border border-slate-700/70 bg-slate-900/50 p-3">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-300">{title}</h3>
      <div className="h-56"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
    </div>
  );
}
