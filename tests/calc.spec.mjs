// Rechentests – erwartete Werte von Hand aus den Regeln in PROMPT.md gerechnet,
// NICHT aus der App abgelesen.
import { test, expect } from '@playwright/test';

import { openApp } from './helpers.mjs';

const ev = (page, code) => page.evaluate(code);
const row = (von, bis, t = 'H', nr = '', kunde = 'Test') => ({ nr, kunde, t, von, bis });
const arbeit = (rows, p = { vm: '15', mi: '60', nm: '' }) => ({ typ: 'arbeit', rows, p, kf: {}, km: {} });

// Beispielwoche Jänner 2026 (Fr 9.1. und Fr 16.1. = kurze Woche laut Jahresübersicht)
const JAN = {
  settings: { fZA: '1.5', fAus: '1.5' },
  days: {
    '2026-01-06': arbeit([row('08:00', '10:00')], {}),              // Feiertag (Hl. Könige) → 200 %, getrennt
    '2026-01-10': arbeit([row('08:00', '12:00')], {}),              // Samstag → Soll 0, alles Überstunden
    '2026-01-11': arbeit([row('08:00', '10:00')], {}),              // Sonntag → 200 %, getrennt
    '2026-01-12': arbeit([row('06:30', '19:00')]),                  // 750−75 = 675, Soll 525 → +150
    '2026-01-13': arbeit([row('07:04', '21:04')]),                  // 840−75 = 765 → +240, davon 64 min nach 20 Uhr
    '2026-01-14': { typ: 'urlaub', rows: [], p: {}, kf: {}, km: {} },
    '2026-01-15': { typ: 'za', rows: [], p: {}, kf: {}, km: {} },   // ZA: Soll 525 vom Konto
  },
  fri: {},
  aus: [{ d: '2026-01-15', h: '1:00' }],
};

test.describe('Soll-Zeiten minutengenau', () => {
  test('kurze, lange Woche und Sonderlösung', async ({ page }) => {
    await openApp(page);
    // kurz: Mo–Do 7:04–17:04 = 600 − 15 − 60 = 525 (8:45), Fr frei → Woche 35:00
    expect(await ev(page, `[5,6,7,8,9].map(d=>soll('2026-01-0'+d))`)).toEqual([525, 0, 525, 525, 0]); // 6.1. Feiertag, 9.1. Fr kurz
    expect(await ev(page, `['2026-01-12','2026-01-13','2026-01-14','2026-01-15','2026-01-16'].reduce((s,k)=>s+soll(k),0)`)).toBe(2100);
    // lang Standard: Mo–Fr je 525 → 43:45 (Fr 13.3. blau)
    expect(await ev(page, `['2026-03-09','2026-03-10','2026-03-11','2026-03-12','2026-03-13'].reduce((s,k)=>s+soll(k),0)`)).toBe(2625);
    // Sonderlösung: Mo–Do 6:30–17:34 = 664 − 75 = 589 (9:49), Fr 6:30–12:04 = 334 − 15 = 319 (5:19) → 44:35
    await ev(page, `S.settings.langModell='sonder'`);
    expect(await ev(page, `soll('2026-03-09')`)).toBe(589);
    expect(await ev(page, `soll('2026-03-13')`)).toBe(319);
    expect(await ev(page, `['2026-03-09','2026-03-10','2026-03-11','2026-03-12','2026-03-13'].reduce((s,k)=>s+soll(k),0)`)).toBe(2675);
    // kurze Woche bleibt auch bei Sonderlösung 7:04–17:04
    expect(await ev(page, `soll('2026-01-12')`)).toBe(525);
    // Wochenende 0
    expect(await ev(page, `soll('2026-01-10')+soll('2026-01-11')`)).toBe(0);
  });

  test('Woche mit Feiertag am Freitag: Mo–Do 7:04–17:04', async ({ page }) => {
    await openApp(page);
    await ev(page, `S.settings.langModell='sonder'`);
    expect(await ev(page, `soll('2026-04-27')`)).toBe(525); // Fr 1.5. Staatsfeiertag
    expect(await ev(page, `soll('2026-05-01')`)).toBe(0);
  });

  test('Feiertag-Freitag-Woche lässt sich auf Sonderlösung stellen (Freitag bleibt violett)', async ({ page }) => {
    await openApp(page, { data: { settings: { langModell: 'sonder' }, fri: { '2026-05-01': 'sonder' } } });
    if (!(await ev(page, `typeof rowSpan==='function'`))) test.skip(true, 'erst in der neuen Version');
    expect(await ev(page, `soll('2026-04-27')`)).toBe(589);
    expect(await ev(page, `friType('2026-05-01')`)).toBe('fei');
    expect(await ev(page, `soll('2026-05-01')`)).toBe(0);
  });
});

