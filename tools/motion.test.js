/* Swiping between tabs with a real finger (Chrome's own touch input), and the Metro motion: nothing may get stuck, and a tap while something moves still counts. Needs the site at :8123/mid/. */
const { chromium } = require('/opt/node22/lib/node_modules/playwright'), a = require('assert');
(async () => {
  const b = await chromium.launch(), SH = process.env.SHOTS;
  const open = async (look, opt = {}) => {
    const c = await b.newContext(Object.assign({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }, opt)), p = await c.newPage(); p.errs = []; p.on('pageerror', e => { if (!/gis is not|'localStorage' property/.test(e.message)) p.errs.push(e.message); }); /* Google's script is blocked here, and the empty page in between has no storage */
    await c.route('**/*.workers.dev/**', r => r.abort());
    await c.addInitScript(() => { localStorage['midfocus.news'] = '"3.0.0"'; localStorage['midfocus.settings'] ||= JSON.stringify({ dv: 4, black: 0 }); });
    await p.goto('http://localhost:8123/mid/'); await p.waitForTimeout(400);
    await p.evaluate(async l => { if (sheetOpen()) closeSheet(); await Look.ready(l); Look.set({ ui: l, dark: 'on' }); }, look); await p.waitForTimeout(500); return p;
  };
  const state = p => p.evaluate(() => ({ page, shown: ['timer', 'stats', 'style', 'friends'].filter(n => !$('#p-' + n).hidden).join(), left: Math.round($('#p-' + page).getBoundingClientRect().left), styles: ['timer', 'stats', 'style', 'friends'].map(n => $('#p-' + n).style.cssText.replace(/(--[\w-]+|height):[^;]*;?/g, '').trim()).join(''), swiping: document.documentElement.classList.contains('swiping'), y: scrollY, wide: document.documentElement.scrollWidth <= innerWidth, order: [...document.querySelectorAll('#nav button')].filter(b => !b.hidden).sort((x, y) => x.getBoundingClientRect().left - y.getBoundingClientRect().left).map(b => b.dataset.p).join() }));
  const drag = async (p, pts, { gap = 16, stop } = {}) => {
    const s = p.cdp ||= await p.context().newCDPSession(p), T = (type, pt) => s.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [{ x: pt[0], y: pt[1] }] : [] });
    await T('touchStart', pts[0]); for (const q of pts.slice(1)) { await p.waitForTimeout(gap); await T('touchMove', q); } if (stop) await stop(); await T('touchEnd');
  };
  const line = (x0, x1, y = 330, y1 = y, n = 8) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y + (y1 - y) * i / n]);
  const calmDown = (p, page) => p.waitForFunction(q => page === q && !document.documentElement.classList.contains('swiping') && !document.getAnimations().some(x => x.effect.target && x.effect.target.classList && x.effect.target.classList.contains('page')), page, { timeout: 4000 });
  const clean = (s, page) => { a.equal(s.page, page); a.equal(s.shown, page); a.equal(s.styles, ''); a.equal(s.swiping, false); a.equal(s.y, 0); a(s.wide, 'nothing sticks out'); };

  for (const look of ['glass', 'metro', 'holo', 'terminal', 'bw']) {
    const p = await open(look);
    let mid; await drag(p, line(330, 180), { stop: async () => { mid = await p.evaluate(() => [$('#p-timer').getBoundingClientRect().left, $('#p-stats').getBoundingClientRect().left, $('#p-stats').hidden]); if (SH) await p.screenshot({ path: `${SH}/swipe-${look}.png` }); } });
    a(mid[0] < -90 && !mid[2] && mid[1] > 0 && mid[1] < 330, look + ' follows ' + mid); await calmDown(p, 'stats'); await p.waitForTimeout(80); const s = await state(p); clean(s, 'stats'); a(Math.abs(s.left - 20) < 22, look + ' lands ' + s.left);
    if (look === 'metro') { await p.waitForTimeout(300); a.match((await state(p)).order, /^stats,style/); }
    /* a small slow pull comes back; a sideways flick the other way goes back; at the first tab it only gives a little */
    await drag(p, line(300, 220), { gap: 40, stop: () => p.waitForTimeout(150) }); await p.waitForTimeout(600); clean(await state(p), 'stats');
    await drag(p, line(100, 190, 330, 335, 4), { gap: 8 }); await calmDown(p, 'timer'); await p.waitForTimeout(80); clean(await state(p), 'timer');
    await drag(p, line(100, 300), { stop: async () => { mid = await p.evaluate(() => $('#p-timer').getBoundingClientRect().left); } }); a(mid > 25 && mid < 90, look + ' resists ' + mid); await p.waitForTimeout(600); clean(await state(p), 'timer');
    /* up and down still scrolls, and does not change the tab */
    await drag(p, line(200, 215, 600, 300)); await p.waitForTimeout(700); { const s = await state(p); a.equal(s.page, 'timer'); a(s.y > 50, look + ' scrolls ' + s.y); }
    /* from half way down the page, and two swipes right after each other */
    await drag(p, line(330, 120)); await drag(p, line(330, 120)); await calmDown(p, 'style'); await p.waitForTimeout(100); clean(await state(p), 'style');
    /* a busy phone hands over the whole flick in one step */
    await drag(p, [[100, 330], [320, 332]], { gap: 60 }); await calmDown(p, 'stats'); await p.waitForTimeout(100); clean(await state(p), 'stats');
    a.deepEqual(p.errs, [], look); await p.context().close();
  }
  { /* the clock ticks, and the page is drawn again, under the finger */
    const p = await open('glass'); await p.evaluate(() => start()); await p.waitForTimeout(300); const r = await p.evaluate(() => { const b = $('#clock').lastElementChild.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await drag(p, line(r[0], r[0] - 180, r[1]), { gap: 160 }); await calmDown(p, 'stats'); await p.waitForTimeout(100); clean(await state(p), 'stats');
    await drag(p, line(100, 280), { stop: async () => { await p.evaluate(() => statsPage()); await p.waitForTimeout(20); } }); await calmDown(p, 'timer'); await p.waitForTimeout(100); clean(await state(p), 'timer'); a.deepEqual(p.errs, []); await p.context().close();
  }
  { /* the last moves can be missing: the finger is lifted further on than the page last heard */
    const p = await open('glass'); await p.evaluate(() => { const o = $('#clock'), T = (k, x) => { const t = [new Touch({ identifier: 1, target: o, clientX: x, clientY: 300 })]; o.dispatchEvent(new TouchEvent(k, { bubbles: true, cancelable: true, touches: k === 'touchend' ? [] : t, changedTouches: t })); }; window.__T = T; T('touchstart', 350); T('touchmove', 310); T('touchmove', 280); return new Promise(r => setTimeout(() => { T('touchend', 82); r(); }, 200)); });
    await calmDown(p, 'stats'); await p.waitForTimeout(100); clean(await state(p), 'stats');
    /* or no move at all */
    await p.evaluate(() => { const T = __T; T('touchstart', 82); return new Promise(r => setTimeout(() => { T('touchend', 350); r(); }, 600)); }); await calmDown(p, 'timer'); await p.waitForTimeout(100); clean(await state(p), 'timer'); a.deepEqual(p.errs, []); await p.context().close();
  }
  { /* a swipe while a Metro page still turns counts too */
    const p = await open('metro'); await p.evaluate(() => $('#nav [data-p=stats]').click()); await p.waitForTimeout(40); a(await p.evaluate(() => MetroMotion.busy)); await drag(p, line(330, 120)); await calmDown(p, 'style'); await p.waitForFunction(() => !MetroMotion.busy); await p.waitForTimeout(100); clean(await state(p), 'style'); a.deepEqual(p.errs, []); await p.context().close();
  }
  console.log('swipe ok');

  { /* Metro on a phone */
    const p = await open('metro'), quiet = () => p.waitForFunction(() => !MetroMotion.busy && !document.body.classList.contains('mm'), null, { timeout: 4000 });
    for (const [sel, page] of [['#nav [data-p=stats]', 'stats'], ['#nav [data-p=style]', 'style'], ['#nav [data-p=timer]', 'timer'], ['#today', 'stats'], ['#nav [data-p=timer]', 'timer']]) { await p.tap(sel); await quiet(); clean(await state(p), page); a.equal((await state(p)).order.split(',')[0], page); }
    await p.tap('#settings'); await quiet(); a(await p.evaluate(() => sheetOpen())); await p.tap('dialog .x'); await quiet(); a(!await p.evaluate(() => sheetOpen()));
    /* two quick taps: the second one counts */
    await p.evaluate(() => { document.querySelector('#nav [data-p=stats]').click(); setTimeout(() => document.querySelector('#nav [data-p=friends]').click(), 60); }); await p.waitForFunction(() => page === 'friends', null, { timeout: 3000 }); await quiet(); clean(await state(p), 'friends');
    await p.evaluate(() => go('timer')); await p.waitForTimeout(200); a.equal((await state(p)).order.split(',')[0], 'timer');
    await p.evaluate(() => void MetroMotion.flipLive('19 days', 'Best streak')); await p.waitForTimeout(700); await p.tap('#streak'); await quiet(); clean(await state(p), 'stats'); await p.evaluate(() => MetroMotion.back()); await quiet(); clean(await state(p), 'timer'); await p.waitForTimeout(700); a.equal(await p.locator('.mm-back').count(), 0);
    a.equal(await p.evaluate(() => { Look.set({ ui: 'glass' }); return [...document.querySelectorAll('#nav button')].map(b => b.style.getPropertyValue('--o')).join(''); }), '0000');
    /* opened again in Metro: the logo first, then the page, and then nothing left over */
    await p.evaluate(() => Look.set({ ui: 'metro' })); await p.goto('about:blank'); await p.goto('http://localhost:8123/mid/'); a.equal(await p.locator('#mm-splash').count(), 1); if (SH) await p.screenshot({ path: SH + '/launch.png' }); await quiet(); a.equal(await p.locator('#mm-splash').count(), 0); clean(await state(p), 'timer');
    a.equal(await p.evaluate(() => document.getAnimations().filter(x => x.effect.getTiming().fill === 'both' && x.effect.target.closest('.page,header,#nav') && x.playState === 'finished').length), 0);
    a.deepEqual(p.errs, []); await p.context().close();
  }
  { /* and on a wide screen */
    const p = await open('metro', { viewport: { width: 1300, height: 800 }, hasTouch: false, isMobile: false }), quiet = () => p.waitForFunction(() => !MetroMotion.busy, null, { timeout: 4000 });
    await p.click('#today'); if (SH) { await p.waitForTimeout(200); await p.screenshot({ path: SH + '/fly.png' }); } await quiet(); clean(await state(p), 'stats'); await p.click('#nav [data-p=timer]'); await quiet(); await p.waitForTimeout(900); clean(await state(p), 'timer');
    await p.click('#settings'); await quiet(); a(await p.evaluate(() => sheetOpen())); await p.click('dialog .x'); await quiet(); a(!await p.evaluate(() => sheetOpen())); await p.click('#nav [data-p=style]'); await quiet(); clean(await state(p), 'style'); a.equal(await p.locator('#mm-fly').count(), 0);
    a.deepEqual(p.errs, []); await p.context().close();
  }
  { /* reduced motion: only the change */
    const p = await open('metro', { reducedMotion: 'reduce' }); await drag(p, line(330, 180)); await p.waitForTimeout(150); clean(await state(p), 'stats'); await p.tap('#nav [data-p=timer]'); await p.waitForTimeout(150); clean(await state(p), 'timer'); a.deepEqual(p.errs, []); await p.context().close();
  }
  await b.close(); console.log('motion ok');
})().catch(e => { console.error(e); process.exit(1); });
