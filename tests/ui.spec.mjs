// Oberflächen-Tests: alle Ansichten auf iPhone (WebKit) und Samsung (Chromium), hoch und quer.
// Nur erfundene Testdaten – keine echten Namen oder Aufträge.
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.mjs';

const SHOTS = 'screens';
const row = (von, bis, t = 'H', nr = '', kunde = '') => ({ nr, kunde, t, von, bis });
const DATA = {
  settings: { name: 'Muster Max', karte: '42', firma: 'MUSTERFIRMA', firmaZusatz: 'TISCHLEREI GMBH', gruppe: 'BEISPIEL GRUPPE', slogan: 'messen - bauen - montieren', km1: 'musterfirma gmbh', km2: 'Beispielgruppe',
    auf: '101;Huber Küche\n102;Gasthof Alpenblick\n205;Bauer Stiege\n900;Werkstatt intern' },
  days: {
    '2026-12-07': { typ: 'arbeit', rows: [row('06:30', '10:00', 'H', '101', 'Huber Küche'), row('10:00', '16:30', 'Mo', '102', 'Gasthof Alpenblick'), row('16:30', '17:04', 'M', '900', 'Werkstatt intern')], p: { vm: '15', mi: '60', nm: '' }, kf: {}, km: { sw: '24', kp: '', pr: '' } },
    '2026-12-08': { typ: 'arbeit', rows: [row('08:00', '11:00', 'H', '205', 'Bauer Stiege')], p: {}, kf: {}, km: {} },
    '2026-12-09': { typ: 'arbeit', rows: [row('07:04', '17:04', '', '205', 'Bauer Stiege')], p: { vm: '15', mi: '60', nm: '' }, kf: {}, km: {} },
    '2026-12-10': { typ: 'urlaub', rows: [], p: {}, kf: {}, km: {} },
  },
  fri: {}, aus: [{ d: '2026-11-30', h: '4:00' }],
};
const NOW = '2026-12-11T09:30:00'; // Freitag 11.12.2026 (kurz)

async function noOverlapNoScroll(page, where) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = { hscroll: document.documentElement.scrollWidth > vw + 1, overlaps: [], small: [] };
    const vis = el => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && !el.closest('[hidden]') && el.offsetParent !== null; };
    // Beschriftung darf ihr Feld nicht überlappen; Felder in einer Zeile nicht einander
    document.querySelectorAll('.view.on .f').forEach(f => {
      const lab = f.querySelector(':scope>label'), inp = f.querySelector(':scope>input,:scope>select,:scope>textarea');
      if (lab && inp && vis(lab) && vis(inp)) { const a = lab.getBoundingClientRect(), b = inp.getBoundingClientRect(); if (a.bottom > b.top + 0.5) out.overlaps.push(lab.textContent + ' ↔ Feld'); if (a.right > b.right + 1 && a.width > b.width + 1) out.overlaps.push(lab.textContent + ' breiter als Feld'); }
    });
    const ctrls = [...document.querySelectorAll('.view.on input:not([type=file]),.view.on select,.view.on textarea,.view.on button')].filter(vis);
    for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) {
      const a = ctrls[i].getBoundingClientRect(), b = ctrls[j].getBoundingClientRect();
      if (ctrls[i].contains(ctrls[j]) || ctrls[j].contains(ctrls[i])) continue;
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 1 && oy > 1) out.overlaps.push((ctrls[i].id || ctrls[i].textContent.trim().slice(0, 20)) + ' ↔ ' + (ctrls[j].id || ctrls[j].textContent.trim().slice(0, 20)));
    }
    // Inhalt von Feldern darf nicht über den Rand laufen (iOS-Uhrzeit-Problem)
    ctrls.filter(c => c.matches('input[type=time],input[type=date],select')).forEach(c => { if (c.scrollWidth > c.clientWidth + 2) out.overlaps.push((c.id || c.type) + ' Inhalt läuft über'); });
    document.querySelectorAll('.view.on label,.view.on .lb,.view.on .h2').forEach(l => { if (vis(l) && l.scrollWidth > l.clientWidth + 1) out.overlaps.push('Beschriftung abgeschnitten: ' + l.textContent.trim()); });
    ctrls.filter(c => c.matches('button')).forEach(c => { const b = c.getBoundingClientRect(); if (b.height < 40 || b.width < 40) out.small.push((c.getAttribute('aria-label') || c.textContent.trim()).slice(0, 25) + ` ${Math.round(b.width)}×${Math.round(b.height)}`); });
    return out;
  });
  expect.soft(r.hscroll, `${where}: waagrechtes Scrollen`).toBe(false);
  expect.soft(r.overlaps, `${where}: Überlappungen`).toEqual([]);
  expect.soft(r.small, `${where}: zu kleine Tipp-Flächen`).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('az-install-ok', '1'));
});

