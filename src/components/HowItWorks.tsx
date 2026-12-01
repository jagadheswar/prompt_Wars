import { Brain, MapPinned, Satellite, Truck } from 'lucide-react';
import { OPERATION } from '../utils/constants';

const STEPS = [
  {
    icon: <Satellite size={20} />,
    title: '1. Gather',
    text: 'Satellite, radar, road and population records arrive automatically.',
    color: 'text-cyan-300 border-cyan-400/25 bg-cyan-400/5',
  },
  {
    icon: <Brain size={20} />,
    title: '2. Understand',
    text: 'AI scans UAV footage to find people, vehicles and damaged buildings.',
    color: 'text-violet-300 border-violet-400/25 bg-violet-400/5',
  },
  {
    icon: <MapPinned size={20} />,
    title: '3. Locate & rank',
    text: 'Each sighting is pinned on the map and the worst-hit areas are ranked.',
    color: 'text-amber-300 border-amber-400/25 bg-amber-400/5',
  },
  {
    icon: <Truck size={20} />,
    title: '4. Respond',
    text: 'Boats, ambulances and teams get routes and arrival times by themselves.',
    color: 'text-emerald-300 border-emerald-400/25 bg-emerald-400/5',
  },
];

export function HowItWorks() {
  return (
    <section className="rounded-2xl border border-slate-700/70 bg-ink-800/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-50">What this system does</h2>
          <p className="text-xs text-slate-400">Four simple jobs, repeated every {OPERATION.refreshSeconds} seconds — completely automatic.</p>
        </div>
        <span className="rounded-lg border border-emerald-400/25 bg-emerald-400/5 px-2.5 py-1 text-[11px] font-bold text-emerald-300">NO INPUTS REQUIRED</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((step) => (
          <div key={step.title} className={`rounded-xl border ${step.color} p-3`}>
            <span className={`inline-flex ${step.color.split(' ')[0]}`}>{step.icon}</span>
            <h3 className="mt-2 text-sm font-bold text-slate-100">{step.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">{step.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
