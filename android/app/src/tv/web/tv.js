/* TV app only. Runs after the web app's own scripts and native.js: moves the focus with the remote, trims what a TV can't use,
   and draws the scan sign-in. */
(() => {
  'use strict';
  const CAN = 'button,a[href],select,input:not([type=number]):not([type=file]):not([type=color]),[tabindex="0"]', DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const seen = e => !e.disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const all = r => r ? [...r.querySelectorAll(CAN)].filter(seen) : [];
  const toastEl = $('#toast'), here = () => $('#p-' + page), isText = e => e && e.tagName === 'INPUT' && !['checkbox', 'range', 'date'].includes(e.type);
  /* The open page or sheet first; the top bar and a message only when nothing is left in that direction. */
  const groups = () => { const t = toastEl.classList.contains('show') ? [all(toastEl)] : []; return dlg.open ? [all(dlg), ...t] : [all(here()), [...all($('header')), ...all($('#nav'))], ...t]; };
  let keepLast = null, last = null, lastBox = null, lastText = '';
  const name = e => e.getAttribute('aria-label') || e.textContent;
  function focus(e) { if (!e) return false; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); note(e); return true; }
  function note(e) { last = e; lastBox = e.getBoundingClientRect(); lastText = name(e); }
  function best(list, from, [dx, dy]) {
    let win = null, low = Infinity;
    for (const e of list) {
      if (e === last) continue; const b = e.getBoundingClientRect();
      const gap = dx ? (dx > 0 ? b.left - from.right : from.left - b.right) : (dy > 0 ? b.top - from.bottom : from.top - b.bottom); if (gap < -8) continue;
      const side = dx ? Math.max(0, b.top - from.bottom, from.top - b.bottom) : Math.max(0, b.left - from.right, from.left - b.right);
      if (dx && side > 0) continue; /* left and right stay in the row */
      const off = dx ? Math.abs((b.top + b.bottom - from.top - from.bottom) / 2) : Math.abs((b.left + b.right - from.left - from.right) / 2), s = Math.max(0, gap) + side * (dlg.open ? .15 : 2) + off * (dlg.open ? .05 : .2);
      if (s < low) { low = s; win = e; }
    }
    return win;
  }
  const scroller = () => dlg.open ? dlg : here();
  function move(d) {
    const a = document.activeElement, g = groups(), mine = g.find(l => l.includes(a));
    if (!mine) return first();
    note(a); const from = lastBox, box = scroller(), view = box.getBoundingClientRect(), inBox = box.contains(a);
    let e = best(mine, from, d);
    /* Far away, with text in between: scroll there first so nothing is skipped unread. */
    if (d[1] && inBox) { const r = e && e.getBoundingClientRect(), y = box.scrollTop; if (!r || r.top > view.bottom + 60 || r.bottom < view.top - 60) { box.scrollTop += d[1] * Math.min(200, view.height * .5); if (box.scrollTop !== y) return; } }
    if (!e && d[1]) for (const l of g) if (l !== mine && (e = best(l, from, d))) break;
    /* From the top bar down into the page: take its main button, not whatever is nearest. */
    if (e && d[1] > 0 && !dlg.open && page === 'timer' && !mine.includes($('#play')) && here().contains(e)) e = $('#play');
    if (e && d[1] < 0 && !dlg.open && $('#nav').contains(e)) e = $('#nav [aria-current]') || e;
    focus(e);
  }
  function first() {
    if (dlg.open) { const l = all(dlg), small = dlg.scrollHeight <= dlg.clientHeight + 10; return focus((small && l.find(e => e.classList.contains('pri'))) || l.find(e => !e.classList.contains('x') && !isText(e)) || l[0]); }
    return focus(page === 'timer' ? $('#play') : all(here())[0] || $('#nav [aria-current]'));
  }
  /* The app redraws whole pages; put the focus back on the same button, or the nearest one. */
  function rescue() {
    if (black || document.hidden) return; const a = document.activeElement, l = groups().flat();
    if (a && a !== document.body && l.includes(a)) return;
    if (last && l.includes(last)) return focus(last);
    if (dlg.open && (!lastBox || !last || !dlg.contains(last) && last.isConnected)) return first();
    if (!lastBox) return first();
    const near = e => { const b = e.getBoundingClientRect(); return Math.hypot(b.left - lastBox.left, b.top - lastBox.top) + (name(e) === lastText ? 0 : 400); };
    const pool = groups()[0].length ? groups()[0] : l; focus(pool.reduce((w, e) => !w || near(e) < near(w) ? e : w, null));
  }
  let due = 0; const soon = () => { if (!due) due = requestAnimationFrame(() => { due = 0; rescue(); }); };
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'disabled'] });

  /* Text fields open the keyboard on OK, not as soon as the focus passes over them. */
  let edit = null;
  const lockText = r => { for (const f of r.querySelectorAll('input')) if (isText(f) && f !== edit) f.readOnly = true; };
  function stopEdit() { if (edit) { edit.readOnly = true; edit = null; } }
  document.addEventListener('focusin', e => { if (e.target.matches(CAN) && groups().flat().includes(e.target)) note(e.target); if (edit && e.target !== edit) stopEdit(); if (isText(e.target) && e.target !== edit) e.target.readOnly = true; });
  const fire = (e, ...t) => { for (const n of t) e.dispatchEvent(new Event(n, { bubbles: true })); };
  addEventListener('keydown', e => {
    if (black) return; /* the app itself leaves the black screen on any key */
    const a = document.activeElement, d = DIR[e.key], ok = e.key === 'Enter', eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (edit) { if (d && d[1]) { stopEdit(); eat(); move(d); } else if (ok) { e.preventDefault(); setTimeout(stopEdit); } return; } /* prevented, or the same press would also click the button behind the closing sheet */
    if (d) {
      eat();
      if (d[0] && a && a.type === 'range') { const s = +a.step || 1, v = Math.max(+a.min, Math.min(+a.max, +a.value + d[0] * s)); if (v !== +a.value) { a.value = v; fire(a, 'input', 'change'); } return; }
      return move(d);
    }
    if (!ok || !a) return;
    if (isText(a)) { if (e.repeat) return eat(); eat(); edit = a; a.readOnly = false; a.focus(); MidNative.keyboard(); }
    else if (a.type === 'checkbox') { eat(); if (!e.repeat) a.click(); }
    else if (a.type === 'date') { eat(); try { a.showPicker(); } catch (x) { a.click(); } }
    else if (a.tagName === 'SELECT') { eat(); a.selectedIndex = (a.selectedIndex + 1) % a.options.length; fire(a, 'change'); }
    else if (a.tagName === 'A') { eat(); read(a.getAttribute('href'), a.textContent); }
    else if (e.repeat && !a.closest('.step')) eat();
  }, true);
  /* Privacy and licence pages open as a sheet, since a TV has no browser to send them to. */
  async function read(url, title) {
    if (!/^[\w./-]+$/.test(url)) return;
    try { const r = await fetch(url.endsWith('/') ? url + 'index.html' : url); if (!r.ok) throw 0; const t = await r.text(), h = new DOMParser().parseFromString(t, 'text/html'); for (const x of h.querySelectorAll('script,style')) x.remove(); const base = url.replace(/[^/]*$/, '');
      for (const x of h.querySelectorAll('br')) x.replaceWith('\n');
      const kids = []; for (const x of h.body.querySelectorAll('h1,h2,h3,p,li,pre')) {
        if (x.querySelector('p,li') || x.tagName === 'H1') continue; kids.push(el(/^H/.test(x.tagName) ? 'h3' : 'p', { style: 'white-space:pre-line' }, x.textContent.trim()));
        const links = [...x.querySelectorAll('a[href]')].filter(k => /^[\w./-]+(\.txt|\.html|\/)$/.test(k.getAttribute('href')));
        if (links.length) kids.push(el('div', { className: 'chips', style: 'margin:0' }, links.map(k => el('button', { className: 'chip', onclick: () => read(base + k.getAttribute('href'), k.textContent) }, k.textContent))));
      }
      sheet(title, /\.txt$/.test(url) ? [el('p', { className: 'sub', style: 'white-space:pre-wrap' }, t)] : kids);
    }
    catch (e) { toast('That page isn’t in this version.'); }
  }

  /* ---- words and rows that don't fit a TV ---- */
  const SAY = [[/\bTap\b/g, 'Choose'], [/\btap\b/g, 'choose'], [/on this device/g, 'on this TV'], [/Same history|the same history/g, 'the same history']];
  function adapt(root) {
    const drop = (s, re) => { for (const e of [root, ...root.querySelectorAll(s)]) if (e.matches(s) && re.test(e.textContent)) e.remove(); };
    drop('p.sub', /^To install|^If your phone is locked|^Turn your phone’s brightness/); drop('.set', /^(Full screen while running|Vibrate|Ring like an alarm|Notifications|Exact alarms|Run without battery limits|Dim the screen too|Haptics)/); drop('.box', /^$/); drop('button.btn', /^(Export|Import|Save image|Share|Export first|Install the app)$/);
    for (const e of root.querySelectorAll('label.sw')) e.remove();
    for (const e of root.querySelectorAll('.btns')) if (!e.children.length) e.remove();
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) { let t = w.currentNode.data; for (const [a, b] of SAY) t = t.replace(a, b); if (t.startsWith('Your history is kept on this TV.')) t = 'Your history is kept on this TV. Removing the app erases it, so turn on sync to keep a copy in your Google Drive.'; if (t !== w.currentNode.data) w.currentNode.data = t; }
    lockText(root);
  }
  const plain = window.sheet; window.sheet = function (title, kids, shut) { plain(title, kids, shut); adapt(dlg); if (!keepLast) keepLast = last; first(); };
  new MutationObserver(m => { for (const x of m) for (const n of x.addedNodes) if (n.nodeType === 1 && n.isConnected) adapt(n); }).observe($('#app'), { childList: true, subtree: true });
  new MutationObserver(m => { for (const x of m) for (const n of x.addedNodes) if (n.nodeType === 1 && n.isConnected && n.parentNode !== dlg) adapt(n); }).observe(dlg, { childList: true, subtree: true });
  adapt($('#app'));
  /* Closing a sheet goes back to the button that opened it. */
  dlg.addEventListener('close', () => { if (dlg.open) return; if (keepLast) { last = keepLast; keepLast = null; } soon(); });


  /* ---- scan sign-in ---- */
  /* The sign-in itself is in signin.js, shared with the phone app. This only draws it for the sofa: a QR code to scan with a phone. */
  const SCAN = 'Sign in with your phone'; let from = '', stop = null, clock = 0;
  function showScan({ url, number, until, cancel }) {
    if (!stop) from = dlg.open ? dlg.getAttribute('aria-label') : ''; endScan();
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    const left = el('b', { className: 'tvleft' }), say = () => { const s = Math.max(0, Math.round((until - Date.now()) / 1000)); left.textContent = `Works for ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} more.`; };
    say(); clock = setInterval(say, 1000);
    sheet(SCAN, [el('div', { className: 'tvscan' }, el('div', { className: 'tvqr' }, drawQr(q)), el('div', {}, el('p', {}, '1. Scan this with your phone’s camera.'), el('p', {}, '2. Sign in with Google there.'), el('p', {}, '3. Choose this number on your phone:'), el('strong', { className: 'tvcode' }, String(number)), left)), btn('Cancel', closeSheet)], () => { const f = stop; endScan(); if (f) f(); });
    stop = cancel;
  }
  const endScan = () => { clearInterval(clock); stop = null; };
  function hideScan() { const mine = dlg.open && dlg.getAttribute('aria-label') === SCAN; endScan(); if (mine) from === 'Settings' ? settingsSheet() : closeSheet(); }
  function drawQr(q) {
    const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    const t = document.createElement('template'); t.innerHTML = `<svg viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR code"><path d="${d}" fill="#000" stroke="none"/></svg>`; return t.content.firstChild;
  }
  document.head.append(el('script', { src: 'qrcode.js' }));
  if (window.AppSignIn) { AppSignIn.kind = 't'; AppSignIn.open = showScan; AppSignIn.close = hideScan; }

  /* The remote's Back button. Returns false when the app itself should close. */
  Native.back = () => {
    if (black) { leaveBlack(); return true; } if (edit) { stopEdit(); return true; }
    if (dlg.open) { closeSheet(); return true; }
    if (page !== 'timer') { go('timer'); last = null; setTimeout(first, 60); return true; } /* the page comes a moment after go() */ return false;
  };
  /* Play and pause on the remote, sent by TvActivity. */
  window.tvPlay = () => { if (!sheetOpen()) tm.run ? pause() : start(); };
  /* A TV has one volume, so the ring follows it instead of the alarm volume. */
  if (MidNative.get('alarm') === null) MidNative.set('alarm', '0');
  /* Always 960 wide, also on TV boxes that report another size. */
  $('meta[name=viewport]').content = 'width=960';
  first();
})();
