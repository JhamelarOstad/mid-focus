/* Study together: a room with one clock, where people can talk within limits. The server (server/rooms.js) passes things on and keeps nothing.
   Messages are encrypted here, once for everybody who is in the room at that moment. The chat is kept only on the devices, in IndexedDB. */
const Rooms = (() => {
  const app = typeof Native !== 'undefined' && Native.rooms || null, enc = new TextEncoder(), dec = new TextDecoder();
  const EMO = ['👍', '❤️', '😂', '😮', '😢', '🔥', '🎉', '💯', '🙏', '👀', '🥀', '💀'], EXT = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', pdf: 'application/pdf', md: 'text/markdown', txt: 'text/plain' };
  const MAX = 10 * 1024 * 1024, PIECE = 262100, AWAY = 10 * MIN, SOON = 15000;
  const acct = () => store.get('friends') || {}, ready = () => !!CONFIG.api && !onTv && !!acct().token && !!acct().name && !!window.indexedDB && !!(window.crypto && crypto.subtle);
  const call_ = (path, body) => Server(path, body, 'POST', acct().token);
  const here = () => store.get('room'), keepRoom = o => store.set('room', Object.assign(here() || {}, o));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const size = n => n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB', clockText = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const names = l => l.length < 3 ? l.join(' and ') : l.length < 5 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l.slice(0, 3).join(', ') + ` and ${l.length - 3} more`;

  /* ---------- kept on this device ---------- */
  let dbP = null;
  const open = () => dbP || (dbP = new Promise((ok, no) => { const r = indexedDB.open('midfocus-rooms', 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('rooms', { keyPath: 'id' }); d.createObjectStore('msgs', { keyPath: ['room', 'i'] }).createIndex('room', 'room'); d.createObjectStore('files'); d.createObjectStore('keys'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbP = null; no(Error('This browser won’t keep the chat. Private windows often don’t.')); }; }));
  const tx = (s, how, fn) => open().then(d => new Promise((ok, no) => { const t = d.transaction(s, how), r = fn(t.objectStore(s)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || Error('Your storage is full.')); }));
  const get = (s, k) => tx(s, 'readonly', o => o.get(k)), put = (s, v, k) => tx(s, 'readwrite', o => k === undefined ? o.put(v) : o.put(v, k)), all = s => tx(s, 'readonly', o => o.getAll()), msgsOf = id => tx('msgs', 'readonly', o => o.index('room').getAll(id)).then(l => l.sort((a, b) => a.at - b.at));
  const gone = () => store.get('chatgone') || {};
  async function drop(id) {
    const l = await msgsOf(id); await tx('files', 'readwrite', o => { for (const m of l) if (m.size) o.delete(m.i); }); await tx('msgs', 'readwrite', o => { for (const m of l) o.delete([id, m.i]); });
    await tx('rooms', 'readwrite', o => o.delete(id)); await tx('keys', 'readwrite', o => o.delete(id)); store.set('chatgone', Object.assign(gone(), { [id]: Date.now() })); changed();
  }

  /* ---------- encryption ----------
     Everyone has a key pair for the room. Each message has a key of its own, sent along once for each person, locked with what the two of them share. */
  const GCM = 'AES-GCM', aes = raw => crypto.subtle.importKey('raw', raw, GCM, false, ['encrypt', 'decrypt']);
  async function seal(key, bytes, about) { const iv = rnd(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: GCM, iv, additionalData: enc.encode(about) }, key, bytes)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
  const unseal = async (key, b, about) => new Uint8Array(await crypto.subtle.decrypt({ name: GCM, iv: b.subarray(0, 12), additionalData: enc.encode(about) }, key, b.subarray(12)));
  let mine = null, pairs = {};
  const makeKey = async () => { const p = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']); return { priv: p.privateKey, pub: b64(new Uint8Array(await crypto.subtle.exportKey('raw', p.publicKey))) }; };
  async function pair(pub) {
    return pairs[pub] || (pairs[pub] = (async () => { const them = await crypto.subtle.importKey('raw', unb(pub), { name: 'ECDH', namedCurve: 'P-256' }, false, []), bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: them }, mine.priv, 256);
      return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode(here().id), info: enc.encode('mid focus room') }, await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']), { name: GCM, length: 256 }, false, ['encrypt', 'decrypt']); })());
  }

  /* ---------- the line to the room ---------- */
  let ws = null, V = null, skew = 0, tries = 0, again = 0, chain = Promise.resolve(), other = false, missed = false, list = [], unread = 0, next = 0, waits = {}, lastPong = 0;
  const line = path => new WebSocket((CONFIG.rooms || CONFIG.api).replace(/^http/, 'ws') + path, ['mf', acct().token]);
  const on = () => !!here(), say = o => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; };
  const person = id => V && V.members.find(m => m.id === id), others = () => V ? V.members.filter(m => m.id !== V.me) : [], host = () => !!V && V.host === V.me;
  const talk = () => !V || !V.c || !V.c.run || !ws || ws.readyState !== 1 ? '' : V.free ? 'free' : 'slow';
  const wait = () => talk() === 'slow' ? Math.max(0, next - (Date.now() + skew)) : 0;
  const quiet = () => store.get('roommute') === true && !!V && !V.free;
  async function connect() {
    clearTimeout(again); const r = here(); if (!r || other || !ready() || ws && ws.readyState < 2) return;
    try { if (!mine || mine.room !== r.id) { mine = Object.assign({ room: r.id }, await get('keys', r.id)); pairs = {}; if (!mine.priv) throw 0; } } catch (e) { return leftRoom('This device lost its key for the room. Join again.'); }
    if (!list.length) list = await msgsOf(r.id).catch(() => []);
    const w = ws = line('/room/live'); w.binaryType = 'arraybuffer'; let seen = false;
    w.onopen = () => { seen = true; tries = 0; lastPong = Date.now(); };
    w.onmessage = e => { lastPong = Date.now(); if (e.data === 'pong') return; chain = chain.then(() => typeof e.data === 'string' ? hear(JSON.parse(e.data)) : piece(new Uint8Array(e.data))).catch(x => console.warn('room', x && x.message)); };
    w.onclose = e => {
      if (ws !== w) return; ws = null; missed = true; hangUp(); if (e.code === 4001) { other = true; toast('Your room is open on another device or window.', 'Use here', () => { other = false; connect(); }, 9000); return draw(); }
      if (e.code === 4002 || !on()) return; const seenAt = here().seen || 0; if (!seen && navigator.onLine && Date.now() - seenAt > AWAY) return leftRoom('You were away for a while, so you left the room.');
      again = setTimeout(connect, Math.min(30000, 1000 * 2 ** tries++)); draw();
    };
  }
  setInterval(() => { if (!ws || ws.readyState !== 1) return; if (Date.now() - lastPong > 70000) { try { ws.close(); } catch (e) {} return; } ws.send('ping'); if (on()) keepRoom({ seen: Date.now() }); }, 30000);
  addEventListener('online', () => { tries = 0; connect(); });

  async function hear(o) {
    if (o.t === 'wait') { V = null; keepRoom({ wait: 1, host: o.host, seen: Date.now() }); return draw(); }
    if (o.t === 'room') {
      const was = V, r = here(); if (!r) return; skew = o.now - Date.now(); V = o; next = Math.max(o.next || 0, 0);
      if (r.wait || !was && !r.id0) { keepRoom({ wait: 0, id0: 1, n: 0 }); if (r.wait) toast('You’re in.', 'Open', show); }
      const who = V.members.filter(m => m.id !== V.me).map(m => m.n); keepRoom({ seen: Date.now(), cfg: o.cfg, code: o.code, peak: Math.max(r.peak || 0, o.peak), met: [...new Set([...(r.met || []), ...who])] });
      const kept = await get('rooms', o.id).catch(() => null) || { id: o.id, at: Date.now(), who: [] }, all_ = [...new Set([...kept.who, ...who])]; if (all_.length !== kept.who.length || !kept.saved) await put('rooms', Object.assign(kept, { who: all_, saved: 1 })).catch(() => {});
      clock(o); if (was) { for (const w of o.waiting) if (!was.waiting.some(x => x.id === w.id)) news('knock', w.n, 'wants to join your room.'); if (was.free !== o.free && o.free && !shown()) toast('Break. Chat is open.', 'Open', show); }
      else for (const w of o.waiting) news('knock', w.n, 'wants to join your room.');
      if (missed && talk() && list.length) { missed = false; say({ t: 'sync', since: list.reduce((a, m) => m.mine ? a : Math.max(a, m.at), 0) || Date.now() - AWAY }); }
      peers(); return draw();
    }
    if (o.t === 'bye') return leftRoom({ kicked: 'The host removed you from the room.', no: 'The host didn’t let you in.', late: 'Nobody let you in, so the request ended.', away: 'You were away for a while, so you left the room.', over: 'The room is over.' }[o.why] || '');
    if (o.t === 'msg') { const p = person(o.from); if (!p || !p.k || !o.k || list.some(m => m.i === o.i)) return; const raw = await unseal(await pair(p.k), unb(o.k), o.i), meta = JSON.parse(dec.decode(await unseal(await aes(raw), unb(o.body), o.i))), m = clean(o, meta, b64(raw), p.n); if (m) { await add(m); if (!shown()) unread++; arrive(m, o.ping); draw(1); } return; }
    if (o.t === 'ok') { const m = list.find(x => x.i === o.i); if (m) { m.at = o.at; delete m.wait; await put('msgs', m); changed(); } if (o.next) next = o.next; if (waits[o.i]) { waits[o.i](); delete waits[o.i]; } return draw(1); }
    if (o.t === 'no') {
      if (o.next) next = o.next; if (o.for === 'get' && pulls[o.i]) return pulls[o.i].fail(Error(o.msg));
      if (o.for === 'msg') { const m = list.find(x => x.i === o.i); if (m) { list = list.filter(x => x !== m); await tx('msgs', 'readwrite', s => s.delete([m.room, m.i])); if (m.size) await tx('files', 'readwrite', s => s.delete(m.i)); if (m.kind === 'text' && box && !box.ta.value) box.ta.value = m.x; } }
      if (o.for === 'call') hangUp(); toast(o.msg); return draw(1);
    }
    if (o.t === 'react') { const p = person(o.from), m = list.find(x => x.i === o.i); if (!p || !m || !EMO.includes(o.e)) return; mark(m, o.e, p.n, o.on); await put('msgs', m); return draw(1); }
    if (o.t === 'sync') { /* what I sent while someone was cut off, for that person only */
      const p = person(o.id); if (!p || !p.k) return; const l = []; let n = 0; for (const m of list.filter(m => m.mine && !m.wait && m.at > o.since)) { const x = { i: m.i, at: m.at, kind: m.kind, size: m.size, key: m.key, x: m.x, b: m.b, w: m.w, h: m.h, d: m.d, n: m.n, ty: m.ty }; n += JSON.stringify(x).length; if (n > 120000) break; l.push(x); }
      if (l.length) say({ t: 'back', to: o.id, body: b64(await seal(await pair(p.k), enc.encode(JSON.stringify(l)), 'back')) }); return;
    }
    if (o.t === 'back') { const p = person(o.from); if (!p) return; const l = JSON.parse(dec.decode(await unseal(await pair(p.k), unb(o.body), 'back'))); let n = 0; for (const x of Array.isArray(l) ? l.slice(0, 200) : []) { if (!x || typeof x.i !== 'string' || !/^[\w-]{8,24}$/.test(x.i) || list.some(m => m.i === x.i) || !(x.at > Date.now() - 3 * AWAY && x.at < Date.now() + 60000 + skew)) continue; const m = clean(x, x, String(x.key), p.n); if (m) { await add(m); n++; } } if (n) { if (!shown()) unread += n; draw(1); } return; }
    if (o.t === 'get') return give(o);
    if (o.t === 'ice') { Call.ice = o.ice; Call.on = true; Call.asked = false; peers(); return draw(); }
    if (o.t === 'sig') return heard(o);
    if (o.t === 'callend') { const was = Call.on; hangUp(); if (was) toast({ over: 'The break is over, so the call ended.', pause: 'The timer stopped, so the call did too.', four: 'A fourth person joined, so the call ended.' }[o.why] || 'The call ended.'); return draw(); }
  }
  /* Nothing from another device is trusted: only known fields, of known shapes. */
  function clean(o, a, key, from) {
    const s = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = (v, hi) => Number.isFinite(v) && v > 0 ? Math.min(hi, v) : 0; if (!a || typeof a !== 'object' || !['text', 'photo', 'voice', 'file'].includes(o.kind)) return null;
    const m = { room: here().id, i: o.i, at: Number(o.at) || Date.now(), kind: o.kind, from, x: s(a.x, 5000), key: /^[\w-]{43}$/.test(key) ? key : '' };
    if (o.kind === 'text') return m.x ? m : null; m.size = num(o.size, MAX); if (!m.size || !m.key) return null;
    if (o.kind === 'photo') { m.w = num(a.w, 4096) || 4; m.h = num(a.h, 4096) || 3; m.b = /^data:image\/(jpeg|webp|png);base64,[\w+/=]{1,2600}$/.test(a.b) ? a.b : ''; }
    if (o.kind === 'voice') { m.d = num(a.d, 61); m.ty = /^audio\/(webm|mp4|ogg)$/.test(a.ty) ? a.ty : 'audio/webm'; }
    if (o.kind === 'file') { m.n = s(a.n, 100).replace(/[\\/:*?"<>|\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '_'); if (!EXT[ext(m.n)]) return null; }
    return m;
  }
  const ext = n => (n.toLowerCase().match(/\.([a-z]+)$/) || [])[1] || '';
  async function add(m) { list.push(m); list.sort((a, b) => a.at - b.at); await put('msgs', m); if (m.kind === 'text' && !m.wait) changed(); }
  const mark = (m, e, who, yes) => { const r = m.re = m.re || {}, l = (r[e] || []).filter(n => n !== who); if (yes) l.push(who); if (l.length) r[e] = l; else delete r[e]; };
  function react(m, e) { if (!talk()) return toast('The room’s timer isn’t running, so chat is closed.'); const me = acct().name, yes = !((m.re || {})[e] || []).includes(me); if (!say({ t: 'react', i: m.i, e, on: yes })) return; mark(m, e, me, yes); put('msgs', m); picking = ''; buzz('tick'); draw(1); }

  /* Sends one message: its own key, locked once for each person who is here. */
  async function send(kind, meta, blob) {
    if (!talk()) { toast('The room’s timer isn’t running, so chat is closed.'); return false; } if (wait() > 0) { toast('Wait a little before the next message.'); return false; }
    if (!others().length) { toast('Nobody else is here yet.'); return false; } if (blob && blob.size > MAX) { toast('Files can be up to 10 MB.'); return false; }
    const i = b64(rnd(12)), raw = rnd(32), k = {}, key = await aes(raw); for (const p of others()) if (p.k && !p.muted) k[p.id] = b64(await seal(await pair(p.k), raw, i));
    const body = b64(await seal(key, enc.encode(JSON.stringify(meta)), i)), m = Object.assign({ room: here().id, i, at: Date.now() + skew, kind, mine: 1, wait: 1, from: acct().name, key: b64(raw) }, meta, blob ? { size: blob.size } : {});
    if (body.length > (talk() === 'free' ? 24000 : kind === 'text' ? 1300 : 3200)) { toast('That message is too long.'); return false; }
    try { if (blob) await put('files', blob, i); await add(m); } catch (e) { toast('There’s no room left on this device.'); return false; }
    const ping = kind === 'text' ? others().filter(p => new RegExp('(^|\\s)@' + p.n.replace(/\./g, '\\.') + '(?![\\w.])', 'i').test(meta.x)).map(p => p.id) : [];
    if (!say({ t: 'msg', i, kind, body, size: blob ? blob.size : undefined, k, ping })) { list = list.filter(x => x !== m); tx('msgs', 'readwrite', s => s.delete([m.room, i])); toast('You’re not connected right now.'); return false; }
    if (talk() === 'slow') next = Date.now() + skew + (V.members.length <= 3 ? 1 : V.members.length <= 10 ? 2 : 5) * MIN; draw(1); return true;
  }

  /* ---------- photos, voice notes and files: only on a tap, straight from the sender's device ---------- */
  const pulls = {};
  async function give(o) {
    const m = list.find(x => x.i === o.i && x.mine), f = m && await get('files', o.i).catch(() => null); if (!f || o.off >= f.size) return say({ t: 'lost', to: o.to, i: o.i });
    const c = await seal(await aes(unb(m.key)), new Uint8Array(await f.slice(o.off, o.off + PIECE).arrayBuffer()), o.i + ':' + o.off), b = new Uint8Array(36 + c.length); b.set(enc.encode(o.to)); b.set(enc.encode(o.i.padEnd(24)), 8); new DataView(b.buffer).setUint32(32, o.off); b.set(c, 36); if (ws && ws.readyState === 1) ws.send(b);
  }
  async function piece(b) { const i = dec.decode(b.subarray(8, 32)).trim(), off = new DataView(b.buffer, b.byteOffset).getUint32(32), p = pulls[i]; if (p && p.off === off) await p.take(b.subarray(36)); }
  function pull(m) {
    if (pulls[m.i]) return pulls[m.i].done; const p = pulls[m.i] = { off: 0 }, parts = []; let t = 0;
    p.done = new Promise((ok, no) => {
      const ask = () => { clearTimeout(t); t = setTimeout(() => p.fail(Error('They didn’t answer. Try again.')), 25000); if (!say({ t: 'get', i: m.i, off: p.off })) p.fail(Error('You’re not connected right now.')); };
      p.fail = e => { clearTimeout(t); delete pulls[m.i]; draw(1); no(e); };
      p.take = async c => { try { const d = await unseal(await aes(unb(m.key)), c, m.i + ':' + p.off); parts.push(d); p.off += d.length; if (!d.length) throw 0; if (p.off < m.size) { ask(); return draw(1); } clearTimeout(t); await put('files', new Blob(parts, { type: m.kind === 'photo' ? 'image/jpeg' : m.kind === 'voice' ? m.ty : EXT[ext(m.n)] }), m.i); m.have = 1; await put('msgs', m); delete pulls[m.i]; draw(1); ok(); } catch (e) { p.fail(Error('That download didn’t work. Try again.')); } };
      ask();
    }); draw(1); return p.done;
  }
  let urls = {}, sound = null; const freeUrls = () => { for (const k in urls) URL.revokeObjectURL(urls[k]); urls = {}; };
  const url = async m => urls[m.i] || (urls[m.i] = URL.createObjectURL(await get('files', m.i)));
  async function touch(m) {
    try {
      if (!m.mine && !m.have) { await pull(m); if (m.kind !== 'voice') return; }
      const f = await get('files', m.i); if (!f) return toast('That isn’t on this device any more.');
      if (m.kind === 'photo') { const u = await url(m); return sheet('Photo', [el('img', { src: u, alt: m.x || 'Photo from ' + m.from, style: 'width:100%;border-radius:12px;display:block' }), m.x && el('p', { style: 'overflow-wrap:anywhere' }, m.x), el('div', { className: 'btns' }, btn('Save', () => download(new File([f], `mid-focus-${Core.dayKey(m.at)}-${m.i.slice(0, 4).replace(/\W/g, '0')}.jpg`, { type: 'image/jpeg' }))), btn('Back', back, 'pri'))]); }
      if (m.kind === 'file') { const g = new File([f], m.n, { type: EXT[ext(m.n)] }); return app ? app.openFile(g).catch(e => toast(e.message)) : download(g); }
      if (sound && sound.i === m.i && !sound.a.paused) { sound.a.pause(); return draw(1); } if (sound) sound.a.pause(); if (!sound || sound.i !== m.i) { sound = { i: m.i, a: new Audio(await url(m)) }; sound.a.ontimeupdate = sound.a.onended = sound.a.onpause = () => draw(1); } await sound.a.play(); draw(1);
    } catch (e) { toast(e && e.message || 'That didn’t work. Try again.'); }
  }
  /* A photo gets smaller here, which also takes the place and time out of it. */
  async function photo(f) {
    let bmp; try { bmp = await createImageBitmap(f); } catch (e) { return toast('That picture can’t be opened.'); }
    const k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'), t = document.createElement('canvas'), w = c.width = Math.max(1, Math.round(bmp.width * k)), h = c.height = Math.max(1, Math.round(bmp.height * k)), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h);
    const s = 20 / Math.max(w, h); t.width = Math.max(1, Math.round(w * s)); t.height = Math.max(1, Math.round(h * s)); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); const out = await new Promise(r => c.toBlob(r, 'image/jpeg', .84)), cap = el('input', { className: 'field', maxLength: 150, placeholder: 'Caption, if you like', 'aria-label': 'Caption', autocomplete: 'off' }), u = URL.createObjectURL(out);
    sheet('Send photo', [el('img', { src: u, alt: '', style: 'max-width:100%;max-height:46vh;margin:auto;border-radius:12px;display:block' }), cap, el('div', { className: 'btns' }, btn('Back', back), btn(`Send (${size(out.size)})`, async () => { if (await send('photo', { x: cap.value.trim(), w, h, b: t.toDataURL('image/jpeg', .5) }, out)) back(); }, 'pri'))], () => URL.revokeObjectURL(u));
  }
  function file(f) {
    if (!EXT[ext(f.name)]) return toast('These files work: ' + Object.keys(EXT).join(', ') + '.'); if (f.size > MAX) return toast('Files can be up to 10 MB.'); if (!f.size) return toast('That file is empty.');
    const n = f.name.length > 90 ? f.name.slice(0, 80) + '.' + ext(f.name) : f.name; sheet('Send file', [el('p', { style: 'overflow-wrap:anywhere' }, `${n}, ${size(f.size)}`), el('p', { className: 'sub' }, 'The others get it from your device when they tap it, so stay in the room until then.'), el('div', { className: 'btns' }, btn('Back', back), btn('Send', async () => { if (await send('file', { n }, new Blob([await f.arrayBuffer()], { type: EXT[ext(n)] }))) back(); }, 'pri'))]);
  }
  const pick = (accept, fn) => { const i = el('input', { type: 'file', accept, onchange() { if (i.files[0]) fn(i.files[0]); } }); i.click(); };
  let rec = null;
  async function record() {
    if (rec || !window.MediaRecorder) return rec || toast('This browser can’t record.'); if (wait() > 0) return toast('Wait a little before the next message.'); if (Call.on && Call.mic) return toast('Turn your microphone off in the call first.');
    let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { return toast('Allow the microphone to record a voice note.'); }
    const ty = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)) || '', r = new MediaRecorder(s, { mimeType: ty, audioBitsPerSecond: 32000 }), parts = [], at = Date.now(); rec = { r, at, keep: false };
    r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    r.onstop = async () => { const me = rec, d = Math.min(60, (Date.now() - at) / 1000); clearInterval(me.t); rec = null; s.getTracks().forEach(t => t.stop()); draw(); if (me.keep && d >= .7) await send('voice', { d: Math.round(d * 10) / 10, ty: ty.split(';')[0] || 'audio/webm' }, new Blob(parts, { type: ty.split(';')[0] })); };
    rec.t = setInterval(() => { if (!rec) return; if (!talk()) return stopRec(false); if (Date.now() - at >= 60000) return stopRec(true); draw(); }, 500); r.start(); draw();
  }
  const stopRec = keep => { if (!rec) return; rec.keep = keep; if (rec.r.state !== 'inactive') rec.r.stop(); };

  /* ---------- calls: sound only, straight between the devices, only in a break ---------- */
  const Call = { on: false, asked: false, mic: null, ice: null, peers: {} };
  const sig = async (id, o) => { const p = person(id); if (p && p.k) say({ t: 'sig', to: id, body: b64(await seal(await pair(p.k), enc.encode(JSON.stringify(o)), 'sig')) }); };
  function peers() {
    if (!Call.on || !V) return; for (const id in Call.peers) if (!V.call.includes(id)) shut(id); if (!V.call.includes(V.me)) return;
    for (const id of V.call) if (id !== V.me && !Call.peers[id] && V.me < id) offer(id).catch(() => {});
  }
  function peer(id) {
    const pc = new RTCPeerConnection({ iceServers: Call.ice || [] }), p = Call.peers[id] = { pc, wait: [], tx: null, a: new Audio() }; p.a.autoplay = true;
    pc.onicecandidate = e => { if (e.candidate) sig(id, { c: e.candidate.toJSON() }); }; pc.ontrack = e => { p.a.srcObject = new MediaStream([e.track]); p.a.play().catch(() => {}); };
    pc.onconnectionstatechange = () => { if (Call.peers[id] !== p) return; if (pc.connectionState === 'failed') { shut(id); if (V && V.me < id) setTimeout(peers, 1500); } draw(); }; return p;
  }
  async function offer(id) { const p = peer(id); p.tx = p.pc.addTransceiver('audio', { direction: 'sendrecv' }); if (Call.mic) await p.tx.sender.replaceTrack(Call.mic); await p.pc.setLocalDescription(await p.pc.createOffer()); sig(id, { s: p.pc.localDescription.toJSON() }); }
  async function heard(o) {
    const who = person(o.from); if (!Call.on || !who) return; const x = JSON.parse(dec.decode(await unseal(await pair(who.k), unb(o.body), 'sig'))); let p = Call.peers[o.from];
    if (x.s && x.s.type === 'offer') { if (p) shut(o.from); p = peer(o.from); await p.pc.setRemoteDescription(x.s); p.tx = p.pc.getTransceivers()[0]; p.tx.direction = 'sendrecv'; if (Call.mic) await p.tx.sender.replaceTrack(Call.mic); await p.pc.setLocalDescription(await p.pc.createAnswer()); sig(o.from, { s: p.pc.localDescription.toJSON() }); }
    else if (x.s && p) await p.pc.setRemoteDescription(x.s); else if (x.c && p) { if (!p.pc.remoteDescription) { p.wait.push(x.c); return; } await p.pc.addIceCandidate(x.c).catch(() => {}); }
    if (p && p.pc.remoteDescription) for (const c of p.wait.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
  }
  const shut = id => { const p = Call.peers[id]; delete Call.peers[id]; if (p) { p.a.srcObject = null; p.pc.onconnectionstatechange = null; p.pc.close(); } };
  function hangUp() { for (const id in Call.peers) shut(id); if (Call.mic) Call.mic.stop(); if (app && Call.on) app.call(false); Call.mic = null; Call.on = Call.asked = false; }
  const joinCall = () => { Call.asked = true; say({ t: 'call', on: true }); draw(); }, leaveCall = () => { say({ t: 'call', on: false }); hangUp(); draw(); };
  async function mic() {
    if (Call.mic) { Call.mic.stop(); Call.mic = null; if (app) app.call(false); } else { let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { return toast('Allow the microphone to talk.'); } if (!Call.on) return s.getTracks().forEach(t => t.stop()); Call.mic = s.getAudioTracks()[0]; if (app) app.call(true); }
    for (const id in Call.peers) if (Call.peers[id].tx) await Call.peers[id].tx.sender.replaceTrack(Call.mic).catch(() => {}); draw();
  }

  /* ---------- one clock ----------
     The room's clock moves this app's own timer, so history, widgets and the black screen work as always. Only the time spent in the room counts. */
  function clock(v) {
    const now = Date.now(), c = v.c, el_ = Math.max(0, c.acc + (c.run ? v.now - c.at : 0)); let r = here();
    if (c.n < r.n && now - (r.moved || 0) < 8000) return;
    if (r.n && c.n === r.n + 1 && c.run && tm.run && tm.mode === 'pomo' && v.mode === 'pomo' && T.endAt(tm) - now < 4000) { complete(); r = here(); }
    const key = JSON.stringify([tm.run, tm.mode, tm.phase, tm.cyc, tm.len]);
    if (c.n !== r.n || tm.mode !== v.mode || tm.phase !== c.phase) {
      if (tm.run) saveSeg(T.pause(tm, Math.min(now, T.endAt(tm))).seg); keepRoom({ n: c.n });
      tm = Object.assign(T.fresh(st, v.mode, c.phase, c.cyc), { sub: lastSub, acc: el_, len: v.mode === 'watch' ? 0 : c.len }); if (c.run) tm = T.start(tm, now);
    } else if (c.run && !tm.run) tm = T.start(Object.assign({}, tm, { acc: el_, len: c.len }), now);
    else if (!c.run && tm.run) { const p = T.pause(tm, now); saveSeg(p.seg); tm = Object.assign(p.t, { acc: c.acc }); leaveBlack(); leaveFull(); }
    else if (c.run) { const off = el_ - T.elapsed(tm, now); if (Math.abs(off) > 1500) tm = Object.assign({}, tm, { acc: tm.acc + off }); }
    else tm = Object.assign({}, tm, { acc: c.acc, len: v.mode === 'watch' ? 0 : c.len });
    saveTm(); if (key !== JSON.stringify([tm.run, tm.mode, tm.phase, tm.cyc, tm.len]) || !c.run) sync();
  }
  /* The app's own buttons, and those in the notification, ask here first. */
  function takes(what) {
    if (!on() || here().wait) return false; if (!V || !ws || ws.readyState !== 1) { toast('Connecting to your room…'); return true; }
    if (!host()) { toast(`${(person(V.host) || {}).n || 'The host'} runs the room’s timer.`, 'Open room', show); return true; } unlockAudio(); say(what === 'mode' ? { t: 'mode', mode: tm.mode === 'watch' ? 'pomo' : 'watch' } : { t: 'clock', do: what }); return true;
  }
  function leftRoom(msg) {
    const r = here(); if (!r) return; stopRec(false); hangUp(); clearTimeout(again); store.set('room', null); const w = ws; ws = null; if (w) try { w.close(); } catch (e) {} const open_ = shown(), big = (r.peak || 0) > 3, met = r.met || []; V = null; list = []; unread = 0; mine = null; pairs = {}; missed = false; freeUrls(); tx('keys', 'readwrite', o => o.delete(r.id)).catch(() => {});
    if (!r.wait) { if (tm.run) saveSeg(T.pause(tm, Math.min(Date.now(), T.endAt(tm))).seg); tm = T.fresh(st, tm.mode); tm.sub = lastSub; saveTm(); leaveBlack(); leaveFull(); sync(); }
    if (open_) closeSheet(); if (msg) toast(msg); draw(); if (big && met.length) setTimeout(() => metSheet(met), 400); else setTimeout(() => Friends.refresh(), 1500);
  }
  function metSheet(met) { sheet('Add who you studied with?', [el('p', { className: 'sub' }, 'They have to accept. Friends see each other’s time today, streak and month total.'), el('div', { className: 'box list' }, met.slice(0, 40).filter(n => !Friends.isFriend(n)).map(n => el('div', { className: 'row' }, el('span', { className: 'name', style: 'flex:1' }, '@' + n), btn('Add', function () { this.disabled = true; this.textContent = 'Sent'; Friends.act('add', n); }, 'small')))), btn('Done', closeSheet, 'pri')]); }

  /* ---------- hearing about it ---------- */
  let ac = null;
  async function chime(kind) {
    if (app && app.quiet()) return; try { ac = ac || new AudioContext(); if (ac.state === 'suspended') await ac.resume(); const t = ac.currentTime + .02, notes = kind === 'invite' ? [523, 659, 784] : [740, 988];
      notes.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), s = t + i * .13; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.16, s + .02); g.gain.exponentialRampToValueAtTime(.0008, s + .45); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + .5); }); } catch (e) {}
  }
  addEventListener('pointerdown', () => { if (ac && ac.state === 'suspended') ac.resume(); }, { passive: true });
  const outside = (title, text, tag) => { if (app) return app.note(title, text, tag); if (document.hidden && window.Notification && Notification.permission === 'granted' && navigator.serviceWorker) navigator.serviceWorker.ready.then(r => r.showNotification(title, { body: text, tag: 'mf-' + tag, renotify: true, icon: 'icons/icon-192.png', data: { t: tag } })).catch(() => {}); };
  const gist = m => m.kind === 'text' ? m.x : { photo: 'Photo', voice: 'Voice note', file: m.n }[m.kind] + (m.x ? ': ' + m.x : '');
  function arrive(m, ping) {
    if (!(V.members.length <= 3 || ping) || quiet()) return; const seen = !document.hidden; if (seen) chime(); if (seen && shown()) return;
    outside(m.from, gist(m), 'msg'); if (seen) toast(`${m.from}: ${gist(m).slice(0, 90)}`, 'Open', show);
  }
  function news(what, who, text) { if (!document.hidden) { chime('invite'); if (what === 'knock' && shown()) return; toast(`${who} ${text}`, 'See', () => what === 'ask' ? (black && leaveBlack(), go('friends')) : show(), 12000); } else outside(who, text, what); }

  /* ---------- the person's own line: invites and friend requests while the app is open ---------- */
  let desk = null, deskT = 0, deskN = 0, invites = [];
  const pushed = () => app ? app.pushed() : !!(store.get('push') || {}).on;
  function deskLine() {
    clearTimeout(deskT); const want = ready() && !(document.hidden && pushed()); if (!want) { if (desk) { const d = desk; desk = null; d.close(); } return; } if (desk) return;
    const d = desk = line('/live'); d.onopen = () => { deskN = 0; };
    d.onmessage = e => { if (e.data === 'pong') return; const o = JSON.parse(e.data); if (o.t === 'hello') { const l = o.invites.filter(x => !on() || x.room !== here().id), fresh = l.filter(x => !invites.some(y => y.room === x.room)); invites = l; if (fresh.length) invited(fresh[0]); draw(); } else if (o.t === 'invite') { invites = invites.filter(x => x.room !== o.room).concat(Object.assign({ at: Date.now() }, o)); invited(o); draw(); } else if (o.t === 'ask') { news('ask', '@' + o.from, 'wants to be friends.'); Friends.refresh(); } };
    d.onclose = () => { if (desk !== d) return; desk = null; deskT = setTimeout(deskLine, Math.min(300000, 3000 * 2 ** deskN++)); };
  }
  setInterval(() => { if (desk && desk.readyState === 1) desk.send('ping'); invites = invites.filter(x => Date.now() - x.at < 10 * MIN); }, 45000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (pushed()) deskT = setTimeout(deskLine, 8000); } else { deskN = 0; deskLine(); tries = 0; connect(); if (shown()) { unread = 0; draw(1); } } });
  const invited = o => { if (document.hidden) return outside('@' + o.from, 'invites you to study together.', 'invite'); chime('invite'); buzz('confirm'); toast(`@${o.from} invites you to study together.`, 'See', () => { if (black) leaveBlack(); joinSheet({ room: o.room, from: o.from }); }, 20000); };

  /* ---------- making, joining and leaving ---------- */
  const lens = () => ({ focus: st.focus, short: st.short, long: st.long, every: Math.max(2, st.cycles) });
  async function enter(path, body, key) {
    if (!idle()) stopEarly(false); const j = await call_(path, Object.assign({ key: key.pub }, body)), id = j.id; await put('keys', { priv: key.priv, pub: key.pub }, id);
    invites = invites.filter(x => x.room !== id); const was = here(); store.set('room', { id, wait: j.in === false ? 1 : 0, n: 0, seen: Date.now(), cfg: lens(), peak: 0, met: was && was.id === id ? was.met : [] }); mine = null; list = []; missed = true; V = null; other = false; tries = 0; unlockAudio(); if (ac) ac.resume(); else chimeReady(); await connect(); show();
  }
  const chimeReady = () => { try { ac = new AudioContext(); } catch (e) {} };
  let busy = false; const once = fn => async function () { if (busy) return; busy = true; if (this && this.style) this.style.opacity = .6; try { await fn(); } catch (e) { toast(e.message); } finally { busy = false; if (this && this.style) this.style.opacity = ''; } };
  function startSheet(mode) {
    mode = mode || 'pomo'; const c = lens(), s = el('select', { 'aria-label': 'Mode' });
    sheet('Study together', [el('p', {}, 'Everyone in the room shares one timer. Only people you invite can find it.'),
      el('div', { className: 'chips' }, [['pomo', 'Timer'], ['watch', 'Stopwatch']].map(([k, n]) => el('button', { className: 'chip', 'aria-pressed': mode === k, onclick: () => startSheet(k) }, n))),
      el('p', { className: 'sub' }, mode === 'pomo' ? `Focus ${c.focus}, break ${c.short}, long break ${c.long} after ${c.every} rounds, from your settings.` : 'With the stopwatch there are no breaks, so messages always keep the focus limits.'),
      rules(), feels('confirm', btn('Start a room', once(async () => enter('/room/new', { mode, cfg: lens() }, await makeKey())), 'pri'))]);
  }
  const rules = () => el('div', { className: 'box list' }, [['While you focus', 'One message every minute, up to 150 letters. In bigger rooms every 2 or 5 minutes.'], ['In breaks', 'Chat freely after a focus round of 10 minutes or more that you finished. Rooms of up to 3 can call too.'], ['While the timer is paused', 'Chat is closed.']].map(([a, b]) => el('div', {}, el('b', {}, a), el('div', { className: 'sub' }, b))));
  /* Someone invited, a code or a link */
  function joinSheet(o) {
    if (!ready()) { go('friends'); return toast('Sign in under Friends to study together.'); } if (on()) return toast('You’re already in a room. Leave that one first.', 'Open', show);
    sheet(o.from ? `Study with @${o.from}?` : 'Join this room?', [el('p', {}, 'You’ll share one timer' + (idle() ? '.' : ', and the one that’s running now is saved and stopped.')), el('p', { className: 'sub' }, 'People who studied in a room of up to 3 become friends when it ends, so they see each other’s time today, streak and month total.' + (o.from ? '' : ' If you aren’t a friend of the host, they let you in first.')), rules(),
      el('div', { className: 'btns' }, feels(o.from ? 'reject' : 'tap', btn(o.from ? 'No' : 'Not now', () => { closeSheet(); if (o.from) decline(o.room); })), feels('confirm', btn('Join', once(async () => enter('/room/join', o.room ? { room: o.room } : { code: o.code }, await makeKey())), 'pri')))]);
  }
  const decline = room => { invites = invites.filter(x => x.room !== room); call_('/room/no', { room }).catch(() => {}); draw(); };
  const codeOf = v => { v = v.trim(); const m = v.match(/[?&]room=([A-Za-z0-9]{6})/); v = (m ? m[1] : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^[A-HJ-NP-Z2-9]{6}$/.test(v) ? v : ''; };
  const link = () => 'https://jhamelarostad.github.io/mid-focus/?room=' + V.code;
  const copy = async (t, said) => { try { if (app) app.copy(t); else await navigator.clipboard.writeText(t); toast(said); } catch (e) { toast('Copying didn’t work.'); } };
  async function inviteSheet() {
    const box_ = el('div', { className: 'box list' }, el('p', { className: 'sub' }, 'Loading your friends…'));
    sheet('Invite', [box_, el('p', { className: 'sub' }, 'For people who aren’t your friends yet. You let them in when they knock.'), el('div', { className: 'code', 'aria-label': 'Room code' }, V.code), el('div', { className: 'btns' }, btn('Copy code', () => copy(V.code, 'Code copied.')), btn('Share link', () => navigator.share ? navigator.share({ title: 'Mid Focus', text: `Study with me on Mid Focus. Room code: ${V.code}`, url: link() }).catch(() => {}) : copy(link(), 'Link copied.'))), host() && el('button', { className: 'link', onclick: () => { say({ t: 'code' }); toast('The old code and link stopped working.'); setTimeout(() => { if (V && dlg.open && dlg.querySelector('.code')) dlg.querySelector('.code').textContent = V.code; }, 900); } }, 'Make a new code'), btn('Back', back)]);
    const l = await Friends.list(); if (!box_.isConnected) return; const free = l.filter(f => !V.members.some(m => m.n === f.name));
    box_.replaceChildren(...(free.length ? free.map(f => { const nk = f.id && Cards.nick(f.id); return el('div', { className: 'row' }, el('span', { className: 'name', style: 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis' }, nk || '@' + f.name), btn('Invite', function () { const b = this; b.disabled = true; call_('/room/invite', { name: f.name }).then(() => { b.textContent = 'Invited'; b.style.opacity = .6; }, e => { b.disabled = false; toast(e.message); }); }, 'small pri')); }) : [el('p', { className: 'sub' }, l.length ? 'All your friends are here.' : 'Your friends show up here. Add some in the Friends tab.')]));
  }
  function personSheet(p) {
    const k = [V.members.length > 3 && el('button', { onclick: () => { back(); if (box) { box.ta.value = (box.ta.value + ' @' + p.n + ' ').trimStart(); box.ta.focus(); } } }, 'Mention'), !Friends.isFriend(p.n) && el('button', { onclick: () => { Friends.act('add', p.n, 'Request sent.'); back(); } }, 'Add friend'), host() && el('button', { onclick: () => sheet(`Remove @${p.n}?`, [el('p', {}, 'They can’t come back to this room.'), el('div', { className: 'btns' }, btn('Cancel', back), btn('Remove', () => { say({ t: 'kick', id: p.id }); back(); }, 'bad'))]) }, 'Remove from the room…'), el('button', { onclick: () => Friends.blockSheet(p.n, () => { say({ t: 'mute', id: p.id, on: true }); setTimeout(back, 50); }) }, 'Block…')];
    sheet('@' + p.n, [!p.on && el('p', { className: 'sub' }, 'Not connected right now.'), el('div', { className: 'box list' }, k), btn('Back', back)]);
  }
  function moreSheet() {
    const cool = Math.ceil((V.modeAt + 30 * MIN - Date.now() - skew) / MIN), still = !V.c.run && !V.c.acc;
    sheet('Room', [el('div', { className: 'box' }, toggle('Mute chat during focus', 'No sounds or notifications from the room while you focus', store.get('roommute') === true, v => store.set('roommute', v))),
      host() && el('div', { className: 'box list' }, el('button', { onclick: () => { if (!still) return toast('Finish or reset this round first.'); if (cool > 0) return toast(`You can switch again in ${cool} min.`); takes('mode'); back(); } }, V.mode === 'watch' ? 'Switch to the timer' : 'Switch to the stopwatch', el('div', { className: 'sub' }, 'Once every 30 minutes')), V.mode === 'pomo' && el('button', { onclick: () => { if (!still) return toast('Finish or reset this round first.'); say({ t: 'cfg', cfg: lens() }); toast('The room uses your lengths now.'); back(); } }, 'Use my lengths', el('div', { className: 'sub' }, `Focus ${st.focus}, break ${st.short}, long break ${st.long}`))),
      rules(), el('p', { className: 'sub' }, 'Messages are encrypted on your devices, and the server keeps none of them. The chat stays on this device. With Drive sync on, its text is saved in your Drive too.'), el('div', { className: 'btns' }, btn('Back', back), btn('Leave room', leaveSheet, 'bad'))]);
  }
  const leaveSheet = () => sheet('Leave the room?', [el('p', {}, V && V.peak <= 3 && V.members.length > 1 ? 'You become friends with the people here once the room ends. Your study time and the chat stay on this device.' : 'Your study time and the chat stay on this device.'), others().length > 0 && list.some(m => m.mine && m.size) && el('p', { className: 'sub' }, 'Photos, voice notes and files you sent can’t be downloaded any more after you leave.'), el('div', { className: 'btns' }, btn('Stay', back), btn('Leave', leave, 'bad'))]);
  function leave() { closeSheet(); if (!say({ t: 'leave' })) call_('/room/leave', {}).catch(() => {}); setTimeout(() => leftRoom(''), 150); }

  /* ---------- the room on the screen ---------- */
  let box = null, picking = '', drawnMsgs = '';
  const shown = () => !!box && box.root.isConnected && dlg.open && !document.hidden, back = () => on() ? show() : closeSheet();
  const RI = { plus: '<path d="M12 5v14M5 12h14"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>', send: '<path d="M12 19V5m-6 6 6-6 6 6"/>', dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', smile: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14a4.200 4.200 0 0 0 7 0M9 9.500v.1M15 9.500v.1"/>', call: '<path d="M6.500 3.500h3l1.500 4-2 1.500a12 12 0 0 0 6 6l1.500-2 4 1.500v3a2 2 0 0 1-2 2A16.500 16.500 0 0 1 4.500 5.500a2 2 0 0 1 2-2z"/>', file: '<path d="M7 3h7l4 4v14H7zM14 3v4h4"/>', add: '<circle cx="10" cy="8" r="4"/><path d="M3.500 20a6.500 6.500 0 0 1 13 0M19 8v6m-3-3h6"/>' };
  const ib = (icon, label, fn, c) => el('button', { className: 'ri ' + (c || ''), type: 'button', 'aria-label': label, title: label, onclick: fn }, svg(icon));
  function show() {
    if (!on()) return; if (black) leaveBlack(); unread = 0; picking = ''; drawnMsgs = '';
    const ta = el('textarea', { rows: 1, className: 'field', placeholder: 'Message', 'aria-label': 'Message', enterKeyHint: coarse ? 'enter' : 'send', oninput() { fit(); foot(); }, on: { keydown(e) { if (e.key === 'Enter' && !e.shiftKey && !coarse && !e.isComposing) { e.preventDefault(); go_(); } } } }), fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; };
    const go_ = async () => { const x = ta.value.trim(); if (!x) return; if (talk() === 'slow' && x.length > 150) return toast('While you focus, a message can have up to 150 letters.'); ta.value = ''; fit(); if (!await send('text', { x })) { if (!ta.value) ta.value = x; } fit(); foot(); };
    const was = box && box.ta.value; box = { ta, go_, head: el('div', { className: 'rhead' }), msgs: el('div', { className: 'msgs noswipe', role: 'log', 'aria-label': 'Chat' }), foot: el('div', { className: 'rfoot' }) }; if (was) ta.value = was; box.root = el('div', { className: 'room' }, box.head, box.msgs, box.foot);
    const vv = window.visualViewport, sit = () => { const up = vv && coarse ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0; dlg.classList.toggle('up', up > 80); dlg.style.setProperty('--up', up + 'px'); dlg.style.setProperty('--vh', (vv && up > 80 ? vv.height : innerHeight) + 'px'); if (box) box.msgs.scrollTop = 1e9; };
    if (vv) vv.addEventListener('resize', sit); addEventListener('resize', sit);
    sheet(here().wait ? 'Waiting' : 'Study room', [box.root], () => { if (vv) vv.removeEventListener('resize', sit); removeEventListener('resize', sit); dlg.classList.remove('up'); if (sound) sound.a.pause(); }); sit(); draw(1); requestAnimationFrame(() => { if (box) box.msgs.scrollTop = 1e9; fit(); }); if (app) app.clear();
  }
  let secs = 0; setInterval(() => { if (on() && (shown() || ++secs % 15 === 0)) { if (shown()) { head(); foot(); warn(); } lineOut(); } }, 1000);
  /* The last seconds of a call */
  let warned = 0; const warn = () => { if (!Call.on || !V) return 0; const now = Date.now() + skew, end = V.end4 || (V.c.run && V.mode === 'pomo' ? V.c.at + V.c.len - V.c.acc : 0), left = end - now; if (end && left > 0 && left <= SOON) { if (warned !== end) { warned = end; toast(V.end4 ? 'A fourth person joined, so the call ends in 15 seconds.' : 'The break is almost over. The call ends in 15 seconds.'); } return left; } return 0; };
  setInterval(() => { if (Call.on && !shown()) warn(); }, 1000);
  function draw(chat) { if (box && box.root.isConnected) { head(); foot(); if (chat) paint(); } lineOut(); Friends.roomNews(); }
  let headKey = '';
  function head() {
    const b = box.head, r = here(); if (!r) return; if (r.wait) { headKey = ''; return b.replaceChildren(el('p', {}, `${r.host || 'The host'} has to let you in. Keep the app open.`), btn('Stop waiting', leave)); }
    if (!V) { headKey = ''; return b.replaceChildren(el('p', { className: 'sub', role: 'status' }, other ? 'This room is open somewhere else.' : 'Connecting…'), other && btn('Use here', () => { other = false; connect(); }) || ''); }
    const left = tm.mode === 'watch' ? T.elapsed(tm, Date.now()) : T.left(tm, Date.now()), time = clockText(Math.max(0, tm.mode === 'watch' ? Math.floor(left / 1000) : Math.ceil(left / 1000))), end = warn(), k = JSON.stringify([V.host, V.me, V.members, V.waiting, V.call, V.c.run, V.c.phase, V.mode, V.free, Call.on, !!Call.mic, Call.asked, !!ws, Object.values(Call.peers).map(p => p.pc.connectionState), Math.ceil(end / 1000)]);
    const tEl = b.querySelector('.rt'); if (k === headKey && tEl) { if (tEl.textContent !== time) tEl.textContent = time; return; } headKey = k;
    const can = V.free && V.members.length <= 3, inCall = V.call.map(id => (person(id) || {}).n).filter(Boolean);
    b.replaceChildren(
      el('div', { className: 'rtop' }, el('b', { className: 'rt' }, time), el('span', { className: 'sub', style: 'flex:1' }, (V.mode === 'watch' ? 'Stopwatch' : { focus: 'Focus', short: 'Break', long: 'Long break' }[V.c.phase]) + (ws ? V.c.run ? '' : ', stopped' : ', connecting…')), host() && ib(V.c.run ? IC.pause : IC.play, V.c.run ? 'Pause' : 'Start', () => takes(V.c.run ? 'pause' : 'start'), 'pri'), host() && ib(V.mode === 'watch' ? IC.done : IC.skip, V.mode === 'watch' ? 'Finish' : 'Skip', () => takes('skip')), ib(RI.add, 'Invite', inviteSheet), ib(RI.dots, 'More', moreSheet)),
      ...V.waiting.map(w => el('div', { className: 'row' }, el('span', { style: 'flex:1;min-width:0' }, el('b', {}, '@' + w.n), ' wants to join'), feels('reject', btn('No', () => say({ t: 'let', id: w.id, ok: false }), 'small')), feels('confirm', btn('Let in', () => say({ t: 'let', id: w.id, ok: true }), 'small pri')))),
      el('div', { className: 'chips noswipe rwho' }, V.members.map(m => m.id === V.me ? el('span', { className: 'chip' }, 'You') : el('button', { className: 'chip' + (m.on ? '' : ' offed'), onclick: () => personSheet(m) }, m.n + (m.id === V.host ? ' (host)' : '')))),
      (can || Call.on) && el('div', { className: 'rtop' }, el('span', { className: 'sub', style: 'flex:1;min-width:0' }, end ? `The call ends in ${Math.ceil(end / 1000)}` : inCall.length ? 'In the call: ' + names(inCall) : 'Talk during the break'), Call.on ? [btn(Call.mic ? 'Mic on' : 'Mic off', mic, 'small' + (Call.mic ? ' pri' : '')), feels('off', btn('Leave call', leaveCall, 'small bad'))] : feels('on', btn(Call.asked ? 'Joining…' : 'Join call', () => { if (!Call.asked) joinCall(); }, 'small pri'))) || '');
  }
  let footKey = '';
  function foot() {
    const f = box.foot; if (!V || !on()) { f.hidden = true; return; } f.hidden = false; const t = talk(), w = wait(), s = Math.ceil(w / 1000), text = !!box.ta.value.trim(), alone = !others().length;
    const k = JSON.stringify([t, s > 0, !!rec, text, alone, adding]); const note = !ws ? 'Connecting…' : !t ? 'Chat is closed while the timer isn’t running.' : alone ? 'Invite someone to start chatting.' : t === 'free' ? 'Break: chat is open.' : w > 0 ? `Next message in ${clockText(s)}.` : 'One message, up to 150 letters.' + (box.ta.value.length > 100 ? ` ${150 - box.ta.value.length} left.` : '');
    if (k !== footKey || !f.contains(box.ta) && !rec || !f.firstChild) {
      footKey = k; box.ta.disabled = !t || alone; const had = document.activeElement === box.ta;
      f.replaceChildren(el('p', { className: 'sub rnote' }), adding && t && !rec ? el('div', { className: 'chips' }, el('button', { className: 'chip', onclick: addIt(() => pick('image/*', photo)) }, 'Photo'), el('button', { className: 'chip', onclick: addIt(() => pick(app ? '*/*' : Object.keys(EXT).map(e => '.' + e).join(','), file)) }, 'Word, Excel, PowerPoint, PDF or text file')) : '', rec ? el('div', { className: 'rrow' }, el('i', { className: 'rdot' }), el('b', { className: 'rsec', style: 'flex:1' }), btn('Delete', () => stopRec(false), 'small'), feels('send', btn('Send', () => stopRec(true), 'small pri')))
        : el('div', { className: 'rrow' + (!t || alone ? ' offed' : '') }, ib(RI.plus, 'Send a photo or file', addWhat), box.ta, text || s > 0 ? el('button', { className: 'ri pri', type: 'button', 'aria-label': 'Send', 'data-buzz': 'send', onclick: () => box.go_(), on: { pointerdown(e) { e.preventDefault(); } } }, s > 0 ? el('span', { className: 'rs' }) : svg(RI.send)) : ib(RI.mic, 'Record a voice note', record)));
      if (had && !box.ta.disabled) box.ta.focus();
    }
    const n = f.querySelector('.rnote'); if (n.textContent !== note) n.textContent = note; const rs_ = f.querySelector('.rs'); if (rs_) rs_.textContent = s > 99 ? Math.ceil(s / 60) + 'm' : s; const sec = f.querySelector('.rsec'); if (sec && rec) sec.textContent = clockText((Date.now() - rec.at) / 1000) + ' of 1:00';
  }
  let adding = false; const addWhat = () => { if (!talk()) return toast('The room’s timer isn’t running, so chat is closed.'); if (wait() > 0) return toast('Wait a little before the next message.'); adding = !adding; foot(); }, addIt = fn => () => { adding = false; foot(); fn(); };
  function bubble(m, old) {
    const p = pulls[m.i], here_ = m.mine || m.have, load = p ? Math.round(p.off / m.size * 100) + '%' : here_ ? '' : 'Tap to download, ' + size(m.size), tap = () => { if (!p) (old && !here_ ? toast('That was never downloaded, and the room is over.') : touch(m)); }; let inside;
    if (m.kind === 'photo') { const pic = el('button', { className: 'pic', 'aria-label': 'Photo' + (load ? '. ' + load : ''), style: `aspect-ratio:${m.w}/${m.h};` + (m.b ? `background-image:url(${m.b})` : ''), onclick: tap }, load && el('span', { className: 'tag' }, load)); if (here_) url(m).then(u => { pic.style.backgroundImage = `url(${u})`; pic.classList.add('sharp'); }).catch(() => {}); inside = [pic, m.x && el('span', { className: 'bt' }, m.x)]; }
    else if (m.kind === 'voice') { const on_ = sound && sound.i === m.i, run = on_ && !sound.a.paused; inside = [el('button', { className: 'att', onclick: tap }, svg(run ? IC.pause : here_ ? IC.play : IC.get), el('span', {}, 'Voice note', el('span', { className: 'sub' }, clockText(on_ && sound.a.currentTime ? sound.a.currentTime : m.d) + (load ? ', ' + load : ''))))]; }
    else if (m.kind === 'file') inside = [el('button', { className: 'att', onclick: tap }, svg(here_ ? RI.file : IC.get), el('span', { style: 'min-width:0;overflow-wrap:anywhere' }, m.n, el('span', { className: 'sub' }, load || (app ? 'Tap to open' : 'Tap to save'))))];
    else inside = [el('span', { className: 'bt' }, m.x)];
    const re = Object.entries(m.re || {}), me = acct().name;
    return el('div', { className: 'msg' + (m.mine ? ' me' : '') }, !m.mine && el('span', { className: 'sub mn' }, m.from), el('div', { className: 'mb' }, el('div', { className: 'bub', style: m.wait ? 'opacity:.6' : '' }, inside), !old && ib(RI.smile, 'React', () => { picking = picking === m.i ? '' : m.i; paint(); }, 'mr')), !old && picking === m.i && el('div', { className: 'emo' }, EMO.map(e => el('button', { onclick: () => react(m, e), 'aria-label': e }, e))), re.length > 0 && el('div', { className: 'res' }, re.map(([e, l]) => el(old ? 'span' : 'button', { className: l.includes(me) ? 'on' : '', title: l.join(', '), onclick: old ? null : () => react(m, e) }, e + (l.length > 1 ? ' ' + l.length : '')))), el('span', { className: 'sub mt' }, fTime.format(m.at)));
  }
  function paint() {
    const b = box.msgs, k = JSON.stringify([list, picking, Object.keys(pulls).map(i => pulls[i].off), sound && [sound.i, sound.a.paused, Math.floor(sound.a.currentTime)]]); if (k === drawnMsgs && b.firstChild) return; drawnMsgs = k; const low = b.scrollHeight - b.scrollTop - b.clientHeight < 90, y = b.scrollTop;
    b.replaceChildren(...(list.length ? list.slice(-300).map(m => bubble(m)) : [el('p', { className: 'sub', style: 'text-align:center;margin:auto' }, on() && here().wait ? '' : 'Nothing here yet. Messages stay on your devices.')])); b.scrollTop = low ? 1e9 : y; if (shown()) unread = 0;
  }
  /* One line at the top of the app, on every tab */
  const lineEl = el('button', { className: 'link', id: 'roomln', hidden: true, onclick: () => show() }); $('#exam').after(lineEl);
  function lineOut() { const r = here(), o = others().map(m => m.n), t = !r ? '' : r.wait ? 'Waiting to be let in' : !V ? 'Connecting to your room' : (o.length ? 'Studying with ' + names(o) : 'Your room is open') + (Call.on ? ', in a call' : '') + (unread ? `, ${unread} new` : ''); lineEl.hidden = !t; if (lineEl.textContent !== t) lineEl.textContent = t; }

  /* ---------- old chats ---------- */
  async function pastSheet() {
    const cur = here(), l = (await all('rooms').catch(() => [])).filter(r => !cur || r.id !== cur.id).sort((a, b) => b.at - a.at);
    sheet('Past chats', [l.length ? el('div', { className: 'box list' }, l.map(r => el('button', { onclick: () => oldSheet(r) }, r.who.length ? names(r.who) : 'Just you', el('div', { className: 'sub' }, fDay.format(r.at))))) : el('p', { className: 'sub' }, 'Chats from your rooms are kept here, on this device.'), btn('Done', closeSheet)]);
  }
  async function oldSheet(r) {
    const l = await msgsOf(r.id), b = el('div', { className: 'msgs noswipe' }, l.length ? l.map(m => bubble(m, true)) : el('p', { className: 'sub' }, 'Nobody wrote anything.'));
    sheet(r.who.length ? names(r.who) : 'Your room', [el('div', { className: 'room' }, b), el('div', { className: 'btns' }, btn('Back', pastSheet), btn('Delete', () => sheet('Delete this chat?', [el('p', {}, 'It goes from this device, and from your Drive copy at the next sync. The others keep theirs.'), el('div', { className: 'btns' }, btn('Cancel', () => oldSheet(r)), btn('Delete', async () => { await drop(r.id); pastSheet(); }, 'bad'))]), 'bad'))], freeUrls); b.scrollTop = 1e9;
  }
  /* The card in the Friends tab */
  function card() {
    if (!ready()) return ''; const r = here(), C = (...k) => el('section', { className: 'g card' }, ...k), inp = el('input', { className: 'field', maxLength: 90, placeholder: 'Room code', 'aria-label': 'Room code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, on: { keydown(e) { if (e.key === 'Enter') byCode(); } } }), byCode = () => { const c = codeOf(inp.value); if (!c) return toast('A room code has 6 letters and numbers.'); inp.blur(); joinSheet({ code: c }); };
    const inv = r ? [] : invites.map(x => el('div', { className: 'row', style: 'margin-top:10px' }, el('span', { style: 'flex:1;min-width:0' }, el('b', {}, '@' + x.from), ' invites you'), feels('reject', btn('No', () => decline(x.room), 'small')), btn('Join', () => joinSheet({ room: x.room, from: x.from }), 'small pri')));
    return C(el('h3', {}, 'Study together'), ...inv, r ? el('div', {}, el('p', { style: 'margin-top:6px' }, lineEl.textContent + '.'), el('button', { className: 'btn pri', style: 'width:100%;margin-top:12px', onclick: show }, 'Open room')) : el('div', {}, el('p', { className: 'sub', style: 'margin-top:6px' }, 'One timer for all of you, with a chat that keeps you studying.'), el('button', { className: 'btn pri', style: 'width:100%;margin-top:12px', onclick: () => startSheet() }, 'Start a room'), el('div', { className: 'btns', style: 'flex-wrap:nowrap;margin-top:10px' }, inp, el('button', { className: 'btn', style: 'flex:none', onclick: byCode }, 'Join'))), el('button', { className: 'link', style: 'margin-top:12px', onclick: pastSheet }, 'Past chats'));
  }
  const key = () => JSON.stringify([here() && [here().id, here().wait, lineEl.textContent], invites, ready()]);

  /* ---------- copies ----------
     Drive gets only the words. A backup file gets everything, the newest attachments first, up to 40 MB. */
  async function texts() { const o = { gone: gone(), rooms: {} }; for (const r of await all('rooms')) o.rooms[r.id] = { at: r.at, who: r.who, l: [] }; for (const m of await all('msgs')) if (m.kind === 'text' && !m.wait && o.rooms[m.room]) o.rooms[m.room].l.push([m.i, m.at, m.from, m.x, m.mine ? 1 : 0]); for (const k in o.rooms) o.rooms[k].l.sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)); return o; }
  async function take(o) {
    if (!o || typeof o !== 'object') return 0; let n = 0; const ok = id => /^[a-z2-9]{22}$/.test(id), g = gone(), now = Date.now(), t = v => Number.isFinite(v) && v > 0 && v < now + 864e5 ? v : 0, w = v => typeof v === 'string' ? v.slice(0, 40) : '';
    for (const id in o.gone && typeof o.gone === 'object' ? o.gone : {}) if (ok(id) && t(o.gone[id]) && !g[id]) { await drop(id); store.set('chatgone', Object.assign(gone(), { [id]: o.gone[id] })); g[id] = 1; n++; }
    for (const id in o.rooms && typeof o.rooms === 'object' ? o.rooms : {}) {
      const r = o.rooms[id]; if (!ok(id) || g[id] || !r || !Array.isArray(r.l) || here() && here().id === id) continue; const have = await get('rooms', id), who = (Array.isArray(r.who) ? r.who : []).map(w).filter(Boolean).slice(0, 200), all_ = [...new Set([...(have ? have.who : []), ...who])];
      if (!have || all_.length !== have.who.length) { await put('rooms', { id, at: have ? have.at : t(r.at) || now, who: all_, saved: 1 }); n++; }
      const old = new Set((await msgsOf(id)).map(m => m.i)), add_ = r.l.filter(m => Array.isArray(m) && typeof m[0] === 'string' && /^[\w-]{8,24}$/.test(m[0]) && !old.has(m[0]) && t(m[1]) && typeof m[3] === 'string'); if (add_.length) { n += add_.length; await tx('msgs', 'readwrite', s => { for (const m of add_) s.put(Object.assign({ room: id, i: m[0], at: m[1], from: w(m[2]), kind: 'text', x: m[3].slice(0, 5000) }, m[4] ? { mine: 1 } : {})); }); }
    }
    return n;
  }
  async function backup() {
    const o = await texts(), l = (await all('msgs')).filter(m => m.size && !m.wait).sort((a, b) => b.at - a.at); o.files = []; let sum = 0;
    for (const m of l) { const f = m.mine || m.have ? await get('files', m.i).catch(() => null) : null, r = Object.assign({}, m); delete r.key; delete r.have; if (f && sum + f.size <= 40e6) { sum += f.size; r.data = b64(new Uint8Array(await f.arrayBuffer())); } o.files.push(r); } return o;
  }
  async function restore(o) {
    let n = await take(o); if (!o || !Array.isArray(o.files)) return n; const g = gone();
    for (const x of o.files) { if (!x || typeof x.i !== 'string' || !/^[\w-]{8,24}$/.test(x.i) || g[x.room] || !await get('rooms', String(x.room)) || await get('msgs', [x.room, x.i])) continue; const m = cleanOld(x); if (!m) continue; if (typeof x.data === 'string' && x.data.length < MAX * 1.4) { try { await put('files', new Blob([unb(x.data)], { type: m.kind === 'photo' ? 'image/jpeg' : m.kind === 'voice' ? m.ty : EXT[ext(m.n)] }), m.i); m.have = 1; } catch (e) {} } await put('msgs', m); n++; }
    return n;
  }
  const cleanOld = x => { const was = here; let m = null; try { m = clean(Object.assign({}, x), x, 'A'.repeat(43), String(x.from || '').slice(0, 40)); } catch (e) {} if (m) { m.room = x.room; if (x.mine) m.mine = 1; } return m; };
  async function wipe() { if (on()) leave(); hangUp(); store.set('chatgone', null); store.set('push', null); try { (await open()).close(); } catch (e) {} dbP = null; indexedDB.deleteDatabase('midfocus-rooms'); }

  /* ---------- being woken up when the app is closed ---------- */
  async function pushOn(yes) {
    if (app) return; const reg = await navigator.serviceWorker.ready;
    if (!yes) { const p = store.get('push') || {}; store.set('push', { on: false }); if (p.to) await call_('/push', { kind: 'web', to: '' }).catch(() => {}); return; }
    if (await Notification.requestPermission() !== 'granted') throw Error('Notifications are blocked. Allow them for this site in your browser’s settings.');
    let s; try { s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: (await Server('/key')).key }); } catch (e) { throw Error('This browser couldn’t set up notifications. On phones without Google services they usually don’t work.'); }
    const j = s.toJSON(); await call_('/push', { kind: 'web', to: s.endpoint, p256: j.keys.p256dh, auth: j.keys.auth }); store.set('push', { on: true, to: s.endpoint });
  }
  const pushRow = () => { if (!ready() || app || !('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return null; const t = toggle('Invites and friend requests', 'Get a notification when the app is closed. Up to 3 people in a room: messages too.', !!(store.get('push') || {}).on, async v => { const i = t.querySelector('input'); i.disabled = true; try { await pushOn(v); } catch (e) { i.checked = !v; toast(e.message, null, null, 7000); } i.disabled = false; }); return el('div', { className: 'box' }, t); };

  /* ---------- start ---------- */
  if (CONFIG.api && !onTv) {
    setTimeout(() => { deskLine(); connect(); lineOut(); if (app) app.ready(); }, 1200);
    const p = new URLSearchParams(location.search).get('room') || new URLSearchParams(location.search).get('open'); if (p) { history.replaceState(null, '', location.pathname); const c = codeOf(p); setTimeout(() => { if (c) joinSheet({ code: c }); else { go('friends'); if (on()) show(); } }, 900); }
  }
  /* From a notification: which one was tapped */
  const opened = what => { if (black) leaveBlack(); if (what === 'msg' || what === 'knock') return on() ? show() : go('friends'); go('friends'); deskN = 0; deskLine(); if (what === 'ask') Friends.refresh(); };
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.t) opened(e.data.t); });
  return { on, takes, card, key, show, texts, take, backup, restore, wipe, pushRow, opened, signedIn: () => { deskN = 0; deskLine(); if (app) app.ready(); draw(); }, signedOut: () => { invites = []; leftRoom(''); if (desk) { const d = desk; desk = null; d.close(); } clearTimeout(deskT); store.set('push', null); if (app) app.out(); }, post: call_, _: () => ({ V, list, Call }) };
})();
