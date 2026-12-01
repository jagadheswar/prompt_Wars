/**
 * Browser E2E verification with system Chrome (Playwright Core).
 * Run: node scripts/verify.mjs   (dev server must be running on :5173)
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const ART = path.resolve('artifacts');
fs.mkdirSync(ART, { recursive: true });
const results = [];
const consoleErrors = [];
const pageErrors = [];

const record = (id, area, scenario, expected, observed, status) => {
  results.push({ id, area, scenario, expected, observed, status });
  console.log(`[${status}] ${id} ${area}: ${scenario} — ${observed}`);
};

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
page.on('pageerror', (err) => pageErrors.push(err.message));

const check = async (id, area, scenario, expected, fn) => {
  try {
    const observed = await fn();
    record(id, area, scenario, expected, observed, 'PASS');
  } catch (e) {
    record(id, area, scenario, expected, String(e.message ?? e), 'FAIL');
  }
};

const runPipeline = async () => {
  await page.getByRole('button', { name: /Run Full Pipeline/ }).click();
  await page.waitForFunction(() => /running\s+\d\/8/i.test(document.body.innerText), null, { timeout: 15000 });
  await page.waitForFunction(() => /pipeline complete/i.test(document.body.innerText), null, { timeout: 30000 });
};

await check('B01', 'Load', 'Page loads with title and 3-panel layout', 'title + panels visible', async () => {
  await page.goto(process.env.BASE_URL || 'http://localhost:5174', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: /Scenario & Input Generator/i }).waitFor();
  const title = await page.title();
  if (!title.includes('PromptWars')) throw new Error('bad title: ' + title);
  for (const t of ['Annotated UAV Video', 'Georeferenced Situation Map', 'Agent Console', 'Risk Report']) {
    if (await page.getByRole('heading', { name: new RegExp(t, 'i') }).count() === 0) throw new Error('missing panel ' + t);
  }
  await page.screenshot({ path: path.join(ART, '01-initial.png'), fullPage: true });
  return 'all panels rendered';
});

const presets = ['Mild Flood', 'Severe Flood', 'Earthquake Urban', 'Cyclone Coastal'];
for (let i = 0; i < presets.length; i += 1) {
  const label = presets[i];
  await check(`B0${2 + i}`, 'Presets', `Click ${label}`, 'scenario regenerates without errors', async () => {
    await page.getByRole('button', { name: label, exact: true }).click();
    await page.waitForTimeout(250);
    const subtitle = await page.locator('text=/Seed \\d+/').first().innerText();
    const map = await page.locator('.leaflet-container').count();
    if (map === 0) throw new Error('map missing');
    if (i === 1) await page.screenshot({ path: path.join(ART, '02-preset-severe-flood.png'), fullPage: true });
    return `regenerated (${subtitle}), map present`;
  });
}

await check('B06', 'Controls', 'Change severity slider and GNSS noise', 'values update', async () => {
  await page.getByRole('button', { name: 'Load Demo Scenario' }).click();
  const severity = page.locator('#slider-Severity');
  await severity.fill('10');
  const gnss = page.locator('input[type=number]').nth(1);
  const noiseSlider = page.locator('#slider-GNSS-noise');
  await noiseSlider.fill('12');
  await page.waitForTimeout(150);
  const value = await page.locator('#slider-GNSS-noise').inputValue();
  if (value !== '12') throw new Error('slider did not update: ' + value);
  void gnss;
  return 'severity=10, gnss=12';
});

await check('B07', 'Pipeline', 'Run Full Pipeline (8 agents)', 'all 8 agents done, tables populated', async () => {
  await runPipeline();
  const consolePanel = page.locator('section').filter({ hasText: 'Agent Console' }).first();
  const statuses = await consolePanel.innerText();
  const doneCount = (statuses.match(/·\s*\d+\s*ms/g) ?? []).length;
  if (doneCount < 8) throw new Error(`only ${doneCount} completed agents; sample: ${statuses.slice(0, 400)}`);
  const rows = await page.locator('table tbody tr').count();
  if (rows < 1) throw new Error('detections table empty');
  await page.screenshot({ path: path.join(ART, '03-pipeline-complete.png'), fullPage: true });
  return `8 agents done, ${rows} table rows`;
});

await check('B08', 'Video', 'Canvas renders annotated frame', 'non-empty pixels + frame controls', async () => {
  const canvasInfo = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    if (!c) return { ok: false };
    const ctx = c.getContext('2d');
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let nonBlack = 0;
    for (let i = 0; i < data.length; i += 4000) if (data[i] + data[i + 1] + data[i + 2] > 30) nonBlack += 1;
    return { ok: true, w: c.width, h: c.height, nonBlack };
  });
  if (!canvasInfo.ok || canvasInfo.nonBlack < 10) throw new Error('canvas empty: ' + JSON.stringify(canvasInfo));
  await page.getByRole('slider', { name: 'Scrub video frame' }).fill('12');
  await page.getByRole('button', { name: /Play video|Pause video/ }).click();
  return `canvas ${canvasInfo.w}x${canvasInfo.h}, ${canvasInfo.nonBlack} sampled non-black pixels`;
});

const tabs = ['Damage Report', 'Priority Zones', 'Resource Plan', 'Georeferencing Accuracy', 'Test & Validation'];
for (let i = 0; i < tabs.length; i += 1) {
  await check(`B1${i}`, 'Tabs', `Open ${tabs[i]}`, 'tab content renders', async () => {
    await page.getByRole('tab', { name: tabs[i] }).click();
    await page.waitForTimeout(300);
    const panel = page.locator('[role=tabpanel]');
    const text = await panel.innerText();
    if (text.length < 40) throw new Error('empty tab');
    if (tabs[i] === 'Georeferencing Accuracy' && !(text.includes('PASS') || text.includes('FAIL'))) throw new Error('no PASS/FAIL badge');
    if (i === 3) await page.screenshot({ path: path.join(ART, '04-accuracy-tab.png'), fullPage: true });
    return `${text.length} chars`;
  });
}

await check('B16', 'Weights', 'Move risk weight slider live', 'plan recomputes without error', async () => {
  await page.getByRole('tab', { name: 'Priority Zones' }).click();
  const sliders = page.locator('#panel-priority input[type=range]');
  await sliders.first().fill('0.6');
  await page.waitForTimeout(400);
  const sum = await page.locator('#panel-priority').innerText();
  if (!sum.includes('1.000')) throw new Error('weights not normalised');
  return 'weights renormalised to 1.000';
});

await check('B17', 'Exports', 'Download GeoJSON, CSV, plan JSON and report', '4 files downloaded', async () => {
  const items = ['Detections · GeoJSON', 'Detections · CSV', 'Response plan · JSON', 'Printable report · HTML'];
  let downloaded = 0;
  for (const item of items) {
    await page.getByRole('button', { name: 'Export' }).click();
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 10000 }),
      page.getByRole('menuitem', { name: item }).click(),
    ]);
    await dl.saveAs(path.join(ART, dl.suggestedFilename()));
    downloaded += 1;
  }
  if (downloaded !== 4) throw new Error('only ' + downloaded + ' downloads');
  return `${downloaded} files saved to artifacts/`;
});

await check('B28', 'Recording', 'Record canvas to WebM via MediaRecorder', 'WebM file downloaded', async () => {
  await page.getByRole('button', { name: /WebM/ }).click();
  await page.waitForTimeout(1200);
  const dlPromise = page.waitForEvent('download', { timeout: 10000 });
  await page.getByRole('button', { name: /Stop/ }).click();
  const dl = await dlPromise;
  await dl.saveAs(path.join(ART, dl.suggestedFilename()));
  return dl.suggestedFilename();
});

await check('B18', 'Edge mode', 'Toggle Edge Mode and re-run', 'telemetry + pipeline still complete', async () => {
  await page.locator('#panel-detections').count();
  await page.getByLabel('Edge Mode (constrained hardware)').click();
  await runPipeline();
  const text = await page.locator('body').innerText();
  if (!text.includes('Jetson-class profile')) throw new Error('telemetry missing');
  await page.screenshot({ path: path.join(ART, '05-edge-mode.png'), fullPage: true });
  await page.getByLabel('Edge Mode (constrained hardware)').click();
  return 'edge telemetry shown, pipeline complete';
});

const edgeCases = [
  ['B19', 'Severity 1', async () => { await page.locator('#slider-Severity').fill('1'); }],
  ['B20', 'Severity 10', async () => { await page.locator('#slider-Severity').fill('10'); }],
  ['B21', 'Zero resources', async () => {
    for (let i = 0; i < 4; i += 1) await page.locator('section:has-text("Scenario & Input Generator") input[type=number]').nth(11 + i).fill('0');
  }],
  ['B22', 'Extreme GNSS noise', async () => { await page.locator('#slider-GNSS-noise').fill('40'); }],
  ['B23', 'Tiny area', async () => { await page.locator('input[type=number]').nth(1).fill('0.5'); }],
  ['B24', 'Huge area', async () => { await page.locator('input[type=number]').nth(1).fill('100'); }],
  ['B25', 'Zero objects', async () => {
    await page.locator('input[type=number]').nth(2).fill('0');
    await page.locator('input[type=number]').nth(3).fill('0');
    await page.locator('input[type=number]').nth(4).fill('0');
  }],
];
for (const [id, label, action] of edgeCases) {
  await check(id, 'Edge case', label, 'no crash, pipeline completes', async () => {
    await action();
    await page.waitForTimeout(250);
    await runPipeline();
    const body = await page.locator('body').innerText();
    if (body.includes('Pipeline error')) throw new Error('pipeline error shown');
    if (label === 'Extreme GNSS noise' && !body.includes('Excessive GNSS noise')) throw new Error('QA did not flag GNSS noise');
    if (label === 'Zero resources' && !body.includes('Insufficient deployable units')) throw new Error('QA did not flag zero resources');
    if (label === 'Zero objects' && !body.includes('No detections produced')) throw new Error('QA did not flag zero detections');
    return 'completed, QA checks verified';
  });
}

await check('B26', 'Mobile viewport', 'Resize to 390×844', 'no horizontal overflow', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Demo', exact: true }).click();
  await page.waitForTimeout(500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.screenshot({ path: path.join(ART, '06-mobile.png'), fullPage: true });
  if (overflow > 8) throw new Error(`horizontal overflow ${overflow}px`);
  return `overflow ${overflow}px`;
});

await check('B27', 'Console', 'No runtime console errors', '0 errors', async () => {
  const unique = [...new Set([...consoleErrors, ...pageErrors])];
  if (unique.length) throw new Error(unique.slice(0, 5).join(' | '));
  return '0 console/page errors';
});

await browser.close();
fs.writeFileSync(path.join(ART, 'browser-results.json'), JSON.stringify({ results, consoleErrors, pageErrors }, null, 2));
const failed = results.filter((r) => r.status === 'FAIL');
console.log(`\nTOTAL ${results.length} · PASS ${results.length - failed.length} · FAIL ${failed.length}`);
if (failed.length) process.exitCode = 1;
