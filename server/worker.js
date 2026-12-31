/* Server for Friends and "time's up" notifications. Cloudflare Worker + D1 + one small Durable Object class.
   It knows: a hash of the Google account ID, a username, friend links, and today / streak / month totals (overwritten).
   It never receives subjects, notes, sessions, names or email addresses to keep.
   The Android apps' Google sign-in passes through here (see "app sign-in" below) and is not stored. */
import { DurableObject } from 'cloudflare:workers';
import { Desk, Room, deskOf, isCode as isRoomCode, isRoom, newCode, newId, roomOf, tell, useVapid } from './rooms.js';
export { Desk, Room };

const CLIENT_ID = '852281006837-uoiju0d14f6mjd2j7nv29jda7md0htut.apps.googleusercontent.com';
/* The client the Android phone and TV apps sign in with. Its secret is the Worker secret GOOGLE_CLIENT_SECRET. */
const APP_CLIENT = '852281006837-m7ndfs8jf879t8svtof2nf0ujrvbasn0.apps.googleusercontent.com';
const SITE = 'https://jhamelarostad.github.io', DAY = 864e5, MAX_FRIENDS = 100, MAX_ASKS = 50;
const PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sha = async s => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));
class Bad extends Error { constructor(code, msg) { super(msg); this.code = code; } }

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS user(id INTEGER PRIMARY KEY, gid TEXT UNIQUE NOT NULL, name TEXT UNIQUE, named INTEGER NOT NULL DEFAULT 0, day TEXT, today INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, month INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS login(hash TEXT PRIMARY KEY, uid INTEGER NOT NULL, seen INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS login_uid ON login(uid)',
  "CREATE TABLE IF NOT EXISTS link(a INTEGER NOT NULL, b INTEGER NOT NULL, s TEXT NOT NULL, PRIMARY KEY(a, b)) WITHOUT ROWID", /* s: ask (a asked b), ok (friends, stored both ways), no (a blocked b) */
  'CREATE INDEX IF NOT EXISTS link_b ON link(b)',
  'CREATE TABLE IF NOT EXISTS slot(k TEXT PRIMARY KEY, n INTEGER NOT NULL, list TEXT NOT NULL, code TEXT, at INTEGER NOT NULL)', /* a TV waiting for its sign-in; useless after 10 minutes, or once collected */
  'CREATE TABLE IF NOT EXISTS room(id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, at INTEGER NOT NULL)', /* gone when the last person leaves */
  'CREATE TABLE IF NOT EXISTS push(hash TEXT PRIMARY KEY, uid INTEGER NOT NULL, kind TEXT NOT NULL, addr TEXT NOT NULL, p256 TEXT, auth TEXT)', /* one per signed-in device, gone with the sign-in */
  'CREATE INDEX IF NOT EXISTS push_uid ON push(uid)',
  'CREATE TABLE IF NOT EXISTS nope(a INTEGER NOT NULL, b INTEGER NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(a, b)) WITHOUT ROWID', /* how often b turned down a's invites */
  'CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL)'
];
let made = null;
const setup = db => made || (made = db.batch(SCHEMA.map(q => db.prepare(q))).catch(e => { made = null; throw e; }));

/* ---- names ---- */
const RESERVED = new Set('admin administrator root system support help helper moderator mod official staff team midfocus mid_focus mid.focus mehfocus meh_focus focus google cloudflare anonymous null undefined me you everyone nobody deleted'.split(' '));
const RUDE = ['fuck', 'fuk', 'shit', 'bitch', 'cunt', 'nigg', 'faggot', 'whore', 'slut', 'rapist', 'porn', 'pussy', 'penis', 'dildo', 'hitler', 'nazi', 'khanki', 'khanir', 'magir', 'maagi', 'chodna', 'chudi', 'chuda', 'choda', 'madarchod', 'bokachoda', 'shuorer', 'shuyorer', 'bainchod', 'banchod', 'lawra', 'randi'];
function checkName(v) {
  const n = String(v || '').trim().toLowerCase();
  if (!/^[a-z0-9_.]{3,20}$/.test(n)) throw new Bad(400, 'Use 3 to 20 letters, numbers, _ or .');
  if (/^\.|\.$|\.\./.test(n)) throw new Bad(400, 'Dots can’t be at the ends or side by side.');
  const flat = n.replace(/[_.]/g, '').replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't');
  if (RESERVED.has(n) || RUDE.some(w => flat.includes(w))) throw new Bad(400, 'That name isn’t available.');
  return n;
}

