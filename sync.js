/* Optional sync through the person's own Google Drive: one small file in the hidden app folder (scope drive.appdata).
   Every device keeps a full copy; syncing merges both ways. */
const Google = (() => {
  let wait = null;
  /* Google's script is only loaded once somebody opens a screen that needs it. */
  const load = () => wait || (wait = new Promise((ok, no) => {
    if (window.google && google.accounts) return ok();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = () => ok(); s.onerror = () => { wait = null; s.remove(); no(Error('Couldn’t reach Google. Check your internet.')); }; document.head.append(s);
  }));
  return { load, inApp: /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|; wv\)/.test(navigator.userAgent) };
})();
const Sync = (() => {
  const SCOPE = 'https://www.googleapis.com/auth/drive.appdata', API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
  /* The dots keep the lessons' own sync, which shares this folder, from taking it for a lesson. */
  const FILE = 'mid-focus.v1.json',
    /* The Clock tab's cards have a file of their own: an app from before the cards would write the first one back without them. */
    CARDS = 'mid-focus-cards.v1.json', STUDY = 'mid-focus-study.v1.json', CHATS = 'mid-focus-chats.v1.json', LOCAL = ['full', 'vol', 'vibrate', 'awake', 'pal', 'haptics'];
  let me = store.get('sync') || {}, busy = false, msg = '', ready = false, box = null, dirty = true, timer = 0, tried = 0, edits = 0;
  /* Read again before every change, because another open tab may have synced since. */
  const keep = o => { me = Object.assign(store.get('sync') || {}, o); store.set('sync', me); };
  addEventListener('storage', e => { if (e.key === K + 'sync') { me = store.get('sync') || {}; paint(); } });
  let tok = null; try { tok = JSON.parse(sessionStorage.getItem('midfocus.tok')); } catch (e) {}
  const setTok = t => { tok = t; try { t ? sessionStorage.setItem('midfocus.tok', JSON.stringify(t)) : sessionStorage.removeItem('midfocus.tok'); } catch (e) {} };
  const fresh = () => !!tok && tok.end > Date.now() + 60000;
  class Expired extends Error {}
  async function api(u, o) {
    let r; o = o || {};
    try { r = await fetch(u, Object.assign({}, o, { headers: Object.assign({ Authorization: 'Bearer ' + tok.t }, o.headers) })); } catch (e) { throw Error('No internet. Your history is safe on this device.'); }
    if (r.status === 401) { setTok(null); throw new Expired(); }
    if (!r.ok) { let w = ''; try { w = (await r.json()).error.errors[0].reason; } catch (e) {} throw Error(w === 'storageQuotaExceeded' ? 'Your Google Drive is full.' : `Google Drive didn’t answer properly (${r.status}). Try again in a minute.`); }
    return r;
  }
  const list = async () => (await (await api(API + `?spaces=appDataFolder&pageSize=100&orderBy=createdTime&fields=files(id,name,md5Checksum)&q=${encodeURIComponent(`name='${FILE}' or name='${CARDS}' or name='${STUDY}' or name='${CHATS}'`)}`)).json()).files;
  async function write(id, body, name) {
    if (id) return (await api(`${UP}/${id}?uploadType=media&fields=id,md5Checksum`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body })).json();
    const b = 'midfocus' + Core.newId();
    return (await api(`${UP}?uploadType=multipart&fields=id,md5Checksum`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--` })).json();
  }
  const shared = s => Object.fromEntries(Object.entries(s).filter(([k]) => !LOCAL.includes(k)));
  async function run() {
    const all = await list(), at = edits, was = dirty;
    await runMain(all.filter(f => f.name === FILE), was); await runCards(all.filter(f => f.name === CARDS), was); await runStudy(all.filter(f => f.name === STUDY), was); await runChats(all.filter(f => f.name === CHATS), was);
    if (edits === at) dirty = false; keep({ last: Date.now(), err: '' });
  }
  async function runCards(files, was) {
    if (files.length === 1 && files[0].md5Checksum === me.csum && !was) return;
    const texts = []; for (const f of files) texts.push(await (await api(`${API}/${f.id}?alt=media`)).text());
    const now = Date.now(); let c = Cards.read(); const before = Core.canon(c);
    for (const t of texts) { let o; try { o = JSON.parse(t); } catch (e) { continue; } c = Core.mergeCards(c, Core.cleanCards(o, now), now); }
    if (Core.canon(c) !== before) Cards.take(c);
    if (!files.length && Core.canon(c) === Core.canon(Core.noCards())) return;
    const body = Core.canon(Object.assign({ app: 'midfocus-cards', v: 1 }, c)); let sum = files[0] && files[0].md5Checksum;
    if (!files.length || body !== texts[0]) sum = (await write(files[0] && files[0].id, body, CARDS)).md5Checksum;
    for (const f of files.slice(1)) await api(`${API}/${f.id}`, { method: 'DELETE' });
    keep({ csum: sum });
  }
  /* Subjects that were joined because both devices had made them: their chapters move along. */
  let joined = store.get('joined') || {};
  async function runStudy(files, was) {
    if (files.length === 1 && files[0].md5Checksum === me.ssum && !was) return;
    const texts = []; for (const f of files) texts.push(await (await api(`${API}/${f.id}?alt=media`)).text());
    const now = Date.now(); let c = Study.read(); const before = Core.canon(c);
    for (const t of texts) { let o; try { o = JSON.parse(t); } catch (e) { continue; } c = Core.mergeStudy(c, Core.cleanStudy(o, now), now); }
    Study.remap(c, joined); if (Core.canon(c) !== before) Study.take(c);
    if (!files.length && Core.canon(c) === Core.canon(Core.noStudy())) return;
    const body = Core.canon(Object.assign({ app: 'midfocus-study', v: 1 }, c)); let sum = files[0] && files[0].md5Checksum;
    if (!files.length || body !== texts[0]) sum = (await write(files[0] && files[0].id, body, STUDY)).md5Checksum;
    for (const f of files.slice(1)) await api(`${API}/${f.id}`, { method: 'DELETE' });
    keep({ ssum: sum });
  }
  /* From study rooms, only the words: photos, voice notes and files never go to Drive. */
  async function runChats(files, was) {
    if (files.length === 1 && files[0].md5Checksum === me.tsum && !was) return;
    const texts = []; for (const f of files) texts.push(await (await api(`${API}/${f.id}?alt=media`)).text());
    for (const t of texts) { let o; try { o = JSON.parse(t); } catch (e) { continue; } await Rooms.take(o); }
    let c; try { c = await Rooms.texts(); } catch (e) { return; } if (!files.length && !Object.keys(c.rooms).length) return;
    const body = Core.canon(Object.assign({ app: 'midfocus-chats', v: 1 }, c)); let sum = files[0] && files[0].md5Checksum;
    if (!files.length || body !== texts[0]) sum = (await write(files[0] && files[0].id, body, CHATS)).md5Checksum;
    for (const f of files.slice(1)) await api(`${API}/${f.id}`, { method: 'DELETE' });
    keep({ tsum: sum });
  }
  async function runMain(files, was) {
    if (files.length === 1 && files[0].md5Checksum === me.sum && !was) return;
    const texts = []; for (const f of files) texts.push(await (await api(`${API}/${f.id}?alt=media`)).text());
    const now = Date.now(), theirs = [];
    for (const t of texts) { let o; try { o = JSON.parse(t); } catch (e) { continue; } theirs.push([Core.clean(o, now), Number.isFinite(o.setAt) && o.setAt <= now + 864e5 ? o.setAt : 0]); }
    /* From here to the save nothing waits, so an edit can't slip in between. */
    loadDb(); let m = db, set = shared(st), setAt = store.get('setAt') || 0, map = {}; const before = Core.canon([db, set]);
    for (const [d, t] of theirs) { m = Core.syncMerge(m, d, now); Object.assign(map, m.map); delete m.map; if (d.settings && t > setAt) {
      set = shared(readSet(d.settings)); setAt = t;
      /* Meh Focus, or a copy from before weeks started on Sunday: its Monday may only be the old default, so this device's choice stays and wins. */
      if (d.settings.week === 1 && !(d.settings.dv >= 4)) { set.week = st.week; setAt = t + 1; }
    } }
    if (Object.keys(map).length) store.set('joined', joined = Object.assign({}, joined, map));
    if (Core.canon([m, set]) !== before) {
      db = m; days = Core.buildDays(db.sessions); store.set('data', db); st = Object.assign({}, st, set); store.set('settings', st); store.set('setAt', setAt);
      if (map[lastSub]) { lastSub = map[lastSub]; store.set('subject', lastSub); } if (map[tm.sub]) { tm.sub = map[tm.sub]; saveTm(); }
      if (idle() && tm.mode === 'pomo') { tm.len = st[tm.phase] * MIN; saveTm(); }
      sync(); if (page === 'style') stylePage();
    }
    const body = Core.canon(Object.assign({ app: 'midfocus', v: 1 }, db, { settings: set, setAt }));
    let sum = files[0] && files[0].md5Checksum;
    if (!files.length || body !== texts[0]) sum = (await write(files[0] && files[0].id, body, FILE)).md5Checksum;
    for (const f of files.slice(1)) await api(`${API}/${f.id}`, { method: 'DELETE' });
    keep({ sum });
  }
  const token = () => new Promise((ok, no) => {
    if (fresh()) return ok();
    google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.clientId, scope: SCOPE,
      callback: r => { if (r.error) return no(Error(r.error === 'access_denied' ? 'Google sign-in was cancelled.' : 'Google sign-in didn’t work. Try again.')); if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return no(Error('Sync needs the Drive permission. Try again and allow it.')); setTok({ t: r.access_token, end: Date.now() + r.expires_in * 1000 }); ok(); },
      error_callback: e => no(Error(e.type === 'popup_failed_to_open' ? 'Your browser blocked Google’s window. Allow pop-ups for this site.' : 'Google’s window was closed too early.'))
    }).requestAccessToken(me.email ? { prompt: '', login_hint: me.email } : { prompt: 'select_account' });
  });
  /* Saved, so the reason is still there when the app is opened again. */
  const fail = e => { msg = e instanceof Expired ? 'Google signed you out. Tap Sync now.' : e.message || 'Sync didn’t finish. Try again.'; if (me.on) keep({ err: msg }); };
  /* Called straight from the tap, so the browser allows Google's window. */
  async function now() {
    if (busy) return; busy = true; msg = 'Waiting for Google…'; paint();
    try {
      const had = tok; await token();
      if (tok !== had) { let w = ''; try { w = (await (await api('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)')).json()).user.emailAddress || ''; } catch (e) { if (e instanceof Expired) throw e; } if (w !== me.email) keep({ sum: '', csum: '', ssum: '', tsum: '' }); keep({ email: w || me.email || '', on: true }); }
      msg = 'Syncing…'; paint(); dirty = true; await run(); msg = 'Synced.'; buzz('confirm');
    } catch (e) { fail(e); buzz('reject'); } finally { busy = false; paint(); }
  }
  /* By itself only while Google's one-hour sign-in lasts, and never on the black screen. */
  async function auto() {
    if (busy || !me.on || !fresh() || document.hidden || black) return;
    if (Date.now() - tried < 15000) { if (dirty) plan(15000); return; }
    busy = true; tried = Date.now(); paint(); try { await run(); msg = ''; } catch (e) { fail(e); } finally { busy = false; paint(); if (dirty) plan(20000); }
  }
  const plan = ms => { clearTimeout(timer); timer = setTimeout(auto, ms); };
  addEventListener('midfocus-change', () => { dirty = true; edits++; if (me.on) plan(5000); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) plan(800); });
  setInterval(auto, 180000); plan(2500);
  const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : fDay.format(t) + ', ' + fTime.format(t); };
  function paint() {
    if (box && box.isConnected) fill();
  }
  function fill() {
    const B = (t, fn, c) => { const b = btn(t, fn, c); b.disabled = busy || !ready; if (b.disabled) b.style.opacity = .5; return b; };
    box.replaceChildren(...(Google.inApp ? [el('p', { className: 'sub' }, 'Google sign-in doesn’t work inside this app. Open the page in your browser to sync.')] : [
      el('p', { className: 'sub' }, me.on ? `${me.email || 'Connected'}. ${me.last ? 'Last synced ' + ago(me.last) + '.' : 'Not synced yet.'} ${fresh() ? 'Syncs by itself while the app is open.' : 'Tap Sync now to start it again.'}` : 'Keep the same history, syllabus, notes, to-dos, reminders, alarms, friends’ nicknames and the text of room chats on your phone and laptop. It goes to a hidden folder in your own Google Drive, and nobody else can see it.'),
      el('div', { className: 'btns' }, B(me.on ? 'Sync now' : 'Connect Google Drive', now, 'pri'), me.on && B('Disconnect', () => { setTok(null); forget(); msg = 'Disconnected. Your history stays on this device.'; paint(); })),
      me.on && B('Delete the Drive copy', wipe, 'bad'), msg && el('p', { className: 'sub', role: 'status' }, msg)].filter(Boolean)));
  }
  async function wipe() {
    if (busy || !confirm('Delete the copy in your Google Drive? What’s on this device stays, and sync turns off here.')) return;
    busy = true; msg = 'Deleting…'; paint();
    try { await token(); for (const f of await list()) await api(`${API}/${f.id}`, { method: 'DELETE' }); forget(); msg = 'The Drive copy is deleted. Sync is off.'; } catch (e) { fail(e); } finally { busy = false; paint(); }
  }
  function forget() { setTok(null); store.set('sync', me = {}); dirty = true; }
  function section() {
    box = el('div', { style: 'display:grid;gap:10px' }); me = store.get('sync') || {}; if (!busy) msg = me.on && me.err ? 'Last try: ' + me.err : ''; fill();
    /* after the sheet has slid in, because Google's script is heavy */
    if (!Google.inApp && !ready) new Promise(r => setTimeout(r, 400)).then(Google.load).then(() => { ready = true; paint(); }, e => { msg = e.message; paint(); });
    return box;
  }
  return { section, forget, run: () => run(), _tok: setTok };
})();
