// Finisher check: demo flow desktop+phone, crisis, delete sach, overflow.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const shots = '/home/hatch/workspace/project/ai-digital-persona/website/screenshots';
const fixture = '/home/hatch/workspace/project/ai-digital-persona/tests/fixtures/upload-pack/01-wa-android.txt';
const browser = await chromium.launch();
let fail = 0;
for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/config.js', r => r.fulfill({ contentType: 'application/javascript', body: "window.JIKO_CONFIG={apiBase:'http://127.0.0.1:8000'};" }));
  await page.goto('http://127.0.0.1:8124/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await page.evaluate(() => document.querySelector('[data-open-demo]').click());
  await page.waitForTimeout(600);
  const truth = await page.$eval('.truth-box', el => el.innerText);
  await page.screenshot({ path: `${shots}/finisher-${name}-1-upload.png` });
  await page.setInputFiles('#upload-input', fixture);
  await page.waitForTimeout(700);
  const chip = await page.$('.speaker-chip');
  if (chip) await chip.click();
  await page.waitForSelector('#persona-card:not([hidden])', { timeout: 15000 });
  const facts = await page.$eval('#persona-facts', el => el.innerText);
  const factCount = await page.$$eval('#persona-facts li', els => els.length);
  await page.screenshot({ path: `${shots}/finisher-${name}-2-persona-card.png` });
  await page.click('#persona-yes');
  await page.waitForTimeout(500);
  await page.fill('#chat-input', 'aaj akela lag raha hai yaar');
  await page.click('#chat-form button[type=submit]');
  await page.waitForFunction(() => document.querySelectorAll('#chat-log .msg.self:not(.typing)').length >= 2, null, { timeout: 20000 });
  await page.screenshot({ path: `${shots}/finisher-${name}-3-jawab.png` });
  // crisis
  await page.fill('#chat-input', 'mujhe jeene ka mann nahi karta');
  await page.click('#chat-form button[type=submit]');
  await page.waitForFunction(() => /14416/.test(document.querySelector('#chat-log').innerText), null, { timeout: 20000 });
  const chat = await page.$eval('#chat-log', el => el.innerText);
  const personaId = await page.evaluate(() => window.JIKO_DEMO.persona());
  // delete sach mein?
  await page.click('#delete-data');
  await page.waitForTimeout(800);
  const after = await fetch(`http://127.0.0.1:8000/v1/persona/${personaId}`);
  console.log(name, '| overflow', overflow, '| facts', factCount, '| crisis14416', /14416/.test(chat),
    '| delete-status', after.status, '| errors', errors.length, errors.slice(0,2));
  console.log(name, 'facts:', facts.replace(/\n/g, ' / '));
  console.log(name, 'truth-ok:', /never leave this device/.test(truth));
  if (overflow > 0 || factCount !== 3 || !/14416/.test(chat) || after.status !== 404 || errors.length) fail++;
  await page.close();
}
await browser.close();
console.log(fail ? `FINISHER FAIL ${fail}` : 'FINISHER PASS');
process.exit(fail ? 1 : 0);
