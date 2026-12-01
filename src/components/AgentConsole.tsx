import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, CircleDashed, LoaderCircle, MessageSquare, XCircle } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { AGENT_META } from '../utils/constants';
import type { AgentId } from '../types';
import { Badge, Panel } from './ui';

export function AgentConsole() {
  const { statuses, results, messages } = useAppStore();
  const [expanded, setExpanded] = useState<AgentId | null>(null);

  return (
    <Panel title="Agent Console" subtitle="Shared context · inter-agent message bus" className="h-full">
      <div className="max-h-[calc(100vh-190px)] space-y-2 overflow-y-auto pr-1">
        {AGENT_META.map((meta, index) => {
          const status = statuses[meta.id];
          const isOpen = expanded === meta.id;
          const outcome = results[meta.id];
          return (
            <div key={meta.id} className={`rounded-lg border p-2 transition ${status.status === 'running' ? 'border-cyan-400/70 bg-cyan-500/10' : status.status === 'done' ? 'border-slate-700 bg-slate-900/60' : status.status === 'error' ? 'border-red-500/60 bg-red-500/10' : 'border-slate-800 bg-slate-900/20'}`}>
              <div className="flex items-start justify-between gap-2">
                <button type="button" onClick={() => setExpanded(isOpen ? null : meta.id)} aria-expanded={isOpen} className="flex min-w-0 items-start gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400">
                  {status.status === 'idle' ? <CircleDashed size={14} className="mt-0.5 shrink-0 text-slate-600" />
                    : status.status === 'running' ? <LoaderCircle size={14} className="mt-0.5 shrink-0 animate-spin text-cyan-300" />
                      : status.status === 'error' ? <XCircle size={14} className="mt-0.5 shrink-0 text-red-400" />
                        : <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-400" />}
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-semibold text-slate-200">{String(index + 1).padStart(2, '0')}. {meta.name}</span>
                    <span className="block font-mono text-[9px] text-slate-500">{meta.short} · {status.durationMs} ms</span>
                  </span>
                  {isOpen ? <ChevronDown size={12} className="mt-1 shrink-0 text-slate-500" /> : <ChevronRight size={12} className="mt-1 shrink-0 text-slate-500" />}
                </button>
                <Badge tone={status.status === 'done' ? 'green' : status.status === 'running' ? 'cyan' : status.status === 'error' ? 'red' : 'slate'}>
                  {status.status === 'done' ? `${Math.round(status.confidence * 100)}%` : status.status}
                </Badge>
              </div>
              {status.status === 'done' && (
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400" style={{ width: `${Math.round(status.confidence * 100)}%` }} />
                </div>
              )}
              {isOpen && (
                <div className="mt-2 space-y-2 border-t border-slate-700/60 pt-2 text-[10px] leading-relaxed">
                  <div>
                    <div className="mb-0.5 font-bold uppercase tracking-wide text-slate-500">Inputs</div>
                    {status.inputs.length ? status.inputs.map((input, i) => <div key={i} className="font-mono text-slate-400">› {input}</div>) : <div className="text-slate-600">No inputs yet</div>}
                  </div>
                  <div>
                    <div className="mb-0.5 font-bold uppercase tracking-wide text-slate-500">Why?</div>
                    <p className="text-slate-300">{status.explanation || (status.error ? `Error: ${status.error}` : 'Waiting for pipeline run.')}</p>
                  </div>
                  {outcome && (
                    <div>
                      <div className="mb-0.5 font-bold uppercase tracking-wide text-slate-500">Output summary</div>
                      <pre className="max-h-28 overflow-auto rounded bg-black/50 p-1.5 font-mono text-[9px] text-cyan-200">{JSON.stringify(summarise(meta.id, outcome), null, 1)}</pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        <div className="rounded-lg border border-slate-700 bg-slate-900/40 p-2">
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400"><MessageSquare size={12} /> Message bus <span className="font-mono text-cyan-300">{messages.length}</span></div>
          <div className="max-h-28 space-y-1 overflow-y-auto font-mono text-[9px] text-slate-500">
            {messages.length === 0 && <div>No messages yet — run the pipeline.</div>}
            {messages.map((m) => <div key={m.id}><span className="text-cyan-400">{m.from}</span> → <span className="text-slate-300">{m.to}</span>: {m.topic} · {m.detail}</div>)}
          </div>
        </div>
      </div>
    </Panel>
  );
}

function summarise(id: AgentId, value: unknown): unknown {
  const v = value as Record<string, unknown>;
  switch (id) {
    case 'fusion': return { sources: (v.sources as unknown[])?.length, gaps: (v.gaps as unknown[])?.length, quality: v.quality };
    case 'interpretation': return { detections: (v.detections as unknown[])?.length, frames: v.framesSampled, missed: v.missed, falsePositives: v.falsePositives };
    case 'georeferencing': return { count: (v.detections as unknown[])?.length, stats: v.stats };
    case 'damage': return { counts: v.counts, floodedAreaM2: Math.round(Number(v.floodedAreaM2)), affectedPopulation: v.affectedPopulation };
    case 'spatial': return { nodes: Object.keys((v.graph as { nodes: object }).nodes).length, isolated: v.isolatedZones };
    case 'prioritisation': return { top: (v.zones as { zoneId: string; score: number }[])?.[0] };
    case 'planning': return { allocations: (v.allocations as unknown[])?.length, unmet: v.unmetZones };
    case 'qa': return { overall: v.overall, risks: (v.risks as unknown[])?.length };
  }
}
