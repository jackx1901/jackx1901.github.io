import { $, $$, esc, uid, hash, icon, toast, today, daysBetween, addDays, isDate, calm, wait } from './util.js';
import { t, setLang, lang, pick, plural, fmt, num, money, PACK } from './i18n.js';
import * as store from './store.js';
import { SCENES, sceneSVG } from './scenes.js';
import { stamp, tilt, inkMask } from './stamps.js';
import * as geo from './places.js';
import * as map from './map.js';
const S = store.S, view = $('#view'), root = document.documentElement, dlg = $('#dlg');
const { placeName, countryName, flag } = geo;
let draft = null, mapSel = null, mapFilter = 'all', statYear = '', installing = null;

/* ---------- trip facts ---------- */
const ccs = x => [...new Set([...x.places.map(p => p.cc), ...x.countries].filter(Boolean))];
const sep = () => lang() === 'zh' ? '、' : ', ';
const title = x => x.title || (x.places.length ? new Set(x.places.map(placeName)).size < 3 ? [...new Set(x.places.map(placeName))].join(sep()) : ccs(x).map(c => countryName(c)).join(sep()) : x.countries.length ? x.countries.map(c => countryName(c)).join(sep()) : x.kind === 'day' ? t('kDay') : t('undecided'));
const emo = x => ccs(x).slice(0, 3).map(flag).join('') + x.emoji;
function nextRepeat(d) { const n = today(), y = +n.slice(0, 4), mk = k => { const s = `${k}${d.slice(4)}`; return isDate(s) ? s : `${k}-03-01`; }; return mk(y) >= n ? mk(y) : mk(y + 1); }
const startOf = x => x.kind === 'day' && x.repeat && x.start < today() ? nextRepeat(x.start) : x.start;
function phase(x) { const n = daysBetween(today(), startOf(x)); if (n > 0) return { k: 'before', n }; const m = x.end ? daysBetween(x.start, x.end) + 1 : 1; if (n === 0) return { k: 'today', n: 0, m }; if (x.kind === 'trip' && -n < m) return { k: 'during', n: -n + 1, m }; return { k: 'after', n: -n }; }
const isPast = x => phase(x).k === 'after';
const dates = (x, tight) => { const s = startOf(x); if (!x.end) return fmt(s, { wd: 1 }); if (tight && lang() === 'zh') { const [a, b, c] = s.split('-').map(Number), [d, e, f] = x.end.split('-').map(Number); return `${a}.${b}.${c} – ${a === d ? '' : d + '.'}${e}.${f}`; } const sy = s.slice(0, 4) === x.end.slice(0, 4); return lang() === 'zh' ? `${fmt(s)} – ${fmt(x.end, sy ? { year: false } : {})}` : `${fmt(s, sy ? { year: false } : {})} – ${fmt(x.end)}`; };
const len = x => x.end ? daysBetween(x.start, x.end) + 1 : 1;
const km = x => { if (!x.places.length) return 0; const p = [S.settings.home, ...x.places, S.settings.home]; return p.slice(1).reduce((a, q, i) => a + geo.km(p[i], q), 0); };
const trips = () => S.trips.filter(x => x.kind === 'trip'), past = () => trips().filter(isPast).sort((a, b) => b.start.localeCompare(a.start)), coming = () => trips().filter(x => !isPast(x)).sort((a, b) => a.start.localeCompare(b.start));
const agoText = n => plural('ago', 'ago1', n), inText = n => plural('inN', 'in1', n);
const agoUnit = n => t(n === 1 ? 'uAgo1' : 'uAgo');
const when = x => { const p = phase(x); return p.k === 'before' ? inText(p.n) : p.k === 'today' ? t('today') : p.k === 'during' ? t('dayN', p) : agoText(p.n); };

