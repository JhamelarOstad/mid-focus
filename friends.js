/* Friends and "time's up" notifications. Both are off until the person turns them on. */
const Server = async (path, body, method, token) => {
  let r; try { r = await fetch((path.startsWith('/app/') ? CONFIG.api : CONFIG.rooms || CONFIG.api) + path, { method: method || (body ? 'POST' : 'GET'), headers: Object.assign(body ? { 'Content-Type': 'application/json' } : {}, token ? { Authorization: 'Bearer ' + token } : {}), body: body && JSON.stringify(body) }); } catch (e) { throw Error('No internet, or the server is busy. Try again.'); }
  let j = {}; try { j = await r.json(); } catch (e) {} if (!r.ok) throw Object.assign(Error(j.error || 'Something went wrong. Try again.'), { status: r.status }); return j;
};

const Bell = (() => {
  const can = () => !!CONFIG.api && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let me = store.get('bell') || {}, sent = 0;
  const keep = o => { me = o; store.set('bell', me); };
  async function on() {
    if (await Notification.requestPermission() !== 'granted') throw Error('Notifications are blocked. Allow them for this site in your browser’s settings.');
    const reg = await navigator.serviceWorker.ready, { key } = await Server('/key');
    let s; try { s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); }
    catch (e) { throw Error('This browser couldn’t set up notifications. On phones without Google services they usually don’t work.'); }
    keep({ on: true, id: me.id || Array.from(crypto.getRandomValues(new Uint8Array(20)), b => b.toString(16).padStart(2, '0')).join(''), to: s.endpoint }); sent = 0; tell();
  }
  async function off() { if (!me.on) return; const id = me.id; keep({ id }); sent = 0; Server('/bell', { id, at: 0 }).catch(() => {}); if ((store.get('push') || {}).on) return; /* invites still use the same address */ try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (e) {} }
  /* Tells the server when the round ends, or that it was stopped. */
  async function tell() {
    if (!me.on || !can()) return; const end = T.endAt(tm), at = Number.isFinite(end) ? end + 1200 : 0; if (at === sent) return; sent = at;
    try {
      if (at) await (await caches.open('mfbell')).put('./bell', new Response(tm.phase === 'focus' ? 'Focus done. Take a break.' : 'Break’s over.'));
      await Server('/bell', { id: me.id, to: me.to, at });
    } catch (e) { if (sent === at) sent = -1; if (at && !e.status) setTimeout(() => sent === -1 && tell(), 15000); }
  }
  addEventListener('midfocus-sync', tell);
  function row() {
    if (!CONFIG.api) return null;
    if (!can()) return ios && !standalone() ? el('p', { className: 'sub' }, 'To get a notification when time’s up, add the app to your Home Screen first.') : null;
    const t = toggle('Notify me when time’s up', 'Even if the app is in the background', !!me.on, async v => { const i = t.querySelector('input'); i.disabled = true; try { v ? await on() : await off(); } catch (e) { i.checked = false; toast(e.message, null, null, 7000); } i.disabled = false; });
    return el('div', { className: 'box' }, t);
  }
  return { row, off };
})();

