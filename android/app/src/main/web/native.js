'use strict';
/* Joins the web app to Android. Loaded before core.js; app.js calls Native.init() just before it starts.
   MidNative is the Java side (Bridge.java). The web app itself stays unchanged. */
const Native = (() => {
  const N = MidNative, load = k => N.get(k), save = (k, v) => N.set(k, v), wait = {};
  let next = 1, inits = null;
  /* Ask Java for something slow and wait for the answer. */
  const ask = (what, ...a) => new Promise((ok, no) => { const id = next++; wait[id] = [ok, no]; N[what](id, ...a); });
  const answer = (id, ok, v) => { const w = wait[id]; delete wait[id]; if (w) ok ? w[0](v) : w[1](Error(v || 'That didn’t work. Try again.')); };
  const b64 = async f => { const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
  const define = (o, k, v) => Object.defineProperty(o, k, Object.assign({ configurable: true }, v));

  /* ---------- things a browser has and a WebView hasn't ---------- */
  delete Navigator.prototype.serviceWorker; /* the files are in the APK already */
  define(navigator, 'standalone', { value: true });
  define(navigator, 'wakeLock', { value: { async request() { N.awake(true); const l = new EventTarget(); l.release = async () => { N.awake(false); l.dispatchEvent(new Event('release')); }; return l; } } });
  define(document.documentElement, 'requestFullscreen', { value: undefined }); /* the bars stay until the black screen, which hides them itself */
  define(navigator, 'canShare', { value: () => true });
  define(navigator, 'share', { value: async d => { const f = d.files && d.files[0]; N.share(f ? f.name : '', f ? f.type : '', f ? await b64(f) : '', [d.text, d.url].filter(Boolean).join(' ')); } });

  /* ---------- Google sign-in ----------
     Google doesn't allow its web sign-in inside apps. signin.js (AppSignIn) signs in through the real browser instead and keeps the
     lasting key in the app's private storage. window.google below stands in for Google's own script, so the web app needs no change. */
  const signer = () => { if (!window.AppSignIn) throw Error('Google sign-in isn’t in this version yet.'); return window.AppSignIn; };
  const token = async (kind, interactive) => signer().token(kind, interactive);
  window.google = { accounts: {
    oauth2: {
      initTokenClient: c => ({ requestAccessToken() { token('sync', true).then(t => c.callback({ access_token: t.access_token, expires_in: t.expires_in, scope: t.scope || DRIVE }), e => { toast(e.message); c.error_callback({ type: 'popup_closed' }); }); } }),
      hasGrantedAllScopes: (r, ...s) => s.every(x => (r.scope || '').split(' ').includes(x))
    },
    id: {
      initialize(c) { inits = c; },
      renderButton(slot) {
        const b = btn('Continue with Google', async () => {
          b.disabled = true;
          try { let t = await token('sync', false).catch(() => null); if (!t || !t.id_token) t = await token('friends', true); await inits.callback({ credential: t.id_token }); } catch (e) { toast(e.message); }
          b.disabled = false;
        }, 'pri'); b.style.width = '100%'; slot.replaceChildren(b);
      },
      disableAutoSelect() {}
    }
  } };
  /* The web app's sign-in ends after an hour. Here it is renewed quietly. */
  const DRIVE = 'https://www.googleapis.com/auth/drive.appdata';
  let ends = 0;
  async function renew() {
    const s = store.get('sync'); if (!s || !s.on || document.hidden || !window.AppSignIn || ends > Date.now() + 120000) return;
    let t; try { t = await token('sync', false); } catch (e) { return; }
    if (!t) return; ends = Date.now() + t.expires_in * 1000;
    Sync._tok({ t: t.access_token, end: ends }); document.dispatchEvent(new Event('visibilitychange'));
  }
  const signOut = kind => { if (kind === 'sync') ends = 0; if (window.AppSignIn) window.AppSignIn.signOut(kind); };

  /* ---------- timer: notification, alarm and ring ---------- */
  let sent = '', hold = false;
  /* Where a MarvelTubes clock should be: its stages are focus, break, focus, break and so on, with the long break last.
     Null means the clock is free: nothing has started, or the stopwatch is on. */
  function tubePlan(now) {
    if (tm.mode !== 'pomo' || idle() && tm.phase === 'focus' && !tm.cyc) return null;
    const plan = []; for (let i = 1; i <= st.cycles; i++) plan.push(st.focus, i < st.cycles ? st.short : st.long);
    const stage = tm.phase === 'long' ? plan.length - 1 : tm.phase === 'short' ? 2 * tm.cyc - 1 : 2 * tm.cyc;
    return { run: tm.run, at: tm.run ? T.endAt(tm) : 0, left: tm.run ? 0 : T.left(tm, now), len: tm.len, stage: Math.max(0, Math.min(plan.length - 1, stage)), plan };
  }
  function tellPlan() {
    if (hold) return;
    const watch = tm.mode === 'watch', now = Date.now();
    const p = JSON.stringify({ run: tm.run, paused: !tm.run && !idle(), watch, focus: tm.phase === 'focus', at: !tm.run ? 0 : watch ? now - T.elapsed(tm, now) : T.endAt(tm),
      name: watch ? 'Stopwatch' : { focus: 'Focus', short: 'Break', long: 'Long break' }[tm.phase], tube: tubePlan(now), sub: tm.sub && (watch || tm.phase === 'focus') ? subName(tm.sub) : '', color: tm.sub && tm.phase === 'focus' ? subColor(tm.sub) : '',
      len: watch ? 0 : tm.len, left: tm.run ? 0 : watch ? T.elapsed(tm, now) : T.left(tm, now), cycle: watch ? '' : `Cycle ${Math.min(st.cycles, tm.phase === 'focus' ? tm.cyc + 1 : Math.max(1, tm.cyc))} of ${st.cycles}`, ring: st.ring, vol: st.vol, vibrate: st.vibrate });
    if (p !== sent) { sent = p; N.plan(p); }
  }

  /* Skip in the notification: the next round starts right away, because the app isn't there to start it in. Java hears of it once,
     in the end, so its service never stops in between. A stopwatch just ends. */
  function skip() {
    if (idle()) return; const watch = tm.mode === 'watch';
    hold = true; try { stopEarly(true); if (!watch) start(); } finally { hold = false; } tellPlan();
  }

  /* ---------- alarms and reminders ----------
     Java rings them, whether this page is there or not. cards.js calls cards() just before it starts. */
  let C = null, webRinger = null, told = '';
  function cards(api) {
    C = api; webRinger = api.ringer; api.ringer = () => N.cardsDue(); settle(); addEventListener('midfocus-cards', tellCards); addEventListener('midfocus-cards', tellSoon);
  }
  function tellCards() {
    const d = C.read(), of = { alarm: d.alarm, rem: d.rem }, list = C.upcoming().map(u => {
      const x = u.id && of[u.kind].find(x => x.id === u.id), o = { kind: u.kind, id: u.id, at: u.at, text: u.text || '' };
      if (x && u.kind === 'alarm') { o.t = x.t; o.days = x.days || 0; } if (x && x.rep) o.rep = x.rep; return o;
    }), s = JSON.stringify({ list, ids: [...d.alarm, ...d.rem].map(x => x.id) });
    if (s === told) return; told = s; N.cards(s);
    if (list.length && load('cardsAsked') !== '1' && !document.hidden) { save('cardsAsked', '1'); if (!setupState().notify) N.ask('notify'); }
    if (list.some(x => x.kind === 'alarm') && load('fullAsked') !== '1' && !document.hidden && setupState().full === false) { save('fullAsked', '1'); setTimeout(() => toast('Your phone won’t let alarms fill the locked screen.', 'Allow', () => N.ask('full'), 15000), 4000); }
  }
  /* Catches up with what Java rang: single alarms go off, repeating reminders move on, and what was ticked off in a notification goes.
     As in cards.js these are automatic changes, so u + 1: they never beat an edit made later. */
  function settle() {
    if (!C) return; ticks(); const l = JSON.parse(N.cardsRung()), now = Date.now(); if (!l.length) return;
    const rang = l.filter(x => !x.done).map(x => x.at), last = store.get('rung'); if (rang.length) store.set('rung', Math.max(Number.isFinite(last) && last <= now ? last : 0, ...rang));
    C.edit(d => { for (const x of l) {
      if (x.kind === 'alarm') { const a = d.alarm.find(a => a.id === x.id); if (a && a.on && !a.days && a.u <= x.at) { a.on = false; a.u++; } continue; }
      const r = d.rem.find(r => r.id === x.id); if (!r) continue;
      if (r.rep) { if (r.at <= x.at) { r.at = Core.remNext(r, now); r.u++; } } else if (x.done && r.at <= x.at) { d.rem = d.rem.filter(y => y !== r); bury(d, r.id); }
    } });
  }
  /* What was ticked on a widget. The person did that, so it counts from the moment of the tap. A reminder comes with settle()'s own list. */
  function ticks() {
    const l = JSON.parse(N.widgetTicks()).filter(t => t.k !== 'rem'); if (!l.length) return;
    C.edit(d => { for (const t of l) { const x = d[t.k].find(x => x.id === t.id); if (!x || x.u > t.u) continue; if (t.k === 'alarm') x.on = t.on; else if (t.on) x.done = 1; else delete x.done; x.u = Math.max(x.u + 1, t.u); } });
  }

  /* ---------- home screen widgets ----------
     Java draws them from this copy, also when the page is gone. */
  let shownThere = '', soon = 0;
  const FLAG = { b: 1, i: 2, u: 4, s: 8, h: 16 };
  /* A note as a title and [text, style] pieces, cut to what fits on a tile. */
  function pieces(text) {
    const runs = [], put = (t, f) => { if (t) runs.push([t, f]); }; let title = '', room = 400;
    Core.note(text.slice(0, 1200).trim()).forEach(l => {
      if (l.t) { title = l.r.map(r => r[0]).join('').slice(0, 100); return; } if (room <= 0) return;
      put((runs.length ? '\n' : '') + (l.m ? '\u2003'.repeat(l.d || 0) + l.m + ' ' : ''), 0);
      for (const [t, f] of l.r) { put(t.slice(0, room), [...f].reduce((a, c) => a | FLAG[c], 0)); room -= t.length; }
    });
    return { title, runs };
  }
  function widgetData() {
    const d = C.read(), now = Date.now(), all = allDays(now), today = Core.dayKey(now), some = {}, streaks = {};
    for (let i = -13; i <= 1; i++) { const k = Core.addDays(today, i); if (dayT(all, k)) some[k] = dayT(all, k); }
    for (let i = 0; i < 8; i++) { const k = Core.addDays(today, i); streaks[k] = streakOf(all, k); }
    return { week: st.week, goal: st.goal * MIN, days: some, streaks, best: Core.bestStreak(all, offDays()), exams: db.exams.filter(e => e.day >= today.slice(0, 8)).slice(0, 60).map(e => ({ name: e.name, day: e.day })),
      todo: d.todo.sort((a, b) => (a.done || 0) - (b.done || 0) || a.c - b.c).slice(0, 60).map(x => ({ id: x.id, text: x.text, done: !!x.done })),
      rem: d.rem.sort((a, b) => a.at - b.at).slice(0, 60).map(x => ({ id: x.id, text: x.text, at: x.at, rep: x.rep || '' })),
      alarm: d.alarm.sort((a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : a.c - b.c).slice(0, 40).map(a => ({ id: a.id, t: a.t, days: a.days, on: a.on, name: a.name, at: a.on ? Core.alarmAfter(a, now) : 0 })),
      pad: (Core.tiles ? Core.tiles(d) : d.pad.sort((a, b) => b.c - a.c)).filter(p => p.text.trim()).slice(0, 30).map(p => Object.assign({ id: p.id }, pieces(p.text))) };
  }
  function tellWidgets() { soon = 0; if (!C || N.tv()) return; const s = JSON.stringify(widgetData()); if (s !== shownThere) { shownThere = s; N.widgets(s); } }
  const tellSoon = () => { if (!soon) soon = setTimeout(tellWidgets, 200); };
  /* A tap on a widget opens the app at that card. */
  function open(card, id, add) {
    if (black) leaveBlack(); if (sheetOpen()) closeSheet(); go('timer');
    if (card === 'notes' && (add || id)) return C.open(card, id);
    const slot = $('.s-' + card); if (!slot) return; slot.scrollIntoView({ block: 'center' });
    if (add) { const b = slot.querySelector('[aria-label^="New "]'), f = slot.querySelector('input'); if (b) b.click(); else if (f) f.focus(); }
  }
  const WIDGETS = { timer: 'Focus timer', today: 'Today', streak: 'Streak', week: 'This week', calendar: 'Calendar', reminders: 'Reminders', todo: 'To-do', notes: 'Notes', alarm: 'Alarms' };
  const widgetSheet = () => sheet('Home screen widgets', [el('p', {}, 'Each card has its own widget. After you add one, hold it to change its size.'),
    el('div', { className: 'box' }, Object.entries(WIDGETS).map(([k, n]) => el('div', { className: 'set' }, n, el('button', { className: 'btn small', style: 'flex:none;min-width:84px', 'aria-label': 'Add ' + n, onclick: () => N.pin(k) }, 'Add')))),
    N.sdk() >= 36 && el('p', { className: 'sub' }, 'They work on the lock screen too, if your phone has room for widgets there.'), btn('Done', closeSheet, 'pri')]);

  /* A reminder while the app is open: the web app's own pop-up and sound. */
  const remind = due => webRinger(due.map(x => { const r = C.read().rem.find(r => r.id === x.id); return Object.assign({}, x, { id: r && !r.rep ? x.id : '' }); }));

  /* ---------- updates ---------- */
  const DAY = 864e5;
  let bar = null, updating = false;
  function newer(u) {
    const notes = (u.notes || '').replace(/[#*`>]/g, '').trim().slice(0, 3000);
    bar = el('p', { className: 'sub', role: 'status' }, u.size ? (u.size / 1048576).toFixed(1) + ' MB' : '');
    const go = btn('Update', async () => {
      if (tm.run) return toast('Your timer is running. Update when it’s done.');
      if (!setupState().install) { N.ask('install'); return toast('Allow Mid Focus to install updates, then come back.'); }
      if (updating) return; updating = true; go.disabled = true; put(bar, 'Downloading…');
      try { await ask('update', JSON.stringify(u)); put(bar, 'Android will ask you to confirm.'); } catch (e) { put(bar, e.message); }
      updating = false; go.disabled = false;
    }, 'pri');
    sheet(`Version ${u.version} is out.`, [notes && el('p', { style: 'white-space:pre-wrap;overflow-wrap:anywhere' }, notes), bar, el('div', { className: 'btns' }, btn('Later', closeSheet), go)]);
  }
  async function check(byHand) {
    if (!byHand && (load('auto') === '0' || !idle() || document.hidden || Date.now() - (+load('checked') || 0) < DAY)) return;
    try {
      const u = await ask('check'); save('checked', String(Date.now()));
      if (!u) return byHand && toast('You have the newest version.');
      if (byHand) newer(u); else if (idle() && !sheetOpen()) toast(`Version ${u.version} is out.`, 'See what’s new', () => newer(u), 12000);
    } catch (e) { if (byHand) toast(e.message); }
  }

  /* ---------- permissions ---------- */
  const setupState = () => JSON.parse(N.setup());
  let setupBox = null;
  function fillSetup() {
    const s = setupState(), row = (k, name, why) => el('div', { className: 'set' }, el('span', {}, name, el('span', { className: 'sub' }, why)), s[k] ? el('b', { style: 'color:var(--p2)' }, 'On') : el('button', { className: 'btn small', style: 'flex:none;min-width:84px', onclick: () => N.ask(k) }, 'Allow'));
    setupBox.replaceChildren(row('notify', 'Notifications', 'The countdown, and a note when time’s up'), ...(N.sdk() < 33 ? [row('alarm', 'Exact alarms', 'Ring on the second, even when locked')] : []), ...(N.sdk() >= 34 && !N.tv() ? [row('full', 'Full screen alarms', 'Stop and Snooze on the locked screen')] : []), row('battery', 'Run without battery limits', 'So your phone doesn’t stop the timer'), row('install', 'Install updates', 'New versions, from inside the app'));
  }
  const setupRows = () => { setupBox = el('div', { className: 'box' }); fillSetup(); return setupBox; };
  function setup() { save('setup', '1'); sheet('Before you start.', [el('p', {}, 'Mid Focus works best with these. You can change them later in Settings.'), setupRows(), btn('Done', closeSheet, 'pri')]); }

  /* ---------- MarvelTubes clock ---------- */
  const tube = () => JSON.parse(N.tube());
  function tubeSheet() {
    const t = tube(), done = msg => { sent = ''; tellPlan(); tubeSheet(); toast(msg); };
    if (t.addr) return sheet('MarvelTubes clock', [el('p', {}, `Connected to ${t.name} at ${t.addr}.`), t.say && el('p', { className: 'sub', role: 'status' }, t.say),
      el('p', { className: 'sub' }, 'Start, pause and skip here, and the clock follows. Buttons on the clock don’t change this timer.'),
      el('div', { className: 'btns' }, btn('Disconnect', () => { N.tubeForget(); tubeSheet(); }), btn('Done', closeSheet, 'pri'))]);
    const f = el('input', { className: 'field', maxLength: 80, placeholder: 'Address, such as 192.168.0.25', 'aria-label': 'Clock address', inputMode: 'url', autocapitalize: 'off', spellcheck: false }), note = el('p', { className: 'sub', role: 'status' });
    const go = async (say, what, ...a) => { for (const b of [find, join]) b.disabled = true; put(note, say); try { done('Connected to ' + (await ask(what, ...a)).name + '.'); } catch (e) { put(note, e.message); } for (const b of [find, join]) b.disabled = false; };
    const find = btn('Find it', () => go('Looking around on your Wi-Fi…', 'tubeFind')), join = btn('Connect', () => go('Connecting…', 'tubeConnect', f.value), 'pri');
    sheet('MarvelTubes clock', [el('p', {}, 'Show your focus and breaks on a MarvelTubes clock with a Pomodoro mode. The clock and this phone need to be on the same Wi-Fi.'), f, note, el('div', { className: 'btns' }, find, join),
      el('p', { className: 'sub' }, 'Your focus lengths replace the ones saved on the clock.')]);
  }

  /* ---------- the day planner ----------
     The page makes the plan. Java wakes it up for that, also when the app is closed. */
  const web = (method, url, key, body) => ask('web', method, url, key, body);
  function planWake() { Planner.auto().catch(() => false).then(ok => N.planDone(ok === true)); }

  /* ---------- ArchiveTune ----------
     The music app on the same phone (Tune.java). Its card is only there while the bridge is on. */
  const tune = () => JSON.parse(N.tune()), tuneOn = () => load('tune') === '1' && !N.tv(), follows = () => load('tuneFollow') === '1';
  let tuneFill = () => {}, wasFocus = null, waitTune = false;
  const focusing = () => tm.run && tm.phase === 'focus';
  /* Only when a focus starts or ends, so music that was paused or started by hand is left alone in between. */
  function tuneFollow() { const f = focusing(), was = wasFocus; wasFocus = f; if (was === null || was === f || !tuneOn() || !follows()) return; if (f) N.tuneDo('play', ''); else if (tune().playing) N.tuneDo('pause', ''); }
  function tuneSwitch(v) { save('tune', v ? '1' : '0'); N.tuneSwitched(); sync(); tuneFill(); }
  function tuneSheet() {
    const t = tune(), done = btn('Done', closeSheet, 'pri'), what = el('p', {}, 'Play your music from the ArchiveTune app on a card here, and let it start and pause with your timer.');
    if (tuneOn() && !(t.installed && t.allowed)) tuneSwitch(false);
    if (!t.installed) return sheet('ArchiveTune', [el('p', {}, 'ArchiveTune isn’t on this phone. If you install it, Mid Focus can play your music from there and start and pause it with your timer.'), done]);
    if (!t.allowed) return sheet('ArchiveTune', [what,
      el('p', {}, 'ArchiveTune only listens to apps that have Android’s “notification access”, so Mid Focus needs it. It reads none of your notifications.'),
      el('p', { className: 'sub' }, 'If Android calls it a restricted setting: open App info, tap the three dots at the top, choose Allow restricted settings, then come back and tap Allow.'),
      el('div', { className: 'btns' }, btn('App info', () => N.ask('info')), btn('Allow', () => { waitTune = true; N.ask('tune'); }, 'pri'))]);
    if (!tuneOn()) return sheet('ArchiveTune', [what, el('p', { className: 'sub' }, 'ArchiveTune is a separate app, not made by us. Mid Focus only presses its buttons.'), el('div', { className: 'btns' }, btn('Not now', closeSheet), btn('Turn on', () => { tuneSwitch(true); tuneSheet(); }, 'pri'))]);
    sheet('ArchiveTune', [el('p', {}, 'The Music card is on your Clock tab.'), el('div', { className: 'box' }, toggle('Play with the timer', 'Starts with your focus and pauses in breaks', follows(), v => save('tuneFollow', v ? '1' : '0'))), el('p', { className: 'sub' }, 'Turning this off here doesn’t take the notification access away. You can do that in your phone’s settings.'), el('div', { className: 'btns' }, btn('Phone settings', () => N.ask('tune')), btn('Turn off', () => { tuneSwitch(false); closeSheet(); }, 'bad'), done)]);
  }
  /* Its folders, and a search that plays right away. */
  async function tuneBrowse(at, name, back) {
    const box = el('div', { className: 'box list' }, el('p', { className: 'sub' }, 'Loading…')), f = el('input', { className: 'field', maxLength: 120, placeholder: 'Search and play', 'aria-label': 'Search and play', enterKeyHint: 'search', on: { keydown(e) { if (e.key === 'Enter' && !e.isComposing) find(); } } });
    const find = () => { const q = Core.str(f.value, 120); if (!q) return f.focus(); N.tuneDo('search', q); closeSheet(); toast('Looking for ' + q + '…'); };
    sheet(name || 'Choose music', [!at && el('div', { className: 'btns', style: 'flex-wrap:nowrap' }, f, el('button', { className: 'btn pri', style: 'flex:none', onclick: find }, 'Play')), box, back && btn('Back', back)]);
    const me = () => tuneBrowse(at, name, back);
    try {
      const l = await ask('tuneList', at || ''); if (!box.isConnected) return;
      box.replaceChildren(...(l.length ? l.slice(0, 300).map(x => el('button', { onclick: () => { if (x.open && !x.play) return tuneBrowse(x.id, x.title, me); N.tuneDo('id', x.id); closeSheet(); toast('Playing ' + x.title + '.'); } }, el('span', { className: 'row' }, el('span', { style: 'min-width:0;overflow-wrap:anywhere' }, x.title, x.sub && el('span', { className: 'sub', style: 'display:block' }, x.sub)), x.open && !x.play && el('span', { className: 'sub' }, 'Open')))) : [el('p', { className: 'sub' }, 'Nothing in here yet.')]));
    } catch (e) { if (box.isConnected) box.replaceChildren(el('p', { className: 'sub' }, e.message)); }
  }
  const music = { on: tuneOn, card(kit) {
    const info = el('div', { className: 'txt' }), play = el('button', { className: 'mini mid', onclick: () => N.tuneDo(tune().playing ? 'pause' : 'play', '') }), body = el('div', { className: 'tune' }, info,
      el('div', { className: 'keys' }, kit.mini('Song before', '<path d="M18 5 9 12l9 7zM5.500 5v14"/>', () => N.tuneDo('back', '')), play, kit.mini('Next song', IC.skip, () => N.tuneDo('next', ''))), el('button', { className: 'btn', onclick: () => tuneBrowse() }, 'Choose music'));
    tuneFill = () => { if (!tuneOn()) return; const t = tune(); info.replaceChildren(t.title || (t.connected ? 'Nothing playing' : t.say ? 'Not connected' : 'Connecting…'), el('span', { className: 'sub' }, t.title ? t.artist || 'ArchiveTune' : t.say || 'ArchiveTune')); play.replaceChildren(svg(t.playing ? IC.pause : IC.play)); play.setAttribute('aria-label', t.playing ? 'Pause music' : 'Play music'); };
    const node = kit.card('Music', kit.mini('Music options', '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>', () => tuneSheet()), body); setTimeout(tuneFill, 0); return node;
  } };
  /* Back in the app, perhaps from the phone's settings. */
  function tuneShown() { if (!tuneOn() && !waitTune) return; const t = tune(); if (waitTune && t.allowed) { waitTune = false; tuneSwitch(true); tuneSheet(); } else if (tuneOn() && !(t.allowed && t.installed)) { tuneSwitch(false); toast(t.installed ? 'The ArchiveTune bridge is off, because its access was taken away.' : 'The ArchiveTune bridge is off, because ArchiveTune isn’t here any more.'); } else tuneFill(); }

  /* ---------- Do Not Disturb ----------
     Java turns it on and off with the timer. The switch is only on while the phone allows it. */
  let dndBox = null;
  const dndSet = v => { save('dnd', v ? '1' : '0'); N.dnd(); };
  const dndRow = () => dndBox = toggle('Do Not Disturb while you focus', 'Only calls and alarms come through. It ends with the round, and in breaks and pauses.', load('dnd') === '1' && setupState().dnd, v => {
    dndSet(v); if (v && !setupState().dnd) { N.ask('dnd'); toast('Allow Mid Focus here, then come back.'); }
  });
  /* Back in the app, perhaps from the phone's settings. */
  function dndShown() {
    if (load('dnd') !== '1') return;
    if (setupState().dnd) return load('dndSeen') !== '1' && (save('dndSeen', '1'), N.dnd());
    save('dnd', '0'); save('dndSeen', '0'); if (dndBox && dndBox.isConnected) dndBox.querySelector('input').checked = false;
  }

  /* ---------- small changes to the app's own screens ---------- */
  function settingsExtras() {
    const ps = [...dlg.querySelectorAll('p')], find = t => ps.find(p => p.textContent.startsWith(t)), H = t => el('h3', { style: 'margin-top:8px' }, t);
    const on = k => load(k) !== '0', flip = k => v => save(k, v ? '1' : '0');
    const late = find('If your phone is locked'); if (late) late.replaceWith(el('div', { className: 'box' }, toggle('Ring like an alarm', 'Also in silent mode. Turn it off to use the media volume and keep it in your headphones.', on('alarm'), flip('alarm')), !N.tv() && dndRow()));
    const kept = find('Your history is kept'); if (kept) put(kept, 'Your history is kept on this device. Removing the app erases it, so sync or export a backup now and then.');
    const about = [...dlg.querySelectorAll('h3')].find(h => h.textContent === 'About');
    if (about) about.before(H('This app'), setupRows(), el('div', { className: 'box' }, N.canPin() && el('button', { className: 'set', onclick: widgetSheet }, 'Home screen widgets', el('b', {}, 'Add')), toggle('Look for updates', 'About once a day, from GitHub', on('auto'), flip('auto')), !N.tv() && el('button', { className: 'set', onclick: tubeSheet }, 'MarvelTubes clock', el('b', {}, tube().addr ? 'On' : 'Off')), !N.tv() && el('button', { className: 'set', onclick: tuneSheet }, 'ArchiveTune', el('b', {}, tuneOn() ? 'On' : 'Off')), el('button', { className: 'set', onclick: () => check(true) }, 'Check for updates', el('b', {}, N.version()))));
  }
  function styleExtras() {
    const p = [...document.querySelectorAll('#p-style p')].find(p => p.textContent.startsWith('Turn your phone’s brightness')); if (!p) return;
    p.replaceWith(toggle('Dim the screen too', 'Only while it’s black. It saves the most battery.', load('dim') === '1', v => save('dim', v ? '1' : '0')));
  }

  function init() {
    /* The page scrolls behind the status bar. This keeps the clock and icons there readable. */
    document.head.append(el('style', {}, 'body::before{content:"";position:fixed;z-index:4;left:0;right:0;top:0;height:calc(var(--sat,0px) + 10px);pointer-events:none;background:linear-gradient(var(--page) 62%,transparent)}.isblack::before{visibility:hidden}'
      /* these two have a Settings title bar of the other brightness than the page, so the phone's clock keeps the page's colour behind it */
      + ':is(.brick,.classic) dialog[aria-label=Settings] .in>.row:first-child{background-image:linear-gradient(var(--page),var(--page));background-size:100% var(--sat,0px);background-repeat:no-repeat;box-shadow:none}'));
    ring = (name, test) => { N.ring(name || st.ring, st.vol, !test && st.vibrate); if (!test) setTimeout(() => N.timeUp(tm.phase === 'focus' ? 'Break’s over.' : 'Focus done.', tm.run ? (tm.phase === 'focus' ? 'Focus has started.' : 'Your break has started.') : tm.phase === 'focus' ? 'Ready for the next one?' : 'Time for a break.')); };
    if (typeof haptic === 'function') haptic = kind => N.haptic(String(kind || 'tap'));
    unlockAudio = () => {}; ringSrc = async () => '';
    download = async f => { try { await ask('save', f.name, f.type, await b64(f)); if (f.type.startsWith('image/')) toast('Saved to your downloads.'); } catch (e) { toast('Saving didn’t work.'); } };
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => N.hush(), { passive: true, capture: true });
    const settings0 = settingsSheet, style0 = stylePage;
    settingsSheet = () => { settings0(); settingsExtras(); }; $('#settings').onclick = () => settingsSheet();
    stylePage = () => { style0(); styleExtras(); };
    new MutationObserver(() => N.black(black, load('dim') === '1')).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    addEventListener('midfocus-sync', tellPlan); addEventListener('midfocus-sync', tuneFollow);
    if (!N.tv()) NEWS.list.splice(2, 0, ['ArchiveTune', 'If you have the ArchiveTune app, Mid Focus can play it and start and pause it with your timer. It’s off until you turn it on in Settings, under This app.']);
    for (const e of ['midfocus-sync', 'midfocus-change']) addEventListener(e, tellSoon);
    setInterval(() => { if (tm.run) tellSoon(); }, 60000);
    /* Turning sync or Friends off also gives Google's key back. */
    const set0 = store.set; store.set = (k, v) => { const was = store.get(k) || {}; if (k === 'sync' && was.on && !v.on) signOut('sync'); if (k === 'friends' && was.token && !v.token) signOut('friends'); return set0(k, v); };
    addEventListener('load', () => { N.ready(); tellPlan(); tellSoon(); renew(); setTimeout(() => {
      if (!CSS.supports('width', '1cqw')) toast('Your Android System WebView is old, so some things may look wrong. Please update it.', null, null, 12000);
      if (load('setup') !== '1' && !tm.run && !N.tv()) setup(); else check();
    }, 600); });
    setInterval(renew, 240000);
  }
  return {
    init, answer, cards, settle, open, remind, check, setup,
    insets(top, bottom) { const s = document.documentElement.style; s.setProperty('--sat', top + 'px'); s.setProperty('--sab', bottom + 'px'); },
    shown() { if (setupBox && setupBox.isConnected) fillSetup(); dndShown(); tuneShown(); renew(); check(); },
    skip, web, planWake, music, tuned: () => tuneFill(), tuneList: at => ask('tuneList', at), planAt: at => N.planAt(at),
    back() { if (black) leaveBlack(); else if (hideMenu()) return true; else if (sheetOpen()) closeSheet(); else if (page !== 'timer') go('timer'); else return false; return true; },
    progress(p) { if (bar) put(bar, `Downloading… ${p}%`); },
    installFailed(byYou) { const t = byYou ? 'Update cancelled.' : 'Android couldn’t install the update.'; if (bar && bar.isConnected) put(bar, t); else toast(t); }
  };
})();
