/* Which look is on: Glass (light or dark) or Holo. Runs in the page's head, before anything is painted, so the wrong colours never flash.
   Kept on this device only: it isn't synced and isn't in the backup file. */
const Look = (() => {
  'use strict';
  const KEY = 'midfocus.look', sys = matchMedia('(prefers-color-scheme:dark)'), BAR = { glass: '#E5DED4', dark: '#0D1130', holo: '#000000' };
  let v = { ui: 'glass', dark: 'off' };
  const tidy = o => ({ ui: o && o.ui === 'holo' ? 'holo' : 'glass', dark: o && ['on', 'auto'].includes(o.dark) ? o.dark : 'off' });
  const read = () => { try { v = tidy(JSON.parse(localStorage.getItem(KEY))); } catch (e) {} };
  /* The Android app answers for the phone, because a page inside an app isn't told. */
  const night = () => window.MidNative && MidNative.night ? MidNative.night() : sys.matches;
  const holo = () => v.ui === 'holo', dark = () => !holo() && (v.dark === 'on' || v.dark === 'auto' && night());
  const name = () => holo() ? 'holo' : dark() ? 'dark' : 'glass', bar = () => BAR[name()];
  let shown = '';
  function apply() {
    const n = name(), was = shown, c = document.documentElement.classList; shown = n;
    c.toggle('holo', n === 'holo'); c.toggle('dark', n === 'dark');
    const m = document.querySelector('meta[name=theme-color]'); if (m && !c.contains('blackout')) m.content = BAR[n];
    if (window.MidNative && MidNative.look) MidNative.look(n);
    if (was && was !== n) dispatchEvent(new Event('midfocus-look'));
  }
  function set(o) { v = tidy(Object.assign({}, v, o)); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} apply(); }
  read(); apply();
  sys.addEventListener('change', apply);
  addEventListener('storage', e => { if (!e.key || e.key === KEY) { read(); apply(); } });
  return { get: () => v, set, apply, holo, dark, bar };
})();