/* ---------- shared pieces ---------- */
const art = x => `<div class="art">${x.cover ? `<img data-photo="${esc(x.cover)}" alt="">` : sceneSVG(x.scene)}</div>`;
const vars = x => `--tint:${SCENES[x.scene].tint};--ton:${SCENES[x.scene].on}`;
const fillPhotos = r => $$('[data-photo]', r).forEach(async i => { const u = await store.photoURL(i.dataset.photo); if (u) i.src = u; else i.remove(); });
function bars(x) { const from = past().map(y => y.end || y.start).filter(d => d < x.start).sort().pop() || x.created, tot = Math.max(1, daysBetween(from, x.start)), k = Math.min(1, Math.max(0, daysBetween(from, today()) / tot)), n = 26, W = [2, 4, 2, 6, 3, 2, 5, 2, 3, 7, 2, 4, 3]; return `<div class="bars" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i < Math.round(k * n) ? 'on' : ''}" style="width:${W[i % 13] * .8}px"></i>`).join('')}</div>`; }
function stubBody(x) { const p = phase(x); if (p.k === 'before') return `<span class="n">${p.n}</span><span class="u">${x.kind === 'day' ? t(p.n === 1 ? 'day' : 'daysLeft') : t(p.n === 1 ? 'toGo1' : 'toGo')}</span>${p.n < 1000 && x.kind === 'trip' ? bars(x) : ''}`; if (p.k === 'today') return `<span class="n w">${t(x.kind === 'day' ? 'today' : 'leaveToday')}</span>`; if (p.k === 'during') return `<span class="n">${p.n}</span><span class="u">${t('dayN', p)}</span>${bars({ ...x, start: x.end || x.start, created: x.start })}`; return `<span class="n">${p.n}</span><span class="u">${agoUnit(p.n)}</span>`; }
const code = p => p.iata ? `<b>${p.iata}</b><span>${esc(placeName(p))}</span>` : `<b class="nm">${esc(placeName(p))}</b>`;
const route = x => x.places.length ? `<div class="route"><div>${code(S.settings.home)}</div><div class="fly">${icon('plane', 24)}</div><div>${code(x.places[0])}</div></div>` : '';
function big(x, tag = 'a', extra = '') {
  const f = x.kind === 'day' ? [[t('date'), fmt(startOf(x), { wd: 1 })]] : [[t('depart'), fmt(x.start, { wd: 1 })], ...(x.end ? [[t('ret'), fmt(x.end, { wd: 1, ...(x.end.slice(0, 4) === x.start.slice(0, 4) ? { year: false } : {}) })]] : []), ...(x.with ? [[t('withWho'), t(x.with)]] : [])];
  return `<${tag} class="tk big ${extra}" ${tag === 'a' ? `href="#trip-${x.id}"` : ''} style="${vars(x)}"><div>${art(x)}<div class="bd"><div class="ttl"><h2>${esc(title(x))}</h2>${emo(x) ? `<span class="emo">${esc(emo(x))}</span>` : ''}</div>${route(x)}<dl class="facts">${f.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div><div class="stub">${stubBody(x)}</div></div></${tag}>`;
}
function small(x, attr = `href="#trip-${x.id}"`) {
  const p = phase(x), nn = p.n > 999 ? 'l' : '', st = p.k === 'today' ? `<b class="w">${t('today')}</b>` : p.k === 'during' ? `<b class="w">${t('dayN', p)}</b>` : `<b class="${nn}">${p.n}</b><span>${p.k === 'before' ? t(p.n === 1 ? 'day' : 'days') : agoUnit(p.n)}</span>`;
  const sub = (x.title && x.places.length) || x.places.length > 2 ? x.places.map(placeName).join(sep()) : '';
  return `<a class="tk sm" ${attr} style="${vars(x)}"><div>${art(x)}<div class="md"><h3>${esc(title(x))}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}<p>${esc(dates(x, 1))}</p>${emo(x) ? `<p class="em">${esc(emo(x))}</p>` : ''}</div><div class="st">${st}</div></div></a>`;
}
const top = (h, btn = '') => `<header class="top"><h1>${esc(h)}</h1>${btn}</header>`;
const gear = () => `<a class="rnd" href="#preferences" aria-label="${t('settings')}">${icon('gear', 25)}</a>`;

/* ---------- screens ---------- */
const V = {
  trips() {
    const c = coming(), w = past().filter(x => !x.stamped), d = S.trips.filter(x => x.kind === 'day').sort((a, b) => { const p = phase(a), q = phase(b); return (p.k === 'after') - (q.k === 'after') || p.n - q.n; });
    let h = top(t('app'), gear());
    if (!S.trips.length) { const m = store.cleanTrip({ id: 'blank0', start: addDays(today(), 30), scene: 'mystery', created: today() }); m.title = t('emptyT'); return h + `<div class="empty">${big(m, 'div')}<h2>${t('emptyT')}</h2><p>${t('emptyP')}</p><div class="row"><a class="btn" href="#new">${t('addTrip')}</a><button class="btn alt" data-act="file">${t('loadFile')}</button></div></div>`; }
    if (c.length) { h += `<h2 class="sr">${t(phase(c[0]).k === 'before' ? 'next' : 'now')}</h2>` + big(c[0]); if (c[1]) h += `<h2 class="sec">${t('later')}</h2><div class="lst">${c.slice(1).map(x => small(x)).join('')}</div>`; }
    else h += `<div class="empty"><p>${t('noUp')}</p><a class="btn" href="#new">${t('addTrip')}</a></div>`;
    if (w.length) h += `<h2 class="sec">${t('waiting')}</h2><div class="lst">${w.map(x => `<div>${small(x)}<button class="btn wide" style="margin-top:8px" data-act="stamp" data-id="${x.id}">${t('stampIt')}</button></div>`).join('')}</div>`;
    if (d.length) h += `<h2 class="sec">${t('daysHead')}</h2><div class="lst">${d.map(x => small(x)).join('')}</div>`;
    return h;
  },
  map() {
    const list = mapList(); if (!list.some(x => x.id === mapSel)) mapSel = null;
    return `<h1 class="sr">${t('tabMap')}</h1><div class="mtop"><div class="seg" role="group">${['all', 'upcoming', 'been'].map(k => `<button data-act="mf" data-v="${k}" aria-pressed="${mapFilter === k}">${k === 'all' ? '' : `<i class="dot ${k}"></i>`}${t(k)}</button>`).join('')}</div><button class="rnd" data-act="proj" aria-label="${t(map.getProj() === 'globe' ? 'flat' : 'globe')}">${icon(map.getProj() === 'globe' ? 'layers' : 'map', 24)}</button></div><div class="car">${list.length ? list.map(x => small(x, `href="#trip-${x.id}" data-card="${x.id}"`)).join('') : `<p class="none">${t('noPins')}</p>`}</div>`;
  },
  passport() {
    const p = past(), done = p.filter(x => x.stamped).length, ys = [...new Set(p.map(x => x.start.slice(0, 4)))]; let no = 1;
    return top(t('tabPassport'), gear()) + `<div class="who"><svg viewBox="0 0 60 60" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="30" cy="30" r="27"/><circle cx="30" cy="30" r="17"/><path d="M13 30h34M30 13c10 9 10 25 0 34M30 13c-10 9-10 25 0 34M17 21h26M17 39h26"/></svg><div><b>${esc(S.settings.name || t('bearer'))}</b><span>${plural('stampsN', 'stamps1', done)}</span></div></div>` +
      (p.length ? ys.map(y => `<section class="pp"><h2>${y}</h2><div class="stamps">${p.filter(x => x.start.startsWith(y)).map(x => x.stamped ? `<a href="#trip-${x.id}"><div class="stw" style="--r:${tilt(x)}deg">${stamp(x, { night: dark() })}</div><small>${agoText(phase(x).n)}</small></a>` : `<button data-act="stamp" data-id="${x.id}"><div class="wait"><span><b>${esc(title(x))}</b>${t('tapStamp')}</span></div></button>`).join('')}</div><span class="no" aria-hidden="true">${no++}</span></section>`).join('') : `<section class="pp"><div class="wait" style="margin:20px;aspect-ratio:1.400"><b>${t('passEmpty')}</b></div></section>`);
  },
  stats() {
    const all = trips(), py = [...new Set(past().map(x => x.start.slice(0, 4)))]; if (statYear && !py.includes(statYear)) statYear = '';
    const p = past().filter(x => !statYear || x.start.startsWith(statYear)); let h = `<div class="stat">` + top(t('tabStats'), gear());
    if (!past().length) return h + `<p class="lede">${t('statsNone')}</p></div>`;
    const d = recap(p); h += py.length > 1 ? `<div class="chips"><button class="chip" data-act="sy" data-v="" aria-pressed="${!statYear}">${t('allYears')}</button>${py.map(y => `<button class="chip" data-act="sy" data-v="${y}" aria-pressed="${statYear === y}">${y}</button>`).join('')}</div>` : '';
    h += `<p class="lede">${esc(t('statsT', { c: d.cc.length, t: d.trips }).replace(/^1 countries and regions/, '1 country or region').replace(/ 1 trips$/, ' 1 trip')).split(/(?<=[，,])\s*/).map(q => `<span>${q}</span>`).join(' ')}</p><p class="flags">${d.cc.map(flag).join(' ')}</p>`;
    const lap = d.km / 40075, a = Math.min(1, lap % 1 || (lap ? 1 : 0)) * 2 * Math.PI * 48; if (d.km) h += `<section class="sheet"><h2>${t('dist')}</h2><div class="earth"><svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="37" fill="var(--sea)"/><path d="M30 44q8-14 22-14 4 6-3 10t-4 12q-10 6-15-8zM60 58q14-6 20 4 0 14-14 20-8-4-6-12t0-12zM68 30q10 4 14 12-8 4-14-2z" fill="var(--land)"/><circle cx="56" cy="56" r="48" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="56" cy="56" r="48" fill="none" stroke="var(--red)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${a} 999" transform="rotate(-90 56 56)"/></svg><div><p class="big1">${num(d.km)} km</p><p class="sm1">${lap >= 1 ? t('laps', { n: lap.toFixed(1) }) : t('lapsPart', { n: Math.max(1, Math.round(lap * 100)) })}</p></div></div><p class="fine">${esc(t('distNote', { h: placeName(S.settings.home) }))}${d.noCity ? ' ' + esc(t('noCity', { n: d.noCity })).replace(/^1 trips have/, '1 trip has').replace('so they are', d.noCity === 1 ? 'so it is' : 'so they are') : ''}</p></section>`;
    const ys = [...new Set(all.map(x => x.start.slice(0, 4)))].sort(), row = ys.flatMap(y => [[y, all.filter(x => x.start.startsWith(y) && isPast(x)), 0], [y, all.filter(x => x.start.startsWith(y) && !isPast(x)), 1]]).filter(r => r[1].length).map(([y, l, pl]) => [y, l.reduce((s, x) => s + len(x), 0), pl]), mx = Math.max(...row.map(r => r[1]), 1);
    h += `<section class="sheet"><h2>${t('daysAway')}</h2>${row.map(([y, n, pl]) => `<div class="yr"><span>${y}</span><i class="${pl ? 'pl' : ''}" style="width:${n / mx * 100}%"></i><em>${n}${pl ? ` ${t('planned')}` : ''}</em></div>`).join('')}${d.noEnd ? `<p class="fine">${esc(t('noEnd', { n: all.filter(x => !x.end).length })).replace(/^1 trips have/, '1 trip has').replace('each counts', 'each counts')}</p>` : ''}</section>`;
    const far = p.flatMap(x => x.places.map(q => [q, geo.km(S.settings.home, q)])).sort((a, b) => b[1] - a[1])[0], lon = p.filter(x => x.end).sort((a, b) => len(b) - len(a))[0];
    if (far || lon) h += `<section class="sheet">${far ? `<h2>${t('farthest')}</h2><p class="big1" style="font-size:34px">${esc(placeName(far[0]))} ${flag(far[0].cc)}</p><p class="sm1">${num(far[1])} km</p>` : ''}${lon ? `<h2 style="margin-top:${far ? 18 : 0}px">${t('longest')}</h2><p class="big1" style="font-size:34px">${esc(title(lon))}</p><p class="sm1">${plural('daysN', 'days1', len(lon))}</p>` : ''}</section>`;
    h += `<section class="sheet"><h2>${t('places')}</h2><ul class="cl">${d.cc.map(c => { const n = p.filter(x => ccs(x).includes(c)).length; return `<li><span>${flag(c)}</span><b>${esc(countryName(c))}</b><em>${plural('tripsN', 'trips1', n)}</em></li>`; }).join('')}</ul></section><button class="btn wide" style="margin-top:16px;background:var(--on);color:var(--card)" data-act="recap">${icon('share')}${t('recap')}</button></div>`; return h;
  },
  trip(id) {
    const x = store.trip(id); if (!x) { location.replace('#trips'); return ''; } const blk = (ic, k, body, note = '') => `<section class="blk" id="b-${k}"><h2>${icon(ic)}${t(k)}${note ? `<em>${note}</em>` : ''}</h2>${body}</section>`, add = (k, l) => `<button class="addl" data-act="add" data-v="${k}">${icon('plus', 20)}${t(l)}</button>`;
    let h = `<div class="hero"><div class="nav"><button class="rnd" data-act="back" aria-label="${t('back')}">${icon('back')}</button><i></i><button class="rnd" data-act="share" data-id="${x.id}" aria-label="${t('share')}">${icon('share')}</button><a class="rnd" href="#edit-${x.id}" aria-label="${t('edit')}">${icon('edit')}</a></div>${art(x)}</div>${big(x, 'div', 'over')}`;
    if (x.kind === 'trip') {
      h += x.places.length || x.countries.length ? `<div class="row" style="margin-top:14px"><button class="btn alt" data-act="onmap" data-id="${x.id}">${icon('map')}${t('seeMap')}</button>${isPast(x) && !x.stamped ? `<button class="btn" data-act="stamp" data-id="${x.id}">${t('stampIt')}</button>` : ''}</div>` : '';
      if (!x.places.length) h += `<a class="blk addl" style="text-decoration:none" href="#edit-${x.id}">${icon('plus', 20)}${t('addCity')}</a>`;
      const n = daysBetween(today(), x.start); if (x.places.length && !isPast(x) && n < 16) h += `<section class="blk" id="wx" hidden><h2>${icon('weather')}${t('weather')}</h2></section>`;
      h += blk('plane', 'flights', x.flights.map(f => `<button class="ln" data-act="edl" data-v="flights" data-id="${f.id}"><div><b>${esc(f.from || '–')} ${lang() === 'zh' ? '到' : 'to'} ${esc(f.to || '–')}</b><small>${esc([f.no, f.date && fmt(f.date, { wd: 1 }), [f.dep, f.arr].filter(Boolean).join(' – ')].filter(Boolean).join(', '))}</small></div>${icon('chev', 18)}</button>`).join('') + add('flights', 'addFlight'));
      h += blk('bed', 'stays', x.stays.map(f => `<button class="ln" data-act="edl" data-v="stays" data-id="${f.id}"><div><b>${esc(f.name || '–')}</b><small>${esc([f.in && fmt(f.in), f.out && fmt(f.out)].filter(Boolean).join(' – '))}</small></div>${icon('chev', 18)}</button>`).join('') + add('stays', 'addStay'));
      const left = x.todo.filter(q => !q.done).length; h += blk('check', 'todo', x.todo.map(q => `<div class="ck"><label><input type="checkbox" data-act="tick" data-id="${q.id}" ${q.done ? 'checked' : ''}><span>${esc(q.text)}</span></label><button class="rnd" data-act="rmtodo" data-id="${q.id}" aria-label="${t('remove')}">${icon('close', 18)}</button></div>`).join('') + `<form class="inl" data-form="todo"><input id="todoIn" maxlength="200" placeholder="${t('addTodo')}" aria-label="${t('addTodo')}" enterkeyhint="done"><button class="btn alt" aria-label="${t('add')}">${icon('plus')}</button></form>${x.todo.length ? '' : `<button class="addl" data-act="pack">${icon('check', 20)}${t('packList')}</button>`}`, x.todo.length ? `${x.todo.length - left}/${x.todo.length}` : '');
      const pl = x.budget.reduce((s, b) => s + b.plan, 0), pd = x.budget.reduce((s, b) => s + b.paid, 0); h += blk('wallet', 'budget', (x.budget.length ? `<div class="meter"><i style="width:${Math.min(100, pl ? pd / pl * 100 : 0)}%"></i></div><div class="sum"><span>${t('paidL')} ${money(pd)}</span><span>${pl >= pd ? t('left', { n: money(pl - pd) }) : t('over', { n: money(pd - pl) })}</span></div>${x.end ? `<p class="fine">${t('planL')}: ${t('perDay', { n: money(pl / len(x)) })}</p>` : ''}` : '') + x.budget.map(b => `<button class="ln" data-act="edl" data-v="budget" data-id="${b.id}"><div><b>${esc(b.label || '–')}</b><small>${t('planL')} ${money(b.plan)}${lang() === 'zh' ? '，' : ', '}${t('paidL').toLowerCase()} ${money(b.paid)}</small></div>${icon('chev', 18)}</button>`).join('') + add('budget', 'addCost'), pl ? money(pl) : '');
    }
    h += blk('photo', 'photos', `${x.photos.length ? `<div class="pics">${x.photos.map(q => `<button data-act="pic" data-id="${q}" aria-label="${t('photos')}"><img data-photo="${q}" alt="">${x.cover === q ? `<span>${t('isCover')}</span>` : ''}</button>`).join('')}</div>` : ''}<button class="addl" data-act="addpic">${icon('plus', 20)}${t('addPhoto')}</button>`, x.photos.length || '');
    return h + blk('note', 'notes', `<textarea id="notes" style="margin-top:6px" placeholder="${t('notesPh')}" aria-label="${t('notes')}">${esc(x.notes)}</textarea>`);
  },
  new() { if (!draft?.isNew) { draft = store.blank('trip'); draft.start = ''; draft.isNew = true; } return form(); },
  edit(id) { const x = store.trip(id); if (!x) { location.replace('#trips'); return ''; } if (draft?.id !== id) draft = JSON.parse(JSON.stringify(x)); return form(); },
  preferences() {
    const s = S.settings, seg = (k, o) => `<div class="seg" role="group">${o.map(([v, l]) => `<button data-act="set" data-k="${k}" data-v="${v}" aria-pressed="${s[k] === v}">${l}</button>`).join('')}</div>`, f = (l, b) => `<div class="fld"><span class="lb">${t(l)}</span>${b}</div>`;
    return `<header class="top"><button class="rnd" style="margin-inline-start:-10px" data-act="back" aria-label="${t('back')}">${icon('back')}</button><h1>${t('settings')}</h1></header>` +
      f('sLang', seg('lang', [['zh', '中文'], ['en', 'English']])) + f('sTheme', seg('theme', [['auto', t('auto')], ['day', t('dayT')], ['night', t('nightT')]])) +
      f('sHome', `<button class="sw" style="width:100%" data-act="home"><span>${flag(s.home.cc)} ${esc(placeName(s.home))}${s.home.iata ? ` (${s.home.iata})` : ''}</span>${icon('chev', 18)}</button>`) +
      `<div class="fld"><label for="nm">${t('sName')}</label><input id="nm" maxlength="40" value="${esc(s.name)}" autocomplete="off"></div>` +
      `<section class="blk" style="margin-top:22px"><h2>${t('sData')}</h2><p class="fine">${t('sDataP')}</p><p class="fine">${s.backup ? t('lastBackup', { d: fmt(s.backup, { year: true }) }) : t('neverBackup')}</p><div class="row" style="margin-top:12px"><button class="btn" data-act="backup">${t('backup')}</button><button class="btn alt" data-act="file">${t('restore')}</button></div><div style="margin-top:8px"><button class="addl" data-act="copyb">${t('copyB')}</button><button class="addl" data-act="paste">${t('paste')}</button><button class="addl" data-act="wipe">${icon('trash', 20)}${t('wipe')}</button></div></section><p class="fine" style="margin-top:18px;color:var(--on)">${t('credits')}</p>`;
  }
};
const mapList = () => { const c = coming(), p = past(); return (mapFilter === 'upcoming' ? c : mapFilter === 'been' ? p : [...p.slice().reverse(), ...c]); };
const recap = p => { const cc = [...new Set(p.slice().reverse().flatMap(ccs))]; return { cc, trips: p.length, days: p.reduce((s, x) => s + len(x), 0), km: Math.round(p.reduce((s, x) => s + km(x), 0)), noEnd: trips().some(x => !x.end), noCity: p.filter(x => !x.places.length).length }; };

/* ---------- add and edit ---------- */
const HINT = { IS: 'aurora', NO: 'aurora', FI: 'aurora', KH: 'temple', MM: 'temple', IN: 'palace', BD: 'market', UZ: 'palace', IR: 'palace', TR: 'palace', NZ: 'mountains', CH: 'mountains', NP: 'mountains', BT: 'mountains', AT: 'mountains', CA: 'mountains', MV: 'coast', FJ: 'coast', PH: 'coast', GR: 'coast', AU: 'road', EG: 'desert', AE: 'desert', SA: 'desert', JO: 'desert', OM: 'desert', MN: 'desert', TW: 'market', VN: 'market', 'Mount Rinjani': 'volcano', 'Mount Bromo': 'volcano', 'Chiang Mai': 'temple', Bali: 'sunrise', Lombok: 'sunrise', Hakone: 'onsen', Kyoto: 'temple', Jeju: 'volcano', Sydney: 'city', Melbourne: 'city', Phuket: 'coast', Krabi: 'coast', 'Koh Samui': 'coast', Langkawi: 'sunrise', 'Kota Kinabalu': 'sunrise', 'Hoi An': 'market', Patagonia: 'mountains', 'El Chalten': 'mountains', 'El Calafate': 'mountains', Bagan: 'temple', Petra: 'desert' };
function stopsHTML() { return draft.places.map((p, i) => `<li><span>${flag(p.cc)}</span><b>${esc(placeName(p))}</b><button type="button" class="rnd" data-act="up" data-i="${i}" ${i ? '' : 'disabled'} aria-label="↑">${icon('up', 20)}</button><button type="button" class="rnd" data-act="rmp" data-i="${i}" aria-label="${t('remove')}">${icon('close', 20)}</button></li>`).join('') + draft.countries.map((c, i) => `<li><span>${flag(c)}</span><b>${esc(countryName(c))}</b><button type="button" class="rnd" data-act="rmc" data-i="${i}" aria-label="${t('remove')}">${icon('close', 20)}</button></li>`).join(''); }
const scenesHTML = () => Object.keys(SCENES).map(k => `<button type="button" data-act="scene" data-v="${k}" aria-pressed="${draft.scene === k}"><div class="art">${sceneSVG(k)}</div>${t('sc_' + k)}</button>`).join('');
function form() {
  const x = draft, day = x.kind === 'day', isNew = x.isNew, inp = (id, l, type, v, e = '') => `<div class="fld"><label for="${id}">${t(l)}</label><input id="${id}" type="${type}" value="${esc(v)}" ${e}></div>`;
  return `<header class="top"><button class="rnd" style="margin-inline-start:-10px" data-act="cancel" aria-label="${t('cancel')}">${icon('close')}</button><h1>${t(isNew ? (day ? 'newDay' : 'newTrip') : day ? 'editDay' : 'editTrip')}</h1><button class="btn" data-act="save">${t('save')}</button></header>
  ${isNew ? `<div class="seg" style="background:var(--card)" role="group">${[['trip', 'kTrip'], ['day', 'kDay']].map(([v, l]) => `<button data-act="kind" data-v="${v}" aria-pressed="${x.kind === v}">${t(l)}</button>`).join('')}</div>` : ''}
  ${day ? '' : `<div class="fld"><label for="ps">${t('fPlaces')}</label><ul class="stops" id="stops">${stopsHTML()}</ul><input id="ps" type="search" autocomplete="off" autocorrect="off" placeholder="${t('fPlacesPh')}"><div id="res"></div></div>`}
  ${day ? inp('f-start', 'fDate', 'date', x.start) + `<div class="fld"><label class="sw" style="font-size:15px;color:var(--ink)"><span>${t('fRepeat')}</span><input type="checkbox" id="f-rep" ${x.repeat ? 'checked' : ''}></label></div>` : `<div class="two">${inp('f-start', 'depart', 'date', x.start)}${inp('f-end', 'ret', 'date', x.end)}</div>`}
  <div class="two" style="grid-template-columns:2fr 1fr">${inp('f-title', 'fTitle', 'text', x.title, `maxlength="80" placeholder="${t(day ? 'fTitleDay' : 'fTitlePh')}"`)}${inp('f-emoji', 'fEmoji', 'text', x.emoji, 'maxlength="24" placeholder="🙋🏻‍♂️🌅"')}</div>
  ${day ? '' : `<div class="fld"><span class="lb">${t('withWho')}</span><div class="seg" role="group">${['solo', 'couple', 'friends', 'family'].map(k => `<button data-act="with" data-v="${k}" aria-pressed="${x.with === k}">${t(k)}</button>`).join('')}</div></div>`}
  <div class="fld"><span class="lb">${t('fScene')}</span><div class="scs" id="scs">${scenesHTML()}</div></div>
  ${isNew ? '' : `<button class="btn bad wide" style="margin-top:24px" data-act="del">${icon('trash')}${t('del')}</button>`}`;
}
const press = (b, sel) => $$(sel).forEach(q => q.setAttribute('aria-pressed', q === b));
function picker(input, box, done, countries) { // city search used by the form and by settings
  let ctl, tm; const show = (l, note) => { box.innerHTML = l.length || note ? `<div class="res">${l.map((p, i) => `<button type="button" data-i="${i}"><span class="f">${flag(p.cc)}</span><span>${esc(p.country ? countryName(p.cc) : placeName(p))}<small>${esc(p.country ? t('fCountry') : [p.admin, countryName(p.cc)].filter(Boolean).join(', '))}</small></span></button>`).join('')}${note ? `<p>${note}</p>` : ''}</div>` : ''; $$('button', box).forEach(b => b.onclick = async () => { const p = l[b.dataset.i]; input.value = ''; box.innerHTML = ''; ctl?.abort(); done(p.country ? p : await geo.otherName(p)); }); };
  input.oninput = () => {
    clearTimeout(tm); ctl?.abort(); const q = input.value.trim(); if (!q) return show([]); const loc = geo.searchLocal(q), lc = q.toLowerCase(), cs = countries && q.length > 1 ? geo.countryList().filter(c => [countryName(c.cc, 'en').toLowerCase(), countryName(c.cc, 'zh')].some(n => n.startsWith(lc))).slice(0, 2).map(c => ({ ...c, country: true })) : [], base = [...loc, ...cs]; if (q.length < 2) return show(base); if (!navigator.onLine) return show(base, t('offline')); show(base, base.length > 5 ? '' : t('online'));
    tm = setTimeout(async () => { ctl = new AbortController(); const c = ctl; try { const o = (await geo.searchOnline(q, c.signal)).filter(p => !loc.some(l => l.cc === p.cc && geo.km(l, p) < 25)); if (!c.signal.aborted) show([...base, ...o].slice(0, 12), base.length + o.length ? '' : t('none')); } catch { if (!c.signal.aborted) show(base, base.length ? '' : t('offline')); } }, 380);
  };
}
function bindForm() {
  const x = draft, on = (id, f) => { const e = $(id); if (e) e.oninput = () => f(e); }; on('#f-start', e => { x.start = e.value; const n = $('#f-end'); if (n) { n.min = e.value; } }); on('#f-end', e => x.end = e.value); on('#f-title', e => x.title = e.value); on('#f-emoji', e => x.emoji = e.value); on('#f-rep', e => x.repeat = e.checked);
  if ($('#ps')) picker($('#ps'), $('#res'), p => { if (p.country) { if (!x.countries.includes(p.cc)) x.countries.push(p.cc); } else { const c = store.cleanPlace(p); if (c) x.places.push(c); x.countries = x.countries.filter(k => k !== p.cc); } if (x.isNew && !x.sceneSet) { const f = x.places[0]; x.scene = HINT[f?.en] || HINT[f?.cc || x.countries[0]] || 'city'; $('#scs').innerHTML = scenesHTML(); } $('#stops').innerHTML = stopsHTML(); }, true);
}
function saveDraft() {
  const x = draft; if (!isDate(x.start)) { $('#f-start').focus(); return toast(t('needDate')); } if (x.end && x.end < x.start) { $('#f-end').focus(); return toast(t('badEnd')); } if (x.kind === 'day' && !x.title.trim()) { $('#f-title').focus(); return toast(t('needTitle')); }
  x.title = x.title.trim(); if (x.kind === 'day') { x.end = ''; x.places = []; x.countries = []; } else x.repeat = false; const c = store.cleanTrip(x), i = S.trips.findIndex(q => q.id === c.id), isNew = i < 0; isNew ? S.trips.push(c) : S.trips[i] = c; draft = null; persist(); isNew ? location.replace('#trips') : history.back(); toast(t('saved'));
}

/* ---------- sheets ---------- */
function sheet(h, body) { dlg.innerHTML = `<div class="dg"><header><h2>${esc(h)}</h2><button class="rnd" data-act="closed" aria-label="${t('close')}">${icon('close')}</button></header>${body}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; return dlg; }
const closeSheet = () => dlg.open && dlg.close();
const FIELDS = { flights: ['addFlight', [['no', 'flightNo', 'text', 'SQ 106'], ['date', 'date', 'date'], ['from', 'from', 'text'], ['to', 'to', 'text'], ['dep', 'depT', 'time'], ['arr', 'arrT', 'time']]], stays: ['addStay', [['name', 'name', 'text'], ['in', 'checkin', 'date'], ['out', 'checkout', 'date']]], budget: ['addCost', [['label', 'item', 'text'], ['plan', 'plan', 'number'], ['paid', 'paid', 'number']]] };
function editLine(x, k, id) {
  const old = x[k].find(q => q.id === id), [h, fs] = FIELDS[k], v = old || { date: x.start, in: x.start, out: x.end, from: k === 'flights' ? (x.flights.length ? x.flights.at(-1).to : S.settings.home.iata || placeName(S.settings.home)) : '', to: k === 'flights' ? (x.flights.length ? S.settings.home.iata || placeName(S.settings.home) : x.places[0] ? x.places[0].iata || placeName(x.places[0]) : '') : '' };
  if (!old && x.flights.length && k === 'flights') v.date = x.end || x.start; const f = ([n, l, ty, ph]) => `<div class="fld"><label for="e-${n}">${t(l)}</label><input id="e-${n}" name="${n}" type="${ty}" ${ty === 'number' ? 'inputmode="decimal" step="any" min="0"' : ''} value="${esc(v[n] || '')}" ${ph ? `placeholder="${ph}"` : ''} autocomplete="off"></div>`;
  sheet(old ? t('edit') : t(h), `<form id="lf">${k === 'stays' ? f(fs[0]) + `<div class="two">${f(fs[1])}${f(fs[2])}</div>` : k === 'budget' ? f(fs[0]) + `<div class="two">${f(fs[1])}${f(fs[2])}</div>` : `<div class="two">${fs.map(f).join('')}</div>`}<div class="row">${old ? `<button type="button" class="btn bad" id="ldel">${t('del')}</button>` : ''}<button class="btn">${t('save')}</button></div></form>`);
  $('#lf').onsubmit = e => { e.preventDefault(); const o = Object.fromEntries(new FormData(e.target)); if (!Object.entries(o).some(([n, q]) => q && !['date', 'in', 'out'].includes(n))) return closeSheet(); const c = store.cleanTrip({ ...x, [k]: [{ ...o, id: old?.id || uid() }] })[k][0]; old ? Object.assign(old, c) : x[k].push(c); if (k === 'flights') x.flights.sort((a, b) => (a.date + a.dep).localeCompare(b.date + b.dep)); persist(); closeSheet(); render(true); };
  if (old) $('#ldel').onclick = () => { x[k] = x[k].filter(q => q !== old); persist(); closeSheet(); render(true); };
}
async function saveFile(blob, name) { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4); return true; }
async function shareSheet(x, rec) {
  const { ticketCard, mapCard, stampCard, recapCard, toBlob } = await import('./share.js'); let kind = rec ? 'recap' : isPast(x) && x.kind === 'trip' ? 'shStamp' : 'shTicket', tall = false, blob = null, run = 0;
  const kinds = rec ? [] : x.kind === 'day' ? [] : ['shTicket', ...(x.places.length ? ['shMap'] : []), ...(isPast(x) ? ['shStamp'] : [])];
  sheet(t('shTitle'), `${kinds.length > 1 ? `<div class="seg" role="group" style="margin-top:8px">${kinds.map(k => `<button data-k="${k}" aria-pressed="${k === kind}">${t(k)}</button>`).join('')}</div>` : ''}<div class="seg" role="group" style="margin-top:8px"><button data-t="" aria-pressed="true">${t('sh34')}</button><button data-t="1" aria-pressed="false">${t('sh916')}</button></div><img id="shot" alt="${t('shTitle')}"><button class="btn wide" id="shgo" disabled>${t('shSave')}</button>`);
  const make = async () => {
    const me = ++run; $('#shgo').disabled = true; try {
      let c; if (rec) c = await recapCard({ ...rec, title: statYear ? t('recapT', { y: statYear }) : t('recapAll') }, tall); else { const p = phase(x), info = { title: title(x), emoji: emo(x), dates: dates(x), past: isPast(x), km: km(x) ? `${num(km(x))} km` : '', n: p.k === 'today' ? t(x.kind === 'day' ? 'today' : 'leaveToday') : p.n, unit: p.k === 'before' ? t(x.kind === 'day' ? (p.n === 1 ? 'day' : 'daysLeft') : p.n === 1 ? 'toGo1' : 'toGo') : p.k === 'during' ? t('dayN', p) : p.k === 'after' ? agoUnit(p.n) : '' }; c = await (kind === 'shMap' ? mapCard : kind === 'shStamp' ? stampCard : ticketCard)(x, tall, info); }
      const b = await toBlob(c); if (me !== run || !dlg.open) return; blob = b; const u = URL.createObjectURL(b), im = $('#shot'); im.onload = () => URL.revokeObjectURL(u); im.src = u; $('#shgo').disabled = false;
    } catch (e) { console.error(e); if (me === run) toast(t('shFail')); }
  };
  $$('[data-k]', dlg).forEach(b => b.onclick = () => { kind = b.dataset.k; press(b, '#dlg [data-k]'); make(); }); $$('[data-t]', dlg).forEach(b => b.onclick = () => { tall = !!b.dataset.t; press(b, '#dlg [data-t]'); make(); });
  $('#shgo').onclick = async () => { if (await saveFile(blob, `departures-${rec ? statYear || 'recap' : x.start}.jpg`)) { closeSheet(); } }; make();
}
function ask(h, p, btns) { sheet(h, `<p>${esc(p)}</p><div class="row">${btns.map(([l, c], i) => `<button class="btn ${c}" data-b="${i}">${esc(l)}</button>`).join('')}</div>`); return new Promise(r => { $$('[data-b]', dlg).forEach(b => b.onclick = () => { r(+b.dataset.b); closeSheet(); }); const off = () => { if (dlg.open) return; dlg.removeEventListener('close', off); r(-1); }; dlg.addEventListener('close', off); /* a late close event from the sheet before this one is ignored */ }); }
async function loadText(txt) {
  const b = store.readBackup(txt); if (!b) return toast(t('badFile')); let rep = true; if (S.trips.length) { const k = await ask(t('mergeT'), t('mergeP', { n: b.n }), [[t('merge'), ''], [t('replace'), 'alt']]); if (k < 0) return; rep = k === 1; }
  await store.importAll(b.raw, rep); applyPrefs(); toast(t('loaded', { n: b.n })); if (location.hash && location.hash !== '#trips') location.hash = '#trips'; else render();
}

