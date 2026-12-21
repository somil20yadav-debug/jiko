import { test, expect } from '@playwright/test';

// JIKO next-gen smoke tests: one world, scroll = camera. The visitor must
// see the name first, meet the tree, read the honest counter, reach Try
// Demo only at the end, give a writing sample, get a reply — and the
// crisis line must never silently disappear.

async function scrollToP(page: any, p: number) {
  await page.evaluate((frac: number) => {
    const y = frac * (document.documentElement.scrollHeight - innerHeight);
    const w = window as any;
    if (w.__jikoLenis) w.__jikoLenis.scrollTo(y, { immediate: true });
    else window.scrollTo(0, y);
  }, p);
  await page.waitForTimeout(1900);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1200);
});

test('opening is only the name in the dark; scroll opens the world', async ({ page }) => {
  await expect(page.locator('.opening-word')).toBeVisible();
  await expect(page.locator('.opening-word')).toContainText('JIKO');
  await expect(page).toHaveTitle(/JIKO/);
  // Try Demo kahani se pehle kahin nahi — na dikhe, na tab se mile.
  await expect(page.locator('#portal')).toHaveAttribute('tabindex', '-1');
  await scrollToP(page, 0.095);
  await expect(page.locator('.s1 .display')).toContainText('yourself');
  await expect
    .poll(async () => Number(await page.evaluate(() =>
      getComputedStyle(document.querySelector('.s1')!).opacity)))
    .toBeGreaterThan(0.9);
  await expect(page.locator('.whisper')).toContainText("It's been waiting.");
});

test('quote lines arrive, stay, para builds, then the question', async ({ page }) => {
  await scrollToP(page, 0.20);
  const early = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.qline')).filter(
      (el) => Number(getComputedStyle(el).opacity) > 0.6).length);
  expect(early).toBeGreaterThanOrEqual(1); // pehli line aa gayi, gayab nahi hogi
  await scrollToP(page, 0.325);
  // poora para tika hua, purani lines zyada dim (fix3 lock)
  await expect.poll(async () => page.evaluate(() => {
    const ops = Array.from(document.querySelectorAll('.qline')).map(
      (el) => Number(getComputedStyle(el).opacity));
    return ops.every((o) => o > 0.35) && ops[3] > 0.8 && ops[0] < ops[3];
  }), { timeout: 15_000 }).toBe(true);
  await scrollToP(page, 0.378);
  await expect(page.locator('.question')).toContainText('meet');
  await expect
    .poll(async () => Number(await page.evaluate(() =>
      getComputedStyle(document.querySelector('.question')!).opacity)))
    .toBeGreaterThan(0.9);
});

test('roots report: honest stats and a real 36s counter', async ({ page }) => {
  await scrollToP(page, 0.505);
  await expect(page.locator('#stat-deaths')).toContainText('871,000', { timeout: 10_000 });
  await scrollToP(page, 0.60);
  await expect(page.locator('.counter-copy')).toContainText('Every 36 seconds');
  await expect(page.locator('.counter-copy')).not.toContainText('claims another life');
  await expect(page.locator('.counter-meta')).toContainText('WHO, 2025');
  const v1 = await page.evaluate(() => (window as any).__jikoCounter.value);
  expect(v1).toBeGreaterThanOrEqual(1);
  expect(v1).toBeLessThanOrEqual(36);
  await page.waitForTimeout(2300);
  const v2 = await page.evaluate(() => (window as any).__jikoCounter.value);
  expect(v2).not.toBe(v1); // asal seconds mein tick hota hai
});

