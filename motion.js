/* Metro motion.
   Phones move like Windows Phone (turnstile, pivot, tilt); wide screens like the Windows 8 Start screen (tile sweep, flip and grow).
   Turnstile, slide, press and header timings are Microsoft's own, from WinJS 4.4 (MIT); the tilt is the Windows Phone toolkit's.
   Runs only in the Metro theme, never with reduced motion and not on a TV. A tap while something still moves takes it to its end at once.
   A page that is opened in another way (Cards.open, a study room) just changes, without any of this. */
const MetroMotion = (() => {
  const T = {
    in: { duration: 300, easing: 'cubic-bezier(.01,.975,.4775,.9775)' },   // turnstile in
    out: { duration: 128, easing: 'cubic-bezier(.4925,.01,.7675,-.01)' },  // turnstile out
    slideIn: { duration: 350, easing: 'cubic-bezier(.17,.79,.215,1.0025)' },
    head: { duration: 250, easing: 'ease-out' },                            // pivot titles
    press: { duration: 167, easing: 'cubic-bezier(.1,.9,.2,1)' },
    page: 'cubic-bezier(.1,.9,.2,1)',
    gap: 50, spread: 170,          // Microsoft waits 50 ms between items; many items share `spread` so nobody waits
    tilt: .3, sink: 25,            // radians, px
    sweep: 620, column: 60, tile: 'cubic-bezier(.15,.7,.2,1)', grow: 380, splash: 110
  };
  const $ = s => document.querySelector(s), root = document.documentElement;
  const on = () => root.classList.contains('metro') && !onTv && !matchMedia('(prefers-reduced-motion:reduce)').matches;
  const wide = () => innerWidth >= 860;
  let busy = false, from = null;    // from: the tile that opened the page
  /* fast: somebody tapped again, so everything that still comes is over at once */
  let fast = false, wake = () => {}; const live = new Set();
  const wait = ms => fast ? Promise.resolve() : new Promise(r => { const t = setTimeout(r, ms); wake = () => { clearTimeout(t); r(); }; });
  const play = (e, k, o) => { const a = e.animate(k, { fill: 'both', ...o }); live.add(a); const gone = () => live.delete(a); a.finished.then(gone, gone); if (fast) a.finish(); return a; };
  const hurry = () => { fast = true; wake(); for (const a of [...live]) try { a.finish(); } catch (e) {} };
  /* A page in the background may never say that a movement is over, and a page must never stay stuck half way. */
  const all = async a => { await Promise.race([Promise.all(a.map(x => x.finished.catch(() => {}))), new Promise(r => setTimeout(r, 2000))]); };
  const drop = a => a.forEach(x => x.cancel());
  const seen = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight; };

  document.head.append(Object.assign(document.createElement('style'), { textContent: `
.metro .g.enter{animation:none}
.metro body.mm{overflow:hidden}.metro body.mm dialog{overflow:hidden!important}
#mm-fly{position:fixed;inset:0;width:auto;height:auto;margin:0;padding:0;border:0;background:none;overflow:visible;pointer-events:none;perspective:1600px}
#mm-fly>div{position:absolute;inset:0;transform-style:preserve-3d}
#mm-fly .f,#mm-fly .b{position:absolute;inset:0;backface-visibility:hidden;overflow:hidden}
#mm-fly .b{display:grid;place-items:center;color:#fff;transform:rotateY(180deg)}
#mm-fly .b svg{width:120px;height:120px;fill:none;stroke:currentColor;stroke-width:1.5}
#mm-splash{position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:#AA00FF}
#mm-splash svg,#mm-splash img{width:112px;height:112px}
.metro #nav{overflow:hidden}
@media(max-width:859px){.metro #nav button{order:var(--o,0)}}
.metro #streak .mm-back{position:absolute;inset:0;padding:12px;background:#A80059;backface-visibility:hidden;transform:rotateX(180deg);display:block;text-align:left}
.metro #streak .mm-back em{font-style:normal;font-weight:300;font-size:min(38px,9.2vw);line-height:48px;letter-spacing:-.02em}
.metro #streak.mm-live{transform-style:preserve-3d}` }));

  /* what moves on a page, top to bottom */
  function items(head) {
    const d = $('dialog[open]'); let l;
    if (d) l = [...d.querySelectorAll('.in>*')].flatMap(e => e.matches('.box') ? [...e.children] : [e]);
    else {
      const p = document.querySelector('.page:not([hidden])');
      l = [...(head ? [$('header'), $('#nav')] : []), ...(p.id === 'p-timer' ? [...p.querySelectorAll('.slot')].flatMap(s => s.querySelector('.hero') ? [...s.querySelector('.hero').children] : [s]) : [...p.children].flatMap(e => e.matches('.duo') && getComputedStyle(e).display !== 'none' ? [...e.children] : [e]))];
    }
    return l.filter(seen).map(e => [e, e.getBoundingClientRect()]).sort((a, b) => a[1].top - b[1].top || a[1].left - b[1].left).map(x => x[0]);
  }

  /* ---------- Windows Phone ---------- */
  function turnstile(list, a, b, t, last) {
    const spread = b ? T.spread : 120;
    if (last) list = [...list.filter(e => e !== last && !last.contains(e) && !e.contains(last)), last];
    const gap = Math.min(T.gap, spread / Math.max(1, list.length - 1));
    return list.map((e, i) => { const r = e.getBoundingClientRect(); e.style.transformOrigin = `${-(40 + r.left)}px ${innerHeight / 2 - r.top}px`; return [e, i]; }).map(([e, i]) =>
      play(e, [{ transform: `perspective(600px) rotateY(${a}deg)`, opacity: a ? 0 : 1, offset: 0 }, { opacity: 1, offset: a ? .01 : .99 }, { transform: `perspective(600px) rotateY(${b}deg)`, opacity: b ? 0 : 1, offset: 1 }], { ...t, delay: i * gap + (e === last ? 60 : 0) }));
  }
  const tidy = l => l.forEach(e => { e.style.transformOrigin = ''; });
  async function turn(change, back, last, head = true) {
    const o = items(head), l1 = last && o.find(e => e === last || e.contains(last)), a = turnstile(o, 0, back ? 80 : -50, T.out, l1);
    await all(a); tidy(o); change(); drop(a);
    const n = items(head), b = turnstile(n, back ? -50 : 80, 0, T.in); await all(b); drop(b); tidy(n);
  }

  /* pivot: the chosen title slides to the left edge, and the ones that left come round on the right */
  const shown = () => [...$('#nav').querySelectorAll('button:not([data-ghost])')].filter(b => !b.hidden);
  const nth = b => +b.style.getPropertyValue('--o') || 0;
  function order(p) { const l = shown(), i = l.findIndex(b => b.dataset.p === p); l.forEach((b, j) => b.style.setProperty('--o', on() ? (j - i + l.length) % l.length : 0)); }
  function titles(p, side) {
    const nav = $('#nav'), l = shown().sort((a, b) => nth(a) - nth(b)), x0 = l[0].offsetLeft, ghost = b => { const c = b.cloneNode(true); c.dataset.ghost = 1; c.style.setProperty('--o', 50); c.tabIndex = -1; c.setAttribute('aria-hidden', 'true'); nav.append(c); return c; };
    let g = [], dx, k;
    if (side > 0) { const t = l.find(b => b.dataset.p === p); g = l.slice(0, l.indexOf(t)).map(ghost); dx = t.offsetLeft - x0; k = [0, -dx]; }
    else { const old = l[0]; order(p); const now = shown().sort((a, b) => nth(a) - nth(b)); g = now.slice(0, now.indexOf(old)).map(ghost); dx = old.offsetLeft - x0; k = [-dx, 0]; }
    const a = [...nav.querySelectorAll('button')].map(b => play(b, [{ transform: `translateX(${k[0]}px)` }, { transform: `translateX(${k[1]}px)` }], T.head));
    return [a, () => { order(p); drop(a); g.forEach(x => x.remove()); }];
  }
  /* the same for a swipe, where the page itself already follows the finger */
  const swiped = (p, side) => { if (!on() || wide()) return order(p); const [a, end] = titles(p, side); all(a).then(end); };
  async function pivot(p, change, side) {
    const [ta, end] = titles(p, side), o = items(false), w = innerWidth, a = o.map(e => play(e, [{ transform: 'none' }, { transform: `translateX(${-side * w}px)` }], { duration: 110, easing: 'cubic-bezier(.4,0,1,1)' }));
    await all(a); change(); drop(a);
    const n = items(false), b = n.map((e, i) => play(e, [{ transform: `translateX(${side * (w + Math.min(i, 5) * 70)}px)` }, { transform: 'none' }], T.slideIn));
    await Promise.all([all(ta).then(end), all(b)]); drop(b);
  }

  /* ---------- Windows 8 Start screen ---------- */
  function sweep(side = 1, far = 1) {
    const l = items(false), cols = [...new Set(l.map(e => Math.round(e.getBoundingClientRect().left / 60)))].sort((a, b) => side * (a - b));
    const a = l.map(e => { const c = cols.indexOf(Math.round(e.getBoundingClientRect().left / 60)); return play(e, [{ transform: `translateX(${side * far * (520 + c * 260)}px)`, opacity: 0 }, { opacity: 1, offset: .12 }, { transform: 'none', opacity: 1 }], { duration: T.sweep, delay: c * T.column, easing: T.tile }); });
    if (far === 1) a.push(play($('#nav'), [{ transform: `translateX(${side * 260}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: T.sweep + 180, easing: T.page }));
    return a;
  }
  /* the tile turns over while it grows, and its back is the page's colour */
  async function fly(tile, icon, colour, change, back) {
    if (!HTMLElement.prototype.showPopover) return change();   // browsers from before 2024 can't lay it over a dialog
    if (back) change();   // the tile has to be on the page before it can be measured
    colour = colour || getComputedStyle(tile).backgroundColor;
    const r = tile.getBoundingClientRect(), W = innerWidth, H = innerHeight, box = document.createElement('div'); box.id = 'mm-fly'; box.popover = 'manual';
    const c = tile.cloneNode(true); c.removeAttribute('id'); c.style.cssText = `position:absolute;left:0;top:0;width:${r.width}px;height:${r.height}px;margin:0;min-height:0;transform-origin:0 0;transform:scale(${W / r.width},${H / r.height});--tile:${colour};background:${colour};color:#fff;padding:12px;font:inherit`;
    const f = document.createElement('div'), b = document.createElement('div'), card = document.createElement('div'); f.className = 'f'; f.style.background = colour; b.className = 'b'; b.style.background = colour; b.innerHTML = icon; f.append(c); card.append(f, b); box.append(card); document.body.append(box);
    const small = `translate(${r.left + r.width / 2 - W / 2}px,${r.top + r.height / 2 - H / 2}px) scale(${r.width / W},${r.height / H})`;
    /* the size changes on the way, so the icon is squashed back to its own shape */
    const g = b.firstElementChild, k = [{ transform: `${small} rotateY(0deg)` }, { transform: 'translate(0px,0px) scale(1,1) rotateY(180deg)' }], fix = [{ transform: `scale(${Math.min(1, r.width / W) / (r.width / W) * .4},${.4 * (r.width / W) / (r.height / H)})` }, { transform: 'none' }];
    const o = { duration: T.grow, easing: 'cubic-bezier(.3,.1,.2,1)' };
    if (back) { k.reverse(); fix.reverse(); } box.showPopover(); tile.style.visibility = 'hidden';
    const a = [play(card, k, o), play(g, fix, o)]; await all(a);
    tile.style.visibility = '';
    if (!back) { await wait(T.splash); change(); box.hidePopover(); box.showPopover(); const e = items(true).map((x, i) => play(x, [{ transform: 'translateX(100px)' }, { transform: 'none' }], { duration: 600, delay: Math.min(i, 4) * 40, easing: T.page })); await all([play(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 167 })]); box.remove(); await all(e); drop(e); }
    else box.remove();
  }

  /* ---------- hooks ---------- */
  const PAGES = ['timer', 'stats', 'style', 'friends'], open = p => { go(p); clearTimeout(goT); show(p, 0); order(p); };
  const iconOf = p => $(`#nav [data-p=${p}] svg`).outerHTML;
  let turnOf = Promise.resolve();
  function run(f) {
    if (busy) return; busy = true; fast = false; hurryLive(); document.body.classList.add('mm');
    turnOf = (async () => { try { await f(); } catch (e) { drop([...live]); throw e; } finally { document.body.classList.remove('mm'); busy = fast = false; const x = $('#mm-fly'); if (x) x.remove(); } })(); return turnOf;
  }
  addEventListener('pointerdown', () => { if (busy) hurry(); }, true);
  addEventListener('click', e => {
    if (!on() || black) return; const t = e.target.closest?.('#today,#streak,#week,#nav button,#settings,dialog .x'); if (!t) return;
    const set = $('dialog[open][aria-label=Settings]'); if (t.matches('.x') && !set) return;
    e.stopImmediatePropagation(); e.preventDefault(); if (busy) { hurry(); turnOf.finally(() => t.click()); return; }
    const accent = '#AA00FF';
    if (t.matches('.stat,.week')) { from = t; return run(() => wide() ? fly(t, iconOf('stats'), 0, () => open('stats')) : turn(() => open('stats'), false, t)); }
    if (t.id === 'settings') return run(() => wide() ? fly(t, t.innerHTML, accent, settingsSheet) : turn(settingsSheet, false, t));
    if (t.matches('.x')) return run(() => wide() ? fly($('#settings'), $('#settings').innerHTML, accent, closeSheet, true) : turn(closeSheet, true));
    const p = t.dataset.p, side = Math.sign(PAGES.indexOf(p) - PAGES.indexOf(page)); if (p === 'timer' && from && wide()) return back(); from = null; if (!side) return;
    run(() => wide() ? (open(p), (async a => { await all(a); drop(a); })(sweep(side, .45))) : pivot(p, () => { go(p); clearTimeout(goT); show(p, 0); }, side));
  }, true);
  /* back to the tile that was opened */
  const back = () => !on() || busy ? go('timer') : run(() => { const t = from; from = null; return wide() && t ? fly(t, iconOf('stats'), 0, () => open('timer'), true) : turn(() => open('timer'), true); });

  /* Android's back button closes Settings the way its own button does */
  const shut = () => { const x = $('dialog[open][aria-label=Settings] .x'); x && on() && !busy ? x.click() : closeSheet(); };

  /* tiles lean towards the finger */
  let held = null;
  addEventListener('pointerdown', e => {
    if (!on() || busy) return; const t = e.target.closest?.('.stat,.week,.btn,.chip'); if (!t) return;
    const r = t.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width * 2 - 1, ny = (e.clientY - r.top) / r.height * 2 - 1, m = Math.hypot(nx, ny) / Math.SQRT2, sum = Math.abs(nx) + Math.abs(ny) || 1, ang = Math.min(1, m) * T.tilt * 180 / Math.PI;
    const k = wide() ? 'scale(.975)' : `perspective(700px) translateZ(${-(1 - m) * T.sink}px) rotateX(${-ang * Math.abs(ny) / sum * Math.sign(ny)}deg) rotateY(${ang * Math.abs(nx) / sum * Math.sign(nx)}deg)`;
    held = [t, k, play(t, [{ transform: wide() ? 'none' : 'perspective(700px)' }, { transform: k }], wide() ? T.press : { duration: 60, easing: 'ease-out' })];
  }, true);
  const free = () => { if (!held) return; const [t, k, a] = held; held = null; const b = play(t, [{ transform: k }, { transform: wide() ? 'none' : 'perspective(700px)' }], { duration: wide() ? 167 : 100, delay: wide() ? 0 : 40, easing: 'ease-out' }); b.finished.then(() => { a.cancel(); b.cancel(); }, () => {}); };
  addEventListener('pointerup', free, true); addEventListener('pointercancel', free, true);

  /* the Streak tile turns over to the best streak, now and then, but never while the timer runs */
  let flipping = false, unflip = () => {}; const hurryLive = () => { if (!flipping) return; unflip(); for (const a of [...live]) a.finish(); setTimeout(() => { for (const a of [...live]) a.finish(); }); };
  setInterval(() => { if (!on() || busy || held || black || tm.run || document.hidden || page !== 'timer' || sheetOpen()) return; const n = Core.bestStreak(allDays(Date.now()), offDays()); if (n > 0) flipLive(n + (n === 1 ? ' day' : ' days'), 'Best streak'); }, 14000);
  async function flipLive(text, small) {
    const s = $('#streak'); if (!s || busy || flipping) return; flipping = true;
    const b = document.createElement('span'); b.className = 'mm-back'; b.innerHTML = '<em></em><small></small>'; b.firstChild.textContent = text; b.lastChild.textContent = small; s.append(b); s.classList.add('mm-live');
    const face = s.firstElementChild, spin = (f, t) => { const o = { duration: 550, easing: 'cubic-bezier(.45,.05,.3,1)' }; return [play(s, [{ transform: `perspective(700px) rotateX(${f}deg)` }, { transform: `perspective(700px) rotateX(${t}deg)` }], o), play(face, [{ opacity: f ? 0 : 1 }, { opacity: f ? 0 : 1, offset: .5 }, { opacity: t ? 0 : 1, offset: .501 }, { opacity: t ? 0 : 1 }], { duration: 550 })]; };
    const a = spin(0, 180); await all(a); await new Promise(r => { const t = setTimeout(r, 1900); unflip = () => { clearTimeout(t); r(); }; }); const c = spin(180, 0); await all(c); drop(a); drop(c); b.remove(); s.classList.remove('mm-live'); flipping = false; unflip = () => {};
  }

  async function launch(logo) {
    const s = document.createElement('div'); s.id = 'mm-splash'; s.innerHTML = `<img alt="" src="${logo || 'icons/logo-dark.svg'}">`; document.body.append(s); order(page);
    await run(async () => {
      await wait(420);
      if (wide()) { const a = sweep(); s.remove(); await all(a); drop(a); }
      else { const h = play(s.firstChild, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.9)', opacity: 0 }], { duration: 90 }); await all([h]); const n = items(true), a = turnstile(n, 80, 0, T.in); s.remove(); await all(a); drop(a); tidy(n); }
    });
  }
  addEventListener('midfocus-look', () => order(page)); order(page);
  /* Opening the app. Not when it was only loaded again, or opened for something. */
  { const nav = performance.getEntriesByType('navigation')[0]; if (on() && !document.hidden && page === 'timer' && !black && !sheetOpen() && !tm.run && !location.search && !location.hash && !(nav && nav.type === 'reload')) launch(); }
  return { launch, back, shut, flipLive, order, swiped, on, get busy() { return busy; } };
})();
