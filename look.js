/* Which look is on: Glass (light or dark), Holo, or one of the downloaded ones (Aero, Metro, Luna, Classic). Runs in the page's head, before anything is painted, so the wrong colours never flash.
   Kept on this device only: it isn't synced and isn't in the backup file. */
const Look = (() => {
  'use strict';
  /* theme: [version, bytes]. Filled in by tools/build.sh. */
  const FILES = { aero: ['87b4b072', 35507], classic: ['2f9f2ba5', 20893], luna: ['84b34355', 36943], metro: ['2455f125', 36001] };
  const NAMES = { glass: 'Glass', holo: 'Holo', aero: 'Aero', metro: 'Metro', luna: 'Luna', classic: 'Classic' };
  const KEY = 'midfocus.look', BOX = 'midfocus.theme.', sys = matchMedia('(prefers-color-scheme:dark)'), BAR = { glass: '#E5DED4', dark: '#0D1130', holo: '#000000', aero: '#D9F1FC', 'aero-dark': '#072B5C', metro: '#FFFFFF', 'metro-dark': '#000000', luna: '#1450B4', classic: '#008080' };
  let v = { ui: 'glass', dark: 'off' };
  const tidy = o => ({ ui: o && NAMES[o.ui] ? o.ui : 'glass', dark: o && ['on', 'auto'].includes(o.dark) ? o.dark : 'off' });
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

  /* The Android app answers for the phone, because a page inside an app isn't told. */
  const night = () => window.MidNative && MidNative.night ? MidNative.night() : sys.matches;
  const ui = () => have(v.ui) ? v.ui : 'glass';
  const holo = () => ui() === 'holo', retro = () => ui() !== 'glass', dual = () => ['glass', 'aero', 'metro'].includes(ui()), dark = () => dual() && (v.dark === 'on' || v.dark === 'auto' && night());
  /* glass and dark are the two halves of Glass; Aero and Metro add -dark. Holo, Luna and Classic have one look each. */
  const name = () => !dark() ? ui() : retro() ? ui() + '-dark' : 'dark', bar = () => BAR[name()];
  /* looks where the time stands on something dark and needs a light colour */
  const deep = () => dark() || !dual();
  let shown = '';
  function apply() {
    const n = name(), was = shown, c = document.documentElement.classList; shown = n;
    wear(ui()); for (const k of ['dark', 'holo', 'aero', 'metro', 'luna', 'classic']) c.toggle(k, n.replace('-dark', '') === k); c.toggle('night', n.endsWith('-dark'));
    const m = document.querySelector('meta[name=theme-color]'); if (m && !c.contains('blackout')) m.content = BAR[n];
    if (window.MidNative && MidNative.look) MidNative.look(n);
    if (was && was !== n) dispatchEvent(new Event('midfocus-look'));
  }
  function set(o) { v = tidy(Object.assign({}, v, o)); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} apply(); }
  function forget() { for (const id in FILES) { delete mem[id]; try { localStorage.removeItem(BOX + id); } catch (e) {} } }
  read(); apply();
  if (extra(v.ui)) addEventListener('load', () => { const id = v.ui; ready(id).then(() => { if (v.ui === id) apply(); }).catch(() => {}); });
  sys.addEventListener('change', apply);
  addEventListener('storage', e => { if (!e.key || e.key === KEY) { read(); apply(); } });
  return { NAMES, get: () => v, set, apply, holo, dark, dual, retro, deep, bar, have, size, ready, forget, name };
})();