/* ---------- stamping ---------- */
async function stampTrip(x) {
  const o = document.createElement('div'); o.id = 'tear'; o.innerHTML = `<div class="pgx"><div class="stw" style="--r:${tilt(x)}deg">${stamp(x, { night: dark() })}</div></div><div class="half a">${big(x, 'div')}</div><div class="half b">${big(x, 'div')}</div>`; document.body.append(o); fillPhotos(o); x.stamped = true; persist();
  if (!calm()) { await wait(650); o.classList.add('rip'); await wait(760); } else $$('.half', o).forEach(e => e.remove()); o.classList.add('hit'); toast(t('stampDone')); await wait(1500); if (location.hash === '#passport') render(); else location.hash = '#passport'; o.remove();
}

/* ---------- taps ---------- */
const cur = () => store.trip(location.hash.slice(6));
let filePick; const chooser = (accept, multi) => new Promise(r => { filePick?.remove(); filePick = Object.assign(document.createElement('input'), { type: 'file', accept, multiple: multi, className: 'sr' }); filePick.onchange = () => r([...filePick.files]); document.body.append(filePick); filePick.click(); });
const A = {
  back() { history.length > 1 ? history.back() : location.replace('#trips'); }, cancel() { draft = null; A.back(); }, closed: closeSheet, save: saveDraft,
  kind(b) { draft.kind = b.dataset.v; if (!draft.sceneSet) draft.scene = b.dataset.v === 'day' ? 'party' : 'city'; render(true); }, with(b) { draft.with = b.dataset.v; press(b, '[data-act=with]'); }, scene(b) { draft.scene = b.dataset.v; draft.sceneSet = 1; press(b, '[data-act=scene]'); },
  up(b) { const i = +b.dataset.i;[draft.places[i - 1], draft.places[i]] = [draft.places[i], draft.places[i - 1]]; $('#stops').innerHTML = stopsHTML(); }, rmp(b) { draft.places.splice(b.dataset.i, 1); $('#stops').innerHTML = stopsHTML(); }, rmc(b) { draft.countries.splice(b.dataset.i, 1); $('#stops').innerHTML = stopsHTML(); },
  async del() { const x = store.trip(draft.id); if (await ask(t('delTrip'), t('delTripP'), [[t('del'), ''], [t('cancel'), 'alt']]) !== 0) return; const i = S.trips.indexOf(x); S.trips.splice(i, 1); draft = null; persist(); location.hash = '#trips'; toast(t('deleted'), t('undo'), () => { S.trips.splice(i, 0, x); persist(); render(); }); },
  mf(b) { mapFilter = b.dataset.v; mapSel = null; render(); }, proj() { map.setProj(map.getProj() === 'globe' ? 'mercator' : 'globe'); const b = $('[data-act=proj]'); b.innerHTML = icon(map.getProj() === 'globe' ? 'layers' : 'map', 24); b.ariaLabel = t(map.getProj() === 'globe' ? 'flat' : 'globe'); },
  onmap(b) { mapSel = b.dataset.id; mapFilter = 'all'; location.hash = '#map'; }, sy(b) { statYear = b.dataset.v; render(true); }, recap() { shareSheet(null, recap(past().filter(x => !statYear || x.start.startsWith(statYear)))); },
  stamp(b) { stampTrip(store.trip(b.dataset.id)); }, share(b) { shareSheet(store.trip(b.dataset.id)); }, add(b) { editLine(cur(), b.dataset.v); }, edl(b) { editLine(cur(), b.dataset.v, b.dataset.id); },
  tick(b) { const x = cur(), q = x.todo.find(y => y.id === b.dataset.id); q.done = b.checked; persist(); $('#b-todo h2 em').textContent = `${x.todo.filter(y => y.done).length}/${x.todo.length}`; }, rmtodo(b) { const x = cur(); x.todo = x.todo.filter(q => q.id !== b.dataset.id); persist(); render(true); }, pack() { cur().todo.push(...PACK.map(p => ({ id: uid(), text: pick(p), done: false }))); persist(); render(true); },
  async addpic() { const x = cur(), fs = await chooser('image/*', true); for (const f of fs) { try { x.photos.push(await store.addPhoto(f)); } catch { toast(t('shFail')); } } if (!x.cover && x.photos.length) x.cover = x.photos[0]; persist(); render(true); },
  async pic(b) { const x = cur(), id = b.dataset.id, is = x.cover === id; sheet(t('photos'), `<img class="full" alt="" src="${await store.photoURL(id)}"><div class="row"><button class="btn bad" id="pdel">${t('del')}</button><button class="btn" id="pcov">${t(is ? 'noCover' : 'setCover')}</button></div>`); $('#pcov').onclick = () => { x.cover = is ? '' : id; persist(); closeSheet(); render(true); toast(t('coverSet')); }; $('#pdel').onclick = async () => { x.photos = x.photos.filter(q => q !== id); if (is) x.cover = ''; persist(); closeSheet(); await store.dropPhoto(id); render(true); }; },
  set(b) { S.settings[b.dataset.k] = b.dataset.v; persist(); applyPrefs(); render(true); map.restyle(); },
  home() { sheet(t('sHome'), `<div class="fld"><input id="hs" type="search" autocomplete="off" placeholder="${t('fPlacesPh')}" aria-label="${t('sHome')}"><div id="hr"></div></div><div style="height:36dvh"></div>`); picker($('#hs'), $('#hr'), p => { S.settings.home = store.cleanPlace(p); persist(); closeSheet(); render(true); }); $('#hs').focus(); },
  async backup() { const n = `departures-${today()}.json`; sheet(t('backup'), `<p class="fine">${n}</p><button class="btn wide" id="bgo" disabled style="margin-top:16px">${t('shSave')}</button>`); const b = new Blob([await store.exportAll(true)], { type: 'application/json' }), g = $('#bgo'); if (!g) return; g.disabled = false; g.onclick = async () => { if (await saveFile(b, n)) { S.settings.backup = today(); persist(); closeSheet(); render(true); } }; },
  async copyb() { const s = await store.exportAll(false); try { await navigator.clipboard.writeText(s); toast(t('copied')); } catch { toast(t('copyFail')); } },
  paste() { sheet(t('paste'), `<p class="fine">${t('pasteP')}</p><textarea id="pt" aria-label="${t('paste')}" style="margin-top:10px"></textarea><div class="row"><button class="btn" id="pgo">${t('load')}</button></div>`); $('#pgo').onclick = () => { const v = $('#pt').value; closeSheet(); loadText(v); }; },
  async file() { const [f] = await chooser('.json,application/json,text/plain', false); if (f) loadText(await f.text()); },
  async wipe() { if (await ask(t('wipe'), t('wipeP'), [[t('wipe'), ''], [t('cancel'), 'alt']]) === 0) { await store.wipe(); location.hash = '#trips'; toast(t('deleted')); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) A[b.dataset.act]?.(b); if (e.target === dlg) closeSheet(); });
