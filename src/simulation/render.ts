import type { Detection, Scenario } from '../types';
import { frameCamera, intrinsicsFromConfig, projectGroundToPixel } from '../geo/camera';
import { CLASS_COLORS, DAMAGE_COLORS } from '../utils/constants';
import { hashSeed, mulberry32 } from './random';

export interface RenderOptions {
  showBoxes: boolean;
  showTruth: boolean;
  edgeMode: boolean;
}

/** Deterministic synthetic aerial frame drawn from the same ground-truth world model. */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scenario: Scenario,
  frameIndex: number,
  detections: Detection[],
  opts: RenderOptions,
): void {
  const cfg = scenario.config;
  const camera = intrinsicsFromConfig(cfg);
  const pose = scenario.frames[Math.min(frameIndex, scenario.frames.length - 1)] ?? scenario.frames[0];
  const cam = frameCamera(pose.lat, pose.lon, pose.alt, pose.yaw, pose.pitch, pose.roll, scenario.origin);
  const scale = Math.min(width / camera.width, height / camera.height);
  const offsetX = (width - camera.width * scale) / 2;
  const offsetY = (height - camera.height * scale) / 2;
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Terrain base.
  const rng = mulberry32(hashSeed(`${cfg.seed}-terrain`));
  const base = cfg.disasterType === 'Flood' ? '#1f352c' : cfg.disasterType === 'Cyclone' ? '#24343b' : '#38332c';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, camera.width, camera.height);
  const cell = 90;
  for (let y = -cell; y < camera.height + cell; y += cell) {
    for (let x = -cell; x < camera.width + cell; x += cell) {
      const v = rng();
      ctx.fillStyle = v > 0.7 ? 'rgba(120,150,100,0.10)' : v > 0.45 ? 'rgba(60,100,80,0.10)' : 'rgba(20,30,30,0.12)';
      ctx.fillRect(x + rng() * 20, y + rng() * 20, cell * (0.6 + rng() * 0.8), cell * (0.6 + rng() * 0.8));
    }
  }

  // Flood / damage footprint.
  const polyPts = scenario.floodedPolygon
    .map((p) => projectGroundToPixel(p, cam, camera, cfg.distortionK1))
    .filter((p): p is { x: number; y: number } => p !== null);
  if (polyPts.length > 2) {
    ctx.beginPath();
    polyPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = cfg.disasterType === 'Earthquake' ? 'rgba(180,90,60,0.32)' : 'rgba(40,130,190,0.38)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,211,252,0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Roads.
  scenario.roads.forEach((road) => {
    const a = projectGroundToPixel(road.from, cam, camera, cfg.distortionK1);
    const b = projectGroundToPixel(road.to, cam, camera, cfg.distortionK1);
    if (!a || !b) return;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = road.condition === 'Blocked' ? 'rgba(248,113,113,0.95)' : road.condition === 'Degraded' ? 'rgba(250,204,21,0.7)' : 'rgba(200,205,200,0.55)';
    ctx.lineWidth = road.condition === 'Blocked' ? 7 : 5;
    ctx.stroke();
  });

  // Buildings (footprints coloured by damage).
  scenario.buildings.forEach((b) => {
    const corners = [
      { e: b.world.e - b.widthM / 2, n: b.world.n - b.lengthM / 2 },
      { e: b.world.e + b.widthM / 2, n: b.world.n - b.lengthM / 2 },
      { e: b.world.e + b.widthM / 2, n: b.world.n + b.lengthM / 2 },
      { e: b.world.e - b.widthM / 2, n: b.world.n + b.lengthM / 2 },
    ].map((p) => projectGroundToPixel(p, cam, camera, cfg.distortionK1));
    if (corners.some((p) => !p)) return;
    ctx.beginPath();
    corners.forEach((p, i) => {
      const q = p!;
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.fillStyle = `${DAMAGE_COLORS[b.damageLevel]}66`;
    ctx.fill();
    ctx.strokeStyle = `${DAMAGE_COLORS[b.damageLevel]}cc`;
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Ground-truth boxes (debug overlay).
  if (opts.showTruth) {
    scenario.objects.forEach((o) => {
      const p = projectGroundToPixel(o.world, cam, camera, cfg.distortionK1);
      if (!p || p.x < 0 || p.x > camera.width || p.y < 0 || p.y > camera.height) return;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(p.x - o.widthM, p.y - o.heightM, o.widthM * 2, o.heightM * 2);
      ctx.setLineDash([]);
    });
  }

  // Detection boxes.
  if (opts.showBoxes) {
    ctx.font = '500 22px "IBM Plex Mono", monospace';
    detections.forEach((d) => {
      if (d.frame !== frameIndex) return;
      const color = CLASS_COLORS[d.className] ?? '#fff';
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.strokeRect(d.bbox.x, d.bbox.y, d.bbox.w, d.bbox.h);
      const label = `${d.className.toUpperCase()} ${Math.round(d.confidence * 100)}%`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = color;
      ctx.fillRect(d.bbox.x, Math.max(0, d.bbox.y - 30), tw + 14, 28);
      ctx.fillStyle = '#04101a';
      ctx.fillText(label, d.bbox.x + 7, Math.max(21, d.bbox.y - 9));
    });
  }

  // Moving drone path (world -> pixel) drawn as a thin cyan trail.
  ctx.beginPath();
  scenario.frames.forEach((p, i) => {
    const f = frameCamera(p.lat, p.lon, p.alt, p.yaw, p.pitch, p.roll, scenario.origin);
    const q = projectGroundToPixel({ e: f.e, n: f.n }, cam, camera, cfg.distortionK1);
    if (q) (i === 0 ? ctx.moveTo : ctx.lineTo).call(ctx, q.x, q.y);
  });
  ctx.strokeStyle = 'rgba(34,211,238,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();

  // HUD overlays are drawn in CSS pixels (after transform reset).
  ctx.fillStyle = 'rgba(4,10,20,0.72)';
  ctx.fillRect(10, 10, 300, 66);
  ctx.fillStyle = '#67e8f9';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.fillText(`UAV-${String(cfg.seed).slice(-4)}  T+${(frameIndex / scenario.frameRate).toFixed(2)}s`, 22, 32);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '11px "IBM Plex Mono", monospace';
  ctx.fillText(`ALT ${pose.alt.toFixed(0)}m  YAW ${((pose.yaw * 180) / Math.PI).toFixed(0)}°  GNSS±${cfg.gnssNoise}m`, 22, 52);
  ctx.fillText(`FRAME ${frameIndex + 1}/${scenario.frames.length}  ${opts.edgeMode ? 'EDGE/FP16' : 'FULL/FP32'}`, 22, 68);
}

/** Generate a satellite-style raster for the map before/after slider (offline). */
export function generateSatelliteImage(scenario: Scenario, after: boolean): string {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const rng = mulberry32(hashSeed(`${scenario.config.seed}-sat-${after ? 'after' : 'before'}`));
  ctx.fillStyle = scenario.config.disasterType === 'Flood' ? '#253a30' : '#3a352a';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 3 + rng() * 30;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(90,110,70,0.13)' : 'rgba(20,40,35,0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const toPixel = (e: number, n: number) => ({
    x: ((e + scenario.areaSideM / 2) / scenario.areaSideM) * size,
    y: ((scenario.areaSideM / 2 - n) / scenario.areaSideM) * size,
  });
  scenario.roads.forEach((road) => {
    const a = toPixel(road.from.e, road.from.n);
    const b = toPixel(road.to.e, road.to.n);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = after && road.condition === 'Blocked' ? '#892f2f' : '#9aa092';
    ctx.lineWidth = 5;
    ctx.stroke();
  });
  scenario.buildings.forEach((b) => {
    const p = toPixel(b.world.e, b.world.n);
    const w = Math.max(3, (b.widthM / scenario.areaSideM) * size * 2);
    ctx.fillStyle = after && b.damageLevel === 'Destroyed' ? '#6b3a35' : '#8b8d84';
    ctx.fillRect(p.x - w / 2, p.y - w / 2, w, w);
  });
  if (after) {
    ctx.beginPath();
    scenario.floodedPolygon.forEach((p, i) => {
      const q = toPixel(p.e, p.n);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.fillStyle = scenario.config.disasterType === 'Earthquake' ? 'rgba(180,85,55,0.45)' : 'rgba(35,120,190,0.48)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,220,255,0.7)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  return canvas.toDataURL('image/png');
}
