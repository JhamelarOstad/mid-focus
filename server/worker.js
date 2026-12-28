/* Server for Friends and "time's up" notifications. Cloudflare Worker + D1 + one small Durable Object class.
   It knows: a hash of the Google account ID, a username, friend links, and today / streak / month totals (overwritten).
   It never receives subjects, notes, sessions, names or email addresses to keep. */
import { DurableObject } from 'cloudflare:workers';

const CLIENT_ID = '852281006837-uoiju0d14f6mjd2j7nv29jda7md0htut.apps.googleusercontent.com';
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
  if (!good || body.aud !== CLIENT_ID || !['https://accounts.google.com', 'accounts.google.com'].includes(body.iss) || !(body.exp > now - 30) || !(body.iat < now + 300) || !body.sub) throw new Bad(401, 'Sign in again.');
  return sha('midfocus:' + body.sub);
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
async function push(env, endpoint) {
  const v = await vapid(env.DB), key = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = o => b64(enc.encode(JSON.stringify(o))), t = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: SITE + '/mid-focus/' });
  const jwt = t + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(t)));
  return fetch(endpoint, { method: 'POST', headers: { Authorization: `vapid t=${jwt}, k=${v.pub}`, TTL: '600', Urgency: 'high', Topic: 'bell' } });
}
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
  const yest = new Date(Date.parse(day) - DAY).toISOString().slice(0, 10);
  const { results } = await db.prepare(`SELECT l.a, l.s, o.name, o.day, o.today, o.streak, o.month FROM link l JOIN user o ON o.id = CASE WHEN l.a = ?1 THEN l.b ELSE l.a END
    WHERE (l.a = ?1 OR (l.b = ?1 AND l.s = 'ask' AND NOT EXISTS (SELECT 1 FROM link x WHERE x.a = ?1 AND x.b = l.a AND x.s = 'no'))) AND o.name IS NOT NULL`).bind(u.id).all();
  const out = { name: u.name, change: u.named ? Math.max(0, Math.ceil((u.named + 30 * DAY - Date.now()) / DAY)) : 0, friends: [], asks: [], sent: [], blocked: [] };
  for (const r of results) {
    if (r.s === 'ok') out.friends.push({ name: r.name, today: r.day >= day ? r.today : 0, streak: r.day >= yest ? r.streak : 0, month: r.day && r.day.slice(0, 7) >= day.slice(0, 7) ? r.month : 0 });
    else if (r.s === 'no') out.blocked.push(r.name);
    else (r.a === u.id ? out.sent : out.asks).push(r.name);
  }
  return out;
}
async function link(db, u, what, name) {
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
    await q("INSERT OR IGNORE INTO link(a,b,s) VALUES(?,?,'ask')", u.id, o.id).run();
  } else if (what === 'accept') { if (back !== 'ask' || out === 'no') throw new Bad(404, 'That request is gone.'); await befriend(); }
  else if (what === 'decline') await q("DELETE FROM link WHERE a=? AND b=? AND s='ask'", o.id, u.id).run();
  else if (what === 'cancel') await q("DELETE FROM link WHERE a=? AND b=? AND s='ask'", u.id, o.id).run();
  else if (what === 'remove') await q("DELETE FROM link WHERE ((a=?1 AND b=?2) OR (a=?2 AND b=?1)) AND s='ok'", u.id, o.id).run();
  else if (what === 'block') await db.batch([q("DELETE FROM link WHERE a=? AND b=? AND s='ok'", o.id, u.id), q("INSERT INTO link(a,b,s) VALUES(?,?,'no') ON CONFLICT(a,b) DO UPDATE SET s='no'", u.id, o.id)]);
  else if (what === 'unblock') { if (out === 'no') await db.batch([q("DELETE FROM link WHERE a=? AND b=? AND s='no'", u.id, o.id), q("DELETE FROM link WHERE a=? AND b=? AND s='ask'", o.id, u.id)]); }
  else throw new Bad(400, 'Unknown action.');
}

async function route(req, env, path) {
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
  await setup(db);
  if (path === '/login' && req.method === 'POST') {
    await limit(ip); const gid = await googleId(env, b.credential);
    await db.prepare('INSERT OR IGNORE INTO user(gid) VALUES(?)').bind(gid).run();
    const u = await db.prepare('SELECT id, name FROM user WHERE gid=?').bind(gid).first(), token = b64(crypto.getRandomValues(new Uint8Array(32)));
    await db.batch([db.prepare('INSERT INTO login(hash,uid,seen) VALUES(?,?,?)').bind(await sha(token), u.id, Math.floor(Date.now() / DAY)), db.prepare('DELETE FROM login WHERE uid=? AND hash NOT IN (SELECT hash FROM login WHERE uid=? ORDER BY seen DESC, rowid DESC LIMIT 10)').bind(u.id, u.id)]);
    return { token, name: u.name };
  }
  const t = (req.headers.get('Authorization') || '').replace(/^Bearer /, ''); if (!t || t.length > 100) throw new Bad(401, 'Sign in again.');
  const hash = await sha(t), today = Math.floor(Date.now() / DAY), u = await db.prepare('SELECT u.id, u.name, u.named, l.seen FROM login l JOIN user u ON u.id=l.uid WHERE l.hash=?').bind(hash).first();
  if (!u || today - u.seen > 180) throw new Bad(401, 'Sign in again.');
  await limit('u' + u.id);
  if (today - u.seen > 6) await db.prepare('UPDATE login SET seen=? WHERE hash=?').bind(today, hash).run();
  if (req.method === 'GET' && path === '/me') return mine(db, u, new URL(req.url).searchParams.get('day'));
  if (req.method === 'DELETE' && path === '/me') { await db.batch(['DELETE FROM link WHERE a=?1 OR b=?1', 'DELETE FROM login WHERE uid=?1', 'DELETE FROM user WHERE id=?1'].map(q => db.prepare(q).bind(u.id))); return {}; }
  if (req.method !== 'POST') throw new Bad(404, 'Not found.');
  if (path === '/logout') { await db.prepare('DELETE FROM login WHERE hash=?').bind(hash).run(); return {}; }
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
  if (path === '/friend') { await link(db, u, b.do, b.name); return mine(db, u, b.day); }
  throw new Bad(404, 'Not found.');
}
export default {
  async fetch(req, env) {
    const o = req.headers.get('Origin'), ok = o === SITE || (env.DEV_ORIGIN && o === env.DEV_ORIGIN);
    const h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff', ...(ok ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Max-Age': '86400' } : {}) };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    try { return new Response(JSON.stringify(await route(req, env, new URL(req.url).pathname)), { headers: h }); }
    catch (e) { if (!(e instanceof Bad)) console.error(e && e.stack); return new Response(JSON.stringify({ error: e instanceof Bad ? e.message : 'Something went wrong. Try again.' }), { status: e instanceof Bad ? e.code : 500, headers: h }); }
  }
};
