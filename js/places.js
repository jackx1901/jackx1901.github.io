// City list with English and Chinese names, plus online search for everywhere else.
import { lang } from './i18n.js';
let cities = [], countries = {}, world = null;
export async function loadPlaces() { const d = await (await fetch('data/places.json')).json(); countries = d.countries; cities = d.cities.map(([en, zh, cc, iata, lat, lng]) => ({ en, zh, cc, iata, lat, lng })); }
export async function loadWorld() {
  if (world) return world; const tp = await (await fetch('data/world.json')).json();
  if (!window.topojson) await script('vendor/topojson-client.min.js');
  const iso = {}; for (const k in countries) iso[countries[k][2]] = k;
  world = window.topojson.feature(tp, tp.objects.countries); world.features.forEach(f => {
    f.properties = { cc: iso[f.id] || '' };
    for (const poly of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) for (const r of poly) if (r.some((c, i) => i && Math.abs(c[0] - r[i - 1][0]) > 180) && Math.min(...r.map(c => c[1])) > -80) r.forEach(c => { if (c[0] < 0) c[0] += 360; }); // rings that cross 180 degrees
  });
  return world;
}
export const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
export const placeName = p => p ? (lang() === 'zh' ? p.zh || p.en : p.en || p.zh) : '';
export const countryName = (cc, l = lang()) => countries[cc] ? countries[cc][l === 'zh' ? 1 : 0] : cc;
export const countryPoint = cc => countries[cc]?.length > 3 ? { lat: countries[cc][3], lng: countries[cc][4] } : null;
export const countryList = () => Object.keys(countries).map(cc => ({ cc, name: countryName(cc) })).sort((a, b) => a.name.localeCompare(b.name, lang() === 'zh' ? 'zh-Hans' : 'en'));
export const flag = cc => cc ? String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0))) : '';
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function searchLocal(q) {
  const n = norm(q); if (!n) return [];
  return cities.map(c => { const e = norm(c.en), z = c.zh, k = norm(countries[c.cc]?.[0]), kz = countries[c.cc]?.[1] || ''; const s = e === n || z === n ? 5 : e.startsWith(n) || z.startsWith(n) ? 4 : c.iata.toLowerCase() === n ? 4 : e.includes(n) || z.includes(n) ? 3 : n.length > 1 && (k.startsWith(n) || kz.startsWith(n)) ? 1 : 0; return { c, s }; })
    .filter(x => x.s).sort((a, b) => b.s - a.s).slice(0, 8).map(x => x.c);
}
const API = 'https://geocoding-api.open-meteo.com/v1/';
export async function searchOnline(q, signal) {
  const zh = /[\u3400-\u9fff]/.test(q) || lang() === 'zh', r = await fetch(`${API}search?name=${encodeURIComponent(q)}&count=8&language=${zh ? 'zh' : 'en'}&format=json`, { signal });
  if (!r.ok) throw 0; const j = await r.json();
  return (j.results || []).filter(x => x.country_code).map(x => ({ gid: x.id, en: x.name, zh: x.name, only: zh ? 'zh' : 'en', cc: x.country_code, iata: '', lat: x.latitude, lng: x.longitude, admin: x.admin1 || '' }));
}
export async function otherName(p) { // fetch the same place in the other language
  if (!p.gid) return p; const o = p.only === 'zh' ? 'en' : 'zh';
  try { const r = await fetch(`${API}get?id=${p.gid}&language=${o}`), j = await r.json(); if (j.name) p[o] = j.name; } catch { }
  return p;
}
const R = 6371, rad = d => d * Math.PI / 180;
export const km = (a, b) => { const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
export function arc(a, b, n = 48) { // great circle, longitudes kept continuous
  const f = p => [Math.cos(rad(p.lat)) * Math.cos(rad(p.lng)), Math.cos(rad(p.lat)) * Math.sin(rad(p.lng)), Math.sin(rad(p.lat))], u = f(a), v = f(b), d = Math.acos(Math.min(1, Math.max(-1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
  if (d < 1e-6) return [[a.lng, a.lat]]; const out = []; let prev = null;
  for (let i = 0; i <= n; i++) { const t = i / n, A = Math.sin((1 - t) * d) / Math.sin(d), B = Math.sin(t * d) / Math.sin(d), w = [0, 1, 2].map(k => A * u[k] + B * v[k]); let x = Math.atan2(w[1], w[0]) * 180 / Math.PI; const y = Math.atan2(w[2], Math.hypot(w[0], w[1])) * 180 / Math.PI; if (prev !== null) { while (x - prev > 180) x -= 360; while (x - prev < -180) x += 360; } prev = x; out.push([x, y]); }
  return out;
}
const WX = new Map();
export async function forecast(p, from, to) {
  const k = `${p.lat},${p.lng}`; if (!WX.has(k)) { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=16`); if (!r.ok) throw 0; WX.set(k, (await r.json()).daily); }
  const d = WX.get(k); return d.time.map((t, i) => ({ d: t, code: d.weather_code[i], hi: d.temperature_2m_max[i], lo: d.temperature_2m_min[i], rain: d.precipitation_probability_max[i] })).filter(x => x.d >= from && x.d <= to && x.hi != null);
}
export const wxEmoji = c => c === 0 ? '☀️' : c <= 2 ? '🌤️' : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 57 ? '🌦️' : c <= 67 ? '🌧️' : c <= 77 ? '🌨️' : c <= 82 ? '🌧️' : c <= 86 ? '🌨️' : '⛈️';
