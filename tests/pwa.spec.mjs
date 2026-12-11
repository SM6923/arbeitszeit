// Installierbar + offline startfähig
import { test, expect } from '@playwright/test';

test('Manifest, Symbole, Service Worker, Start ohne Internet', async ({ page, context }) => {
  await page.goto('index.html');
  const man = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
  expect(man.display).toBe('standalone');
  expect(man.start_url).toBe('./');
  for (const ic of man.icons) expect((await page.request.get(new URL(ic.src, page.url()).href)).status()).toBe(200);
  expect((await page.request.get(new URL('icons/apple-touch-icon.png', page.url()).href)).status()).toBe(200);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // jetzt kontrolliert der Service Worker die Seite
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#uhrWrap .uday')).toBeVisible();
  await context.setOffline(false);
});

test('Update kommt an: geänderte Seite wird mit Netz frisch geladen', async ({ page, context }) => {
  await page.goto('index.html');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  // Service Worker holt die Seite immer zuerst aus dem Netz (network-first)
  await context.route('**/index.html', async r => {
    const res = await r.fetch();
    const body = (await res.text()).replace("const APP_VERSION='", "const APP_VERSION='NEU-");
    await r.fulfill({ response: res, body });
  });
  await page.reload();
  await expect(page.locator('#appVer')).toHaveText(/^NEU-/);
});
