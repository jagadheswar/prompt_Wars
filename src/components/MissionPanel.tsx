import { Building2, CheckCircle2, Clock3, CloudRain, Database, MapPin, ShieldCheck, Users } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { OPERATION } from '../utils/constants';
import { Badge, Panel } from './ui';

const FEEDS = [
  { label: 'Satellite imagery (before & after)', detail: 'Change detection' },
  { label: 'SAR / radar', detail: 'All-weather view' },
  { label: 'Road network', detail: 'Route planning' },
  { label: 'Population data', detail: 'People at risk' },
  { label: 'Hospitals & shelters', detail: 'Safe destinations' },
  { label: 'UAV video', detail: 'Live detection' },
];

export function MissionPanel() {
  const { config, scenario, lastRunAt, results } = useAppStore();
  const affected = results.damage?.affectedPopulation ?? 0;
  const damaged = results.damage ? results.damage.counts.Major + results.damage.counts.Destroyed : 0;

  return (
    <Panel
      title="Mission Overview"
      subtitle="Fully automatic · no setup required"
      action={<Badge tone="green"><CheckCircle2 size={11} /> AUTOMATIC</Badge>}
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-emerald-400/20 bg-gradient-to-br from-emerald-500/10 to-cyan-500/5 p-3">
          <div className="flex items-start gap-2">
            <MapPin size={18} className="mt-0.5 shrink-0 text-emerald-300" />
            <div className="min-w-0">
              <p className="text-base font-bold text-slate-50">{OPERATION.region}</p>
              <p className="text-xs text-slate-400">{OPERATION.country} · WGS84</p>
              <p className="mt-1 font-mono text-xs text-cyan-200">
                {config.originLat.toFixed(4)}°N, {config.originLon.toFixed(4)}°E
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-emerald-400/15 pt-3 text-xs text-slate-300">
            <CloudRain size={15} className="text-cyan-300" />
            <span className="font-semibold">{config.disasterType} · Severe</span>
            <span className="text-slate-500">({config.severity}/10)</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <InfoTile icon={<ShieldCheck size={15} />} label="Area covered" value={`${config.areaKm2.toFixed(0)} km²`} />
          <InfoTile icon={<Building2 size={15} />} label="Buildings mapped" value={String(config.buildings)} />
          <InfoTile icon={<Users size={15} />} label="People at risk" value={affected ? affected.toLocaleString('en-IN') : '—'} />
          <InfoTile icon={<CloudRain size={15} />} label="Damaged buildings" value={damaged ? String(damaged) : '—'} />
        </div>

        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-400">
            <Database size={14} className="text-cyan-300" /> Live data feeds
          </div>
          <div className="space-y-1.5">
            {FEEDS.map((feed) => (
              <div key={feed.label} className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/60 bg-slate-900/50 px-2.5 py-2">
                <span className="flex items-center gap-2 text-xs text-slate-200">
                  <CheckCircle2 size={13} className="shrink-0 text-emerald-400" /> {feed.label}
                </span>
                <span className="text-[10px] text-slate-500">{feed.detail}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Rescue units ready</div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <Resource label="Ambulances" value={config.resources.ambulances} color="text-rose-300" />
            <Resource label="Rescue boats" value={config.resources.boats} color="text-cyan-300" />
            <Resource label="Rescue teams" value={config.resources.rescueTeams} color="text-emerald-300" />
            <Resource label="Relief trucks" value={config.resources.reliefTrucks} color="text-amber-300" />
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-slate-700/60 bg-slate-900/40 px-3 py-2 text-[11px] text-slate-400">
          <Clock3 size={13} className="shrink-0 text-cyan-300" />
          {lastRunAt
            ? `Last assessment: ${new Date(lastRunAt).toLocaleTimeString('en-IN', { timeZone: OPERATION.timezone, hour: '2-digit', minute: '2-digit' })} IST · next in ${OPERATION.refreshSeconds}s`
            : 'First assessment is starting now…'}
        </div>
        <p className="text-[11px] leading-relaxed text-slate-500">
          {scenario.zones.length} operational zones are watched continuously. Everything on this screen updates by itself.
        </p>
      </div>
    </Panel>
  );
}

function InfoTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-2.5">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-slate-500">{icon}{label}</div>
      <div className="mt-1 text-sm font-semibold text-slate-100">{value}</div>
    </div>
  );
}

function Resource({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-700/60 bg-slate-900/50 px-2.5 py-2">
      <span className="text-slate-300">{label}</span>
      <span className={`font-mono text-sm font-bold ${color}`}>{value}</span>
    </div>
  );
}
