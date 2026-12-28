/* The browser's half of signing in to the Android and Android TV apps. The app opens this page as signin.html#p.<key>, a TV shows it
   as a QR code, signin.html#t.<key>. With pf. or tf. it is for Friends only, which needs no Drive permission. It goes to Google, and Google comes back here with a one-time code.
   A phone app gets the code straight back by link. For a TV the person first picks the number their TV shows. */
(() => {
  'use strict';
  const card = document.getElementById('card'), HERE = location.origin + location.pathname, DRIVE = 'https://www.googleapis.com/auth/drive.appdata', ok = s => /^[pt]f?\.[\w-]{43}$/.test(s || '');
  const el = (t, p, s) => Object.assign(document.createElement(t), p, s == null ? {} : { textContent: s });
  const show = (title, text, ...more) => card.replaceChildren(el('h2', {}, title), ...(text ? [el('p', {}, text)] : []), ...more);
  const button = (t, fn, pri) => el('button', { className: 'btn' + (pri ? ' pri' : ''), onclick: fn }, t);
  const key = s => s.split('.')[1], drive = s => s[1] !== 'f';
  const google = state => location.replace('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: CONFIG.appClientId, redirect_uri: HERE, response_type: 'code', scope: 'openid' + (drive(state) ? ' ' + DRIVE : ''), access_type: 'offline', prompt: 'consent select_account', state, code_challenge: key(state), code_challenge_method: 'S256' }));
  async function call(path, body) {
    let r, j = {}; try { r = await fetch(CONFIG.api + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { throw Object.assign(Error('Check your internet, then try again.'), { again: true }); }
    try { j = await r.json(); } catch (e) {} if (!r.ok) throw Object.assign(Error(j.error || 'Something went wrong.'), { again: r.status === 429 || r.status >= 500 }); return j;
  }
  const failed = (e, fn) => show('That didn’t go through.', e.message, ...(e.again ? [button('Try again', fn, true)] : []));
  /* ---- phone: back to the app ---- */
  function back(state, code) {
    const url = 'midfocus://signin?' + new URLSearchParams(code ? { code, state } : { error: 'denied', state });
    show(code ? 'Almost done.' : 'Sign-in was cancelled.', 'Go back to the app to finish.', el('a', { className: 'btn pri', href: url }, 'Back to Mid Focus')); location.href = url;
  }
  /* ---- TV: pick the number, then hand the code over ---- */
  async function pick(state, code) {
    show('One moment…');
    try {
      const { list } = await call('/app/numbers', { k: key(state) });
      show('Which number is on your TV?', 'Only go on if this number is on your own TV.', el('div', { className: 'nums' }), el('p', { className: 'sub' }, 'If someone sent you here, or you see no number, close this page.'));
      card.querySelector('.nums').append(...list.map(n => button(String(n), () => send(state, code, n))));
    } catch (e) { failed(e, () => pick(state, code)); }
  }
  async function send(state, code, n) {
    show('Signing in…');
    try { await call('/app/code', { k: key(state), code, n }); show(code ? 'Done.' : 'Sign-in was cancelled.', code ? 'Your TV signs in by itself in a few seconds. You can close this page.' : 'You can close this page.'); }
    catch (e) { failed(e, () => send(state, code, n)); }
  }
  const q = new URLSearchParams(location.search), start = location.hash.slice(1), state = q.get('state'), code = q.get('code') || '';
  if (location.search || start) history.replaceState(null, '', HERE);
  if (ok(state) && (code || q.get('error'))) {
    if (code && drive(state) && !(q.get('scope') || '').split(' ').includes(DRIVE)) show('Sync needs the Drive permission.', 'Tick the box for the app’s own data in your Google Drive, so your history can sync.', button('Try again', () => google(state), true));
    else if (state[0] === 'p') back(state, code); else code ? pick(state, code) : send(state, '', 0);
  } else if (ok(start)) google(start);
  else show('Nothing to sign in to here.', 'Open Mid Focus on your TV or phone, go to Settings, then Sync, and start from there.');
})();
