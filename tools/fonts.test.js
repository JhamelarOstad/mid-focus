// Every font, timer and stopwatch, glass and black, animation on and off: a changed digit must look exactly like a freshly drawn one.
const { chromium } = require('/opt/node22/lib/node_modules/playwright'), a = require('assert'), fs = require('fs');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 412, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), out = process.argv[2]; let n = 0;
  await c.route(u => !u.href.startsWith('http://localhost'), r => r.abort()); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8123/mid/'); await p.evaluate(() => { st.fx = 'none'; clearTimeout(tickTimer); schedule = () => {}; tick = () => {}; shift = () => {}; return document.fonts.ready; });
  for (const black of [false, true]) { if (black) { await p.evaluate(() => { st.pal = 'none'; enterBlack(true); }); await p.waitForTimeout(1300); } const id = black ? '#bclock' : '#clock';
    for (const font of ['dots', 'clean', 'thin', 'round', 'serif', 'led']) for (const [mode, from, to] of [['timer', '24:40', '23:59'], ['watch', '1:09:59', '1:10:28']]) for (const anim of [true, false]) {
      const set = (t, an) => p.evaluate(([bl, t, f, an]) => (bl ? bclk : clk).set(t, f, an), [black, t, font, an]);
      await set(from, false); await set(to, anim); await p.waitForTimeout(300); const x = await p.locator(id).screenshot();
      await set('8', false); await set(to, false); await p.waitForTimeout(60); const y = await p.locator(id).screenshot(); n++;
      if (out) fs.writeFileSync(`${out}/f-${black ? 'black' : 'glass'}-${font}-${mode}-${anim ? 1 : 0}.png`, x);
      a(x.equals(y), [black, font, mode, anim].join());
    } }
  a.deepEqual(errs, []); console.log('fonts ok', n); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
