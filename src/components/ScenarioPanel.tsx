import { Dices, Sparkles } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { DISASTERS, PRESETS } from '../utils/constants';
import type { ResourceKind } from '../types';
import { NumberField, Panel, Slider, Toggle } from './ui';

const RESOURCE_LABELS: Record<ResourceKind, string> = {
  ambulances: 'Ambulances',
  boats: 'Rescue boats',
  rescueTeams: 'Rescue teams',
  reliefTrucks: 'Relief trucks',
};

export function ScenarioPanel() {
  const { config, setConfig, setResource, applyPreset, activePreset, randomise, edgeMode, setEdgeMode, scenario } = useAppStore();

  return (
    <Panel
      title="Scenario & Input Generator"
      subtitle={`Seed ${config.seed} · ${Math.round(scenario.areaSideM)} m × ${Math.round(scenario.areaSideM)} m area`}
      className="h-full"
    >
      <div className="max-h-[calc(100vh-190px)] space-y-4 overflow-y-auto pr-1 scrollbar-thin">
        <div>
          <h3 className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Presets</h3>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.description}
                onClick={() => applyPreset(p.id)}
                className={`rounded-md border px-2 py-1.5 text-left text-[10px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  activePreset === p.id
                    ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                    : 'border-slate-700 bg-slate-900/50 text-slate-300 hover:border-cyan-500/60'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <Group title="Disaster & exposure">
          <label htmlFor="disaster-select" className="block text-[11px] font-medium text-slate-300">Disaster type</label>
          <select
            id="disaster-select"
            value={config.disasterType}
            onChange={(e) => setConfig('disasterType', e.target.value as typeof config.disasterType)}
            className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-100 focus:border-cyan-400 focus:outline-none"
          >
            {DISASTERS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <Slider label="Severity" value={config.severity} min={1} max={10} onChange={(v) => setConfig('severity', v)} hint="Drives damage, road closures, population exposure and detector difficulty." />
          <div className="flex items-end gap-2">
            <div className="flex-1"><NumberField label="Random seed" value={config.seed} onChange={(v) => setConfig('seed', Math.max(0, Math.round(v)))} /></div>
            <button type="button" onClick={randomise} title="Randomise seed" className="mb-0.5 inline-flex h-[30px] w-[30px] items-center justify-center rounded-md border border-slate-600 text-slate-300 hover:border-cyan-400 hover:text-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"><Dices size={14} /></button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Area" value={config.areaKm2} min={0.5} max={100} step={0.5} unit="km²" onChange={(v) => setConfig('areaKm2', v)} />
            <NumberField label="Buildings" value={config.buildings} min={0} max={600} onChange={(v) => setConfig('buildings', Math.round(v))} />
            <NumberField label="People" value={config.people} min={0} max={200000} onChange={(v) => setConfig('people', Math.round(v))} />
            <NumberField label="Vehicles" value={config.vehicles} min={0} max={300} onChange={(v) => setConfig('vehicles', Math.round(v))} />
          </div>
        </Group>

        <Group title="UAV / camera model">
          <Slider label="Altitude" value={config.altitude} min={30} max={300} unit=" m" onChange={(v) => setConfig('altitude', v)} />
          <Slider label="GNSS noise" value={config.gnssNoise} min={0} max={40} step={0.1} unit=" m" onChange={(v) => setConfig('gnssNoise', v)} hint="Injected position error - check the QA flag above 8 m." />
          <div className="grid grid-cols-3 gap-2">
            <NumberField label="Yaw" value={config.yaw} unit="°" onChange={(v) => setConfig('yaw', v)} />
            <NumberField label="Pitch" value={config.pitch} unit="°" onChange={(v) => setConfig('pitch', v)} />
            <NumberField label="Roll" value={config.roll} unit="°" onChange={(v) => setConfig('roll', v)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Focal length" value={config.focalLength} min={8} max={100} unit="mm" onChange={(v) => setConfig('focalLength', v)} />
            <NumberField label="Distortion k1" value={config.distortionK1} min={-0.01} max={0.01} step={0.0001} onChange={(v) => setConfig('distortionK1', v)} />
            <NumberField label="Sensor W" value={config.sensorWidth} min={10} max={80} unit="mm" onChange={(v) => setConfig('sensorWidth', v)} />
            <NumberField label="Sensor H" value={config.sensorHeight} min={10} max={80} unit="mm" onChange={(v) => setConfig('sensorHeight', v)} />
            <NumberField label="Image W" value={config.imageWidth} min={320} max={4096} unit="px" onChange={(v) => setConfig('imageWidth', Math.round(v))} />
            <NumberField label="Image H" value={config.imageHeight} min={180} max={4096} unit="px" onChange={(v) => setConfig('imageHeight', Math.round(v))} />
          </div>
          <Toggle label="Edge Mode (constrained hardware)" checked={edgeMode} onChange={setEdgeMode} />
        </Group>

        <Group title="Data layers">
          <div className="grid grid-cols-1 gap-1.5">
            <Toggle label="Satellite · before" checked={config.satelliteBefore} onChange={(v) => setConfig('satelliteBefore', v)} />
            <Toggle label="Satellite · after" checked={config.satelliteAfter} onChange={(v) => setConfig('satelliteAfter', v)} />
            <Toggle label="SAR / radar" checked={config.sar} onChange={(v) => setConfig('sar', v)} />
            <Toggle label="Road network" checked={config.roadNetwork} onChange={(v) => setConfig('roadNetwork', v)} />
            <Toggle label="Population density" checked={config.populationDensity} onChange={(v) => setConfig('populationDensity', v)} />
            <Toggle label="Critical facilities" checked={config.criticalFacilities} onChange={(v) => setConfig('criticalFacilities', v)} />
          </div>
        </Group>

        <Group title="Available resources">
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(RESOURCE_LABELS) as ResourceKind[]).map((key) => (
              <NumberField key={key} label={RESOURCE_LABELS[key]} value={config.resources[key]} min={0} max={99} onChange={(v) => setResource(key, Math.max(0, Math.round(v)))} />
            ))}
          </div>
        </Group>

        <div className="flex items-start gap-2 rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-2 text-[10px] leading-relaxed text-slate-400">
          <Sparkles size={12} className="mt-0.5 shrink-0 text-cyan-400" />
          <span>All inputs are deterministic for a given seed. Changing a control regenerates ground truth; press <strong className="text-cyan-300">Run Full Pipeline</strong> to re-run all 8 agents.</span>
        </div>
      </div>
    </Panel>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 border-t border-slate-700/50 pt-3">
      <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{title}</h3>
      {children}
    </div>
  );
}