/* ---- Google sign-in: check the signed ID token, keep only a hash of the account ID ---- */
let keys = { at: 0, list: [] };
async function googleId(env, jwt) {
  const p = String(jwt || '').split('.'); if (p.length !== 3 || jwt.length > 4096) throw new Bad(401, 'Sign in again.');
  let head, body; try { head = JSON.parse(new TextDecoder().decode(unb64(p[0]))); body = JSON.parse(new TextDecoder().decode(unb64(p[1]))); } catch (e) { throw new Bad(401, 'Sign in again.'); }
  if (head.alg !== 'RS256') throw new Bad(401, 'Sign in again.');
  let k = keys.list.find(x => x.kid === head.kid);
  if ((!k && Date.now() - keys.at > 60000) || Date.now() - keys.at > 6 * 36e5) { const r = await fetch(env.JWKS_URL || 'https://www.googleapis.com/oauth2/v3/certs'); if (!r.ok) throw new Bad(503, 'Google didn’t answer. Try again.'); keys = { at: Date.now(), list: (await r.json()).keys }; k = keys.list.find(x => x.kid === head.kid); }
  if (!k) throw new Bad(401, 'Sign in again.');
  const key = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const good = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64(p[2]), enc.encode(p[0] + '.' + p[1])), now = Date.now() / 1000;
  if (!good || ![CLIENT_ID, APP_CLIENT].includes(body.aud) || !body.aud || !['https://accounts.google.com', 'accounts.google.com'].includes(body.iss) || !(body.exp > now - 30) || !(body.iat < now + 300) || !body.sub) throw new Bad(401, 'Sign in again.');
  return sha('midfocus:' + body.sub);
}

/* ---- app sign-in ----
   The app makes a secret (verifier); its SHA-256 is the key k, which is all that the link or QR code carries.
   Phone: Google's one-time code goes from signin.html straight back to the app, which swaps it here (/app/swap).
   TV: /app/start opens a slot under k and gives the TV a number. signin.html must send that number with the code (one try), and only
   the app that knows the verifier can collect it. Google checks the verifier too.
   Tokens go straight back to the app: nothing here may store or log them. */
