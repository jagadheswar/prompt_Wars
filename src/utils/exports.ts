import type { Detection, PlanningOutput, QAOutput, Scenario } from '../types';

const pad = (n: number, digits = 4): string => n.toFixed(digits);

export function detectionsToGeoJSON(detections: Detection[]): string {
  const features = detections
    .filter((d) => d.lat !== undefined && d.lon !== undefined)
    .map((d) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [Number(pad(d.lon!, 7)), Number(pad(d.lat!, 7))] },
      properties: {
        id: d.id,
        class: d.className,
        confidence: d.confidence,
        bbox: [d.bbox.x, d.bbox.y, d.bbox.w, d.bbox.h],
        estimated_error_m: d.estimatedErrorM ?? null,
        damage_level: d.damageLevel ?? 'Unknown',
        timestamp: d.timestampSec,
        frame: d.frame,
      },
    }));
  return JSON.stringify({ type: 'FeatureCollection', features }, null, 2);
}

export function detectionsToCSV(detections: Detection[]): string {
  const header = 'id,class,confidence,bbox_x,bbox_y,bbox_w,bbox_h,lat,lon,estimated_error_m,damage_level,timestamp,frame';
  const rows = detections.map((d) =>
    [
      d.id,
      d.className,
      d.confidence,
      d.bbox.x,
      d.bbox.y,
      d.bbox.w,
      d.bbox.h,
      d.lat ?? '',
      d.lon ?? '',
      d.estimatedErrorM ?? '',
      d.damageLevel ?? '',
      d.timestampSec,
      d.frame,
    ]
      .map((v) => String(v).replace(/"/g, '""'))
      .join(','),
  );
  return [header, ...rows].join('\n');
}

export function downloadBlob(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printableReport(
  scenario: Scenario,
  plan: PlanningOutput | undefined,
  qa: QAOutput | undefined,
  detections: Detection[],
): string {
  const esc = (s: string): string => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? c);
  const rows = (plan?.allocations ?? [])
    .map(
      (a) =>
        `<tr><td>${a.rank}</td><td>${esc(a.zoneId)}</td><td>${esc(a.resource)} ×${a.units}</td><td>${a.etaMin} min</td><td>${esc(a.reason)}</td></tr>`,
    )
    .join('');
  const risks = (qa?.risks ?? [])
    .map((r) => `<tr><td>${r.severity}</td><td>${esc(r.category)}</td><td>${esc(r.cause)}</td><td>${esc(r.fix)}</td></tr>`)
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Disaster Response Report</title>
  <style>body{font-family:Inter,Arial,sans-serif;color:#111;margin:32px}h1{font-size:24px}h2{font-size:16px;margin-top:28px;border-bottom:2px solid #0e7490;padding-bottom:6px}
  table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #bbb;padding:6px;text-align:left;vertical-align:top}th{background:#e6f4f7}
  .badge{display:inline-block;padding:4px 10px;border-radius:4px;background:#0e7490;color:#fff;font-weight:bold}small{color:#555}</style></head><body>
  <h1>Agentic Disaster Assessment — Response Report</h1>
  <small>Generated ${new Date().toISOString()} · Scenario seed ${scenario.config.seed} · ${scenario.config.disasterType} severity ${scenario.config.severity}</small>
  <p><span class="badge">${qa?.overall ?? 'PENDING'}</span> &nbsp; ${detections.length} georeferenced detections · ${plan?.allocations.length ?? 0} deployments</p>
  <h2>Response Plan</h2><table><tr><th>#</th><th>Zone</th><th>Resource</th><th>ETA</th><th>Reason</th></tr>${rows || '<tr><td colspan="5">No deployments</td></tr>'}</table>
  <h2>Risk Report</h2><table><tr><th>Severity</th><th>Category</th><th>Cause</th><th>Suggested fix</th></tr>${risks || '<tr><td colspan="4">No risks found</td></tr>'}</table>
  <script>window.addEventListener('load',()=>window.print())</script></body></html>`;
}