test.describe('Feiertage Österreich', () => {
  const fixed = ['01-01', '01-06', '05-01', '08-15', '10-26', '11-01', '12-08', '12-25', '12-26'];
  test('2026', async ({ page }) => {
    await openApp(page);
    const h = await ev(page, `Object.keys(hols(2026)).sort()`);
    const want = [...fixed, '04-06', '05-14', '05-25', '06-04'].map(s => '2026-' + s).sort(); // Ostern 5.4.2026
    expect(h).toEqual(want);
  });
  test('2027', async ({ page }) => {
    await openApp(page);
    const h = await ev(page, `Object.keys(hols(2027)).sort()`);
    const want = [...fixed, '03-29', '05-06', '05-17', '05-27'].map(s => '2027-' + s).sort(); // Ostern 28.3.2027
    expect(h).toEqual(want);
  });
  test('Jahresübersicht 2026: 25 lang, 25 kurz, 2 Feiertage Freitags', async ({ page }) => {
    await openApp(page);
    const c = await ev(page, `(()=>{let L=0,K=0,F=0;for(let d=new Date(2026,0,1);d.getFullYear()===2026;d=addDays(d,1))if(d.getDay()===5){const t=friType(key(d));t==='kurz'?K++:t==='fei'?F++:L++}return[L,K,F]})()`);
    expect(c).toEqual([25, 25, 2]);
  });
});

test.describe('Kalenderwochen (Lohnwoche = ISO-KW)', () => {
  test('Jahreswechsel und KW 53', async ({ page }) => {
    await openApp(page);
    const kw = await ev(page, `['2025-12-29','2026-01-01','2026-12-07','2026-12-28','2027-01-01','2027-01-03','2027-01-04'].map(k=>isoWeek(parseKey(k)))`);
    expect(kw).toEqual([1, 1, 50, 53, 53, 53, 1]);
  });
  test('Arbeitskarte KW 53: „Arbeitskarte für 2026“', async ({ page }) => {
    await openApp(page, { now: '2026-12-30T10:00:00', data: { settings: { name: 'Test Person' } } });
    await ev(page, `wk=parseKey('2026-12-28');buildPrint()`);
    const t = await page.locator('#print').textContent();
    expect(t).toContain('Arbeitskarte für 2026');
    expect(t).toMatch(/Lohnwoche\s*53/);
    expect(t).toContain('28.12.26');
    expect(t).toContain('01.01.27');
  });
});

