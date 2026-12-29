/* Service Worker. Dateiliste und Version setzt der Build ein (siehe vite.config.ts). */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const VOICE = __VOICE__;
const VOICE_CACHE = 'margot-stimme';
const PREFIX = 'finale-';
const CACHE = PREFIX + VERSION;
const url = (f) => new URL(f, self.registration.scope).href;

async function dropOldVoice() {
  const c = await caches.open(VOICE_CACHE), keep = new Set(VOICE.map(url));
  await Promise.all((await c.keys()).filter((r) => !keep.has(r.url)).map((r) => c.delete(r)));
}
/** Lädt fehlende Aufnahmen nacheinander nach. Scheitert das, bleibt die App ohne sie vollständig nutzbar. */
async function loadVoice() {
  const c = await caches.open(VOICE_CACHE);
  for (const f of VOICE) if (!(await c.match(url(f)))) await c.add(url(f));
  return true;
}

self.addEventListener('install', (e) => {
  // reload umgeht den HTTP-Cache, damit alle Dateien zur selben Version gehören.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(url(f), { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(dropOldVoice).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data === 'activate') self.skipWaiting();
  if (e.data === 'status') e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.match(url(f))))).then((r) => e.ports[0].postMessage(r.every(Boolean)), () => e.ports[0].postMessage(false)));
});
self.addEventListener('message', (e) => {
  if (e.data === 'voice') e.waitUntil(loadVoice().then((ok) => e.ports[0].postMessage(ok), () => e.ports[0].postMessage(false)));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // Nur eigene, vorab bekannte Dateien. Fremde Anfragen laufen unverändert ins Netz und werden nie gespeichert.
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  if (VOICE.some((f) => url(f) === u.href)) {
    e.respondWith(caches.open(VOICE_CACHE).then(async (c) => {
      const hit = await c.match(u.href);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(c.put(u.href, r.clone()).catch(() => undefined));
      return r;
    }));
    return;
  }
  const key = e.request.mode === 'navigate' ? url('index.html') : u.origin + u.pathname;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key)).then((hit) => hit || fetch(e.request)));
});
