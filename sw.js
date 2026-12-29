// Built by release.mjs. Do not edit by hand.
const V = 'app-39ec9e4253', TILES = 'tiles-1', FILES = ["./","css/app.css","data/places.json","data/world.json","fonts/b612-400.woff2","fonts/b612-700.woff2","fonts/barlow-condensed-500.woff2","fonts/barlow-condensed-600.woff2","fonts/barlow-condensed-700.woff2","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable.png","index.html","js/app.js","js/i18n.js","js/map.js","js/places.js","js/scenes.js","js/share.js","js/stamps.js","js/store.js","js/util.js","manifest.webmanifest","vendor/maplibre-gl.css","vendor/maplibre-gl.js","vendor/topojson-client.min.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V && n !== TILES).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) return e.respondWith(caches.match(e.request, { ignoreSearch: true, cacheName: V }).then(r => r || fetch(e.request)));
  if (u.hostname === 'tiles.openfreemap.org') e.respondWith(tile(e.request, u)); // keep map areas already seen
});
async function tile(req, u) {
  const c = await caches.open(TILES), hit = await c.match(req), fresh = !u.pathname.endsWith('.pbf');
  if (hit && !fresh) return hit;
  try { const r = await fetch(req); if (r.ok) { c.put(req, r.clone()); if (Math.random() < .05) trim(c); } return r; } catch (e) { if (hit) return hit; throw e; }
}
async function trim(c) { const k = await c.keys(); if (k.length > 900) await Promise.all(k.slice(0, k.length - 750).map(x => c.delete(x))); }
