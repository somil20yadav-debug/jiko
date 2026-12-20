// Next-gen QC: per-scene screenshots desktop+phone, idle motion diff,
// overflow, console errors, counter ticking. Run: node qc-nextgen.mjs
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..', 'website');
const shots = path.join(site, 'screenshots');
fs.mkdirSync(shots, { recursive: true });
const PORT = 8125;
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', site],
  { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));

const scenes = [
  ['0-name', 0], ['1-breath', 0.095], ['2-age-young', 0.20], ['2-age-old', 0.27],
  ['2-question', 0.355], ['3-desert', 0.425], ['4-stat', 0.515], ['4-heartbeat', 0.625],
  ['5-voice', 0.745], ['5-glimpse', 0.762], ['6-reflection', 0.825], ['7-clearing', 0.905], ['8-footer', 0.985],
];
const results = { errors: [], overflow: {}, idleDiff: null, counter: null };
const browser = await chromium.launch();

async function scrollToP(page, p) {
  await page.evaluate((frac) => {
    const y = frac * (document.documentElement.scrollHeight - innerHeight);
    if (window.__jikoLenis) window.__jikoLenis.scrollTo(y, { immediate: true });
    else window.scrollTo(0, y);
  }, p);
  await page.waitForTimeout(1900);
}
for (const [label, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp });
  page.on('console', m => { if (m.type() === 'error') results.errors.push(label + ': ' + m.text()); });
  page.on('pageerror', e => results.errors.push(label + ' pageerror: ' + e.message));
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForTimeout(2600);
  results.overflow[label] = await page.evaluate(() =>
    document.documentElement.scrollWidth - innerWidth);
  for (const [name, p] of scenes) {
    await scrollToP(page, p);
    if (name === '5-glimpse') await page.waitForTimeout(4200);
    await page.screenshot({ path: path.join(shots, `improve-${label}-${name}.png`) });
  }
  if (label === 'desktop') {
    // Idle living world: no scroll, 2.5s apart, pixels must move.
    await scrollToP(page, 0.095);
    const a = await page.screenshot();
    await page.waitForTimeout(2500);
    const b = await page.screenshot();
    results.idleDiff = await page.evaluate(async ([a64, b64]) => {
      const load = s => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + s; });
      const [ia, ib] = await Promise.all([load(a64), load(b64)]);
      const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(ia, 0, 0); const da = ctx.getImageData(0, 0, c.width, c.height).data;
      ctx.drawImage(ib, 0, 0); const db = ctx.getImageData(0, 0, c.width, c.height).data;
      let changed = 0;
      for (let i = 0; i < da.length; i += 16) {
        if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 24) changed++;
      }
      return { changedSamples: changed, totalSamples: da.length / 16 };
    }, [a.toString('base64'), b.toString('base64')]);
    // Counter ticks in real seconds.
    await scrollToP(page, 0.625);
    const v1 = await page.evaluate(() => window.__jikoCounter.value);
    await page.waitForTimeout(2300);
    const v2 = await page.evaluate(() => window.__jikoCounter.value);
    results.counter = { v1, v2, ticking: v1 !== v2 };
  }
  await page.close();
}
await browser.close();
server.kill();
console.log(JSON.stringify(results, null, 2));
const ok = results.errors.length === 0 && results.overflow.desktop <= 1 &&
  results.overflow.phone <= 1 && results.idleDiff.changedSamples > 200 &&
  results.counter.ticking;
console.log(ok ? 'QC PASS' : 'QC FAIL');
process.exit(ok ? 0 : 1);