test.describe('Randfälle', () => {
  test('Sommerzeit: Wochen um 29.3. und 25.10.2026', async ({ page }) => {
    await openApp(page);
    expect(await ev(page, `[key(addDays(parseKey('2026-03-28'),1)),key(addDays(parseKey('2026-03-29'),1)),key(addDays(parseKey('2026-10-25'),1))]`)).toEqual(['2026-03-29', '2026-03-30', '2026-10-26']);
    expect(await ev(page, `[isoWeek(parseKey('2026-03-29')),isoWeek(parseKey('2026-03-30')),isoWeek(parseKey('2026-10-25')),isoWeek(parseKey('2026-10-26'))]`)).toEqual([13, 14, 43, 44]);
    expect(await ev(page, `key(mondayOf(parseKey('2026-03-29')))`)).toBe('2026-03-23');
    // Woche 30.3.–3.4.: Fr 3.4. blau = lang → 5 × 525
    expect(await ev(page, `['2026-03-30','2026-03-31','2026-04-01','2026-04-02','2026-04-03'].reduce((s,k)=>s+soll(k),0)`)).toBe(2625);
    // Arbeit in der Nacht der Zeitumstellung zählt nach Uhr, nicht nach Echtzeit
    expect(await ev(page, `rowMin({von:'01:00',bis:'04:00'})`)).toBe(180);
  });
  test('Feiertag am Wochenende = Feiertag (200 %), nicht Überstunden', async ({ page }) => {
    await openApp(page, { now: '2026-11-03T10:00:00', data: { days: {
      '2026-08-15': arbeit([row('08:00', '12:00')], {}),   // Samstag, Mariä Himmelfahrt
      '2026-11-01': arbeit([row('08:00', '10:00')], {}),   // Sonntag, Allerheiligen
    } } });
    const k = await ev(page, `konto()`);
    expect(k.F).toBe(360);
    expect(k.Su).toBe(0);
    expect(k.W).toBe(0);
    expect(await ev(page, `soll('2026-08-15')+soll('2026-11-01')`)).toBe(0);
  });
  test('Leere und unsinnige Eingaben stürzen nicht ab', async ({ page }) => {
    await openApp(page, { data: { days: { '2026-01-12': arbeit([{ nr: '5', kunde: '', t: 'H', von: '', bis: '' }], { vm: 'abc', mi: '', nm: '' }) } } });
    expect(await ev(page, `dayMin('2026-01-12')`)).toBe(0);
    expect(await ev(page, `[parseH('abc'),parseH(' '),parseH(null)]`)).toEqual([0, 0, 0]);
    expect(await ev(page, `typeof konto().O`)).toBe('number');
  });
});

test.describe('Daten', () => {
  test('Backup mit kaputten/gefährlichen Werten wird bereinigt, gültige bleiben', async ({ page }) => {
    await openApp(page);
    const r = await ev(page, `(()=>{const n=normalize({settings:{fZA:'"><img>',name:'Max'},fri:{'2026-01-09':'x<y','2026-01-16':'lang'},
      days:{'2026-01-05':{typ:'bad',rows:[{nr:'1',kunde:'A',t:'H',von:'7:04',bis:'<b>',extra:'bleibt'}]},'nonsense':{}},aus:[{d:'2026-01-05',h:'1:00'},{d:'x'}]});
      return{fZA:n.settings.fZA,name:n.settings.name,fri:n.fri,typ:n.days['2026-01-05'].typ,row:n.days['2026-01-05'].rows[0],keys:Object.keys(n.days),aus:n.aus.length}})()`);
    expect(r.fZA).toBe('1.5');
    expect(r.name).toBe('Max');
    expect(r.fri).toEqual({ '2026-01-16': 'lang' });
    expect(r.typ).toBe('arbeit');
    expect(r.row).toMatchObject({ nr: '1', kunde: 'A', t: 'H', von: '07:04', bis: '', extra: 'bleibt' });
    expect(r.keys).toEqual(['2026-01-05']);
    expect(r.aus).toBe(1);
  });
  test('Speicherschlüssel bleibt arbeitszeit2026 und altes Format wird gelesen', async ({ page }) => {
    await openApp(page, { data: JAN });
    expect(await ev(page, `KEY`)).toBe('arbeitszeit2026');
    expect(await ev(page, `Object.keys(S.days).filter(k=>dayHas(S.days[k])).length`)).toBe(7);
    expect(await ev(page, `S.settings.mod.kurz.md`)).toEqual({ von: '07:04', bis: '17:04' });
  });
  test('Auftragsliste-Datei mit Firmenzeilen', async ({ page }) => {
    await openApp(page);
    const r = await ev(page, `parseList('\\uFEFF#Firma;MUSTERFIRMA\\r\\n#Zusatz;TISCHLEREI GMBH\\r\\n#km1;muster\\r\\n#unbekannt;x\\r\\n101;Kunde A\\r\\n102\\tKunde B\\r\\n\\r\\n')`);
    expect(r.meta).toEqual({ firma: 'MUSTERFIRMA', firmaZusatz: 'TISCHLEREI GMBH', km1: 'muster' });
    expect(r.auf).toEqual([{ nr: '101', name: 'Kunde A' }, { nr: '102', name: 'Kunde B' }]);
  });
  test('Pausen-Vorschlag nach tatsächlicher Arbeitszeit', async ({ page }) => {
    await openApp(page, { data: { days: { '2026-01-12': arbeit([row('07:04', '17:04')], {}), '2026-01-13': arbeit([row('13:30', '17:04')], {}) } } });
    expect(await ev(page, `pauseSuggest('2026-01-12')`)).toEqual({ vm: 15, mi: 60 });
    expect(await ev(page, `pauseMissing('2026-01-12')`)).toBe(true);
    expect(await ev(page, `pauseMissing('2026-01-13')`)).toBe(false); // erst ab 13:30 – keine Pause nötig
  });
});

