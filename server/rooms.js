/* Study together. A Room passes messages between the people in it and keeps none of them: they are encrypted on the devices, and are gone from here once sent on.
   A Room knows: who is in it, its clock, who may talk and when. It deletes itself when the last person leaves.
   A Desk is one per person. It holds the live line of an open app (invites, friend requests), the one room they are in, and how long they must wait before the next message. */
import { DurableObject } from 'cloudflare:workers';

const MIN = 6e4, enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const rnd = (n, abc) => { let o = ''; while (o.length < n) { const x = crypto.getRandomValues(new Uint8Array(1))[0]; if (x < 256 - 256 % abc.length) o += abc[x % abc.length]; } return o; };
const ID = 'abcdefghijkmnpqrstuvwxyz23456789', CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; /* without 0, O, 1 and I */
export const newCode = () => rnd(6, CODE), newId = () => rnd(22, ID), isCode = c => typeof c === 'string' && /^[A-HJ-NP-Z2-9]{6}$/.test(c), isRoom = c => typeof c === 'string' && /^[a-z2-9]{22}$/.test(c);
const isKey = k => typeof k === 'string' && /^[\w-]{87}$/.test(k); /* a raw P-256 public key */
export const roomOf = (env, id) => env.ROOM.get(env.ROOM.idFromName(id)), deskOf = (env, uid) => env.DESK.get(env.DESK.idFromName('u' + uid));
const reply = ws => ws.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
const EMO = new Set(['👍', '❤️', '😂', '😮', '😢', '🔥', '🎉', '💯', '🙏', '👀', '🥀', '💀']), KINDS = new Set(['text', 'photo', 'voice', 'file']);
const GRACE = 10 * MIN, COOL = 30 * MIN, REAL = 10 * MIN, BIG = 10 * 1024 * 1024 + 65536, CHUNK = 262144;
/* How long one person waits between messages while the room is focusing. */
export const waitFor = n => n <= 3 ? MIN : n <= 10 ? 2 * MIN : 5 * MIN;

/* ---- push ---- */
let fcm = { t: '', at: 0 };
async function fcmToken(key, url) {
  if (fcm.t && Date.now() < fcm.at) return fcm.t;
  const der = unb64(key.private_key.replace(/-----[^-]+-----|\s/g, '')), k = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const part = o => b64(enc.encode(JSON.stringify(o))), now = Math.floor(Date.now() / 1000), t = part({ alg: 'RS256', typ: 'JWT' }) + '.' + part({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const r = await fetch(url || 'https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: t + '.' + b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, enc.encode(t))) }) }), j = await r.json();
  if (!j.access_token) throw Error('fcm sign-in ' + r.status); fcm = { t: j.access_token, at: Date.now() + 50 * MIN }; return fcm.t;
}
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
/* RFC 8291: only the browser that made the address can read this. */
export async function seal(p256, auth, text) {
  const pub = unb64(p256), secret = unb64(auth), salt = crypto.getRandomValues(new Uint8Array(16)), me = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), mine = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey));
  const them = await crypto.subtle.importKey('raw', pub, { name: 'ECDH', namedCurve: 'P-256' }, false, []), hk = async (ikm, s, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
  const ikm = await hk(new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: them }, me.privateKey, 256)), secret, cat(enc.encode('WebPush: info\0'), pub, mine), 32);
  const key = await crypto.subtle.importKey('raw', await hk(ikm, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']), iv = await hk(ikm, salt, enc.encode('Content-Encoding: nonce\0'), 12);
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), mine, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, cat(enc.encode(text), new Uint8Array([2])))));
}
/* vapid(endpoint) gives the headers that name this server to a browser's push service. */
let vapidOf = null; export const useVapid = f => { vapidOf = f; };
export async function pushTo(env, uid, news) {
  const { results } = await env.DB.prepare('SELECT hash, kind, addr, p256, auth FROM push WHERE uid=?').bind(uid).all();
  await Promise.all(results.map(async p => {
    try {
      let r;
      if (p.kind === 'fcm') {
        if (!env.FCM_KEY) return; const key = JSON.parse(env.FCM_KEY);
        r = await fetch(env.FCM_URL || `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(key.project_id)}/messages:send`, { method: 'POST', headers: { Authorization: 'Bearer ' + await fcmToken(key, env.FCM_TOKEN_URL), 'Content-Type': 'application/json' }, body: JSON.stringify({ message: { token: p.addr, data: news, android: { priority: 'HIGH', ttl: '600s', collapse_key: news.t } } }) });
      } else r = await fetch(p.addr, { method: 'POST', headers: { ...await vapidOf(env, p.addr), TTL: '600', Urgency: 'high', 'Content-Encoding': 'aes128gcm' }, body: await seal(p.p256, p.auth, JSON.stringify(news)) });
      if (r.status === 404 || r.status === 410) await env.DB.prepare('DELETE FROM push WHERE hash=?').bind(p.hash).run(); else if (!r.ok) console.warn('push', p.kind, r.status);
    } catch (e) { console.warn('push', p.kind, e && e.message); }
  }));
}
/* An open app hears it on its own line; otherwise the phone or browser is woken. */
export async function tell(env, uid, news) { if (!await deskOf(env, uid).news(news)) await pushTo(env, uid, news); }

