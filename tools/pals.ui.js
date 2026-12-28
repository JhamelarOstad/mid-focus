/* Companions: preview without keeping, download, offline, remove, colours, black screen, small and wide screens. Needs the site served at :8123/mid/. */
const { chromium } = require(process.env.PW || 'playwright'), assert = require('assert'), SHOTS = process.env.SHOTS;
const URL_ = 'http://localhost:8123/mid/';
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 800 }, ...o }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL_); await p.evaluate(() => navigator.serviceWorker.ready); return { c, p }; };
  const shot = (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` });
  const { c, p } = await open();
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  const offline = () => p.evaluate(async () => (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat().filter(u => u.includes('/companions/')).map(u => u.split('/').pop().split('.')[0]).sort().join());
  const own = await offline(); assert(!/cat|dog|owl|panda/.test(own), 'animals preloaded: ' + own);
  const style = () => p.click('#nav [data-p=style]'), chip = id => p.click(`.pals [data-k=p${id}]`), canv = () => p.locator('.stage canvas').count();
  assert.equal(await p.evaluate(() => st.pal), 'zimi');
  await style(); await p.waitForSelector('.pals'); await p.waitForTimeout(500); assert.equal(await canv(), 0, 'nothing runs below the screen'); await p.locator('.palv').scrollIntoViewIfNeeded(); await p.waitForSelector('.stage canvas');
  assert((await p.textContent('.credit')).includes('Character design, name, personality set by:Zannatun Nayeem Zeem'));
  await chip('dog'); await p.waitForFunction(() => window.Companions.dog); await p.waitForTimeout(200);
  assert.equal(await p.evaluate(() => st.pal), 'zimi', 'a preview must not change the companion'); assert.equal(await offline(), own, 'a preview must not be kept');
  await p.locator('.pals').scrollIntoViewIfNeeded(); await p.click('.pm button:nth-child(2)'); await p.waitForTimeout(1500); await shot(p, 'pal-dog-preview');
  await p.click('[data-k=get]'); await p.waitForSelector('[data-k=del]');
  assert.equal(await p.evaluate(() => st.pal), 'dog'); assert((await offline()).includes('dog'));
  await chip('budgie'); await p.waitForSelector('.pcs'); await p.click('[data-k=bviolet]'); assert.equal(await p.evaluate(() => st.palColor), 'violet'); await shot(p, 'pal-budgie');
  assert.equal(await p.evaluate(() => st.pal), 'dog');
  /* offline, after a restart */
  await c.setOffline(true); await p.reload(); await p.evaluate(() => { tm.phase = 'short'; tm.len = 3e5; start(); enterBlack(); });
  await p.waitForSelector('#pal canvas'); await p.waitForTimeout(2500); await shot(p, 'pal-dog-break');
  await p.evaluate(() => { tm.phase = 'focus'; tm.len = 15e5; draw(); }); await p.waitForTimeout(6000); await shot(p, 'pal-dog-focus');
  await p.evaluate(() => leaveBlack()); await p.waitForTimeout(700); assert.equal(await p.locator('#pal canvas').count(), 0);
  await style(); await chip('panda'); await p.waitForFunction(() => /internet/.test(document.querySelector('.pals').textContent)); assert.equal(await p.evaluate(() => st.pal), 'dog');
  await c.setOffline(false);
  /* an updated file replaces the kept one */
  await p.evaluate(async () => { const g = store.get('pals'), x = await caches.open('mfpals'); await x.put('companions/dog.js?v=old', new Response('old')); store.set('pals', { ...g, dog: 'old' }); });
  await p.reload(); await p.waitForFunction(() => store.get('pals').dog !== 'old', null, { timeout: 9000 });
  assert.equal(await p.evaluate(async () => (await (await caches.open('mfpals')).keys()).filter(r => r.url.endsWith('=old')).length), 0);
  await style(); await p.click('[data-k=pdog]'); await p.click('[data-k=del]'); await p.waitForFunction(() => st.pal === 'zimi'); assert(!(await offline()).includes('dog'));
  await chip(''); assert.equal(await p.evaluate(() => st.pal), 'none'); assert.equal(await canv(), 0);
  await p.evaluate(() => enterBlack(true)); await p.waitForTimeout(400); assert.equal(await p.locator('#pal canvas').count(), 0, 'None shows nothing'); await p.evaluate(() => leaveBlack());
  /* full screen only while black */
  const full = () => p.evaluate(() => !!document.fullscreenElement);
  await p.evaluate(() => { st.full = true; st.black = 0; }); await p.click('#nav [data-p=timer]'); await p.click('#play'); await p.waitForTimeout(500); assert.equal(await full(), false, 'the status bar stays on Start');
  await p.keyboard.press('b'); await p.waitForTimeout(500); if (!(await p.evaluate(() => black))) await p.evaluate(() => enterBlack()); await p.waitForTimeout(400); assert.equal(await full(), true); await p.click('#black'); await p.waitForTimeout(400); assert.equal(await full(), false); await p.click('#play'); await style(); await p.waitForSelector('.pals');
  /* leaving the page stops the preview */
  await chip('zimi'); await p.waitForSelector('.stage canvas'); await p.click('#nav [data-p=timer]'); await p.waitForTimeout(200); assert.equal(await p.locator('.stage').count(), 0);
  await c.close();
  for (const [n, w, h] of [['phone', 390, 844], ['land', 844, 390], ['laptop', 1366, 768], ['wide', 1920, 1080], ['small', 320, 568]]) {
    const { c, p } = await open({ viewport: { width: w, height: h } });
    for (const id of (process.env.IDS || 'zimi').split(',')) { await p.evaluate(async id => { st.pal = id; store.set('pals', { kit: '1', [id]: '1' }); tm.phase = 'short'; tm.len = 3e5; if (!tm.run) start(); enterBlack(); }, id); await p.waitForSelector('#pal canvas'); await p.waitForTimeout(1200); await shot(p, `pal-${id}-${n}`); await p.evaluate(() => leaveBlack()); await p.waitForTimeout(600); }
    await c.close();
  }
  assert.deepEqual(errs, []); await b.close(); console.log('companions: all passed');
})().catch(e => { console.error(e); process.exit(1); });
