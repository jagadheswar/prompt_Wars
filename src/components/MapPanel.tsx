import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleMarker, ImageOverlay, MapContainer, Marker, Polygon, Polyline, Rectangle, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useAppStore } from '../store/useAppStore';
import { enuToLatLon } from '../geo/geodesy';
import { generateSatelliteImage } from '../simulation/render';
import { CLASS_COLORS, DAMAGE_COLORS, OPERATION } from '../utils/constants';
import { useGps } from '../hooks/useGps';
import { Badge, Panel } from './ui';

function FitBounds({ bounds }: { bounds: L.LatLngBounds }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(bounds, { padding: [16, 16] });
    const timer = window.setTimeout(() => map.invalidateSize(), 150);
    return () => window.clearTimeout(timer);
  }, [map, bounds]);
  return null;
}

export function MapPanel() {
  const { scenario, results, config, hasRun } = useAppStore();
  const { fix, trail } = useGps();
  const [swipe, setSwipe] = useState(28);
  const afterRef = useRef<L.ImageOverlay>(null);
  const beforeUrl = useMemo(() => generateSatelliteImage(scenario, false), [scenario]);
  const afterUrl = useMemo(() => generateSatelliteImage(scenario, true), [scenario]);

  // Automated before/after reveal — no operator input required.
  useEffect(() => {
    const timer = window.setInterval(() => setSwipe((v) => (v < 50 ? 82 : 28)), 5000);
    return () => window.clearInterval(timer);
  }, []);

  const bounds = useMemo(() => {
    const half = scenario.areaSideM / 2;
    const sw = enuToLatLon(scenario.origin, -half, -half);
    const ne = enuToLatLon(scenario.origin, half, half);
    return L.latLngBounds([sw.lat, sw.lon], [ne.lat, ne.lon]);
  }, [scenario]);
  const center = bounds.getCenter();

  useEffect(() => {
    const el = afterRef.current?.getElement();
    if (el) {
      el.style.transition = 'clip-path 1.4s ease-in-out';
      el.style.clipPath = `inset(0 ${100 - swipe}% 0 0)`;
    }
  }, [swipe, afterUrl, hasRun]);

  const detections = results.georeferencing?.detections ?? [];
  const roads = results.damage?.roads ?? scenario.roads;
  const risks = results.prioritisation?.zones ?? [];
  const allocations = results.planning?.allocations ?? [];
  const graph = results.spatial?.graph;
  const floodPoints = scenario.floodedPolygon.map((p) => {
    const ll = enuToLatLon(scenario.origin, p.e, p.n);
    return [ll.lat, ll.lon] as [number, number];
  });
  const gpsPosition: [number, number] = [fix.lat, fix.lon];
  const gpsIcon = useMemo(() => L.divIcon({
    className: 'gps-marker',
    html: '<div class="gps-pulse"><span></span></div>',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  }), []);

  return (
    <Panel
      title="Live Situation Map"
      subtitle={`${OPERATION.region}, ${OPERATION.country} · real address map + AI overlay`}
      action={<div className="flex flex-wrap gap-1.5"><Badge tone="cyan">{detections.length} detections</Badge><Badge tone={results.qa?.overall === 'NO-GO' ? 'red' : results.qa?.overall === 'CAUTION' ? 'amber' : 'green'}>{results.qa?.overall ?? 'CHECKING'}</Badge></div>}
    >
      <div className="relative h-[400px] overflow-hidden rounded-xl border border-slate-700 bg-[#09101e] lg:h-[480px]">
        <MapContainer center={[center.lat, center.lng]} zoom={14} zoomControl={false} scrollWheelZoom className="h-full w-full mission-map" style={{ background: '#09101e' }}>
          <FitBounds bounds={bounds} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            opacity={0.78}
          />
          {config.satelliteBefore && <ImageOverlay url={beforeUrl} bounds={bounds} opacity={0.5} zIndex={1} />}
          {config.satelliteAfter && <ImageOverlay ref={afterRef} url={afterUrl} bounds={bounds} opacity={0.62} zIndex={2} />}

          {scenario.floodedPolygon.length > 2 && (
            <Polygon positions={floodPoints} pathOptions={{ color: '#7dd3fc', fillColor: '#0ea5e9', fillOpacity: 0.22, weight: 2 }} />
          )}

          {config.roadNetwork && roads.map((road) => {
            const a = enuToLatLon(scenario.origin, road.from.e, road.from.n);
            const b = enuToLatLon(scenario.origin, road.to.e, road.to.n);
            return (
              <Polyline key={road.id} positions={[[a.lat, a.lon], [b.lat, b.lon]]} pathOptions={{
                color: road.condition === 'Blocked' ? '#f87171' : road.condition === 'Degraded' ? '#fbbf24' : '#94a3b8',
                weight: road.condition === 'Blocked' ? 5 : 3,
                opacity: road.condition === 'Blocked' ? 0.95 : 0.75,
              }}>
                <Tooltip sticky>{`Road: ${road.condition.toLowerCase()}`}</Tooltip>
              </Polyline>
            );
          })}

          {risks.map((risk) => {
            const zone = scenario.zones.find((z) => z.id === risk.zoneId);
            if (!zone) return null;
            const sw = enuToLatLon(scenario.origin, zone.bounds.minE, zone.bounds.minN);
            const ne = enuToLatLon(scenario.origin, zone.bounds.maxE, zone.bounds.maxN);
            return (
              <Rectangle key={risk.zoneId} bounds={[[sw.lat, sw.lon], [ne.lat, ne.lon]]} pathOptions={{ color: '#a78bfa', fillColor: risk.score > 65 ? '#ef4444' : risk.score > 40 ? '#f59e0b' : '#22d3ee', fillOpacity: 0.07 + (risk.score / 100) * 0.22, weight: 1, dashArray: '5 6' }}>
                <Tooltip sticky>{`${zone.name} · priority ${Math.round(risk.score)}`}</Tooltip>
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
            return <Polyline key={a.id} positions={positions} pathOptions={{ color: '#22d3ee', weight: 4, dashArray: '9 7', opacity: 0.95 }}><Tooltip sticky>{`${a.resource.replace(/([A-Z])/g, ' $1')} → ${scenario.zones.find((z) => z.id === a.zoneId)?.name ?? a.zoneId} · ETA ${a.etaMin} min`}</Tooltip></Polyline>;
          })}

          {detections.map((d) => {
            if (d.lat === undefined || d.lon === undefined) return null;
            return (
              <CircleMarker key={d.id} center={[d.lat, d.lon]} radius={d.className === 'Affected Area' ? 9 : 6} pathOptions={{ color: '#020617', fillColor: CLASS_COLORS[d.className] ?? '#fff', fillOpacity: 0.92, weight: 1.5 }}>
                <Tooltip sticky>{`${d.className} · ${(d.confidence * 100).toFixed(0)}% confident${d.damageLevel ? ` · ${d.damageLevel} damage` : ''}`}</Tooltip>
              </CircleMarker>
            );
          })}

          {scenario.facilities.map((f) => (
            <Marker
              key={f.id}
              position={[f.lat, f.lon]}
              icon={L.divIcon({ className: 'facility-icon', html: `<div style="width:24px;height:24px;border-radius:7px;display:flex;align-items:center;justify-content:center;background:${f.type === 'Hospital' ? '#f43f5e' : '#22c55e'};color:#fff;border:2px solid #fff;font-size:12px;font-weight:700;box-shadow:0 2px 10px rgba(0,0,0,.6)">${f.type === 'Hospital' ? 'H' : 'S'}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] })}
            >
              <Tooltip sticky>{`${f.name} · capacity ${f.capacity}`}</Tooltip>
            </Marker>
          ))}

          <Polyline positions={trail.map((p) => [p.lat, p.lon] as [number, number])} pathOptions={{ color: '#22d3ee', weight: 2, opacity: 0.55 }} />
          <Marker position={gpsPosition} icon={gpsIcon} zIndexOffset={1000}>
            <Tooltip sticky>{`Live GPS · ${fix.lat.toFixed(5)}°N, ${fix.lon.toFixed(5)}°E · ±${fix.accuracyM.toFixed(1)} m`}</Tooltip>
          </Marker>
        </MapContainer>

        <div className="pointer-events-none absolute left-3 top-3 z-[500] rounded-lg border border-slate-600/80 bg-black/70 px-3 py-1.5 text-xs font-semibold text-cyan-100 backdrop-blur">
          BEFORE <span className="mx-1 text-slate-500">→</span> AFTER <span className="ml-1 text-slate-400">· auto</span>
        </div>
        <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-lg border border-slate-600/70 bg-black/75 p-2.5 text-[11px] text-slate-200 backdrop-blur">
          <div className="mb-1 font-bold uppercase tracking-wide text-cyan-200">Map key</div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            <Legend color="#f87171" label="Blocked road" />
            <Legend color="#fbbf24" label="Slow road" />
            <Legend color="#22d3ee" label="Live GPS" />
            <Legend color={DAMAGE_COLORS.Destroyed} label="Destroyed" />
            <Legend color="#a78bfa" label="Priority area" />
          </div>
        </div>
      </div>
    </Panel>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />{label}</span>;
}
