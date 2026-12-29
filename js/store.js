// Trips and photos live in this browser's IndexedDB. Nothing is uploaded.
import { uid, isDate, today } from './util.js';
import { SCENES } from './scenes.js';
let db = null, saveOk = true;
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('departures', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const tx = (s, mode, f) => new Promise((ok, no) => { const x = db.transaction(s, mode), q = f(x.objectStore(s)); x.oncomplete = () => ok(q?.result); x.onerror = x.onabort = () => no(x.error); });

const HOME = { en: 'Singapore', zh: '新加坡', cc: 'SG', iata: 'SIN', lat: 1.2897, lng: 103.8501 };
const fresh = () => ({ v: 1, settings: { lang: /^zh/i.test(navigator.language || '') ? 'zh' : 'en', theme: 'auto', home: { ...HOME }, name: '', backup: '' }, trips: [] });
export const S = fresh();
export const works = () => saveOk;

const str = (s, n = 200) => typeof s === 'string' ? s.slice(0, n) : typeof s === 'number' ? String(s) : '';
const nn = x => { const n = parseFloat(x); return isFinite(n) && n >= 0 ? n : 0; };
const id = s => /^[a-z0-9]{3,40}$/i.test(s || '') ? s : uid();
const date = s => isDate(s) ? s : '';
export const cleanPlace = p => {
  const lat = parseFloat(p?.lat), lng = parseFloat(p?.lng);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { en: str(p.en || p.zh, 80), zh: str(p.zh || p.en, 80), cc: /^[A-Z]{2}$/.test(p.cc) ? p.cc : '', iata: /^[A-Z]{3}$/.test(p.iata) ? p.iata : '', lat, lng };
};
export function cleanTrip(x) {
  if (!x || !isDate(x.start)) return null;
  const list = (a, f) => Array.isArray(a) ? a.slice(0, 300).map(f).filter(Boolean) : [];
  return {
    id: id(x.id), kind: x.kind === 'day' ? 'day' : 'trip', title: str(x.title, 80), emoji: str(x.emoji, 24), start: x.start, end: isDate(x.end) && x.end >= x.start ? x.end : '', repeat: !!x.repeat,
    places: list(x.places, cleanPlace), countries: list(x.countries, c => /^[A-Z]{2}$/.test(c) ? c : null), with: ['solo', 'couple', 'friends', 'family'].includes(x.with) ? x.with : '',
    scene: SCENES[x.scene] ? x.scene : 'mystery', photos: list(x.photos, p => /^[a-z0-9]{3,40}$/i.test(p) ? p : null), cover: /^[a-z0-9]{3,40}$/i.test(x.cover || '') ? x.cover : '',
    flights: list(x.flights, f => ({ id: id(f?.id), no: str(f?.no, 12), from: str(f?.from, 30), to: str(f?.to, 30), date: date(f?.date), dep: str(f?.dep, 5), arr: str(f?.arr, 5) })),
    stays: list(x.stays, f => ({ id: id(f?.id), name: str(f?.name, 100), in: date(f?.in), out: date(f?.out) })),
    todo: list(x.todo, f => ({ id: id(f?.id), text: str(f?.text, 200), done: !!f?.done })),
    budget: list(x.budget, f => ({ id: id(f?.id), label: str(f?.label, 80), plan: nn(f?.plan), paid: nn(f?.paid) })),
    notes: str(x.notes, 20000), stamped: !!x.stamped, created: date(x.created) || today()
  };
}
function take(raw) {
  const f = fresh(), s = raw?.settings || {};
  S.settings = { lang: s.lang === 'zh' || s.lang === 'en' ? s.lang : f.settings.lang, theme: ['auto', 'day', 'night'].includes(s.theme) ? s.theme : 'auto', home: cleanPlace(s.home) || f.settings.home, name: str(s.name, 40), backup: date(s.backup) };
  S.trips = (Array.isArray(raw?.trips) ? raw.trips : []).map(cleanTrip).filter(Boolean);
}
export async function boot() {
  try { db = await open(); const s = await tx('kv', 'readonly', o => o.get('state')); if (s) take(s); navigator.storage?.persist?.().catch(() => { }); }
  catch { db = null; try { const s = JSON.parse(localStorage.getItem('departures')); if (s) take(s); } catch { saveOk = false; } }
}
let q = Promise.resolve();
export function save() {
  const snap = JSON.parse(JSON.stringify(S));
  return q = q.then(async () => {
    try { if (db) await tx('kv', 'readwrite', o => o.put(snap, 'state')); else localStorage.setItem('departures', JSON.stringify(snap)); saveOk = true; } catch { saveOk = false; }
    return saveOk;
  });
}
export const trip = i => S.trips.find(x => x.id === i);
export const blank = kind => cleanTrip({ id: uid(), kind, start: today(), scene: kind === 'day' ? 'party' : 'city', with: 'solo' });

// ---- photos ----
const urls = new Map(), mem = new Map();
export async function addPhoto(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .84)), i = uid(); await putPhoto(i, blob); return i;
}
async function putPhoto(i, blob) { if (db) await tx('photos', 'readwrite', o => o.put({ blob }, i)); else mem.set(i, blob); }
export async function photoBlob(i) { if (!db) return mem.get(i); const r = await tx('photos', 'readonly', o => o.get(i)); return r?.blob; }
export async function photoURL(i) { if (urls.has(i)) return urls.get(i); const b = await photoBlob(i).catch(() => null); if (!b) return ''; const u = URL.createObjectURL(b); urls.set(i, u); return u; }
export async function dropPhoto(i) { if (urls.has(i)) { URL.revokeObjectURL(urls.get(i)); urls.delete(i); } if (db) await tx('photos', 'readwrite', o => o.delete(i)); else mem.delete(i); }