export class Desk extends DurableObject {
  constructor(ctx, env) { super(ctx, env); reply(ctx); }
  async fetch() { const p = new WebSocketPair(); this.ctx.acceptWebSocket(p[1]); p[1].send(JSON.stringify({ t: 'hello', invites: await this.invites() })); return new Response(null, { status: 101, webSocket: p[0], headers: { 'Sec-WebSocket-Protocol': 'mf' } }); }
  webSocketMessage() {}
  webSocketClose(ws) { try { ws.close(); } catch (e) {} }
  news(n) { let k = 0; for (const ws of this.ctx.getWebSockets()) { const seen = this.ctx.getWebSocketAutoResponseTimestamp(ws); if (seen && Date.now() - seen > 100000) { try { ws.close(4000, 'quiet'); } catch (e) {} continue; } try { ws.send(JSON.stringify(n)); k++; } catch (e) {} } return k; }
  async invites() { const l = (await this.ctx.storage.get('inv')) || []; return l.filter(x => Date.now() - x.at < 10 * MIN).map(x => ({ t: 'invite', room: x.room, from: x.from, at: x.at })); }
  async invite(x) { const l = ((await this.ctx.storage.get('inv')) || []).filter(o => Date.now() - o.at < 10 * MIN); if (l.some(o => o.uid === x.uid && o.room === x.room)) return false; await this.ctx.storage.put('inv', [...l.slice(-9), x]); return true; }
  async answer(room) { const l = (await this.ctx.storage.get('inv')) || [], x = l.find(o => o.room === room && Date.now() - o.at < 10 * MIN); await this.ctx.storage.put('inv', l.filter(o => o.room !== room)); return x ? x.uid : 0; }
  async where() { return (await this.ctx.storage.get('room')) || ''; }
  /* One room at a time. The wait comes along, so leaving and coming back doesn't shorten it. */
  async enter(room) { const was = await this.where(); if (was && was !== room) return { busy: was }; await this.ctx.storage.put('room', room); return { next: (await this.ctx.storage.get('next')) || 0 }; }
  async leave(room, next) { if (await this.where() === room) await this.ctx.storage.delete('room'); if (next > Date.now()) await this.ctx.storage.put('next', next); else await this.ctx.storage.delete('next'); }
  /* Ten wrong codes, then ten minutes of rest. */
  async guess(wrong) { let g = (await this.ctx.storage.get('g')) || { n: 0, at: 0 }; if (Date.now() - g.at > 10 * MIN) g = { n: 0, at: Date.now() }; if (wrong) { g.n++; g.at = Date.now(); await this.ctx.storage.put('g', g); } return g.n < 10; }
}

