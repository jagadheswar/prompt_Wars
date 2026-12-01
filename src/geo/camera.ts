/**
 * Pinhole camera geometry and ground projection.
 *
 * Camera frame convention (zero attitude):
 *   x_cam -> East, y_cam -> South (image rows increase downward), z_cam -> Down.
 * The attitude rotation R = Rz(yaw)·Ry(pitch)·Rx(roll)·BASE maps camera-frame
 * vectors into the local ENU frame (Up positive). BASE = diag(1,-1,-1).
 *
 * Projection chain (detection -> ground point):
 *   pixel (u,v) -> normalised (xn,yn) = ((u-cx)/fx,(v-cy)/fy)
 *   -> radial undistortion (k1) -> ray d = R·(xn,yn,1)
 *   -> intersect the flat ground plane U=0:  P = C + (-C.u/d.u)·d
 *   -> ENU metres -> geodetic lat/lon via WGS84 radii of curvature.
 *
 * Every function here is pure, so the simulator, the georeferencing agent and
 * the unit tests use exactly the same math.
 */
import type {
  CameraIntrinsics,
  LatLon,
  ScenarioConfig,
  WorldPoint,
} from '../types';
import { degToRad, earthRadii, enuToLatLon } from './geodesy';

export type Mat3 = [number, number, number, number, number, number, number, number, number];

const multiply = (a: Mat3, b: Mat3): Mat3 => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
  a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
  a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
  a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
  a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
  a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
  a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
];

export const applyMat3 = (m: Mat3, v: [number, number, number]): [number, number, number] => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

const rz = (a: number): Mat3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
};
const ry = (a: number): Mat3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
};
const rx = (a: number): Mat3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [1, 0, 0, 0, c, -s, 0, s, c];
};

/** camera -> ENU rotation for a UAV attitude (angles in radians). */
export function attitudeRotation(yaw: number, pitch: number, roll: number): Mat3 {
  const BASE: Mat3 = [1, 0, 0, 0, -1, 0, 0, 0, -1];
  return multiply(multiply(multiply(rz(yaw), ry(pitch)), rx(roll)), BASE);
}

export function intrinsicsFromConfig(config: ScenarioConfig): CameraIntrinsics {
  // pinhole: fx = (focal length / sensor size) * pixel dimension
  const fx = (config.focalLength / config.sensorWidth) * config.imageWidth;
  const fy = (config.focalLength / config.sensorHeight) * config.imageHeight;
  return {
    fx,
    fy,
    cx: config.imageWidth / 2,
    cy: config.imageHeight / 2,
    width: config.imageWidth,
    height: config.imageHeight,
  };
}

/** Brown–Conrady radial distortion: x_d = x_u (1 + k1 r²). */
export function distort(x: number, y: number, k1: number): [number, number] {
  const r2 = x * x + y * y;
  const f = 1 + k1 * r2;
  return [x * f, y * f];
}

/** Iterative undistortion (fixed point, converges for small k1). */
export function undistort(xd: number, yd: number, k1: number): [number, number] {
  if (Math.abs(k1) < 1e-12) return [xd, yd];
  let x = xd;
  let y = yd;
  for (let i = 0; i < 12; i += 1) {
    const r2 = x * x + y * y;
    const f = 1 + k1 * r2;
    const nx = xd / f;
    const ny = yd / f;
    if (Math.abs(nx - x) < 1e-12 && Math.abs(ny - y) < 1e-12) return [nx, ny];
    x = nx;
    y = ny;
  }
  return [x, y];
}

/** Camera pose expressed in the local ENU tangent plane. */
export interface CameraFrame {
  e: number;
  n: number;
  alt: number;
  yaw: number;
  pitch: number;
  roll: number;
}

export function frameCamera(
  lat: number,
  lon: number,
  alt: number,
  yaw: number,
  pitch: number,
  roll: number,
  origin: LatLon,
): CameraFrame {
  // Exact inverse of enuToLatLon using WGS84 radii (M meridian, N prime vertical).
  const { M, N } = earthRadii(origin.lat);
  const latDiff = degToRad(lat - origin.lat) * M;
  const lonDiff = degToRad(lon - origin.lon) * N * Math.cos(degToRad(origin.lat));
  return { e: lonDiff, n: latDiff, alt, yaw, pitch, roll };
}

/** Ground point (ENU) -> pixel. Returns null when the point is behind the camera. */
export function projectGroundToPixel(
  world: WorldPoint,
  cam: CameraFrame,
  camera: CameraIntrinsics,
  k1: number,
): { x: number; y: number } | null {
  const R = attitudeRotation(cam.yaw, cam.pitch, cam.roll);
  const T: Mat3 = [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]; // Rᵀ
  const q = applyMat3(T, [world.e - cam.e, world.n - cam.n, -cam.alt]);
  if (q[2] <= 1e-6) return null;
  const [x, y] = distort(q[0] / q[2], q[1] / q[2], k1);
  return { x: camera.cx + camera.fx * x, y: camera.cy + camera.fy * y };
}

/** Pixel -> flat-ground ENU point. Returns null if the ray misses the ground plane. */
export function pixelToGround(
  u: number,
  v: number,
  cam: CameraFrame,
  camera: CameraIntrinsics,
  k1: number,
): WorldPoint | null {
  const [xn, yn] = undistort((u - camera.cx) / camera.fx, (v - camera.cy) / camera.fy, k1);
  const R = attitudeRotation(cam.yaw, cam.pitch, cam.roll);
  const dir = applyMat3(R, [xn, yn, 1]);
  if (dir[2] >= -1e-6) return null; // ray points at/above horizon
  const t = -cam.alt / dir[2];
  if (!Number.isFinite(t) || t <= 0) return null;
  return { e: cam.e + t * dir[0], n: cam.n + t * dir[1] };
}

/** Full pixel -> lat/lon georeferencing step for one detection. */
export function pixelToLatLon(
  u: number,
  v: number,
  cam: CameraFrame,
  camera: CameraIntrinsics,
  k1: number,
  origin: LatLon,
): LatLon | null {
  const ground = pixelToGround(u, v, cam, camera, k1);
  return ground ? enuToLatLon(origin, ground.e, ground.n) : null;
}
