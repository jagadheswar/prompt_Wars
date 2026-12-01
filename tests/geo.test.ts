import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/utils/constants';
import { attitudeRotation, frameCamera, intrinsicsFromConfig, pixelToGround, pixelToLatLon, projectGroundToPixel, undistort } from '../src/geo/camera';
import { enuToLatLon, haversine, latLonToEnu, polygonArea, pointInPolygon } from '../src/geo/geodesy';
import { buildRoadGraph, findRoute } from '../src/geo/routing';
import type { RoadSegment, WorldPoint } from '../src/types';

const config = { ...DEFAULT_CONFIG, distortionK1: 0.0015 };
const camera = intrinsicsFromConfig(config);
const origin = { lat: config.originLat, lon: config.originLon };

describe('georeferencing math', () => {
  it('maps the image centre of a nadir camera to the UAV GNSS point', () => {
    const lat = origin.lat + 0.001;
    const lon = origin.lon + 0.001;
    const cam = frameCamera(lat, lon, 120, 0.6, 0, 0, origin);
    const ll = pixelToLatLon(camera.cx, camera.cy, cam, camera, config.distortionK1, origin);
    expect(ll).not.toBeNull();
    // Less than 0.5 m from the true GNSS point (tangent-plane round trip).
    expect(haversine(ll!, { lat, lon })).toBeLessThan(0.5);
  });

  it('round-trips ground points through the pinhole camera with k1 distortion', () => {
    const cam = frameCamera(origin.lat + 0.0006, origin.lon - 0.0007, 100, 0.35, 0.06, -0.04, origin);
    const truths: WorldPoint[] = [
      { e: 0, n: 0 }, { e: 40, n: -25 }, { e: -30, n: 35 },
    ];
    for (const world of truths) {
      const px = projectGroundToPixel(world, cam, camera, config.distortionK1);
      expect(px).not.toBeNull();
      const ground = pixelToGround(px!.x, px!.y, cam, camera, config.distortionK1);
      expect(ground).not.toBeNull();
      expect(Math.hypot(ground!.e - world.e, ground!.n - world.n)).toBeLessThan(0.5);
    }
  });

  it('undistorts radial coordinates back to their originals', () => {
    for (const k1 of [0, 0.001, -0.002]) {
      const [xd, yd] = [0.12, -0.08];
      const distorted = [
        xd * (1 + k1 * (xd * xd + yd * yd)),
        yd * (1 + k1 * (xd * xd + yd * yd)),
      ];
      const [xu, yu] = undistort(distorted[0], distorted[1], k1);
      expect(xu).toBeCloseTo(xd, 8);
      expect(yu).toBeCloseTo(yd, 8);
    }
  });

  it('creates an orthonormal attitude rotation matrix', () => {
    const R = attitudeRotation(0.4, 0.2, -0.15);
    const cols = [[R[0], R[3], R[6]], [R[1], R[4], R[7]], [R[2], R[5], R[8]]];
    cols.forEach((a, i) => {
      expect(Math.hypot(...a)).toBeCloseTo(1, 8);
      cols.forEach((b, j) => {
        if (i !== j) expect(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]).toBeCloseTo(0, 8);
      });
    });
  });
});

describe('geodesy', () => {
  it('haversine gives the expected distance for one degree of latitude', () => {
    const d = haversine({ lat: 0, lon: 0 }, { lat: 1, lon: 0 });
    expect(d).toBeGreaterThan(110_500);
    expect(d).toBeLessThan(112_000);
    expect(haversine({ lat: 20, lon: 85 }, { lat: 20, lon: 85 })).toBe(0);
  });

  it('ENU <-> lat/lon round trip is sub-metre over 3 km', () => {
    const p = { e: 1400, n: -950 };
    const ll = enuToLatLon(origin, p.e, p.n);
    const back = latLonToEnu(origin, ll.lat, ll.lon);
    expect(Math.hypot(back.e - p.e, back.n - p.n)).toBeLessThan(0.001);
  });

  it('computes polygon area and point-in-polygon', () => {
    const square: WorldPoint[] = [{ e: 0, n: 0 }, { e: 10, n: 0 }, { e: 10, n: 10 }, { e: 0, n: 10 }];
    expect(polygonArea(square)).toBe(100);
    expect(pointInPolygon({ e: 5, n: 5 }, square)).toBe(true);
    expect(pointInPolygon({ e: 15, n: 5 }, square)).toBe(false);
  });
});

describe('road routing', () => {
  it('never traverses a blocked road', () => {
    const road = (id: string, from: WorldPoint, to: WorldPoint, condition: RoadSegment['condition']): RoadSegment => ({
      id, from, to, lengthM: Math.hypot(to.e - from.e, to.n - from.n), condition, changeScore: 0, zoneId: 'Z11',
    });
    const roads = [
      road('direct', { e: 0, n: 0 }, { e: 100, n: 0 }, 'Blocked'),
      road('a', { e: 0, n: 0 }, { e: 0, n: 100 }, 'Passable'),
      road('b', { e: 0, n: 100 }, { e: 100, n: 100 }, 'Passable'),
      road('c', { e: 100, n: 100 }, { e: 100, n: 0 }, 'Passable'),
    ];
    const graph = buildRoadGraph(roads);
    const start = '0:0';
    const goal = '100:0';
    const route = findRoute(graph, start, goal);
    expect(route).not.toBeNull();
    expect(route!.edgeIds).not.toContain('direct');
    expect(route!.edgeIds.sort()).toEqual(['a', 'b', 'c']);
    expect(route!.distanceM).toBeCloseTo(300, 3);
  });

  it('returns null when every route is blocked', () => {
    const graph = buildRoadGraph([{
      id: 'only', from: { e: 0, n: 0 }, to: { e: 10, n: 0 }, lengthM: 10,
      condition: 'Blocked', changeScore: 1, zoneId: 'Z11',
    }]);
    expect(findRoute(graph, '0:0', '10:0')).toBeNull();
  });
});
