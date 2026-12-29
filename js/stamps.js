// Passport stamps. Shape, ink and tilt come from the trip id, so a stamp never changes.
import { esc, hash, daysBetween } from './util.js';
import { lang, stampDate, t } from './i18n.js';
import { countryName, placeName } from './places.js';
const INK = ['#2B3A8C', '#B3262E', '#1B6B4F', '#6A2C86', '#0E5E7A', '#9A4A12'], INKN = ['#9DB0FF', '#FF9A94', '#86E0B8', '#D9A6F2', '#8AD6EE', '#FFC08A'];
const G = { // one small line mark per scene, 40 x 28
  city: 'M4 26V14h7V7h7v19M18 26V2l4-0v24M22 11h8v15M30 17h7v9', sunrise: 'M2 24h36M9 24a11 11 0 0122 0M20 3v5M6 9l4 4M34 9l-4 4', temple: 'M4 26h32M8 26v-6q0-5 4-9 4 4 4 9v6M16 26V14q0-7 4-13 4 6 4 13v12M24 26v-6q0-5 4-9 4 4 4 9v6', volcano: 'M3 26L15 9h10l12 17zM15 9l4 4 3-3 3 2M19 5q-2-2 1-4M24 5q3-1 1-4',
  desert: 'M3 26h34M8 26V13h10v13M24 26V9h9v17M13 8a3 3 0 100-.1', coast: 'M2 24q6-5 12 0t12 0 12 0M4 16q3-11 14-11 9 0 10 8-4-4-8-2 2 2 1 5', mountains: 'M2 26L15 5l8 13 5-7 10 15zM11 12l4 3 3-4', aurora: 'M3 12q9-13 17-4t17-4M3 19q9-12 17-4t17-4M4 26h32', palace: 'M4 26h32M10 26V16h20v10M13 16q0-8 7-13 7 5 7 13M5 26V9M35 26V9', market: 'M4 12h32l-3-8H7zM7 12v14M33 12v14M7 20h26', onsen: 'M5 18q15 12 30 0M12 14q-3-4 0-7t0-6M20 14q-3-4 0-7t0-6M28 14q-3-4 0-7t0-6', road: 'M3 21V9h20q6 0 9 7l5 2v3zM12 23a3 3 0 11-.1 0M29 23a3 3 0 11-.1 0', mystery: 'M4 14L36 3 26 26l-7-9zM19 17L36 3', party: 'M6 26V15h28v11zM6 20q5 4 9 0 5 4 10 0 4 4 9 0M20 15V8M20 5V2'
};
const wide = s => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1.75 : 1), 0);
export function stamp(x, { night = false, cls = '', font = "'Barlow Condensed','PingFang SC','Noto Sans CJK SC',sans-serif", w, h } = {}) {
  const k = hash(x.id), ink = (night ? INKN : INK)[k % 6], shape = (k >> 4) % 4, zh = lang() === 'zh';
  const cs = [...new Set([...x.places.map(p => p.cc), ...x.countries].filter(Boolean))];
  let top = cs.length ? cs.slice(0, 2).map(c => countryName(c)).join(zh ? '、' : ' & ') : x.title || t('kTrip'); if (!zh) top = top.toUpperCase();
  let city = x.places.length ? placeName(x.places[0]) + (x.places.length > 1 ? ` +${x.places.length - 1}` : '') : x.title && cs.length ? x.title : ''; if ([...city].length > 18) city = [...city].slice(0, 17).join('') + '…';
  const n = x.end ? daysBetween(x.start, x.end) + 1 : 0, foot = n ? (zh ? `${n} 天` : `${n} DAYS`) : zh ? '入境' : 'ADMITTED';
  const T = (y, s, z, wt = 600, max = 150) => { const f = Math.min(z, max / (wide(s) * .5)); return `<text x="100" y="${y}" text-anchor="middle" font-size="${f.toFixed(1)}" font-weight="${wt}">${esc(s)}</text>`; };
  const mark = (y, s = 1) => `<path d="${G[x.scene] || G.mystery}" transform="translate(${100 - 20 * s} ${y}) scale(${s})" fill="none" stroke-width="${2.2 / s}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const line = f => `fill="none" stroke-width="${f}"`, d = stampDate(x.start); let b;
  if (shape === 0) b = `<circle cx="100" cy="80" r="74" ${line(4)}/><circle cx="100" cy="80" r="66" ${line(1.4)}/>${mark(24, 1.05)}${T(75, top, 25, 700, 112)}<path d="M36 83h128M36 106h128" ${line(1.6)}/>${T(101, d, 20, 700)}${T(122, city || foot, 15, 600, 84)}${city ? T(138, foot, 12, 600, 60) : ''}`;
  else if (shape === 1) b = `<path d="M14 24h172v112H14z" ${line(4)}/><path d="M21 31h158v98H21z" ${line(1.4)}/>${T(55, top, 25, 700, 146)}<path d="M21 63h158M21 101h158" ${line(1.6)}/>${mark(68, .95)}${`<text x="30" y="88" font-size="13" font-weight="600">${esc(foot)}</text>`}${T(121, city ? `${d}  ${city}` : d, 18, 700, 146)}`;
  else if (shape === 2) b = `<path d="M54 12h92l42 68-42 68H54L12 80z" ${line(4)}/><path d="M58 19h84l38 61-38 61H58L20 80z" ${line(1.4)}/>${mark(24, .9)}${T(73, top, 26, 700, 128)}${T(98, d, 21, 700)}${T(117, city || foot, 15, 600, 96)}${city ? T(133, foot, 12, 600, 70) : ''}`;
  else b = `<rect x="8" y="30" width="184" height="100" rx="50" ${line(4)}/><rect x="15" y="37" width="170" height="86" rx="43" ${line(1.4)}/>${T(62, top, 23, 700, 116)}<path d="M20 69h160M20 94h160" ${line(1.6)}/>${T(89, d, 20, 700)}${T(112, city ? `${city}  ${foot}` : foot, 15, 600, 108)}`;
  return `<svg class="stampart ${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160" ${w ? `width="${w}" height="${h}"` : ''} fill="${ink}" stroke="none" font-family="${font}" role="img" aria-label="${esc(top + ' ' + d)}"><g stroke="none"><g stroke="${ink}">${b.replace(/<text/g, '<text stroke="none"')}</g></g></svg>`;
}
export const tilt = x => (hash(x.id + 'r') % 17) - 8;
// A worn-ink mask, drawn once.
export function inkMask() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'destination-out';
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) { g.globalAlpha = .25 + rnd() * .6; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, rnd() * 1.5, 0, 7); g.fill(); }
  for (let i = 0; i < 12; i++) { g.globalAlpha = .12 + rnd() * .16; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 14 + rnd() * 34, 8 + rnd() * 18, rnd() * 3, 0, 7); g.fill(); }
  document.documentElement.style.setProperty('--ink-mask', `url(${c.toDataURL()})`);
}