const SLOT_MS = 6e5, isHash = v => typeof v === 'string' && /^[\w-]{43}$/.test(v), isCode = v => typeof v === 'string' && /^[\x21-\x7e]{10,600}$/.test(v);
async function google(env, o) {
  if (!APP_CLIENT || !env.GOOGLE_CLIENT_SECRET) throw new Bad(503, 'Google sign-in for the app isn’t set up yet.');
  let r, j; try { r = await fetch(env.TOKEN_URL || 'https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: APP_CLIENT, client_secret: env.GOOGLE_CLIENT_SECRET, ...o }) }); j = await r.json(); } catch (e) { throw new Bad(503, 'Google didn’t answer. Try again.'); }
  if (!r.ok) throw j.error === 'invalid_grant' ? new Bad(401, 'Sign in again.') : new Bad(503, 'Google didn’t accept the sign-in. Try again.');
  return { access_token: j.access_token, id_token: j.id_token, refresh_token: j.refresh_token, expires_in: j.expires_in, scope: j.scope };
}
const swap = (env, code, verifier) => google(env, { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: SITE + '/mid-focus/signin.html' });
async function appSignIn(env, db, path, b) {
  const bad = new Bad(400, 'Bad request.');
  if (path === '/app/renew') { if (typeof b.refresh_token !== 'string' || !b.refresh_token || b.refresh_token.length > 600) throw bad; return google(env, { grant_type: 'refresh_token', refresh_token: b.refresh_token }); }
  if (path === '/app/swap') { if (!isHash(b.verifier) || !isCode(b.code)) throw bad; return swap(env, b.code, b.verifier); }
  await setup(db); const old = Date.now() - SLOT_MS, q = (s, ...v) => db.prepare(s).bind(...v), gone = new Bad(410, 'This sign-in ran out. Start again on your TV.');
  if (path === '/app/start') {
    if (!isHash(b.verifier)) throw bad;
    const four = new Set(); while (four.size < 4) four.add(10 + crypto.getRandomValues(new Uint8Array(1))[0] % 90);
    const list = [...four], n = list[crypto.getRandomValues(new Uint8Array(1))[0] % 4];
    await db.batch([q('DELETE FROM slot WHERE at < ?', old), q('INSERT OR IGNORE INTO slot(k, n, list, at) VALUES(?,?,?,?)', await sha(b.verifier), n, list.join(), Date.now())]).then(r => { if (!r[1].meta.changes) throw bad; }); return { n };
  }
  if (path === '/app/numbers') { const r = isHash(b.k) && await q('SELECT list FROM slot WHERE k=? AND code IS NULL AND at > ?', b.k, old).first(); if (!r) throw gone; return { list: r.list.split(',').map(Number) }; }
  if (path === '/app/code') {
    if (!isHash(b.k) || !(b.code === '' || (isCode(b.code) && Number.isInteger(b.n)))) throw bad;
    /* one try: a wrong number closes the slot, which the TV sees as cancelled */
    const r = await q("UPDATE slot SET code = CASE WHEN n = ?2 THEN ?3 ELSE '' END WHERE k = ?1 AND code IS NULL AND at > ?4 RETURNING code", b.k, b.code ? b.n : 0, b.code, old).first();
    if (!r) throw gone; if (b.code && !r.code) throw new Bad(403, 'That wasn’t the number on your TV, so nothing was signed in.'); return {};
  }
  if (path === '/app/token') {
    if (!isHash(b.verifier)) throw bad; const k = await sha(b.verifier);
    const r = await q('DELETE FROM slot WHERE k=? AND (code IS NOT NULL OR at < ?) RETURNING code, at', k, old).first();
    if (!r) { if (await q('SELECT 1 FROM slot WHERE k=?', k).first()) return { wait: true }; throw gone; }
    if (r.at < old) throw gone; return r.code ? swap(env, r.code, b.verifier) : { denied: true };
  }
  throw new Bad(404, 'Not found.');
}

/* ---- web push without content ---- */
async function vapid(db) {
  let r = await db.prepare("SELECT v FROM kv WHERE k='vapid'").first();
  if (!r) {
    const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const v = JSON.stringify({ pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), jwk: await crypto.subtle.exportKey('jwk', p.privateKey) });
    await db.prepare("INSERT OR IGNORE INTO kv(k,v) VALUES('vapid',?)").bind(v).run(); r = await db.prepare("SELECT v FROM kv WHERE k='vapid'").first();
  }
  return JSON.parse(r.v);
}
async function vapidHead(env, endpoint) {
  const v = await vapid(env.DB), key = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = o => b64(enc.encode(JSON.stringify(o))), t = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: SITE + '/mid-focus/' });
  const jwt = t + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(t)));
  return { Authorization: `vapid t=${jwt}, k=${v.pub}` };
}
useVapid(vapidHead);
const push = async (env, endpoint) => fetch(endpoint, { method: 'POST', headers: { ...await vapidHead(env, endpoint), TTL: '600', Urgency: 'high', Topic: 'bell' } });
/* One per device that asked for notifications. Holds the push address and end time only until it rings. */
export class Bell extends DurableObject {
  async set(endpoint, at) { await this.ctx.storage.put('e', endpoint); await this.ctx.storage.setAlarm(at); }
  async clear() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async alarm(info) {
    const e = await this.ctx.storage.get('e'); if (!e) return;
    const r = await push(this.env, e).catch(() => null);
    if ((!r || r.status >= 500) && (!info || info.retryCount < 2)) throw new Error('push service busy');
    await this.ctx.storage.deleteAll();
  }
}

