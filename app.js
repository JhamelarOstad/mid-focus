'use strict';
const $ = s => document.querySelector(s), T = Core.Timer, MIN = Core.MIN;
const el = (tag, p, ...kids) => {
  const e = document.createElement(tag);
  for (const k in p || {}) {
    if (k === 'on') for (const n in p.on) e.addEventListener(n, p.on[n]);
    else if (k === 'style' || k.includes('-') || k === 'for' || k === 'list') e.setAttribute(k, p[k]); else e[k] = p[k];
  }
  e.append(...kids.flat().filter(k => k != null && k !== false)); return e;
};
const svg = d => { const s = document.createElement('template'); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return s.content.firstChild; }; /* only ever given the constants below */
const IC = { get: '<path d="M12 4v11m-5-4.500 5 5 5-5M5 20h14"/>', play: '<path d="M7.500 4.200v15.600a1 1 0 0 0 1.500.8l12-7.800a1 1 0 0 0 0-1.600l-12-7.800a1 1 0 0 0-1.500.8z"/>', pause: '<rect x="5" y="4" width="5" height="16" rx="1.600"/><rect x="14" y="4" width="5" height="16" rx="1.600"/>', skip: '<path d="m6 5 9 7-9 7zM19 5v14"/>', done: '<path d="m5 12.500 4.500 4.500L19 7"/>', down: '<path d="m7 10 5 5 5-5"/>', left: '<path d="m14 6-6 6 6 6"/>', right: '<path d="m10 6 6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>' };

/* ---------- saved data ---------- */
const coarse = matchMedia('(pointer:coarse)').matches;
const RINGS = { hassium: 'Hassium', rise: 'Rise', bowl: 'Bowl', drops: 'Drops', bloom: 'Bloom', tide: 'Tide', knock: 'Knock' };
const FONTS = { auto: 'Theme’s own', dots: 'Dot matrix', clean: 'Clean', thin: 'Thin', round: 'Rounded', serif: 'Serif', led: 'LED', holo: 'Holo', glass: 'Glass', aero: 'Aero', player: 'Player', counter: 'Counter', flip: 'Flip', wheel: 'Wheel', outline: 'Outline', brick: 'Brick', ascii: 'ASCII' };
const FXS = { none: 'None', breathing: 'Breathing', snow: 'Snowfall', stars: 'Stars', blossom: 'Blossom' };
const COLORS = { White: '#FFFFFF', Amber: '#FFB13D', Red: '#FF5A52', Green: '#45D483', Cyan: '#46CFE6', Blue: '#5B9BFF', Purple: '#A978FF', Pink: '#FF8FBA' };
const DEF = { dv: 4, focus: 25, short: 5, long: 15, cycles: 4, autoBreak: true, autoFocus: true, ring: 'hassium', vol: 80, vibrate: true, black: 10, awake: true, full: coarse, goal: 120, week: 0, font: 'auto', color: '#FFFFFF', shadow: true, glow: false, anim: true, fx: 'snow', bright: 80, pal: 'zimi', palColor: 'green', haptics: true };
const LIM = { dv: [4, 4], focus: [1, 180], short: [1, 15], long: [1, 60], cycles: [1, 10], ring: Object.keys(RINGS), vol: [0, 100], black: [0, 120], goal: [0, 960], week: [0, 6], color: 'hex', font: Object.keys(FONTS), fx: Object.keys(FXS), bright: [30, 100], pal: ['none', ...Object.keys(Pals.NAMES)], palColor: Pals.COLORS };
const K = 'midfocus.', mem = {};
let storageOk = true;
const store = {
  get(k) { try { const v = localStorage.getItem(K + k); return v == null ? null : JSON.parse(v); } catch (e) { return mem[k] || null; } },
  set(k, v) {
    mem[k] = v;
    try { localStorage.setItem(K + k, JSON.stringify(v)); return true; }
    catch (e) { if (storageOk) { storageOk = false; toast('This browser isn’t saving your data. Export a backup.', 'Export', exportData, 9000); } return false; }
  }
};
/* dv is the version of the defaults. Before 2 both auto-starts were off, so an "off" saved back then was only the old default. Before 3 the font was dot matrix until changed; now each theme brings its own clock. Before 4 the week started on Monday until changed. */
const readSet = v => { if (v && typeof v === 'object' && !(v.dv >= 4)) { v = Object.assign({}, v); if (!(v.dv >= 2)) for (const k of ['autoBreak', 'autoFocus']) if (!v[k]) delete v[k]; if (!(v.dv >= 3) && v.font === 'dots') delete v.font; if (v.week === 1) delete v.week; } return Core.settings(v, DEF, LIM); };
let st, db, tm, days, lastSub;
const freshDb = () => ({ sessions: [], subjects: [], exams: [], notes: {}, gone: {}, nu: {} });
function loadDb() {
  const v = store.get('data');
  try { db = v ? Core.clean(Object.assign({ app: 'midfocus' }, v), Infinity) : freshDb(); } catch (e) { db = freshDb(); }
  delete db.settings; days = Core.buildDays(db.sessions);
}
function load() {
  const s = store.get('settings'); st = readSet(s); loadDb();
  /* Saved at once and a moment newer than before, so the move to Sunday also wins in Drive. */
  if (s && s.week === 1 && !(s.dv >= 4)) { store.set('settings', st); store.set('setAt', (store.get('setAt') || 0) + 1); }
  lastSub = store.get('subject') || '';
  const t = store.get('timer');
  tm = t && typeof t === 'object' && ['pomo', 'watch'].includes(t.mode) && ['focus', 'short', 'long'].includes(t.phase) && [t.at, t.acc, t.len, t.cyc, t.n].every(Number.isFinite) && typeof t.sid === 'string' ? t : T.fresh(st, 'pomo');
  if (idle()) tm.sub = lastSub;
}
/* Another tab may have saved something since: always re-read before changing the history. */
function editDb(fn) { if (storageOk) loadDb(); fn(db); days = Core.buildDays(db.sessions); store.set('data', db); changed(); }
const changed = () => dispatchEvent(new Event('midfocus-change'));
const saveSt = () => { store.set('settings', st); store.set('setAt', Date.now()); changed(); };
/* Changes and deletions carry their time, so synced devices agree on the newest. */
const stamp = x => { x.u = Date.now(); return x; }, bury = (d, id) => { d.gone[id] = Date.now(); }, unbury = (d, x) => { delete d.gone[x.id]; return stamp(x); };
const saveTm = () => store.set('timer', tm);
const idle = () => !tm.run && tm.acc === 0;
const subj = id => db.subjects.find(s => s.id === id);
const subName = id => (subj(id) || { name: 'No subject' }).name;
const subColor = id => (subj(id) || { color: '#8A8290' }).color;

/* today's numbers, with the running piece added on top */
function allDays(now) {
  const l = T.live(tm, now); if (!l || db.sessions.some(x => x.id === l.id)) return days;
  const add = Core.buildDays([l]), out = Object.assign({}, days);
  for (const k in add) { const a = days[k] || { t: 0, by: {} }, by = Object.assign({}, a.by); for (const s in add[k].by) by[s] = (by[s] || 0) + add[k].by[s]; out[k] = { t: a.t + add[k].t, by }; }
  return out;
}
const dayT = (d, k) => d[k] ? d[k].t : 0;
/* The day off is kept with the cards, which load after this file. */
const offDays = () => { try { return Cards.rest(); } catch (e) { return Core.cleanCards(store.get('cards'), Date.now()).rest.v; } };
const streakOf = (d, k) => Core.streak(d, k, offDays());

/* ---------- timer actions ---------- */
const saveSeg = seg => seg && editDb(d => { if (!d.sessions.some(x => x.id === seg.id)) d.sessions.push(seg); });
const sidMs = sid => db.sessions.reduce((a, x) => a + (x.sid === sid ? x.e - x.s : 0), 0);
/* In a study room its clock counts: buttons ask the room, and the lengths are the room's. */
const inRoom = () => { const r = store.get('room'); return r && !r.wait ? r : null; }, roomTakes = what => !!inRoom() && typeof Rooms !== 'undefined' && Rooms.takes(what);
const lenSt = () => { const r = inRoom(); return r && r.cfg ? Object.assign({}, st, { focus: r.cfg.focus, short: r.cfg.short, long: r.cfg.long, cycles: r.cfg.every, autoBreak: true, autoFocus: true }) : st; };
function start() {
  if (tm.run || roomTakes('start')) return;
  unlockAudio(); askPersist();
  if (idle() && tm.mode === 'pomo') tm.len = st[tm.phase] * MIN;
  tm = T.start(tm, Date.now()); saveTm(); lastInput = Date.now();
  sync();
}
function pause() {
  if (!tm.run || roomTakes('pause')) return;
  const r = T.pause(tm, Date.now()); tm = r.t; saveTm(); saveSeg(r.seg); leaveBlack(); leaveFull(); sync();
}
function setPhase(phase, cyc) { tm = T.fresh(lenSt(), tm.mode, phase, cyc); tm.sub = lastSub; saveTm(); }
/* Stop early. Time already studied is kept, with a way to throw it away. */
function stopEarly(next) {
  if (roomTakes(next ? 'skip' : 'reset')) return;
  const wasFocus = tm.phase === 'focus';
  if (tm.run) { const r = T.pause(tm, Date.now()); tm = r.t; saveSeg(r.seg); }
  const sid = tm.sid, ms = wasFocus ? sidMs(sid) : 0;
  if (ms && ms < MIN) dropSid(sid);
  leaveFull();
  if (next) setPhase(...T.next(tm, st)); else setPhase(tm.phase, tm.cyc);
  sync();
  if (ms >= MIN) { if (tm.mode === 'watch' && next) finishSheet({ sid, ms, watch: true }); else toast(Core.dur(ms) + ' saved.', 'Discard', () => { dropSid(sid); sync(); }); }
}
function dropSid(sid) {
  const gone = db.sessions.filter(x => x.sid === sid), note = db.notes[sid];
  editDb(d => { d.sessions = d.sessions.filter(x => x.sid !== sid || bury(d, x.id)); if (d.notes[sid]) { delete d.notes[sid]; d.nu[sid] = Date.now(); } });
  return () => { editDb(d => { d.sessions.push(...gone.filter(g => !d.sessions.some(x => x.id === g.id)).map(g => unbury(d, g))); d.sessions.sort((a, b) => a.s - b.s); if (note) { d.notes[sid] = note; d.nu[sid] = Date.now(); } }); sync(); };
}
/* On the black screen nothing pops up; the offer waits until the person is back. */
let noteFor = '';
const askNote = sid => toast('Focus done.', 'Add note', () => noteSheet(sid));
/* The countdown reached zero, maybe while the app was asleep or closed. */
function complete() {
  const end = T.endAt(tm), late = Date.now() - end, was = tm.phase, sid = tm.sid, r = T.pause(tm, end);
  const before = streakOf(days, Core.dayKey(end));
  saveSeg(r.seg); tm = r.t;
  const ms = was === 'focus' ? sidMs(sid) : 0, today = Core.dayKey(Date.now()), grew = was === 'focus' && streakOf(days, today) > before;
  const [ph, cyc] = T.next(tm, lenSt()), room = inRoom();
  if (room) store.set('room', Object.assign(room, { n: room.n + 1, moved: Date.now() }));
  setPhase(ph, cyc);
  const away = late > 90000;
  /* Never start a focus on its own while nobody is there: that would count time nobody studied. */
  /* The long break ends the set: the next one waits for a tap, so a forgotten phone can't count all night. */
  const auto = room ? !away && was !== 'long' : ph === 'focus' ? st.autoFocus && !away && was !== 'long' : st.autoBreak;
  if (!away) ring();
  if (auto) {
    tm = T.start(tm, end); saveTm();
    if (Date.now() >= T.endAt(tm)) return complete();
    if (was === 'focus') { if (black) noteFor = sid; else askNote(sid); } else if (!black) toast('Break’s over. Focus started.');
  } else if (room) { leaveBlack(); leaveFull(); toast(was === 'focus' ? 'Focus done.' : 'Break’s over.'); } else { leaveBlack(); leaveFull(); if (was === 'focus') finishSheet({ sid, ms, away, grew }); else if (!sheetOpen()) breakOver(away); else toast('Break’s over.'); }
  sync();
}
function setMode(m) {
  if (m === tm.mode || roomTakes('mode')) return;
  const go = () => { tm = T.fresh(st, m); tm.sub = lastSub; saveTm(); sync(); };
  if (idle()) return go();
  stopEarly(false); go();
}
function setSubject(id) {
  lastSub = id; store.set('subject', id);
  if (tm.sub !== id) {
    if (tm.run) { const now = Date.now(), r = T.pause(tm, now); saveSeg(r.seg); tm = T.start(r.t, now); }
    tm.sub = id; saveTm();
  }
  sync();
}