document.addEventListener('submit', e => { if (e.target.dataset.form === 'todo') { e.preventDefault(); const v = $('#todoIn').value.trim(); if (!v) return; cur().todo.push({ id: uid(), text: v, done: false }); persist(); render(true); $('#todoIn').focus(); } });
const persist = () => store.save().then(ok => ok || toast(t('diskFail')));

/* ---------- frame ---------- */
const mq = matchMedia('(prefers-color-scheme:dark)'), dark = () => S.settings.theme === 'night' || S.settings.theme === 'auto' && mq.matches;
function applyPrefs() { setLang(S.settings.lang); root.dataset.sky = dark() ? 'night' : 'day'; document.title = t('app'); $('#tabs').innerHTML = [['trips', 'ticket', 'tabTrips'], ['map', 'map', 'tabMap'], 0, ['passport', 'passport', 'tabPassport'], ['stats', 'stats', 'tabStats']].map(q => q ? `<a href="#${q[0]}" data-tab="${q[0]}">${icon(q[1], 24)}${t(q[2])}</a>` : `<a href="#new" class="plus" aria-label="${t('add')}">${icon('plus', 26)}</a>`).join(''); }
mq.addEventListener('change', () => { if (S.settings.theme === 'auto') { applyPrefs(); render(true); map.restyle(); } });
const TABS = ['trips', 'map', 'passport', 'stats'], scrolls = {}; let was = '', wasTab = '';
function render(keep) {
  const [name, ...r] = (location.hash.slice(1) || 'trips').split('-'), id = r.join('-'), n = V[name] ? name : 'trips', key = location.hash; if (!keep) { scrolls[was] = scrollY; closeSheet(); } const y = keep ? scrollY : 0;
  if (n !== 'new' && n !== 'edit') draft = null; const tab = TABS.includes(n) ? n : 'trips'; root.dataset.tab = tab; root.classList.toggle('sub', !TABS.includes(n)); view.innerHTML = V[n](id); fillPhotos(view); $$('#tabs a[data-tab]').forEach(a => a.dataset.tab === n ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, keep ? y : TABS.includes(n) ? scrolls[key] || 0 : 0); was = key; $('meta[name=theme-color]').content = n === 'trip' ? getComputedStyle(root).getPropertyValue('--card').trim() : getComputedStyle(root).getPropertyValue(tab === 'passport' ? '--leather' : tab === 'stats' ? '--sign' : '--sky').trim();
  if (n === 'new' || n === 'edit') bindForm(); if (n === 'map') showMap(); if (n === 'trip') { const x = store.trip(id), a = $('#notes'); if (a) a.onchange = () => { x.notes = a.value; persist(); }; if ($('#wx')) weather(x); } if (n === 'preferences') $('#nm').onchange = e => { S.settings.name = e.target.value.trim(); persist(); };
}
async function weather(x) { try { const p = x.places[0], to = x.end || addDays(x.start, 2), d = await geo.forecast(p, x.start > today() ? x.start : today(), to), b = $('#wx'); if (!b || !d.length) return; b.hidden = false; b.innerHTML = `<h2>${icon('weather')}${t('weather')}<em>${esc(placeName(p))}</em></h2><div class="wx">${d.map(q => `<div>${fmt(q.d, { year: false })}<b>${geo.wxEmoji(q.code)}</b><strong>${Math.round(q.hi)}° / ${Math.round(q.lo)}°</strong><br>${q.rain == null ? '' : t('rain', { n: q.rain })}</div>`).join('')}</div><p class="fine">${t('wxNote')}</p>`; } catch { } }
async function showMap() {
  const car = $('.car'), card = () => mapSel ? $(`[data-card="${mapSel}"]`, car) : $(`[data-card="${(mapList().find(x => !isPast(x)) || mapList()[0])?.id}"]`, car), centre = sm => { const c = card(); if (c) car.scrollTo({ left: c.offsetLeft - (car.clientWidth - c.offsetWidth) / 2, behavior: sm && !calm() ? 'smooth' : 'instant' }); }; centre(false);
  const go = mv => map.draw(mapList().map(x => ({ x, past: isPast(x) })), mapSel, mv); let tm, first = true; car.onpointerdown = car.ontouchstart = car.onwheel = () => first = false; car.onscroll = () => { if (first) return; clearTimeout(tm); tm = setTimeout(() => { const m = car.scrollLeft + car.clientWidth / 2, c = $$('[data-card]', car).sort((a, b) => Math.abs(a.offsetLeft + a.offsetWidth / 2 - m) - Math.abs(b.offsetLeft + b.offsetWidth / 2 - m))[0]; if (c && c.dataset.card !== mapSel) { mapSel = c.dataset.card; go(true); } }, 140); };
  try { await map.openMap($('#map')); map.onPick(id => { if (id === mapSel) location.hash = `#trip-${id}`; else { mapSel = id; first = true; centre(true); go(true); } }); map.resize(); if (root.dataset.tab === 'map') go(true); } catch (e) { console.error(e); toast(t('mapFail')); }
}
addEventListener('hashchange', () => render());
let day = today(); document.addEventListener('visibilitychange', () => { if (!document.hidden && day !== today()) { day = today(); render(true); } else if (document.hidden) { const a = $('#notes'); a && document.activeElement === a && a.onchange?.(); } });
const wave = () => { const l = (i, c) => { let d = ''; for (let x = 0; x <= 200; x += 5) d += `${x ? 'L' : 'M'}${x} ${(i * 10 + Math.sin(x / 200 * Math.PI * 4 + i * .628) * 6).toFixed(1)}`; return `<path d="${d}" fill="none" stroke="${c}" stroke-width=".8"/>`; }; root.style.setProperty('--wave', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">${Array.from({ length: 22 }, (_, i) => l(i - 1, i % 2 ? '#8FA8DC' : '#E39BB4')).join('')}</svg>`)}")`); };

await Promise.all([store.boot(), geo.loadPlaces()]); await store.gc(); inkMask(); wave(); applyPrefs(); render(); $('#boot')?.remove();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').then(r => {
  const sw = navigator.serviceWorker, had = !!sw.controller; let done = false;
  const use = w => { sw.addEventListener('controllerchange', () => { if (!done) { done = true; location.reload(); } }); w.postMessage('go'); };
  if (r.waiting && had) return use(r.waiting); // downloaded last time: apply it now, before anything is typed
  const see = w => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && had) toast(t('update'), t('reload'), () => use(w)); });
  see(r.installing); r.addEventListener('updatefound', () => see(r.installing));
  document.addEventListener('visibilitychange', () => document.hidden || r.update().catch(() => { }));
}).catch(() => { });
