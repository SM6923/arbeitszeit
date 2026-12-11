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
  // Zahlen und Texte in allen Eingabefeldern mittig
  const notCentered = await page.evaluate(() => [...document.querySelectorAll('#dayWrap input')].filter(i => getComputedStyle(i).textAlign !== 'center').map(i => i.id));
  expect(notCentered).toEqual([]);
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
  await expect(page.locator('#legend')).toContainText('25 × lange Woche');
  await expect(page.locator('#legend')).toContainText('25 × kurze Woche');
  await expect(page.locator('#legend')).toContainText('13 Feiertage');
  await expect(page.locator('#calSub')).toContainText('2 Feiertag');
  await expect(page.locator('#paper .brand')).toHaveCount(0); // grüner Firmenblock + schwarzer Balken entfernt
  expect(await page.locator('#year .c').count()).toBe(365);  // nur das Jahr selbst, kein Vorjahres-Dezember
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
  // Tag im Vollbild antippen: bleibt im Vollbild, zeigt nur Details
  await page.waitForTimeout(400);
  await page.locator('#year .c[data-k="2026-12-07"]').scrollIntoViewIfNeeded();
  await page.click('#year .c[data-k="2026-12-07"]');
  await expect(page.locator('#zoom')).toBeVisible();
  await expect(page.locator('#zInfo')).toBeVisible();
  await expect(page.locator('#zInfo')).toContainText('Montag, 7. Dezember');
  await expect(page.locator('#zInfo')).toContainText('9:19 h gearbeitet');
  await page.click('#year .c[data-k="2026-12-08"]');   // nochmal tippen: immer noch Vollbild
  await expect(page.locator('#zoom')).toBeVisible();
  await expect(page.locator('#zInfo')).toContainText('Dienstag, 8. Dezember');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-6-jahr-vollbild.png` });
  await page.click('#zClose');
  await expect(page.locator('#zoom')).toBeHidden();
  // "Tag öffnen" führt zur Tagesansicht
  await page.click('#paper', { position: { x: 60, y: 60 } });
  await page.waitForTimeout(400);
  await page.locator('#year .c[data-k="2026-12-08"]').scrollIntoViewIfNeeded();
  await page.click('#year .c[data-k="2026-12-08"]');
  await page.click('#zOpen');
  await expect(page.locator('#zoom')).toBeHidden();
  await expect(page.locator('#dayWrap .big')).toHaveText('Dienstag, 8. Dezember');

  await page.click('#bnav [data-v=mon]');
  await expect(page.locator('#moTitle')).toHaveText('Dezember 2026');
  // wie das Konto: Ist 7.12. 9:19 + 10.12. Urlaub 8:45 = 18:04 (8.12. Feiertag extra, 9.12. ohne Tätigkeit zählt nicht)
  await expect(page.locator('#moBody .stat b').first()).toHaveText('18:04');
  await expect(page.locator('#moBody .stat b').nth(1)).toHaveText('26:15');  // Soll 7., 9., 10.12.
  await expect(page.locator('#moBody .stat b').nth(2)).toHaveText('−8:11');  // = „Gearbeitet“ im Konto
  expect(await page.evaluate(() => konto().W)).toBe(-491);
  await expect(page.locator('#moBody')).toContainText('1 Tag ohne Tätigkeit');
  await expect(page.locator('#moBody')).toContainText('Aufträge (4)');
  await expect(page.locator('#moBody')).toContainText('Bauer Stiege');
  await expect(page.locator('#moBody')).toContainText('Urlaub (Tage)');
  await expect(page.locator('#moBody')).toContainText('Kilometer musterfirma gmbh');
  const tat = await page.evaluate(() => { const o = monthData(2026, 11); return Math.round(o.byT.M + o.byT.H + o.byT.Mo); });
  expect(tat).toBe(559 + 180); // Summe Tätigkeiten = gearbeitete Stunden (Pause anteilig abgezogen)
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-4b-monat.png`, fullPage: true });
  await noOverlapNoScroll(page, 'Monat');
  await page.click('#moPrev');
  await expect(page.locator('#moTitle')).toHaveText('November 2026');

  await page.click('#bnav [data-v=konto]');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-7-konto.png`, fullPage: true });
  await noOverlapNoScroll(page, 'Konto');

  await page.click('#btnSet');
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
  await page.click('#btnSet');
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

// ---------- Stoppuhr ----------
const at = t => new Date('2026-12-14T' + t + ':00'); // Montag 14.12.2026, kurze Woche, Soll 7:04–17:04
const dayRows = (page, k = '2026-12-14') => page.evaluate(k => { const d = S.days[k]; return { rows: (d ? d.rows : []).filter(rowHas).map(r => [r.t, r.von, r.bis, r.nr]), p: d ? [d.p.vm, d.p.mi, d.p.nm] : [], min: dayMin(k), U, stored: localStorage.getItem('az-uhr') }; }, k);

test('Stoppuhr: ganzer Tag mit Auftrag, Pausen, Wechsel, Neuladen', async ({ page }, info) => {
  await openApp(page, { now: '2026-12-14T06:58:00', data: DATA });
  await expect(page.locator('#uhr')).toBeVisible();
  await page.click('#uhr [data-u=start][data-v=Mo]');
  await expect(page.locator('#pick')).toBeVisible();
  await expect(page.locator('#pkTitle')).toHaveText('Auftrag für Montage');
  await page.click('#pkList [data-l="2"]');                       // 205 Bauer Stiege
  await expect(page.locator('#pick')).toBeHidden();
  await expect(page.locator('#uhr')).toContainText('Läuft');
  await expect(page.locator('#uhr')).toContainText('205 Bauer Stiege');
  await expect(page.locator('#uhr')).toContainText('seit 6:58');
  await expect(page.locator('.ent:not(.runrow)')).toHaveCount(0);  // leere Vorlage weg, laufende Zeile sichtbar
  await expect(page.locator('.runrow')).toBeVisible();
  await page.clock.setFixedTime(at('08:12'));
  await page.waitForTimeout(1100);
  await expect(page.locator('#uClock')).toHaveText('1:14:00');
  await expect(page.locator('#tot b').first()).toHaveText('1:14');   // Ist läuft mit
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-9-stoppuhr.png`, fullPage: true });
  await noOverlapNoScroll(page, 'Stoppuhr läuft');

  // Ansicht wechseln und neu laden: nichts geht verloren
  await page.click('#bnav [data-v=week]');
  await expect(page.locator('#bnav [data-v=day]')).toHaveClass(/run/);
  await page.reload();
  await expect(page.locator('#uhr')).toContainText('Montage');

  await page.clock.setFixedTime(at('09:00'));
  await page.click('#uhr [data-u=pause]');
  await expect(page.locator('#uhr')).toContainText('Pause seit 9:00');
  await page.clock.setFixedTime(at('09:15'));
  await page.click('#uhr [data-u=resume]');
  await expect(page.locator('#p-vm')).toHaveValue('15');

  await page.clock.setFixedTime(at('12:00'));
  await page.click('#uhr [data-u=start][data-v=H]');               // Wechsel → Montage-Zeile wird geschrieben
  await expect(page.locator('#pkKeep')).toContainText('205 Bauer Stiege');
  await page.click('#pkKeep');
  await page.click('#uhr [data-u=pause]');
  await page.clock.setFixedTime(at('13:00'));
  await page.click('#uhr [data-u=resume]');
  await expect(page.locator('#p-mi')).toHaveValue('60');
  await page.clock.setFixedTime(at('17:10'));
  await page.click('#uhr [data-u=stop]');
  await expect(page.locator('#toast')).toContainText('Handwerkst. bis 17:10');
  const r = await dayRows(page);
  expect(r.rows).toEqual([['Mo', '06:58', '12:00', '205'], ['H', '12:00', '17:10', '205']]);
  expect(r.p).toEqual(['15', '60', '']);
  expect(r.min).toBe(302 + 310 - 75);
  expect(r.U).toBeNull();
  expect(r.stored).toBeNull();
  await expect(page.locator('#tot b').first()).toHaveText('8:57');
  // langer Tag: 10:05:00 passt auch aufs schmalste Handy
  await page.clock.setFixedTime(at('17:20'));
  await page.evaluate(() => { U = { k: todayK, t: 'M', nr: '', kunde: '', at: Date.now() - (10 * 60 + 5) * 6e4, ps: null }; saveU(); uRefresh(); });
  await expect(page.locator('#uClock')).toHaveText('10:05:00');
  expect(await page.evaluate(() => { const c = document.querySelector('#uClock'); return c.scrollWidth <= c.clientWidth; })).toBe(true);
  // Ist zählt die laufende Zeit schon mit
  await expect(page.locator('#tot b').first()).not.toHaveText('8:57');
});

