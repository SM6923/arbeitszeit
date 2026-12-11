/* Service Worker der Arbeitszeit-App
   - Die App startet auch ohne Internet (aus dem Zwischenspeicher).
   - Mit Internet wird die Seite IMMER zuerst frisch geladen → Updates kommen beim nächsten Öffnen an.
   - Es werden keine Einträge übertragen: die liegen nur im Speicher des Handys (localStorage). */
const CACHE = 'arbeitszeit-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/** Netz zuerst (max. 4 s), sonst Zwischenspeicher */
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    const res = await fetch(req, { cache: 'no-store', signal: ctl.signal });
    clearTimeout(t);
    if (res.ok) await cache.put(req.mode === 'navigate' ? './index.html' : req, res.clone());
    return res;
  } catch (err) {
    return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html')) || Response.error();
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(networkFirst(req));
});
