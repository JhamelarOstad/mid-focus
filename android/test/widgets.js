/* Checks the home screen widgets in the test build's stand-in home screen (WidgetWall). node widgets.js <out folder> */
'use strict';
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const PKG = 'io.github.jhamelarostad.midfocus', out = path.join(process.argv[2] || 'shots', 'widgets'); fs.mkdirSync(out, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 26 }), sh = c => adb('shell', c).trim(), nap = ms => new Promise(r => setTimeout(r, ms));
const SDK = +sh('getprop ro.build.version.sdk'); let bad = 0, ws, n = 0; const calls = {};
const is = (name, ok, more) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (more === undefined ? '' : ' ' + String(JSON.stringify(more)).slice(0, 600))); if (!ok) bad++; };
const pid = () => { try { return sh('pidof ' + PKG); } catch (e) { return ''; } };
async function connect() {
  if (ws) ws.close();
  for (let i = 0; i < 40; i++) try {
    adb('forward', 'tcp:9334', 'localabstract:webview_devtools_remote_' + pid());
    const t = (await (await fetch('http://127.0.0.1:9334/json')).json()).find(x => x.type === 'page' && /mid-focus/.test(x.url)); if (!t) throw 0;
    ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    ws.onmessage = m => { const d = JSON.parse(m.data); if (calls[d.id]) { calls[d.id](d); delete calls[d.id]; } };
    if (await js('typeof Native === "object" && document.readyState === "complete"')) return; throw 0;
  } catch (e) { await nap(1000); }
  throw Error('no page');
}
const js = async code => { const id = ++n, d = await Promise.race([new Promise(r => { calls[id] = r; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true, userGesture: true } })); }), nap(12000).then(() => { throw Error('no answer: ' + code.slice(0, 60)); })]); if (d.result.exceptionDetails) throw Error(code.slice(0, 80) + ': ' + JSON.stringify(d.result.exceptionDetails.exception || {}).slice(0, 300)); return d.result.result.value; };
const pref = k => { const m = sh(`run-as ${PKG} cat shared_prefs/native.xml`).match(new RegExp(`name="${k}"(?: value="([^"]*)"|>([^<]*)<)`)); return m ? (m[1] || m[2]).replace(/&quot;/g, '"').replace(/&amp;/g, '&') : ''; };
const data = () => JSON.parse(pref('widgets') || '{}'), wall = (k, v) => sh(`am start -n ${PKG}/.WidgetWall --es ${k} '${v}'`), tap = async t => { wall('tap', t); await nap(1500); const l = adb('logcat', '-d', '-s', 'wall').trim().split('\n').pop(); if (!/ true$/.test(l) && !/w_tick/.test(t)) /* a switch says no even when it was pressed */ is('tapped ' + t, false, l); };
async function shots(name) { wall('shots', name); await nap(6000); for (const f of sh(`run-as ${PKG} ls files/${name}`).split(/\s+/)) fs.writeFileSync(path.join(out, `${SDK}-${name}-${f}`), execFileSync('adb', ['exec-out', 'run-as', PKG, 'cat', `files/${name}/${f}`], { maxBuffer: 1 << 26 })); }
const SHOW = 'streak:150x70,timer:320x180,timer:320x130,timer:180x76,today:160x110,today:150x70,streak:150x110,week:320x170,calendar:320x330,calendar:320x180,calendar:110x100,reminders:320x190,todo:250x270,notes:320x270,alarm:250x210';
/* The size a lock screen gives: about four cells by three. */
const LOCK = ['timer', 'today', 'streak', 'week', 'calendar', 'reminders', 'todo', 'notes', 'alarm'].map(k => k + ':360x250').join();