/* ---------- ring ---------- */
const audio = new Audio(), ringUrl = {}; let unlocked = false, stopTimer = 0;
async function ringSrc(name) {
  /* held in memory, so it plays offline and at once */
  if (!ringUrl[name]) ringUrl[name] = fetch('rings/' + name + '.mp3').then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' }))).catch(() => { delete ringUrl[name]; return 'rings/' + name + '.mp3'; });
  return ringUrl[name];
}
async function unlockAudio() {
  const src = await ringSrc(st.ring); if (unlocked || !audio.paused) return;
  unlocked = true; audio.src = src; audio.muted = true;
  try { await audio.play(); if (audio.muted) audio.pause(); } catch (e) { unlocked = false; }
}
async function ring(name, test, loop) {
  const src = await ringSrc(name || st.ring);
  if (audio.src !== src) audio.src = src;
  audio.loop = !!loop; clearTimeout(loopT); if (loop) loopT = setTimeout(hushNow, 2 * MIN);
  audio.muted = false; audio.volume = st.vol / 100; audio.currentTime = 0;
  if (st.vol) audio.play().catch(() => {});
  if (!test && st.vibrate && navigator.vibrate) try { navigator.vibrate([220, 140, 220]); } catch (e) {}
}
let loopT = 0; const hush = () => { if (!audio.muted) audio.pause(); }, hushNow = () => { audio.loop = false; hush(); };

/* ---------- screen on, full screen, black screen ---------- */
let lock = null, lockBusy = false, lockTold = false, black = false, lastInput = Date.now(), shiftAt = 0, enterAt = 0, previewing = false;
async function keepAwake() {
  const want = (tm.run || black) && st.awake && !document.hidden && 'wakeLock' in navigator;
  if (!want) { if (lock) { const l = lock; lock = null; l.release().catch(() => {}); } return; }
  if (lock || lockBusy) return;
  lockBusy = true;
  try { const l = await navigator.wakeLock.request('screen'); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }
  catch (e) { if (!lockTold) { lockTold = true; toast('Your device won’t keep the screen on. Battery saver may be on.'); } }
  lockBusy = false;
  if (!((tm.run || black) && st.awake)) keepAwake();
}
/* Only the black screen hides the status bar. Browsers may refuse when nobody touched the page for a few seconds. */
const goFull = () => { const r = document.documentElement; if (st.full && r.requestFullscreen && !document.fullscreenElement) r.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (!black) leaveFull(); }).catch(() => {}); };
const leaveFull = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
let battery = null;
if (navigator.getBattery) navigator.getBattery().then(b => { battery = b; }).catch(() => {});
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const lowBat = () => !!battery && !battery.charging && battery.level <= .15;
const fxNow = () => calm.matches || lowBat() ? 'none' : st.fx;
function enterBlack(preview) {
  if (black) return;
  black = true; previewing = !!preview; enterAt = Date.now(); $('#black').hidden = false; document.body.classList.add('isblack');
  document.documentElement.classList.add('blackout'); hideMenu(); $('meta[name=theme-color]').content = '#000000'; $('#fxpv') && Effects.stop();
  shift(); draw(); Effects.start($('#fx'), fxNow()); Pals.enter(); goFull(); keepAwake();
}
function leaveBlack() {
  if (!black) return;
  black = false; leaveFull(); Effects.stop(); Pals.leave(); $('#black').hidden = true; document.body.classList.remove('isblack');
  document.documentElement.classList.remove('blackout'); $('meta[name=theme-color]').content = Look.bar(); lastInput = Date.now(); sync(); startPreview();
  if (noteFor) { const s = noteFor; noteFor = ''; if (sidMs(s) && !db.notes[s] && tm.run) askNote(s); }
}
/* Moves the time a little every minute so no pixel stays lit in one place. */
function shift() {
  shiftAt = Date.now(); const n = Math.floor(shiftAt / 60000) % 60, a = n * 2.4, h = $('#shift').clientHeight || innerHeight;
  $('#bclock').style.transform = `translate(${(Math.cos(a) * Math.min(14, innerWidth * .035)).toFixed(1)}px,${(Math.sin(a * 1.7) * Math.min(46, h * .06)).toFixed(1)}px)`; Pals.shift(a);
}
const typing = () => { const a = document.activeElement; return a && (a.isContentEditable || /INPUT|SELECT|TEXTAREA/.test(a.tagName)) && a.type !== 'checkbox' && a.type !== 'range'; };
let mx = null;
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchmove', 'input']) addEventListener(ev, () => { lastInput = Date.now(); hush(); }, { passive: true, capture: true });
addEventListener('scroll', () => { lastInput = Date.now(); }, { passive: true, capture: true });
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  if (!black) { mx = null; if (e.movementX || e.movementY) lastInput = Date.now(); return; }
  if (Date.now() - enterAt < 600) return;
  if (!mx) mx = [e.clientX, e.clientY]; else if (Math.hypot(e.clientX - mx[0], e.clientY - mx[1]) > 12) { mx = null; leaveBlack(); }
}, { passive: true });
$('#black').addEventListener('click', leaveBlack);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && black) leaveBlack(); });
/* ---------- haptics ----------
   buzz() checks the switch, haptic() does it. The Android app replaces haptic() with the phone's own effects.
   Kinds: tap, tick (each step), on, off, confirm, reject, send (a message). A button says its own with data-buzz, see feels(). */
const BUZZ = { tap: 8, tick: 5, on: 12, off: 8, confirm: [10, 60, 14], reject: [18, 50, 18], send: [6, 34, 12] };
function haptic(kind) { if (navigator.vibrate) navigator.vibrate(BUZZ[kind] || BUZZ.tap); }
function buzz(kind) { if (st.haptics) haptic(kind); }
const canBuzz = () => typeof Native !== 'undefined' || !!navigator.vibrate && coarse;
addEventListener('click', e => {
  const b = e.isTrusted && e.target.closest && e.target.closest('button,a.btn'); if (!b || b.disabled) return;
  if (b.dataset.buzz) return buzz(b.dataset.buzz);
  buzz(b.id === 'play' && !tm.run ? 'confirm' : b.closest('.step') ? 'tick' : b.classList.contains('bad') ? 'reject' : 'tap');
}, { capture: true, passive: true });
addEventListener('change', e => { const t = e.target; if (e.isTrusted && t.type === 'checkbox' && !t.dataset.quiet) buzz(t.checked ? 'on' : 'off'); else if (e.isTrusted && t.tagName === 'SELECT') buzz('tick'); }, { capture: true, passive: true });
addEventListener('input', e => { if (e.isTrusted && e.target.type === 'range') buzz('tick'); }, { capture: true, passive: true });
let sizeT = 0;
addEventListener('resize', () => { clearTimeout(sizeT); sizeT = setTimeout(resized, 120); });
function resized() { pill($('#nav'), $('#nav [aria-current]')); if (black) { shift(); Pals.resize(); Effects.start($('#fx'), fxNow()); } else startPreview(); }

/* ---------- drawing ---------- */
const clk = new Clock($('#clock')), bclk = new Clock($('#bclock')); bclk.el.classList.add('blk');
let page = 'timer', tickTimer = 0, shownDay = '';
const face = now => tm.mode === 'watch' ? Core.clock(T.elapsed(tm, now), true) : Core.clock(T.left(tm, now));
function put(e, s) { if (e.textContent !== s) e.textContent = s; }
const fontNow = () => st.font === 'auto' ? Look.clock() : st.font;
function draw() {
  const now = Date.now(), text = face(now);
  if (black) { bclk.set(text, fontNow(), st.anim); if (now - shiftAt >= 60000) shift(); Pals.update(text, tm.mode === 'watch' ? null : Math.ceil(T.left(tm, now) / 1000)); }
  else {
    clk.set(text, fontNow(), st.anim);
    const goal = st.goal * MIN, d = allDays(now), k = Core.dayKey(now), t = dayT(d, k);
    const watch = tm.mode === 'watch', done = watch ? (goal ? Math.min(1, t / goal) : 0) : T.elapsed(tm, now) / tm.len || 0; $('#bar i').style.transform = `scaleX(${done})`;
    /* for looks that draw a ring, a wave or a dial: how far it is, what a ring shows, and the minutes as degrees on a one-hour dial */
    if (Look.dial()) for (const [k, x] of [['--go', done.toFixed(4)], ['--ring', (watch ? done : 1 - done).toFixed(4)], ['--turn', ((watch ? T.elapsed(tm, now) : T.left(tm, now)) / 1e4).toFixed(1) + 'deg']]) hero.style.setProperty(k, x);
    if (page === 'timer') drawSide(d, k, t, goal);
    if (shownDay !== k) { shownDay = k; if (page === 'stats') statsPage(); examLine(); }
  }
  const title = tm.run ? text + (tm.phase === 'focus' ? ' Focus' : ' Break') : 'Just a Mid Focus App';
  if (document.title !== title) document.title = title;
}
const hero = $('.hero');
let sideKey = '';
const DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const barsOf = (keys, d, today) => { const max = Math.max(MIN * 30, ...keys.map(k => dayT(d, k))); return keys.map(k => [k, Math.round(dayT(d, k) / max * 100), k === today]); };
function drawSide(d, k, t, goal) {
  const keys = Core.weekKeys(k, st.week, 0), wk = keys.reduce((a, x) => a + dayT(d, x), 0), s = streakOf(d, k);
  const key = [k, Core.dur(t), Core.dur(wk), s, goal, st.week, goal && Math.floor(t / goal * 60)].join(); if (key === sideKey) return; sideKey = key;
  put($('#today strong'), Core.dur(t)); $('#today strong').dataset.goal = goal ? ' of ' + Core.dur(goal) : ''; put($('#streak strong'), s + (s === 1 ? ' day' : ' days'));
  $('#today .ring').replaceChildren(...(goal ? [goalRing(t / goal)] : []));
  $('#today').setAttribute('aria-label', 'Today ' + Core.dur(t) + (goal ? ', goal ' + Core.dur(goal) : ''));
  $('#week').replaceChildren(el('div', { className: 'row' }, el('h3', {}, 'This week'), el('b', {}, Core.dur(wk))),
    el('div', { className: 'bars' }, barsOf(keys, d, k).map(([q, h, now]) => el('div', { className: now ? 'now' : '' }, el('div', { className: 'col' }, el('i', { style: `height:${h}%` })), DN[Core.keyDate(q).getDay()][0]))));
}
function goalRing(f) {
  const g = svg('<circle cx="12" cy="12" r="9.200" style="stroke:var(--p);opacity:.22"/><circle cx="12" cy="12" r="9.200" style="stroke:var(--p)"/>'), c = g.lastChild, L = 57.8;
  c.setAttribute('stroke-dasharray', `${Math.min(1, f) * L} ${L + 9}`); if (f <= 0) c.remove(); g.style.strokeWidth = 3.2; return g;
}
function examLine() {
  const today = Core.dayKey(Date.now()), x = db.exams.filter(e => e.day >= today).sort((a, b) => a.day < b.day ? -1 : 1)[0], b = $('#exam');
  b.hidden = !x; if (x) { const n = Core.daysBetween(today, x.day); put(b, x.name + (n ? ` in ${n} day${n > 1 ? 's' : ''}` : ' is today')); }
}
/* Slides the white pill under the chosen button. */
function pill(box, b) { const p = box.querySelector('.pill'), w = b.offsetWidth; if (!w) return; p.style.width = w + 'px'; const x = b.offsetLeft + 'px', was = p.style.translate; if (was === x) return; p.style.translate = x;
  /* it stretches on the way, like a drop */
  if (was && p.animate && !calm.matches && !Look.retro()) p.animate({ scale: ['1 1', '1.16 .9', '1 1'] }, { duration: 380, easing: 'ease-in-out' }); }
