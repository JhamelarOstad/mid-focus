/* Asks core.js (web app) and Core.java (Meh Focus) the same random questions. node parity.js <classpath> */
'use strict';
const { spawnSync } = require('child_process'), path = require('path'), C = require(path.join(__dirname, '../../../core.js'));
let seed = 7; const R = n => (seed = (seed * 1103515245 + 12345) % 2147483648, Math.floor(seed / 2147483648 * n)), pick = a => a[R(a.length)];
const now = new Date(2026, 11, 29, 15, 20).getTime(), DAY = 864e5, IDS = Array.from({ length: 40 }, (_, i) => 'x' + i.toString(36) + '-' + i % 3), names = ['Physics', 'physics', 'রসায়ন', 'Higher Math', ' ICT ', 'É"\\/x', 'tab\tq', '😀 fun', 'bad\ud800end', '', '\u00a0Bio\u2003'];
const u = () => R(4) ? { u: now - R(500) * DAY / 3 + R(3) * 1e9 * 0 } : R(3) ? {} : { u: pick([now + 9 * DAY, -5, 'x', null]) };
const db = () => {
  const o = { app: 'midfocus', v: 1, sessions: [], subjects: [], exams: [], notes: {}, gone: {}, nu: {} };
  for (let i = R(30); i--;) { const s = now - R(60 * 864e5 / 6e4) * 6e4 + R(5) * 137; o.sessions.push(Object.assign({ id: pick(IDS), sid: pick(IDS), s, e: s + R(200) * 6e4 + (R(20) ? 0 : 9 * DAY), sub: pick(IDS.concat('', 'bad id!')) }, u())); }
  for (let i = R(8); i--;) o.subjects.push(Object.assign({ id: pick(IDS), name: pick(names), color: pick(['#7C3AED', '#abcdef', 'red']) }, R(4) ? {} : { gone: pick([1, 0, true]) }, u()));
  for (let i = R(5); i--;) o.exams.push(Object.assign({ id: pick(IDS), name: pick(names), day: pick(['2027-02-29', '2027-03-01', '2026-12-31', 'x']) }, u()));
  for (let i = R(8); i--;) { const k = pick(IDS); o.notes[k] = pick(names); if (R(2)) o.nu[k] = now - R(600) * DAY; } for (let i = R(10); i--;) o.gone[pick(IDS)] = now - R(500) * DAY; return o;
};
const qs = Array.from({ length: 4000 }, () => ({ now, a: db(), b: db(), ws: R(7), off: R(5) - 4, ms: R(3) ? R(2e7) : R(5000) }));
const plain = d => { const o = Object.assign({ app: 'midfocus', v: 1 }, d, { settings: null, setAt: 0 }); delete o.map; return C.canon(o); };
const want = qs.map(q => {
  const x = C.clean(q.a, now), y = C.clean(q.b, now), again = () => [C.clean(q.a, now), C.clean(q.b, now)], d = C.buildDays(x.sessions), t = C.dayKey(now);
  const r = [plain(x), plain(y), plain(C.syncMerge(...again(), now)), plain(C.syncMerge(...again().reverse(), now)), Object.keys(d).sort().map(k => k + '=' + d[k].t + ',').join(''), [C.streak(d, t), C.bestStreak(d), C.weekKeys(t, q.ws, q.off), C.dur(q.ms), C.clock(q.ms, true), C.clock(q.ms, false)].join(' '), C.canon(q.a)];
  const had = x.notes, m = Object.assign({}, x, C.merge(x, y)); for (const i of [...m.sessions, ...m.exams, ...m.subjects]) if (m.gone[i.id]) { delete m.gone[i.id]; i.u = now; } for (const k in m.notes) if (!had[k]) m.nu[k] = now; r.push(plain(m)); return r;
});
const p = spawnSync('java', ['-Dfile.encoding=UTF-8', '-cp', process.argv[2], 'io.github.jhamelarostad.mehfocus.CoreTest'], { input: qs.map(q => JSON.stringify(q)).join('\n') + '\n', encoding: 'utf8', maxBuffer: 1 << 30 });
if (p.status) { console.error(p.stderr.slice(0, 3000)); process.exit(1); }
const got = p.stdout.trim().split('\n').map(JSON.parse), what = ['clean a', 'clean b', 'sync', 'sync other way', 'days', 'numbers', 'canon', 'import']; let bad = 0;
want.forEach((w, i) => w.forEach((v, j) => { if (got[i][j] !== v && bad++ < 4) { let k = 0; while (v[k] === got[i][j][k]) k++; console.log(what[j], i, '\n web ', v.slice(Math.max(0, k - 80), k + 120), '\n java', got[i][j].slice(Math.max(0, k - 80), k + 120)); } }));
console.log(bad ? bad + ' differences' : `ok, ${want.length * what.length} answers are the same`); process.exit(bad ? 1 : 0);
