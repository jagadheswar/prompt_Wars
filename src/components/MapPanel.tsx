import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleMarker, ImageOverlay, MapContainer, Marker, Polygon, Polyline, Rectangle, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useAppStore } from '../store/useAppStore';
import { enuToLatLon } from '../geo/geodesy';
import { generateSatelliteImage } from '../simulation/render';
import { CLASS_COLORS, DAMAGE_COLORS } from '../utils/constants';
import { Badge, Panel } from './ui';

function FitBounds({ bounds }: { bounds: L.LatLngBounds }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(bounds, { padding: [12, 12] });
    const timer = setTimeout(() => map.invalidateSize(), 120);
    return () => clearTimeout(timer);
  }, [map, bounds]);
  return null;
}

export function MapPanel() {
  const { scenario, results, config, mapSlider, setMapSlider, hasRun } = useAppStore();
  const [showErrors, setShowErrors] = useState(false);
  const afterRef = useRef<L.ImageOverlay>(null);
  const beforeUrl = useMemo(() => generateSatelliteImage(scenario, false), [scenario]);
  const afterUrl = useMemo(() => generateSatelliteImage(scenario, true), [scenario]);

  const bounds = useMemo(() => {
    const half = scenario.areaSideM / 2;
    const sw = enuToLatLon(scenario.origin, -half, -half);
    const ne = enuToLatLon(scenario.origin, half, half);
    return L.latLngBounds([sw.lat, sw.lon], [ne.lat, ne.lon]);
  }, [scenario]);
  const center = bounds.getCenter();
  const centerLatLng = { lat: center.lat, lon: center.lng };

  useEffect(() => {
    const el = afterRef.current?.getElement();
    if (el) el.style.clipPath = `inset(0 ${100 - mapSlider}% 0 0)`;
  }, [mapSlider, afterUrl, bounds, hasRun]);

  const detections = results.georeferencing?.detections ?? [];
  const roads = results.damage?.roads ?? scenario.roads;
  const risks = results.prioritisation?.zones ?? [];
  const allocations = results.planning?.allocations ?? [];
  const graph = results.spatial?.graph;
  const floodPoints = scenario.floodedPolygon.map((p) => {
    const ll = enuToLatLon(scenario.origin, p.e, p.n);
    return [ll.lat, ll.lon] as [number, number];
  });

  return (
    <Panel
      title="Georeferenced Situation Map"
      subtitle={`${config.disasterType} · ${Math.round(scenario.areaSideM / 1000)} km × ${Math.round(scenario.areaSideM / 1000)} km · WGS84`}
      action={<div className="flex gap-1"><Badge tone="cyan">{detections.length} detections</Badge><Badge tone={results.qa?.overall === 'NO-GO' ? 'red' : results.qa?.overall === 'CAUTION' ? 'amber' : 'slate'}>{results.qa?.overall ?? 'NO QA'}</Badge></div>}
    >
      <div className="relative h-[360px] overflow-hidden rounded-lg border border-slate-700 bg-ink-900 lg:h-[420px]">
        <MapContainer center={[centerLatLng.lat, centerLatLng.lon]} zoom={14} zoomControl={false} scrollWheelZoom className="h-full w-full mission-map" style={{ background: '#080e1b' }}>
          <FitBounds bounds={bounds} />
          {config.satelliteBefore && <ImageOverlay url={beforeUrl} bounds={bounds} opacity={0.95} zIndex={1} />}
          {config.satelliteAfter && <ImageOverlay ref={afterRef} url={afterUrl} bounds={bounds} opacity={0.95} zIndex={2} />}

          {scenario.floodedPolygon.length > 2 && (
            <Polygon positions={floodPoints} pathOptions={{ color: '#7dd3fc', fillColor: config.disasterType === 'Earthquake' ? '#f97316' : '#0ea5e9', fillOpacity: 0.2, weight: 2 }} />
          )}

          {config.roadNetwork && roads.map((road) => {
            const a = enuToLatLon(scenario.origin, road.from.e, road.from.n);
            const b = enuToLatLon(scenario.origin, road.to.e, road.to.n);
            return (
              <Polyline key={road.id} positions={[[a.lat, a.lon], [b.lat, b.lon]]} pathOptions={{
                color: road.condition === 'Blocked' ? '#f87171' : road.condition === 'Degraded' ? '#facc15' : '#94a3b8',
                weight: road.condition === 'Blocked' ? 4 : 2,
                opacity: road.condition === 'Blocked' ? 0.95 : 0.65,
              }}>
                <Tooltip sticky>{`${road.id} · ${road.condition}`}</Tooltip>
              </Polyline>
            );
          })}

          {risks.map((risk) => {
            const zone = scenario.zones.find((z) => z.id === risk.zoneId);
            if (!zone) return null;
            const sw = enuToLatLon(scenario.origin, zone.bounds.minE, zone.bounds.minN);
            const ne = enuToLatLon(scenario.origin, zone.bounds.maxE, zone.bounds.maxN);
            return (
              <Rectangle key={risk.zoneId} bounds={[[sw.lat, sw.lon], [ne.lat, ne.lon]]} pathOptions={{ color: '#a78bfa', fillColor: risk.score > 65 ? '#ef4444' : risk.score > 40 ? '#f59e0b' : '#22d3ee', fillOpacity: 0.06 + (risk.score / 100) * 0.25, weight: 1, dashArray: '4 6' }}>
                <Tooltip sticky>{`${risk.zoneId} risk ${risk.score} · ${risk.dominantDriver}`}</Tooltip>
              </Rectangle>
            );
          })}

          {allocations.map((a) => {
            if (!a.route || !graph) return null;
            const positions = a.route.nodeIds.map((id) => {
              const node = graph.nodes[id];
              const ll = enuToLatLon(scenario.origin, node.world.e, node.world.n);
              return [ll.lat, ll.lon] as [number, number];
            });
            return <Polyline key={a.id} positions={positions} pathOptions={{ color: '#22d3ee', weight: 3, dashArray: '8 6', opacity: 0.95 }}><Tooltip sticky>{`${a.resource} → ${a.zoneId} · ETA ${a.etaMin} min`}</Tooltip></Polyline>;
          })}

          {detections.map((d) => {
            if (d.lat === undefined || d.lon === undefined) return null;
            return (
              <CircleMarker key={d.id} center={[d.lat, d.lon]} radius={d.className === 'Affected Area' ? 8 : 5} pathOptions={{ color: '#020617', fillColor: CLASS_COLORS[d.className] ?? '#fff', fillOpacity: 0.9, weight: 1.5 }}>
                <Tooltip sticky>{`${d.className} · ${(d.confidence * 100).toFixed(0)}% · ${d.damageLevel ?? '—'} · ±${d.estimatedErrorM?.toFixed(1) ?? '—'} m`}</Tooltip>
              </CircleMarker>
            );
          })}

          {showErrors && (results.georeferencing?.scatter ?? []).slice(0, 80).map((s) => (
            <Polyline key={`err-${s.id}`} positions={[[s.truth.lat, s.truth.lon], [s.estimated.lat, s.estimated.lon]]} pathOptions={{ color: '#fb7185', weight: 1, opacity: 0.8 }}>
              <Tooltip sticky>{`${s.id} · error ${s.errorM.toFixed(1)} m`}</Tooltip>
            </Polyline>
          ))}

          {scenario.facilities.map((f) => (
            <Marker
              key={f.id}
              position={[f.lat, f.lon]}
              icon={L.divIcon({ className: 'facility-icon', html: `<div style="width:20px;height:20px;border-radius:4px;display:flex;align-items:center;justify-content:center;background:${f.type === 'Hospital' ? '#f43f5e' : '#22c55e'};color:#fff;border:2px solid #fff;font-size:11px;font-weight:700;box-shadow:0 0 8px rgba(0,0,0,.6)">${f.type === 'Hospital' ? 'H' : 'S'}</div>`, iconSize: [20, 20] })}
            >
              <Tooltip sticky>{`${f.name} · capacity ${f.capacity}`}</Tooltip>
            </Marker>
          ))}
        </MapContainer>

        <div className="pointer-events-none absolute left-2 top-2 z-[500] rounded-md border border-slate-600 bg-black/75 px-2 py-1 font-mono text-[9px] text-cyan-200">
          BEFORE <span className="text-slate-400">←</span> {mapSlider}% <span className="text-slate-400">→</span> AFTER
        </div>
        <div className="absolute bottom-3 left-3 z-[500] w-44 rounded-lg border border-slate-600 bg-black/80 p-2 text-[9px] text-slate-300">
          <div className="mb-1 font-bold uppercase tracking-wide text-cyan-300">Legend</div>
          <div>🔴 Blocked road &nbsp; 🟡 Degraded</div>
          <div>🔵 Detections &nbsp; <span style={{ color: DAMAGE_COLORS.Destroyed }}>■</span> Destroyed</div>
          <div>🟣 Priority zone &nbsp; ── Route</div>
          <label className="mt-1 flex cursor-pointer items-center gap-1"><input type="checkbox" checked={showErrors} onChange={(e) => setShowErrors(e.target.checked)} className="accent-cyan-400" /> Error vectors</label>
        </div>
      </div>
      <label htmlFor="sat-slider" className="mt-2 block text-[10px] font-medium text-slate-400">Before / After imagery swipe</label>
      <input id="sat-slider" type="range" min={0} max={100} value={mapSlider} onChange={(e) => setMapSlider(Number(e.target.value))} className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-700 accent-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400" />
    </Panel>
  );
}