/* ---- friends ---- */
const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Math.abs(Date.parse(v) - Date.now()) < 2 * DAY;
const num = (v, hi) => Number.isInteger(v) && v >= 0 && v <= hi ? v : (() => { throw new Bad(400, 'Bad numbers.'); })();
async function mine(db, u, day) {
  if (!isDay(day)) throw new Bad(400, 'Check your device’s date.');
  /* A streak stands until a whole day is missed, and one more day for the weekly day off, which the server doesn't know about. */
  const since = new Date(Date.parse(day) - 2 * DAY).toISOString().slice(0, 10);
  const { results } = await db.prepare(`SELECT l.a, l.s, o.gid, o.name, o.day, o.today, o.streak, o.month FROM link l JOIN user o ON o.id = CASE WHEN l.a = ?1 THEN l.b ELSE l.a END
    WHERE (l.a = ?1 OR (l.b = ?1 AND l.s = 'ask' AND NOT EXISTS (SELECT 1 FROM link x WHERE x.a = ?1 AND x.b = l.a AND x.s = 'no'))) AND o.name IS NOT NULL`).bind(u.id).all();
  const out = { name: u.name, change: u.named ? Math.max(0, Math.ceil((u.named + 30 * DAY - Date.now()) / DAY)) : 0, friends: [], asks: [], sent: [], blocked: [] };
  for (const r of results) {
    if (r.s === 'ok') out.friends.push({ /* the same for this viewer whatever username the friend takes, and useless to anyone else: nicknames hang on it */ id: (await sha('friend:' + u.gid + ':' + r.gid)).slice(0, 22), name: r.name, today: r.day >= day ? r.today : 0, streak: r.day >= since ? r.streak : 0, month: r.day && r.day.slice(0, 7) >= day.slice(0, 7) ? r.month : 0 });
    else if (r.s === 'no') out.blocked.push(r.name);
    else (r.a === u.id ? out.sent : out.asks).push(r.name);
  }
  return out;
}
async function link(db, u, what, name, asked) {
  if (!u.name) throw new Bad(400, 'Pick a username first.');
  const n = String(name || '').trim().toLowerCase().replace(/^@/, ''), o = /^[a-z0-9_.]{3,20}$/.test(n) && await db.prepare('SELECT id, name FROM user WHERE name = ?').bind(n).first();
  if (!o) throw new Bad(404, 'Nobody has that username.');
  if (o.id === u.id) throw new Bad(400, 'That’s you.');
  const q = (s, ...v) => db.prepare(s).bind(...v), row = async (a, b) => ((await q('SELECT s FROM link WHERE a=? AND b=?', a, b).first()) || {}).s;
  const out = await row(u.id, o.id), back = await row(o.id, u.id);
  const befriend = async () => {
    const c = await q("SELECT (SELECT COUNT(*) FROM link WHERE a=?1 AND s='ok') x, (SELECT COUNT(*) FROM link WHERE a=?2 AND s='ok') y", u.id, o.id).first();
    if (c.x >= MAX_FRIENDS || c.y >= MAX_FRIENDS) throw new Bad(400, 'One of you has reached 100 friends.');
    /* only while the request is still there, so a cancelled one can't be accepted */
    await db.batch([q("INSERT INTO link(a,b,s) SELECT ?1,?2,'ok' WHERE EXISTS(SELECT 1 FROM link WHERE a=?2 AND b=?1 AND s='ask') ON CONFLICT(a,b) DO UPDATE SET s='ok'", u.id, o.id), q("UPDATE link SET s='ok' WHERE a=?2 AND b=?1 AND s='ask'", u.id, o.id)]);
  };
  if (what === 'add') {
    if (out === 'ok') throw new Bad(400, 'You’re already friends.');
    if (out === 'no') throw new Bad(400, 'You blocked them. Unblock them first.');
    if (out === 'ask') return;
    if (back === 'ask') return befriend();
    const c = await q("SELECT COUNT(*) n FROM link WHERE a=? AND s='ask'", u.id).first(); if (c.n >= MAX_ASKS) throw new Bad(400, 'Too many requests are waiting. Cancel some first.');
    /* If they blocked this person, it looks like any request that is never answered. */
    await q("INSERT OR IGNORE INTO link(a,b,s) VALUES(?,?,'ask')", u.id, o.id).run(); if (back !== 'no') asked(o.id);
  } else if (what === 'accept') { if (back !== 'ask' || out === 'no') throw new Bad(404, 'That request is gone.'); await befriend(); }
  else if (what === 'decline') await q("DELETE FROM link WHERE a=? AND b=? AND s='ask'", o.id, u.id).run();
  else if (what === 'cancel') await q("DELETE FROM link WHERE a=? AND b=? AND s='ask'", u.id, o.id).run();
  else if (what === 'remove') await q("DELETE FROM link WHERE ((a=?1 AND b=?2) OR (a=?2 AND b=?1)) AND s='ok'", u.id, o.id).run();
  else if (what === 'block') await db.batch([q("DELETE FROM link WHERE a=? AND b=? AND s='ok'", o.id, u.id), q("INSERT INTO link(a,b,s) VALUES(?,?,'no') ON CONFLICT(a,b) DO UPDATE SET s='no'", u.id, o.id)]);
  else if (what === 'unblock') { if (out === 'no') await db.batch([q("DELETE FROM link WHERE a=? AND b=? AND s='no'", u.id, o.id), q("DELETE FROM link WHERE a=? AND b=? AND s='ask'", o.id, u.id)]); }
  else throw new Bad(400, 'Unknown action.');
}