/* Everything that changes on an action rather than every second. */
function sync() {
  const r = document.documentElement, watch = tm.mode === 'watch';
  r.style.setProperty('--tc', Look.deep() ? Core.onBlack(st.color) : Core.onGlass(st.color)); r.style.setProperty('--tb', Core.onBlack(st.color)); r.style.setProperty('--dim', st.bright / 100);
  /* lit: on a light page. tint: a colour was picked, so clocks with colours of their own take that one. */
  r.classList.toggle('tint', st.color !== '#FFFFFF'); clk.el.classList.toggle('lit', !Look.deep());
  r.classList.toggle('shadow', st.shadow); r.classList.toggle('glow', st.glow);
  for (const b of $('#mode').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === tm.mode);
  pill($('#mode'), $('#mode [aria-pressed=true]')); put($('#spin'), watch ? 'Stopwatch' : 'Timer');
  $('#subject').replaceChildren(el('i', { className: 'dot', style: 'background:' + subColor(tm.sub) }), el('span', {}, tm.sub ? subName(tm.sub) + (typeof Study === 'undefined' ? '' : Study.text()) : 'Choose a subject'), svg(IC.down));
  const play = $('#play'); if (play.dataset.r !== String(tm.run)) { play.dataset.r = tm.run; play.replaceChildren(svg(tm.run ? IC.pause : IC.play)); play.setAttribute('aria-label', tm.run ? 'Pause' : 'Start'); play.classList.add('pop'); }
  $('#skip').replaceChildren(svg(watch ? IC.done : IC.skip)); $('#skip').setAttribute('aria-label', watch ? 'Finish' : 'Skip');
  $('#reset').classList.toggle('off', idle() && (watch || !tm.cyc && tm.phase === 'focus')); $('#skip').classList.toggle('off', watch && idle());
  $('#reset').style.opacity = $('#skip').style.opacity = watch && idle() ? .45 : 1;
  put($('#phase'), watch ? (st.goal ? 'Daily goal' : 'Stopwatch') : { focus: 'Focus', short: 'Break', long: 'Long break' }[tm.phase]);
  put($('#cycle'), watch ? (st.goal ? Core.dur(st.goal * MIN) : '') : `Cycle ${Math.min(lenSt().cycles, tm.phase === 'focus' ? tm.cyc + 1 : Math.max(1, tm.cyc))} of ${lenSt().cycles}`);
  $('#bar').style.visibility = watch && !st.goal ? 'hidden' : '';
  examLine(); sideKey = ''; draw(); if (page === 'stats') statsPage(); keepAwake(); schedule(); dispatchEvent(new Event('midfocus-sync'));
}
/* One wake-up a second, lined up with the moment the digits change. */
const worker = (() => { try { const w = new Worker(URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearTimeout(t);if(e.data>=0)t=setTimeout(()=>postMessage(0),Math.min(e.data,2e9))}'], { type: 'text/javascript' }))); w.onmessage = tick; return w; } catch (e) { return null; } })();
function schedule() {
  clearTimeout(tickTimer);
  if (worker) worker.postMessage(tm.run && tm.mode === 'pomo' ? Math.max(0, T.endAt(tm) - Date.now()) + 5 : -1);
  if (!tm.run) { if (!document.hidden) tickTimer = setTimeout(tick, 30000); return; }
  const e = T.elapsed(tm, Date.now()), on = tm.mode === 'watch' ? 1000 - e % 1000 : (tm.len - e) % 1000 || 1000;
  tickTimer = setTimeout(tick, on + 8);
}
function tick() {
  if (tm.run && Date.now() >= T.endAt(tm)) return complete();
  draw();
  if (!black && tm.run && st.black && !document.hidden && document.hasFocus() && !sheetOpen() && !typing() && Date.now() - lastInput >= (page === 'timer' ? st.black : Math.max(30, st.black)) * 1000) enterBlack();
  if (black && lowBat() && Effects.running()) Effects.stop();
  schedule();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (onShut) onShut(); Effects.stop(); schedule(); return; }
  lastInput = Date.now(); if (black) Effects.start($('#fx'), fxNow()); else startPreview();
  keepAwake(); tick();
});
addEventListener('pageshow', e => { if (e.persisted) { load(); sync(); tick(); } });
addEventListener('storage', e => { if (!e.key || e.key.startsWith(K)) { load(); sync(); tick(); } });

/* ---------- toast and sheets ---------- */
/* Nothing is drawn while the app is out of sight, so the frame that shows a message can come long after its time is up. Hiding calls that frame off too. */
let toastT = 0, toastF = 0;
function toast(msg, act, fn, ms) {
  const t = $('#toast'), hide = () => { cancelAnimationFrame(toastF); t.classList.remove('show'); setTimeout(() => { if (!t.classList.contains('show')) try { t.hidePopover(); } catch (e) {} }, 300); };
  clearTimeout(toastT); cancelAnimationFrame(toastF); t.replaceChildren(el('span', {}, msg), act ? el('button', { onclick() { hide(); fn(); } }, act) : '');
  try { t.hidePopover(); } catch (e) {} try { t.showPopover(); } catch (e) {}
  toastF = requestAnimationFrame(() => t.classList.add('show')); toastT = setTimeout(hide, ms || (act ? 7000 : 3800));
}
const dlg = $('#sheet'); let onShut = null;
const sheetOpen = () => dlg.open;
function sheet(title, kids, shut) {
  const old = onShut; onShut = null; if (old) old();
  dlg.firstElementChild.replaceChildren(el('div', { className: 'row' }, el('h2', { tabIndex: -1, autofocus: true, style: 'outline:0' }, title), el('button', { className: 'x', 'aria-label': 'Close', onclick: closeSheet }, svg(IC.x))), ...kids.flat().filter(Boolean));
  dlg.setAttribute('aria-label', title); if (!dlg.open) { $('#app').style.transformOrigin = `50% ${scrollY + innerHeight / 2 - $('#app').offsetTop}px`; dlg.showModal(); } dlg.scrollTop = 0; onShut = shut || null;
}
/* The browser sends its own close event a frame late, so what was typed is saved here first. */
const shutNow = () => { const f = onShut; onShut = null; lastInput = Date.now(); if (f) f(); };
const closeSheet = () => { dlg.close(); shutNow(); };
dlg.addEventListener('close', () => { if (!dlg.open) shutNow(); });
dlg.addEventListener('click', e => { if (e.target === dlg) closeSheet(); });
const feels = (kind, b) => { b.dataset.buzz = kind; return b; };
const btn = (t, fn, c) => el('button', { className: 'btn ' + (c || ''), onclick: fn }, t);

const saveNote = (sid, v) => { v = Core.str(v, 140); if ((db.notes[sid] || '') !== v) { editDb(d => { if (v) d.notes[sid] = v; else delete d.notes[sid]; d.nu[sid] = Date.now(); }); if (page === 'stats') statsPage(); } };
const noteField = sid => el('input', { className: 'field', maxLength: 140, placeholder: 'What did you work on?', value: db.notes[sid] || '', 'aria-label': 'Session note', enterKeyHint: 'done', on: { keydown(e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); saveNote(sid, this.value); } } } });
function noteSheet(sid) { const f = noteField(sid); sheet('Session note', [f, btn('Save', closeSheet, 'pri')], () => saveNote(sid, f.value)); }
function finishSheet({ sid, ms, away, grew, watch }) {
  const f = noteField(sid), d = allDays(Date.now()), k = Core.dayKey(Date.now()), t = dayT(d, k), s = streakOf(d, k);
  const seg = db.sessions.find(x => x.sid === sid), goal = st.goal * MIN;
  sheet(away ? 'Finished while you were away.' : watch ? 'Nice work.' : 'Focus done.', [
    el('p', {}, `${Core.dur(ms)}${seg && seg.sub ? ' of ' + subName(seg.sub) : ''}. ${Core.dur(t)} today${goal ? (t >= goal ? ', goal reached' : ` of ${Core.dur(goal)}`) : ''}.`),
    grew && el('p', { style: 'color:var(--p2);font-weight:600' }, s === 1 ? 'Day 1 of a new streak.' : `Day ${s} of your streak.`),
    f, watch ? btn('Done', closeSheet, 'pri') : el('div', { className: 'btns' }, btn('Not now', closeSheet), btn(tm.phase === 'long' ? 'Start long break' : 'Start break', () => { closeSheet(); start(); }, 'pri'))
  ], () => saveNote(sid, f.value));
}
const breakOver = away => sheet(away ? 'Your break has ended.' : 'Break’s over.', [el('p', {}, 'Ready for the next one?'), el('div', { className: 'btns' }, btn('Not now', closeSheet), btn('Start focus', () => { closeSheet(); start(); }, 'pri'))]);

