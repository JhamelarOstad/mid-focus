/* Focus companions: they sleep in the corner of the black screen while you focus and wake up on breaks.
   Zimi comes with the app. The animals are small files, fetched to preview, and kept offline only after "Download". */
const Pals = (() => {
  /* file: [version, bytes]. Filled in by tools/build.sh. */
  const FILES = { budgie: ['8a749517', 15317], capybara: ['7a6a667b', 16118], cat: ['3f594a4a', 15144], dog: ['67a272f2', 16468], kit: ['02d4cf4b', 31770], owl: ['60910f33', 14802], panda: ['2181d4fd', 16037], raven: ['ea5e76b7', 12907], squirrel: ['13bb7093', 25123], zimi: ['0d8987ea', 81889] };
  const NAMES = { zimi: 'Zimi', squirrel: 'Squirrel', cat: 'Cat', dog: 'Dog', capybara: 'Capybara', raven: 'Raven', owl: 'Owl', budgie: 'Budgie', panda: 'Panda' };
  const OWN = ['zimi'], BOX = 'mfpals';
  const got = () => store.get('pals') || {};
  const have = id => OWN.includes(id) || !!got()[id];
  const src = (id, v) => `companions/${id}.js?v=${v || FILES[id][0]}`;
  const active = () => st.pal === 'none' ? '' : have(st.pal) ? st.pal : OWN[0];

  /* ---- files ---- */
  async function save(ids) {
    if (!window.caches) throw Error('This browser can’t keep downloads. Private windows usually don’t.');
    const box = await caches.open(BOX);
    for (const id of ids) {
      let r; try { r = await fetch(src(id), { cache: 'reload' }); } catch (e) { throw Error('No internet. Try again when you’re online.'); }
      if (!r.ok || !/javascript/.test(r.headers.get('Content-Type') || '')) throw Error('The download didn’t work. Try again in a minute.');
      try { await box.put(src(id), r); } catch (e) { throw Error('There’s no space left for the download.'); }
    }
    const old = got(), now = Object.assign({}, old); for (const id of ids) now[id] = FILES[id][0]; store.set('pals', now);
    for (const id of ids) if (old[id] && old[id] !== now[id]) await box.delete(src(id, old[id]));
  }
  async function drop(ids) {
    const g = got(), box = window.caches && await caches.open(BOX);
    for (const id of ids) { if (box && g[id]) await box.delete(src(id, g[id])); delete g[id]; } store.set('pals', g);
  }
  /* After an app update the downloaded ones move to their new versions, all together. */
  let fresh = null;
  const refresh = () => fresh || (fresh = (async () => { const g = got(), l = Object.keys(g).filter(id => FILES[id]); if (l.some(id => g[id] !== FILES[id][0])) await save(l); })().catch(e => { fresh = null; }));
  const tags = {};
  /* Downloaded ones are read straight from the saved copy, so this also works where there is no service worker (the Android apps). */
  async function kept(id) { const v = got()[id]; if (!v || !window.caches) return ''; try { const r = await (await caches.open(BOX)).match(src(id, v)); return r ? URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' })) : ''; } catch (e) { return ''; } }
  const script = id => tags[id] || (tags[id] = kept(id).then(own => new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = own || src(id); s.onload = () => { if (own) URL.revokeObjectURL(own); ok(); };
    s.onerror = () => { delete tags[id]; s.remove(); no(Error(`Couldn’t load the preview. Check your internet.`)); }; document.head.append(s);
  })));
  async function load(id) { if (!have(id)) await refresh(); await script('kit'); await script(id); return Companions[id]; }

  /* ---- on the black screen ---- */
  let live = null, turn = 0;
  const mood = () => tm.run && tm.mode === 'pomo' && tm.phase !== 'focus' && !lowBat() ? 'awake' : 'sleep';
  async function enter() {
    closeView(); const id = active(), n = ++turn; if (!id) return;
    try { const c = await load(id); if (n !== turn) return; $('#black').classList.add('pal');
      live = c.mount($('#pal'), { color: st.palColor, under: $('#under'), mode: mood(), onplace: room }); draw(); } catch (e) {}
  }
  /* Zimi's room tells how much space it leaves for the timer. */
  function room(p) { const f = p.free, s = $('#shift').style; s.cssText = `left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px;right:auto;bottom:auto`; s.setProperty('--bw', f.w * .84 + 'px'); s.setProperty('--max', Math.min(230, f.h * .5) + 'px'); }
  /* Every second. Zimi's desk clock shows the time too. */
  function update(text, left) { if (!live) return; live.set(mood()); if (live.time) live.time(text, left); }
  /* The picture stays while the black fades away. */
  function leave() { const n = ++turn, was = live; live = null; setTimeout(() => { if (was) was.stop(); if (n === turn) { $('#black').classList.remove('pal'); $('#shift').style.cssText = ''; } }, calm.matches ? 0 : 480); }
  /* Moves the whole scene a little every minute, against burn-in. It is drawn a touch larger, so an edge that touches the screen's never shows a gap. */
  function shift(a) { const by = 9, big = 1 + 2 * by / Math.min(innerWidth, innerHeight); $('#pal').style.transform = $('#under').style.transform = `translate(${Math.round(Math.cos(a) * by)}px,${Math.round(Math.sin(a * 1.7) * by)}px) scale(${big.toFixed(4)})`; }

  /* ---- the card on the Style page ---- */
  const DOWN = '<path d="M12 4v11m-5-4.500 5 5 5-5M5 20h14"/>';
  let card = null, stage = null, view = null, look = '', shown = '', awake = false, busy = false, msg = '', seen = 0;
  const size = l => Math.round(l.reduce((a, id) => a + FILES[id][1], 0) / 1024) + ' KB';
  const need = id => got().kit ? [id] : ['kit', id];
  function closeView() { seen++; if (view) view.stop(); view = null; shown = ''; }
  /* Drawing a room takes a moment, so it waits until the page is on the screen and has stopped moving. */
  let near = false, waitT = 0;
  function soon() { clearTimeout(waitT); waitT = setTimeout(() => { if (near) Date.now() - lastInput < 160 ? soon() : openView(); }, 120); }
  async function openView() {
    if (!card || page !== 'style' || black || !near) return;
    if (look === shown) { if (view) view.resize(); return; }
    closeView(); const id = shown = look, n = seen; if (!id) return;
    try { const c = await load(id); if (n !== seen) return; stage.classList.toggle('room', !!c.place); view = c.mount(stage.firstChild, { color: st.palColor, dpr: Math.min(1.5, devicePixelRatio || 1) }); if (view.time) view.time('24:59', 1499); if (awake) view.set('awake'); fill(); }
    catch (e) { if (n === seen) { shown = ''; msg = e.message; fill(); } }
  }
  function choose(id) {
    if (busy) return; look = id; msg = '';
    if (!id || have(id)) put1('pal', id || 'none');
    fill(); openView();
  }
  async function download() {
    const id = look; busy = true; msg = 'Downloading…'; fill();
    try { await save(need(id)); msg = ''; put1('pal', id); buzz('confirm'); if (navigator.storage && navigator.storage.persist) askPersist(); } catch (e) { msg = e.message; buzz('reject'); }
    busy = false; fill(); if (!shown) openView();
  }
  async function remove() {
    const id = look; busy = true; fill();
    try { const rest = Object.keys(got()).filter(k => k !== 'kit' && k !== id); await drop(rest.length ? [id] : [id, 'kit']); if (st.pal === id) put1('pal', OWN[0]); msg = `${NAMES[id]} removed.`; } catch (e) { msg = 'That didn’t work. Try again.'; }
    busy = false; fill();
  }
  function fill() {
    const foc = document.activeElement && card.contains(document.activeElement) && document.activeElement.dataset.k, cols = look && window.Companions && Companions[look] && Companions[look].colors, mine = active();
    const mode = (v, t) => el('button', { 'data-k': 'm' + t, 'aria-pressed': awake === v, onclick() { awake = v; if (view) view.set(v ? 'awake' : 'sleep'); fill(); } }, t);
    stage.hidden = !look; const bar = stage.nextSibling; bar.hidden = !look; bar.replaceChildren(mode(false, 'Focus'), mode(true, 'Break'));
    card.lastChild.replaceChildren(...[
      cols && el('div', { className: 'pcs' }, cols.map(q => el('button', { className: 'sw', 'data-k': 'b' + q.id, style: 'background:' + q.dot, 'aria-label': q.name, 'aria-pressed': (st.palColor || cols[0].id) === q.id, onclick() { put1('palColor', q.id); if (view) view.color(q.id); fill(); } }))),
      el('div', { className: 'chips' }, [['', 'None'], ...Object.entries(NAMES)].map(([id, n]) => el('button', { className: 'chip', 'data-k': 'p' + id, 'aria-pressed': look === id, onclick: () => choose(id) }, n, id && !have(id) && svg(DOWN)))),
      look && !have(look) && el('p', { className: 'sub' }, `This is a preview. Download the ${NAMES[look].toLowerCase()} to use it, also offline.`),
      look && !have(look) && (() => { const b = btn(`Download, ${size(need(look))}`, download, 'pri'); b.disabled = busy; b.dataset.k = 'get'; return b; })(),
      look && have(look) && !OWN.includes(look) && (() => { const b = btn('Remove this download', remove); b.disabled = busy; b.dataset.k = 'del'; return b; })(),
      msg && el('p', { className: 'sub', role: 'status' }, msg),
      calm.matches && look && el('p', { className: 'sub' }, 'Your device asks for less motion, so companions keep still.'),
      el('p', { className: 'sub credit' }, 'Character design, name, personality set by:', el('br'), el('b', {}, 'Zannatun Nayeem Zeem'), el('br'), 'Zimi is an original character and can’t be used without Zeem’s permission.')
    ].filter(Boolean));
    if (foc) { const f = card.querySelector(`[data-k="${foc}"]`); if (f) f.focus({ preventScroll: true }); }
  }
  function section() {
    if (!card) {
      stage = el('div', { className: 'stage' }, el('div'));
      card = el('section', { className: 'g card pals' }, el('h3', {}, 'Focus companion'), el('p', { className: 'sub' }, 'Asleep in the corner of the black screen while you focus, up and about on breaks.'), el('div', { className: 'palv' }, stage, el('div', { className: 'pm' })), el('div', { className: 'pi' }));
      const box = stage.parentNode; near = false; watch(box, on => { if (!card || box !== stage.parentNode) return; near = on; if (on) soon(); else closeView(); });
    }
    if (!look && !shown) look = active(); fill(); return card;
  }
  /* A fresh visit to the page starts from the companion in use. */
  const close = () => { closeView(); look = ''; awake = false; msg = ''; card = null; };
  const forget = () => { const l = Object.keys(got()); drop(l).catch(() => {}); };
  return { NAMES, COLORS: ['green', 'blue', 'yellow', 'white', 'violet'], enter, leave, update, shift, section, openView, close, forget, refresh, resize() { if (live) live.resize(); } };
})();
