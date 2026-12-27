/* Service Worker. Dateiliste und Version setzt der Build ein (siehe vite.config.ts). */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const PREFIX = 'finale-';
const CACHE = PREFIX + VERSION;
const url = (f) => new URL(f, self.registration.scope).href;

self.addEventListener('install', (e) => {
  // reload umgeht den HTTP-Cache, damit alle Dateien zur selben Version gehören.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(url(f), { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data === 'activate') self.skipWaiting();
  if (e.data === 'status') e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.match(url(f))))).then((r) => e.ports[0].postMessage(r.every(Boolean)), () => e.ports[0].postMessage(false)));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // Nur eigene, vorab bekannte Dateien. Fremde Anfragen laufen unverändert ins Netz und werden nie gespeichert.
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? url('index.html') : u.origin + u.pathname;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key)).then((hit) => hit || fetch(e.request)));
});
