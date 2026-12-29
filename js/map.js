// The world map. Coastlines ship with the app, so it works offline; streets load on top when online.
import { esc, calm } from './util.js';
import { lang } from './i18n.js';
import { loadWorld, script, arc, placeName, countryPoint } from './places.js';
import { S } from './store.js';
let map = null, ready = null, marks = [], sel = null, raf = 0, plane = null, cur = [], proj = 'globe';
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const night = () => document.documentElement.dataset.sky === 'night';
const pal = () => night() ? { been: '#8A6D1F', plan: '#8B3B3B', line: '#4F6AA6', wood: '#2B4F5C', road: '#4A629B', big: '#7F97CC', txt: '#EAF2FF', halo: '#1B2F61', go: '#FF7259', gone: '#A6C4FF', bld: '#33497F' } : { been: '#FFD868', plan: '#F9B3A4', line: '#A9C1D8', wood: '#D3EBD2', road: '#D7E1EC', big: '#F3BE62', txt: '#10264D', halo: '#FFFFFF', go: '#DB3A26', gone: '#10264D', bld: '#E8EDF3' };
const name = () => lang() === 'zh' ? ['coalesce', ['get', 'name:zh-Hans'], ['get', 'name:zh'], ['get', 'name:en'], ['get', 'name']] : ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']];
function style(world) {
  const P = pal(), sea = css('--sea'), land = css('--land'), v = (id, type, layer, minzoom, paint, extra = {}) => ({ id, type, source: 'osm', 'source-layer': layer, minzoom, paint, ...extra });
  const lbl = (id, cls, minzoom, size, font = 'Noto Sans Regular') => v(id, 'symbol', 'place', minzoom, { 'text-color': P.txt, 'text-halo-color': P.halo, 'text-halo-width': 1.6 }, { filter: ['in', ['get', 'class'], ['literal', cls]], layout: { 'text-field': name(), 'text-font': [font], 'text-size': size, 'text-max-width': 8 } });
  const W = (a, b) => ['interpolate', ['exponential', 1.5], ['zoom'], 6, a, 16, b];
  return {
    version: 8, projection: { type: proj }, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { world: { type: 'geojson', data: world, tolerance: .2 }, osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, routes: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': sea } },
      { id: 'land', type: 'fill', source: 'world', paint: { 'fill-color': land, 'fill-antialias': true } },
      { id: 'osmland', type: 'background', minzoom: 6.5, layout: { visibility: 'none' }, paint: { 'background-color': land } },
      v('wood', 'fill', 'landcover', 5, { 'fill-color': P.wood, 'fill-opacity': .8 }, { filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]] }),
      v('park', 'fill', 'park', 7, { 'fill-color': P.wood, 'fill-opacity': .5 }),
      { id: 'tint', type: 'fill', source: 'world', paint: { 'fill-color': 'rgba(0,0,0,0)', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, 1, 7, .4, 9.5, 0] } },
      v('water', 'fill', 'water', 5, { 'fill-color': sea }), v('river', 'line', 'waterway', 8, { 'line-color': sea, 'line-width': W(.6, 5) }),
      v('bld', 'fill', 'building', 14, { 'fill-color': P.bld }),
      v('rd', 'line', 'transportation', 11, { 'line-color': P.road, 'line-width': W(.4, 7) }, { filter: ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary', 'minor']]] }),
      v('rail', 'line', 'transportation', 9, { 'line-color': P.line, 'line-width': 1.2, 'line-dasharray': [3, 2] }, { filter: ['==', ['get', 'class'], 'rail'] }),
      v('hw', 'line', 'transportation', 6, { 'line-color': P.big, 'line-width': W(.6, 10) }, { filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]] }),
      { id: 'edge', type: 'line', source: 'world', paint: { 'line-color': P.line, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .5, 5, 1.2, 8, 0] } },
      v('adm', 'line', 'boundary', 5, { 'line-color': P.line, 'line-width': 1.4 }, { filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]] }),
      { id: 'rt-case', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.halo, 'line-width': ['case', ['get', 'on'], 5.500, 0], 'line-opacity': .8 } },
      { id: 'rt-gone', type: 'line', source: 'routes', filter: ['get', 'past'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.gone, 'line-width': ['get', 'w'], 'line-opacity': ['get', 'o'] } },
      { id: 'rt-go', type: 'line', source: 'routes', filter: ['!', ['get', 'past']], layout: { 'line-join': 'round' }, paint: { 'line-color': P.go, 'line-width': ['get', 'w'], 'line-opacity': ['get', 'o'], 'line-dasharray': [2.4, 1.6] } },
      { ...lbl('l-country', ['country'], 2.4, ['interpolate', ['linear'], ['zoom'], 2, 11, 6, 16]), maxzoom: 7 },
      lbl('l-city', ['city'], 4.500, ['interpolate', ['linear'], ['zoom'], 4, 11, 10, 17]), lbl('l-town', ['town', 'island'], 8, 13), lbl('l-vill', ['village', 'suburb', 'quarter'], 11, 12),
      v('l-peak', 'symbol', 'mountain_peak', 10, { 'text-color': P.txt, 'text-halo-color': P.halo, 'text-halo-width': 1.4 }, { layout: { 'text-field': ['concat', '▲ ', name()], 'text-font': ['Noto Sans Regular'], 'text-size': 11 } }),
      v('l-poi', 'symbol', 'poi', 15, { 'text-color': P.txt, 'text-halo-color': P.halo, 'text-halo-width': 1.4 }, { filter: ['<=', ['get', 'rank'], 20], layout: { 'text-field': name(), 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 7 } })
    ]
  };
}
export async function openMap(el) {
  if (ready) return ready;
  return ready = (async () => {
    if (!window.maplibregl) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'vendor/maplibre-gl.css'; document.head.prepend(l); await script('vendor/maplibre-gl.js'); }
    const world = await loadWorld(), h = S.settings.home;
    map = new maplibregl.Map({ container: el, style: style(world), center: [h.lng, h.lat], zoom: 1.6, minZoom: .6, maxZoom: 17, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, localIdeographFontFamily: '"PingFang SC","Noto Sans CJK SC",sans-serif', fadeDuration: 150 });
    map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
    map.on('error', () => { }); // offline tiles are expected to fail
    map.on('sourcedata', e => { if (e.sourceId === 'osm' && e.tile && navigator.onLine) street(true); });
    let tt = 0; map.on('move', () => { const n = performance.now(); if (n - tt > 120) { tt = n; tidy(); } }); map.on('moveend', tidy);
    addEventListener('offline', () => street(false));
    await new Promise(r => map.once('style.load', r)); map.world = world; return map;
  })();
}
const street = on => { if (map?.getLayer('osmland')) { const v = on ? 'visible' : 'none'; if (map.getLayoutProperty('osmland', 'visibility') !== v) map.setLayoutProperty('osmland', 'visibility', v); } };
export function restyle() { if (!map) return; map.setStyle(style(map.world), { diff: false }); map.once('style.load', () => draw(cur, sel, false)); }
export const setProj = p => { proj = p; map?.setProjection({ type: p }); };
export const getProj = () => proj;
export const resize = () => map?.resize();