/* subjects */
const PAL = ['#7C3AED', '#2F6FEB', '#0E9BB3', '#17915A', '#D28A00', '#DB5A1F', '#D6336C', '#8A5A3C'];
const SUGGEST = ['Physics', 'Chemistry', 'Higher Math', 'Biology', 'Bangla', 'English', 'ICT'];
function addSubject(name) {
  name = Core.str(name, 30); if (!name) return null;
  let s = db.subjects.find(x => x.name.toLowerCase() === name.toLowerCase());
  if (s) { const id = s.id; if (s.gone) editDb(d => { delete stamp(d.subjects.find(x => x.id === id)).gone; }); return id; }
  s = { id: Core.newId(), name, color: PAL[db.subjects.length % PAL.length], u: Date.now() }; editDb(d => d.subjects.push(s)); return s.id;
}
/* pick(id) is called with the choice; without it the choice goes to the timer */
function subjectSheet(pick, current) {
  const choose = id => { if (pick) pick(id); else { setSubject(id); closeSheet(); } }, cur = pick ? current : tm.sub;
  const live = db.subjects.filter(s => !s.gone), left = SUGGEST.filter(n => !live.some(s => s.name.toLowerCase() === n.toLowerCase()));
  const f = el('input', { className: 'field', maxLength: 30, placeholder: 'New subject', 'aria-label': 'New subject', enterKeyHint: 'done', on: { keydown(e) { if (e.key === 'Enter') add(); } } });
  const add = () => { const id = addSubject(f.value); if (id) choose(id); };
  const row = (id, name) => el('div', { className: 'pick' }, el('button', { className: 'name', 'aria-pressed': cur === id, onclick: () => choose(id) }, el('i', { className: 'dot', style: 'background:' + subColor(id) }), el('span', { className: 'name', style: 'display:block' }, name), cur === id && svg(IC.done)), id && !pick && el('button', { className: 'play', onclick: () => editSubject(id) }, 'Edit'));
  sheet('Subject', [el('div', { className: 'box' }, live.map(s => row(s.id, s.name)), row('', 'No subject')),
    !pick && Study.chooser(cur, (Study.now() || {}).id, v => Study.pick(cur, v)),
    left.length > 0 && el('div', { className: 'chips' }, left.map(n => el('button', { className: 'chip', onclick: () => choose(addSubject(n)) }, '+ ' + n))),
    el('div', { className: 'btns', style: 'flex-wrap:nowrap' }, f, el('button', { className: 'btn pri', style: 'flex:none', onclick: add }, 'Add'))]);
  for (const s of dlg.querySelectorAll('.pick svg')) s.style.width = '18px';
}
function editSubject(id) {
  const s = subj(id), f = el('input', { className: 'field', maxLength: 30, value: s.name, 'aria-label': 'Name' }); let color = s.color, dead = false;
  const sw = el('div', { className: 'sws' }, PAL.map(c => el('button', { className: 'sw', style: 'background:' + c, 'aria-label': c, 'aria-pressed': c === color, onclick() { color = c; for (const b of sw.children) b.setAttribute('aria-pressed', b === this); } })));
  const save = () => { if (dead) return; const n = Core.str(f.value, 30); editDb(d => { const x = d.subjects.find(y => y.id === id); if (x && (x.color !== color || (n && n !== x.name))) { if (n) x.name = n; x.color = color; stamp(x); } }); sync(); };
  sheet('Edit subject', [f, sw, el('div', { className: 'btns' }, btn('Remove', () => { dead = true; editDb(d => { const x = d.subjects.find(y => y.id === id); if (x) stamp(x).gone = 1; }); if (tm.sub === id || lastSub === id) setSubject(''); closeSheet(); sync(); toast('Removed. Past sessions keep their subject.', 'Undo', () => { editDb(d => { delete stamp(d.subjects.find(y => y.id === id)).gone; }); sync(); }); }, 'bad'), btn('Save', closeSheet, 'pri'))], save);
}

/* exams */
function examSheet() {
  const today = Core.dayKey(Date.now()), n = el('input', { className: 'field', maxLength: 40, placeholder: 'Exam name', 'aria-label': 'Exam name' }), d = el('input', { className: 'field', type: 'date', min: today, 'aria-label': 'Exam date' });
  const list = db.exams.slice().sort((a, b) => a.day < b.day ? -1 : 1);
  const redo = () => { sync(); examSheet(); };
  sheet('Exam countdown', [list.length > 0 && el('div', { className: 'box list' }, list.map(x => { const k = Core.daysBetween(today, x.day); return el('div', { className: 'row' }, el('span', { style: 'min-width:0' }, el('b', { style: 'overflow-wrap:anywhere' }, x.name), el('div', { className: 'sub' }, `${niceDay(x.day, true)}, ${k > 0 ? k + (k === 1 ? ' day left' : ' days left') : k ? 'finished' : 'today'}`)), el('button', { className: 'x', 'aria-label': 'Remove ' + x.name, onclick() { editDb(q => { q.exams = q.exams.filter(e => e.id !== x.id); bury(q, x.id); }); redo(); toast('Exam removed.', 'Undo', () => { editDb(q => q.exams.push(unbury(q, x))); sync(); if (sheetOpen()) examSheet(); }); } }, svg(IC.x))); })),
    n, d, btn('Add exam', () => { const name = Core.str(n.value, 40) || 'Exam'; if (!d.value) return toast('Pick a date first.'); editDb(q => q.exams.push({ id: Core.newId(), name, day: d.value, u: Date.now() })); redo(); }, 'pri')]);
}
/* made once: building these is slow on phones */
const fDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }), fDayY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), fTime = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' });
const niceDay = (k, year) => (year ? fDayY : fDay).format(Core.keyDate(k));
let groupsOf = null, groupList = [];
function groups() {
  if (groupsOf === days) return groupList;
  const m = {}; for (const x of db.sessions) { const g = m[x.sid] || (m[x.sid] = { sid: x.sid, s: x.s, e: x.e, ms: 0, sub: x.sub }); g.s = Math.min(g.s, x.s); if (x.e >= g.e) { g.e = x.e; g.sub = x.sub; } g.ms += x.e - x.s; }
  groupsOf = days; return groupList = Object.values(m).sort((a, b) => b.s - a.s);
}