/* ---- study together ---- */
const linked = async (db, a, b) => { const { results } = await db.prepare('SELECT a, s FROM link WHERE (a=?1 AND b=?2) OR (a=?2 AND b=?1)').bind(a, b).all(); return { ok: results.some(r => r.s === 'ok'), no: results.some(r => r.s === 'no') }; };
const roomSaid = r => { if (r.busy) throw new Bad(409, 'You’re already in a room. Leave that one first.'); if (r.gone) throw new Bad(404, 'That room isn’t there.'); if (r.error) throw new Bad(400, r.error); return r; };
async function rooms(env, db, u, path, b) {
  if (!u.name) throw new Bad(400, 'Pick a username first.');
  const desk = deskOf(env, u.id), at = await desk.where();
  if (path === '/room/new') {
    const id = newId(); for (let i = 0; ; i++) { const code = newCode(); if (!(await db.prepare('INSERT OR IGNORE INTO room(id,code,at) VALUES(?,?,?)').bind(id, code, Date.now()).run()).meta.changes) { if (i > 5) throw new Bad(503, 'Try again.'); continue; }
      const r = await roomOf(env, id).make(id, code, { id: u.id, name: u.name }, b.mode, b.cfg, b.key); if (!r.id) await db.prepare('DELETE FROM room WHERE id=?').bind(id).run(); return roomSaid(r); }
  }
  if (path === '/room/join') {
    if (!await desk.guess(false)) throw new Bad(429, 'Too many wrong codes. Wait 10 minutes.');
    const code = String(b.code || '').toUpperCase(), row = isRoom(b.room) ? await db.prepare('SELECT id FROM room WHERE id=?').bind(b.room).first() : isRoomCode(code) ? await db.prepare('SELECT id FROM room WHERE code=?').bind(code).first() : null;
    const o = row && roomOf(env, row.id), host = o ? await o.host() : 0; if (!host) { await desk.guess(true); throw new Bad(404, 'No room has that code.'); }
    const l = host === u.id ? { ok: true } : await linked(db, host, u.id), r = await o.knock({ id: u.id, name: u.name }, b.key, l.ok, l.no); if (r.gone) { await desk.guess(true); throw new Bad(404, 'No room has that code.'); }
    if (r.id) await desk.answer(r.id); return roomSaid(r);
  }
  if (path === '/room/leave') { if (at) await roomOf(env, at).out(u.id); return {}; }
  if (path === '/room/no') { if (!isRoom(b.room)) throw new Bad(400, 'Bad request.'); const by = await desk.answer(b.room), now = Date.now(); if (by) await db.prepare('INSERT INTO nope(a,b,n,at) VALUES(?1,?2,1,?3) ON CONFLICT(a,b) DO UPDATE SET n = CASE WHEN ?3 - at > 1800000 THEN 1 ELSE n + 1 END, at = ?3').bind(by, u.id, now).run(); return {}; }
  if (path === '/room/invite') {
    if (!at) throw new Bad(400, 'Start a room first.');
    const o = await db.prepare("SELECT o.id, o.name FROM user o JOIN link l ON l.a=? AND l.b=o.id AND l.s='ok' WHERE o.name=?").bind(u.id, String(b.name || '').toLowerCase()).first(); if (!o) throw new Bad(404, 'You can invite your friends only.');
    const no = await db.prepare('SELECT n, at FROM nope WHERE a=? AND b=?').bind(u.id, o.id).first(), left = no && no.n >= 3 ? no.at + 18e5 - Date.now() : 0; if (left > 0) throw new Bad(429, `They said no three times. You can invite them again in ${Math.ceil(left / 6e4)} min.`);
    const s = await roomOf(env, at).invited(u.id, o.id); if (s === 'in') throw new Bad(400, 'They’re already here.'); if (s !== 'ok') throw new Bad(400, 'They can’t join this room.');
    if (!await deskOf(env, o.id).invite({ uid: u.id, from: u.name, room: at, at: Date.now() })) throw new Bad(400, 'They have your invite already.');
    await tell(env, o.id, { t: 'invite', from: u.name, room: at }); return {};
  }
  throw new Bad(404, 'Not found.');
}