const legs = x => { const h = S.settings.home, pts = [h, ...x.places, h], out = []; for (let i = 1; i < pts.length; i++)if (Math.abs(pts[i].lat - pts[i - 1].lat) + Math.abs(pts[i].lng - pts[i - 1].lng) > .01) out.push(arc(pts[i - 1], pts[i])); return out; };
export function draw(items, id, move = true) {
  cur = items; sel = id; if (!map) return; const P = pal(), been = new Set(), plan = new Set(), f = [];
  for (const { x, past } of items) { for (const c of [...x.places.map(p => p.cc), ...x.countries]) if (c) (past ? been : plan).add(c); if (x.places.length) for (const g of legs(x)) f.push({ type: 'Feature', properties: { past, on: x.id === id, w: x.id === id ? 3 : id ? 1.3 : 2, o: x.id === id ? 1 : id ? .4 : .9 }, geometry: { type: 'LineString', coordinates: g } }); }
  f.sort((a, b) => a.properties.on - b.properties.on);
  map.getSource('routes')?.setData({ type: 'FeatureCollection', features: f });
  const m = ['match', ['get', 'cc']]; for (const c of been) m.push(c, P.been); for (const c of plan) if (!been.has(c)) m.push(c, P.plan); m.push('rgba(0,0,0,0)');
  if (map.getLayer('tint')) map.setPaintProperty('tint', 'fill-color', m.length > 3 ? m : 'rgba(0,0,0,0)');
  marks.forEach(k => k.remove()); marks = []; const seen = new Set();
  const pin = (p, cls, col, label, tap) => { const d = document.createElement('div'); d.className = 'pin ' + cls; d.innerHTML = `<i style="--pc:${col}"></i><span>${esc(label)}</span>`; if (tap) d.onclick = e => { e.stopPropagation(); tap(); }; marks.push(new maplibregl.Marker({ element: d, anchor: 'top', offset: [0, -9] }).setLngLat([p.lng, p.lat]).addTo(map)); };
  const order = [...items].sort((a, b) => (b.x.id === id) - (a.x.id === id));
  for (const { x, past } of order) for (const p of x.places) { const k = p.lat.toFixed(2) + p.lng.toFixed(2); if (seen.has(k)) continue; seen.add(k); pin(p, x.id === id ? 'on' : '', past ? P.gone === '#10264D' ? '#E0A100' : '#FFD05A' : P.go, placeName(p), () => map.pick?.(x.id)); }
  if (items.some(i => i.x.places.length)) pin(S.settings.home, 'home', '', placeName(S.settings.home));
  tidy(); if (move) focus(items.find(i => i.x.id === id)?.x);
}
// After the flight lands, move in on trips whose stops sit close together.
function settle(x) {
  if (x.places.length < 2 || sel !== x.id) return; const b = new maplibregl.LngLatBounds(); let q = null; for (const p of x.places) { let g = p.lng; if (q !== null) { while (g - q > 180) g -= 360; while (g - q < -180) g += 360; } q = g; b.extend([g, p.lat]); }
  const h = S.settings.home, w = Math.max(b.getEast() - b.getWest(), b.getNorth() - b.getSouth()), far = Math.max(Math.abs(b.getCenter().lng - h.lng), Math.abs(b.getCenter().lat - h.lat)); if (w < far * .7) map.fitBounds(b, { padding: { top: 120, bottom: 285, left: 60, right: 60 }, maxZoom: 9, duration: calm() ? 0 : 1300 });
}
// Hide names that would sit on top of each other.
function tidy() { const kept = []; for (const m of marks) { const s = m.getElement().lastElementChild; s.style.visibility = ''; const r = s.getBoundingClientRect(); if (!r.width) continue; const hit = kept.some(k => k.left < r.right && r.left < k.right && k.top < r.bottom && r.top < k.bottom); if (hit) s.style.visibility = 'hidden'; else kept.push(r); } }
export const onPick = f => { if (map) map.pick = f; };
function focus(x) {
  cancelAnimationFrame(raf); plane?.remove(); plane = null; if (!map) return; const h = S.settings.home, pad = { top: 110, bottom: 270, left: 46, right: 46 }, dur = calm() ? 0 : 1300;
  if (!x) return map.easeTo({ center: [h.lng, h.lat], zoom: 1.75, duration: dur, padding: { top: 60, bottom: 190, left: 0, right: 0 } });
  if (!x.places.length) { const c = countryPoint(x.countries[0]); return map.easeTo({ center: c ? [c.lng, c.lat] : [h.lng, h.lat], zoom: c ? 3.2 : 1.6, duration: dur, padding: { top: 60, bottom: 220, left: 0, right: 0 } }); }
  const g = legs(x), b = new maplibregl.LngLatBounds(); g.flat().forEach(c => b.extend(c)); if (b.isEmpty()) b.extend([x.places[0].lng, x.places[0].lat]);
  map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); map.fitBounds(b, { padding: pad, maxZoom: 8, duration: dur });
  if (!dur) return settle(x); if (!g.length) return; const pts = g.flatMap((l, i) => i === g.length - 1 && g.length > 1 ? [] : l), el = document.createElement('div'); el.className = 'flyer'; el.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M22 12c0-.9-.8-1.500-2-1.500h-5.300L9.700 3H7.600l2.500 7.500H5.300L3.600 8.200H2l1 3.800-1 3.800h1.600l1.700-2.300h4.800L7.600 21h2.100l5-7.500H20c1.200 0 2-.6 2-1.500z"/></svg>';
  setTimeout(() => { if (sel !== x.id) return; plane = new maplibregl.Marker({ element: el }).setLngLat(pts[0]).addTo(map); const t0 = performance.now(), T = 1100 + 500 * g.length;
    const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / T)), i = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1))), a = map.project(pts[i]), z = map.project(pts[i + 1]); plane.setLngLat(pts[i]); el.firstChild.style.transform = `rotate(${Math.atan2(z.y - a.y, z.x - a.x)}rad)`; if (k < 1) raf = requestAnimationFrame(step); else { plane.remove(); plane = null; settle(x); } }; raf = requestAnimationFrame(step); }, dur);
}
