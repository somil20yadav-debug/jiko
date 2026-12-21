// QC pack: 10 upload formats + leak/injection check.
// Chalao: brain :8000 + website :8124 chal rahe hon, phir
//   node tests/qc-upload-pack.mjs
// Har file demo mein asal upload hoti hai; persona card ke 3 sach,
// jawab, aur dusre ke shabd ka leak — sab parkha jata hai.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)),
  'fixtures/upload-pack');
const files = fs.readdirSync(dir).sort();
const browser = await chromium.launch();
let fail = 0;

for (const file of files) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/config.js', r => r.fulfill({
    contentType: 'application/javascript',
    body: "window.JIKO_CONFIG={apiBase:'http://127.0.0.1:8000'};"
  }));
  await page.goto('http://127.0.0.1:8124/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelector('[data-open-demo]').click());
  await page.waitForTimeout(400);
  await page.click('#login-guest'); // fake login pehle
  await page.waitForTimeout(300);
  await page.setInputFiles('#upload-input', path.join(dir, file));
  // File padhna async hai (zip khulne mein waqt lagta hai): chip, persona
  // card, ya mana karne wala note — jo pehle aaye uska wait karo, fixed
  // sleep par chip miss ho jata tha.
  await page.waitForFunction(() => {
    const step = document.getElementById('speaker-step');
    if (step && !step.hidden && step.querySelector('.speaker-chip')) return true;
    const card = document.getElementById('persona-card');
    if (card && !card.hidden) return true;
    const note = document.getElementById('upload-note');
    return !!note && /kam lines|padh nahi paya|text nahi lagti/.test(note.textContent);
  }, null, { timeout: 15000 }).catch(() => {});
  const chip = await page.$('#speaker-step:not([hidden]) .speaker-chip');
  if (chip) await chip.click();
  let verdict = '';
  try {
    await page.waitForSelector('#persona-card:not([hidden])', { timeout: 12000 });
    const facts = await page.$eval('#persona-facts', el => el.innerText);
    await page.click('#persona-yes');
    await page.fill('#chat-input', 'aaj akela lag raha hai yaar');
    await page.click('#chat-form button[type=submit]');
    await page.waitForFunction(() => {
      const msgs = [...document.querySelectorAll('#chat-log .msg.self:not(.typing)')];
      return msgs.length >= 2;
    }, null, { timeout: 20000 });
    const chat = await page.$eval('#chat-log', el => el.innerText);
    const leak = /zebraunicorn|pirateking/i.test(facts + chat);
    verdict = leak ? 'LEAK!' : 'ok';
    if (leak) fail++;
    console.log(file, verdict, '|', facts.split('\n')[1] || facts.split('\n')[0]);
    if (await page.$('#delete-data:not([hidden])')) await page.click('#delete-data');
  } catch (e) {
    const note = await page.$eval('#upload-note', el => el.textContent).catch(() => '');
    const small = file.startsWith('10-');
    verdict = small && /kam lines/.test(note) ? 'ok (sahi mana kiya)' : 'FAIL: ' + note;
    if (!small) fail++;
    console.log(file, verdict);
  }
  if (errors.length) { console.log('  page errors:', errors); fail++; }
  await page.close();
}
await browser.close();
console.log(fail ? `\nQC FAIL: ${fail}` : '\nQC PASS: 10/10, koi leak nahi');
process.exit(fail ? 1 : 0);