async function route(req, env, path, ctx) {
  const db = env.DB, limit = async k => { if (env.RL && !(await env.RL.limit({ key: k })).success) throw new Bad(429, 'Too fast. Wait a minute.'); };
  const ip = 'ip' + (req.headers.get('CF-Connecting-IP') || '');
  if (req.method === 'GET' && path === '/key') { await setup(db); return { key: (await vapid(db)).pub }; }
  let b = {};
  if (req.method === 'POST') { const t = await req.text(); if (t.length > 6000) throw new Bad(413, 'Too big.'); try { b = JSON.parse(t); } catch (e) { throw new Bad(400, 'Bad request.'); } if (!b || typeof b !== 'object') throw new Bad(400, 'Bad request.'); }
  if (path === '/bell' && req.method === 'POST') {
    await limit(ip); if (typeof b.id !== 'string' || !/^[\w-]{20,64}$/.test(b.id)) throw new Bad(400, 'Bad request.');
    const o = env.BELL.get(env.BELL.idFromName(b.id));
    if (!b.at) { await o.clear(); return {}; }
    let u; try { u = new URL(b.to); } catch (e) { throw new Bad(400, 'Bad address.'); }
    if (u.protocol !== 'https:' || u.port || u.username || !PUSH_HOSTS.test(u.hostname) || b.to.length > 1500) throw new Bad(400, 'This browser’s notifications aren’t supported.');
    if (!Number.isFinite(b.at) || b.at < Date.now() - 5000 || b.at > Date.now() + 4 * 36e5) throw new Bad(400, 'Bad time.');
    await o.set(u.href, b.at); return {};
  }
  if (path.startsWith('/app/') && req.method === 'POST') { await limit(ip); return appSignIn(env, db, path, b); }
  await setup(db);
  if (path === '/login' && req.method === 'POST') {
    await limit(ip); const gid = await googleId(env, b.credential);
    await db.prepare('INSERT OR IGNORE INTO user(gid) VALUES(?)').bind(gid).run();
    const u = await db.prepare('SELECT id, name FROM user WHERE gid=?').bind(gid).first(), token = b64(crypto.getRandomValues(new Uint8Array(32)));
    await db.batch([db.prepare('INSERT INTO login(hash,uid,seen) VALUES(?,?,?)').bind(await sha(token), u.id, Math.floor(Date.now() / DAY)), db.prepare('DELETE FROM login WHERE uid=? AND hash NOT IN (SELECT hash FROM login WHERE uid=? ORDER BY seen DESC, rowid DESC LIMIT 10)').bind(u.id, u.id)]);
    return { token, name: u.name };
  }
  const live = req.headers.get('Upgrade') === 'websocket' && ['/live', '/room/live'].includes(path);
  /* A browser can't add headers to a live line, so the sign-in key comes as its second protocol. */
  const t = live ? ((req.headers.get('Sec-WebSocket-Protocol') || '').split(',')[1] || '').trim() : (req.headers.get('Authorization') || '').replace(/^Bearer /, ''); if (!t || t.length > 100) throw new Bad(401, 'Sign in again.');
  const hash = await sha(t), today = Math.floor(Date.now() / DAY), u = await db.prepare('SELECT u.id, u.gid, u.name, u.named, l.seen FROM login l JOIN user u ON u.id=l.uid WHERE l.hash=?').bind(hash).first();
  if (!u || today - u.seen > 180) throw new Bad(401, 'Sign in again.');
  await limit('u' + u.id);
  if (today - u.seen > 6) await db.prepare('UPDATE login SET seen=? WHERE hash=?').bind(today, hash).run();
  if (live) { const o = req.headers.get('Origin'); if (o !== SITE && !(env.DEV_ORIGIN && o === env.DEV_ORIGIN)) throw new Bad(403, 'Not from here.'); const at = path === '/live' ? '' : await deskOf(env, u.id).where(); if (path !== '/live' && !at) throw new Bad(410, 'That room is over.'); const h = new Headers(req.headers); h.set('X-Uid', String(u.id)); return (at ? roomOf(env, at) : deskOf(env, u.id)).fetch(new Request(req.url, { headers: h })); }
  if (req.method === 'GET' && path === '/me') return mine(db, u, new URL(req.url).searchParams.get('day'));
  if (req.method === 'DELETE' && path === '/me') { const at = await deskOf(env, u.id).where(); if (at) await roomOf(env, at).out(u.id); await db.batch(['DELETE FROM link WHERE a=?1 OR b=?1', 'DELETE FROM push WHERE uid=?1', 'DELETE FROM nope WHERE a=?1 OR b=?1', 'DELETE FROM login WHERE uid=?1', 'DELETE FROM user WHERE id=?1'].map(q => db.prepare(q).bind(u.id))); return {}; }
  if (req.method !== 'POST') throw new Bad(404, 'Not found.');
  if (path === '/logout') { await db.prepare('DELETE FROM push WHERE hash=?').bind(hash).run(); await db.prepare('DELETE FROM login WHERE hash=?').bind(hash).run(); return {}; }
  if (path === '/name') {
    const n = checkName(b.name); if (n === u.name) return { name: n };
    if (u.name && Date.now() - u.named < 30 * DAY) throw new Bad(400, 'You can change your name once every 30 days.');
    try { await db.prepare('UPDATE user SET name=?, named=? WHERE id=?').bind(n, Date.now(), u.id).run(); } catch (e) { if (/UNIQUE/.test(String(e))) throw new Bad(409, 'That name is taken.'); throw e; }
    return { name: n };
  }
  if (path === '/stats') {
    if (!isDay(b.day)) throw new Bad(400, 'Check your device’s date.');
    await db.prepare('UPDATE user SET day=?, today=?, streak=?, month=? WHERE id=?').bind(b.day, num(b.today, 1500), num(b.streak, 20000), num(b.month, 46500), u.id).run(); return {};
  }
  if (path === '/push') {
    if (!b.to) { await db.prepare('DELETE FROM push WHERE hash=?').bind(hash).run(); return {}; }
    if (typeof b.to !== 'string' || b.to.length > 1500) throw new Bad(400, 'Bad address.');
    if (b.kind === 'web') { let a; try { a = new URL(b.to); } catch (e) { throw new Bad(400, 'Bad address.'); } if (a.protocol !== 'https:' || a.port || a.username || !PUSH_HOSTS.test(a.hostname) || !/^[\w-]{87}$/.test(b.p256) || !/^[\w-]{22}$/.test(b.auth)) throw new Bad(400, 'This browser’s notifications aren’t supported.'); }
    else if (b.kind !== 'fcm' || !/^[\w:-]{50,1000}$/.test(b.to)) throw new Bad(400, 'Bad address.');
    await db.batch([db.prepare('DELETE FROM push WHERE addr=?').bind(b.to), db.prepare('INSERT OR REPLACE INTO push(hash,uid,kind,addr,p256,auth) VALUES(?,?,?,?,?,?)').bind(hash, u.id, b.kind, b.to, b.kind === 'web' ? b.p256 : null, b.kind === 'web' ? b.auth : null), db.prepare('DELETE FROM push WHERE uid=? AND hash NOT IN (SELECT hash FROM login)').bind(u.id)]); return {};
  }
  if (path.startsWith('/room/')) return rooms(env, db, u, path, b);
  if (path === '/friend') { await link(db, u, b.do, b.name, id => ctx.waitUntil(tell(env, id, { t: 'ask', from: u.name }))); return mine(db, u, b.day); }
  throw new Bad(404, 'Not found.');
}
export default {
  async fetch(req, env, ctx) {
    const o = req.headers.get('Origin'), ok = o === SITE || (env.DEV_ORIGIN && o === env.DEV_ORIGIN);
    const h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff', ...(ok ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Max-Age': '86400' } : {}) };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    try { const r = await route(req, env, new URL(req.url).pathname, ctx); return r instanceof Response ? r : new Response(JSON.stringify(r), { headers: h }); }
    catch (e) { if (!(e instanceof Bad)) console.error(e && e.stack); return new Response(JSON.stringify({ error: e instanceof Bad ? e.message : 'Something went wrong. Try again.' }), { status: e instanceof Bad ? e.code : 500, headers: h }); }
  }
};