/* ---------- stats ---------- */
let wkOff = 0, selDay = '', range = 'week', showN = 12;
function statsPage() {
  const now = Date.now(), d = allDays(now), today = Core.dayKey(now), keys = Core.weekKeys(today, st.week, wkOff), total = keys.reduce((a, k) => a + dayT(d, k), 0), goal = st.goal * MIN;
  const first = Object.keys(d).sort()[0] || today, sel = keys.includes(selDay) ? selDay : '';
  const wname = wkOff === 0 ? 'This week' : wkOff === -1 ? 'Last week' : niceDay(keys[0]) + ' – ' + niceDay(keys[6]);
  const month = today.slice(0, 7), inR = k => range === 'week' ? keys.includes(k) : range === 'month' ? k.startsWith(month) : true, by = {};
  for (const k in d) if (inR(k)) for (const s in d[k].by) by[s] = (by[s] || 0) + d[k].by[s];
  const subs = Object.entries(by).sort((a, b) => b[1] - a[1]), top = subs.length ? subs[0][1] : 1, sum = subs.reduce((a, s) => a + s[1], 0);
  const all = groups().filter(g => g.sid !== tm.sid || idle()).filter(g => !sel || Core.dayKey(g.s) === sel || Core.dayKey(g.e - 1) === sel);
  const past = Object.keys(d).length, exam = db.exams.filter(e => e.day >= today).sort((a, b) => a.day < b.day ? -1 : 1)[0], xn = exam && Core.daysBetween(today, exam.day);
  const hm = ms => fTime.format(ms);
  /* Left: the week and the exam. Right: the totals and the subjects. Below, all across: the sessions. On phones: totals, week, subjects, exam, sessions. */
  $('#p-stats').replaceChildren(
    el('div', { className: 'duo' },
      el('section', { className: 'g card o2' }, el('div', { className: 'row' }, el('button', { className: 'arrow', 'aria-label': 'Week before', disabled: keys[0] <= first, onclick() { wkOff--; selDay = ''; statsPage(); } }, svg(IC.left)), el('div', { style: 'text-align:center' }, el('h3', {}, sel ? `${DN[Core.keyDate(sel).getDay()]}, ${niceDay(sel)}` : wname), el('b', { style: 'font-size:20px' }, Core.dur(sel ? dayT(d, sel) : total))), el('button', { className: 'arrow', 'aria-label': 'Week after', disabled: wkOff >= 0, onclick() { wkOff++; selDay = ''; statsPage(); } }, svg(IC.right))),
        el('div', { className: 'bars tall' }, barsOf(keys, d, today).map(([q, h, now]) => el('button', { className: now && !sel ? 'now' : '', 'aria-pressed': sel === q, 'aria-label': DN[Core.keyDate(q).getDay()] + ' ' + Core.dur(dayT(d, q)), onclick() { selDay = sel === q ? '' : q; statsPage(); } }, el('div', { className: 'col' }, el('i', { style: `height:${h}%` })), DN[Core.keyDate(q).getDay()][0]))),
        el('button', { className: 'btn', style: 'width:100%;margin-top:14px', onclick: shareSheet }, 'Share this week')),
      el('button', { className: 'g card row o4', onclick: examSheet }, el('span', { style: 'min-width:0' }, el('h3', {}, 'Exam countdown'), el('b', { style: 'font-size:18px;overflow-wrap:anywhere' }, exam ? exam.name : 'Add your exam')), exam ? el('b', { style: 'font-size:25px;letter-spacing:-.03em;white-space:nowrap' }, xn ? xn + (xn === 1 ? ' day' : ' days') : 'Today') : '')),
    el('div', { className: 'duo' },
      el('section', { className: 'g card big3 o1' }, el('div', {}, el('h3', {}, 'Today'), el('strong', {}, Core.dur(dayT(d, today))), goal ? el('span', { className: 'sub' }, 'of ' + Core.dur(goal)) : ''), el('div', {}, el('h3', {}, 'Streak'), el('strong', {}, streakOf(d, today) + ' d'), el('span', { className: 'sub' }, 'best ' + Core.bestStreak(d, offDays()) + ' d')), el('div', {}, el('h3', {}, 'All time'), el('strong', {}, Core.dur(Object.values(d).reduce((a, x) => a + x.t, 0))), el('span', { className: 'sub' }, past + (past === 1 ? ' day' : ' days')))),
      el('section', { className: 'g card o3' }, el('div', { className: 'row' }, el('h3', {}, 'By subject'), el('b', {}, Core.dur(sum))), el('div', { className: 'chips' }, [['week', wkOff ? 'That week' : 'Week'], ['month', 'Month'], ['all', 'All time']].map(([v, n]) => el('button', { className: 'chip', 'aria-pressed': range === v, onclick() { range = v; statsPage(); } }, n))),
        el('div', { className: 'subs' }, subs.length ? subs.map(([id, ms]) => el('div', {}, el('div', { className: 'row' }, el('span', { className: 'name' }, subName(id)), el('b', {}, Core.dur(ms))), el('div', { className: 'line' }, el('i', { style: `width:${ms / top * 100}%;background:${subColor(id)}` })))) : el('p', { className: 'sub' }, 'Nothing here yet.')))),
    el('section', { className: 'g card wide o5' }, el('h3', {}, sel ? 'Sessions that day' : 'Sessions'), el('div', { className: 'list' }, all.length ? all.slice(0, showN).map(g => el('button', { onclick: () => editSession(g) }, el('div', { className: 'row' }, el('span', { className: 'name' }, el('i', { className: 'dot', style: 'background:' + subColor(g.sub) }), el('span', { className: 'name', style: 'display:block' }, subName(g.sub))), el('b', {}, Core.dur(g.ms))), el('div', { className: 'sub' }, `${niceDay(Core.dayKey(g.s))}, ${hm(g.s)} – ${hm(g.e)}`), db.notes[g.sid] && el('div', { style: 'overflow-wrap:anywhere' }, db.notes[g.sid]))) : el('p', { className: 'sub' }, 'Your finished sessions show up here.')), all.length > showN && el('button', { className: 'btn', style: 'width:100%', onclick() { showN += 30; statsPage(); } }, 'Show more'))
  );
}
function editSession(g) {
  const f = noteField(g.sid), was = Math.max(1, Math.round(g.ms / MIN)); let m = was, sub = g.sub, ch = Study.tagOf(g.sid), dead = false;
  const sb = el('button', { className: 'set', onclick() { subjectSheet(id => { sub = id; apply(); const n = Object.assign({}, g, { sub, ms: sidMs(g.sid) }); editSession(n); }, sub); } }, 'Subject', el('b', {}, subName(sub)));
  function apply() {
    if (dead) return; saveNote(g.sid, f.value); Study.setTag(g.sid, sub === g.sub ? ch : '');
    if (sub === g.sub && m === was) return;
    editDb(d => {
      if (sub !== g.sub) for (const x of d.sessions) if (x.sid === g.sid) stamp(x).sub = sub;
      if (m < was) { let over = d.sessions.reduce((a, x) => a + (x.sid === g.sid ? x.e - x.s : 0), 0) - m * MIN; for (let i = d.sessions.length - 1; i >= 0 && over > 0; i--) { const x = d.sessions[i]; if (x.sid !== g.sid) continue; const c = Math.min(over, x.e - x.s); x.e -= c; over -= c; stamp(x); if (x.e <= x.s) { d.sessions.splice(i, 1); bury(d, x.id); } } }
    }); sync();
  }
  sheet('Session', [f, el('div', { className: 'box' }, sb, el('div', { className: 'set' }, el('span', {}, 'Minutes', el('span', { className: 'sub' }, 'Shorten it if you left it running.')), stepper(m, 1, was, 1, v => { m = v; }))), Study.chooser(sub, ch, v => { ch = v; }),
    el('div', { className: 'btns' }, btn('Delete', () => { dead = true; const undo = dropSid(g.sid); closeSheet(); sync(); toast('Session deleted.', 'Undo', undo); }, 'bad'), btn('Save', closeSheet, 'pri'))], apply);
}
function shareSheet() {
  const d = allDays(Date.now()), today = Core.dayKey(Date.now()), keys = Core.weekKeys(today, st.week, wkOff), by = {}; let withSubs = true, cv;
  for (const k of keys) if (d[k]) for (const s in d[k].by) by[s] = (by[s] || 0) + d[k].by[s];
  const n = streakOf(d, today), img = el('img', { className: 'share', alt: 'Weekly share card' });
  const make = async () => {
    try { await Promise.all([500, 600, 700].map(w => document.fonts.load(w + ' 40px Inter'))); } catch (e) {}
    cv = ShareCard({ range: `${niceDay(keys[0])} – ${niceDay(keys[6], true)}`, total: Core.dur(keys.reduce((a, k) => a + dayT(d, k), 0)), streak: n + (n === 1 ? ' day' : ' days'), best: Core.dur(Math.max(...keys.map(k => dayT(d, k)))), bars: keys.map(k => ({ l: DN[Core.keyDate(k).getDay()][0], ms: dayT(d, k) })), subs: withSubs ? Object.entries(by).sort((a, b) => b[1] - a[1]).map(([id, ms]) => ({ name: subName(id), color: subColor(id), t: Core.dur(ms) })) : [] });
    img.src = cv.toDataURL('image/png');
  };
  const file = () => { const b = atob(cv.toDataURL('image/png').split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new File([a], 'my-week-of-focus.png', { type: 'image/png' }); };
  const can = navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] });
  sheet('Share this week', [img, el('div', { className: 'box' }, toggle('Show subjects', '', withSubs, v => { withSubs = v; make(); })), el('div', { className: 'btns' }, btn('Save image', () => download(file()), can ? '' : 'pri'), can && btn('Share', () => navigator.share({ files: [file()] }).catch(() => {}), 'pri'))]);
  make();
}
function download(f) { const u = URL.createObjectURL(f), a = el('a', { href: u, download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); }

/* ---------- controls ---------- */
const toggle = (name, hint, v, fn) => el('label', { className: 'set' }, el('span', {}, name, hint && el('span', { className: 'sub' }, hint)), el('input', { type: 'checkbox', checked: v, onchange() { fn(this.checked); } }));
function stepper(v, lo, hi, by, fn) {
  const i = el('input', { type: 'number', inputMode: 'numeric', min: lo, max: hi, value: v, 'aria-label': 'Value', onchange() { go(+this.value || lo); } });
  const go = n => { v = Math.max(lo, Math.min(hi, Math.round(n))); i.value = v; fn(v); };
  const jump = s => () => go(by === 1 ? v + s : s > 0 ? (Math.floor(v / by) + 1) * by : (Math.ceil(v / by) - 1) * by);
  return el('span', { className: 'step' }, el('button', { type: 'button', 'aria-label': 'Less', onclick: jump(-1) }, '−'), i, el('button', { type: 'button', 'aria-label': 'More', onclick: jump(1) }, '+'));
}
/* Turning it on is felt too, turning it off is silent. */
function hapticSwitch() { const t = toggle('Haptics', 'Small taps you can feel when you use the app', st.haptics, v => { put1('haptics', v); buzz('on'); }); t.lastChild.dataset.quiet = 1; return t; }
const setRow = (name, hint, ctl) => el('div', { className: 'set' }, el('span', {}, name, hint && el('span', { className: 'sub' }, hint)), ctl);
const choice = (opts, v, fn, label) => { if (Look.retro() && !onTv) return spinner(opts, v, fn, label); const s = el('select', { 'aria-label': label, onchange() { fn(this.value); } }, Object.entries(opts).map(([k, n]) => el('option', { value: k }, n))); s.value = v; return s; };
const slider = p => { const i = el('input', p), f = () => i.style.setProperty('--f', (i.value - i.min) / (i.max - i.min)); i.addEventListener('input', f); f(); return i; };
/* The older looks' own drop-down list. A web page can't restyle the one Android opens. */
const onTv = !!(window.MidNative && MidNative.tv && MidNative.tv());
let menuEl = null;
const hideMenu = () => { const m = menuEl; menuEl = null; if (m) m.remove(); return !!m; };
function menu(at, opts, v, fn) {
  if (hideMenu()) return;
  const r = at.getBoundingClientRect(), m = menuEl = el('div', { className: 'menu', popover: 'auto', on: { toggle(e) { if (e.newState === 'closed' && menuEl === m) hideMenu(); } } }, opts.map(([k, n]) => el('button', { 'aria-pressed': k === v, onclick() { hideMenu(); at.focus({ preventScroll: true }); fn(k); } }, n)));
  (dlg.open ? dlg : document.body).append(m); if (m.showPopover) m.showPopover();
  const w = Math.max(r.width, Math.ceil(m.getBoundingClientRect().width) + 1), h = m.offsetHeight, below = innerHeight - r.bottom - 8;
  m.style.width = w + 'px'; m.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px'; m.style.top = (h <= below || below > r.top ? r.bottom : Math.max(8, r.top - h)) + 'px'; m.style.maxHeight = Math.max(below, r.top - 8) + 'px';
  const on = m.querySelector('[aria-pressed=true]') || m.firstChild; if (on) on.focus({ preventScroll: true });
}
function spinner(opts, v, fn, label) { const b = el('button', { className: 'spin', 'aria-label': label + ', ' + opts[v], onclick() { menu(b, Object.entries(opts), v, k => { if (k === v) return; v = k; b.textContent = opts[k]; b.setAttribute('aria-label', label + ', ' + opts[k]); fn(k); }); } }, opts[v]); return b; }
for (const t of [dlg, window]) t.addEventListener('scroll', () => { if (menuEl) hideMenu(); }, { passive: true });
const put1 = (k, v) => { st[k] = v; saveSt(); if (['focus', 'short', 'long'].includes(k) && idle() && tm.mode === 'pomo') { tm.len = st[tm.phase] * MIN; saveTm(); } sync(); };
const lengths = () => {
  const box = el('div', { className: 'box' }), fill = () => box.replaceChildren(setRow('Focus', 'Minutes', stepper(st.focus, 1, 180, 5, v => put1('focus', v))), setRow('Break', '', stepper(st.short, 1, 15, 1, v => put1('short', v))), setRow('Long break', '', stepper(st.long, 1, 60, 5, v => put1('long', v))), setRow('Cycles before a long break', '', stepper(st.cycles, 1, 10, 1, v => put1('cycles', v))));
  fill(); return [el('div', { className: 'chips', style: 'margin:0' }, [[25, 5, 15], [50, 10, 20], [90, 15, 30]].map(p => el('button', { className: 'chip', onclick() { put1('focus', p[0]); put1('short', p[1]); put1('long', p[2]); fill(); } }, p[0] + ' / ' + p[1]))), box];
};
const lenHint = () => !idle() && tm.mode === 'pomo' && el('p', { className: 'sub' }, 'New lengths start from the next round.');
function lengthSheet() { sheet('Timer lengths', [lengths(), lenHint(), btn('Done', closeSheet, 'pri')]); }
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
const standalone = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/* The link to the Android app. It fills itself in once GitHub has a published version, so it can never lead nowhere. Not shown inside the app. */
const REPO = 'JhamelarOstad/mid-focus';
function apkLink() {
  if (!/Android/i.test(navigator.userAgent) || typeof Native !== 'undefined') return null;
  const box = el('div', { hidden: true, style: 'display:grid;gap:8px' }), known = store.get('apk') || {};
  const fill = x => { if (!x.url) return; box.hidden = false; box.replaceChildren(el('a', { className: 'btn pri', href: x.url }, svg(IC.get), 'Get the Android app'), el('p', { className: 'sub' }, `Version ${x.v}, for Android 12 and newer. Open the file when it’s downloaded.`)); };
  fill(known);
  if (Date.now() - (known.at || 0) > (known.url ? 6 : .2) * 36e5) fetch(`https://api.github.com/repos/${REPO}/releases?per_page=20`).then(r => r.ok ? r.json() : Promise.reject()).then(l => {
    let x = {}; for (const r of l) { if (r.draft || r.prerelease) continue; const f = r.assets.find(f => /^mid-focus-\d+\.\d+\.\d+\.apk$/.test(f.name) && f.browser_download_url.startsWith(`https://github.com/${REPO}/releases/download/`)); if (f) { x = { url: f.browser_download_url, v: f.name.slice(10, -4) }; break; } }
    store.set('apk', Object.assign({ at: Date.now() }, x)); if (x.url) fill(x); else box.hidden = true;
  }).catch(() => {});
  return box;
}
/* Every version, for every browser, for example to fetch it on a computer. */
const releases = () => typeof Native !== 'undefined' ? null : el('p', { className: 'sub' }, 'Android app: ', el('a', { href: `https://github.com/${REPO}/releases`, target: '_blank', rel: 'noopener', style: 'color:var(--p2);font-weight:600' }, 'all releases on GitHub'));
/* A new look: the open settings are built again where they were, the page behind by the event below. */
function relook(o) { Look.set(o); if (!dlg.open || dlg.getAttribute('aria-label') !== 'Settings') return; const y = dlg.scrollTop; settingsSheet(); dlg.scrollTop = y; }
const LOOKS = { holo: 'The old Android look, always dark', aero: 'Water, light and glossy glass', metro: 'Flat tiles and big thin words', luna: 'Summer sky and shiny blue plastic', classic: 'Grey bevels on teal', skeuo: 'Leather, paper, wood and a kitchen timer', material: 'Every colour from the one you pick', flat: 'iPhone before the glass', bw: 'Black, white and tiny patterns', brick: 'A green screen and chunky pixels', terminal: 'Plain text in your own two colours, and the lightest' };
const SEEDS = { Purple: '#7C3AED', Blue: '#2F6FEB', Teal: '#00858A', Green: '#3D8B37', Yellow: '#B08900', Orange: '#D9622B', Pink: '#D6336C' };
/* Material You only: the one colour everything else comes from */
function seedRow() {
  const now = Look.get().seed, own = !Object.values(SEEDS).includes(now);
  return el('div', { className: 'seeds' }, el('span', {}, 'Colour'), el('div', { className: 'sws', style: 'grid-template-columns:repeat(8,1fr)' }, Object.entries(SEEDS).map(([n, c]) => el('button', { className: 'sw', style: 'background:' + c, 'aria-label': n, 'aria-pressed': now === c, onclick: () => relook({ seed: c }) })),
    el('label', { className: 'sw', 'aria-pressed': own, style: 'background:' + (own ? now : 'conic-gradient(#f55,#fd5,#5d8,#5cf,#85f,#f5a,#f55)') }, el('input', { type: 'color', value: now.toLowerCase(), 'aria-label': 'Your own colour', oninput() { Look.set({ seed: this.value }); }, onchange() { relook({ seed: this.value }); } }))));
}
/* Terminal only: the colour of the text and of what is behind it */
const TERMS = { Green: ['#4DF08A', '#000000'], Amber: ['#FFB13D', '#140B00'], White: ['#E8E8E8', '#101010'], Blue: ['#7CC7FF', '#04142E'], Pink: ['#FF8FD0', '#1B0420'], Paper: ['#2B2620', '#F4EBD6'] };
function termRow() {
  const now = Look.get().term, same = t => t[0] === now[0] && t[1] === now[1], pick = (i, label) => setRow(label, '', el('label', { className: 'sw', style: 'background:' + now[i] + ';outline:1px solid var(--mute)' }, el('input', { type: 'color', value: now[i].toLowerCase(), 'aria-label': label, oninput() { const t = Look.get().term.slice(); t[i] = this.value; Look.set({ term: t }); }, onchange() { relook({}); if (Look.faint()) toast('Those two are close, so the text is shown a bit stronger.'); } })));
  return el('div', {}, el('div', { className: 'chips noswipe', style: 'margin:0 0 6px' }, Object.entries(TERMS).map(([n, t]) => el('button', { className: 'chip', 'aria-pressed': same(t), onclick: () => relook({ term: t }) }, n))), pick(0, 'Text colour'), pick(1, 'Background colour'));
}
/* These looks are small downloads, fetched the first time they are chosen. The last choice wins if two are tapped quickly. */
let lookAsk = 0;
async function wearLook(id) {
  const n = ++lookAsk, first = !Look.near(id); if (first) toast(`Downloading ${Look.NAMES[id]}…`);
  try { await Look.ready(id); } catch (e) { if (n === lookAsk) { toast(e.message); relook({}); } return; }
  if (n !== lookAsk) return; relook({ ui: id }); if (first) toast(`${Look.NAMES[id]} is on. It works offline too.`);
}
addEventListener('midfocus-look', () => { hideMenu(); sync(); pill($('#nav'), $('#nav [aria-current]')); if (page === 'style') { stylePage(); startPreview(); } });
function settingsSheet() {
  const H = t => el('h3', { style: 'margin-top:8px' }, t), imp = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange() { if (this.files[0]) importData(this.files[0]); this.value = ''; } });
  const install = standalone() ? null : installEvt ? btn('Install the app', async () => { const e = installEvt; installEvt = null; e.prompt(); await e.userChoice.catch(() => {}); settingsSheet(); }, 'pri') : ios ? el('p', { className: 'sub' }, 'To install, tap Share, then Add to Home Screen.') : el('p', { className: 'sub' }, (typeof Native === 'undefined' && (store.get('apk') || {}).url ? 'To install this web version instead' : 'To install') + ', open your browser’s menu and choose Install app or Add to Home screen.');
  sheet('Settings', [apkLink(), releases(), install, H('Look'), el('div', { className: 'box', id: 'look' },
      setRow('Theme', LOOKS[Look.have(Look.get().ui) ? Look.get().ui : 'glass'] || (Look.near('aero') && Look.near('luna') ? '' : 'More looks to download'), choice(Object.fromEntries(Object.entries(Look.NAMES).map(([k, n]) => [k, Look.near(k) ? n : `${n} (${Look.size(k)})`])), Look.have(Look.get().ui) ? Look.get().ui : 'glass', wearLook, 'Theme')),
      Look.dual() && setRow('Dark mode', '', choice({ auto: 'System default', off: 'Off', on: 'On' }, Look.get().dark, v => relook({ dark: v }), 'Dark mode')), Look.name().startsWith('material') && seedRow(), Look.name() === 'terminal' && termRow()),
    H('Timer'), lengths(), lenHint(),
    el('div', { className: 'box' }, toggle('Start breaks by themselves', '', st.autoBreak, v => put1('autoBreak', v)), toggle('Start focus by itself', 'Waits for you after a long break', st.autoFocus, v => put1('autoFocus', v))),
    H('End ring'), el('div', { className: 'box', id: 'rings' }, Object.entries(RINGS).map(([k, n]) => el('div', { className: 'pick' }, el('button', { className: 'name', 'aria-pressed': st.ring === k, onclick() { put1('ring', k); for (const b of dlg.querySelectorAll('#rings .name')) { b.setAttribute('aria-pressed', b === this); b.style.color = b === this ? 'var(--p2)' : ''; } }, style: st.ring === k ? 'color:var(--p2)' : '' }, n), el('button', { className: 'play', 'aria-label': 'Play ' + n, onclick: () => ring(k, true) }, 'Play')))),
    el('div', { className: 'box' }, setRow('Volume', '', slider({ type: 'range', min: 0, max: 100, step: 5, value: st.vol, 'aria-label': 'Volume', onchange() { put1('vol', +this.value); ring(null, true); } })), navigator.vibrate && coarse ? toggle('Vibrate', 'With the ring', st.vibrate, v => put1('vibrate', v)) : null),
    canBuzz() && el('div', { className: 'box' }, hapticSwitch()),
    Bell.row(), Rooms.pushRow(), el('p', { className: 'sub' }, 'If your phone is locked or the app is closed, the ring can come late or not at all. Your time is still counted right.'),
    H('Screen'), el('div', { className: 'box' }, setRow('Go black after', 'No touches for this long', choice({ 0: 'Never', 5: '5 seconds', 10: '10 seconds', 20: '20 seconds', 60: '1 minute' }, String([0, 5, 10, 20, 60].includes(st.black) ? st.black : 10), v => put1('black', +v), 'Go black after')), toggle('Keep the screen on', 'While the timer runs', st.awake, v => put1('awake', v)), document.documentElement.requestFullscreen ? toggle('Full screen when black', 'Hides the status bar, where the browser allows it', st.full, v => put1('full', v)) : null),
    H('Goal and week'), el('div', { className: 'box' }, setRow('Daily goal', 'Minutes, 0 for none', stepper(st.goal, 0, 960, 15, v => put1('goal', v))), setRow('Week starts on', '', choice({ 6: 'Saturday', 0: 'Sunday', 1: 'Monday' }, String(st.week), v => put1('week', +v), 'Week starts on')),
      setRow('Day off', 'Skip it, keep your streak', choice({ ...DN, '-1': 'None' }, String(offDays().slice(-1)[0][1]), v => Cards.setRest(+v), 'Day off')), el('button', { className: 'set', onclick: examSheet }, 'Exam countdown', el('b', {}, db.exams.length || 'Add')), !onTv && el('button', { className: 'set', onclick: () => Study.form() }, 'Add syllabus', el('b', {}, Study.subs().length || 'Add'))),
    !onTv && H('Planner'), !onTv && el('div', { className: 'box' }, Planner.row()),
    H('Sync'), Sync.section(), Friends.section(),
    H('Your data'), el('p', { className: 'sub' }, 'Your history is kept on this device. Clearing your browser’s data erases it, so sync or export a backup now and then.'), el('div', { className: 'btns' }, btn('Export', exportData), btn('Import', () => imp.click())), imp, btn('Erase everything', eraseSheet, 'bad'),
    H('About'), el('div', { className: 'box' }, el('button', { className: 'set', onclick: newsSheet }, 'What’s new', el('b', {}, 'Version ' + NEWS.id))), el('div', { id: 'about' }, ['Just a Mid Focus App, by Jhamelar Ostad.', 'Beta tested by:', 'Ashriya Zannat Aarya', 'Zaarin Sabah Zinia', 'Built with Claude Opus 5.6'].map(t => el('p', {}, t))), el('p', { className: 'sub' }, 'Free, no ads, no sign-in needed. ', el('a', { href: 'privacy.html', target: '_blank', style: 'color:var(--p2)' }, 'Privacy'), '. The Hassium ring is adapted from the Android Open Source Project, under the Apache License 2.0. Fonts: Inter, Doto, Outfit, Nunito, Playfair Display, DSEG, Roboto, Selawik, Arimo, Patrick Hand and Jersey 10, under the SIL Open Font License, and DejaVu Sans. ', el('a', { href: 'licenses/', target: '_blank', style: 'color:var(--p2)' }, 'Licenses'))
  ]);
}
/* ---------- what's new ----------
   Shown once after an update, never to someone new and never over a running timer. For the next update, change the id and the list. */
