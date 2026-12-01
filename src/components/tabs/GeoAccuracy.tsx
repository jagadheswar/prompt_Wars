import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { useAppStore } from '../../store/useAppStore';
import { TARGET_MEAN_ERROR_M } from '../../utils/constants';
import { Badge, Empty, Stat } from '../ui';

export function GeoAccuracy() {
  const geo = useAppStore((s) => s.results.georeferencing);
  if (!geo) return <Empty text="Georeferencing evaluation has not run yet." />;
  const s = geo.stats;
  const originLon = geo.scatter[0]?.truth.lon ?? 0;
  const originLat = geo.scatter[0]?.truth.lat ?? 0;
  const scatterData = geo.scatter.slice(0, 120).map((p) => ({ x: (p.truth.lon - originLon) * 111320, y: (p.truth.lat - originLat) * 111000, err: p.errorM }));
  const scatterEst = geo.scatter.slice(0, 120).map((p) => ({ x: (p.estimated.lon - originLon) * 111320, y: (p.estimated.lat - originLat) * 111000, err: p.errorM }));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={s.pass ? 'green' : 'red'}>{s.pass ? 'PASS' : 'FAIL'} · target mean ≤ {TARGET_MEAN_ERROR_M} m</Badge>
        <span className="font-mono text-[10px] text-slate-500">Injected GNSS ±{geo.gnssNoiseM} m · attitude σ {geo.attitudeNoiseDeg.toFixed(2)}°</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Mean error" value={`${s.mean.toFixed(2)} m`} tone={s.pass ? 'text-emerald-300' : 'text-red-300'} />
        <Stat label="Median" value={`${s.median.toFixed(2)} m`} />
        <Stat label="RMSE" value={`${s.rmse.toFixed(2)} m`} />
        <Stat label="P90" value={`${s.p90.toFixed(2)} m`} />
        <Stat label="Samples" value={s.count} />
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <ChartCard title="Error histogram">
          <BarChart data={geo.histogram}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="bin" tick={{ fill: '#94a3b8', fontSize: 9 }} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 9 }} />
            <Tooltip contentStyle={{ background: '#0d1626', border: '1px solid #334155', fontSize: 10 }} />
            <Bar dataKey="count" fill="#22d3ee" />
          </BarChart>
        </ChartCard>
        <ChartCard title="Mean error vs altitude (m)">
          <LineChart data={geo.altitudeSweep}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="value" tick={{ fill: '#94a3b8', fontSize: 9 }} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 9 }} />
            <Tooltip contentStyle={{ background: '#0d1626', border: '1px solid #334155', fontSize: 10 }} />
            <Line type="monotone" dataKey="meanError" stroke="#f472b6" dot={{ r: 2 }} />
          </LineChart>
        </ChartCard>
        <ChartCard title="Mean error vs GNSS noise (m)">
          <LineChart data={geo.gnssSweep}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="value" tick={{ fill: '#94a3b8', fontSize: 9 }} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 9 }} />
            <Tooltip contentStyle={{ background: '#0d1626', border: '1px solid #334155', fontSize: 10 }} />
            <Line type="monotone" dataKey="meanError" stroke="#fbbf24" dot={{ r: 2 }} />
          </LineChart>
        </ChartCard>
      </div>
      <ChartCard title="Estimated vs true positions (local ENU, metres)">
        <ScatterChart>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis type="number" dataKey="x" name="East (m)" tick={{ fill: '#94a3b8', fontSize: 9 }} />
          <YAxis type="number" dataKey="y" name="North (m)" tick={{ fill: '#94a3b8', fontSize: 9 }} />
          <ZAxis range={[20, 20]} />
          <Tooltip contentStyle={{ background: '#0d1626', border: '1px solid #334155', fontSize: 10 }} />
          <Scatter name="Ground truth" data={scatterData} fill="#4ade80" />
          <Scatter name="Estimated" data={scatterEst} fill="#fb7185" />
        </ScatterChart>
      </ChartCard>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900/40 p-2">
      <h3 className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">{title}</h3>
      <div className="h-44">{<ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>}</div>
    </div>
  );
}