const Friends = (() => {
  const P = $('#p-friends'); let me = store.get('friends') || {}, data = null, err = '', busy = false, sentKey = '', timer = 0, want = '', edit = false;
  const keep = o => { me = o; store.set('friends', me); };
  const today = () => Core.dayKey(Date.now()), col = n => PAL[[...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % PAL.length];
  const mins = m => Core.dur(m * MIN), nick = f => f.id ? Cards.nick(f.id) : '';
  async function call(path, body, method) { try { return await Server(path, body, method, me.token); } catch (e) { if (e.status === 401) { keep({}); data = null; } throw e; } }
  const totals = () => { const k = today(), d = days; let m = 0; for (const x in d) if (x.startsWith(k.slice(0, 7))) m += d[x].t; return { day: k, today: Math.min(1500, Math.floor(dayT(d, k) / MIN)), streak: streakOf(d, k), month: Math.min(46500, Math.floor(m / MIN)) }; };
  /* Only the three totals leave the device, and only when they changed. */
  async function stats() { if (!me.token || !me.name) return; const t = totals(), k = JSON.stringify(t); if (k === sentKey) return; await call('/stats', t); sentKey = k; }
  const plan = ms => { if (!me.token) return; clearTimeout(timer); timer = setTimeout(() => stats().catch(() => {}), ms); };
  addEventListener('midfocus-change', () => plan(6000));
  async function refresh() { if (!me.token) return; try { await stats(); data = await call('/me?day=' + today()); if (data.name !== me.name) keep(Object.assign({}, me, { name: data.name })); err = ''; } catch (e) { err = e.message; } if (page === 'friends') repaint(); }
  /* News from the server is drawn only if something is new, and not in the middle of the page sliding in. */
  let drawn = '', later = 0;
  const looks = () => JSON.stringify([data, data && data.friends.map(nick), err, me.token, me.name, edit, totals(), typeof Rooms === 'undefined' ? '' : Rooms.key()]);
  function repaint() { clearTimeout(later); if (looks() === drawn) return; const w = enteredAt + 720 - Date.now(); if (w > 0) later = setTimeout(() => { if (page === 'friends') repaint(); }, w); else paint(); }
  setInterval(() => { if (page === 'friends' && !document.hidden && !black && !busy) refresh(); }, 180000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (page === 'friends') refresh(); else plan(3000); } });
  async function act(what, name, ok) { if (busy) return; busy = true; try { data = await call('/friend', { do: what, name, day: today() }); err = ''; if (ok) toast(ok); return true; } catch (e) { toast(e.message); } finally { busy = false; paint(); } }
  async function login(r) {
    try { const j = await Server('/login', { credential: r.credential }); keep({ token: j.token, name: j.name }); err = ''; sentKey = ''; paint(); await refresh(); useLink(); Rooms.signedIn(); } catch (e) { err = e.message; paint(); }
  }
  function useLink() { if (!want || !me.name) return; const n = want; want = ''; if (n !== me.name) sheet('Add @' + n + '?', [el('p', {}, 'If they accept, you’ll see each other’s time today, streak and month total.'), el('div', { className: 'btns' }, btn('Not now', closeSheet), feels('confirm', btn('Send request', () => { closeSheet(); act('add', n, 'Request sent.'); }, 'pri')))]); }
  const card = (...k) => el('section', { className: 'g card' }, ...k), p = (t, s) => el('p', { className: 'sub', style: s || '' }, t);
  const row = (name, sub, ...right) => el('div', { className: 'who' }, el('i', { className: 'av', style: 'font-style:normal;background:' + col(name.split(' ')[0]) }, [...name.replace(/[_.]/g, '')][0]?.toUpperCase() || '?'), el('span', {}, el('span', { className: 'name' }, name), sub && el('span', { className: 'sub' }, sub)), ...right);
  const sb = (t, fn, c) => btn(t, fn, 'small ' + (c || ''));
  const input = (ph, fn, label, v) => { const f = el('input', { className: 'field', maxLength: 21, placeholder: ph, value: v || '', 'aria-label': ph, autocapitalize: 'none', autocomplete: 'off', spellcheck: false, oninput() { const c = this.selectionStart; this.value = this.value.toLowerCase().replace(/\s/g, ''); this.setSelectionRange(c, c); }, on: { keydown(e) { if (e.key === 'Enter') fn(f.value); } } }); return el('div', { className: 'btns', style: 'flex-wrap:nowrap;margin-top:12px' }, f, el('button', { className: 'btn pri', style: 'flex:none', 'data-buzz': 'confirm', onclick: () => fn(f.value) }, label)); };
  async function setName(n) { if (busy) return; busy = true; try { const j = await call('/name', { name: n }); keep(Object.assign({}, me, { name: j.name })); edit = false; busy = false; await refresh(); useLink(); Rooms.signedIn(); } catch (e) { toast(e.message); } finally { busy = false; } }
  function paint() {
    const a = document.activeElement; if (a && P.contains(a) && a.tagName === 'INPUT' && a.value) return; /* never wipe what someone is typing */
    drawn = looks();
    if (!me.token) {
      const slot = el('div', { style: 'min-height:44px;margin-top:14px;color-scheme:light' });
      P.replaceChildren(card(el('h2', {}, 'Study with friends.'), el('p', { style: 'margin-top:8px' }, 'See each other’s time today, streak and month total. Friends never see your subjects, notes or sessions.'), Google.inApp ? p('Google sign-in doesn’t work inside this app. Open the page in your browser.', 'margin-top:12px') : slot, err && p(err, 'margin-top:10px')),
        card(el('h3', {}, 'What the server keeps'), p('A scrambled form of your Google account ID, your username, your friend list and those three totals. Turning Friends off in Settings deletes all of it.', 'margin-top:6px')));
      if (!Google.inApp) Google.load().then(() => { google.accounts.id.initialize({ client_id: CONFIG.clientId, callback: login }); if (slot.isConnected) google.accounts.id.renderButton(slot, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with' }); }, e => { if (slot.isConnected) slot.replaceChildren(p(e.message)); });
      return;
    }
    if (!me.name || edit) return P.replaceChildren(card(el('h2', {}, edit ? 'Change your username.' : 'Pick a username.'), p('3 to 20 letters, numbers, _ or . You can change it once every 30 days.', 'margin-top:6px'), input('username', setName, 'Save'), edit && el('button', { className: 'link', onclick() { edit = false; document.activeElement.blur(); paint(); } }, 'Cancel')), foot());
    const t = totals(), all = data ? [...data.friends, { name: me.name, today: t.today, streak: t.streak, month: t.month, you: 1 }].sort((x, y) => y.today - x.today || y.month - x.month || (x.name < y.name ? -1 : 1)) : [];
    P.replaceChildren(
      data && data.asks.length > 0 && card(el('h3', {}, 'Wants to be friends'), el('div', { className: 'list' }, data.asks.map(n => el('div', {}, row(n, '', feels('confirm', sb('Accept', () => act('accept', n, 'You’re friends now.'), 'pri'))), el('div', { className: 'btns', style: 'margin-top:8px' }, feels('reject', sb('Decline', () => act('decline', n))), sb('More', () => moreSheet(n))))))) || '',
      typeof Rooms === 'undefined' ? '' : Rooms.card(),
      card(el('h3', {}, 'Today'), data ? el('div', { className: 'list' }, all.map(f => { const nk = f.you ? '' : nick(f), kids = row(nk || (f.you ? f.name + ' (you)' : f.name), `${nk ? '@' + f.name + ', ' : ''}${f.streak}-day streak, ${mins(f.month)} this month`, el('b', { style: 'font-size:18px;white-space:nowrap' }, mins(f.today))); return f.you ? el('div', {}, kids) : el('button', { onclick: () => friendSheet(f) }, kids); })) : p(err || 'Loading…'), data && !data.friends.length && p('Add a friend to see them here.'), data && err && p(err)),
      card(el('h3', {}, 'Add a friend'), input('Their username', n => act('add', n, 'Request sent.').then(ok => { if (ok) { const f = P.querySelector('.field'); if (f) f.value = ''; } }), 'Add'), el('button', { className: 'btn', style: 'width:100%;margin-top:10px', onclick: share }, 'Share my link'), data && data.sent.length > 0 && el('div', { className: 'list' }, data.sent.map(n => el('div', { className: 'row' }, el('span', { className: 'name' }, n), el('span', { className: 'sub', style: 'flex:1' }, 'waiting'), sb('Cancel', () => act('cancel', n)))))),
      foot());
  }
  const foot = () => card(el('h3', {}, me.name ? '@' + me.name : 'Account'), el('div', { className: 'btns', style: 'margin-top:10px' }, me.name && !edit && sb('Change name', () => { if (data && data.change) return toast(`You can change it in ${data.change} day${data.change === 1 ? '' : 's'}.`); edit = true; paint(); }), data && data.blocked.length > 0 && sb(`Blocked (${data.blocked.length})`, blockedSheet), sb('Sign out', async () => { call('/logout', {}).catch(() => {}); forget(); paint(); })));
  function friendSheet(f) {
    const was = nick(f), n = f.id && el('input', { className: 'field', maxLength: 30, placeholder: 'Nickname', value: was, 'aria-label': 'Nickname', autocomplete: 'off', enterKeyHint: 'done', on: { keydown(e) { if (e.key === 'Enter') { e.preventDefault(); closeSheet(); } } } });
    sheet(was || f.name, [was && p('@' + f.name), el('p', {}, `${mins(f.today)} today. ${f.streak}-day streak. ${mins(f.month)} this month.`), n && el('div', { style: 'display:grid;gap:6px' }, n, p('Only you see the nickname. Leave it empty to go back to the username.')),
      el('div', { className: 'btns' }, btn('More', () => moreSheet(f.name, true)), btn('Done', closeSheet, 'pri'))], () => { if (n) Cards.setNick(f.id, n.value); if (page === 'friends') repaint(); });
  }
  /* Blocking is out of the way, and asks first. */
  const moreSheet = (n, friend) => sheet('@' + n, [el('div', { className: 'box list' }, friend && el('button', { onclick: () => { closeSheet(); act('remove', n, 'Removed.'); } }, 'Remove friend'), el('button', { onclick: () => blockSheet(n) }, 'Block…')), btn('Back', closeSheet)]);
  const blockSheet = (n, then) => sheet(`Block @${n}?`, [el('p', {}, 'You won’t see each other in Friends, and they can’t send you requests, invites or messages. They won’t be told. You can unblock them in Settings, under Friends.'), el('div', { className: 'btns' }, btn('Cancel', closeSheet), btn('Block', () => { closeSheet(); act('block', n, 'Blocked. They won’t be told.'); if (then) then(); }, 'bad'))]);
  const blockedSheet = () => sheet('Blocked', [el('div', { className: 'box list' }, data.blocked.map(n => el('div', { className: 'row' }, el('span', { className: 'name' }, n), sb('Unblock', () => { closeSheet(); act('unblock', n, 'Unblocked.'); }))))]);
  const offSheet = () => sheet('Turn off Friends?', [el('p', {}, 'Your username, friend list and totals are deleted from the server right away. Your own history stays on this device.'), el('div', { className: 'btns' }, btn('Keep it', closeSheet), btn('Turn off and delete', async () => { try { await call('/me', null, 'DELETE'); forget(); closeSheet(); paint(); toast('Friends is off. Everything on the server is deleted.'); } catch (e) { toast(e.message); } }, 'bad'))]);
  async function share() { const url = location.origin + location.pathname + '?add=' + encodeURIComponent(me.name); if (navigator.share) return navigator.share({ title: 'Mid Focus', text: `Add me on Mid Focus: ${me.name}`, url }).catch(() => {}); try { await navigator.clipboard.writeText(url); toast('Link copied.'); } catch (e) { sheet('Your link', [el('input', { className: 'field', readOnly: true, value: url })]); } }
  function forget() { if (typeof Rooms !== 'undefined') Rooms.signedOut(); keep({}); data = null; sentKey = ''; err = ''; edit = false; try { google.accounts.id.disableAutoSelect(); } catch (e) {} }
  /* In Settings, away from the buttons people tap every day. */
  const section = () => me.token ? [el('h3', { style: 'margin-top:8px' }, 'Friends'), btn('Turn off Friends', offSheet, 'bad')] : null;
  addEventListener('midfocus-cards', () => { if (page === 'friends') repaint(); });
  function show() { paint(); refresh(); }
  if (CONFIG.api) {
    $('#nav [data-p=friends]').hidden = false; $('#nav').classList.add('four'); requestAnimationFrame(() => pill($('#nav'), $('#nav [aria-current]')));
    const q = (new URLSearchParams(location.search).get('add') || '').toLowerCase();
    if (/^[a-z0-9_.]{3,20}$/.test(q)) { want = q; history.replaceState(null, '', location.pathname); setTimeout(() => { go('friends'); if (me.name) useLink(); else toast('Sign in to add @' + q + '.'); }); }
    plan(4000);
  }
  /* For study rooms */
  const list = async () => { if (!data) await refresh(); return data ? data.friends : []; }, isFriend = n => !!data && (data.friends.some(f => f.name === n) || data.sent.includes(n) || n === me.name), roomNews = () => { if (page === 'friends' && me.token && !busy) repaint(); };
  return { show, paint, forget, section, blockSheet, act, list, isFriend, refresh, roomNews };
})();
