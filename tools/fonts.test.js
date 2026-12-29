// Every font, timer and stopwatch, glass and black, animation on and off: a changed digit must look exactly like a freshly drawn one.
const { chromium } = require('/opt/node22/lib/node_modules/playwright'), a = require('assert'), fs = require('fs');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 412, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), only = process.argv[2] && process.argv[2].split(','), out = process.argv[3]; let n = 0;
  /* a finished 3D turn may leave a soft edge up to 3 of 255 off, which nobody can see */
  const same = (x, y) => p.evaluate(async l => { const [a, b] = await Promise.all(l.map(async d => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; })); return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 4); }, [x.toString('base64'), y.toString('base64')]);
  await c.route(u => !u.href.startsWith('http://localhost'), r => r.abort()); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8123/mid/'); await p.evaluate(() => { st.fx = 'none'; clearTimeout(tickTimer); schedule = () => {}; tick = () => {}; shift = () => {}; return document.fonts.ready; });
  for (const black of [false, true]) { if (black) { await p.evaluate(() => { st.pal = 'none'; enterBlack(true); }); await p.waitForTimeout(1300); } const id = black ? '#bclock' : '#clock';
    for (const font of Object.keys(await p.evaluate(() => FONTS)).filter(f => f !== 'auto' && (!only || only.includes(f)))) for (const [mode, from, to] of [['timer', '24:40', '23:59'], ['watch', '1:09:59', '1:10:28']]) for (const anim of [true, false]) {
      const set = (t, an) => p.evaluate(([bl, t, f, an]) => (bl ? bclk : clk).set(t, f, an), [black, t, font, an]);
      await set(from, false); await set(to, anim); await p.waitForTimeout(anim ? 1150 : 60); const x = await p.locator(id).screenshot();
      await set('8', false); await set(to, false); await p.waitForTimeout(60); const y = await p.locator(id).screenshot(); n++;
      if (out) fs.writeFileSync(`${out}/f-${black ? 'black' : 'glass'}-${font}-${mode}-${anim ? 1 : 0}.png`, x);
      a(x.equals(y) || await same(x, y), [black, font, mode, anim].join());
    } }
  a.deepEqual(errs, []); console.log('fonts ok', n); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
