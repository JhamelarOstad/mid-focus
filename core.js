/* Pure logic: time, sessions, stats, colours, import. No DOM, so it can be tested in Node. */
(function (root) {
  'use strict';
  const MIN = 60000, STREAK_MS = 25 * MIN;
  const p2 = n => String(n).padStart(2, '0');

  /* ---- days ---- */
  const dayKey = ms => { const d = new Date(ms); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const keyDate = k => { const a = k.split('-'); return new Date(+a[0], a[1] - 1, +a[2]); };
  const addDays = (k, n) => { const d = keyDate(k); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime()); };
  const daysBetween = (a, b) => Math.round((keyDate(b) - keyDate(a)) / 864e5);
  /* Cut a stretch of time at every local midnight. */
  function splitDays(s, e) {
    const out = [];
    while (s < e) {
      const d = new Date(s), next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(), to = Math.min(e, next);
      out.push([dayKey(s), to - s]); s = to;
    }
    return out;
  }
  /* sessions: [{id, sid, s, e, sub}] -> {day: {t, by: {subject: ms}}} */
  function buildDays(sessions) {
    const days = {};
    for (const x of sessions) for (const [k, ms] of splitDays(x.s, x.e)) {
      const d = days[k] || (days[k] = { t: 0, by: {} });
      d.t += ms; d.by[x.sub || ''] = (d.by[x.sub || ''] || 0) + ms;
    }
    return days;
  }
  const isStreakDay = d => !!d && d.t >= STREAK_MS - 1000;
  /* The weekly day off: [[from, weekday], ...], oldest first, -1 for none. A new choice counts from the day it was made, so the weeks before it keep the day off they had.
     A day off without studying doesn't break a streak and doesn't add to it. With studying it counts like any other day. */
  const isRest = (rest, k) => { let w = -1; for (const [from, d] of rest || []) if (from <= k) w = d; return w >= 0 && keyDate(k).getDay() === w; };
  function setRest(rest, w, today) {
    const out = rest.filter(x => x[0] < today); if (out[out.length - 1][1] !== w) out.push([today, w]);
    if (out.length > 60) out.splice(0, 2, ['', out[1][1]]); return out;
  }
  function streak(days, today, rest) {
    let n = 0, k = isStreakDay(days[today]) ? today : addDays(today, -1);
    for (; ; k = addDays(k, -1)) if (isStreakDay(days[k])) n++; else if (!isRest(rest, k)) return n;
  }
  function bestStreak(days, rest) {
    let best = 0, run = 0, prev = null;
    for (const k of Object.keys(days).filter(k => isStreakDay(days[k])).sort()) {
      let x = prev && addDays(prev, 1); while (x && x < k && isRest(rest, x)) x = addDays(x, 1);
      run = x === k ? run + 1 : 1; prev = k; if (run > best) best = run;
    }
    return best;
  }
  function weekKeys(today, weekStart, offset) {
    const back = (keyDate(today).getDay() - weekStart + 7) % 7, first = addDays(today, -back + 7 * offset);
    return Array.from({ length: 7 }, (_, i) => addDays(first, i));
  }

  /* ---- text ---- */
  function dur(ms) { const m = Math.floor((ms + 500) / MIN), h = Math.floor(m / 60); return h ? h + 'h ' + (m % 60) + 'm' : m + 'm'; }
  function clock(ms, up) {
    const s = Math.max(0, up ? Math.floor(ms / 1000) : Math.ceil(ms / 1000)), h = Math.floor(s / 3600);
    return h ? h + ':' + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60) : p2(Math.floor(s / 60)) + ':' + p2(s % 60);
  }

  /* ---- timer ----
     Everything is worked out from saved start times, never by counting ticks,
     so it stays right when the page sleeps, reloads or is closed. */
  const hm = ms => { const d = new Date(ms); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const phaseLen = (st, phase) => st[phase] * MIN;
  const Timer = {
    fresh(st, mode, phase, cyc) {
      phase = mode === 'watch' ? 'focus' : phase || 'focus';
      return { mode: mode || 'pomo', phase, run: false, at: 0, acc: 0, len: mode === 'watch' ? 0 : phaseLen(st, phase), cyc: cyc || 0, sid: newId(), n: 0, sub: '' };
    },
    elapsed(t, now) {
      const v = t.acc + (t.run ? Math.max(0, now - t.at) : 0);
      return t.mode === 'watch' ? v : Math.min(v, t.len);
    },
    left: (t, now) => t.len - Timer.elapsed(t, now),
    endAt: t => t.run && t.mode === 'pomo' ? t.at + t.len - t.acc : Infinity,
    /* The piece being studied right now, as a session row. */
    live(t, now) {
      if (!t.run || t.phase !== 'focus') return null;
      const e = Math.min(now, Timer.endAt(t));
      return e > t.at ? { id: t.sid + '-' + t.n, sid: t.sid, s: t.at, e, sub: t.sub } : null;
    },
    start(t, now) { return t.run ? t : Object.assign({}, t, { run: true, at: now }); },
    /* Stops the clock and hands back the finished piece, if any. */
    pause(t, now) {
      if (!t.run) return { t, seg: null };
      const seg = Timer.live(t, now);
      return { t: Object.assign({}, t, { run: false, acc: Timer.elapsed(t, now), at: 0, n: t.n + 1 }), seg };
    },
    next(t, st) {
      if (t.phase === 'focus') { const c = t.cyc + 1; return c >= st.cycles ? ['long', c] : ['short', c]; }
      return ['focus', t.phase === 'long' || t.cyc >= st.cycles ? 0 : t.cyc];
    }
  };

  /* ---- colours ---- */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const lum = h => { const c = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
  function onBlack(h) { let k = 0, c = h; while (lum(c) < .17 && k < 1) { k += .05; c = mix(h, '#FFFFFF', k); } return c; }
  function onGlass(h) { if (lum(h) > .8) return '#1D1D1F'; let k = 0, c = h; while (lum(c) > .1 && k < 1) { k += .05; c = mix(h, '#000000', k); } return c; }

  /* ---- import: trust nothing in the file ---- */
  const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) : '';
  const isId = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v) && v !== '__proto__';
  const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(keyDate(v)) && dayKey(keyDate(v).getTime()) === v;
  function clean(o, now) {
    if (!o || typeof o !== 'object' || o.app !== 'midfocus') throw new Error('not ours');
    const arr = v => Array.isArray(v) ? v : [], out = { sessions: [], subjects: [], exams: [], notes: {}, gone: {}, nu: {}, settings: null };
    const at = v => Number.isFinite(v) && v > 0 && v <= now + 2 * 864e5, u = x => at(x.u) ? { u: x.u } : {};
    for (const x of arr(o.sessions)) {
      if (!x || !isId(x.id) || !isId(x.sid) || !Number.isFinite(x.s) || !Number.isFinite(x.e)) continue;
      if (x.s < 9e11 || x.e <= x.s || x.e - x.s > 7 * 864e5 || x.e > now + 864e5) continue;
      out.sessions.push(Object.assign({ id: x.id, sid: x.sid, s: x.s, e: x.e, sub: isId(x.sub) ? x.sub : '' }, u(x)));
    }
    for (const x of arr(o.subjects)) if (x && isId(x.id) && str(x.name, 30)) out.subjects.push(Object.assign({ id: x.id, name: str(x.name, 30), color: isHex(x.color) ? x.color : '#7C3AED' }, x.gone ? { gone: 1 } : {}, u(x)));
    for (const x of arr(o.exams)) if (x && isId(x.id) && str(x.name, 40) && isDay(x.day)) out.exams.push(Object.assign({ id: x.id, name: str(x.name, 40), day: x.day }, u(x)));
    if (o.notes && typeof o.notes === 'object') for (const k of Object.keys(o.notes)) if (isId(k) && str(o.notes[k], 140)) out.notes[k] = str(o.notes[k], 140);
    for (const f of ['gone', 'nu']) if (o[f] && typeof o[f] === 'object') for (const k of Object.keys(o[f])) if (isId(k) && at(o[f][k])) out[f][k] = o[f][k];
    if (o.settings && typeof o.settings === 'object') out.settings = o.settings;
    return out;
  }
  /* What is already on the device wins; the file only adds. */
  function merge(have, add) {
    const join = (a, b) => { const ids = new Set(a.map(x => x.id)); return a.concat(b.filter(x => !ids.has(x.id) && ids.add(x.id))); };
    const subjects = have.subjects.slice(), map = {};
    for (const s of add.subjects) {
      if (subjects.some(x => x.id === s.id)) continue;
      const same = subjects.find(x => x.name.toLowerCase() === s.name.toLowerCase());
      if (same) map[s.id] = same.id; else subjects.push(s);
    }
    const known = new Set(subjects.map(s => s.id));
    const ses = add.sessions.map(x => { const sub = map[x.sub] || x.sub; return Object.assign({}, x, { sub: known.has(sub) ? sub : '' }); });
    return { sessions: join(have.sessions, ses).sort((a, b) => a.s - b.s), subjects, exams: join(have.exams, add.exams), notes: Object.assign({}, add.notes, have.notes) };
  }
  /* ---- the cards on the Clock tab: to-dos, reminders, note pages, alarms, and where the cards stand on a computer ----
     at: when a reminder is due. days: one bit for each weekday, 0 rings once. deck: card -> [x, y, w, h] in grid cells, u: when it was changed, lock: nothing can be moved.
     order: how the cards stand below each other on a phone, with its own u and lock. tiles: note ids in the order they were dragged into (see tiles()).
     nick: what the person calls a friend; its id comes from the server. rest: the weekly day off (see isRest). These two are here because Meh Focus writes the history file back without what it doesn't know. */
  const longStr = (v, n) => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, n) : '';
  const CARDS = ['timer', 'today', 'streak', 'week', 'calendar', 'reminders', 'todo', 'notes', 'alarm', 'syllabus', 'plan', 'music'], TOOLS = CARDS.slice(4), LISTS = ['todo', 'rem', 'pad', 'alarm', 'nick'];
  const noCards = () => ({ todo: [], rem: [], pad: [], alarm: [], nick: [], gone: {}, deck: { u: 0, l: {} }, order: { u: 0, l: [] }, tiles: { u: 0, l: [] }, rest: { u: 0, v: [['', 5]] } });
  function cleanCards(o, now) {
    const out = noCards(), at = v => Number.isFinite(v) && v > 0 && v <= now + 2 * 864e5; if (!o || typeof o !== 'object') return out;
    const each = (k, fn) => { const ids = new Set(); for (const x of Array.isArray(o[k]) ? o[k] : []) { if (!x || !isId(x.id) || ids.has(x.id)) continue; const v = fn(x); if (v) { ids.add(x.id); out[k].push(Object.assign({ id: x.id }, v, { c: at(x.c) ? x.c : 1, u: at(x.u) ? x.u : 1 })); } } };
    each('todo', x => str(x.text, 200) && Object.assign({ text: str(x.text, 200) }, x.done ? { done: 1 } : {}));
    each('rem', x => str(x.text, 200) && Number.isFinite(x.at) && x.at > 9e11 && x.at < 1e13 && Object.assign({ text: str(x.text, 200), at: x.at }, ['day', 'week'].includes(x.rep) ? { rep: x.rep } : {}));
    each('pad', x => typeof x.text === 'string' && { text: longStr(x.text, 20000) });
    each('alarm', x => /^([01]\d|2[0-3]):[0-5]\d$/.test(x.t) && { t: x.t, days: Number.isInteger(x.days) ? x.days & 127 : 0, on: !!x.on, name: str(x.name, 60) });
    each('nick', x => str(x.text, 30) && { text: str(x.text, 30) });
    { const r = o.rest, v = r && at(r.u) && Array.isArray(r.v) ? r.v : []; if (v.length && v.length <= 60 && v.every((x, i) => Array.isArray(x) && x.length === 2 && (i ? isDay(x[0]) && x[0] > v[i - 1][0] : x[0] === '') && Number.isInteger(x[1]) && x[1] >= -1 && x[1] <= 6)) out.rest = { u: r.u, v: v.map(x => x.slice()) }; }
    if (o.gone && typeof o.gone === 'object') for (const k of Object.keys(o.gone)) if (isId(k) && at(o.gone[k])) out.gone[k] = o.gone[k];
    const d = o.deck; if (d && at(d.u) && d.l && typeof d.l === 'object') { out.deck.u = d.u; if (d.lock) out.deck.lock = 1; for (const k of CARDS) { const r = d.l[k]; if (Array.isArray(r) && r.length === 4 && r.every(Number.isInteger) && r[0] >= 0 && r[1] >= 0 && r[1] < 2000 && r[2] > 0 && r[0] + r[2] <= 24 && r[3] > 0 && r[3] < 200) out.deck.l[k] = r.slice(); } }
    const z = o.tiles; if (z && at(z.u) && Array.isArray(z.l)) out.tiles = { u: z.u, l: [...new Set(z.l.filter(isId))].slice(0, 3000) };
    const q = o.order; if (q && at(q.u) && Array.isArray(q.l)) { out.order.u = q.u; if (q.lock) out.order.lock = 1; out.order.l = q.l.filter((k, i) => TOOLS.includes(k) && q.l.indexOf(k) === i); }
    return out;
  }
  function mergeCards(a, b, now) {
    const out = noCards(), old = now - 400 * 864e5;
    for (const o of [a, b]) for (const k in o.gone) if (o.gone[k] > old) out.gone[k] = Math.max(out.gone[k] || 0, o.gone[k]);
    for (const k of LISTS) out[k] = newest(a[k], b[k], out.gone).sort((x, y) => x.c - y.c || (x.id < y.id ? -1 : 1));
    for (const k of ['deck', 'order', 'tiles', 'rest']) out[k] = a[k].u > b[k].u || a[k].u === b[k].u && canon(a[k]) >= canon(b[k]) ? a[k] : b[k]; return out;
  }
  /* The notes as their tiles stand: new ones first, then the ones that were given a place. The widgets use it too. */
  const tiles = d => { const at = new Map(d.tiles.l.map((id, i) => [id, i])), pos = x => at.has(x.id) ? at.get(x.id) : -1; return d.pad.filter(x => x.text.trim()).sort((a, b) => pos(a) - pos(b) || b.c - a.c || (a.id < b.id ? -1 : 1)); };
  /* ---- notes ----
     A note is plain text with a few marks in it: **bold**, *italic*, _underline_, ==highlight==, ~~crossed out~~.
     marks(line) gives strings and { k, m, c }: the kind (b i u h s), the mark itself, and what is inside. A mark that touches a letter or a space on the wrong side is just a character: 2*3*4, a_b_c, x == y. */
  const MARK = [['b', '**'], ['h', '=='], ['s', '~~'], ['i', '*'], ['u', '_']], wordy = c => !!c && /[\p{L}\p{M}\p{N}]/u.test(c);
  function marks(s, depth) {
    const out = []; let from = 0, i = 0; depth = depth || 0;
    scan: while (depth < 6 && i < s.length) {
      if ('*=~_'.includes(s[i])) for (const [k, m] of MARK) {
        const n = m.length, one = n === 1; if (!s.startsWith(m, i) || !s[i + n] || /\s/.test(s[i + n]) || one && (s[i + 1] === m || wordy(s[i - 1]))) continue;
        for (let e = s.indexOf(m, i + n + 1); e > 0; e = s.indexOf(m, e + 1)) {
          /* where marks touch, the inner one closes first: two stars belong to a bold inside, of three the last one is ours */
          if (one) { let r = 1; while (s[e + r] === m) r++; if (r === 2) { e++; continue; } e += r - 1; } else if (s[e + n] === m[0]) continue;
          if (/\s/.test(s[e - 1]) || one && wordy(s[e + n])) continue;
          if (i > from) out.push(s.slice(from, i)); out.push({ k, m, c: marks(s.slice(i + n, e), depth + 1) }); i = from = e + n; continue scan;
        }
      }
      i++;
    }
    if (from < s.length) out.push(s.slice(from)); return out;
  }
  /* A list line: spaces, "•" (typed as * or -) or a number or a letter, a space, the text. */
  const listOf = l => { const m = /^([ \t]*)([•*-]|\d{1,3}[.)]|[a-zA-Z][.)]|[ivx]{2,5}[.)]|[IVX]{2,5}[.)])[ \t](.*)$/.exec(l); return m && { pre: m[1], mark: m[2], text: m[3], len: l.length - m[3].length }; };
  /* A note ready to show: one { r: [[text, 'bi'], …], m: '•' or '2.', d: steps in, t: 1 for the title } for each line. The widgets use it too. */
  function note(text) {
    const L = String(text).split('\n'), flat = (c, f, out) => { for (const x of c) if (typeof x === 'string') out.push([x, f]); else flat(x.c, f + x.k, out); return out; };
    return L.map((l, i) => { const p = listOf(l), o = { r: flat(marks(p ? p.text : l), '', []) }; if (p) { o.m = /[•*-]/.test(p.mark) ? '•' : p.mark; o.d = Math.min(4, p.pre.replace(/\t/g, '  ').length >> 1); } else if (!i && l.trim() && l.length <= 100 && L.slice(1).some(x => x.trim())) o.t = 1; return o; });
  }
  const ROM = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx'];
  /* What follows "2." or "b)" or "iv." in a list; before is the mark on the line above, which tells the letter i from the number i. */
  function nextMark(m, before) {
    const end = m.slice(-1), v = m.slice(0, -1); if (/[•*-]/.test(m)) return '•'; if (/^\d+$/.test(v)) return (+v + 1) + end;
    const low = v.toLowerCase(), up = v !== low, b = (before || '').slice(0, -1).toLowerCase(), n = ROM.indexOf(low), c = low.charCodeAt(0);
    if (n > 0 && (v.length > 1 || n > 1 && b === ROM[n - 1] || n === 1 && b !== 'h')) return ROM[n + 1] ? (up ? ROM[n + 1].toUpperCase() : ROM[n + 1]) + end : '';
    return v.length === 1 && low !== 'z' ? String.fromCharCode(v.charCodeAt(0) + 1) + end : '';
  }
  /* Enter in a note: goes on with the list, or ends it on an empty line, and counts the lines below on. Gives [text, caret]. */
  function enter(s, a, b) {
    const from = s.lastIndexOf('\n', a - 1) + 1, head = s.slice(from, a), p = listOf(head), rest = s.slice(b); if (!p) return [s.slice(0, a) + '\n' + rest, a + 1];
    if (!p.text.trim() && !rest.split('\n')[0].trim()) return [s.slice(0, from) + rest, from];
    const up = from ? listOf(s.slice(s.lastIndexOf('\n', from - 2) + 1, from - 1)) : null; let m = nextMark(p.mark, up && up.mark); if (!m) return [s.slice(0, a) + '\n' + rest, a + 1];
    const add = '\n' + p.pre + m + ' ', L = rest.split('\n'); let was = p.mark;
    if (m !== '•') for (let i = 1; i < L.length; i++) { const q = listOf(L[i]); if (!q || q.pre !== p.pre || q.mark !== m) break; const n = nextMark(m, was); if (!n) break; L[i] = q.pre + n + ' ' + q.text; was = m; m = n; }
    return [s.slice(0, a) + add + L.join('\n'), a + add.length];
  }
  /* Puts a mark around what is selected (or the word at the caret), or takes it off. Gives [text, from, to]. */
  function toggleMark(s, a, b, m) {
    const n = m.length, out = p => { while (p[0] > 0 && wordy(s[p[0] - 1])) p[0]--; while (p[1] < s.length && wordy(s[p[1]])) p[1]++; return p; };
    if (a === b) { [a, b] = out([a, b]); if (a === b) return [s.slice(0, a) + m + m + s.slice(a), a + n, a + n]; }
    const parts = []; for (let i = a; i <= b;) {
      let e = s.indexOf('\n', i); if (e < 0 || e > b) e = b; let l = i, r = e; const p = !i || s[i - 1] === '\n' ? listOf(s.slice(i, e)) : null; if (p) l += p.len;
      while (l < r && /\s/.test(s[l])) l++; while (r > l && /\s/.test(s[r - 1])) r--; if (l < r) parts.push(n === 1 ? out([l, r]) : [l, r]); i = e + 1;
    }
    if (!parts.length) return [s, a, b];
    /* where a mark already stands around this part, be it selected too or not: [after the first, before the last] */
    const odd = i => { let l = i, r = i; while (s[l - 1] === m) l--; while (s[r + 1] === m) r++; return (r - l) % 2 === 0; };
    const has = ([l, r]) => { if (s.startsWith(m, l) && (m !== '*' || odd(l))) l += n; if (s.slice(r - n, r) === m && (m !== '*' || odd(r - 1))) r -= n; return l < r && l >= n && s.slice(l - n, l) === m && s.slice(r, r + n) === m && (m !== '*' || odd(l - 1) && odd(r)) && [l, r]; };
    const off = parts.every(has), ed = []; for (const p of parts) { const h = has(p); if (off) ed.push([h[0] - n, n], [h[1], n]); else if (!h) ed.push([p[0], 0], [p[1], 0]); }
    const at = (p, end) => p + ed.reduce((t, [q, d]) => t + (d ? (q < p ? -Math.min(d, p - q) : 0) : q < p || q === p && !end ? n : 0), 0), from = at(parts[0][0], false), to = at(parts[parts.length - 1][1], true);
    for (const [q, d] of ed.reverse()) s = s.slice(0, q) + (d ? '' : m) + s.slice(q + d); return [s, from, to];
  }
  /* The first time an alarm or a reminder rings after a moment. Infinity: never. */
  function alarmAfter(a, ms) {
    if (!a.on) return Infinity; const [h, m] = a.t.split(':').map(Number), d = new Date(ms);
    for (let i = 0; i < 9; i++) { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, h, m); if (t > ms && (!a.days || a.days >> t.getDay() & 1)) return t.getTime(); }
    return Infinity;
  }
  /* A repeating reminder moves on to its next day at the same time of day. */
  function remNext(r, now) { const d = new Date(r.at), step = r.rep === 'week' ? 7 : 1; do d.setDate(d.getDate() + step); while (d <= now); return d.getTime(); }

  /* ---- where the cards stand ----
     Puts every card in its place; one that would lie on another moves down. first: the card being moved, which keeps its place. */
  function settle(l, first) {
    const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3], out = {}, put = [];
    for (const k of Object.keys(l).sort((a, b) => (b === first) - (a === first) || l[a][1] - l[b][1] || l[a][0] - l[b][0])) {
      const r = l[k].slice(); for (let q; q = put.find(p => hit(r, p));) r[1] = q[1] + q[3]; put.push(r); out[k] = r;
    }
    return out;
  }

  /* ---- study: the syllabus, and which chapter a session was about ----
     It has a file of its own, like the cards, because older apps write the other files back without what they don't know.
     ch: chapters in the order they were added. diff: 0 not said, 1 easy, 2 medium, 3 hard. tag: a session's sid -> its chapter. */
  const noStudy = () => ({ ch: [], tag: [], gone: {} }), STUDY = ['ch', 'tag'];
  function cleanStudy(o, now) {
    const out = noStudy(), at = v => Number.isFinite(v) && v > 0 && v <= now + 2 * 864e5; if (!o || typeof o !== 'object') return out;
    const each = (k, fn) => { const ids = new Set(); for (const x of Array.isArray(o[k]) ? o[k] : []) { if (!x || !isId(x.id) || ids.has(x.id)) continue; const v = fn(x); if (v) { ids.add(x.id); out[k].push(Object.assign({ id: x.id }, v, { c: at(x.c) ? x.c : 1, u: at(x.u) ? x.u : 1 })); } } };
    each('ch', x => isId(x.sub) && str(x.name, 120) && Object.assign({ sub: x.sub, no: str(x.no, 8), name: str(x.name, 120), sum: str(x.sum, 600), diff: [1, 2, 3].includes(x.diff) ? x.diff : 0 }, x.done ? { done: 1 } : {}));
    each('tag', x => isId(x.ch) && { ch: x.ch });
    if (o.gone && typeof o.gone === 'object') for (const k of Object.keys(o.gone)) if (isId(k) && at(o.gone[k])) out.gone[k] = o.gone[k];
    return out;
  }
  function mergeStudy(a, b, now) {
    const out = noStudy(), old = now - 400 * 864e5;
    for (const o of [a, b]) for (const k in o.gone) if (o.gone[k] > old) out.gone[k] = Math.max(out.gone[k] || 0, o.gone[k]);
    for (const k of STUDY) out[k] = newest(a[k], b[k], out.gone).sort((x, y) => x.c - y.c || (x.id < y.id ? -1 : 1)); return out;
  }
  /* A pasted list of chapters, one on each line: "1. Name", "Ch 2: Name", "• Name", or just the name. After a | may come a summary and how hard it is.
     "Subject: Physics" starts a new subject. Gives [{ name, chapters: [{ no, name, sum, diff }] }]. */
  const DIFFS = ['', 'easy', 'medium', 'hard'];
  function parseChapters(text) {
    const out = [], latin = s => s.replace(/[০-৯]/g, d => d.charCodeAt(0) - 0x9E6); let g = null;
    for (const raw of String(text).slice(0, 200000).split(/\r?\n/)) {
      const l = raw.replace(/[\u200b\ufeff]/g, '').trim(); if (!l || /^mid focus syllabus/i.test(l)) continue;
      const s = /^(?:subject|বিষয়|বিষয়)\s*[:：-]\s*(.+)$/iu.exec(l); if (s) { out.push(g = { name: str(s[1], 30), chapters: [] }); continue; }
      const p = l.split(/\s*[|\t]\s*/), m = /^(?:(?:chapter|chap|ch|unit|অধ্যায়|অধ্যায়)\.?\s*)?([0-9০-৯]{1,3}(?:\.[0-9০-৯]{1,2})?)\s*(?:[.)।:：–—-]+\s*|\s+|$)(.*)$/iu.exec(p[0]); let no = '', name = p[0];
      if (m) { no = latin(m[1]); name = m[2]; } else name = name.replace(/^[•*–-]\s*/, '');
      if (!name && p.length > 1) { p.shift(); name = p[0]; } if (!str(name, 120)) continue;
      let diff = 0; const rest = p.slice(1).filter(Boolean), d = rest.length ? DIFFS.indexOf(rest[rest.length - 1].toLowerCase()) : -1; if (d > 0) { diff = d; rest.pop(); }
      if (!g) out.push(g = { name: '', chapters: [] }); if (g.chapters.length < 300) g.chapters.push({ no, name: str(name, 120), sum: str(rest.join(', '), 600), diff });
    }
    return out.filter(x => x.chapters.length || x.name);
  }
  const listChapters = (name, ch) => ['Subject: ' + name, ...ch.map(c => (c.no ? c.no + '. ' : '• ') + [c.name, c.sum, DIFFS[c.diff]].map(x => x.replace(/\|/g, '/')).filter(Boolean).join(' | '))].join('\n');

  /* When the sun comes up on a day at a place, as a time in ms. null where it doesn't that day. */
  function sunrise(lat, lon, k) {
    const D = Math.PI / 180, a = k.split('-').map(Number), noon = Date.UTC(a[0], a[1] - 1, a[2], 12) - lon * 240000, n = (noon - Date.UTC(2000, 0, 1, 12)) / 864e5;
    const M = (357.5291 + .98560028 * n) % 360 * D, L = M + (1.9148 * Math.sin(M) + .02 * Math.sin(2 * M) + 282.9372) * D, dec = Math.asin(Math.sin(L) * Math.sin(23.44 * D));
    const w = (Math.sin(-.833 * D) - Math.sin(lat * D) * Math.sin(dec)) / (Math.cos(lat * D) * Math.cos(dec)); if (!(Math.abs(w) <= 1)) return null;
    return Math.round(noon + (.0053 * Math.sin(M) - .0069 * Math.sin(2 * L)) * 864e5 - Math.acos(w) / D * 240000);
  }
  /* An AI's answer, made safe: only short plain texts and times come through. null if there is no plan in it. */
  function parsePlan(text) {
    const s = String(text).replace(/<think>[\s\S]*?<\/think>/g, ''), from = s.indexOf('{'), to = s.lastIndexOf('}'); let o; try { o = JSON.parse(s.slice(from, to + 1)); } catch (e) { return null; }
    if (!o || !Array.isArray(o.items)) return null; const items = [];
    for (const x of o.items) { if (!x || !str(x.text, 160) || items.length >= 8) continue; const t = str(x.time, 5).padStart(5, '0'), ok = /^([01]\d|2[0-3]):[0-5]\d$/.test(t); items.push({ kind: x.kind === 'reminder' && ok ? 'rem' : 'todo', text: str(x.text, 160), time: ok ? t : '', why: str(x.why, 240) }); }
    return items.length ? { items, notes: (Array.isArray(o.patterns) ? o.patterns : []).map(x => str(x, 200)).filter(Boolean).slice(0, 3) } : null;
  }

  /* From two lists, the newer version of every item, without the deleted ones. */
  function newest(x, y, gone) {
    const m = new Map();
    for (const i of x.concat(y)) { const h = m.get(i.id), d = h ? (i.u || 0) - (h.u || 0) : 1; if (d > 0 || (d === 0 && JSON.stringify(i) > JSON.stringify(h))) m.set(i.id, i); }
    return [...m.values()].filter(i => !(gone[i.id] >= (i.u || 0)));
  }
  /* Two copies of the same history, from two devices: for every item the newer version wins,
     and a deletion beats anything older than it. Both devices end up with the same result. */
  function syncMerge(a, b, now) {
    const gone = {}, nu = {}, notes = {}, map = {}, old = now - 400 * 864e5;
    for (const o of [a, b]) for (const k in o.gone) if (o.gone[k] > old) gone[k] = Math.max(gone[k] || 0, o.gone[k]);
    const join = (x, y) => newest(x, y, gone);
    /* the same subject made on both devices becomes one */
    const byName = {}, subjects = [];
    for (const s of join(a.subjects, b.subjects).sort((x, y) => x.id < y.id ? -1 : 1)) {
      const n = s.name.toLowerCase(), h = byName[n];
      if (h) { map[s.id] = h.id; if (h.gone && !s.gone) delete h.gone; } else subjects.push(byName[n] = Object.assign({}, s));
    }
    const sessions = join(a.sessions, b.sessions).map(x => map[x.sub] ? Object.assign({}, x, { sub: map[x.sub] }) : x).sort((x, y) => x.s - y.s || (x.id < y.id ? -1 : 1));
    for (const k of new Set([a, b].flatMap(o => Object.keys(o.notes).concat(Object.keys(o.nu))))) {
      const x = a.nu[k] || 0, y = b.nu[k] || 0, w = x > y ? a : y > x ? b : (a.notes[k] || '') >= (b.notes[k] || '') ? a : b;
      if (w.notes[k]) notes[k] = w.notes[k]; if (Math.max(x, y) > old) nu[k] = Math.max(x, y);
    }
    return { sessions, subjects, exams: join(a.exams, b.exams).sort((x, y) => x.id < y.id ? -1 : 1), notes, gone, nu, map };
  }
  /* Same content, whatever the order of keys */
  const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(n => [n, v[n]])) : v);
  /* Keep only known settings with sensible values. */
  function settings(v, defaults, limits) {
    const out = Object.assign({}, defaults);
    if (v && typeof v === 'object') for (const k of Object.keys(defaults)) {
      if (typeof v[k] !== typeof defaults[k]) continue;
      const l = limits[k];
      if (typeof v[k] === 'number') { if (!Number.isFinite(v[k])) continue; out[k] = Math.round(Math.max(l[0], Math.min(l[1], v[k]))); }
      else if (l === 'hex') { if (isHex(v[k])) out[k] = v[k].toUpperCase(); }
      else if (Array.isArray(l)) { if (l.includes(v[k])) out[k] = v[k]; }
      else out[k] = v[k];
    }
    return out;
  }
  root.Core = { DIFFS, noStudy, cleanStudy, mergeStudy, parseChapters, listChapters, sunrise, parsePlan, tiles, longStr, marks, listOf, note, nextMark, enter, toggleMark, TOOLS, hm, CARDS, noCards, cleanCards, mergeCards, alarmAfter, remNext, settle, MIN, STREAK_MS, dayKey, keyDate, addDays, daysBetween, splitDays, buildDays, isStreakDay, isRest, setRest, streak, bestStreak, weekKeys, dur, clock, newId, Timer, onBlack, onGlass, lum, clean, merge, syncMerge, canon, settings, str };
  if (typeof module !== 'undefined') module.exports = root.Core;
})(typeof self !== 'undefined' ? self : globalThis);