const NEWS = { id: '3.0.0', seen: '3.0.0', list: [
  ['Study together', 'Share one timer with friends, from the Friends tab. Chat a little while you focus and freely in breaks, send photos, voice notes and files, and call in rooms of up to 3. Messages are encrypted, and the server keeps none of them.'],
  ['Your own Terminal', 'Pick any two colours for the Terminal look, in Settings.'],
  ['Swipe between tabs', 'Swipe left or right to change tabs. The page follows your finger.'],
  ['Metro moves', 'Pages swing open, tiles lean when you touch them, and Streak turns over to your best.'],
  ['Break lengths', 'Breaks go up to 15 minutes and long breaks up to 60.'],
  ...(typeof Native !== 'undefined' && Native.discord ? [['Discord status', 'Off unless you turn it on in Settings. While you focus, Discord shows “Watching Zimi study”.']] : []),
  ['Syllabus', 'A new card for your subjects and chapters. Tick chapters off, see how long each one took, and share the list with a classmate. Tap your subject on the timer to pick a chapter.'],
  ['AI day planner', 'Off unless you turn it on in Settings, under Planner. You bring your own AI and key, and it suggests to-dos and reminders for the day. You add only the ones you like.'],
  ['Colours in Metro', 'Every card is a coloured tile now, on every tab.']
] };
let newsDue = false, newsT = 0;
function newsCheck() {
  if (store.get('news') === NEWS.seen) return;
  if (['settings', 'data', 'timer', 'news'].some(k => store.get(k) != null)) { newsDue = true; newsSoon(); } else store.set('news', NEWS.seen);
}
const newsSoon = () => { if (!newsDue) return; clearTimeout(newsT); newsT = setTimeout(() => { if (!newsDue || tm.run || black || document.hidden || sheetOpen() || typing()) return; if (store.get('news') === NEWS.seen) { newsDue = false; return; } newsSheet(); }, 900); };
addEventListener('midfocus-sync', newsSoon); document.addEventListener('visibilitychange', newsSoon);
function newsSheet() {
  newsDue = false; store.set('news', NEWS.seen);
  sheet('What’s new', [el('p', { className: 'sub' }, `Version ${NEWS.id}. Themes and dark mode are in Settings, under Look.`), el('div', { className: 'box list' }, NEWS.list.map(([t, d]) => el('div', {}, el('b', {}, t), el('div', { className: 'sub' }, d)))), el('div', { className: 'btns' }, btn('Open Settings', () => settingsSheet()), btn('Got it', closeSheet, 'pri'))]);
}
async function exportData() {
  const o = { app: 'midfocus', v: 1, exported: new Date().toISOString(), sessions: db.sessions, subjects: db.subjects, exams: db.exams, notes: db.notes, gone: db.gone, nu: db.nu, settings: st, cards: Cards.read(), study: Study.read() };
  try { o.chats = await Rooms.backup(); } catch (e) {}
  download(new File([JSON.stringify(o)], `mid-focus-${Core.dayKey(Date.now())}.json`, { type: 'application/json' })); toast('Backup saved to your downloads.');
}
async function importData(f) {
  try {
    if (f.size > 9e7) throw 0;
    const o = JSON.parse(await f.text()), c = Core.clean(o, Date.now()), before = db.sessions.length, empty = !before && !db.subjects.length;
    editDb(d => { const had = d.notes; Object.assign(d, Core.merge(d, c)); for (const x of [...d.sessions, ...d.exams, ...d.subjects]) if (d.gone[x.id]) unbury(d, x); for (const k in d.notes) if (!had[k]) d.nu[k] = Date.now(); });
    if (empty && c.settings) { st = readSet(c.settings); saveSt(); if (idle()) setPhase('focus', 0); }
    const more = [Cards.add(o.cards), Study.add(o.study, c.subjects), await Rooms.restore(o.chats).catch(() => 0)].some(Boolean), n = db.sessions.length - before; closeSheet(); sync(); if (page === 'style') stylePage(); toast(n || more ? 'Backup added.' : 'Nothing new in that backup.');
  } catch (e) { toast('That file isn’t a Mid Focus backup.'); }
}
function eraseSheet() {
  sheet('Erase everything?', [el('p', {}, 'Your sessions, subjects, syllabus, notes, to-dos, reminders, alarms, exams and settings will be gone from this device. This can’t be undone. A copy in your Google Drive stays there.'), el('div', { className: 'btns' }, btn('Export first', exportData), btn('Erase', () => { Rooms.wipe(); Sync.forget(); Friends.forget(); Bell.off(); Pals.forget(); Look.forget(); Planner.forget(); store.set('news', NEWS.seen); Look.set({ ui: 'glass', dark: 'auto' }); for (const k of ['data', 'settings', 'setAt', 'timer', 'subject', 'cards', 'study', 'chapter', 'chpend', 'snooze', 'missed']) { delete mem[k]; try { localStorage.removeItem(K + k); } catch (e) {} } load(); leaveFull(); closeSheet(); Cards.reload(); Study.reload(); sync(); if (page === 'style') stylePage(); toast('Erased.'); }, 'bad'))]);
}

