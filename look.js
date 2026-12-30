/* Which look is on: Glass (light or dark), Holo, or one of the downloaded ones (Aero, Metro, Luna, Classic, Skeuomorphism, Material You, Flat and so on). Runs in the page's head, before anything is painted, so the wrong colours never flash.
   Kept on this device only: it isn't synced and isn't in the backup file. */
const Look = (() => {
  'use strict';
  /* theme: [version, bytes]. Filled in by tools/build.sh. */
  const FILES = { aero: ['b764d26c', 35669], brick: ['0f8b2352', 22976], bw: ['35b3d4c6', 31581], classic: ['e244939f', 26224], flat: ['435f7d08', 15524], luna: ['b089a8db', 37133], material: ['c9ae66c9', 50491], metro: ['33ce6f9f', 38060], skeuo: ['79b800fc', 91145], terminal: ['43b514fe', 15118] };
  const NAMES = { glass: 'Glass', holo: 'Holo', aero: 'Aero', metro: 'Metro', luna: 'Luna', classic: 'Classic', skeuo: 'Skeuomorphism', material: 'Material You', flat: 'Flat', bw: 'System 1', brick: '3310', terminal: 'Terminal' };
  const KEY = 'midfocus.look', BOX = 'midfocus.theme.', sys = matchMedia('(prefers-color-scheme:dark)'), BAR = { glass: '#E5DED4', dark: '#0D1130', holo: '#000000', aero: '#D9F1FC', 'aero-dark': '#072B5C', metro: '#FFFFFF', 'metro-dark': '#000000', luna: '#1450B4', classic: '#008080', skeuo: '#5A2D14', flat: '#F2F2F7', 'flat-dark': '#000000', bw: '#FFFFFF', 'bw-dark': '#000000', brick: '#B7C78B', terminal: '#000000' };
  const SEED = '#7C3AED', TERM = ['#4DF08A', '#000000'], hex = /^#[0-9a-f]{6}$/i;
  let v;
  /* dv is the version of the defaults. Before 2 dark mode was off until changed, so an "off" saved back then was only the old default. */
  const tidy = o => ({ ui: o && NAMES[o.ui] ? o.ui : 'glass', dv: 2, dark: o && (o.dark === 'on' || o.dark === 'off' && o.dv >= 2) ? o.dark : 'auto', seed: o && /^#[0-9a-f]{6}$/i.test(o.seed) ? o.seed.toUpperCase() : SEED, term: o && Array.isArray(o.term) && hex.test(o.term[0]) && hex.test(o.term[1]) ? [o.term[0].toUpperCase(), o.term[1].toUpperCase()] : TERM });
  v = tidy(null);
  const read = () => { try { v = tidy(JSON.parse(localStorage.getItem(KEY))); } catch (e) {} };

  /* ---- downloaded looks: the style sheet, with its fonts inside, is kept as text in localStorage because that can be read before the first paint ---- */
  const mem = {};
  const saved = id => { if (mem[id]) return mem[id]; try { const o = JSON.parse(localStorage.getItem(BOX + id)); if (o && typeof o.css === 'string') return mem[id] = o; } catch (e) {} return null; };
  const extra = id => !!FILES[id], have = id => !extra(id) || !!saved(id), size = id => Math.round(FILES[id][1] / 1024) + ' KB';
  async function fetchIt(id) {
    let r; try { r = await fetch(`themes/${id}.css?v=${FILES[id][0]}`, { cache: 'reload' }); } catch (e) { throw Error('No internet. Try again when you’re online.'); }
    if (!r.ok || !/text\/css/.test(r.headers.get('Content-Type') || '')) throw Error('The download didn’t work. Try again in a minute.');
    mem[id] = { v: FILES[id][0], css: await r.text() };
    try { localStorage.setItem(BOX + id, JSON.stringify(mem[id])); } catch (e) {}
  }
  /* Fetches a look that isn't here yet, or whose saved copy is from an older version of the app. An older copy still works offline. */
  async function ready(id) { const o = extra(id) && saved(id); if (!extra(id) || o && o.v === FILES[id][0]) return; try { await fetchIt(id); } catch (e) { if (!o) throw e; } }
  function wear(id) {
    let s = document.getElementById('skin'); const o = extra(id) && saved(id), k = o ? id + o.v : '';
    if (!o) { if (s) s.remove(); return; }
    if (s && s.dataset.k === k) return;
    if (!s) { s = document.createElement('style'); s.id = 'skin'; document.head.append(s); } s.dataset.k = k; s.textContent = o.css;
  }

  /* ---- Material You: every colour comes from one. A website can't read the wallpaper, so the person picks it. ----
     Works in OKLCH: the hue is kept, and each role gets its own strength and its own tone (0 black, 100 white, the same brightness for every hue, so text always stands out). */
  const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, gam = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055;
  function hue(hex) {
    const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, q = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return [Math.atan2(q, a), Math.hypot(a, q)];
  }
  const rgb = (L, c, h) => {
    const a = c * Math.cos(h), b = c * Math.sin(h), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  };
  function tone(t, c, h) {
    const Y = t > 8 ? ((t + 16) / 116) ** 3 : t / 903.3;
    for (; ; c = Math.max(0, c - .004)) {
      let a = 0, b = 1, x; for (let i = 0; i < 18; i++) { const L = (a + b) / 2; x = rgb(L, c, h); .2126 * x[0] + .7152 * x[1] + .0722 * x[2] < Y ? a = L : b = L; }
      if (c <= 0 || x.every(n => n > -.002 && n < 1.002)) return '#' + x.map(n => Math.round(gam(Math.min(1, Math.max(0, n))) * 255).toString(16).padStart(2, '0')).join('');
    }
  }
  const ROLES = { p: [0, 40, 80], op: [0, 100, 20], pc: [0, 90, 30], opc: [0, 30, 90], ck: [0, 85, 24], sc: [1, 90, 30], osc: [1, 30, 90], tc: [2, 90, 30], otc: [2, 30, 90], t: [2, 40, 80], s0: [3, 98, 6], s1: [3, 96, 10], s2: [3, 94, 12], s3: [3, 92, 17], s4: [3, 90, 22], on: [3, 10, 90], onv: [4, 30, 80], ol: [4, 50, 60], olv: [4, 80, 30], is: [3, 20, 90], ion: [3, 95, 20], ip: [0, 80, 40] };
  let made = '', pal = {};
  function palette(seed, dk) {
    if (made === seed + dk) return pal; made = seed + dk; const [h, c] = hue(seed), k = Math.min(1, c / .06), q = h + Math.PI / 3; pal = {};
    const P = [[Math.min(.17, Math.max(c, .1 * k)), h], [.05 * k, h], [.085 * k, q], [.012 * k, h], [.022 * k, h]];
    for (const r in ROLES) { const [i, a, b] = ROLES[r]; pal[r] = tone(dk ? b : a, P[i][0], P[i][1]); } return pal;
  }

  /* ---- Terminal: two colours, and everything between them is a mix. Text too close to its background is pushed away from it until it can be read. ---- */
  const nums = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, t) => { const x = nums(a), y = nums(b); return '#' + x.map((n, i) => Math.round(n + (y[i] - n) * t).toString(16).padStart(2, '0')).join('').toUpperCase(); };
  const lum = h => { const [r, g, b] = nums(h).map(n => (n /= 255) <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, gap = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  function term() {
    const [want, page] = v.term, away = lum(page) > .18 ? '#000000' : '#FFFFFF'; let ink = want; for (let t = .1; gap(ink, page) < 4.5 && t <= 1.01; t += .1) ink = blend(want, away, Math.min(1, t));
    let mute = ink; for (let t = .4; t > 0; t -= .05) { mute = blend(ink, page, t); if (gap(mute, page) >= 3.6) break; }
    return { ink, page, mute, soft: blend(ink, away, .35), line: blend(page, ink, .4), track: blend(page, ink, .3), press: blend(page, ink, .13), bar: blend(page, ink, .18), on: gap('#000000', ink) > gap('#FFFFFF', ink) ? '#000000' : '#FFFFFF', bad: lum(page) > .18 ? '#B3261E' : '#FF7B72', glow: ink + '73' };
  }
  const faint = () => term().ink !== v.term[0];

  /* The Android app answers for the phone, because a page inside an app isn't told. */
  const night = () => window.MidNative && MidNative.night ? MidNative.night() : sys.matches;
  const ui = () => have(v.ui) ? v.ui : 'glass';
  const holo = () => ui() === 'holo', retro = () => ui() !== 'glass', dual = () => ['glass', 'aero', 'metro', 'material', 'flat', 'bw'].includes(ui()), dark = () => dual() && (v.dark === 'on' || v.dark === 'auto' && night());
  /* glass and dark are the two halves of Glass; the other looks with both add -dark. The rest have one look each. */
  const name = () => !dark() ? ui() : retro() ? ui() + '-dark' : 'dark', bar = () => ui() === 'material' ? palette(v.seed, dark()).s0 : ui() === 'terminal' ? v.term[1] : BAR[name()];
  /* looks where the time stands on something dark and needs a light colour */
  const deep = () => ui() === 'terminal' ? lum(v.term[1]) <= .18 : dark() || !dual() && ui() !== 'brick';
  /* looks with a single colour, which the time on the page takes too */
  const mono = () => ['bw', 'brick', 'terminal'].includes(ui());
  /* looks that show the time left on something round or wavy */
  const dial = () => ['skeuo', 'material', 'flat', 'brick', 'bw'].includes(ui());
  /* the clock that comes with each look, until the person picks one */
  const clock = () => ({ holo: 'holo', aero: 'aero', luna: 'player', classic: 'counter', skeuo: 'flip', flat: 'wheel', bw: 'outline', brick: 'brick', terminal: 'ascii' })[ui()] || 'dots';
  let shown = '';
  function apply() {
    const n = name(), key = n + (n.startsWith('material') ? v.seed : n === 'terminal' ? v.term.join() : ''), was = shown, r = document.documentElement, c = r.classList; shown = key;
    wear(ui()); for (const k of ['dark', 'holo', 'aero', 'metro', 'luna', 'classic', 'skeuo', 'material', 'flat', 'bw', 'brick', 'terminal']) c.toggle(k, n.replace('-dark', '') === k); c.toggle('night', n.endsWith('-dark'));
    for (const k in ROLES) ui() === 'material' ? r.style.setProperty('--m-' + k, palette(v.seed, dark())[k]) : r.style.removeProperty('--m-' + k);
    { const mine = ui() === 'terminal', t = term(); for (const k in t) mine ? r.style.setProperty('--t-' + k, t[k]) : r.style.removeProperty('--t-' + k); r.style.colorScheme = mine ? lum(v.term[1]) > .18 ? 'light' : 'dark' : ''; }
    /* One square of a pixel letter, as a whole number of the screen's own dots, or some strokes would come out thicker than others. */
    r.style.setProperty('--px', Math.max(1, Math.round(1.14 * devicePixelRatio)) / devicePixelRatio + 'px');
    const m = document.querySelector('meta[name=theme-color]'); if (m && !c.contains('blackout')) m.content = bar();
    if (window.MidNative && MidNative.look) MidNative.look(n, bar());
    if (was && was !== key) dispatchEvent(new Event('midfocus-look'));
  }
  function set(o) { v = tidy(Object.assign({}, v, o)); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} apply(); }
  function forget() { for (const id in FILES) { delete mem[id]; try { localStorage.removeItem(BOX + id); } catch (e) {} } }
  read(); apply();
  if (extra(v.ui)) addEventListener('load', () => { const id = v.ui; ready(id).then(() => { if (v.ui === id) apply(); }).catch(() => {}); });
  sys.addEventListener('change', apply);
  addEventListener('storage', e => { if (!e.key || e.key === KEY) { read(); apply(); } });
  /* The Android app carries every look inside it, so nothing there is a download. */
  const near = id => !!window.MidNative || have(id);
  return { NAMES, near, get: () => v, set, apply, holo, dark, dual, retro, deep, dial, mono, clock, bar, faint, have, size, ready, forget, name };
})();
