// Share pictures, drawn on a canvas at post size.
import { t, fmt, lang, num } from './i18n.js';
import { sceneSVG, SCENES } from './scenes.js';
import { stamp, tilt } from './stamps.js';
import { loadWorld, arc, placeName, countryName, flag } from './places.js';
import { S, photoBlob } from './store.js';
const F = '"Barlow Condensed","PingFang SC","Noto Sans CJK SC",sans-serif', B = '"B612","PingFang SC","Noto Sans CJK SC",sans-serif';
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const svgImg = s => img('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s));
const cover = (g, i, x, y, w, h) => { const k = Math.max(w / i.width, h / i.height), sw = w / k, sh = h / k; g.drawImage(i, (i.width - sw) / 2, (i.height - sh) / 2, sw, sh, x, y, w, h); };
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export function fit(g, s, max, size, wt = 700, fam = F) { do { g.font = `${wt} ${size}px ${fam}`; } while (g.measureText(s).width > max && (size -= 2) > 20); return size; }
async function art(x) { if (x.cover) { const b = await photoBlob(x.cover).catch(() => null); if (b) { const u = URL.createObjectURL(b); try { return await img(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 4000); } } } return svgImg(sceneSVG(x.scene).replace('<svg ', '<svg width="2000" height="1200" ')); }
let face = ''; async function stampFont() { if (!face) { const d = await Promise.all([600, 700].map(async w => { const b = await (await fetch(`fonts/barlow-condensed-${w}.woff2`)).blob(); return new Promise(r => { const f = new FileReader(); f.onload = () => r(`@font-face{font-family:BC;font-weight:${w};src:url(${f.result})}`); f.readAsDataURL(b); }); })); face = `<style>${d.join('')}</style>`; } return face; }
export const stampImg = async x => svgImg(stamp(x, { font: "BC,'PingFang SC','Noto Sans CJK SC',sans-serif", w: 1000, h: 800 }).replace(/(<svg[^>]*>)/, `$1${await stampFont()}`));

const merc = (lng, lat) => [lng / 360 + .5, .5 - Math.log(Math.tan(Math.PI / 4 + Math.max(-84, Math.min(84, lat)) * Math.PI / 360)) / (2 * Math.PI)];
async function worldOn(g, X, Y, W, H, box, col, pick) { // box in mercator units
  const w = await loadWorld(), k = Math.min(W / (box[2] - box[0]), H / (box[3] - box[1])), ox = X + W / 2 - k * (box[0] + box[2]) / 2, oy = Y + H / 2 - k * (box[1] + box[3]) / 2, P = (a, b) => { const m = merc(a, b); return [ox + m[0] * k, oy + m[1] * k]; };
  g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.lineJoin = 'round';
  for (const s of [-1, 0, 1]) for (const f of w.features) { const ps = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; g.beginPath(); for (const p of ps) for (const r of p) { r.forEach((c, i) => { const [a, b] = P(c[0] + s * 360, c[1]); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); } g.fillStyle = pick(f.properties.cc) || col.land; g.fill(); g.strokeStyle = col.line; g.lineWidth = 1.5; g.stroke(); }
  g.restore(); return P;
}
function base(tall) { const c = document.createElement('canvas'); c.width = 1080; c.height = tall ? 1920 : 1440; const g = c.getContext('2d'); g.textBaseline = 'alphabetic'; return [c, g, c.height]; }
async function fonts() { await Promise.all([600, 700].map(w => document.fonts.load(`${w} 40px "Barlow Condensed"`)).concat(document.fonts.load('400 30px "B612"'))); }

export async function ticketCard(x, tall, info) {
  await fonts(); const [c, g, H] = base(tall), sc = SCENES[x.scene], a = await art(x), m = 70, W = 1080 - m * 2, top = tall ? 250 : m, bh = H - top * 2, stub = 270, mid = 390, ah = bh - stub - mid;
  const q = document.createElement('canvas'); q.width = 18; q.height = Math.round(18 * H / 1080); cover(q.getContext('2d'), a, 0, 0, q.width, q.height); g.imageSmoothingQuality = 'high'; g.drawImage(q, -60, -60, 1200, H + 120); g.fillStyle = 'rgba(16,38,77,.22)'; g.fillRect(0, 0, 1080, H);
  const y2 = top + bh - stub;
  const off = document.createElement('canvas'); off.width = 1080; off.height = H; const o = off.getContext('2d'); o.fillStyle = '#fff'; rr(o, m, top, W, bh, 44); o.fill(); o.globalCompositeOperation = 'source-atop'; cover(o, a, m, top, W, ah); o.fillStyle = x.cover ? '#10264D' : sc.tint; o.fillRect(m, y2, W, stub);
  o.globalCompositeOperation = 'destination-out'; for (const X of [m, m + W]) { o.beginPath(); o.arc(X, y2, 26, 0, 7); o.fill(); } g.drawImage(off, 0, 0);
  const L = m + 48, R = m + W - 48, mw = R - L; let y = top + ah + 92; g.fillStyle = '#10264D'; g.font = `700 74px ${F}`; const em = info.emoji; let ew = 0; if (em) { g.font = `54px system-ui`; ew = g.measureText(em).width; g.textAlign = 'right'; g.fillText(em, R, y); g.textAlign = 'left'; }
  fit(g, info.title, mw - ew - 30, 74); g.fillText(info.title, L, y); y += 108;
  if (x.places.length) { const h = S.settings.home, p = x.places[0], A = h.iata || placeName(h), Z = p.iata || placeName(p); g.fillStyle = '#10264D'; fit(g, A, 340, 100, 600); const aw = g.measureText(A).width; g.fillText(A, L, y); fit(g, Z, 420, p.iata ? 100 : 64, 600); const zw = g.measureText(Z).width; g.textAlign = 'right'; g.fillText(Z, R, y); g.textAlign = 'left'; g.strokeStyle = '#DB3A26'; g.lineWidth = 5; g.setLineDash([16, 14]); const x1 = L + aw + 34, x2 = R - zw - 34, ym = y - 34; g.beginPath(); g.moveTo(x1, ym); g.lineTo((x1 + x2) / 2 - 44, ym); g.moveTo((x1 + x2) / 2 + 44, ym); g.lineTo(x2, ym); g.stroke(); g.setLineDash([]); g.save(); g.translate((x1 + x2) / 2 - 36, ym - 36); g.scale(3, 3); g.fillStyle = '#DB3A26'; g.fill(new Path2D('M22 12c0-.9-.8-1.500-2-1.500h-5.300L9.700 3H7.600l2.500 7.500H5.300L3.600 8.200H2l1 3.800-1 3.800h1.600l1.700-2.300h4.800L7.600 21h2.100l5-7.500H20c1.200 0 2-.6 2-1.500z')); g.restore(); y += 46; g.font = `400 28px ${B}`; g.fillStyle = '#4A5F82'; if (h.iata) g.fillText(placeName(h), L, y); if (p.iata) { g.textAlign = 'right'; g.fillText(placeName(p), R, y); g.textAlign = 'left'; } y += 68; } else y += 20;
  g.fillStyle = '#10264D'; fit(g, info.dates, mw, 44, 600); g.fillText(info.dates, L, y);
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 5; g.setLineDash([14, 14]); g.beginPath(); g.moveTo(m + 40, y2); g.lineTo(m + W - 40, y2); g.stroke(); g.setLineDash([]);
  g.fillStyle = x.cover ? '#fff' : sc.on; const big = String(info.n); fit(g, big, info.unit ? 480 : mw, /^\d+$/.test(big) ? 250 : 120, 700); g.fillText(big, L, y2 + (/^\d+$/.test(big) ? 220 : 175)); const nw = g.measureText(big).width; if (info.unit) { fit(g, info.unit, mw - nw - 40, 58, 600); g.fillText(info.unit, L + nw + 30, y2 + 215); }
  return c;
}
export async function mapCard(x, tall, info) {
  await fonts(); const [c, g, H] = base(tall), h = S.settings.home; g.fillStyle = '#9CCFEA'; g.fillRect(0, 0, 1080, H);
  const stops = [h, ...x.places, h], ls = []; for (let i = 1; i < stops.length; i++) ls.push(arc(stops[i - 1], stops[i])); const ends = ls.slice(0, x.places.length).map(l => l.at(-1)), sp = k => Math.max(...ends.map(e => e[k])) - Math.min(...ends.map(e => e[k])), far = Math.max(Math.abs(ends[0][0] - h.lng), Math.abs(ends[0][1] - h.lat)), close = x.places.length > 2 && Math.max(sp(0), sp(1)) < far * .5; // stops close together fill the picture
  const pts = (close ? ends : ls.flat()).map(p => merc(p[0], p[1])), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); let b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; const s = Math.max(b[2] - b[0], b[3] - b[1], .012) * .24; b = [b[0] - s, b[1] - s, b[2] + s, b[3] + s];
  const foot = 330, mh = H - foot, asp = 1080 / mh, bw = b[2] - b[0], bh = b[3] - b[1]; if (bw / bh < asp) { const d = (bh * asp - bw) / 2; b[0] -= d; b[2] += d; } else { const d = (bw / asp - bh) / 2; b[1] -= d; b[3] += d; }
  const cc = new Set([...x.places.map(p => p.cc), ...x.countries]), P = await worldOn(g, 0, 0, 1080, mh, b, { land: '#FDFEFE', line: '#A9C1D8' }, k => cc.has(k) ? '#FFD868' : '');
  g.lineCap = 'round'; for (const [col, w, d] of [['#fff', 14, []], ['#DB3A26', 7, info.past ? [] : [20, 16]]]) { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(d); for (const l of ls) { g.beginPath(); l.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke(); } } g.setLineDash([]);
  const at = [h, ...x.places].map((p, i) => P(i ? ls[i - 1].at(-1)[0] : p.lng, p.lat)), boxes = at.map(([a, z]) => [a - 16, z - 16, 32, 32]), seen = new Set(); [h, ...x.places].forEach((p, i) => { const [a, z] = at[i], n = placeName(p); if (seen.has(n) || a < 0 || a > 1080 || z < 0 || z > mh) return; seen.add(n); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, z, 20, 0, 7); g.fill(); g.fillStyle = i ? '#DB3A26' : '#10264D'; g.beginPath(); g.arc(a, z, 13, 0, 7); g.fill(); g.font = `600 40px ${F}`; const w = g.measureText(n).width + 32; let L = null; for (const [dx, dy] of [[-w / 2, 34], [-w / 2, -92], [34, -29], [-w - 34, -29], [34, 34], [-w - 34, 34], [34, -92], [-w - 34, -92], [-w / 2, 96], [-w / 2, -154]]) { const q = [Math.max(12, Math.min(1068 - w, a + dx)), z + dy, w, 58]; if (q[1] > 10 && q[1] + 58 < mh - 10 && !boxes.some(k => k[0] < q[0] + q[2] + 6 && q[0] < k[0] + k[2] + 6 && k[1] < q[1] + 62 && q[1] < k[1] + k[3] + 4)) { L = q; break; } } if (!L) return; boxes.push(L); g.fillStyle = '#fff'; rr(g, ...L, 14); g.fill(); g.fillStyle = '#10264D'; g.fillText(n, L[0] + 16, L[1] + 43); });
  g.fillStyle = '#10264D'; g.fillRect(0, mh, 1080, foot); g.fillStyle = '#fff'; const em = info.emoji; let ew = 0; if (em) { g.font = '64px system-ui'; ew = g.measureText(em).width; g.textAlign = 'right'; g.fillText(em, 1016, mh + 122); g.textAlign = 'left'; } fit(g, info.title, 930 - ew, 92); g.fillText(info.title, 64, mh + 122); g.fillStyle = '#BFE0F4'; fit(g, info.dates, 950, 50, 600); g.fillText(info.dates, 64, mh + 200); if (info.km) { g.fillStyle = '#FFC83D'; fit(g, info.km, 950, 50, 600); g.fillText(info.km, 64, mh + 268); }
  return c;
}
export async function stampCard(x, tall, info) {
  await fonts(); const [c, g, H] = base(tall); g.fillStyle = '#8E1F35'; g.fillRect(0, 0, 1080, H); const y = tall ? 300 : 90, h = H - y * 2; g.fillStyle = '#F7F1F6'; rr(g, 80, y, 920, h, [14, 48, 48, 14]); g.fill(); g.save(); g.clip(); g.lineWidth = 2; for (let i = 0; i < 90; i++) { g.strokeStyle = i % 2 ? 'rgba(120,150,210,.28)' : 'rgba(220,130,160,.28)'; g.beginPath(); for (let X = 80; X <= 1000; X += 10) { const Y = y + i * 22 - 60 + Math.sin(X / 90 + i * .5) * 26; X === 80 ? g.moveTo(X, Y) : g.lineTo(X, Y); } g.stroke(); } g.restore();
  const s = await stampImg(x); g.save(); g.translate(540, y + h * .43); g.rotate(tilt(x) * Math.PI / 180); g.globalAlpha = .92; g.drawImage(s, -400, -320, 800, 640); g.restore();
  g.fillStyle = '#10264D'; g.textAlign = 'center'; fit(g, info.title, 800, 76); g.fillText(info.title, 540, y + h - 150); g.fillStyle = '#4A5F82'; fit(g, info.dates, 800, 44, 600); g.fillText(info.dates, 540, y + h - 84); return c;
}
export async function recapCard(d, tall) {
  await fonts(); const [c, g, H] = base(tall); g.fillStyle = '#FFCB3D'; g.fillRect(0, 0, 1080, H); g.fillStyle = '#10264D'; const y = tall ? 340 : 150; fit(g, d.title, 940, 120); g.fillText(d.title, 70, y);
  const mh = tall ? 600 : 520, gap = tall ? 250 : 210, my = y + 60, a = merc(-168, 74), z = merc(190, -56), cc = new Set(d.cc); g.fillStyle = '#10264D'; rr(g, 70, my, 940, mh, 36); g.fill(); g.save(); g.clip(); await worldOn(g, 70, my, 940, mh, [a[0], a[1], z[0], z[1]], { land: '#3B5388', line: '#10264D' }, k => cc.has(k) ? '#FF7259' : ''); g.restore();
  const col = [[d.cc.length, t('countriesL')], [d.trips, t('tripsL')], [d.days, t('daysL')], [num(d.km), t('kmL')]]; col.forEach(([n, l], i) => { const X = 70 + (i % 2) * 480, Y = my + mh + 170 + Math.floor(i / 2) * gap; g.fillStyle = '#10264D'; fit(g, String(n), 440, 170); g.fillText(String(n), X, Y); g.font = `600 40px ${F}`; g.fillText(l, X, Y + 50); });
  g.font = '56px system-ui'; g.fillText(d.cc.slice(0, 13).map(flag).join(' '), 70, my + mh + 170 + gap + 140); if (tall && d.cc.length > 13) g.fillText(d.cc.slice(13, 26).map(flag).join(' '), 70, my + mh + 640); return c;
}
export const toBlob = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(), 'image/jpeg', .93));
