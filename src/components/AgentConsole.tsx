import { CheckCircle2, CircleDashed, LoaderCircle, XCircle } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { AGENT_META, AGENT_STEPS, OPERATION } from '../utils/constants';
import type { AgentId, PipelineResults } from '../types';
import { Badge, Panel } from './ui';

export function AgentConsole() {
  const { statuses, results, running, progress, scenario } = useAppStore();

  return (
    <Panel
      title="How The System Works"
      subtitle="Eight automatic steps · updated live"
      action={<Badge tone={running ? 'cyan' : 'green'}>{running ? `${progress}/8 ACTIVE` : '8/8 COMPLETE'}</Badge>}
    >
      <div className="space-y-2">
        {AGENT_META.map((meta, index) => {
          const status = statuses[meta.id];
          const done = status.status === 'done';
          const outcome = outcomeText(meta.id, results, scenario);
          return (
            <div key={meta.id} className={`rounded-xl border p-3 transition ${status.status === 'running' ? 'border-cyan-400/70 bg-cyan-500/10' : done ? 'border-slate-700/70 bg-slate-900/50' : status.status === 'error' ? 'border-red-500/60 bg-red-500/10' : 'border-slate-800 bg-slate-900/20'}`}>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-cyan-300">
                  {index + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-100">{AGENT_STEPS[meta.id].title}</h3>
                    {status.status === 'idle' ? <CircleDashed size={15} className="shrink-0 text-slate-600" />
                      : status.status === 'running' ? <LoaderCircle size={15} className="shrink-0 animate-spin text-cyan-300" />
                        : status.status === 'error' ? <XCircle size={15} className="shrink-0 text-red-400" />
                          : <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />}
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-slate-400">{AGENT_STEPS[meta.id].plain}</p>
                  <p className={`mt-1.5 text-xs font-semibold ${done ? 'text-emerald-200' : 'text-slate-500'}`}>
                    {done ? outcome : status.status === 'running' ? 'Working…' : status.status === 'error' ? 'Needs attention' : 'Waiting'}
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-500" style={{ width: `${done ? Math.round(status.confidence * 100) : status.status === 'running' ? 45 : 0}%` }} />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 rounded-lg border border-emerald-400/20 bg-emerald-400/5 px-3 py-2 text-xs leading-relaxed text-slate-300">
        These steps run on their own every {OPERATION.refreshSeconds} seconds. You do not need to press anything or enter any values.
      </p>
    </Panel>
  );
}

function outcomeText(id: AgentId, r: PipelineResults, scenario: ReturnType<typeof useAppStore.getState>['scenario']): string {
  switch (id) {
    case 'fusion': {
      const sources = r.fusion?.sources.filter((s) => s.available).length ?? 0;
      return `${sources} live data sources combined · quality ${Math.round((r.fusion?.quality ?? 0) * 100)}%`;
    }
    case 'interpretation': {
      const count = r.interpretation?.detections.length ?? 0;
      return `${count} objects spotted in the UAV footage`;
    }
    case 'georeferencing': {
      const s = r.georeferencing?.stats;
      return s ? `${s.count} objects mapped · average error ${s.mean.toFixed(1)} m (target ≤ 10 m)` : 'Positions being calculated';
    }
    case 'damage': {
      const d = r.damage;
      return d ? `${d.counts.Major + d.counts.Destroyed} buildings badly damaged · ${d.affectedPopulation.toLocaleString('en-IN')} people affected` : 'Damage being assessed';
    }
    case 'spatial': {
      const s = r.spatial;
      return s ? `${s.isolatedZones.length} hard-to-reach areas · routes recalculated around closures` : 'Road access being checked';
    }
    case 'prioritisation': {
      const z = r.prioritisation?.zones[0];
      return z ? `Top priority: ${scenario.zones.find((zone) => zone.id === z.zoneId)?.name ?? z.zoneId} · score ${Math.round(z.score)}` : 'Areas being ranked';
    }
    case 'planning': {
      const p = r.planning;
      return p ? `${p.allocations.reduce((n, a) => n + a.units, 0)} rescue units assigned across ${p.allocations.length} deployments` : 'Rescue plan being built';
    }
    case 'qa': {
      const q = r.qa;
      return q ? `${q.overall} · ${q.risks.length === 0 ? 'no issues found' : `${q.risks.length} issue${q.risks.length > 1 ? 's' : ''} flagged`}` : 'Plan being checked';
    }
  }
}