test('Tag: Startbildschirm = heute, Eingabe, Pflicht-Tätigkeit', async ({ page }, info) => {
  await openApp(page, { now: NOW, data: DATA });
  await expect(page.locator('.today-pill')).toBeVisible();
  await expect(page.locator('#dayWrap .big')).toHaveText('Freitag, 11. Dezember');
  await expect(page.locator('.ent')).toHaveCount(1); // startet mit 1 Position
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-1-tag-leer.png`, fullPage: true });
  await noOverlapNoScroll(page, 'Tag leer');

  // Auftrag 101 eintippen → Kunde erscheint; Schnellzeiten; Tätigkeit fehlt → gesperrt
  await page.fill('#nr0', '101');
  await expect(page.locator('#kd0')).toHaveValue('Huber Küche');
  await page.click('[data-a=tv][data-v="06:30"]');
  await page.fill('#bis0', '12:00');
  await expect(page.locator('#row0')).toHaveClass(/need/);
  page.once('dialog', d => d.accept());
  await page.click('[data-a=add]');           // gesperrt: Tätigkeit fehlt
  await expect(page.locator('.ent')).toHaveCount(1);
  await page.click('#row0 [data-a=t][data-v=M]');
  await expect(page.locator('#row0')).not.toHaveClass(/need/);
  await page.click('[data-a=add]');
  await expect(page.locator('.ent')).toHaveCount(2);
  await expect(page.locator('#von1')).toHaveValue('12:00'); // bis → von der nächsten
  await page.fill('#bis1', '17:04');
  await page.click('#row1 [data-a=t][data-v=Mo]');
  await expect(page.locator('#pWarn .msg')).toBeVisible(); // Pause fehlt?
  await page.click('[data-a=pauto]');
  await expect(page.locator('#p-vm')).toHaveValue('15');
  await expect(page.locator('#p-mi')).toHaveValue('60');
  // 6:30–17:04 = 634 − 75 = 559 = 9:19
  await expect(page.locator('#tot b').first()).toHaveText('9:19');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-2-tag-ausgefuellt.png`, fullPage: true });
  await noOverlapNoScroll(page, 'Tag ausgefüllt');

  // Auswahlliste
  await page.click('#row1 [data-a=pick]');
  await expect(page.locator('#pick')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-3-auftrag-waehlen.png` });
  await page.click('#pkList [data-l="2"]');
  await expect(page.locator('#kd1')).toHaveValue('Bauer Stiege');
});

test('Woche, Jahr, Konto, Optionen', async ({ page }, info) => {
  await openApp(page, { now: NOW, data: DATA });
  await page.click('#bnav [data-v=week]');
  await expect(page.locator('#wkTitle')).toHaveText('Lohnwoche 50');
  await expect(page.locator('#wkDays')).toContainText('Tätigkeit fehlt');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-4-woche.png`, fullPage: true });
  await noOverlapNoScroll(page, 'Woche');

  await page.click('#bnav [data-v=cal]');
  await page.waitForTimeout(200);
  await expect(page.locator('#legend')).toContainText('25 x lange Arbeitswoche');
  await expect(page.locator('#legend')).toContainText('13 Feiertage (2 am Freitag)');
  // alle Feiertage violett – egal ob Mo–Do, Freitag oder Wochenende
  const holBg = await page.evaluate(() => {
    const v = getComputedStyle(document.querySelector('.c.fr-fei')).backgroundColor;
    const cells = [...document.querySelectorAll('#year .c')].filter(c => hol(c.dataset.k));
    return { v, n: cells.length, off: cells.filter(c => getComputedStyle(c).backgroundColor !== v).map(c => c.dataset.k) };
  });
  expect(holBg.n).toBeGreaterThanOrEqual(13);
  expect(holBg.off).toEqual([]);
  // Jahresblatt passt in die Breite (und quer auch in die Höhe)
  const fit = await page.evaluate(() => { const r = document.querySelector('#paper').getBoundingClientRect(); return { r: r.right, b: r.bottom, vw: innerWidth, vh: innerHeight }; });
  expect(fit.r).toBeLessThanOrEqual(fit.vw + 1);
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-5-jahr.png` });
  await page.click('#paper', { position: { x: 60, y: 60 } });
  await expect(page.locator('#zoom')).toBeVisible();
  await page.click('#zIn');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-6-jahr-vollbild.png` });
  await page.click('#zClose');
  await expect(page.locator('#zoom')).toBeHidden();

  await page.click('#bnav [data-v=konto]');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-7-konto.png`, fullPage: true });
  await noOverlapNoScroll(page, 'Konto');

  await page.click('#bnav [data-v=set]');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-8-optionen.png`, fullPage: true });
  await noOverlapNoScroll(page, 'Optionen');
});