test('Stoppuhr vergessen: am nächsten Tag wird nach dem Ende gefragt', async ({ page }) => {
  await openApp(page, { now: '2026-12-14T16:00:00', data: DATA });
  await page.click('#uhr [data-u=start][data-v=H]');
  await expect(page.locator('#pkKeep')).toHaveText('Ohne Auftrag – später eintragen');
  await page.click('#pkKeep');
  await page.clock.setFixedTime(at('16:30').getTime() + 864e5 - 9.5 * 36e5); // Di 15.12. 07:00
  await page.evaluate(() => refreshToday());
  await expect(page.locator('#uAsk')).toBeVisible();
  await expect(page.locator('#uaBis')).toHaveValue('17:04');       // Vorschlag = Planende
  await page.fill('#uaBis', '15:00');
  await page.click('#uaOk');
  await expect(page.locator('#uaErr')).toBeVisible();              // vor dem Beginn → abgelehnt
  await page.fill('#uaBis', '17:30');
  await page.click('#uaOk');
  await expect(page.locator('#uAsk')).toBeHidden();
  const r = await dayRows(page);
  expect(r.rows).toEqual([['H', '16:00', '17:30', '']]);
  expect(r.U).toBeNull();
  await expect(page.locator('#dayWrap .big')).toHaveText('Dienstag, 15. Dezember');
});

