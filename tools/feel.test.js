/* Haptics and pinch zoom. Needs the site served at :8123/mid/. */
const { chromium } = require('/opt/node22/lib/node_modules/playwright'), a = require('assert');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8123/mid/'); await p.evaluate(() => { window.felt = []; haptic = k => felt.push(k); st.black = 0; });
  const felt = async (what, want) => { await p.waitForTimeout(120); const f = await p.evaluate(() => felt.splice(0)); a.deepEqual(f, want, what + ': ' + f); };
  await p.click('#play'); await felt('start', ['confirm']); await p.click('#play'); await felt('pause', ['tap']);
  await p.click('#nav [data-p=stats]'); await felt('tab', ['tap']);
  await p.click('#settings'); await felt('settings', ['tap']);
  await p.click('.step button >> nth=1'); await felt('step', ['tick']);
  const box = n => p.locator('.set', { hasText: n }).locator('input');
  await box('Keep the screen on').click(); await felt('off', ['off']); await box('Keep the screen on').click(); await felt('on', ['on']);
  await box('Haptics').click(); await felt('haptics off', []); await p.click('.step button >> nth=1'); await felt('silent', []);
  await p.reload(); await p.evaluate(() => { window.felt = []; haptic = k => felt.push(k); }); a.equal(await p.evaluate(() => st.haptics), false, 'saved');
  await p.click('#settings'); await box('Haptics').click(); await felt('haptics on', ['on']);
  a.match(await p.getAttribute('meta[name=viewport]', 'content'), /user-scalable=no/);
  const s = await c.newCDPSession(p); await p.keyboard.press('Escape'); await p.waitForTimeout(700);
  await s.send('Input.synthesizePinchGesture', { x: 200, y: 400, scaleFactor: 2 }).catch(() => {}); a.equal(await p.evaluate(() => visualViewport.scale), 1, 'no pinch zoom');
  a.deepEqual(errs, []); await b.close(); console.log('feel ok');
})().catch(e => { console.error(e); process.exit(1); });