test('Zurück-Taste schließt Vollbild und Auswahl', async ({ page }) => {
  await openApp(page, { now: NOW, data: DATA });
  await page.click('#row0 [data-a=pick]');
  await expect(page.locator('#pick')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#pick')).toBeHidden();
  await expect(page.locator('#dayWrap')).toBeVisible();
});

test('Nach Mitternacht springt „Heute“ weiter', async ({ page }) => {
  await openApp(page, { now: '2026-12-10T23:59:30', data: { days: {} } });
  await expect(page.locator('#dayWrap .big')).toHaveText('Donnerstag, 10. Dezember');
  await page.clock.setFixedTime(new Date('2026-12-11T00:01:00'));
  await page.evaluate(() => refreshToday());
  await expect(page.locator('#dayWrap .big')).toHaveText('Freitag, 11. Dezember');
});

test('Drucken gesperrt, solange eine Tätigkeit fehlt', async ({ page }) => {
  await openApp(page, { now: NOW, data: DATA });
  await page.click('#bnav [data-v=week]');
  let msg = '';
  page.once('dialog', d => { msg = d.message(); d.accept(); });
  await page.click('#btnPrint');
  expect(msg).toContain('fehlt noch die Tätigkeit');
  await expect(page.locator('#v-day')).toBeVisible();
  await expect(page.locator('#dayWrap .big')).toHaveText('Mittwoch, 9. Dezember');
});

test('Backup (altes Format) und Auftragsliste über die Datei-Auswahl laden', async ({ page }) => {
  await openApp(page, { now: NOW });
  await page.click('#bnav [data-v=set]');
  // altes Format wie aus dem Prototyp: ohne neue Felder
  const old = { settings: { name: 'Alt Format', fZA: '1.5', fAus: '1.5', langModell: 'lang', mod: { kurz: { md: { von: '07:00', bis: '17:04' } } } },
    days: { '2026-12-07': { typ: 'arbeit', rows: [{ nr: '7', kunde: 'Test', t: 'H', von: '07:04', bis: '17:04' }], p: { vm: '15', mi: '60', nm: '' }, kf: { p5: false, a: false, b: false }, km: { sw: '', kp: '', pr: '' } } }, fri: {}, aus: [] };
  page.on('dialog', d => d.accept());
  await page.setInputFiles('#fileImport', { name: 'Arbeitszeit-Backup-2026-12-07.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
  await expect(page.locator('#sName')).toHaveValue('Alt Format');
  expect(await page.evaluate(() => [dayMin('2026-12-07'), S.settings.mod.kurz.md.von, JSON.parse(localStorage.getItem('arbeitszeit2026')).days['2026-12-07'].rows[0].nr])).toEqual([525, '07:04', '7']);
  // Auftragsliste mit Firmenzeilen
  const list = '\uFEFF#Firma;MUSTERFIRMA\r\n#Zusatz;TISCHLEREI GMBH\r\n#km1;musterfirma gmbh\r\n301;Neukunde Eins\r\n302;Neukunde Zwei\r\n';
  await page.setInputFiles('#fileAuf', { name: 'Auftragsliste.txt', mimeType: 'text/plain', buffer: Buffer.from(list, 'utf8') });
  await expect(page.locator('#sFirma')).toHaveValue('MUSTERFIRMA');
  await expect(page.locator('#sAuf')).toHaveValue(/301;Neukunde Eins/);
  await expect(page.locator('#sAuf')).not.toHaveValue(/#Firma/);
});
