/* One width on every tab, Terminal's own colours, and shorter breaks. Needs the site at :8123/mid/. SHOTS=<folder> keeps pictures. */
const { chromium } = require('/opt/node22/lib/node_modules/playwright'), a = require('assert');
(async () => {
  const b = await chromium.launch(), mk = async (w, h, look, o = {}) => { const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', ...o }); await c.route(/google|workers\.dev/, r => r.abort()); await c.addInitScript(l => { if (localStorage['midfocus.news']) return; localStorage['midfocus.news'] = JSON.stringify('x'); localStorage['midfocus.look'] = JSON.stringify(l); }, look); const p = await c.newPage(); p.on('pageerror', e => { console.log('PAGE', e.message); process.exitCode = 1; }); await p.goto('http://127.0.0.1:8123/mid/'); await p.waitForTimeout(900); await p.evaluate(() => closeSheet()); return p; };
  const shot = (p, n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/f-${n}.png` });
  let p = await mk(412, 860, { ui: 'glass', dv: 2 }, { isMobile: true, hasTouch: true });
  a.deepEqual(await p.evaluate(() => { const s = Core.settings({ short: 60, long: 90 }, { short: 5, long: 15 }, { short: LIM.short, long: LIM.long }); return [s.short, s.long]; }), [15, 60]);
  p = await mk(1500, 900, { ui: 'glass', dv: 2 }); const wide = () => p.evaluate(() => document.querySelector('#app').offsetWidth), w0 = await wide(); for (const t of ['style', 'stats', 'friends']) { if (await p.locator(`#nav [data-p=${t}]`).count()) { await p.click(`#nav [data-p=${t}]`); await p.waitForTimeout(500); a.equal(await wide(), w0, t); await shot(p, 'wide-' + t); } }
  p = await mk(412, 860, { ui: 'terminal', dv: 2, term: ['#777777', '#808080'] }); a(await p.evaluate(() => Look.faint())); await p.evaluate(() => settingsSheet()); await p.waitForTimeout(500);
  for (const n of ['Green', 'Pink', 'Paper']) { await p.click(`.chip >> text=${n}`); await p.waitForTimeout(300); await shot(p, 'term-set-' + n); await p.evaluate(() => closeSheet()); await p.waitForTimeout(300); await shot(p, 'term-' + n); await p.evaluate(() => settingsSheet()); await p.waitForTimeout(400); }
  a.equal(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--t-page')), '#F4EBD6');
  p = await mk(412, 860, { ui: 'glass', dv: 2 }); await p.evaluate(() => { start(); enterBlack && enterBlack(); }); await p.waitForTimeout(1500); await shot(p, 'black');
  console.log('fixes ok'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