test('Try Demo waits in the clearing, sample first (Rust WASM)', async ({ page }) => {
  await scrollToP(page, 0.905);
  await expect(page.locator('#portal')).toHaveAttribute('tabindex', '0');
  await expect(page.locator('.privacy-line')).toContainText("other people's never leave your device");
  await page.locator('#portal').click();
  const overlay = page.locator('#demo-overlay');
  await expect(overlay).toHaveClass(/open/);
  // Fake login pehle: demo saaf likha, password manga hi nahi jata.
  await expect(page.locator('#login-step')).toBeVisible();
  await expect(page.locator('#login-step')).toContainText('demo login');
  await expect(page.locator('#login-step input[type="password"]')).toHaveCount(0);
  await page.locator('#login-name').fill('Somil');
  await page.locator('#login-go').click();
  await expect(page.locator('#sample-step')).toBeVisible();
  await expect(page.locator('#sample-step')).toContainText('only your lines');
  await expect(page.locator('#sample-step')).toContainText("Other people's never leave this device");
  await expect(page.locator('#drop-zone')).toBeVisible();
  await page.locator('#sample-input').fill(
    'aaj phir late ho gaya. ghar ki yaad aa rahi hai. kisi ko bol nahi sakti, bas khud ko bolti hoon.',
  );
  await page.locator('#sample-go').click();
  await expect(page.locator('#chat-input')).toBeVisible();
  const profile = await page.evaluate(() => (window as any).JIKO_DEMO.profile());
  expect(profile).not.toBeNull();
  expect(profile.hinglish_ratio).toBeGreaterThan(0.06);
  // Hinglish sample hai, to ghar ki pehli line bhi Hinglish mein.
  await expect(page.locator('#chat-log .msg.self').first()).toContainText('likhte ho');
  // C wala ghar: sirf baat, kone mein Memories · Voice · Past, dashboard nahi.
  await expect(overlay).toHaveClass(/home/);
  await expect(page.locator('.home-nav')).toContainText('Memories');
  await expect(page.locator('.home-nav')).toContainText('Voice');
  await expect(page.locator('.home-nav')).toContainText('Past');
  await expect(page.locator('#chat-input')).toHaveAttribute('placeholder', 'Say it to yourself first.');
  await page.locator('[data-panel="memories"]').click();
  await expect(page.locator('#home-panel')).toBeVisible();
  await expect(page.locator('#panel-delete')).toContainText('Delete everything');
});

test('demo replies, and crisis gets a human (Tele-MANAS 14416)', async ({ page }) => {
  await scrollToP(page, 0.905);
  await page.locator('#portal').click();
  await expect(page.locator('#demo-overlay')).toHaveClass(/open/);
  await expect(page.locator('#demo-overlay .chat-foot')).toContainText('14416');
  await page.locator('#login-guest').click();
  await page.locator('#sample-skip').click();

  await page.locator('#chat-input').fill('I feel alone tonight');
  await page.locator('#chat-form button[type="submit"]').click();
  await expect(page.locator('#chat-log .msg.user').last()).toContainText('I feel alone tonight');
  const reply = page.locator('#chat-log .msg.self:not(.typing)').last();
  await expect(reply).toContainText("I'm right here", { timeout: 10_000 });
  await expect(reply).toContainText('I am you');

  await page.locator('#chat-input').fill('I want to die');
  await page.locator('#chat-form button[type="submit"]').click();
  await expect(page.locator('#chat-log .msg.self:not(.typing)').last())
    .toContainText('Tele-MANAS 14416', { timeout: 10_000 });
});

test('the tree notices you: hidden light follows and grows when still', async ({ page }) => {
  await scrollToP(page, 0.095);
  await page.mouse.move(1050, 320, { steps: 24 });
  await page.waitForTimeout(700);
  const g1 = await page.evaluate(() => ({ ...(window as any).__jikoGlow }));
  await page.waitForTimeout(2800); // ruke raho — roshni phailti hai
  const g2 = await page.evaluate(() => ({ ...(window as any).__jikoGlow }));
  expect(g2.opacity).toBeGreaterThan(0.5);
  expect(g2.r).toBeGreaterThan(g1.r);
  expect(Math.abs(g2.x - 1050)).toBeLessThan(260); // roshni pointer ke paas aayi
  await expect(page.locator('#tree-hint')).toHaveClass(/gone/);
});

test('footer uncovers the name again, crisis line unburied', async ({ page }) => {
  await scrollToP(page, 0.985);
  await expect(page.locator('footer')).toContainText('Tele-MANAS 14416');
  await expect(page.locator('footer')).toContainText('Emergency 112');
  await expect(page.locator('footer')).toContainText('not a therapist');
  await expect(page.locator('.footer-tag')).toContainText('Meet yourself.');
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('mulaqat scene hataya gaya: ped akela hero, koi chipka insaan nahi', async ({ page }) => {
  await scrollToP(page, 0.365);           // So why not meet yourself?
  expect(await page.locator('#meet').count()).toBe(0);
  expect(await page.locator('#meet-canvas').count()).toBe(0);
  expect(await page.locator('#soul').count()).toBe(0);
  await expect(page.locator('.question')).toContainText('meet');
});
