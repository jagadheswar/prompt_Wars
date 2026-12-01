import { useAppStore } from '../../store/useAppStore';
import type { Detection } from '../../types';
import { CLASS_COLORS } from '../../utils/constants';
import { Badge, Empty, Panel } from '../ui';

const EMPTY_DETECTIONS: Detection[] = [];

export function DetectionsTable() {
  const detections = useAppStore((s) => s.results.georeferencing?.detections ?? EMPTY_DETECTIONS);
  const scenario = useAppStore((s) => s.scenario);

  if (!detections.length) return <Empty text="The first automatic scan is still running." />;

  const counts = detections.reduce<Record<string, number>>((acc, d) => {
    acc[d.className] = (acc[d.className] ?? 0) + 1;
    return acc;
  }, {});
  const sorted = [...detections].sort((a, b) => b.confidence - a.confidence).slice(0, 30);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(counts).map(([name, count]) => (
          <span key={name} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-2.5 py-1.5 text-xs text-slate-200">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: CLASS_COLORS[name] ?? '#fff' }} />
            {name} <strong className="text-slate-50">{count}</strong>
          </span>
        ))}
        <Badge tone="green">SHOWING TOP 30 OF {detections.length}</Badge>
      </div>

      <Panel title="Objects identified by the AI" subtitle="Sorted by confidence · mapped to real coordinates" bodyClassName="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-slate-700 text-[11px] uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-2 py-2">Object</th>
              <th className="px-2 py-2">Locality</th>
              <th className="px-2 py-2">Confidence</th>
              <th className="px-2 py-2">Latitude</th>
              <th className="px-2 py-2">Longitude</th>
              <th className="px-2 py-2">Location error</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {sorted.map((d) => (
              <tr key={d.id} className="text-slate-300 hover:bg-emerald-400/5">
                <td className="px-2 py-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-100">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: CLASS_COLORS[d.className] ?? '#fff' }} />
                    {d.className}
                  </span>
                </td>
                <td className="px-2 py-2">{scenario.zones.find((z) => z.id === d.zoneId)?.name ?? d.zoneId ?? '—'}</td>
                <td className="px-2 py-2 font-mono text-emerald-300">{(d.confidence * 100).toFixed(0)}%</td>
                <td className="px-2 py-2 font-mono text-cyan-200">{d.lat?.toFixed(5) ?? '—'}</td>
                <td className="px-2 py-2 font-mono text-cyan-200">{d.lon?.toFixed(5) ?? '—'}</td>
                <td className="px-2 py-2 font-mono text-slate-400">±{d.estimatedErrorM?.toFixed(1) ?? '—'} m</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
