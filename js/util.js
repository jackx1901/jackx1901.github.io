// Small helpers shared by every screen.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const wait = ms => new Promise(r => setTimeout(r, ms));

// Dates are plain 'YYYY-MM-DD' strings, counted in whole local days.
const pad = n => String(n).padStart(2, '0');
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const utc = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const addDays = (s, n) => new Date(utc(s) + n * 864e5).toISOString().slice(0, 10);
export const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && !isNaN(utc(s)) && new Date(utc(s)).toISOString().slice(0, 10) === s;

const I = {
  back: '<path d="M15 5l-7 7 7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  share: '<path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12v7.5h14V12"/>', edit: '<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  ticket: '<path d="M3 7h18v3.2a1.9 1.9 0 000 3.6V17H3v-3.2a1.9 1.9 0 000-3.6z"/><path d="M15 7.5v1.6M15 11.2v1.6M15 14.9v1.6"/>',
  map: '<circle cx="12" cy="12" r="8.7"/><path d="M3.3 12h17.4M12 3.3c5 5 5 12.4 0 17.4M12 3.3c-5 5-5 12.4 0 17.4"/>',
  passport: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3.4"/><path d="M9 17h6"/>',
  stats: '<path d="M4 20V12M10 20V5M16 20v-6M22 20H2"/>', photo: '<rect x="3" y="5.5" width="18" height="13.5" rx="2"/><circle cx="8.5" cy="10.5" r="1.6"/><path d="M4 17l5-4 3.5 2.8L16 12l5 4.5"/>',
  bed: '<path d="M3 18v-11M3 15h18v3M21 15v-2.5a3 3 0 00-3-3H10V15"/><circle cx="6.5" cy="11.5" r="1.7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', wallet: '<path d="M4 7.5h15.5v11.5H4zM4 7.5L15.5 4v3.5"/><circle cx="16" cy="13.2" r="1"/>',
  note: '<path d="M6 3.5h9l4 4V20.5H6zM9 11h7M9 15h7"/>', layers: '<path d="M12 4l9 5-9 5-9-5zM3.5 14l8.5 4.7 8.5-4.7"/>',
  up: '<path d="M6 14l6-6 6 6"/>', cake: '<path d="M4 20V13h16v7zM12 13V8.5M12 6.2v-.1"/><path d="M4 16.5c2 1.5 3 1.5 4 0 1.500 1.500 2.500 1.500 4 0 1.500 1.500 2.500 1.500 4 0 1 1.500 2 1.500 4 0"/>',
  chev: '<path d="M9 5l7 7-7 7"/>', weather: '<circle cx="9" cy="9" r="3.500"/><path d="M9 2.500v1.500M2.500 9H4M4.400 4.400l1 1M13.600 4.400l-1 1M9.500 19h8a3.200 3.200 0 00.3-6.400 4.700 4.700 0 00-9 .9A2.800 2.800 0 009.500 19z"/>'
};
export const icon = (n, s = 22) => n === 'plane'
  ? `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22 12c0-.9-.8-1.500-2-1.500h-5.300L9.700 3H7.600l2.500 7.500H5.300L3.600 8.200H2l1 3.800-1 3.800h1.600l1.700-2.300h4.800L7.600 21h2.100l5-7.500H20c1.200 0 2-.6 2-1.500z"/></svg>`
  : `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;

export function toast(msg, act, fn) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button type="button">${esc(act)}</button>` : ''}`;
  t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), act ? 6500 : 2600);
  if (act) $('button', t).onclick = () => { t.classList.remove('on'); fn(); };
}
