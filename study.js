/* The syllabus: chapters for every subject, ticked off when they're done, and which chapter a session was about.
   On the device and, with sync on, in the person's own Drive in a file of its own (Core.cleanStudy has the format). Works without any AI. */
const Study = (() => {
  'use strict';
  const read = () => Core.cleanStudy(store.get('study'), Date.now()); let data = read(), fill = () => {};
  const put_ = d => { data = d; store.set('study', d); }, fresh = () => { fill(); label(); dispatchEvent(new Event('midfocus-study')); };
  function edit(fn) { const d = read(); fn(d); put_(d); changed(); fresh(); }
  const of = sub => data.ch.filter(c => c.sub === sub), chap = id => data.ch.find(c => c.id === id), title = c => (c.no ? c.no + '. ' : '') + c.name;
  const subs = () => db.subjects.filter(s => !s.gone && data.ch.some(c => c.sub === s.id));
  const tagOf = sid => { const t = data.tag.find(t => t.id === sid); return t && chap(t.ch) ? t.ch : ''; };
  const setTag = (sid, ch) => { if (tagOf(sid) !== ch) edit(d => { const x = d.tag.find(t => t.id === sid); if (!ch) { d.tag = d.tag.filter(t => t.id !== sid); bury(d, sid); } else if (x) stamp(x).ch = ch; else d.tag.push(unbury(d, { id: sid, ch, c: Date.now() })); }); };
  /* How long each chapter was studied. */
  function times() { const t = new Map(data.tag.map(x => [x.id, x.ch])), out = {}; for (const s of db.sessions) { const c = t.get(s.sid); if (c && (chap(c) || {}).sub === s.sub) out[c] = (out[c] || 0) + s.e - s.s; } return out; }

  /* ---------- the chapter on the timer ----------
     "chapter" remembers the last one picked for each subject. "chpend" holds running rounds until their first piece is saved. */
  const picked = () => { const p = store.get('chapter'); return p && typeof p === 'object' ? p : {}; };
  const now = () => { const c = tm.sub && chap(picked()[tm.sub]); return c && c.sub === tm.sub ? c : null; };
  function pick(sub, id) { store.set('chapter', Object.assign(picked(), { [sub]: id })); sync(); }
  function follow() {
    const p = Object.assign({}, store.get('chpend')), c = now(), was = JSON.stringify(p), done = {}; if (tm.phase === 'focus' && !idle()) { if (c) p[tm.sid] = c.id; else delete p[tm.sid]; }
    for (const sid in p) if (db.sessions.some(x => x.sid === sid)) { if (tagOf(sid) !== p[sid]) done[sid] = p[sid]; if (sid !== tm.sid) delete p[sid]; } else if (sid !== tm.sid) delete p[sid];
    if (JSON.stringify(p) !== was) store.set('chpend', p); for (const sid in done) setTag(sid, done[sid]);
  }
  const text = () => { const c = now(); return c ? ', ' + (c.no ? 'Ch ' + c.no : c.name) : ''; };
  const label = () => { const s = $('#subject span'); if (s) put(s, tm.sub ? subName(tm.sub) + text() : 'Choose a subject'); };
  addEventListener('midfocus-sync', () => { follow(); label(); fill(); }); addEventListener('midfocus-change', follow);
  addEventListener('storage', e => { if (!e.key || e.key === K + 'study') { data = read(); fresh(); } });
  /* a list of a subject's chapters to choose from; nothing if it has none */
  const chooser = (sub, v, fn) => { const l = of(sub); return l.length ? el('div', { className: 'box' }, setRow('Chapter', '', choice(Object.assign({ '-': 'None' }, Object.fromEntries(l.map(c => ['c' + c.id, title(c)]))), v ? 'c' + v : '-', x => fn(x === '-' ? '' : x.slice(1)), 'Chapter'))) : null; };

  /* ---------- sheets ---------- */
  const DIFF = { 0: 'Not set', 1: 'Easy', 2: 'Medium', 3: 'Hard' };
  const mark = (id, on) => edit(d => { const c = d.ch.find(c => c.id === id); if (!c) return; stamp(c); if (on) c.done = 1; else delete c.done; });
  function subjectView(sub) {
    const l = of(sub), t = times(), n = l.filter(c => c.done).length; if (!l.length) return closeSheet();
    const again = () => { const y = dlg.scrollTop; subjectView(sub); dlg.scrollTop = y; };
    sheet(subName(sub), [el('p', { className: 'sub' }, `${n} of ${l.length} chapters done.`), el('div', { className: 'box items chs' }, l.map(c => el('div', { className: 'item' + (c.done ? ' done' : '') }, el('button', { className: 'tick', role: 'checkbox', 'aria-checked': !!c.done, 'aria-label': title(c), onclick() { mark(c.id, !c.done); again(); } }, svg(IC.done)),
      el('button', { className: 'txt', onclick: () => chapterSheet(c.id) }, title(c), (c.diff || t[c.id] >= MIN) && el('span', { className: 'sub' }, [c.diff && DIFF[c.diff], t[c.id] >= MIN && Core.dur(t[c.id]) + ' studied'].filter(Boolean).join(', ')))))),
      el('div', { className: 'btns' }, btn('Share', () => shareView([sub])), btn('Edit', () => form(sub), 'pri'))]);
  }
  function chapterSheet(id) {
    const c = chap(id), t = times()[id] || 0; if (!c) return;
    sheet(title(c), [c.sum && el('p', { style: 'white-space:pre-wrap;overflow-wrap:anywhere' }, c.sum), el('p', { className: 'sub' }, t >= MIN ? Core.dur(t) + ' studied.' : 'Not studied yet.'),
      el('div', { className: 'box' }, setRow('Difficulty', '', choice(DIFF, String(c.diff), v => edit(d => { const x = d.ch.find(x => x.id === id); if (x) stamp(x).diff = +v; }), 'Difficulty')), toggle('Done', '', !!c.done, v => mark(id, v))),
      el('div', { className: 'btns' }, btn('Back', () => subjectView(c.sub)), btn('Study this', () => { if (tm.phase === 'focus' || idle()) { setSubject(c.sub); pick(c.sub, id); closeSheet(); go('timer'); toast(tm.run ? 'Your timer is on this chapter now.' : 'Ready. Press play to start.'); } else { store.set('chapter', Object.assign(picked(), { [c.sub]: id })); setSubject(c.sub); closeSheet(); toast('Set for your next focus.'); } }, 'pri'))]);
  }

  /* The form: one subject at a time, saved while it is written. */
  let live = null; const flush = () => { if (live) live(); };
  function form(sub, start) {
    let own = !sub, named = sub ? subName(sub) : start && start.name || '', t = 0, shut = false; const rows = [], box = el('div', { className: 'chaps' });
    const name = el('input', { className: 'field', maxLength: 30, placeholder: 'Subject', value: named, 'aria-label': 'Subject', enterKeyHint: 'next', onchange: () => commit() });
    const later = () => { clearTimeout(t); t = setTimeout(save, 700); };
    const free = () => [...db.subjects.filter(s => !s.gone && !of(s.id).length).map(s => s.name), ...(db.subjects.some(s => !s.gone) ? [] : SUGGEST)];
    const chips = el('div', { className: 'chips', style: 'margin:0' }, own ? free().map(n => el('button', { className: 'chip', onclick() { name.value = n; commit(); (rows[0] || add()).name.focus(); } }, n)) : []);
    /* the subject is made once its name is finished, not for every letter */
    function commit() {
      const n = Core.str(name.value, 30); if (!n) return; if (sub && n === subName(sub)) return;
      if (sub && !own) { editDb(d => { const x = d.subjects.find(x => x.id === sub); if (x) stamp(x).name = n; }); sync(); return; }
      const was = sub, to = addSubject(n); if (was === to) return; sub = to;
      if (was) edit(d => { for (const r of rows) { const x = d.ch.find(x => x.id === r.id); if (x) stamp(x).sub = to; } });
      const have = of(to).filter(c => !rows.some(r => r.id === c.id)); if (have.length) { const mine = rows.splice(0).filter(r => r.id || r.name.value.trim()); box.replaceChildren(); have.forEach(row); mine.forEach(r => { rows.push(r); box.append(r.el); }); }
      chips.hidden = true; save(); sync();
    }
    function save() {
      clearTimeout(t); if (!sub) return; const now = Date.now(), todo = [];
      rows.forEach((r, i) => { const v = { no: Core.str(r.no.value, 8), name: Core.str(r.name.value, 120), sum: Core.str(r.sum.value, 600), diff: +r.diff }; if (!v.name && v.sum && shut) v.name = v.sum.slice(0, 60); const old = chap(r.id); if (!v.name) return; if (!old || ['no', 'name', 'sum', 'diff'].some(k => old[k] !== v[k])) todo.push([r, v, i]); });
      if (!todo.length) return; edit(d => { const top = Math.max(now, ...d.ch.map(c => c.c + 1)); for (const [r, v, i] of todo) { const x = d.ch.find(x => x.id === r.id); if (x) Object.assign(stamp(x), v); else { r.id = Core.newId(); d.ch.push(Object.assign({ id: r.id, sub, c: top + i, u: now }, v)); } } });
    }
    function row(c) {
      c = c || {}; const n = rows.length, last = rows[n - 1], auto = last && /^\d+$/.test(last.no.value) ? String(+last.no.value + 1) : n ? '' : '1';
      const r = { id: c.id || '', diff: c.diff || 0, no: el('input', { className: 'field no', maxLength: 8, value: c.no != null ? c.no : auto, placeholder: 'No.', 'aria-label': 'Chapter number', oninput: later }), name: el('input', { className: 'field', maxLength: 120, value: c.name || '', placeholder: 'Chapter name', 'aria-label': 'Chapter name', enterKeyHint: 'next', oninput: later, on: { keydown(e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const i = rows.indexOf(r); (rows[i + 1] || add()).name.focus(); } } } }),
        sum: el('textarea', { className: 'field', maxLength: 600, rows: 2, value: c.sum || '', placeholder: 'What’s in it, in short (optional)', 'aria-label': 'Brief summary', oninput: later }) };
      const kill = el('button', { className: 'x', 'aria-label': 'Remove this chapter', onclick() { rows.splice(rows.indexOf(r), 1); r.el.remove(); if (r.id && chap(r.id)) edit(d => { d.ch = d.ch.filter(x => x.id !== r.id || bury(d, x.id)); }); } }, svg(IC.x));
      r.el = el('div', { className: 'chap' }, el('div', { className: 'crow' }, r.no, r.name, kill), r.sum, setRow('Difficulty', '', choice(DIFF, String(r.diff), v => { r.diff = v; save(); }, 'Difficulty'))); rows.push(r); box.append(r.el); return r;
    }
    const add = () => row(), end = then => () => {
      const words = rows.some(r => r.name.value.trim()); if (words && !Core.str(name.value, 30)) { name.focus(); return toast('Write the subject first.'); }
      commit(); save(); then();
    };
    if (sub) of(sub).forEach(row); else if (start) start.chapters.forEach(row); if (!rows.length) row();
    sheet(sub ? 'Edit syllabus' : 'Add syllabus', [name, own && chips, box, el('div', { className: 'btns' }, btn('+ Next chapter', () => { const r = add(); r.name.focus(); r.el.scrollIntoView({ block: 'center' }); })),
      el('div', { className: 'btns' }, btn('Paste a list', () => { commit(); save(); pasteSheet(sub, sub ? '' : Core.str(name.value, 30)); }), btn('From a file', () => { commit(); save(); fileIn.click(); })),
      own ? el('div', { className: 'btns' }, btn('Next subject', end(() => form())), btn('That’s all', end(() => { closeSheet(); toast(subs().length ? 'Syllabus saved.' : 'Nothing added.'); }), 'pri')) : btn('Done', end(() => subjectView(sub)), 'pri'), !own && btn('Remove this syllabus', () => { shut = true; live = null; onShut = null; clearTimeout(t); remove(sub); }, 'bad')], () => {
      if (shut) return; shut = true; clearTimeout(t); live = null; if (!sub && rows.some(r => r.name.value.trim())) { if (!Core.str(name.value, 30)) name.value = 'New subject'; commit(); } save();
    });
    live = () => save(); if (start) { commit(); save(); } if (own && !coarse) name.focus();
  }
  function remove(sub) { const gone = of(sub); closeSheet(); edit(d => { d.ch = d.ch.filter(c => c.sub !== sub || bury(d, c.id)); }); toast('Syllabus removed.', 'Undo', () => edit(d => { for (const c of gone) if (!d.ch.some(x => x.id === c.id)) d.ch.push(unbury(d, Object.assign({}, c))); })); }
  function pasteSheet(sub, name) {
    const f = el('textarea', { className: 'field', rows: 9, placeholder: '1. Vectors\n2. Dynamics\n3. Work, energy and power', 'aria-label': 'List of chapters' });
    sheet('Paste a list', [el('p', { className: 'sub' }, 'One chapter on each line. A list that a classmate shared from Mid Focus works too.'), f, el('div', { className: 'btns' }, btn('Back', () => form(sub, !sub && name ? { name, chapters: [] } : null)), btn('Add', () => {
      const g = Core.parseChapters(f.value); if (!g.some(x => x.chapters.length)) return toast('No chapters found in that text.');
      if (g.length === 1 && !g[0].name && !sub && !name) return form('', g[0]); if (!g[0].name) g[0].name = sub ? subName(sub) : name || 'New subject'; take(g);
    }, 'pri'))]); if (!coarse) f.focus();
  }
  /* Adds chapters that aren't there yet. */
  function take(groups) {
    const made = []; let n = 0; for (const g of groups) { const id = g.chapters.length && addSubject(g.name || 'New subject'); if (id) made.push([id, g.chapters]); }
    edit(d => { let c = Math.max(Date.now(), ...d.ch.map(x => x.c + 1)); for (const [sub, l] of made) for (const x of l) if (!d.ch.some(y => y.sub === sub && y.name.toLowerCase() === x.name.toLowerCase())) { d.ch.push({ id: Core.newId(), sub, no: x.no, name: x.name, sum: x.sum, diff: x.diff, c: c++, u: Date.now() }); n++; } });
    sync(); toast(n ? `${n} chapter${n > 1 ? 's' : ''} added.` : 'You had all of these already.'); if (made.length === 1) subjectView(made[0][0]); else closeSheet();
  }
  const fileIn = el('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', hidden: true, async onchange() {
    const f = this.files[0]; this.value = ''; if (!f) return; try { if (f.size > 2e6) throw 0; take(fromFile(await f.text())); } catch (e) { toast('There’s no syllabus in that file.'); }
  } }); document.body.append(fileIn);
  function fromFile(t) {
    let o = null; try { o = JSON.parse(t); } catch (e) {} let g;
    if (o) { if (o.app !== 'midfocus-syllabus' || !Array.isArray(o.subjects)) throw 0; const s = v => Core.str(v, 600); g = o.subjects.slice(0, 40).filter(Boolean).map(x => ({ name: Core.str(x.name, 30), chapters: (Array.isArray(x.chapters) ? x.chapters : []).slice(0, 300).filter(c => c && Core.str(c.name, 120)).map(c => ({ no: Core.str(c.no, 8), name: Core.str(c.name, 120), sum: s(c.sum), diff: [1, 2, 3].includes(c.diff) ? c.diff : 0 })) })); }
    else g = Core.parseChapters(t); g = g.filter(x => x.chapters.length); if (!g.length) throw 0; return g;
  }
  /* Only what the chapters are: no ticks and no times. */
  function shareView(ids) {
    const words = 'Mid Focus syllabus. To add it: Syllabus card, +, Paste a list.\n\n' + ids.map(id => Core.listChapters(subName(id), of(id))).join('\n\n'), one = ids.length === 1;
    const file = () => new File([JSON.stringify({ app: 'midfocus-syllabus', v: 1, subjects: ids.map(id => ({ name: subName(id), chapters: of(id).map(c => ({ no: c.no, name: c.name, sum: c.sum, diff: c.diff })) })) }, null, 1)], 'syllabus.json', { type: 'application/json' });
    const send = d => { if (navigator.share && (!d.files || navigator.canShare && navigator.canShare(d))) navigator.share(d).catch(() => {}); else if (d.files) download(d.files[0]); else navigator.clipboard.writeText(d.text).then(() => toast('Copied. Paste it in a chat.'), () => toast('Copying didn’t work.')); };
    sheet('Share syllabus', [el('p', {}, one ? `Send ${subName(ids[0])} to a classmate.` : 'Send your whole syllabus to a classmate.'), el('p', { className: 'sub' }, 'They get the chapter names, summaries and difficulty. Your ticks and study times stay with you.'), el('div', { className: 'btns' }, btn('As a file', () => send({ files: [file()] })), btn('As a message', () => send({ text: words }), 'pri')), one && subs().length > 1 && btn('Share all subjects', () => shareView(subs().map(s => s.id)))]);
  }

  /* ---------- the card ---------- */
  function card(kit) {
    const list = el('div', { className: 'items' });
    fill = () => {
      const s = subs(); list.replaceChildren(...(s.length ? s.map(x => { const l = of(x.id), n = l.filter(c => c.done).length, next = l.find(c => !c.done); return el('div', { className: 'item syl' }, el('button', { className: 'txt', onclick: () => subjectView(x.id) }, el('span', { className: 'row' }, el('span', { className: 'name' }, el('i', { className: 'dot', style: 'background:' + x.color }), x.name), el('b', {}, `${n} of ${l.length}`)), el('span', { className: 'line' }, el('i', { style: `width:${n / l.length * 100}%;background:${x.color}` })), el('span', { className: 'sub' }, next ? 'Next: ' + title(next) : 'All done.'))); })
        : [el('p', { className: 'sub none' }, 'Add your subjects and chapters, then tick them off as you finish.'), el('button', { className: 'btn', onclick: () => form() }, 'Add syllabus')]));
    };
    const node = kit.card('Syllabus', kit.mini('Add syllabus', kit.PLUS, () => form()), list); fill(); return node;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); }); addEventListener('pagehide', flush);
  follow(); label();
  return { read, edit, card, form, subs, of, times, title, tagOf, setTag, chooser, now, pick, text, subjectView, reload() { data = read(); fresh(); }, take(d) { put_(d); fresh(); },
    /* Two devices may have made the same subject; one of the two ids is left. An automatic change, so u + 1. */
    remap(d, map) { for (const c of d.ch) if (map[c.sub] && map[c.sub] !== c.sub) { c.sub = map[c.sub]; c.u++; } return d; },
    /* From a backup: what is newer on the device stays. subjects: the file's own, matched by name. */
    add(o, subjects) {
      const now = Date.now(), c = Core.cleanStudy(o, now), was = Core.canon(read()), map = {}; for (const s of subjects || []) if (!db.subjects.some(x => x.id === s.id)) { const m = db.subjects.find(x => x.name.toLowerCase() === s.name.toLowerCase()); if (m) map[s.id] = m.id; }
      for (const x of c.ch) if (map[x.sub]) x.sub = map[x.sub]; edit(d => { for (const k of ['ch', 'tag']) for (const x of c[k]) if (d.gone[x.id]) unbury(d, x); Object.assign(d, Core.mergeStudy(d, Object.assign(c, { gone: {} }), now)); }); return Core.canon(read()) !== was;
    } };
})();
