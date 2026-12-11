// Arbeitskarte als PDF (A4) erzeugen und prüfen – nur erfundene Daten
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.mjs';

const row = (von, bis, t, nr, kunde) => ({ nr, kunde, t, von, bis });
const DATA = {
  settings: { name: 'Muster Max', karte: '42', firma: 'MUSTERFIRMA', firmaZusatz: 'TISCHLEREI GMBH', km1: 'Muster', km2: 'Beispiel' },
  days: {
    '2026-12-07': { typ: 'arbeit', rows: [row('06:30', '10:00', 'H', '101', 'Huber Küche'), row('10:00', '16:30', 'H', '', 'Gasthof Alpenblick'), row('16:30', '17:04', 'M', '900', 'Werkstatt')], p: { vm: '15', mi: '60' }, kf: { p5: true }, km: { sw: '24' } },
    '2026-12-08': { typ: 'arbeit', rows: [row('08:00', '11:00', 'Mo', '205', 'Bauer Stiege')], p: {}, kf: {}, km: {} },
    '2026-12-09': { typ: 'arbeit', rows: [row('06:30', '15:00', 'H', '', 'Gasthof Alpenblick')], p: { vm: '15' }, kf: {}, km: {} },
    '2026-12-10': { typ: 'urlaub', rows: [], p: {}, kf: {}, km: {} },
    '2026-12-12': { typ: 'arbeit', rows: [row('08:00', '12:00', 'M', '900', 'Werkstatt')], p: {}, kf: {}, km: {} },
  },
};

test('Arbeitskarte Lohnwoche 50 als A4-PDF', async ({ page }) => {
  await openApp(page, { now: '2026-12-12T15:00:00', data: DATA });
  await page.addInitScript(() => localStorage.setItem('az-install-ok', '1'));
  await page.click('#bnav [data-v=week]');
  await page.evaluate(() => { window.print = () => { window.__printed = true; }; });
  await page.click('#btnPrint');
  await expect.poll(() => page.evaluate(() => window.__printed)).toBe(true);
  const t = await page.locator('#print').textContent();
  for (const s of ['Arbeitskarte für 2026', 'Muster Max', '42', 'MUSTERFIRMA', '07.12.26', '11.12.26', 'Huber Küche', 'Urlaub', 'Muster', 'Beispiel']) expect(t).toContain(s);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: 'screens/arbeitskarte-kw50.pdf', format: 'A4', preferCSSPageSize: true, printBackground: true });
  // Eine Seite? Tabelle darf nicht über A4 (297 mm − 2×9 mm Rand) hinausgehen
  const h = await page.evaluate(() => document.querySelector('#print table').getBoundingClientRect().height / 96 * 25.4);
  expect(h).toBeLessThanOrEqual(279);
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.screenshot({ path: 'screens/arbeitskarte-kw50.png', fullPage: true });
});

test('Arbeitskarte auch im dunklen Design schwarz auf weiß', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openApp(page, { now: '2026-12-12T15:00:00', data: DATA });
  await page.click('#bnav [data-v=week]');
  await page.evaluate(() => { window.print = () => {}; });
  await page.click('#btnPrint');
  await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
  const c = await page.evaluate(() => ({ td: getComputedStyle(document.querySelector('#print td')).color, body: getComputedStyle(document.body).backgroundColor, blob: getComputedStyle(document.body, '::before').display }));
  expect(c).toEqual({ td: 'rgb(0, 0, 0)', body: 'rgb(255, 255, 255)', blob: 'none' });
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.screenshot({ path: 'screens/arbeitskarte-kw50-dunkel.png', fullPage: true });
});
