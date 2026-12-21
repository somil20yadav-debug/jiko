// Single-file preview check: file://, no page errors, opening+hero+demo.
import { chromium } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const url = 'file://' + path.join(here, '..', 'jiko-preview.html');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto(url);
await page.waitForTimeout(2200);
const opening = await page.locator('.opening-word').isVisible();
await page.screenshot({ path: path.join(here, '..', 'website', 'screenshots', 'nextgen-preview-0-name.png') });
async function scrollToP(p) {
  await page.evaluate((f) => {
    const y = f * (document.documentElement.scrollHeight - innerHeight);
    if (window.__jikoLenis) window.__jikoLenis.scrollTo(y, { immediate: true });
    else window.scrollTo(0, y);
  }, p);
  await page.waitForTimeout(1800);
}
await scrollToP(0.095);
const hero = await page.evaluate(() => getComputedStyle(document.querySelector('.s1')).opacity);
await page.screenshot({ path: path.join(here, '..', 'website', 'screenshots', 'nextgen-preview-1-breath.png') });
await scrollToP(0.905);
await page.locator('#portal').click();
await page.waitForTimeout(700);
await page.locator('#login-guest').click();
await page.waitForTimeout(300);
await page.locator('#sample-input').fill('aaj thak gaya hoon. par rukna nahi hai, bas thoda saans lena hai.');
await page.locator('#sample-go').click();
await page.waitForTimeout(900);
const profile = await page.evaluate(() => window.JIKO_DEMO.profile());
await page.locator('#chat-input').fill('I feel alone tonight');
await page.locator('#chat-form button[type="submit"]').click();
await page.waitForTimeout(1600);
const reply = await page.locator('#chat-log .msg.self:not(.typing)').last().textContent();
await page.screenshot({ path: path.join(here, '..', 'website', 'screenshots', 'nextgen-preview-demo.png') });
console.log(JSON.stringify({ opening, heroOpacity: hero, profile, replyOk: /right here|main hoon na/i.test(reply || ''), errors }, null, 2));
await browser.close();
const realErrors = errors.filter(e => !/ERR_TUNNEL|fonts\.googleapis|fonts\.gstatic/.test(e));
console.log('realErrors:', realErrors);
process.exit(realErrors.length === 0 && opening && profile && /right here|main hoon na/i.test(reply || '') ? 0 : 1);
