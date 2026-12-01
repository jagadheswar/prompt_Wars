import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LatLon } from '../types';

export interface GpsFix {
  lat: number;
  lon: number;
  accuracyM: number;
  altitudeM: number;
  speedKmh: number;
  headingDeg: number;
  satellites: number;
  source: 'UAV TELEMETRY' | 'DEVICE GPS';
  at: number;
}

interface GpsState {
  /** The position shown on the map and in the header. */
  fix: GpsFix;
  /** Real device position, when the browser makes it available. */
  deviceFix: GpsFix | null;
  /** Recent positions, used to draw the live flight trail. */
  trail: LatLon[];
  permission: 'requesting' | 'active' | 'unavailable';
}

const GpsContext = createContext<GpsState | null>(null);

function simulatedFix(center: LatLon, at: number): GpsFix {
  const t = at / 1000;
  return {
    lat: center.lat + 0.0016 * Math.sin(t / 16),
    lon: center.lon + 0.0022 * Math.cos(t / 20),
    accuracyM: 2.1 + 1.2 * Math.abs(Math.sin(t / 7)),
    altitudeM: 118 + 8 * Math.sin(t / 9),
    speedKmh: 34 + 6 * Math.sin(t / 5),
    headingDeg: (t * 7) % 360,
    satellites: 11 + Math.floor(Math.abs(Math.sin(t / 11)) * 4),
    source: 'UAV TELEMETRY',
    at,
  };
}

export function GpsProvider({ center, children }: { center: LatLon; children: ReactNode }) {
  const centerRef = useRef(center);
  centerRef.current = center;
  const [deviceFix, setDeviceFix] = useState<GpsFix | null>(null);
  const [permission, setPermission] = useState<GpsState['permission']>('requesting');
  const [tick, setTick] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setPermission('unavailable');
      return;
    }
    let active = true;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!active) return;
        setPermission('active');
        setDeviceFix({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracyM: Math.round((pos.coords.accuracy ?? 0) * 10) / 10,
          altitudeM: pos.coords.altitude ?? 0,
          speedKmh: Math.round(((pos.coords.speed ?? 0) * 3.6) * 10) / 10,
          headingDeg: pos.coords.heading ?? 0,
          satellites: 12,
          source: 'DEVICE GPS',
          at: pos.timestamp,
        });
      },
      () => { if (active) setPermission('unavailable'); },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 6000 },
    );
    return () => { active = false; navigator.geolocation.clearWatch(watchId); };
  }, []);

  const simulated = useMemo(() => simulatedFix(centerRef.current, tick), [tick]);
  const fix = deviceFix ?? simulated;
  const trail = useMemo(() => {
    const points: LatLon[] = [];
    for (let i = 29; i >= 0; i -= 1) {
      const p = simulatedFix(centerRef.current, tick - i * 1000);
      points.push({ lat: p.lat, lon: p.lon });
    }
    return points;
  }, [tick]);

  const value = useMemo<GpsState>(() => ({ fix, deviceFix, trail, permission }), [fix, deviceFix, trail, permission]);
  return <GpsContext.Provider value={value}>{children}</GpsContext.Provider>;
}

export function useGps(): GpsState {
  const ctx = useContext(GpsContext);
  if (!ctx) throw new Error('useGps must be used inside GpsProvider');
  return ctx;
}

export function formatLatLon(value: number, digits = 5): string {
  return value.toFixed(digits);
}