test.describe('Ist, Überstunden, Konto', () => {
  test('Eingaben-Parser', async ({ page }) => {
    await openApp(page);
    expect(await ev(page, `[parseH('1,5'),parseH('10:30'),parseH('-0:45'),parseH(''),parseH('2')]`)).toEqual([90, 630, -45, 0, 120]);
  });

  test('Ist pro Tag, Tätigkeit ist Pflicht', async ({ page }) => {
    await openApp(page, { data: { days: { '2026-01-05': arbeit([row('07:04', '17:04')]), '2026-01-07': arbeit([row('07:04', '17:04', '')]) } } });
    expect(await ev(page, `dayMin('2026-01-05')`)).toBe(525);
    expect(await ev(page, `dayMin('2026-01-07')`)).toBe(0); // ohne Tätigkeit zählt nichts
  });

  test('Überstunden 50/100 %, Sonn-/Feiertag getrennt, ZA, Auszahlung', async ({ page }) => {
    await openApp(page, { data: JAN });
    const k = await ev(page, `konto()`);
    expect(k.W).toBe(240 + 150 + 240);    // Sa + Mo + Di
    expect(k.N).toBe(64);                 // 20:00–21:04
    expect(k.F).toBe(120);                // Feiertag getrennt
    expect(k.Su).toBe(120);               // Sonntag getrennt
    expect(k.Z).toBe(525);                // ZA-Tag = Soll
    expect(k.A).toBe(60);                 // Auszahlung 1:00
    // Saldo = 630 − 60 − 525/1,5 = 220 (+3:40)
    expect(k.O).toBe(220);
    // Wert bei 1:1,5: (220−64)·1,5 + 64·2 = 362
    expect(k.valZA).toBe(362);
    expect(k.valAus).toBe(362);
    expect(k.missing).toEqual(['2026-01-07', '2026-01-08']); // Fr 9.1. kurz = frei, heute zählt nicht
  });

  test('ZA 1:1 und Auszahlung 1:1,5', async ({ page }) => {
    await openApp(page, { data: { ...JAN, settings: { fZA: '1', fAus: '1.5' } } });
    const k = await ev(page, `konto()`);
    expect(k.O).toBe(630 - 60 - 525);      // 45
    expect(k.valZA).toBe(45);              // 1:1, keine Zuschläge
    expect(k.valAus).toBe(90);             // alle 45 min liegen nach 20 Uhr → ×2
  });

  test('Arbeit über Mitternacht: 20:00–02:00 = 6 h, alles Nacht (100 %)', async ({ page }) => {
    // Mo 12.1.2026, kurze Woche, Soll 525. Position 1 normal, Position 2 bis 2 Uhr früh.
    await openApp(page, { data: { days: { '2026-01-12': arbeit([row('07:04', '17:04'), row('20:00', '02:00')]) } } });
    expect(await ev(page, `rowMin({von:'20:00',bis:'02:00'})`)).toBe(360);
    expect(await ev(page, `rowMin({von:'22:00',bis:'00:00'})`)).toBe(120);
    expect(await ev(page, `rowMin({von:'17:04',bis:'07:04'})`)).toBe(0);      // Tippfehler → 0 + Warnung
    expect(await ev(page, `rowBad({von:'17:04',bis:'07:04'})`)).toBe(true);
    expect(await ev(page, `dayMin('2026-01-12')`)).toBe(525 + 360);
    const k = await ev(page, `konto()`);
    expect(k.W).toBe(360);
    expect(k.N).toBe(360);
  });

  test('Startsaldo', async ({ page }) => {
    await openApp(page, { data: { ...JAN, settings: { fZA: '1.5', fAus: '1.5', startsaldo: '12:30' } } });
    expect((await ev(page, `konto()`)).O).toBe(220 + 750);
  });
});

