/* The Android app link: hidden until a release exists, right file, only on Android, never inside the app. Needs the site at :8123/mid/. */
const { chromium } = require('/opt/node22/lib/node_modules/playwright'), a = require('assert');
(async () => {
  const b = await chromium.launch(), UA = 'Mozilla/5.0 (Android 16; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0', D = 'https://github.com/JhamelarOstad/mid-focus/releases/download/';
  const f = (n, v = 'v1') => ({ name: n, browser_download_url: D + v + '/' + n }), rel = (assets, o) => ({ draft: false, prerelease: false, assets, ...o });
  const run = async (list, ua = UA, native) => {
    const c = await b.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2, userAgent: ua, serviceWorkers: 'block' }); let n = 0;
    if (native) await c.addInitScript('window.Native = {}');
    await c.route('https://api.github.com/**', r => { n++; return list ? r.fulfill({ json: list, headers: { 'Access-Control-Allow-Origin': '*' } }) : r.abort(); });
    const p = await c.newPage(); p.on('pageerror', e => { throw e; }); await p.goto('http://localhost:8123/mid/'); await p.click('#settings'); await p.waitForTimeout(700);
    const l = p.locator('#sheet a', { hasText: 'Get the Android app' }), out = { href: await l.count() && await l.isVisible() ? await l.getAttribute('href') : null };
    if (process.env.SHOTS && (out.href || /Windows/.test(ua))) await p.screenshot({ path: process.env.SHOTS + (out.href ? '/apk.png' : '/apk-pc.png') });
    out.all = await p.locator('#sheet a[href="https://github.com/JhamelarOstad/mid-focus/releases"]').count(); await p.click('.x'); await p.waitForTimeout(500); await p.click('#settings'); await p.waitForTimeout(200); out.asked = n; await c.close(); return out;
  };
  const good = [rel([f('mid-focus-9.0.0.apk')], { prerelease: true }), rel([f('mid-focus-tv-1.0.1.apk'), f('mid-focus-1.0.1.apk')])];
  const [none, off, ok, desk, app, evil] = await Promise.all([run([]), run(null), run(good), run(good, 'Mozilla/5.0 (Windows NT 10.0)'), run(good, UA, true), run([rel([{ name: 'mid-focus-1.0.1.apk', browser_download_url: 'https://example.com/x.apk' }])])]);
  a.deepEqual(none, { href: null, all: 1, asked: 1 }); a.equal(off.href, null); a.deepEqual(ok, { href: D + 'v1/mid-focus-1.0.1.apk', all: 1, asked: 1 }); a.deepEqual(desk, { href: null, all: 1, asked: 0 }); a.deepEqual(app, { href: null, all: 0, asked: 0 }); a.equal(evil.href, null);
  await b.close(); console.log('apk link ok');
})().catch(e => { console.error(e); process.exit(1); });