/* ---------- style page ---------- */
let pv = null;
/* The moving previews run only while they are on the screen. */
let pvSeen = true;
const watch = (e, fn) => new IntersectionObserver(l => fn(l[l.length - 1].isIntersecting)).observe(e);
function startPreview() { const c = $('#fxpv'); if (c && page === 'style' && !black && !document.hidden) { if (pvSeen) Effects.start(c, fxNow()); Pals.openView(); } }
function stylePage() {
  const box = el('div'), S = (k, v) => { put1(k, v); stylePage(); };
  const custom = !Object.values(COLORS).includes(st.color);
  const old = $('#fxpv'), pvEl = old ? old.parentNode : el('div', { className: 'pv' }, el('canvas', { id: 'fxpv' }), el('div', {}, box));
  if (!old) { pv = new Clock(box); box.classList.add('blk'); pvSeen = true; watch(pvEl, on => { if (pvEl !== ($('#fxpv') || {}).parentNode || on === pvSeen) return; pvSeen = on; if (on) startPreview(); else if (!black) Effects.stop(); }); }
  pv.set('24:59', fontNow(), false);
  const y = scrollY, foc = document.activeElement && document.activeElement.dataset.k;
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(), paper = document.documentElement.classList.contains('metro') ? false : !/^#[0-9a-f]{6}$/i.test(ink) ? !/^#f/i.test(ink) : Core.lum(ink) < .4;
  const why = st.fx !== 'none' && (calm.matches ? 'Your device asks for less motion, so effects are off.' : lowBat() ? 'Battery is low, so effects are resting.' : '');
  /* Wide screens show two columns of about the same height. On phones the columns dissolve, and style.css puts Details last. */
  $('#p-style').replaceChildren(el('div', { className: 'wide' }, pvEl),
    el('div', { className: 'duo' },
      el('section', { className: 'g card' }, el('h3', {}, 'Font'), el('div', { className: 'fonts' }, Object.entries(FONTS).map(([k, n]) => { const c = el('span'), b = el('button', { 'data-k': 'f' + k, 'aria-pressed': st.font === k, onclick: () => S('font', k) }, el('div', { className: 'bx' }, c), n); new Clock(c).set('24:59', k === 'auto' ? Look.clock() : k, false); c.classList.add('own'); c.classList.toggle('lit', paper); c.style.setProperty('--tc', 'var(--ink)'); return b; }))),
      el('section', { className: 'g card' }, el('h3', {}, 'Colour'), el('div', { className: 'sws' }, Object.entries(COLORS).map(([n, c]) => el('button', { className: 'sw', 'data-k': 'c' + n, style: 'background:' + c, 'aria-label': n, 'aria-pressed': st.color === c, onclick: () => S('color', c) })),
        el('label', { className: 'sw', 'aria-pressed': custom, style: custom ? 'background:' + st.color : 'background:conic-gradient(#f55,#fd5,#5d8,#5cf,#85f,#f5a,#f55)' }, el('input', { type: 'color', value: st.color.toLowerCase(), 'aria-label': 'Your own colour', oninput() { put1('color', this.value.toUpperCase()); }, onchange() { S('color', this.value.toUpperCase()); } }))), el('p', { className: 'sub', style: 'margin-top:10px' }, (Look.mono() ? 'This theme has its own colour on the page. Yours is used on black, where dark colours are lightened a little' : Look.deep() ? 'Dark colours are lightened a little' : 'Colours are darkened on the page and lightened on black where needed') + ', so the time stays readable. The Holo font always has blue seconds. With White, clocks that have colours of their own keep them.')),
      el('section', { className: 'g card details' }, el('h3', {}, 'Details'), toggle('Shadow', Look.retro() ? 'On the Clock page' : 'On the glass screen', st.shadow, v => put1('shadow', v)), toggle('Outer glow', 'On the black screen', st.glow, v => put1('glow', v)), toggle('Digit animations', 'Not for LED and Counter', st.anim, v => put1('anim', v)), setRow('Brightness on black', '', slider({ type: 'range', min: 30, max: 100, step: 5, value: st.bright, 'aria-label': 'Brightness on black', oninput() { put1('bright', +this.value); } })))),
    el('div', { className: 'duo' },
      el('section', { className: 'g card' }, el('h3', {}, 'Black screen effect'), el('div', { className: 'chips' }, Object.entries(FXS).map(([k, n]) => el('button', { className: 'chip', 'data-k': 'x' + k, 'aria-pressed': st.fx === k, onclick() { S('fx', k); startPreview(); } }, n))), why && el('p', { className: 'sub', style: 'margin-top:10px' }, why), el('button', { className: 'btn', style: 'width:100%;margin-top:14px', onclick: () => enterBlack(true) }, 'Try the black screen'), el('p', { className: 'sub', style: 'margin-top:10px' }, 'Turn your phone’s brightness down too. It saves the most battery.')),
      Pals.section())
  );
  scrollTo(0, y); if (foc) { const f = document.querySelector(`[data-k="${foc}"]`); if (f) { f.focus({ preventScroll: true }); spring(f); } }
}
/* The page is built again after a choice, so the button's bounce is carried on here. */
const spring = e => { if (e.animate && !Look.retro() && !calm.matches) e.animate({ scale: [.93, 1] }, { duration: 500, easing: CSS.supports('transition-timing-function', 'linear(0,1)') ? getComputedStyle(document.documentElement).getPropertyValue('--spring') : 'ease-out' }); };