// Testfall vom 14.12.2026: Freitag 7:00–17:49 → 10:49 brutto − 75 min Pause = 9:34 netto (von Hand gerechnet)
test.describe('Testfall Freitag 7:00–17:49', () => {
  test('langer Freitag (27.11.26): Ist 9:34, Soll 8:45, +0:49 – in Tag, Woche, Monat und Konto', async ({ page }) => {
    await openApp(page, { now: '2026-11-27T18:00:00' });
    await ev(page, () => { S.days['2026-11-27'] = { typ: 'arbeit', rows: [{ nr: '900', kunde: 'Test', t: 'H', von: '07:00', bis: '17:49' }], p: { vm: '15', mi: '60', nm: '' }, kf: {}, km: {} }; save(); });
    expect(await ev(page, () => [fmt(dayMin('2026-11-27')), fmt(soll('2026-11-27'))])).toEqual(['9:34', '8:45']);
    await page.click('#bnav [data-v=day]');
    await expect(page.locator('#tot')).toContainText('9:34');
    await expect(page.locator('#tot')).toContainText('+0:49');
    await page.click('#bnav [data-v=week]');
    await expect(page.locator('#wkSum')).toContainText('9:34');     // Woche: Soll 5 × 8:45 = 43:45 → −34:11
    await expect(page.locator('#wkSum')).toContainText('43:45');
    await expect(page.locator('#wkSum')).toContainText('−34:11');
    await page.click('#bnav [data-v=mon]');
    await expect(page.locator('#v-mon .stat').first()).toContainText('+0:49');
    await expect(page.locator('#hdrSaldo')).toContainText('+0:49');
  });
  test('neue Position schlägt 7:00 vor (Soll bleibt 7:04), auch am freien Freitag', async ({ page }) => {
    await openApp(page, { now: '2026-11-27T18:00:00' });
    await page.click('#bnav [data-v=day]');
    await expect(page.locator('[data-a=std]')).toContainText('Ganzer Tag 7:00 – 17:04');
    await page.click('[data-a=add]');
    await expect(page.locator('#von0')).toHaveValue('07:00');
    expect(await ev(page, () => fmt(soll('2026-11-27')))).toBe('8:45');
    await page.click('#edDone');
    await ev(page, () => { cur = '2026-12-11'; renderDay(); });   // kurze Woche: Freitag frei
    await page.click('[data-a=add]');
    await expect(page.locator('#von0')).toHaveValue('07:00');
  });
});
