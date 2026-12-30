/* The cards on the Clock tab: Calendar, Reminders, To-do, Notes and Alarm beside the timer.
   On a computer they can be moved and resized. Phones have one fixed column. A TV keeps the plain timer page.
   Everything is on the device and, with sync on, in the person's own Google Drive (Core.cleanCards has the format). */
const Cards = (() => {
  'use strict';
  const read = () => Core.cleanCards(store.get('cards'), Date.now()), put = d => { data = d; store.set('cards', d); };
  let data = read(), draw = () => {};
  const fresh = () => { draw(); plan(); dispatchEvent(new Event('midfocus-cards')); };
  /* Another tab or a sync may have changed something: always read again first. */
  function edit(fn) { const d = read(); fn(d); put(d); changed(); fresh(); }
  const make = x => Object.assign(x, { id: Core.newId(), c: Date.now(), u: Date.now() });
  const change = (k, id, o) => edit(d => { const x = d[k].find(x => x.id === id); if (x) { Object.assign(x, o); if (!x.rep) delete x.rep; if (!x.done) delete x.done; stamp(x); } });
  /* Deletes and offers to undo it. */
  function drop(k, ids, msg) {
    const gone = data[k].filter(x => ids.includes(x.id)); edit(d => { d[k] = d[k].filter(x => !ids.includes(x.id) || bury(d, x.id)); });
    toast(msg, 'Undo', () => edit(d => { for (const x of gone) if (!d[k].some(y => y.id === x.id)) d[k].push(unbury(d, Object.assign({}, x))); }));
  }

  /* ---------- ringing ----------
     "rung" is the last moment that was looked at, shared by all open tabs, so nothing rings twice.
     The app itself changes an item with u + 1, not with the time: a copy that was closed for a week must never beat something the person changed since. */
  const LATE = 10 * MIN, clockOf = t => { const [h, m] = t.split(':'); return fTime.format(new Date(2020, 0, 1, h, m)); };
  const waker = (() => { try { const w = new Worker(URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearTimeout(t);t=setTimeout(()=>postMessage(0),e.data)}'], { type: 'text/javascript' }))); w.onmessage = () => check(); return n => w.postMessage(n); } catch (e) { let t; return n => { clearTimeout(t); t = setTimeout(check, n); }; } })();
  const snoozed = () => (Array.isArray(store.get('snooze')) ? store.get('snooze') : []).filter(x => x && Number.isFinite(x.at));
  /* What rings next, soonest first. The Android app can hand this list to the phone's own alarms after every "midfocus-cards" event. */
  const upcoming = (now = Date.now()) => [
    ...data.alarm.map(a => ({ kind: 'alarm', id: a.id, at: Core.alarmAfter(a, now), text: a.name })),
    ...data.rem.map(r => ({ kind: 'rem', id: r.id, at: r.at, text: r.text })), ...snoozed().map(s => ({ kind: s.kind, id: '', at: s.at, text: s.text }))
  ].filter(x => x.at > now && x.at < Infinity).sort((a, b) => a.at - b.at);
  function plan() { if (onTv) return; const now = Date.now(), d = new Date(), n = upcoming(now)[0], day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); waker(Math.max(20, Math.min(n ? n.at : Infinity, day, now + 36e5) - now + 15)); }
  function check() {
    if (onTv) return; const now = Date.now(), last = store.get('rung'), since = Number.isFinite(last) && last <= now ? last : now, due = [], missed = [];
    store.set('rung', now); const d = read(); let moved = false;
    for (const a of d.alarm) {
      const t = Core.alarmAfter(a, Math.max(since, a.u > now ? 0 : a.u)); if (t > now) continue;
      /* closed for days: only the latest one counts */
      let at = t; for (let n; (n = Core.alarmAfter(a, at)) <= now;) at = n;
      (now - at <= LATE ? due : missed).push({ kind: 'alarm', at, text: a.name }); if (!a.days) { a.on = false; a.u++; moved = true; }
    }
    for (const r of d.rem) {
      if (r.at > now) continue;
      if (r.at > since && now - r.at <= LATE) due.push({ kind: 'rem', id: r.rep ? '' : r.id, at: r.at, text: r.text }); else if (r.rep) missed.push({ kind: 'rem', at: r.at, text: r.text });
      if (r.rep) { r.at = Core.remNext(r, now); r.u++; moved = true; }
    }
    const sn = snoozed(), left = sn.filter(s => s.at > now); if (left.length < sn.length) { store.set('snooze', left); due.push(...sn.filter(s => s.at <= now && now - s.at <= LATE)); }
    if (missed.length) store.set('missed', missed.slice(-3));
    if (moved) { put(d); changed(); } else data = d;
    fresh(); if (due.length) claim(due);
  }
  /* Two open tabs wake at the same moment, before either can read what the other has just saved. Only the one that gets the lock rings. */
  function claim(due) {
    let rang = false; const go = () => { if (!rang) { rang = true; api.ringer(due); } };
    /* where the browser has no locks, or refuses them, ringing twice is better than not at all */
    try { navigator.locks.request('midfocus-ring-' + due.map(x => x.kind + x.at).join(), { ifAvailable: true }, l => { if (!l) return; go(); return new Promise(r => setTimeout(r, 5000)); }).catch(go); } catch (e) { go(); }
  }
  /* The web's own way to ring. The Android app may put its own in Cards.ringer. */
  function ringer(due) {
    const alarm = due.some(x => x.kind === 'alarm'), title = due.length > 1 ? 'Time for these' : alarm ? clockOf(Core.hm(due[0].at)) : 'Reminder', words = due.map(x => x.text || 'Alarm');
    leaveBlack(); ring(null, false, alarm);
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) navigator.serviceWorker.ready.then(r => r.showNotification(title, { body: words.join('\n'), tag: 'midfocus-card', renotify: true, requireInteraction: true, icon: 'icons/icon-192.png' })).catch(() => {});
    const again = m => () => { store.set('snooze', [...snoozed(), ...due.map(x => ({ kind: x.kind, text: x.text, at: Date.now() + m * MIN }))]); closeSheet(); plan(); toast(`Again in ${m} minutes.`); };
    const ids = due.map(x => x.id).filter(Boolean);
    sheet(title, [words.map(w => el('p', { style: 'font-size:18px;font-weight:600;overflow-wrap:anywhere' }, w)), el('div', { className: 'btns' }, btn(alarm ? 'Snooze 5 min' : 'In 10 min', again(alarm ? 5 : 10)), btn(alarm ? 'Stop' : 'Done', () => { closeSheet(); if (ids.length) edit(d => { d.rem = d.rem.filter(r => !ids.includes(r.id) || bury(d, r.id)); }); }, 'pri'))], hushNow);
  }
  /* Asked the first time something is set to ring, so a tab in the background can show it. */
  const askNotify = () => { unlockAudio(); askPersist(); if ('Notification' in window && Notification.permission === 'default' && typeof Native === 'undefined') try { Notification.requestPermission().catch(() => {}); } catch (e) {} };

  const api = { read, take(d) { const r = Core.canon(data.rest); put(d); fresh(); if (Core.canon(d.rest) !== r) sync(); }, edit,
    rest: () => data.rest.v, setRest(w) { edit(d => { d.rest = { u: Date.now(), v: Core.setRest(d.rest.v, w, Core.dayKey(Date.now())) }; }); sync(); },
    nick: id => (data.nick.find(x => x.id === id) || {}).text || '',
    setNick(id, v) { v = Core.str(v, 30); if (v === api.nick(id)) return; edit(d => { const x = d.nick.find(x => x.id === id); if (!v) { d.nick = d.nick.filter(x => x.id !== id); bury(d, id); } else if (x) stamp(x).text = v; else d.nick.push(unbury(d, { id, text: v, c: Date.now() })); }); },
    askNotify, upcoming, ringer, check, flush() {}, reload() { data = read(); fresh(); },
    /* From a backup: what is newer on the device stays, what was deleted comes back. */
    add(o) { const now = Date.now(), c = Core.cleanCards(o, now), was = Core.canon(read()); edit(d => { for (const k of ['todo', 'rem', 'pad', 'alarm', 'nick']) for (const x of c[k]) if (d.gone[x.id]) unbury(d, x); Object.assign(d, Core.mergeCards(d, Object.assign(c, { gone: {} }), now)); }); return Core.canon(read()) !== was; } };
  if (onTv) return api;

  /* ---------- the cards ---------- */
  const P = $('#p-timer'), PLUS = '<path d="M12 5v14M5 12h14"/>';
  const mini = (label, d, fn) => el('button', { className: 'mini', 'aria-label': label, onclick: fn }, svg(d));
  const card = (name, tools, ...kids) => el('section', { className: 'g card tool' }, el('div', { className: 'row' }, el('h3', {}, name), el('span', { className: 'tools' }, tools)), ...kids);
  const today = () => Core.dayKey(Date.now()), dayName = k => { const n = Core.daysBetween(today(), k); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : `${DN[Core.keyDate(k).getDay()].slice(0, 3)}, ${niceDay(k)}`; };
  const tick = (on, label, fn) => el('button', { className: 'tick', role: 'checkbox', 'aria-checked': on, 'aria-label': label, onclick: fn }, svg(IC.done));
  const list = () => el('div', { className: 'items' }), none = t => el('p', { className: 'sub none' }, t);

  /* to-do */
  const todoList = list(), todoIn = el('input', { className: 'field', maxLength: 200, placeholder: 'Add a to-do', 'aria-label': 'Add a to-do', enterKeyHint: 'done', on: { keydown(e) { if (e.key === 'Enter' && !e.isComposing) { const t = Core.str(this.value, 200); this.value = ''; if (t) edit(d => d.todo.push(make({ text: t }))); } } } });
  const clear = el('button', { className: 'link', hidden: true, onclick: () => drop('todo', data.todo.filter(x => x.done).map(x => x.id), 'Finished to-dos cleared.') }, 'Clear done');
  function todos() {
    const l = data.todo.slice().sort((a, b) => (a.done || 0) - (b.done || 0) || a.c - b.c); clear.hidden = !l.some(x => x.done);
    todoList.replaceChildren(...(l.length ? l.map(x => el('div', { className: 'item' + (x.done ? ' done' : '') }, tick(!!x.done, x.text, () => change('todo', x.id, { done: x.done ? 0 : 1 })), el('button', { className: 'txt', onclick: () => todoSheet(x) }, x.text))) : [none('Nothing to do yet.')]));
  }
  function todoSheet(x) { const f = el('input', { className: 'field', maxLength: 200, value: x.text, 'aria-label': 'To-do', on: { keydown(e) { if (e.key === 'Enter' && !e.isComposing) closeSheet(); } } }); let dead = false; sheet('To-do', [f, el('div', { className: 'btns' }, btn('Delete', () => { dead = true; closeSheet(); drop('todo', [x.id], 'To-do deleted.'); }, 'bad'), btn('Save', closeSheet, 'pri'))], () => { const t = Core.str(f.value, 200); if (!dead && t && t !== x.text) change('todo', x.id, { text: t }); }); }

  /* reminders */
  const REP = { no: 'Never', day: 'Every day', week: 'Every week' }, remList = list();
  function rems() {
    const now = Date.now(), l = data.rem.slice().sort((a, b) => a.at - b.at);
    remList.replaceChildren(...(l.length ? l.map(r => el('div', { className: 'item' }, tick(false, 'Done: ' + r.text, () => r.rep ? (change('rem', r.id, { at: Core.remNext(r, Math.max(now, r.at)) }), toast('Done. Next one is ' + dayName(Core.dayKey(data.rem.find(x => x.id === r.id).at)).replace(/^To/, 'to') + '.')) : drop('rem', [r.id], 'Done.')),
      el('button', { className: 'txt', onclick: () => remSheet(r) }, r.text, el('span', { className: 'sub' + (r.at < now ? ' late' : '') }, `${dayName(Core.dayKey(r.at))}, ${fTime.format(r.at)}${r.rep ? ', ' + REP[r.rep].toLowerCase() : ''}`)))) : [none('Nothing coming up.')]));
  }
  function remSheet(r, day) {
    const soon = new Date(Math.ceil((Date.now() + 5 * MIN) / 36e5) * 36e5), at = r ? new Date(r.at) : soon; let rep = r && r.rep || 'no';
    const f = el('input', { className: 'field', maxLength: 200, placeholder: 'Remind me to…', value: r ? r.text : '', 'aria-label': 'Reminder' }), dd = el('input', { className: 'field', type: 'date', value: day || Core.dayKey(at.getTime()), 'aria-label': 'Day' }), tt = el('input', { className: 'field', type: 'time', value: day && day !== today() ? '09:00' : Core.hm(at.getTime()), 'aria-label': 'Time' });
    const save = () => {
      const text = Core.str(f.value, 200); if (!text) { f.focus(); return toast('Write what it’s about first.'); } if (!dd.value || !tt.value) return toast('Pick a day and a time first.');
      const [h, m] = tt.value.split(':'), k = Core.keyDate(dd.value), t = new Date(k.getFullYear(), k.getMonth(), k.getDate(), h, m).getTime(); if (t <= Date.now() && !(r && r.at === t)) return toast('That time has already passed.');
      askNotify(); closeSheet(); const o = { text, at: t, rep: rep === 'no' ? '' : rep }; if (r) change('rem', r.id, o); else edit(d => { if (!o.rep) delete o.rep; d.rem.push(make(o)); });
    };
    sheet(r ? 'Reminder' : 'New reminder', [f, el('div', { className: 'pair' }, dd, tt), el('div', { className: 'box' }, setRow('Repeat', '', choice(REP, rep, v => { rep = v; }, 'Repeat'))), openNote(), el('div', { className: 'btns' }, r && btn('Delete', () => { closeSheet(); drop('rem', [r.id], 'Reminder deleted.'); }, 'bad'), btn('Save', save, 'pri'))]); if (!r && !coarse) f.focus();
  }
  const openNote = () => typeof Native === 'undefined' && el('p', { className: 'sub' }, 'It rings while Mid Focus is open, also in a background tab. A website can’t ring once it’s closed.');

  /* alarms */
  const alarmList = list(), wdays = () => Array.from({ length: 7 }, (_, i) => (i + st.week) % 7);
  const daysText = a => !a.days ? (a.on ? dayName(Core.dayKey(Core.alarmAfter(a, Date.now()))) : 'Once') : a.days === 127 ? 'Every day' : wdays().filter(i => a.days >> i & 1).map(i => DN[i].slice(0, 3)).join(', ');
  function alarms() {
    const l = data.alarm.slice().sort((a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : a.c - b.c), miss = store.get('missed');
    alarmList.replaceChildren(...(Array.isArray(miss) ? miss.map(m => none(`${m.kind === 'alarm' ? 'Alarm' : m.text}, ${dayName(Core.dayKey(m.at)).toLowerCase()} at ${fTime.format(m.at)}, passed while the app was closed.`)) : []), ...(l.length ? l.map(a => el('div', { className: 'set alarm' + (a.on ? '' : ' offed') }, el('button', { className: 'txt', onclick: () => alarmSheet(a) }, el('b', {}, clockOf(a.t)), el('span', { className: 'sub' }, [a.name, daysText(a)].filter(Boolean).join(', '))), el('input', { type: 'checkbox', checked: a.on, 'aria-label': 'Alarm ' + clockOf(a.t), onchange() { store.set('missed', null); if (this.checked) askNotify(); change('alarm', a.id, { on: this.checked }); } }))) : [none('No alarms yet.')]));
  }
  function alarmSheet(a) {
    let days = a ? a.days : 0; const t = el('input', { className: 'field big', type: 'time', value: a ? a.t : '07:00', 'aria-label': 'Time' }), n = el('input', { className: 'field', maxLength: 60, placeholder: 'Name', value: a ? a.name : '', 'aria-label': 'Name' });
    const save = () => { if (!t.value) return toast('Pick a time first.'); askNotify(); store.set('missed', null); closeSheet(); const o = { t: t.value.slice(0, 5), days, on: true, name: Core.str(n.value, 60) }; if (a) change('alarm', a.id, o); else edit(d => d.alarm.push(make(o))); toast('Alarm set for ' + dayName(Core.dayKey(Core.alarmAfter(o, Date.now()))).replace(/^To/, 'to') + ', ' + clockOf(o.t) + '.'); };
    sheet(a ? 'Alarm' : 'New alarm', [t, el('div', { className: 'chips wk', style: 'margin:0' }, wdays().map(i => el('button', { className: 'chip', 'aria-pressed': !!(days >> i & 1), 'aria-label': DN[i], onclick() { days ^= 1 << i; this.setAttribute('aria-pressed', !!(days >> i & 1)); } }, DN[i][0]))), el('p', { className: 'sub' }, 'Pick days to repeat it, or none to ring once.'), n, openNote(), el('div', { className: 'btns' }, a && btn('Delete', () => { closeSheet(); drop('alarm', [a.id], 'Alarm deleted.'); }, 'bad'), btn('Save', save, 'pri'))]);
  }

  /* notes: tiles that can be dragged to another place, new ones come first. A note is written in a sheet, see notes.js. */
  const padList = el('div', { className: 'items tiles' }); let open = null, padW = 0;
  const pads = () => Core.tiles(data);
  function flush() {
    if (!open) return; clearTimeout(open.t); const v = open.ed.value(), x = data.pad.find(p => p.id === open.id); if (v === open.was) return;
    /* an empty note is kept only until its sheet closes */
    if (x) change('pad', x.id, { text: v }); else if (v.trim()) { const n = make({ text: v }); open.id = n.id; edit(d => d.pad.push(n)); } open.was = v;
  }
  api.flush = flush;
  function noteSheet(x) {
    const ed = Notes.editor(x ? x.text : '', () => { clearTimeout(o.t); o.t = setTimeout(flush, 700); }), o = { id: x ? x.id : '', was: x ? x.text : '', ed, t: 0 }; let dead = false;
    const vv = window.visualViewport, sit = () => { const up = vv && coarse ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0; dlg.classList.toggle('up', up > 80); dlg.style.setProperty('--up', up + 'px'); dlg.style.setProperty('--vh', (vv && up > 80 ? vv.height : innerHeight) + 'px'); };
    sheet('Note', [ed.bar, ed.box, el('div', { className: 'btns' }, btn('Delete', () => { flush(); dead = true; const id = o.id; closeSheet(); if (id) drop('pad', [id], 'Note deleted.'); }, 'bad'), btn('Done', closeSheet, 'pri'))], () => {
      if (!dead) flush(); clearTimeout(o.t); ed.done(); open = null; dlg.classList.remove('up'); if (vv) vv.removeEventListener('resize', sit); if (dead) return;
      const e = data.pad.find(p => p.id === o.id); if (e && !e.text.trim()) edit(d => { d.pad = d.pad.filter(p => p.id !== e.id || bury(d, p.id)); });
    });
    open = o; sit(); if (vv) vv.addEventListener('resize', sit); if (!x || !coarse) ed.focus();
  }
  /* For the widgets: shows a card ("notes", "todo", "reminders", "alarm", "calendar"). For notes, id opens that note and no id a new one. */
  api.open = (k, id) => { leaveBlack(); if (sheetOpen()) closeSheet(); if (page !== 'timer') go('timer'); if (!slot[k]) return; slot[k].scrollIntoView({ block: 'center' }); if (k === 'notes') { const x = data.pad.find(p => p.id === id); if (x || !id) noteSheet(x); } };
  /* a long press must not open a menu, whatever the device says about having a mouse */
  let finger = false; addEventListener('pointerdown', e => { finger = e.pointerType !== 'mouse'; }, true);
  let cols = [], lifted = false; const tileOf = new Map();
  /* like bricks: every tile goes under the shortest column */
  function lay(ids) {
    const high = cols.map(() => 0), at = cols.map(() => 0);
    for (const id of ids) { const t = tileOf.get(id), i = high.indexOf(Math.min(...high)), c = cols[i], now = c.children[at[i]++]; if (now !== t) c.insertBefore(t, now || null); if (padW && !t.high) t.high = t.offsetHeight; high[i] += (t.high || 40) + 8; }
  }
  function notes(again) {
    if (lifted) return; const l = pads(), n = Math.max(1, Math.floor((padList.clientWidth + 8) / 150)), key = Core.canon([n, l.map(x => [x.id, x.text])]); if (!again && padList.dataset.k === key) return; padList.dataset.k = key; const top = padList.scrollTop;
    tileOf.clear(); if (!l.length) return padList.replaceChildren(none('Nothing written yet.'));
    cols = Array.from({ length: Math.min(n, Math.max(2, l.length)) }, () => el('div', { className: 'tcol' })); padList.replaceChildren(...cols);
    for (const x of l) tileOf.set(x.id, el('button', { className: 'tile', 'data-id': x.id, onclick: () => noteSheet(data.pad.find(p => p.id === x.id) || x) }, Notes.show(x.text)));
    lay(l.map(x => x.id)); for (const t of tileOf.values()) t.classList.toggle('cut', t.scrollHeight > t.clientHeight + 2); padList.scrollTop = top;
  }
  new ResizeObserver(() => { const w = padList.clientWidth; if (w !== padW) { padW = w; notes(true); } }).observe(padList);

  /* giving a tile another place: hold it on a touch screen, or just drag it with a mouse */
  padList.addEventListener('pointerdown', e => {
    const s = e.target.closest('.tile'); if (!s || lifted || e.button || !e.isPrimary || tileOf.size < 2) return;
    const mouse = e.pointerType === 'mouse', id = s.dataset.id, x = e.clientX, y = e.clientY, start = pads().map(p => p.id); let l = start, last = e, raf = 0, t = 0, gx = 0, gy = 0, spot = null;
    const at = () => { const b = padList.getBoundingClientRect(); return [last.clientX - b.left + padList.scrollLeft, last.clientY - b.top + padList.scrollTop]; };
    const inside = (q, px, py, m) => px >= q.offsetLeft - m && px <= q.offsetLeft + q.offsetWidth + m && py >= q.offsetTop - m && py <= q.offsetTop + q.offsetHeight + m;
    const step = () => {
      const [px, py] = at();
      /* after a change the pointer has to move on a little, or tiles of different sizes would keep trading places */
      if (!spot || Math.hypot(px - spot[0], py - spot[1]) > 12) {
        let to = null; if (!inside(s, px, py, 0)) { for (const q of tileOf.values()) if (q !== s && inside(q, px, py, 4)) to = q;
          if (!to) { const c = cols.find(c => px >= c.offsetLeft - 4 && px <= c.offsetLeft + c.offsetWidth + 4), q = c && c.lastElementChild; if (c && !q) to = tileOf.get(l[l.length - 1]); else if (q && py > q.offsetTop + q.offsetHeight) to = q; } }
        if (to && to !== s) {
          const old = new Map([...tileOf.values()].map(q => [q, [q.offsetLeft, q.offsetTop]])), j = l.indexOf(to.dataset.id), m = l.filter(k => k !== id); m.splice(j, 0, id); l = m; spot = [px, py]; lay(l); buzz('tick');
          for (const [q, [a, b]] of old) { const dx = a - q.offsetLeft, dy = b - q.offsetTop; if (q !== s && (dx || dy) && !calm.matches) q.animate({ transform: [`translate(${dx}px,${dy}px)`, 'translate(0,0)'] }, { duration: 260, easing: 'cubic-bezier(.2,.85,.25,1)' }); }
        }
      }
      s.style.transform = `translate(${px - gx - s.offsetLeft}px,${py - gy - s.offsetTop}px)`;
    };
    const roll = () => { const b = padList.getBoundingClientRect(), v = last.clientY < b.top + 44 ? last.clientY - b.top - 44 : last.clientY > b.bottom - 44 ? last.clientY - b.bottom + 44 : 0; if (v) { const was = padList.scrollTop; padList.scrollTop += Math.max(-9, Math.min(9, v / 5)); if (padList.scrollTop !== was) step(); } raf = requestAnimationFrame(roll); };
    const lift = () => { if (!s.isConnected) return stop(false); lifted = true; const b = padList.getBoundingClientRect(); gx = x - b.left + padList.scrollLeft - s.offsetLeft; gy = y - b.top + padList.scrollTop - s.offsetTop; s.classList.add('up'); document.documentElement.classList.add('held-any'); getSelection().removeAllRanges(); buzz('on'); raf = requestAnimationFrame(roll); step(); };
    const go = ev => { if (ev.pointerId !== e.pointerId) return; last = ev; if (lifted) return step(); if (Math.hypot(ev.clientX - x, ev.clientY - y) > (mouse ? 5 : 9)) mouse ? lift() : stop(false); };
    const stop = ok => {
      clearTimeout(t); cancelAnimationFrame(raf); removeEventListener('pointermove', go); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); removeEventListener('keydown', esc, true); if (!lifted) return;
      const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60);
      const [px, py] = at(); if (!ok) lay(l = start); const dx = px - gx - s.offsetLeft, dy = py - gy - s.offsetTop; s.style.transform = ''; s.classList.remove('up'); document.documentElement.classList.remove('held-any'); lifted = false;
      if (!calm.matches) s.animate({ transform: [`translate(${dx}px,${dy}px)`, 'translate(0,0)'] }, { duration: 260, easing: 'cubic-bezier(.2,.85,.25,1)' });
      if (l.join() !== start.join()) { padList.dataset.k = Core.canon([Math.max(1, Math.floor((padList.clientWidth + 8) / 150)), l.map(k => { const p = data.pad.find(p => p.id === k) || {}; return [p.id, p.text]; })]); edit(d => { d.tiles = { u: Date.now(), l }; }); } else notes();
    };
    const up = ev => { if (ev.pointerId === e.pointerId) stop(true); }, no = ev => { if (ev.pointerId === e.pointerId) stop(false); }, esc = ev => { if (lifted && ev.key === 'Escape') { ev.stopPropagation(); stop(false); } };
    addEventListener('pointermove', go); addEventListener('pointerup', up); addEventListener('pointercancel', no); addEventListener('keydown', esc, true); if (!mouse) t = setTimeout(lift, 350);
  });
  padList.addEventListener('touchmove', e => { if (lifted && e.cancelable) e.preventDefault(); }, { passive: false }); padList.addEventListener('contextmenu', e => { if (finger && e.target.closest('.tile')) e.preventDefault(); });
  const put_ = (e, s) => { if (e.textContent !== s) e.textContent = s; };

  /* calendar */
  let off = 0, sel = '', mode = 'month'; const calBody = el('div', { className: 'cal' }), calName = el('span', { className: 'mon' }), fMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
  const move = by => () => { off += by; sel = ''; calendar(); };
  const eventsOf = k => [...db.exams.filter(e => e.day === k).map(e => [e.name, 'Exam']), ...data.rem.filter(r => Core.dayKey(r.at) === k).sort((a, b) => a.at - b.at).map(r => [r.text, fTime.format(r.at), r])];
  function calendar() {
    const t = today(), T0 = Core.keyDate(t), day = sel || t, tiny = mode === 'tiny', week = mode === 'week'; let keys, name;
    if (week) { keys = Core.weekKeys(t, st.week, off); name = fMonth.format(Core.keyDate(keys[3])); }
    else { const a = new Date(T0.getFullYear(), T0.getMonth() + (tiny ? 0 : off), 1), m = a.getMonth(); let k = Core.weekKeys(Core.dayKey(a.getTime()), st.week, 0)[0]; keys = []; do for (let i = 0; i < 7; i++) { keys.push(k); k = Core.addDays(k, 1); } while (Core.keyDate(k).getMonth() === m); name = fMonth.format(a); }
    const key = Core.canon([t, off, sel, mode, st.week, db.exams, data.rem, Core.dur(dayT(days, day))]); if (calBody.dataset.k === key) return; calBody.dataset.k = key;
    put_(calName, tiny ? '' : name); const ev = eventsOf(day), mo = name && Core.keyDate(keys[10] || keys[3]).getMonth(), studied = dayT(days, day);
    const evs = ev.map(([n, w, r]) => el(r ? 'button' : 'div', Object.assign({ className: 'ev' }, r ? { onclick: () => remSheet(r) } : {}), el('span', {}, n), el('span', { className: 'sub' }, w)));
    calBody.replaceChildren(...(tiny ? [el('div', { className: 'date' }, el('span', { className: 'sub' }, DN[T0.getDay()]), el('strong', {}, T0.getDate()), el('span', { className: 'sub' }, ev.length ? ev[0][0] : fMonth.format(T0)))] : [
      el('div', { className: 'days' }, wdays().map(i => el('span', { className: 'wd' }, DN[i][0])), keys.map(k => { const d = Core.keyDate(k), has = eventsOf(k).length; return el('button', { className: 'd' + (k === t ? ' now' : '') + (!week && d.getMonth() !== mo ? ' out' : '') + (has ? ' has' : ''), 'aria-pressed': k === sel, 'aria-label': `${d.getDate()} ${name}${has ? ', ' + has + ' planned' : ''}`, onclick() { sel = sel === k ? '' : k; calendar(); } }, d.getDate()); })),
      el('div', { className: 'agenda' }, el('div', { className: 'row' }, el('b', {}, dayName(day)), day >= t ? el('button', { className: 'link', onclick: () => remSheet(null, day) }, '+ Reminder') : ''), evs, studied >= MIN ? none(Core.dur(studied) + ' studied.') : !ev.length && none('Nothing planned.'))]));
  }

  /* The ArchiveTune bridge of the Android app; a website has none. */
  const music = typeof Native !== 'undefined' && Native.music || null;
  const node = {
    timer: hero, today: $('#today'), streak: $('#streak'), week: $('#week'),
    calendar: card('Calendar', [calName, mini('Before', IC.left, move(-1)), mini('After', IC.right, move(1))], calBody),
    reminders: card('Reminders', mini('New reminder', PLUS, () => remSheet()), remList),
    todo: card('To-do', clear, todoList, todoIn),
    notes: card('Notes', mini('New note', PLUS, () => noteSheet()), padList),
    alarm: card('Alarm', mini('New alarm', PLUS, () => alarmSheet()), alarmList),
    syllabus: Study.card({ card, mini, PLUS }), plan: Planner.card({ card, mini, PLUS }), music: music ? music.card({ card, mini, PLUS }) : card('Music', [])
  };
  const NAMES = { timer: 'Timer', today: 'Today', streak: 'Streak', week: 'This week', calendar: 'Calendar', reminders: 'Reminders', todo: 'To-do', notes: 'Notes', alarm: 'Alarm', syllabus: 'Syllabus', plan: 'Planner', music: 'Music' };
  /* These two are only there for people who turned them on. */
  const there = k => k === 'plan' ? Planner.on() : k === 'music' ? !!music && music.on() : true;

  /* ---------- the board ----------
     Wide screens: 24 columns and rows of 20 px, so a card can go nearly anywhere and still line up with the others. */
  const COLS = 24, ROW = 20, wide = matchMedia('(min-width:860px)'), mouse = matchMedia('(hover:hover) and (pointer:fine)');
  const HOME = { timer: [0, 0, 9, 23], today: [0, 23, 5, 6], streak: [5, 23, 4, 6], week: [0, 29, 9, 13], calendar: [9, 0, 8, 21], notes: [9, 21, 8, 21], todo: [17, 0, 7, 16], reminders: [17, 16, 7, 14], alarm: [17, 30, 7, 12], syllabus: [0, 42, 9, 18], plan: [9, 42, 8, 18], music: [17, 42, 7, 12] };
  const SMALL = { timer: [250, 0], today: [140, 84], streak: [120, 84], week: [190, 150], calendar: [140, 124], reminders: [190, 150], todo: [190, 170], notes: [240, 300], alarm: [200, 140], syllabus: [210, 170], plan: [230, 170], music: [230, 170] };
  const slot = {}, ghost = el('div', { className: 'ghost', hidden: true }), hint = el('span', { className: 'sub' }),
    reset = el('button', { className: 'link', onclick() { const f = free(), was = f ? data.deck.l : data.order.l, set = f ? keep : row; set(f ? {} : []); toast('The cards are back in place.', 'Undo', () => set(was)); } }, 'Reset layout'),
    lockRow = toggle('Lock layout', '', false, v => edit(d => { const k = free() ? 'deck' : 'order', { l } = d[k]; d[k] = Object.assign({ u: Date.now(), l }, v ? { lock: 1 } : {}); })), foot = el('div', { className: 'foot g' }, lockRow, hint, reset);
  for (const k of Core.CARDS) {
    const grip = e => el('span', { className: 'rs ' + e, 'data-e': e });
    slot[k] = el('div', { className: 'slot s-' + k, 'data-c': k }, node[k], grip('r'), grip('b'), el('button', { className: 'rs c', 'data-e': 'c', 'aria-label': `Move ${NAMES[k]} with the arrow keys, resize it with Shift and the arrow keys`, onkeydown: e => nudge(e, k) }));
  }
  P.replaceChildren(...Object.values(slot), ghost, foot); P.classList.add('board');
  let cw = 0, gap = 16, now = {}, fitted = '', minH = 0, minKey = '';
  const free = () => wide.matches, desk = () => free() && mouse.matches, can = () => desk() && !data.deck.lock;
  /* The timer grows with its card: --grow makes the digits or the dial bigger until the card is full. */
  const tall = g => { hero.style.setProperty('--grow', g + 'px'); return hero.offsetHeight; }, LOW = -70;
  function measure(w) { const k = [w, Look.name(), fontNow(), tm.mode, innerWidth].join(); if (k === minKey) return minH; slot.timer.style.width = w + 'px'; hero.classList.add('loose'); minH = tall(LOW); hero.classList.remove('loose'); minKey = k; fitted = ''; return minH; }
  function fit(w, h) {
    const k = [w, h, minKey].join(); if (k === fitted) return; hero.classList.add('loose'); let a = LOW, b = 420; if (tall(b) <= h) a = b; else for (let i = 0; i < 9; i++) { const m = (a + b) / 2; tall(m) <= h ? a = m : b = m; } tall(a); hero.classList.remove('loose'); fitted = k;
  }
  const px = r => [r[0] * cw, r[1] * ROW, r[2] * cw - gap, r[3] * ROW - gap];
  /* What is saved, made to fit this window and this theme. The saved layout itself isn't touched by that. */
  function least(k, w) { const n = Math.ceil((SMALL[k][0] + gap) / cw), c = Math.min(COLS, Math.max(w, n)); return [c, Math.ceil(((k === 'timer' ? measure(c * cw - gap) : SMALL[k][1]) + gap) / ROW)]; }
  function tidy(l, first) { const out = {}; for (const k of Core.CARDS.filter(there)) { const r = l[k] || HOME[k], [w, h] = least(k, r[2]); out[k] = [Math.max(0, Math.min(r[0], COLS - w)), r[1], w, Math.max(r[3], h)]; } return Core.settle(out, first); }
  function place(k, r) {
    const [x, y, w, h] = px(r), s = slot[k].style; s.left = x + 'px'; s.top = y + 'px'; size(k, w, h);
  }
  function size(k, w, h) {
    slot[k].style.width = w + 'px'; slot[k].style.height = h + 'px'; if (k === 'timer') { measure(w); slot[k].style.width = w + 'px'; fit(w, h); }
    if (k === 'calendar') { const m = w < 235 || h < 190 ? 'tiny' : h < 320 ? 'week' : 'month'; if (m !== mode) { if (m === 'week' || mode === 'week') off = 0; mode = m; node.calendar.dataset.m = m; calendar(); } }
  }
  function layout() {
const f = free(), mine = f ? data.deck : data.order; P.classList.toggle('free', f); P.classList.toggle('desk', desk()); P.classList.toggle('can', can()); P.classList.toggle('sort', !f && !mine.lock);
    lockRow.lastChild.checked = !!mine.lock; hint.hidden = !!mine.lock; put_(hint, f ? 'Drag a card to move it. Pull an edge or its corner to resize it.' : coarse ? 'Hold a card’s name, then drag the card up or down.' : 'Drag a card by its name to move it up or down.'); reset.hidden = !!mine.lock || (f ? !Object.keys(mine.l).length : inRow().join() === Core.TOOLS.filter(there).join()); for (const k of ['plan', 'music']) slot[k].hidden = !there(k);
    if (!f) { if (!held) stand(inRow()); for (const k in slot) slot[k].removeAttribute('style'); hero.style.removeProperty('--grow'); P.style.height = ''; fitted = minKey = ''; if (mode !== 'month') { mode = 'month'; off = 0; calendar(); } node.calendar.dataset.m = mode; return; }
    if (!P.clientWidth || held) return; gap = parseFloat(getComputedStyle(P).columnGap) || 0; cw = (P.clientWidth + gap) / COLS; now = tidy(data.deck.l); for (const k in now) place(k, now[k]); end();
  }
  const end = () => { const h = Math.max(...Object.values(now).map(r => r[1] + r[3])) * ROW; P.style.height = h + 'px'; };
  const keep = l => edit(d => { d.deck = Object.assign({}, d.deck, { u: Date.now(), l }); });
  /* Phones and narrow windows: one column. The timer, today, streak and the week stay on top, the cards below can change places. */
  const inRow = () => [...data.order.l, ...Core.TOOLS.filter(k => !data.order.l.includes(k))].filter(there), row = l => edit(d => { d.order = Object.assign({}, d.order, { u: Date.now(), l }); });
  function stand(l) { l.forEach((k, i) => { const at = P.children[4 + i]; if (at !== slot[k]) at.before(slot[k]); }); }
  new ResizeObserver(layout).observe(P); mouse.addEventListener('change', layout);

  /* moving and resizing with the mouse */
  let held = null;
  P.addEventListener('pointerdown', e => {
    const s = e.target.closest('.slot'); if (!s || !can() || e.button || e.pointerType === 'touch' || held) return;
    const rs = e.target.closest('.rs'), b = e.target.closest('button,input,textarea,label,a'); if (!rs && b && !b.classList.contains('g') && b.id !== 'clockBtn') return;
    const k = s.dataset.c, x = e.clientX, y = e.clientY + scrollY; let raf = 0, last = e, l = now; const base = now, r0 = now[k], [L, T_, W, H] = px(r0), edge = rs && rs.dataset.e;
    held = { k, on: false }; if (rs) e.preventDefault();
    const step = () => {
      const dx = last.clientX - x, dy = last.clientY + scrollY - y; let r;
      if (!edge) { s.style.transform = `translate(${dx}px,${dy}px)`; r = [Math.max(0, Math.min(COLS - r0[2], Math.round((L + dx) / cw))), Math.max(0, Math.round((T_ + dy) / ROW)), r0[2], r0[3]]; }
      else {
        const w = edge === 'b' ? W : Math.max(SMALL[k][0], Math.min(W + dx, (COLS - r0[0]) * cw - gap)), c = Math.max(1, Math.min(COLS - r0[0], Math.round((w + gap) / cw))), low = least(k, c), h = Math.max(low[1] * ROW - gap, edge === 'r' ? H : H + dy);
        size(k, w, h); r = [r0[0], r0[1], Math.min(low[0], COLS - r0[0]), Math.max(low[1], Math.round((h + gap) / ROW))];
      }
      if (l[k].join() !== r.join()) { l = Core.settle(Object.assign({}, base, { [k]: r }), k); for (const o in l) if (o !== k) { const [a, b] = px(l[o]); slot[o].style.left = a + 'px'; slot[o].style.top = b + 'px'; } now = l; end(); }
      const g = px(l[k]); ['left', 'top', 'width', 'height'].forEach((n, i) => { ghost.style[n] = g[i] + 'px'; });
    };
    /* near the top or the bottom of the window the page scrolls along */
    const roll = () => { const v = last.clientY < 60 ? last.clientY - 60 : last.clientY > innerHeight - 70 ? last.clientY - innerHeight + 70 : 0; if (v) { scrollBy(0, v / 5); step(); } raf = requestAnimationFrame(roll); };
    const go = ev => {
      if (ev.pointerId !== e.pointerId) return; last = ev;
      if (!held.on) { if (Math.hypot(ev.clientX - x, ev.clientY + scrollY - y) < 5) return; held.on = true; try { s.setPointerCapture(e.pointerId); } catch (x) {} s.classList.add('held'); P.classList.add('moving'); document.documentElement.classList.add('held-any'); getSelection().removeAllRanges(); ghost.hidden = false; raf = requestAnimationFrame(roll); }
      step();
    };
    const stop = ok => {
      removeEventListener('pointermove', go); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); removeEventListener('keydown', esc, true); cancelAnimationFrame(raf);
      const on = held.on; held = null; if (!on) return; ghost.hidden = true; P.classList.remove('moving'); document.documentElement.classList.remove('held-any');
      /* the click that follows a drag isn't one */
      const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60);
      if (!edge) { const [a, b] = px(ok ? l[k] : r0), dx = L + last.clientX - x - a, dy = T_ + last.clientY + scrollY - y - b; if (s.animate && !calm.matches) s.animate({ transform: [`translate(${dx}px,${dy}px)`, 'translate(0,0)'] }, { duration: 260, easing: 'cubic-bezier(.2,.85,.25,1)' }); s.style.transform = ''; }
      /* it glides from where it was let go, so its own place has to change at once */
      s.style.transition = 'none'; s.classList.remove('held'); if (ok && Core.canon(l) !== Core.canon(base)) keep(l); else layout(); void s.offsetWidth; s.style.transition = '';
    };
    const up = ev => { if (ev.pointerId === e.pointerId) stop(true); }, no = ev => { if (ev.pointerId === e.pointerId) stop(false); }, esc = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); stop(false); } };
    addEventListener('pointermove', go); addEventListener('pointerup', up); addEventListener('pointercancel', no); addEventListener('keydown', esc, true);
  });
  /* changing places in the column: hold a card's name (or just drag it with a mouse) */
  P.addEventListener('pointerdown', e => {
    const s = e.target.closest('.slot'), k = s && s.dataset.c, grip = e.target.closest('.tool>.row'); if (!grip || !P.classList.contains('sort') || !Core.TOOLS.includes(k) || e.button || !e.isPrimary || held || e.target.closest('button,a')) return;
    const mouse = e.pointerType === 'mouse', x = e.clientX, y = e.clientY; let l = inRow(), last = e, raf = 0, grab = 0, sunk = 0, t = 0; const was = l.join();
    const step = () => {
      const vis = () => last.clientY + scrollY - grab; for (;;) {
        const i = l.indexOf(k), top = vis(), n = l[i + 1] && slot[l[i + 1]], b = l[i - 1] && slot[l[i - 1]]; let j = i;
        if (n && top + s.offsetHeight > n.offsetTop + n.offsetHeight / 2) j = i + 1; else if (b && top < b.offsetTop + b.offsetHeight / 2) j = i - 1; if (j === i) break;
        const old = l.map(q => slot[q].offsetTop), m = l.slice(); m.splice(i, 1); m.splice(j, 0, k); m.forEach((q, c) => { slot[q].style.order = c + 1; });
        l.forEach((q, c) => { const d = old[c] - slot[q].offsetTop; if (q !== k && d && !calm.matches) slot[q].animate({ transform: [`translate(0,${d}px)`, 'translate(0,0)'] }, { duration: 260, easing: 'cubic-bezier(.2,.85,.25,1)' }); }); l = m; buzz('tick');
      }
      s.style.transform = `translate(0,${sunk = vis() - s.offsetTop}px)`;
    };
    const roll = () => { const v = last.clientY < 90 ? last.clientY - 90 : last.clientY > innerHeight - 150 ? last.clientY - innerHeight + 150 : 0; if (v) { scrollBy(0, v / 7); step(); } raf = requestAnimationFrame(roll); };
    const lift = () => { held = { k, on: true }; grab = y + scrollY - s.offsetTop; Core.TOOLS.forEach(q => { slot[q].style.order = l.indexOf(q) + 1; }); foot.style.order = 9; s.classList.add('held'); P.classList.add('moving'); document.documentElement.classList.add('held-any'); getSelection().removeAllRanges(); buzz('on'); raf = requestAnimationFrame(roll); step(); };
    const go = ev => { if (ev.pointerId !== e.pointerId) return; last = ev; if (held) return step(); if (Math.hypot(ev.clientX - x, ev.clientY - y) > (mouse ? 5 : 9)) mouse ? lift() : stop(false); };
    const stop = ok => {
      clearTimeout(t); cancelAnimationFrame(raf); removeEventListener('pointermove', go); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); removeEventListener('keydown', esc, true); if (!held) return;
      const from = s.offsetTop + sunk; held = null; if (!ok) l = was.split(','); P.classList.remove('moving'); document.documentElement.classList.remove('held-any'); for (const q of Core.TOOLS) slot[q].style.order = ''; foot.style.order = ''; s.style.transform = ''; stand(l);
      const d = from - s.offsetTop; if (d && !calm.matches) s.animate({ transform: [`translate(0,${d}px)`, 'translate(0,0)'] }, { duration: 260, easing: 'cubic-bezier(.2,.85,.25,1)' }); s.classList.remove('held'); if (l.join() !== was) row(l); else layout();
    };
    const up = ev => { if (ev.pointerId === e.pointerId) stop(true); }, no = ev => { if (ev.pointerId === e.pointerId) stop(false); }, esc = ev => { if (held && ev.key === 'Escape') { ev.stopPropagation(); stop(false); } };
    addEventListener('pointermove', go); addEventListener('pointerup', up); addEventListener('pointercancel', no); addEventListener('keydown', esc, true); if (!mouse) t = setTimeout(lift, 350);
  });
  /* only the names listen for this, so scrolling anywhere else never waits for it */
  for (const k of Core.TOOLS) { const r = node[k].firstElementChild; r.addEventListener('touchmove', e => { if (held && e.cancelable) e.preventDefault(); }, { passive: false }); r.addEventListener('contextmenu', e => { if (P.classList.contains('sort') && finger) e.preventDefault(); }); }
  P.addEventListener('dragstart', e => { if (can()) e.preventDefault(); });
  function nudge(e, k) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || !can()) return; e.preventDefault(); const r = now[k].slice();
    if (e.shiftKey) { r[2] = Math.max(1, Math.min(COLS - r[0], r[2] + d[0])); r[3] = Math.max(1, r[3] + d[1]); } else { r[0] = Math.max(0, Math.min(COLS - r[2], r[0] + d[0])); r[1] = Math.max(0, r[1] + d[1]); }
    keep(tidy(Object.assign({}, now, { [k]: r }), k));
  }

  draw = () => { todos(); rems(); alarms(); notes(); calendar(); layout(); };
  addEventListener('midfocus-sync', () => { calendar(); alarms(); layout(); });
  addEventListener('midfocus-look', layout);
  addEventListener('storage', e => { if (!e.key || e.key === K + 'cards') { const r = Core.canon(data.rest); data = read(); draw(); plan(); if (Core.canon(data.rest) !== r) sync(); } });
  addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else check(); });
  if (document.fonts) document.fonts.ready.then(() => { minKey = ''; layout(); });
  check(); return api;
})();