/* ---------- pages and buttons ---------- */
function go(p) {
  const tabs = ['timer', 'stats', 'style', 'friends'], first = !$('#nav [aria-current]'), side = Math.sign(tabs.indexOf(p) - tabs.indexOf(page)); mark(p); if (typeof MetroMotion !== 'undefined') MetroMotion.order(p);
  /* The bar answers the tap at once; the page itself is built right after, so the slide never waits for it. */
  clearTimeout(goT); if (first) show(p); else goT = setTimeout(show, 24, p, side);
}
function mark(p) {
  if (page === 'style' && p !== 'style' && !black) Effects.stop(); page = p;
  for (const b of $('#nav').querySelectorAll('button')) b.dataset.p === p ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  pill($('#nav'), $('#nav [aria-current]'));
}
let goT = 0, enterT = 0, enteredAt = 0;
/* still: the page is already drawn and in its place, brought there by a finger. It isn't drawn again, because the next touch may already be on it. */
function show(p, side, still) {
  document.documentElement.classList.toggle('deck', !onTv);
  Pals.close(); for (const n of ['timer', 'stats', 'style', 'friends']) $('#p-' + n).hidden = n !== p;
  if (p === 'timer') pill($('#mode'), $('#mode [aria-pressed=true]') || $('#mode button'));
  if (p === 'style') { if (!still) stylePage(); startPreview(); } else $('#p-style').replaceChildren();
  if (p === 'friends') still ? Friends.refresh() : Friends.show();
  if (p === 'stats' && !still) { wkOff = 0; selDay = ''; showN = 12; statsPage(); } sideKey = ''; draw(); scrollTo(0, 0);
  if (still) { enteredAt = 0; return; }
  /* Only the cards that are here now slide in. One that is drawn again later just stays in its place. */
  for (const x of document.querySelectorAll('.enter')) x.classList.remove('enter');
  const q = $('#p-' + p), cards = [...q.querySelectorAll('.g')]; q.style.setProperty('--from', side || 0); void q.offsetWidth;
  cards.forEach((c, i) => { c.style.setProperty('--i', Math.min(i, 6)); c.classList.add('enter'); }); enteredAt = Date.now();
  clearTimeout(enterT); enterT = setTimeout(() => cards.forEach(c => c.classList.remove('enter')), 1000);
}
$('#nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.p); });
/* ---------- swiping between tabs ----------
   The page follows the finger, with the next one beside it. Let go past a third of the way, or quickly, and it goes on; otherwise it comes back.
   Not where something moves sideways itself, and not after holding something to drag it. With reduced motion the tab only changes in the end. */
{
  const app = $('#app'), root = document.documentElement, own = e => { for (let x = e; x && x !== app; x = x.parentElement) if (x.matches('input,textarea,select,[contenteditable=true],.seg,.step,.noswipe') || x.scrollWidth > x.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(x).overflowX)) return true; return false; };
  /* how each look lets go of a page: glass glides, Metro is quick and hard, the oldest screens jump in steps */
  const EASE = { glass: [440, 'var'], metro: [350, 'cubic-bezier(.17,.79,.215,1.0025)'], holo: [280, 'cubic-bezier(0,0,.2,1)'], material: [380, 'cubic-bezier(.2,0,0,1)'], bw: [180, 'steps(5)'], brick: [160, 'steps(4)'], terminal: [160, 'steps(4)'] };
  const feel = () => { const id = Object.keys(EASE).find(k => k !== 'glass' && root.classList.contains(k)), [d, e] = EASE[id || (Look.retro() ? 'x' : 'glass')] || [250, 'cubic-bezier(.2,.7,.3,1)']; return { duration: d, easing: e === 'var' ? getComputedStyle(root).getPropertyValue('--glide').trim() || 'ease-out' : e }; };
  const main = p => $('#p-' + p), at = x => `translate3d(${x}px,0,0)`;
  /* the cards' board has a height of its own there, so only these are touched */
  const place = (n, o = {}) => { for (const k of ['position', 'left', 'top', 'width', 'margin', 'transform']) n.style[k] = o[k] ?? ''; };
  let s = null, ending = null;
  const beside = side => { const l = [...$('#nav').querySelectorAll('button:not([data-ghost])')].filter(b => !b.hidden).map(b => b.dataset.p); return l[l.indexOf(page) + side]; };
  /* The next page is put beside this one, as high as it will be when it is the page and nothing is scrolled. */
  function peek(side) {
    const p = beside(side); if (s.p === p && s.side === side) return; unpeek(); s.side = side; s.p = p; if (!p) return;
    const c = main(page), n = main(p); n.hidden = false; place(n, { position: 'absolute', left: c.offsetLeft + 'px', top: c.offsetTop + scrollY + 'px', width: c.offsetWidth + 'px', margin: 0 });
    if (p === 'stats') { wkOff = 0; selDay = ''; showN = 12; statsPage(); } else if (p === 'style') stylePage(); else if (p === 'friends') Friends.paint(); else { const d = allDays(Date.now()), k = Core.dayKey(Date.now()); drawSide(d, k, dayT(d, k), st.goal * MIN); }
  }
  function unpeek() { if (!s || !s.p) return; const n = main(s.p); n.hidden = true; place(n); if (s.p === 'style') n.replaceChildren(); s.p = ''; }
  function put_(x) { s.at = x; main(page).style.transform = at(x); if (s.p) main(s.p).style.transform = at(x + s.side * innerWidth); }
  function clear(c) { c.style.transform = ''; root.classList.remove('swiping'); }
  function settle(yes) {
    const c = main(page), old = s.at, side = s.side, p = s.p, n = p && main(p), o = Object.assign({ fill: 'both' }, feel()), w = innerWidth, a = [c.animate({ transform: [at(old), at(yes ? -side * w : 0)] }, o)]; if (n) a.push(n.animate({ transform: [at(old + side * w), at(yes ? 0 : side * w)] }, o));
    if (yes) { buzz('tick'); mark(p); if (typeof MetroMotion !== 'undefined') MetroMotion.swiped(p, side); }
    const end = () => { if (!ending) return; ending = null; clearTimeout(t); if (yes) { place(n); s = null; clear(c); show(p, 0, true); } else { unpeek(); s = null; clear(c); } a.forEach(x => x.cancel()); }, t = setTimeout(end, o.duration + 400);
    ending = end; a[0].finished.then(end, () => {});
  }
  const tooLate = 350;
  app.addEventListener('touchstart', e => {
    if (ending) ending(); if (s) { if (s.on) settle(false); else s = null; return; }
    const t = e.touches[0]; if (e.touches.length !== 1 || onTv || black || t.clientX < 18 || t.clientX > innerWidth - 18 || own(e.target)) return;
    s = { x: t.clientX, y: t.clientY, t: e.timeStamp, on: false, wait: true, at: 0, side: 0, p: '', tr: [[e.timeStamp, t.clientX]] };
  }, { passive: true });
  const turning = () => typeof MetroMotion !== 'undefined' && MetroMotion.busy;
  const move = e => {
    if (!s || ending) return; const t = e.touches[0] || e.changedTouches[0], x = t.clientX - s.x, y = t.clientY - s.y;
    if (!s.on) {
      if (turning()) { s.t = e.timeStamp; return; } /* the touch itself hurries the page's turn to its end; then the finger takes over */
      if (Math.abs(x) < 9 && Math.abs(y) < 9) return;
      if (Math.abs(x) < Math.abs(y) * 1.4 || e.timeStamp - s.t > tooLate || e.touches.length > 1 || e.defaultPrevented || String(getSelection())) { s = null; return; }
      s.on = true; s.wait = false; s.from = x < 0 ? -9 : 9; hideMenu(); if (!calm.matches) root.classList.add('swiping');
    }
    if (e.cancelable) e.preventDefault(); s.tr.push([e.timeStamp, t.clientX]); if (s.tr.length > 6) s.tr.shift(); s.dx = x - s.from; if (calm.matches) return;
    const side = s.dx < 0 ? 1 : -1; peek(side); put_(s.p ? Math.max(-innerWidth, Math.min(innerWidth, s.dx)) : s.dx * .28);
  };
  /* The times are the finger's own, not when a busy phone got round to them. */
  const done = (e, off) => {
    if (!s || ending) return;
    /* A phone too busy to report any move still says where the finger was lifted. */
    if (!s.on && !off && s.wait && !turning() && Math.abs(e.changedTouches[0].clientX - s.x) > innerWidth / 4) { s.t = e.timeStamp; move(e); if (s && s.on && e.cancelable) e.preventDefault(); }
    if (!s || !s.on) { s = null; return; }
    const f = e.changedTouches[0]; if (!off && f && f.clientX !== s.tr[s.tr.length - 1][1]) { s.dx = f.clientX - s.x - s.from; s.tr.push([e.timeStamp, f.clientX]); } /* a busy phone may leave out the last moves */
    const l = s.tr, a = l[0], b = l[l.length - 1], v = e.timeStamp - b[0] > 90 || b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]), side = s.dx < 0 ? 1 : -1, yes = !off && (v * -side > .35 || Math.abs(s.dx) > innerWidth / 3 && v * -side > -.15);
    if (calm.matches) { const p = beside(side); s = null; if (p && yes) { buzz('tick'); go(p); } return; }
    if (!s.side) { s = null; return clear(main(page)); } settle(yes && !!s.p);
  };
  const all = { touchmove: move, touchend: e => done(e, false), touchcancel: e => done(e, true) };
  for (const k in all) app.addEventListener(k, all[k], { passive: false });
  /* What the finger touched may be drawn again under it, like a digit of the clock. The browser then tells only the old, removed piece about the finger. */
  app.addEventListener('touchstart', e => {
    const o = e.target; if (e.touches.length !== 1) return;
    const lost = x => { if (!app.contains(o)) all[x.type](x); if (x.type !== 'touchmove') for (const k in all) o.removeEventListener(k, lost); };
    for (const k in all) o.addEventListener(k, lost, { passive: false });
  }, { passive: true });
}
$('#mode').addEventListener('click', e => { if (e.target.dataset.v) setMode(e.target.dataset.v); });
$('#play').onclick = () => tm.run ? pause() : start();
$('#reset').onclick = () => { if (!idle()) stopEarly(false); else if (tm.mode === 'pomo' && (tm.cyc || tm.phase !== 'focus')) { if (roomTakes('reset')) return; setPhase('focus', 0); sync(); } };
$('#skip').onclick = () => { if (tm.mode === 'watch' && idle()) return; stopEarly(true); };
$('#subject').onclick = () => {
  if (!Look.retro() || onTv) return subjectSheet();
  const live = db.subjects.filter(s => !s.gone); menu($('#subject'), [['', 'No subject'], ...live.map(s => [s.id, s.name]), [1, live.length ? 'Edit subjects…' : 'Add subjects…']], tm.sub, v => v === 1 ? subjectSheet() : setSubject(v));
};
$('#spin').onclick = () => onTv ? setMode(tm.mode === 'watch' ? 'pomo' : 'watch') : menu($('#spin'), [['pomo', 'Timer'], ['watch', 'Stopwatch']], tm.mode, setMode);
$('#clockBtn').onclick = () => { if (tm.mode === 'pomo') lengthSheet(); };
$('#settings').onclick = settingsSheet; $('#exam').onclick = examSheet;
for (const s of ['#today', '#streak', '#week']) $(s).onclick = () => go('stats');
addEventListener('keydown', e => {
  if (black) { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { e.preventDefault(); leaveBlack(); if (e.key === ' ' && !previewing) pause(); } return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || sheetOpen() || typing()) return;
  const onBtn = document.activeElement && document.activeElement !== document.body && document.activeElement.tagName !== 'BODY' && document.activeElement.matches(':focus-visible');
  if (e.key === ' ' && !onBtn) { e.preventDefault(); tm.run ? pause() : start(); }
  else if (e.key.toLowerCase() === 'b') enterBlack(!tm.run);
});
/* iPhones ignore the page's own setting against pinch zoom. */
addEventListener('gesturestart', e => e.preventDefault());
let asked = false;
function askPersist() { if (asked) return; asked = true; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }

/* ---------- start ---------- */
if (onTv) $('#nav [data-p=timer] span').textContent = 'Timer';
load(); newsCheck(); go('timer'); sync(); tick(); ringSrc(st.ring);
if (/FBAN|FBAV|Instagram|Messenger/i.test(navigator.userAgent)) toast('Open this in your browser to keep your history.', 'OK', () => {}, 12000);
if ('serviceWorker' in navigator && /^http/.test(location.protocol)) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = w => { if (!w || !had) return; toast('An update is ready.', 'Update', () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('go'); }, 15000); };
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
  }).catch(() => {});
}
setTimeout(Pals.refresh, 4000);
