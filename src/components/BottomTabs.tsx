import { useAppStore, type BottomTab } from '../store/useAppStore';
import { DetectionsTable } from './tabs/DetectionsTable';
import { DamageReport } from './tabs/DamageReport';
import { PriorityZones } from './tabs/PriorityZones';
import { ResourcePlan } from './tabs/ResourcePlan';
import { GeoAccuracy } from './tabs/GeoAccuracy';
import { SystemHealth } from './tabs/SystemHealth';

const TABS: { id: BottomTab; label: string }[] = [
  { id: 'detections', label: 'Detections' },
  { id: 'damage', label: 'Damage report' },
  { id: 'priority', label: 'Priority areas' },
  { id: 'plan', label: 'Response plan' },
  { id: 'accuracy', label: 'Location accuracy' },
  { id: 'validation', label: 'System health' },
];

export function BottomTabs() {
  const tab = useAppStore((s) => s.tab);
  const setTab = useAppStore((s) => s.setTab);
  return (
    <section className="rounded-2xl border border-slate-700/70 bg-ink-800/70 shadow-lg shadow-black/20">
      <div role="tablist" aria-label="Report sections" className="flex flex-wrap gap-1 border-b border-slate-700/70 px-3 py-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400 ${
              tab === t.id ? 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/50' : 'text-slate-400 hover:bg-slate-700/40 hover:text-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="p-4">
        {tab === 'detections' && <DetectionsTable />}
        {tab === 'damage' && <DamageReport />}
        {tab === 'priority' && <PriorityZones />}
        {tab === 'plan' && <ResourcePlan />}
        {tab === 'accuracy' && <GeoAccuracy />}
        {tab === 'validation' && <SystemHealth />}
      </div>
    </section>
  );
}
