import { useMemo, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import type { Detection } from '../../types';
import { Badge, Empty } from '../ui';

type SortKey = 'id' | 'className' | 'confidence' | 'frame' | 'estimatedErrorM';

/** Stable reference: Zustand v5 requires selectors to return cached snapshots. */
const EMPTY_DETECTIONS: Detection[] = [];

export function DetectionsTable() {
  const detections = useAppStore((s) => s.results.georeferencing?.detections ?? EMPTY_DETECTIONS);
  const [filter, setFilter] = useState('All');
  const [minConfidence, setMinConfidence] = useState(0);
  const [sort, setSort] = useState<SortKey>('confidence');
  const [desc, setDesc] = useState(true);
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const rows = detections.filter((d) => (filter === 'All' || d.className === filter) && d.confidence >= minConfidence);
    return [...rows].sort((a, b) => {
      const av = a[sort] ?? 0;
      const bv = b[sort] ?? 0;
      const cmp = typeof av === 'string' ? String(av).localeCompare(String(bv)) : Number(av) - Number(bv);
      return desc ? -cmp : cmp;
    });
  }, [detections, filter, minConfidence, sort, desc]);
  const pageSize = 40;
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize);

  const sortBy = (key: SortKey) => {
    if (sort === key) setDesc(!desc);
    else { setSort(key); setDesc(true); }
    setPage(0);
  };

  if (!detections.length) return <Empty text="No detections yet. Press “Run Full Pipeline” to run the image interpretation and georeferencing agents." />;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="class-filter" className="text-[10px] text-slate-400">Class</label>
        <select id="class-filter" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(0); }} className="rounded border border-slate-600 bg-slate-900 px-2 py-1 text-[10px] text-slate-200 focus:border-cyan-400 focus:outline-none">
          {['All', 'Person', 'Vehicle', 'Building', 'Affected Area'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <label htmlFor="conf-filter" className="text-[10px] text-slate-400">Min confidence</label>
        <input id="conf-filter" type="range" min={0} max={0.95} step={0.05} value={minConfidence} onChange={(e) => { setMinConfidence(Number(e.target.value)); setPage(0); }} className="h-1.5 w-28 accent-cyan-400" />
        <span className="font-mono text-[10px] text-cyan-300">{minConfidence.toFixed(2)}</span>
        <Badge tone="cyan">{filtered.length} rows</Badge>
      </div>
      <div className="overflow-auto rounded-lg border border-slate-700">
        <table className="w-full min-w-[860px] text-left font-mono text-[10px]">
          <thead className="sticky top-0 bg-ink-700 text-slate-400">
            <tr>
              {([
                ['id', 'ID'], ['className', 'Class'], ['confidence', 'Conf'], ['bbox', 'BBox (x,y,w,h)'],
                ['lat', 'Lat'], ['lon', 'Lon'], ['estimatedErrorM', 'Error (m)'], ['damageLevel', 'Damage'], ['timestampSec', 'Time'], ['frame', 'Frame'],
              ] as const).map(([key, label]) => (
                <th key={key} scope="col" className="whitespace-nowrap px-2 py-1.5 font-semibold">
                  {(['id', 'className', 'confidence', 'frame', 'estimatedErrorM'] as string[]).includes(key) ? (
                    <button type="button" onClick={() => sortBy(key as SortKey)} className="hover:text-cyan-300 focus-visible:outline focus-visible:outline-1 focus-visible:outline-cyan-400">{label} {sort === key ? (desc ? '▼' : '▲') : ''}</button>
                  ) : label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-300">
            {visible.map((d: Detection) => (
              <tr key={d.id} className="hover:bg-cyan-500/5">
                <td className="px-2 py-1 text-cyan-300">{d.id}</td>
                <td className="px-2 py-1">{d.className}</td>
                <td className={`px-2 py-1 ${d.confidence < 0.45 ? 'text-amber-300' : ''}`}>{d.confidence.toFixed(2)}</td>
                <td className="px-2 py-1">{[d.bbox.x, d.bbox.y, d.bbox.w, d.bbox.h].join(', ')}</td>
                <td className="px-2 py-1">{d.lat?.toFixed(6) ?? '—'}</td>
                <td className="px-2 py-1">{d.lon?.toFixed(6) ?? '—'}</td>
                <td className="px-2 py-1">{d.estimatedErrorM?.toFixed(2) ?? '—'}</td>
                <td className="px-2 py-1">{d.damageLevel ?? '—'}</td>
                <td className="px-2 py-1">{d.timestampSec.toFixed(2)}s</td>
                <td className="px-2 py-1">{d.frame}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-[10px] text-slate-500">
        <span>Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, filtered.length)} of {filtered.length}</span>
        <div className="flex gap-1">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded border border-slate-600 px-2 py-0.5 disabled:opacity-30">Prev</button>
          <button type="button" disabled={(page + 1) * pageSize >= filtered.length} onClick={() => setPage(page + 1)} className="rounded border border-slate-600 px-2 py-0.5 disabled:opacity-30">Next</button>
        </div>
      </div>
    </div>
  );
}
