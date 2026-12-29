// Run "node release.mjs" after changing any file. It rebuilds sw.js so phones fetch the new version.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
const files = [], skip = /^(\.|sw\.js|release\.mjs|README|\.nojekyll)|LICENSE/;
(function walk(d) { for (const f of readdirSync(d || '.').sort()) { const p = d + f; if (skip.test(f)) continue; statSync(p).isDirectory() ? walk(p + '/') : files.push(p); } })('');
const h = createHash('sha256'); files.forEach(f => h.update(f).update(readFileSync(f)));
writeFileSync('sw.js', `// Built by release.mjs. Do not edit by hand.
const V = 'app-${h.digest('hex').slice(0, 10)}', TILES = 'tiles-1', FILES = ${JSON.stringify(['./', ...files])};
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
`);
console.log(files.length, 'files');
