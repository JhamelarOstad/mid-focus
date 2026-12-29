/* Drives the test build in an emulator: node e2e.js <out folder>. Google is played by a small server in here. */
'use strict';
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto'), Core = require('../../../core.js');
const PKG = 'io.github.jhamelarostad.mehfocus', out = process.argv[2] || 'shots'; fs.mkdirSync(out, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 27, timeout: 120000 }), sh = c => adb('shell', c).trim(), nap = ms => new Promise(r => setTimeout(r, ms));
const SDK = +sh('getprop ro.build.version.sdk'); let bad = 0, shots = 0, asked = 0;
const is = (n, ok, more) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (more === undefined ? '' : ' ' + (typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 600))); if (!ok) bad++; };
const shot = n => fs.writeFileSync(path.join(out, `${SDK}-${String(++shots).padStart(2, '0')}-${n}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 27 }));
const test = async (n, f) => { try { await f(); } catch (e) { is(n, false, String(e.message)); try { shot('fail-' + n.replace(/\W+/g, '-')); } catch (x) {} } };
const dump = () => { for (let i = 0; i < 6; i++) { try { sh('rm -f /sdcard/w.xml; uiautomator dump /sdcard/w.xml'); const x = sh('cat /sdcard/w.xml'); if (x.includes('<node')) return x.replace(/&#10;/g, '\n').replace(/&amp;/g, '&'); } catch (e) {} } throw Error('no screen dump'); };
const nodes = () => [...dump().matchAll(/<node ([^>]*)>/g)].map(m => { const g = k => (m[1].match(new RegExp(' ' + k + '="([^"]*)"')) || [])[1] || '', b = g('bounds').match(/\d+/g).map(Number); return { t: g('text'), d: g('content-desc'), c: g('class'), on: g('checked') === 'true', x: (b[0] + b[2]) / 2 | 0, y: (b[1] + b[3]) / 2 | 0, h: b[3] - b[1] }; });
const find = t => { const l = nodes(), q = t.toLowerCase(); return l.find(n => n.t.toLowerCase() === q || n.d.toLowerCase() === q) || l.find(n => n.t.toLowerCase().includes(q)); };
const tapAt = (x, y) => sh(`input tap ${x} ${y}`), [W, H] = sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number);
const tap = async (t, scroll) => { for (let i = 0; i < (scroll ? 14 : 3); i++) { const n = find(t); if (n && n.h > 8 && n.y < H * .93) { tapAt(n.x, n.y); await nap(900); return n; } if (scroll) sh(`input swipe ${W / 2} ${H * .75 | 0} ${W / 2} ${H * .4 | 0} 500`); await nap(700); } throw Error('not on screen: ' + t); };
const top = () => { for (let i = 0; i < 5; i++) sh(`input swipe ${W / 2} ${H * .35 | 0} ${W / 2} ${H * .85 | 0} 120`); };
const has = t => !!find(t), log = () => adb('logcat', '-d', '-s', 'MehTest:I'), send = async (d, x = '') => { const id = 'q' + ++asked + 'q'; sh(`am broadcast -a meh.debug -n ${PKG}/.Debug --es id ${id} --es do ${d} ${x}`); for (let i = 0; i < 8; i++) { await nap(700); const m = log().match(new RegExp(id + ' did .*')); if (m) return m[0]; } return ''; };
const open = () => sh(`am start -W -n ${PKG}/.MainActivity`), home = () => sh('input keyevent HOME'), notes = () => sh('dumpsys notification --noredact').split('NotificationRecord(').slice(1).filter(x => x.includes('pkg=' + PKG)).map(x => ({ title: (x.match(/android\.title=(?:String|SpannableString)? ?\(?([^)\n]*)/) || [])[1], text: (x.match(/android\.text=(?:String|SpannableString)? ?\(?([^)\n]*)/) || [])[1] }));
const crashes = () => adb('logcat', '-d', '-b', 'crash');

/* ---- pretend Google ---- */
let slot = null, files = [], n = 0, writes = 0; const md5 = s => crypto.createHash('md5').update(s).digest('hex');
const server = http.createServer((q, r) => { let b = []; q.on('data', c => b.push(c)); q.on('end', () => {
  b = Buffer.concat(b).toString('utf8'); const u = new URL(q.url, 'http://x'), ok = (o, c) => { r.writeHead(c || 200, { 'Content-Type': 'application/json' }); r.end(typeof o === 'string' ? o : JSON.stringify(o)); }, m = q.headers['x-http-method-override'] || q.method, id = u.pathname.split('/').pop();
  if (u.pathname === '/app/swap') { const j = JSON.parse(b); return j.code === 'code-1234567890' && /^[\w-]{43}$/.test(j.verifier) ? ok({ access_token: 'at', refresh_token: 'rt', expires_in: 3600, scope: 'openid https://www.googleapis.com/auth/drive.appdata' }) : ok({ error: 'bad' }, 400); }
  if (u.pathname === '/app/start') { slot = { v: JSON.parse(b).verifier }; return ok({ n: 42 }); }
  if (u.pathname === '/app/token') { if (!slot || JSON.parse(b).verifier !== slot.v) return ok({ error: 'gone' }, 410); return ok(slot.done ? { access_token: 'at', refresh_token: 'rt', expires_in: 3600, scope: 'openid https://www.googleapis.com/auth/drive.appdata' } : { wait: true }); }
  if (u.pathname === '/app/renew') return ok({ access_token: 'at', expires_in: 3600 }); if (u.pathname === '/revoke') return ok({});
  if (q.headers.authorization !== 'Bearer at') return ok({}, 401);
  if (u.pathname.endsWith('/about')) return ok({ user: { emailAddress: 'test@example.com' } });
  const f = files.find(x => x.id === id), meta = x => ({ id: x.id, md5Checksum: md5(x.text) });
  if (u.pathname === '/drive/v3/files' && m === 'GET') return ok({ files: files.map(meta) });
  if (u.pathname === '/upload/drive/v3/files' && m === 'POST') { writes++; const x = { id: 'f' + ++n, text: b.split('\r\n\r\n')[2].split('\r\n--')[0] }; files.push(x); return ok(meta(x)); }
  if (f && m === 'PATCH') { writes++; f.text = b; return ok(meta(f)); } if (f && m === 'DELETE') { files = files.filter(x => x !== f); r.writeHead(204); return r.end(); } if (f) return ok(f.text); ok({}, 404);
}); });

(async () => {
  server.listen(8099); sh(`am force-stop ${PKG}`);
  try { sh('settings put secure immersive_mode_confirmations confirmed'); sh('pm disable-user org.chromium.webview_shell'); } catch (e) {}
  const cold = open().match(/TotalTime: (\d+)/); await nap(2500); console.log('cold start ms', cold && cold[1]);
  await test('first screen', async () => { is('first screen', has('Start') && has('Timer') && has('Stats')); shot('timer'); });
  await test('history', async () => { is('seeded', /n=60/.test(await send('seed', '--ei n 60'))); shot('timer-history'); await tap('Stats'); shot('stats'); is('stats list', has('Physics')); sh(`input swipe ${W / 2} ${H * .8 | 0} ${W / 2} ${H * .2 | 0} 500`); await nap(800); shot('stats-sessions'); });
  await test('settings', async () => { await tap('Settings'); shot('settings'); const b = nodes().find(x => x.c.endsWith('Switch')); await tap('Start focus by itself'); const c = nodes().filter(x => x.c.endsWith('Switch')); is('a switch turns off', c.some(x => !x.on), b); shot('settings-off'); await tap('Start focus by itself');
    await tap('Lengths'); shot('lengths'); await tap('Cancel'); await tap('Sound', true); shot('sound'); await tap('Drops'); { const s = await send('state'); is('ring preview plays', /ring=true/.test(s), s); } await tap('OK'); is('ring chosen', has('Drops')); });
  await test('subject', async () => { await tap('Timer'); await tap('No subject'); shot('subjects'); await tap('Chemistry'); is('subject picked', has('Chemistry')); });
  await test('running', async () => { await send('set', '--es k black --ei n 0'); await tap('Start'); await nap(2500); shot('running'); const x = notes(); is('timer notification', x.some(y => y.title === 'Focus' && /Ends at/.test(y.text)), x); is('alarm set', sh('dumpsys alarm').includes(PKG)); sh('cmd statusbar expand-notifications || service call statusbar 1'); await nap(1800); shot('notification'); sh('input keyevent BACK'); });
  await test('cpu', async () => { await nap(1500); const p = sh(`pidof ${PKG} || ps | grep ${PKG}`).match(/\d+/)[0], j = () => sh(`cat /proc/${p}/stat`).split(') ')[1].split(' ').slice(11, 13).reduce((a, b) => a + +b, 0), a = j(); await nap(20000); console.log('timer on screen: CPU ' + ((j() - a) / 20).toFixed(2) + '% of one core'); console.log(sh(`dumpsys meminfo ${PKG} | grep -E "TOTAL" | head -1`)); sh(`dumpsys gfxinfo ${PKG} reset`); });
  await test('black screen', async () => { await send('set', '--es k black --ei n 5'); await nap(8000); shot('black'); tapAt(W / 2, H / 4); await nap(1500); shot('black-left'); await send('set', '--es k black --ei n 0'); });
  await test('turned', async () => { sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); await nap(2500); shot('turned'); sh('settings put system user_rotation 0'); await nap(2000); });
  await test('end in the background', async () => { home(); await nap(800); is('short round', /run=true/.test(await send('len', '--ei ms 6000'))); await nap(9500); const l = notes(); is('time’s up shown', l.some(x => /Focus done/.test(x.title)), l); is('break started by itself', l.some(x => /Break/.test(x.title) && /Ends at/.test(x.text))); shot('done-in-background'); const s = await send('state'); is('session saved', /n=61/.test(s) && /phase=short/.test(s), s); });
  await test('end while closed', async () => { await send('len', '--ei ms 9000'); sh(`am kill ${PKG}`); sh('input keyevent POWER'); if (SDK >= 23) try { sh('dumpsys deviceidle force-idle'); } catch (e) {} await nap(12000); const l = notes(); is('rings in deep sleep', l.some(x => /over/.test(x.title)), l); try { sh('dumpsys deviceidle unforce || dumpsys deviceidle step'); } catch (e) {} sh('input keyevent WAKEUP'); sh('input keyevent 82'); await nap(1500); open(); await nap(2000); });
  await test('killed process', async () => { sh(`am force-stop ${PKG}`); open(); await nap(2500); const s = await send('state'); is('timer goes on after force stop', /run=true/.test(s) && /n=61/.test(s), s); await tap('Pause'); shot('paused'); is('paused', has('Resume')); });
  await test('dialog', async () => { await send('set', '--es k autoBreak --ez b false'); await tap('Resume'); await send('len', '--ei ms 2500'); await nap(4500); shot('focus-done'); is('focus done dialog', has('Focus done')); await tap('Not now'); });
  await test('sync', async () => {
    /* the main app has been here first, with one session, a newer name for a subject, and a deletion */
    const t = Date.now(), web = { app: 'midfocus', v: 1, sessions: [{ id: 'web1-0', sid: 'web1', s: t - 9e6, e: t - 7.2e6, sub: 'subPhysics', u: t - 7e6 }], subjects: [{ id: 'subPhysics', name: 'পদার্থবিজ্ঞান', color: '#2F6FEB', u: t - 1e6 }], exams: [{ id: 'ex1', name: 'HSC Test', day: Core.addDays(Core.dayKey(t), 40), u: t - 1e6 }], notes: { web1: 'ওয়েব থেকে 😀' }, gone: { 'seed3-0': t - 1000 }, nu: { web1: t - 7e6 }, settings: { dv: 2, focus: 30, short: 6, long: 15, cycles: 4, autoBreak: true, autoFocus: true, ring: 'tide', black: 0, goal: 90, week: 6, font: 'led', color: '#FF5A52', fx: 'stars' }, setAt: t - 500 };
    files = [{ id: 'f0', text: Core.canon(web) }]; await send('fake', '--es url http://10.0.2.2:8099'); await tap('Settings'); await tap('Sign-in page not working?', true); await nap(3500); shot('qr');
    is('number shown', has('Pick 42')); is('waits', slot && !has('test@example.com')); slot.done = true; await nap(9000); top(); await tap('Sync now', true); await nap(2500); shot('synced-qr'); is('signed in with another phone', has('test@example.com'));
    await tap('Disconnect'); await tap('Disconnect'); await nap(1500); is('disconnected', has('Connect Google Drive')); files = [{ id: 'f0', text: Core.canon(web) }];
    top(); await tap('Connect Google Drive', true); await nap(6000); shot('browser');
    const st = sh(`run-as ${PKG} cat shared_prefs/meh.xml`).match(/name="state">([^<]*)/)[1]; sh(`am start -a android.intent.action.VIEW -d 'midfocus://signin?code=code-1234567890&state=${st}' ${PKG}`); await nap(5000); await tap('Settings'); top(); await tap('Sync now', true); await nap(3500); shot('synced'); is('synced', has('test@example.com'));
    const got = JSON.parse(files[0].text), c = Core.clean(got, Date.now()); is('both histories in Drive', files.length === 1 && c.sessions.some(x => x.id === 'web1-0') && c.sessions.some(x => x.id === 'seed5-0') && !c.sessions.some(x => x.id === 'seed3-0'), c.sessions.length);
    is('newer subject name kept', c.subjects.find(x => x.id === 'subPhysics').name === 'পদার্থবিজ্ঞান'); is('the main app’s own settings untouched', got.settings.font === 'led' && got.settings.fx === 'stars' && got.settings.focus === 30, got.settings);
    is('text is what the web app would write', files[0].text === Core.canon(Object.assign({ app: 'midfocus', v: 1 }, (d => { delete d.settings; return d; })(Core.clean(got, Date.now())), { settings: got.settings, setAt: got.setAt })));
    const w = writes; await tap('Sync now'); await nap(3000); is('nothing new, nothing written', writes === w, writes - w); await tap('Timer'); shot('timer-synced'); is('exam from Drive', has('HSC Test in 40 days')); });
  await test('network', async () => { sh(`am broadcast -a meh.debug -n ${PKG}/.Debug --es do net`); await nap(15000); const l = log().split('\n').filter(x => x.includes(' net http')).map(x => x.replace(/.*net /, '')); console.log(l.join('\n')); is('all sites reachable', l.length === 5 && !l.some(x => /app=FAIL/.test(x))); });
  await test('update check', async () => { await tap('Settings'); await tap('Check for updates', true); await nap(500); shot('about'); });
  const c = crashes(); is('no crash', !c.includes(PKG), c.slice(0, 1500)); fs.writeFileSync(path.join(out, SDK + '-crash.txt'), c); console.log(adb('logcat', '-d', '-s', 'MehFocus:W').split('\n').filter(x => /no answer|Exception/.test(x)).slice(0, 12).join('\n')); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
