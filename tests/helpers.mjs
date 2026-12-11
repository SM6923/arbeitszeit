// Gemeinsame Hilfen für die Tests
export const APP = process.env.APP || 'index.html';
const KEY = 'arbeitszeit2026';

/** App mit fester Uhrzeit und vorbelegten Daten öffnen. */
export async function openApp(page, { now = '2026-01-16T10:00:00', data = null } = {}) {
  await page.clock.setFixedTime(new Date(now));
  if (data) await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(data)]);
  await page.goto(APP);
}
