/* Drives the debug app in an emulator: adb for the phone, Chrome's debugging protocol for the page. node cdp.js <out folder> */
'use strict';
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const PKG = 'io.github.jhamelarostad.midfocus', out = process.argv[2] || 'shots'; fs.mkdirSync(out, { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 26 }), sh = c => adb('shell', c).trim(), nap = ms => new Promise(r => setTimeout(r, ms));
const SDK = +sh('getprop ro.build.version.sdk');
let ws, n = 0, bad = 0; const calls = {};
const pid = () => { try { return sh('pidof ' + PKG); } catch (e) { return ''; } };
async function connect() {
  if (ws) try { ws.close(); } catch (e) {}
  for (let i = 0; i < 40; i++) {
    try {
      const p = pid(); if (!p) throw 0; adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + p);
      const t = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => x.type === 'page' && /mid-focus/.test(x.url)); if (!t) throw 0;
      ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
      ws.onmessage = m => { const d = JSON.parse(m.data); if (calls[d.id]) { calls[d.id](d); delete calls[d.id]; } };
      if (await js('typeof tm') === 'object' && await js('document.readyState') === 'complete') return;
    } catch (e) {} await nap(1500);
  }
  throw Error('no page');
}
const js = async code => { const id = ++n, d = await Promise.race([new Promise(r => { calls[id] = r; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true, userGesture: true } })); }), nap(12000).then(() => { throw Error('page did not answer: ' + code.slice(0, 60)); })]); if (d.result.exceptionDetails) throw Error(code.slice(0, 80) + ': ' + (d.result.exceptionDetails.exception || {}).description); return d.result.result.value; };
const shot = name => fs.writeFileSync(path.join(out, `${SDK}-${name}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 27 }));
const is = (name, ok, more) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok && !more ? '' : ' ' + (more === undefined ? '' : JSON.stringify(more)).slice(0, 900))); if (!ok) bad++; };
const test = async (name, fn) => { try { if (ws) await js('1').catch(connect); await fn(); } catch (e) { is(name, false, e.message); try { shot('fail-' + name.replace(/\W+/g, '-')); } catch (x) {} } };
const notes = () => sh('dumpsys notification --noredact').split('NotificationRecord(').slice(1).filter(x => x.includes('pkg=' + PKG)).map(x => ({ up: /Notification\(channel=up /.test(x), live: /Notification\(channel=timer /.test(x), title: (x.match(/android\.title=String \(([^)]*)/) || [])[1], text: (x.match(/android\.text=String \(([^)]*)/) || [])[1], promoted: /PROMOTED_ONGOING/.test(x), chrono: /android\.chronometerCountDown=Boolean \(true/.test(x) }));
const open = () => sh(`am start -W -n ${PKG}/.MainActivity`), home = () => sh('input keyevent HOME');
/* A round that ends in ms. */
const round = (phase, ms) => js(`(() => { if (sheetOpen()) closeSheet(); if (black) leaveBlack(); if (!idle()) stopEarly(false); setPhase('${phase}', 0); start(); tm.len = ${ms}; saveTm(); sync(); return tm.run; })()`);
const state = () => js(`({ run: tm.run, phase: tm.phase, idle: idle(), n: db.sessions.length, black, hidden: document.hidden })`);
const rang = () => +(sh(`run-as ${PKG} cat shared_prefs/native.xml`).match(/name="rang" value="(\d+)"/) || [0, 0])[1];

(async () => {
  const boots = () => +sh('pidof system_server'), full = n => { fs.writeFileSync(path.join(out, n + '.txt'), adb('logcat', '-d', '-b', 'all')); };
  sh('logcat -G 16M'); let b = boots();
  const calm = async name => { await nap(9000); let c = 0; try { c = boots(); } catch (e) {} is(name + ': system still up', c === b, { b, c }); if (c !== b) { full('crash-' + name.replace(/\W+/g, '-')); adb('wait-for-device'); await nap(45000); b = boots(); adb('logcat', '-b', 'all', '-c'); } };
  /* control: another app, then home, without ours running */
  sh('am start -W -a android.settings.SETTINGS'); await nap(4000); home(); await calm('control: Settings then home');
  sh('am start -W -a android.settings.SETTINGS'); await nap(4000); home(); await calm('control again');
  open(); await connect(); await js('closeSheet()').catch(() => {}); home(); await calm('ours idle then home');
  open(); await connect(); await round('focus', 600000); await nap(3000); home(); await calm('ours running, no notification permission');
  sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`); open(); await nap(2000); await connect(); await round('focus', 600000); await nap(3000); home(); await calm('ours running with Live Update'); console.log(JSON.stringify(notes()));
  open(); await nap(2000); await connect(); const before = rang(); await round('focus', 14000); home(); await calm('ends in background'); await nap(9000); is('rang in the background', rang() > before); console.log(JSON.stringify(notes()));
  console.log(adb('logcat', '-d').split('\n').filter(l => /AudioHardening|hardening/i.test(l)).slice(-5).join('\n')); is('state', true, await js('({p:tm.phase,r:tm.run})').catch(e => e.message));
  full('end'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e); try { fs.writeFileSync(path.join(out, 'fail.txt'), adb('logcat', '-d', '-b', 'all')); } catch (x) {} process.exit(1); });