(async () => {
  sh('input keyevent WAKEUP'); sh('wm dismiss-keyguard'); if (SDK >= 33) sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`);
  sh(`appwidget grantbind --package ${PKG} --user 0`); sh(`am force-stop ${PKG}`); sh(`am start -W -n ${PKG}/.MainActivity`); await connect(); await nap(2500);
  await js(`(() => { closeSheet(); const D = 864e5, t = Core.keyDate(Core.dayKey(Date.now())).getTime(), now = Date.now(), at = (d, h, m) => { const x = new Date(t); return new Date(x.getFullYear(), x.getMonth(), x.getDate() + d, h, m || 0).getTime(); };
    editDb(d => { d.sessions = []; for (let i = 1; i < 12; i++) d.sessions.push({ id: 'w' + i, sid: 'w' + i, s: at(-i, 1), e: at(-i, 1) + (40 + i * 37 % 110) * 6e4, sub: '', u: now }); d.sessions.push({ id: 'w0', sid: 'w0', s: Math.max(t, now - 85 * 6e4), e: now, sub: '', u: now }); d.exams = [{ id: 'e1', name: 'Physics first paper', day: Core.addDays(Core.dayKey(now), 5), u: now }]; });
    Cards.edit(d => { for (const k of ['todo', 'rem', 'pad', 'alarm']) d[k] = []; const add = (k, l) => l.forEach((x, i) => d[k].push(Object.assign({ id: k + i, c: now + i, u: now - i }, x)));
      add('todo', [{ text: 'Vectors, exercise 2.3' }, { text: 'Read Raincoat again' }, { text: 'Print the chemistry sheet' }, { text: 'Lab copy', done: 1 }]);
      add('rem', [{ text: 'Call the lab', at: now + 36e5 }, { text: 'Biology group study', at: at(1, 17) }, { text: 'Revise formulas', at: at(2, 7), rep: 'day' }]);
      add('alarm', [{ t: '06:30', days: 31, on: true, name: 'School' }, { t: '08:00', days: 96, on: false, name: 'Weekend' }, { t: '21:45', days: 0, on: true, name: '' }]);
      add('pad', [{ text: 'Physics\\nWork = **force** times distance\\n* only the part _along_ the path\\n* ==unit: joule==' }, { text: 'Buy a new geometry box and two gel pens' }, { text: 'Books to return\\n1. Kopila\\n2. *Lalsalu*' }, { text: 'Chapter 4\\n**Equilibrium** shifts to undo a change' }]); }); })()`);
  await nap(2000); is('the app told the widgets', data().todo && data().todo.length === 4 && data().pad.length === 4, pref('widgets'));
  wall('show', SHOW); await nap(5000); is('every widget is there', adb('logcat', '-d', '-s', 'wall').match(/bound true/g).length === SHOW.split(',').length);
  await shots('light'); sh('cmd uimode night yes'); await nap(2500); wall('show', SHOW); await nap(4000); await shots('dark'); sh('cmd uimode night no'); await nap(2500);
  wall('show', LOCK); await nap(4000); await shots('lock');
  is('nothing went wrong while drawing', !/widget (timer|today|streak|week|calendar|reminders|todo|notes|alarm)\b/.test(adb('logcat', '-d', '-s', 'midfocus:W')), adb('logcat', '-d', '-s', 'midfocus:W').slice(-400));
  /* with the page there */
  await tap('todo:w_tick:0'); await nap(1500); is('a tick reaches the app', await js(`!!Cards.read().todo.find(x => x.id === 'todo0').done`));
  await tap('timer:w_go'); is('Start starts the timer', await js('tm.run')); await shots('running');
  await tap('timer:w_next'); is('Skip skips', await js(`tm.phase === 'short'`)); await tap('timer:w_go'); await js('setPhase("focus", 0), sync(), 1');
  /* without it: the app is stopped, only the widgets are left */
  await nap(7000); sh(`am force-stop ${PKG}`); wall('show', SHOW); await nap(4000);
  await tap('todo:w_tick:0'); await tap('alarm:w_tick:1'); await tap('reminders:w_tick:0'); await nap(1500);
  let d = data(); is('ticks show without the app', d.todo.find(x => x.id === 'todo1').done && d.alarm.find(x => x.id === 'alarm1').on && !d.rem.some(x => x.id === 'rem0'), d);
  const next = JSON.parse(pref('cards')); is('the alarm is set, the reminder is not', next.some(x => x.id === 'alarm1') && !next.some(x => x.id === 'rem0'), next);
  const web = () => { try { return /webview_devtools_remote_/.test(sh('cat /proc/net/unix')); } catch (e) { return false; } };
  is('and the page never started', !web()); await shots('ticked');
  await tap('timer:w_go'); await nap(9000); const plan = JSON.parse(pref('plan')); is('Start works with the app closed', plan.run === true, plan); is('its notification is there', /Focus/.test(sh('dumpsys notification --noredact | grep -A60 ' + PKG + ' | grep android.title || true')));
  sh(`am start -W -n ${PKG}/.MainActivity`); await connect(); await nap(1500);
  is('the app catches up', await js(`(() => { const d = Cards.read(); return !!d.todo.find(x => x.id === 'todo1').done && d.alarm.find(x => x.id === 'alarm1').on && !d.rem.some(x => x.id === 'rem0'); })()`));
  await js('pause(), stopEarly(false), 1');
  for (const [c, want] of [['reminders', 'New reminder'], ['alarm', 'New alarm']]) { sh(`am start -n ${PKG}/.MainActivity --es card ${c} --es id "" --ez add true`); let t = ''; for (let i = 0; i < 16 && !t.includes(want); i++) { await nap(500); t = await js(`dlg.open ? dlg.textContent : ''`); } is(`+ on ${c} opens it`, t.includes(want), t.slice(0, 80)); await js('closeSheet()'); }
  await js('settingsSheet(), 1'); await nap(800); is('Settings offers the widgets', await js(`dlg.textContent.includes('Home screen widgets')`) || !(await js('MidNative.canPin()')));
  console.log(bad ? bad + ' failed' : 'all widget checks passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e); process.exit(1); });