test('Schnellstart vom App-Symbol: ?start und ?stop', async ({ page }) => {
  await page.clock.setFixedTime(at('07:04'));
  await page.goto('index.html?start=H');
  expect(page.url()).not.toContain('start');                        // Adresse sofort bereinigt
  await expect(page.locator('#pkTitle')).toHaveText('Auftrag für Handwerkst.');
  await expect(page.locator('#toast')).toContainText('Stoppuhr läuft: Handwerkst.');
  await page.click('#pkKeep');
  await page.reload();                                               // Neu laden startet nicht nochmal
  expect(await page.evaluate(() => U.at)).toBe(at('07:04').getTime());
  await page.goto('index.html?start=xyz');                           // unbekannte Werte: nichts passiert
  expect(await page.evaluate(() => U.t)).toBe('H');
  await page.clock.setFixedTime(at('08:00'));
  await page.goto('index.html?stop=1');
  await expect(page.locator('#toast')).toContainText('Handwerkst. bis 8:00');
  const r = await dayRows(page);
  expect(r.rows).toEqual([['H', '07:04', '08:00', '']]);
  await page.click('#toastB');                                       // Rückgängig
  expect(await page.evaluate(() => U && U.t)).toBe('H');
  expect((await dayRows(page)).rows).toEqual([]);
});

test('Dunkles Design: alle Ansichten lesbar, nichts überlappt', async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openApp(page, { now: '2026-12-14T08:12:00', data: DATA });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(6, 8, 11)');
  await page.evaluate(() => { U = { k: todayK, t: 'Mo', nr: '205', kunde: 'Bauer Stiege', at: Date.now() - 74 * 6e4, ps: null }; saveU(); uRefresh(); });
  await expect(page.locator('#uClock')).toHaveText('1:14:00');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-d1-tag.png`, fullPage: true });
  await noOverlapNoScroll(page, 'dunkel Tag');
  // Jahresblatt bleibt hell wie Papier
  for (const [v, n] of [['week', 'd2-woche'], ['mon', 'd3-monat'], ['cal', 'd4-jahr'], ['konto', 'd5-konto']]) {
    await page.click(`#bnav [data-v=${v}]`);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${info.project.name}-${n}.png`, fullPage: v !== 'cal' });
    if (v !== 'cal') await noOverlapNoScroll(page, 'dunkel ' + v);
  }
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#paper')).backgroundColor)).toBe('rgb(255, 255, 255)');
  await page.click('#btnSet');
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-d6-optionen.png`, fullPage: true });
  await noOverlapNoScroll(page, 'dunkel Optionen');
  await page.click('#bnav [data-v=day]');
  await page.click('#uhr [data-u=auf]');
  await expect(page.locator('#pick')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-d7-auswahl.png` });
});
