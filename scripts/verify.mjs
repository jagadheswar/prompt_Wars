/**
 * Browser verification for the automatic operations dashboard (Playwright Core).
 * Run: node scripts/verify.mjs   (dev server must be running on :5173 or :5174)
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
    record(id, area, scenario, expected, await fn(), 'PASS');
  } catch (e) {
    record(id, area, scenario, expected, String(e.message ?? e), 'FAIL');
  }
};

const BASE = process.env.BASE_URL ?? 'http://localhost:5174';

await check('A01', 'Load', 'Dashboard opens automatically', 'title + region visible', async () => {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => /Disaster Response Command/i.test(document.title), null, { timeout: 15000 });
  return await page.title();
});

await check('A02', 'Automation', 'Pipeline starts without any click', '8/8 complete badge', async () => {
  await page.waitForFunction(() => /8\/8 COMPLETE/i.test(document.body.innerText), null, { timeout: 30000 });
  return 'Automatic assessment completed';
});

await check('A03', 'Inputs', 'No configuration inputs are shown', '0 editable controls', async () => {
  const count = await page.locator('input, select, textarea').count();
  if (count !== 0) throw new Error(`Found ${count} editable controls`);
  return `${count} editable controls`;
});

await check('A04', 'GPS', 'Live GPS is displayed', 'coordinates + active badge', async () => {
  const text = await page.locator('body').innerText();
  if (!/LIVE GPS/i.test(text) || !/\d{2}\.\d{5}° N/i.test(text)) throw new Error('Live GPS missing');
  return 'Live coordinates visible';
});

await check('A05', 'Map', 'Indian region uses a real basemap', 'OpenStreetMap attribution', async () => {
  const text = await page.locator('body').innerText();
  if (!/Guwahati/i.test(text) || !/OpenStreetMap/i.test(text)) throw new Error('Basemap or region missing');
  return 'Guwahati + OpenStreetMap';
});

await check('A06', 'Tabs', 'All report sections open', '6 tabs rendered', async () => {
  const tabs = page.getByRole('tab');
  const count = await tabs.count();
  if (count !== 6) throw new Error(`Expected 6 tabs, found ${count}`);
  for (let i = 0; i < count; i += 1) await tabs.nth(i).click();
  await page.screenshot({ path: path.join(ART, 'auto-dashboard-full.png'), fullPage: true });
  return `${count} tabs opened`;
});

await check('A07', 'Export', 'Report downloads automatically on request', 'HTML download', async () => {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download report/i }).click();
  const download = await downloadPromise;
  await download.saveAs(path.join(ART, 'auto_response_report.html'));
  return download.suggestedFilename();
});

await check('A08', 'Errors', 'No browser errors', '0 console/page errors', async () => {
  const all = [...consoleErrors, ...pageErrors];
  if (all.length) throw new Error(all.join(' | '));
  return 'No errors';
});

fs.writeFileSync(path.join(ART, 'browser-results.json'), JSON.stringify({ results, consoleErrors, pageErrors }, null, 2));
await context.close();
await browser.close();
const failed = results.filter((r) => r.status === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} browser checks passed.`);
process.exit(failed ? 1 : 0);