const int = (v, lo, hi, d) => Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : d;
/* One long break after at least two rounds: with a long break every time, ten minutes of focus would buy an hour of chat. */
const cfgOf = c => ({ focus: int(c && c.focus, 1, 180, 25), short: int(c && c.short, 1, 15, 5), long: int(c && c.long, 1, 60, 15), every: int(c && c.every, 2, 10, 4) });

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); reply(ctx); this.rate = {}; this.grant = {}; ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('s')) || null; }); }
  async save() { await this.ctx.storage.put('s', this.s); const s = this.s, c = s.c, t = []; if (c.run && s.mode === 'pomo') t.push(this.end()); if (s.end4) t.push(s.end4); for (const u in s.m) if (s.m[u].off) t.push(s.m[u].off + GRACE); for (const u in s.w) t.push(s.w[u].at + GRACE); if (t.length) await this.ctx.storage.setAlarm(Math.max(Date.now() + 5, Math.min(...t))); else await this.ctx.storage.deleteAlarm(); }
  end() { const c = this.s.c; return c.at + c.len - c.acc; }
  fresh(phase, cyc, n) { const s = this.s; return { phase, cyc, n, run: false, at: 0, acc: 0, len: s.mode === 'watch' ? 0 : s.cfg[phase] * MIN }; }
  size() { return Object.keys(this.s.m).length; }

  async make(id, code, u, mode, cfg, key) {
    if (this.s || !isKey(key)) return { error: 'Try again.' };
    const d = await deskOf(this.env, u.id).enter(id); if (d.busy) return { busy: d.busy };
    this.s = { id, code, host: u.id, mode: mode === 'watch' ? 'watch' : 'pomo', modeAt: 0, cfg: cfgOf(cfg), m: {}, w: {}, ok: [], ban: [], mute: {}, call: [], att: {}, end4: 0, peak: 0, was: {} };
    this.s.c = this.fresh('focus', 0, 1); this.add(u, key, d.next); await this.save(); return { id, code };
  }
  add(u, key, next) { const s = this.s, c = s.c; s.m[u.id] = { n: u.name, id: rnd(8, ID), k: key, in: Date.now(), off: Date.now(), next: next || 0, free: 0, j: { n: c.n, e: c.acc + (c.run ? Date.now() - c.at : 0) } }; delete s.w[u.id]; s.was[u.id] = 1; s.peak = Math.max(s.peak, this.size()); if (this.size() > 3 && s.call.length && !s.end4) s.end4 = Date.now() + 15000; }
  /* Friends of the host and people the host invited walk in. Everyone else waits for the host. */
  async knock(u, key, friend, blocked) {
    const s = this.s; if (!s || blocked || s.ban.includes(u.id)) return { gone: true }; if (!isKey(key)) return { error: 'Try again.' };
    if (s.m[u.id]) { s.m[u.id].k = key; await this.save(); this.all(); return { id: s.id, in: true }; }
    const d = await deskOf(this.env, u.id).enter(s.id); if (d.busy) return { busy: d.busy };
    if (friend || s.ok.includes(u.id)) this.add(u, key, d.next); else { if (Object.keys(s.w).length >= 20 && !s.w[u.id]) { await deskOf(this.env, u.id).leave(s.id, d.next); return { error: 'Too many people are waiting at that room.' }; } s.w[u.id] = { n: u.name, id: rnd(8, ID), k: key, at: Date.now(), next: d.next }; }
    await this.save(); this.all(); return { id: s.id, in: !!s.m[u.id] };
  }
  host() { return this.s ? this.s.host : 0; }
  members() { return this.s ? Object.keys(this.s.m).map(Number) : []; }
  async invited(by, uid) { const s = this.s; if (!s || !s.m[by]) return 'gone'; if (s.m[uid]) return 'in'; if (s.ban.includes(uid)) return 'ban'; if (by === s.host && !s.ok.includes(uid)) { s.ok.push(uid); await this.save(); } return 'ok'; }
  async out(uid) { if (this.s && (this.s.m[uid] || this.s.w[uid])) await this.remove(uid, 'left'); else await deskOf(this.env, uid).leave(await deskOf(this.env, uid).where(), 0); }

  async fetch(req) {
    const uid = +req.headers.get('X-Uid'), s = this.s; if (!s || !(s.m[uid] || s.w[uid])) return new Response('gone', { status: 410 });
    for (const ws of this.ctx.getWebSockets('u' + uid)) try { ws.close(4001, 'elsewhere'); } catch (e) {}
    const p = new WebSocketPair(); this.ctx.acceptWebSocket(p[1], ['u' + uid]); p[1].serializeAttachment({ u: uid, at: Date.now() });
    if (s.m[uid]) { s.m[uid].off = 0; await this.save(); } this.all();
    return new Response(null, { status: 101, webSocket: p[0], headers: { 'Sec-WebSocket-Protocol': 'mf' } });
  }
  live(uid) { return this.ctx.getWebSockets('u' + uid).find(w => w.readyState === 1); }
  send(uid, o) { const w = this.live(uid); if (!w) return false; try { w.send(typeof o === 'string' || o instanceof Uint8Array ? o : JSON.stringify(o)); return true; } catch (e) { return false; } }
  view(uid) {
    const s = this.s, m = s.m[uid]; if (!m) return { t: 'wait', id: s.id, host: (s.m[s.host] || {}).n };
    return { t: 'room', id: s.id, code: s.code, me: m.id, host: (s.m[s.host] || {}).id, mode: s.mode, modeAt: s.modeAt, cfg: s.cfg, c: s.c, now: Date.now(), peak: s.peak, free: this.talk(uid) === 'free', next: m.next, call: s.call.map(u => s.m[u] && s.m[u].id).filter(Boolean), end4: s.end4,
      members: Object.keys(s.m).map(u => ({ id: s.m[u].id, n: s.m[u].n, k: s.m[u].k, on: !s.m[u].off, muted: this.apart(uid, +u) || undefined })), waiting: uid === s.host ? Object.values(s.w).map(w => ({ id: w.id, n: w.n })) : [] };
  }
  all() { for (const u of [...Object.keys(this.s.m), ...Object.keys(this.s.w)]) this.send(+u, this.view(+u)); }
  /* 'free' in a break after a focus round this person finished, 'slow' while focusing or in any other break, '' while the clock stands still. */
  talk(uid) { const s = this.s, c = s.c, m = s.m[uid]; if (!m || !c.run || (s.mode === 'pomo' && Date.now() >= this.end())) return ''; return s.mode === 'pomo' && c.phase !== 'focus' && m.free === c.n ? 'free' : 'slow'; }
  apart(a, b) { const x = this.s.mute; return (x[a] || []).includes(b) || (x[b] || []).includes(a); }
  who(id) { const s = this.s; for (const u in s.m) if (s.m[u].id === id) return +u; return 0; }
  often(uid, what, n) { const k = uid + what, now = Date.now(), l = (this.rate[k] || []).filter(t => now - t < MIN); this.rate[k] = l; if (l.length >= n) return true; l.push(now); return false; }
  endCall(why) { const s = this.s; s.end4 = 0; if (!s.call.length) return; for (const u of s.call) this.send(u, { t: 'callend', why }); s.call = []; }

  /* The next phase, when the clock has run out. */
  advance(end) {
    const s = this.s, c = s.c;
    if (c.phase === 'focus') { const cyc = c.cyc + 1, long = cyc >= s.cfg.every, n = c.n + 1; for (const u in s.m) { const m = s.m[u]; if (c.len - (m.j.n === c.n ? m.j.e : 0) >= REAL) m.free = n; } s.c = { ...this.fresh(long ? 'long' : 'short', cyc, n), run: true, at: end }; }
    else { this.endCall('over'); const long = c.phase === 'long'; s.c = { ...this.fresh('focus', long ? 0 : c.cyc, c.n + 1), run: !long, at: long ? 0 : end }; }
  }
  async alarm() {
    const s = this.s; if (!s) return; const now = Date.now();
    for (let i = 0; i < 50 && s.c.run && s.mode === 'pomo' && now >= this.end(); i++) this.advance(this.end());
    if (s.end4 && now >= s.end4) { if (this.size() > 3) this.endCall('four'); else s.end4 = 0; }
    for (const u of Object.keys(s.w)) if (now >= s.w[u].at + GRACE) await this.remove(+u, 'late', true);
    for (const u of Object.keys(s.m)) if (this.s && s.m[u].off && now >= s.m[u].off + GRACE) await this.remove(+u, 'away', true);
    if (this.s) { await this.save(); this.all(); }
  }
  async remove(uid, why, quiet) {
    const s = this.s, m = s.m[uid] || s.w[uid]; if (!m) return;
    if (why === 'kicked' || why === 'no') s.ban.push(uid); if (why === 'kicked') delete s.was[uid];
    this.send(uid, { t: 'bye', why }); delete s.m[uid]; delete s.w[uid]; s.call = s.call.filter(u => u !== uid); if (s.call.length === 0) s.end4 = 0;
    for (const ws of this.ctx.getWebSockets('u' + uid)) try { ws.close(4002, why); } catch (e) {}
    await deskOf(this.env, uid).leave(s.id, m.next);
    const left = Object.keys(s.m).map(Number); if (!left.length) return this.close();
    if (s.host === uid) s.host = left.sort((a, b) => s.m[a].in - s.m[b].in)[0];
    if (!quiet) { await this.save(); this.all(); }
  }
  /* The last one left. Up to three people who studied together become friends, unless one has blocked or been removed. */
  async close() {
    const s = this.s; this.s = null;
    for (const u of Object.keys(s.w)) { this.send(+u, { t: 'bye', why: 'over' }); await deskOf(this.env, +u).leave(s.id, s.w[u].next); }
    for (const ws of this.ctx.getWebSockets()) try { ws.close(4002, 'over'); } catch (e) {}
    const db = this.env.DB, p = Object.keys(s.was).map(Number), q = (t, ...v) => db.prepare(t).bind(...v);
    await q('DELETE FROM room WHERE id=?', s.id).run();
    if (s.peak <= 3) for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      const a = p[i], b = p[j]; if ((s.mute[a] || []).includes(b) || (s.mute[b] || []).includes(a)) continue;
      const can = "NOT EXISTS(SELECT 1 FROM link WHERE s='no' AND ((a=?1 AND b=?2) OR (a=?2 AND b=?1))) AND (SELECT COUNT(*) FROM user WHERE id IN (?1,?2) AND name IS NOT NULL)=2 AND (SELECT COUNT(*) FROM link WHERE a=?1 AND s='ok')<100 AND (SELECT COUNT(*) FROM link WHERE a=?2 AND s='ok')<100";
      const r = await q(`SELECT 1 y WHERE ${can}`, a, b).first(); if (r) await db.batch([[a, b], [b, a]].map(x => q("INSERT INTO link(a,b,s) VALUES(?,?,'ok') ON CONFLICT(a,b) DO UPDATE SET s='ok' WHERE s='ask'", ...x)));
    }
    await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
  }
  async webSocketClose(ws) { try { ws.close(); } catch (e) {} const a = ws.deserializeAttachment(), s = this.s; if (!s || !a || this.live(a.u)) return; const m = s.m[a.u]; if (m) { m.off = Date.now(); s.call = s.call.filter(u => u !== a.u); await this.save(); this.all(); } }
  async webSocketError(ws) { await this.webSocketClose(ws); }

  async webSocketMessage(ws, data) {
    const s = this.s, uid = (ws.deserializeAttachment() || {}).u, m = s && s.m[uid]; if (!m) { if (s && s.w[uid] && data === '{"t":"leave"}') await this.remove(uid, 'left'); return; }
    if (typeof data !== 'string') return this.piece(uid, new Uint8Array(data));
    if (data.length > 260000) return; let o; try { o = JSON.parse(data); } catch (e) { return; } if (!o || typeof o !== 'object') return;
    const no = (msg, more) => this.send(uid, { t: 'no', i: o.i, for: o.t, msg, ...more }), host = uid === s.host, c = s.c, now = Date.now(), talk = this.talk(uid), shut = 'The room’s timer isn’t running, so chat is closed.';
    const done = async () => { await this.save(); this.all(); };
    switch (o.t) {
      case 'leave': return this.remove(uid, 'left');
      case 'clock': {
        if (!host) return no('Only the host runs the room’s timer.');
        if (o.do === 'start' && !c.run) { c.run = true; c.at = now; }
        else if (o.do === 'pause' && c.run) { if (s.mode === 'pomo' && now >= this.end()) return; c.acc += now - c.at; c.run = false; this.endCall('pause'); }
        else if (o.do === 'skip' && s.mode === 'pomo') { this.endCall('pause'); s.c = c.phase === 'focus' ? this.fresh(c.cyc + 1 >= s.cfg.every ? 'long' : 'short', c.cyc + 1, c.n + 1) : this.fresh('focus', c.phase === 'long' ? 0 : c.cyc, c.n + 1); }
        /* A break can't be started over, or it would never have to end. */
        else if (o.do === 'reset' || o.do === 'skip') { this.endCall('pause'); s.c = this.fresh('focus', c.phase === 'long' ? 0 : c.cyc, c.n + 1); }
        else return;
        return done();
      }
      case 'cfg': if (!host) return no('Only the host can change this.'); if (c.run || c.acc) return no('Finish or reset this round first.'); s.cfg = cfgOf(o.cfg); s.c = this.fresh(c.phase, c.cyc, c.n); return done();
      case 'mode': { const w = s.modeAt + COOL - now; if (!host) return no('Only the host can change this.'); if (o.mode === s.mode || !['pomo', 'watch'].includes(o.mode)) return; if (c.run || c.acc) return no('Finish or reset this round first.'); if (w > 0) return no(`You can switch again in ${Math.ceil(w / MIN)} min.`); s.mode = o.mode; s.modeAt = now; s.c = this.fresh('focus', 0, c.n + 1); return done(); }
      case 'let': { if (!host) return; for (const u in s.w) if (s.w[u].id === o.id) { if (!o.ok) await this.remove(+u, 'no', true); else { const w = s.w[u]; this.add({ id: +u, name: w.n }, w.k, w.next); if (this.live(+u)) s.m[u].off = 0; } return done(); } return; }
      case 'kick': { const u = this.who(o.id); if (!host || !u || u === uid) return; return this.remove(u, 'kicked'); }
      case 'code': { if (!host || this.often(uid, 'code', 3)) return no('Wait a minute.'); const code = newCode(); try { await this.env.DB.prepare('UPDATE room SET code=? WHERE id=?').bind(code, s.id).run(); } catch (e) { return no('Try again.'); } s.code = code; return done(); }
      case 'mute': { const u = this.who(o.id); if (!u || u === uid) return; const l = s.mute[uid] = (s.mute[uid] || []).filter(x => x !== u); if (o.on !== false) { l.push(u); if (s.call.includes(uid) && s.call.includes(u)) { s.call = s.call.filter(x => x !== uid); this.send(uid, { t: 'callend', why: 'block' }); } } return done(); }
      case 'msg': {
        if (!talk) return no(shut); if (typeof o.i !== 'string' || !/^[\w-]{8,24}$/.test(o.i) || !KINDS.has(o.kind) || typeof o.body !== 'string') return;
        const cap = talk === 'free' ? 24000 : o.kind === 'text' ? 1300 : 3200; if (o.body.length > cap) return no('That message is too long.');
        const size = o.kind === 'text' ? 0 : int(o.size, 1, BIG, 0); if (o.kind !== 'text' && (!size || o.size > BIG)) return no('Files can be up to 10 MB.');
        if (talk === 'slow') { if (now < m.next) return no('Wait a little before the next message.', { next: m.next }); m.next = now + waitFor(this.size()); } else if (this.often(uid, 'msg', 40)) return no('Slow down a little.');
        if (size) { s.att[o.i] = { u: uid, size, at: now }; const k = Object.keys(s.att); if (k.length > 200) delete s.att[k.sort((a, b) => s.att[a].at - s.att[b].at)[0]]; }
        await this.save(); const ping = new Set(Array.isArray(o.ping) ? o.ping.slice(0, 20) : []), n = this.size(), wake = [];
        for (const x in s.m) { const u = +x, t = s.m[x]; if (u === uid || this.apart(uid, u)) continue; const k = o.k && typeof o.k[t.id] === 'string' && o.k[t.id].length < 200 ? o.k[t.id] : undefined, hit = ping.has(t.id); if (!this.send(u, { t: 'msg', from: m.id, i: o.i, at: now, kind: o.kind, body: o.body, size: size || undefined, kid: String(o.kid || '').slice(0, 24), k, ping: hit || undefined }) && (n <= 3 || hit)) wake.push(u); }
        this.send(uid, { t: 'ok', i: o.i, at: now, next: talk === 'slow' ? m.next : 0 });
        for (const u of wake) if (!this.often(u, 'wake', 4)) this.ctx.waitUntil(pushTo(this.env, u, { t: 'msg', from: m.n, room: s.id })); return;
      }
      case 'react': { if (!talk) return no(shut); if (!EMO.has(o.e) || typeof o.i !== 'string' || o.i.length > 24 || this.often(uid, 'react', 20)) return; for (const x in s.m) if (+x !== uid && !this.apart(uid, +x)) this.send(+x, { t: 'react', from: m.id, i: o.i, e: o.e, on: o.on !== false }); return; }
      /* After a lost connection the others may send what this person missed, once a minute. */
      case 'sync': { if (!talk || this.often(uid, 'sync', 1) || !Number.isFinite(o.since)) return; m.sync = now; const since = Math.max(o.since, m.in, now - GRACE); for (const x in s.m) if (+x !== uid && !this.apart(uid, +x)) this.send(+x, { t: 'sync', id: m.id, since }); return; }
      case 'back': { const u = this.who(o.to), t = u && s.m[u]; if (!talk || !t || !t.sync || now - t.sync > 20000 || this.apart(uid, u) || typeof o.body !== 'string' || this.often(uid, 'back' + u, 1)) return; this.send(u, { t: 'back', from: m.id, body: o.body }); return; }
      /* Photos, voice notes and files stay with whoever sent them. Each piece is asked for and passed straight on. */
      case 'get': { const a = s.att[o.i], u = a && a.u; if (!talk) return no(shut); if (!a || !s.m[u] || this.apart(uid, u) || !Number.isInteger(o.off) || o.off < 0 || o.off >= a.size) return no('That isn’t there any more.'); if (!this.live(u)) return no('They aren’t connected right now. Try again when they are.'); this.grant[u + m.id + o.i + o.off] = now; const k = Object.keys(this.grant); if (k.length > 500) this.grant = {}; this.send(u, { t: 'get', i: o.i, to: m.id, off: o.off }); return; }
      case 'lost': { const u = this.who(o.to); if (u && !this.apart(uid, u)) this.send(u, { t: 'no', for: 'get', i: String(o.i).slice(0, 24), msg: 'That isn’t on their device any more.' }); return; }
      case 'call': {
        if (!o.on) { s.call = s.call.filter(u => u !== uid); return done(); }
        if (talk !== 'free') return no('Calls open in a break, after a focus round you finished.'); if (this.size() > 3) return no('Calls are for rooms of up to 3 people.'); if (s.call.some(u => this.apart(uid, u))) return no('You can’t join this call.');
        if (!s.call.includes(uid)) s.call.push(uid); this.send(uid, { t: 'ice', ice: await ice(this.env, Math.max(60, Math.ceil((this.end() - now) / 1000))) }); return done();
      }
      case 'sig': { const u = this.who(o.to); if (!u || !s.call.includes(uid) || !s.call.includes(u) || talk !== 'free' || typeof o.body !== 'string' || o.body.length > 16000 || this.often(uid, 'sig', 150)) return; this.send(u, { t: 'sig', from: m.id, body: o.body }); return; }
    }
  }
  /* [8 letters: for whom][22: which file, padded][4: where in it][the piece, encrypted] */
  piece(uid, b) {
    const s = this.s, txt = new TextDecoder(), to = txt.decode(b.slice(0, 8)), i = txt.decode(b.slice(8, 32)).trim(), off = new DataView(b.buffer, b.byteOffset).getUint32(32), u = this.who(to), key = uid + to + i + off;
    if (!u || b.length > CHUNK + 100 || !this.grant[key] || this.apart(uid, u)) return; delete this.grant[key];
    if (!this.talk(uid) || !this.talk(u)) return void this.send(u, { t: 'no', for: 'get', i, msg: 'The room’s timer stopped, so the download did too.' });
    const o = b.slice(); o.set(enc.encode(s.m[uid].id), 0); this.send(u, o);
  }
}
/* A direct line needs only the STUN address. The relay helps when two networks won't talk to each other. */
async function ice(env, ttl) {
  const plain = [{ urls: ['stun:stun.cloudflare.com:3478'] }]; if (!env.TURN_ID || !env.TURN_KEY) return plain;
  try { const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: 'Bearer ' + env.TURN_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: Math.min(3700, ttl) }) }); return r.ok ? (await r.json()).iceServers : plain; } catch (e) { return plain; }
}
