/* The app's half of the Google sign-in, shared by the phone and TV apps. AppSignIn.token(kind, ask) gives {access_token, id_token, expires_in}.
   kind is 'sync' (Drive's app folder) or 'friends' (only who the person is). Without ask it shows nothing, and gives null if nobody is signed in.
   Phone: opens the page in the real browser; the app passes what comes back to AppSignIn.returned(code, state).
   TV: set AppSignIn.kind = 't', and AppSignIn.open({url, number, until, cancel}) and AppSignIn.close() to draw the QR code.
   The lasting sign-in is saved only in this app. */
(() => {
  'use strict';
  const DRIVE = 'https://www.googleapis.com/auth/drive.appdata', PAGE = 'https://jhamelarostad.github.io/mid-focus/signin.html#', LAST = 9.5 * 6e4, N = window.MidNative;
  const box = N && N.get ? { get: k => N.get('google.' + k) || null, set: (k, v) => N.set('google.' + k, v || '') } : { get: k => localStorage.getItem('midfocus.google.' + k), set: (k, v) => v ? localStorage.setItem('midfocus.google.' + k, v) : localStorage.removeItem('midfocus.google.' + k) };
  const now = {}, going = {}; let back = null;
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function call(path, body) {
    let r; try { r = await fetch(CONFIG.api + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { throw Object.assign(Error('No internet. Your history is safe on this device.'), { busy: true }); }
    let j = {}; try { j = await r.json(); } catch (e) {} if (!r.ok) throw Object.assign(Error(j.error || 'Something went wrong. Try again.'), { status: r.status, busy: r.status === 429 }); return j;
  }
  const answer = k => ({ access_token: now[k].access_token, id_token: now[k].id_token, expires_in: Math.max(1, Math.round((now[k].end - Date.now()) / 1000)) });
  const drop = t => { if (t) fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', body: new URLSearchParams({ token: t }) }).catch(() => {}); };
  const late = () => Error('The sign-in ran out of time. Try again.'), stopped = () => Error('Google sign-in was cancelled.');
  function take(k, r) {
    if (k === 'sync' && r.scope && !r.scope.split(' ').includes(DRIVE)) { drop(r.refresh_token || r.access_token); throw Error('Sync needs the Drive permission. Try again and allow it.'); }
    if (r.refresh_token) box.set(k, r.refresh_token); now[k] = { access_token: r.access_token, id_token: r.id_token, end: Date.now() + r.expires_in * 1000 }; return answer(k);
  }
  async function renew(k) {
    if (now[k] && now[k].end > Date.now() + 90000) return answer(k);
    const saved = box.get(k); if (!saved) return null;
    if (!going[k]) going[k] = call('/app/renew', { refresh_token: saved }).then(r => take(k, r), e => { if (e.status !== 401) throw e; box.set(k, null); delete now[k]; return null; }).finally(() => { delete going[k]; });
    return going[k];
  }
  let asking = null;
  async function token(kind, ask) {
    /* somebody who syncs is known already, so Friends needs no second sign-in */
    const r = await renew(kind) || (kind === 'friends' ? await renew('sync') : null); if (r || !ask) return r;
    if (asking) { asking(); asking = null; }
    return api.kind === 't' ? tv(kind) : phone(kind);
  }
  const secret = async () => { const v = b64(crypto.getRandomValues(new Uint8Array(32))); return [v, b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))]; };
  async function phone(kind) {
    const [verifier, k] = await secret(), state = (kind === 'friends' ? 'pf.' : 'p.') + k; let t;
    const code = await new Promise((ok, no) => { t = setTimeout(() => no(late()), LAST); back = (c, s) => { if (s !== state) return false; c ? ok(c) : no(stopped()); return true; }; asking = () => no(stopped()); N.open(PAGE + state); }).finally(() => { clearTimeout(t); back = null; });
    return take(kind, await call('/app/swap', { code, verifier }));
  }
  async function tv(kind) {
    const [verifier, k] = await secret(), { n } = await call('/app/start', { verifier }), until = Date.now() + LAST;
    let off = false, wake = () => {}; const wait = ms => new Promise(ok => { const t = setTimeout(ok, ms); wake = () => { clearTimeout(t); ok(); }; });
    const cancel = asking = () => { off = true; wake(); };
    api.open({ url: PAGE + (kind === 'friends' ? 'tf.' : 't.') + k, number: n, until, cancel });
    try {
      for (;;) {
        await wait(4500); if (off) throw stopped(); if (Date.now() > until) throw late();
        let r; try { r = await call('/app/token', { verifier }); } catch (e) { if (e.busy) { await wait(4000); continue; } throw e.status === 410 ? late() : e; }
        if (r.wait) continue; if (r.denied) throw stopped();
        if (off) { drop(r.refresh_token || r.access_token); throw stopped(); }
        return take(kind, r);
      }
    } finally { api.close(); }
  }
  const api = window.AppSignIn = { kind: 'p', token, open() {}, close() {}, returned: (code, state) => !!back && back(code, state), signOut(kind) { const t = box.get(kind); box.set(kind, null); delete now[kind]; drop(t); } };
})();
