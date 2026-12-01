/**
 * Geodesy helpers. ENU = East / North / Up tangent plane at the scenario origin.
 * The area of a demo scenario is a few km, so a local tangent-plane approximation
 * with WGS84 radii of curvature is accurate to well below a metre.
 */
import type { LatLon, WorldPoint } from '../types';

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);
const EARTH_MEAN_RADIUS_M = 6371008.8;

export const degToRad = (d: number): number => (d * Math.PI) / 180;
export const radToDeg = (r: number): number => (r * 180) / Math.PI;

/** Radius of curvature in the meridian (M) and prime vertical (N), WGS84. */
export function earthRadii(latDeg: number): { M: number; N: number } {
  const lat = degToRad(latDeg);
  const sin = Math.sin(lat);
  const denom = Math.sqrt(1 - WGS84_E2 * sin * sin);
  const N = WGS84_A / denom;
  const M = (WGS84_A * (1 - WGS84_E2)) / Math.pow(denom, 3);
  return { M, N };
}

/** Local ENU metres -> geodetic latitude/longitude (radians converted to degrees). */
export function enuToLatLon(origin: LatLon, e: number, n: number): LatLon {
  const { M, N } = earthRadii(origin.lat);
  return {
    lat: origin.lat + radToDeg(n / M),
    lon: origin.lon + radToDeg(e / (N * Math.cos(degToRad(origin.lat)))),
  };
}

/** Inverse of enuToLatLon. */
export function latLonToEnu(origin: LatLon, lat: number, lon: number): WorldPoint {
  const { M, N } = earthRadii(origin.lat);
  return {
    e: degToRad(lon - origin.lon) * N * Math.cos(degToRad(origin.lat)),
    n: degToRad(lat - origin.lat) * M,
  };
}

/** Great-circle distance in metres. */
export function haversine(a: LatLon, b: LatLon): number {
  const dLat = degToRad(b.lat - a.lat);
  const dLon = degToRad(b.lon - a.lon);
  const lat1 = degToRad(a.lat);
  const lat2 = degToRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_MEAN_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v));

export const distance2D = (a: WorldPoint, b: WorldPoint): number =>
  Math.hypot(a.e - b.e, a.n - b.n);

/** Signed area of a polygon (shoelace), square metres in ENU space. */
export function polygonArea(points: WorldPoint[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.e * b.n - b.e * a.n;
  }
  return Math.abs(sum) / 2;
}

/** Even-odd point-in-polygon test in ENU space. */
export function pointInPolygon(p: WorldPoint, polygon: WorldPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.n > p.n !== b.n > p.n) {
      const x = ((b.e - a.e) * (p.n - a.n)) / (b.n - a.n) + a.e;
      if (p.e < x) inside = !inside;
    }
  }
  return inside;
}