// Drop photos no trip points at any more.
export async function gc() { if (!db) return; try { const keep = new Set(S.trips.flatMap(x => x.photos)), keys = await tx('photos', 'readonly', o => o.getAllKeys()); for (const k of keys) if (!keep.has(k)) await tx('photos', 'readwrite', o => o.delete(k)); } catch { } }

// ---- backup ----
const toData = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
export async function exportAll(withPhotos = true) {
  const photos = {}; if (withPhotos) for (const x of S.trips) for (const p of x.photos) { const b = await photoBlob(p).catch(() => null); if (b) photos[p] = await toData(b); }
  return JSON.stringify({ app: 'departures', v: 1, saved: today(), settings: S.settings, trips: S.trips, photos });
}
export function readBackup(text) { let j; try { j = JSON.parse(text); } catch { return null; } if (j?.app !== 'departures' || !Array.isArray(j.trips)) return null; const n = j.trips.map(cleanTrip).filter(Boolean).length; return n || !j.trips.length ? { raw: j, n } : null; }
export async function importAll(raw, replace) {
  for (const [i, d] of Object.entries(raw.photos || {})) if (/^[a-z0-9]{3,40}$/i.test(i) && /^data:image\/(jpeg|png|webp);base64,/.test(d)) { const [h, b] = d.split(','), a = Uint8Array.from(atob(b), c => c.charCodeAt(0)); await putPhoto(i, new Blob([a], { type: h.slice(5, h.indexOf(';')) })); }
  if (replace) { const l = S.settings.lang, th = S.settings.theme; take(raw); if (!raw.settings?.lang) S.settings.lang = l; if (!raw.settings?.theme) S.settings.theme = th; }
  else { const by = new Map(S.trips.map(x => [x.id, x])); for (const x of raw.trips.map(cleanTrip).filter(Boolean)) by.set(x.id, x); S.trips = [...by.values()]; }
  await save();
}
export async function wipe() { for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); mem.clear(); const keep = { lang: S.settings.lang, theme: S.settings.theme }; if (db) await tx('photos', 'readwrite', o => o.clear()); Object.assign(S, fresh()); Object.assign(S.settings, keep); await save(); }
