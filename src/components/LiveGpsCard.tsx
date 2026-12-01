import { Compass, Gauge, Mountain, Navigation, Satellite, Signal } from 'lucide-react';
import { useGps } from '../hooks/useGps';
import { OPERATION } from '../utils/constants';
import { Badge, Panel } from './ui';

export function LiveGpsCard() {
  const { fix, deviceFix, permission } = useGps();
  const time = new Date(fix.at).toLocaleTimeString('en-IN', {
    timeZone: OPERATION.timezone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });

  return (
    <Panel
      title="Live GPS"
      subtitle="Position updates every second"
      action={<Badge tone={permission === 'active' ? 'green' : 'cyan'}><span className="h-2 w-2 animate-pulseSoft rounded-full bg-emerald-400" /> {permission === 'active' ? 'DEVICE GPS' : 'UAV GPS'}</Badge>}
    >
      <div className="flex items-center justify-between gap-3 rounded-xl border border-cyan-400/25 bg-gradient-to-br from-cyan-500/10 to-emerald-500/5 p-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-widest text-cyan-300/80">Current position</p>
          <p className="truncate font-mono text-xl font-bold text-slate-50">
            {fix.lat.toFixed(5)}° N
          </p>
          <p className="truncate font-mono text-xl font-bold text-slate-50">
            {fix.lon.toFixed(5)}° E
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1">
          <Navigation size={30} className="text-cyan-300" style={{ transform: `rotate(${fix.headingDeg}deg)` }} />
          <span className="font-mono text-[10px] text-slate-400">{Math.round(fix.headingDeg)}°</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <Metric icon={<Signal size={13} />} label="Accuracy" value={`± ${fix.accuracyM.toFixed(1)} m`} color="text-emerald-300" />
        <Metric icon={<Mountain size={13} />} label="Altitude" value={`${Math.round(fix.altitudeM)} m`} color="text-cyan-300" />
        <Metric icon={<Gauge size={13} />} label="Ground speed" value={`${fix.speedKmh.toFixed(0)} km/h`} color="text-amber-300" />
        <Metric icon={<Compass size={13} />} label="Satellites" value={`${fix.satellites} locked`} color="text-slate-200" />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/60 pt-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 text-slate-400"><Satellite size={13} className="text-cyan-300" /> {fix.source}</span>
        <span className="font-mono text-slate-400">{time} IST</span>
      </div>
      {deviceFix && (
        <p className="mt-1.5 text-[10px] text-slate-500">
          Device GPS: {deviceFix.lat.toFixed(4)}, {deviceFix.lon.toFixed(4)} (±{deviceFix.accuracyM.toFixed(0)} m)
        </p>
      )}
    </Panel>
  );
}

function Metric({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 px-2.5 py-2">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-slate-500">{icon}{label}</div>
      <div className={`mt-0.5 font-mono text-sm font-semibold ${color}`}>{value}</div>
    </div>
  );
}
