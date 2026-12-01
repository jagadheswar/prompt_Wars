import { useAppStore, type BottomTab } from '../store/useAppStore';
import { DetectionsTable } from './tabs/DetectionsTable';
import { DamageReport } from './tabs/DamageReport';
import { PriorityZones } from './tabs/PriorityZones';
import { ResourcePlan } from './tabs/ResourcePlan';
import { GeoAccuracy } from './tabs/GeoAccuracy';
import { ValidationTab } from './tabs/ValidationTab';

const TABS: { id: BottomTab; label: string }[] = [
  { id: 'detections', label: 'Detections' },
  { id: 'damage', label: 'Damage Report' },
  { id: 'priority', label: 'Priority Zones' },
  { id: 'plan', label: 'Resource Plan' },
  { id: 'accuracy', label: 'Georeferencing Accuracy' },
  { id: 'validation', label: 'Test & Validation' },
];

export function BottomTabs() {
  const tab = useAppStore((s) => s.tab);
  const setTab = useAppStore((s) => s.setTab);
  return (
    <section className="rounded-xl border border-slate-700/70 bg-ink-800/80 shadow-lg shadow-black/20">
      <div role="tablist" aria-label="Pipeline outputs" className="flex flex-wrap gap-1 border-b border-slate-700/70 px-2 py-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-md px-2.5 py-1.5 text-[10px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              tab === t.id ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/50' : 'text-slate-400 hover:bg-slate-700/40 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="p-3">
        {tab === 'detections' && <DetectionsTable />}
        {tab === 'damage' && <DamageReport />}
        {tab === 'priority' && <PriorityZones />}
        {tab === 'plan' && <ResourcePlan />}
        {tab === 'accuracy' && <GeoAccuracy />}
        {tab === 'validation' && <ValidationTab />}
      </div>
    </section>
  );
}
