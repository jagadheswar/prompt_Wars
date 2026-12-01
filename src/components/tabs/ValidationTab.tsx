import { VALIDATION } from '../../utils/validation';
import { Badge, Stat } from '../ui';

export function ValidationTab() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Unit tests" value={`${VALIDATION.unitPassed}/${VALIDATION.unitTests}`} tone={VALIDATION.unitPassed === VALIDATION.unitTests && VALIDATION.unitTests > 0 ? 'text-emerald-300' : 'text-amber-300'} />
        <Stat label="Build" value={VALIDATION.build} />
        <Stat label="Generated" value={VALIDATION.generatedAt} />
        <Stat label="Browser cases" value={VALIDATION.browserFlows.length} />
      </div>
      <div className="rounded-lg border border-slate-700 bg-slate-900/40 p-3">
        <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-cyan-300">Automated test coverage</h3>
        <ul className="list-inside list-disc space-y-1 text-[10px] leading-relaxed text-slate-400">
          {VALIDATION.notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      </div>
      <div className="overflow-auto rounded-lg border border-slate-700">
        <table className="w-full min-w-[640px] text-left text-[10px]">
          <thead className="bg-ink-700 text-slate-400"><tr><th className="px-2 py-1.5">#</th><th className="px-2 py-1.5">Area</th><th className="px-2 py-1.5">Scenario / action</th><th className="px-2 py-1.5">Expected</th><th className="px-2 py-1.5">Observed</th><th className="px-2 py-1.5">Status</th></tr></thead>
          <tbody className="divide-y divide-slate-800 text-slate-300">
            {VALIDATION.browserFlows.length === 0 && <tr><td colSpan={6} className="px-2 py-4 text-center text-slate-500">Browser verification in progress — see artifacts/ for screenshots.</td></tr>}
            {VALIDATION.browserFlows.map((c) => (
              <tr key={c.id} className="hover:bg-cyan-500/5">
                <td className="px-2 py-1 font-mono text-cyan-300">{c.id}</td><td className="px-2 py-1">{c.area}</td><td className="px-2 py-1">{c.scenario}</td><td className="px-2 py-1">{c.expected}</td><td className="px-2 py-1">{c.observed}</td>
                <td className="px-2 py-1"><Badge tone={c.status === 'PASS' ? 'green' : 'red'}>{c.status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
