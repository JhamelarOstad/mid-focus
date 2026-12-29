/* Notes: how a note looks (Notes.show) and where it is written (Notes.editor). The marks and the lists are in core.js.
   In the editor the text stays exactly what is saved, marks included. A mark is only hidden while the caret is somewhere else. */
const Notes = (() => {
  'use strict';
  const TAG = { b: 'b', i: 'em', u: 'u', h: 'mark', s: 's' };
  /* The start of a note for its tile, with the marks gone. */
  function show(text, most) {
    let left = most || 700; const out = [];
    for (const l of Core.note(text.replace(/^\s*\n|\s+$/g, ''))) {
      const box = l.m ? el('span', { className: 'rest' }) : null, e = el('span', { className: 'ln' + (l.t ? ' ttl' : '') + (l.m ? ' li' : ''), style: l.m ? `--d:${l.d}` : '' }, l.m && el('span', { className: 'mk' }, l.m), box);
      for (const [t, f] of l.r) { let n = document.createTextNode(t.slice(0, Math.max(0, left))); left -= t.length; for (const k of f) n = el(TAG[k], {}, n); (box || e).append(n); }
      out.push(e); left -= 30; if (left <= 0) break;
    }
    return out;
  }

  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;');
  const spans = c => c.map(x => typeof x === 'string' ? esc(x) : `<span class="w ${x.k}"><i>${x.m}</i>${spans(x.c)}<i>${x.m}</i></span>`).join('');
  function html(text) {
    const L = text.split('\n'), t = Core.note(text)[0].t;
    return L.map((l, i) => { const p = Core.listOf(l), s = p ? `<span class="mk">${esc(l.slice(0, p.len))}</span>` + spans(Core.marks(p.text)) : spans(Core.marks(l)); return !i && t ? `<span class="ttl">${s}</span>` : s; }).join('\n') + (!text || text.endsWith('\n') ? '<br>' : '');
  }
  const ICONS = { bul: '<path d="M9 6.500h11M9 12h11M9 17.500h11"/><circle cx="4.500" cy="6.500" r="1"/><circle cx="4.500" cy="12" r="1"/><circle cx="4.500" cy="17.500" r="1"/>', num: '<path d="M10 6.500h10M10 12h10M10 17.500h10M3.500 4.800 5 4v5M3.300 14.800c.4-1.200 2.700-1.100 2.500.3-.1 1-2.500 2.200-2.500 3.400h2.700"/>', undo: '<path d="M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9"/>' };

  function editor(text, changed) {
    const MAX = 20000; let val = text, live = false, past = [], ahead = [], kind = '', kindAt = 0;
    const box = el('div', { className: 'ned', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Note', spellcheck: true, 'data-hint': 'Write anything…' });
    box.setAttribute('contenteditable', 'plaintext-only'); if (box.contentEditable !== 'plaintext-only') box.setAttribute('contenteditable', 'true');
    const range = () => { const s = getSelection(); return s.rangeCount && box.contains(s.anchorNode) && box.contains(s.focusNode) ? s.getRangeAt(0) : null; };
    const upTo = (n, o) => { const r = document.createRange(); r.setStart(box, 0); r.setEnd(n, o); return r.toString().length; };
    let last = [text.length, text.length];
    const sel = () => { const r = range(); if (r) { const a = upTo(r.startContainer, r.startOffset); last = [a, r.collapsed ? a : upTo(r.endContainer, r.endOffset)].map(x => Math.min(x, val.length)); } return last; };
    const spot = n => { const w = document.createTreeWalker(box, 4); let x, end = null; while ((x = w.nextNode())) { end = x; if (n <= x.length) return [x, n]; n -= x.length; } return end ? [end, end.length] : [box, 0]; };
    function pick(a, b) { last = [a, b]; lit(a, b); const [n, o] = spot(a), [m, q] = a === b ? [n, o] : spot(b); getSelection().setBaseAndExtent(n, o, m, q); }
    /* the marks around the caret show, the others hide */
    function lit(a, b) {
      const on = new Set(); if (a != null) { for (const w of box.querySelectorAll('.w')) { const s = upTo(w, 0), e = s + w.textContent.length, yes = a <= e && b >= s; w.classList.toggle('on', yes); if (yes && a > s && b < e) on.add(w.classList[1]); } } else for (const w of box.querySelectorAll('.on')) w.classList.remove('on');
      for (const k in keys) keys[k].setAttribute('aria-pressed', on.has(k));
    }
    const same = h => box.innerHTML.replace(/ on"/g, '"') === h;
    /* Only touches the page when a mark or a list really changed: phones' keyboards lose the word they are at otherwise. */
    function draw(a, b, force) { const h = html(val); box.classList.toggle('nil', !val); if (force || !same(h)) { box.innerHTML = h; } if (a != null) pick(a, b == null ? a : b); else lit(); }
    function save(what) { const now = Date.now(); if (what !== kind || now - kindAt > 1500 || what === 'step') past.push([val, ...last]); if (past.length > 200) past.shift(); kind = what; kindAt = now; ahead = []; }
    function put(t, a, b, what) { if (t.length > MAX) { toast('This note is full.'); t = t.slice(0, MAX); a = Math.min(a, MAX); b = Math.min(b == null ? a : b, MAX); } if (t !== val) save(what || 'step'); val = t; undoB.disabled = !past.length; draw(a, b, true); see(); changed(val); }
    const see = () => { const r = range(); if (!r) return; let q = r.getClientRects()[0]; if (!q) { const n = r.startContainer; q = (n.nodeType === 1 ? n : n.parentElement).getBoundingClientRect(); if (n === box || q.height > 60) { if (last[0] >= val.length - 1) box.scrollTop = box.scrollHeight; return; } } const v = box.getBoundingClientRect(); if (q.bottom > v.bottom - 8) box.scrollTop += q.bottom - v.bottom + 16; else if (q.top < v.top) box.scrollTop -= v.top - q.top + 16; };
    function step(from, to) { const x = from.pop(); if (!x) return; to.push([val, ...last]); val = x[0]; kind = ''; undoB.disabled = !past.length; draw(x[1], x[2], true); see(); changed(val); }
    const undo = () => { sync(); step(past, ahead); }, redo = () => { sync(); step(ahead, past); };
    /* A phone's keyboard changes the text while a word is still being written. Whatever comes next has to start from what stands there. */
    const sync = () => { const t = box.textContent; live = false; if (t !== val) { save('type'); val = t; } };
    const type = t => { sync(); const [a, b] = sel(); put(val.slice(0, a) + t + val.slice(b), a + t.length); };
    const enter = () => { sync(); const [a, b] = sel(), [t, c] = Core.enter(val, a, b); put(t, c); };
    /* What the browser typed by itself. In the middle of a word (soft) the page is left alone, or the keyboard would lose the word. */
    function typed(soft) {
      const t = box.textContent; if (t === val) return soft ? undefined : draw(...sel()); const was = val, [p, q] = last, by = t.length - was.length; live = !!soft;
      save(by > 0 ? 'type' : 'cut'); val = t; let [a, b] = sel(); undoB.disabled = false; box.classList.toggle('nil', !t);
      /* the browser may have put the caret on the other side of a hidden mark */
      if (p === q && p + by >= 0 && (by > 0 ? t.slice(0, p) + t.slice(p + by) === was : t === was.slice(0, p + by) + was.slice(p))) a = b = p + by;
      if (t.length > MAX) { put(t.slice(0, MAX), Math.min(a, MAX)); return; }
      /* a phone's keyboard may put the Enter in without asking */
      if (a === p + 1 && t[p] === '\n' && t === was.slice(0, p) + '\n' + was.slice(p)) { live = false; const [n, c] = Core.enter(was, p, p); val = n; draw(c, c, true); }
      else { const head = t.slice(t.lastIndexOf('\n', a - 1) + 1, a); if (t.length > was.length && /^[ \t]*[*-] $/.test(head)) { live = false; val = t.slice(0, a - 2) + '• ' + t.slice(a); draw(a, a, true); } else if (!soft) draw(a, b); }
      changed(val);
    }
    const fmt = m => { sync(); box.focus({ preventScroll: true }); pickBack(); const [a, b] = sel(), [t, x, y] = Core.toggleMark(val, a, b, m); put(t, x, y); }, pickBack = () => { if (!range()) pick(...last); };
    /* bullets or numbers for every selected line, or off again */
    function listing(num) {
      sync(); box.focus({ preventScroll: true }); pickBack(); const [a, b] = sel(), from = val.lastIndexOf('\n', a - 1) + 1; let to = val.indexOf('\n', b); if (to < 0) to = val.length;
      const L = val.slice(from, to).split('\n'), P = L.map(Core.listOf), is = p => p && /[•*-]/.test(p.mark) !== num, off = L.every((l, i) => is(P[i]) || L.length > 1 && !l.trim()); let n = 0, d0 = 0;
      const R = L.map((l, i) => { const p = P[i]; if (L.length > 1 && !l.trim()) return l; const r = off ? p.pre + p.text : (p ? p.pre : '') + (num ? ++n + '. ' : '• ') + (p ? p.text : l); if (!i) d0 = r.length - l.length; return r; }), t = R.join('\n');
      const grow = t.length - (to - from); put(val.slice(0, from) + t + val.slice(to), L.length > 1 ? from : Math.max(from, a + d0), L.length > 1 ? from + t.length : Math.max(from, b + grow));
    }
    const indent = by => { sync(); const [a, b] = sel(), from = val.lastIndexOf('\n', a - 1) + 1, l = val.slice(from).split('\n')[0]; if (!Core.listOf(l)) return false; if (by > 0) put(val.slice(0, from) + '  ' + val.slice(from), a + 2, b + 2); else { const n = l.match(/^ {0,2}/)[0].length; if (n) put(val.slice(0, from) + val.slice(from + n), Math.max(from, a - n), Math.max(from, b - n)); } return true; };

    const on = (n, f) => box.addEventListener(n, f);
    on('beforeinput', e => {
      const t = e.inputType; if (t === 'historyUndo' || t === 'historyRedo') { e.preventDefault(); return t === 'historyUndo' ? undo() : redo(); }
      if (e.cancelable && (t === 'insertParagraph' || t === 'insertLineBreak')) { e.preventDefault(); return enter(); }
      if (e.isComposing || live || !e.cancelable) { sel(); return; }
      else if (/^format/.test(t)) { e.preventDefault(); const m = { formatBold: '**', formatItalic: '*', formatUnderline: '_', formatStrikeThrough: '~~' }[t]; if (m) fmt(m); }
      else if (t === 'insertFromPaste' || t === 'insertFromDrop') { const d = e.dataTransfer && e.dataTransfer.getData('text/plain'); if (d) { e.preventDefault(); type(Core.longStr(d, MAX)); } }
      else {
        /* one letter: done here, because browsers may take the hidden marks beside it along */
        const [a, b] = sel(), back = t === 'deleteContentBackward'; if (a !== b || !back && t !== 'deleteContentForward') return;
        const r = back ? val.slice(Math.max(0, a - 24), a) : val.slice(a, a + 24); if (!r) return; e.preventDefault(); let n = back ? r.length - 1 : 0; if (back && /[\uDC00-\uDFFF]/.test(r[n]) && n) n--;
        let c = back ? r.slice(n) : [...r][0]; if (window.Intl && Intl.Segmenter) { const g = [...new Intl.Segmenter().segment(r)].map(x => x.segment), q = back ? g[g.length - 1] : g[0]; if (/\p{Extended_Pictographic}/u.test(q) || !back) c = q; }
        const f = back ? a - c.length : a; put(val.slice(0, f) + val.slice(f + c.length), f, f, 'cut');
      }
    });
    on('paste', e => { const d = e.clipboardData && e.clipboardData.getData('text/plain'); e.preventDefault(); if (d) type(Core.longStr(d, MAX)); });
    on('compositionstart', () => { live = true; sel(); }); on('compositionend', () => { live = false; typed(); });
    on('input', e => typed(e.isComposing || live));
    on('keydown', e => {
      if (e.isComposing) return; const k = e.key.toLowerCase(), c = (e.ctrlKey || e.metaKey) && !e.altKey;
      const f = c && k === 'z' ? (e.shiftKey ? redo : undo) : c && k === 'y' ? redo : c && k === 'b' ? () => fmt('**') : c && k === 'i' ? () => fmt('*') : c && k === 'u' ? () => fmt('_') : c && e.shiftKey && k === 'h' ? () => fmt('==') : null;
      if (f) { e.preventDefault(); f(); } else if (e.key === 'Tab' && !c && indent(e.shiftKey ? -1 : 1)) e.preventDefault();
    });
    const watch = () => { if (!live && box.isConnected) { if (range()) lit(...sel()); else lit(); } }; document.addEventListener('selectionchange', watch);

    const key = (label, face, fn) => el('button', { className: 'nk', type: 'button', 'aria-label': label, title: label, onclick: fn, on: { pointerdown: e => e.preventDefault(), mousedown: e => e.preventDefault() } }, face);
    const keys = { b: key('Bold', el('b', {}, 'B'), () => fmt('**')), i: key('Italic', el('em', {}, 'I'), () => fmt('*')), u: key('Underline', el('u', {}, 'U'), () => fmt('_')), h: key('Highlight', el('mark', {}, 'H'), () => fmt('==')) };
    const undoB = key('Undo', svg(ICONS.undo), undo); undoB.disabled = true;
    const bar = el('div', { className: 'nbar', role: 'toolbar', 'aria-label': 'Formatting' }, ...Object.values(keys), key('Bullets', svg(ICONS.bul), () => listing(false)), key('Numbers', svg(ICONS.num), () => listing(true)), undoB);
    draw();
    return { box, bar, value: () => live ? box.textContent.slice(0, MAX) : val, focus() { box.focus({ preventScroll: true }); pick(val.length, val.length); see(); }, done() { document.removeEventListener('selectionchange', watch); } };
  }
  return { show, editor };
})();
