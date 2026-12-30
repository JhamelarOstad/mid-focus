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
/* Taking a picture of a busy page is what the Android 16 emulator dies of, so there only the alarm screen gets one, until everything else is checked. */
let camera = SDK < 36;
const shot = name => (camera || /^4[24]-/.test(name)) && fs.writeFileSync(path.join(out, `${SDK}-${name}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 27 }));
const is = (name, ok, more) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok && !more ? '' : ' ' + (more === undefined ? '' : JSON.stringify(more)).slice(0, 2500))); if (!ok) bad++; };
/* If the emulator itself has died, stop at once and show why, instead of failing every test after it. */
const lost = () => { try { execFileSync('adb', ['shell', 'true'], { timeout: 15000 }); } catch (e) { console.log('THE EMULATOR IS GONE'); try { console.log(execFileSync('sh', ['-c', 'free -m; df -h / | tail -1; sudo dmesg | tail -25; ps aux | grep -c [q]emu-system; true'], { timeout: 20000 }).toString()); } catch (x) {} process.exit(1); } };
const test = async (name, fn) => { if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) return; try { if (ws) await js('1').catch(connect); await fn(); } catch (e) { is(name, false, e.message); lost(); try { shot('fail-' + name.replace(/\W+/g, '-')); } catch (x) {} } };
const notes = () => sh('dumpsys notification --noredact').split('NotificationRecord(').slice(1).filter(x => x.includes('pkg=' + PKG)).map(x => ({ up: /Notification\(channel=up /.test(x), live: /Notification\(channel=timer /.test(x), title: (x.match(/android\.title=String \(([^)]*)/) || [])[1], text: (x.match(/android\.text=String \(([^)]*)/) || [])[1], promoted: /PROMOTED_ONGOING/.test(x), chrono: /android\.chronometerCountDown=Boolean \(true/.test(x) }));
const open = () => sh(`am start -W -n ${PKG}/.MainActivity`), home = () => sh('input keyevent HOME');
/* A round that ends in ms. */
const round = (phase, ms) => js(`(() => { if (sheetOpen()) closeSheet(); if (black) leaveBlack(); if (!idle()) stopEarly(false); setPhase('${phase}', 0); start(); tm.len = ${ms}; saveTm(); sync(); return tm.run; })()`);
const state = () => js(`({ run: tm.run, phase: tm.phase, idle: idle(), n: db.sessions.length, black, hidden: document.hidden })`);
const rang = () => +(sh(`run-as ${PKG} cat shared_prefs/native.xml`).match(/name="rang" value="(\d+)"/) || [0, 0])[1];

(async () => {
  sh('input keyevent WAKEUP; wm dismiss-keyguard; settings put system screen_off_timeout 600000; settings put secure immersive_mode_confirmations confirmed'); adb('logcat', '-c'); open(); await connect();
  await test('first launch', async () => {
    await nap(2500); shot('1-setup'); is('setup sheet opens', (await js(`dlg.getAttribute('aria-label')`)) === 'Before you start.');
    const s = JSON.parse(await js('MidNative.setup()')); is('setup state', s.alarm === true && s.battery === false, s);
    if (SDK >= 33) { is('notifications start off', !s.notify); sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`); }
    home(); await nap(1500); open(); await nap(1500); is('rows refresh', (await js(`setTimeout(()=>0), JSON.parse(MidNative.setup()).notify`)) === true); shot('2-setup-allowed'); await js('closeSheet()'); await nap(600); shot('3-timer');
    is('insets reach the page', /px/.test(await js(`getComputedStyle(document.documentElement).getPropertyValue('--sat')`)), await js(`getComputedStyle(document.documentElement).getPropertyValue('--sat')+' '+getComputedStyle(document.documentElement).getPropertyValue('--sab')`));
    is('no old service worker', !(await js(`'serviceWorker' in navigator`))); is('webview', true, await js('navigator.userAgent'));
  });
  await test('settings', async () => { await js('$("#settings").click()'); await nap(700); await js(`[...dlg.querySelectorAll('h3')].find(h => h.textContent === 'This app').scrollIntoView()`); await nap(500); shot('4-settings'); is('our settings rows', (await js(`dlg.textContent`)).includes('Ring like an alarm')); is('about lines', (await js('dlg.textContent')).includes('Ashriya Zannat Aarya') && (await js('dlg.textContent')).includes('Zaarin Sabah Zinia')); await js(`$('#about').scrollIntoView()`); await nap(400); shot('5-about'); sh('input keyevent BACK'); await nap(500); is('back closes the sheet', !(await js('sheetOpen()'))); });
  /* Alarms and reminders of the Clock tab. Java rings them, with or without the page. */
  const pref = k => { const m = sh(`run-as ${PKG} cat shared_prefs/native.xml`).match(new RegExp(`name="${k}"(?: value="([^"]*)"|>([^<]*)<)`)); return m ? (m[1] || m[2]).replace(/&quot;/g, '"') : ''; };
  const onTop = () => /(topR|mR)esumedActivity[^\n]*AlarmActivity/.test(sh('dumpsys activity activities')), cardNotes = () => sh('dumpsys notification --noredact').split('NotificationRecord(').slice(1).filter(x => x.includes('pkg=' + PKG) && /channel=cards /.test(x)).map(x => (x.match(/android\.title=String \(([^)]*)/) || [])[1]).filter(Boolean); /* a group's own entry has no title */
  const press = async text => { for (let i = 0; i < 4; i++) { try { sh('uiautomator dump /sdcard/u.xml'); const m = sh('cat /sdcard/u.xml').match(new RegExp(`text="${text}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`, 'i')); if (m) { sh(`input tap ${(+m[1] + +m[3]) / 2} ${(+m[2] + +m[4]) / 2}`); await nap(1500); return true; } } catch (e) {} await nap(1000); } return false; };
  const vibrates = () => /mIsVibrating=true|isVibrating=?:? ?true/i.test(sh('dumpsys vibrator_manager || true')), sounds = () => (sh('dumpsys audio').match(/AudioPlaybackConfiguration[^\n]*USAGE_ALARM[^\n]*/g) || []).some(x => /state:started/.test(x));
  const add = o => js(`(() => { const n = Date.now(), x = Object.assign({ id: Core.newId(), c: n, u: n }, ${o}); Cards.edit(d => d['t' in x ? 'alarm' : 'rem'].push(x)); return x.id; })()`);
  /* Android 16 only writes down what Android 17 mutes. "partial" are the rules for apps made for Android 16 or older, like this one. "full" comes when we target 37: alarms are exempt there, reminders will need another look. */
  const muted = () => (adb('logcat', '-d').match(/AudioHardening[^\n]*midfocus[^\n]*partial/g) || []).length;
  /* The phone's own keyboard and long press, which a computer's browser only imitates. */
  await test('notes', async () => {
    await js(`closeSheet(); go('timer'); Cards.open('notes')`); await nap(1500);
    const mid = q => js(`(() => { const r = document.querySelector('${q}').getBoundingClientRect(), d = devicePixelRatio; return [(r.left + Math.min(60, r.width / 2)) * d, (r.top + Math.min(12, r.height / 2)) * d]; })()`);
    /* holds a moment, then moves by so many page pixels */
    const carry = async (x, y, dx, dy) => { const d = await js('devicePixelRatio'), f = (what, k) => sh(`input motionevent ${what} ${x + dx * d * k} ${y + dy * d * k}`); f('DOWN', 0); await nap(1200); for (let i = 1; i <= 8; i++) { f('MOVE', i / 8); await nap(60); } await nap(400); f('UP', 1); };
    const [x, y] = await mid('.ned'); sh(`input tap ${x} ${y}`); const shown = () => /mInputShown=true/.test(sh('dumpsys input_method')); for (let i = 0; i < 20 && !shown(); i++) await nap(800); is('the keyboard opens', shown()); await nap(1500);
    /* letter by letter, like a quick person: adb's own bursts come faster than any keyboard */
    const write = async t => { for (const c of t) sh(`input text '${c === ' ' ? '%s' : c}'`); }; await write('* one'); sh('input keyevent ENTER'); await write('**two** more'); await nap(800); shot('3b-note-keyboard'); is('a list goes on', (await js(`document.querySelector('.ned').textContent`)) === '• one\n• **two** more', await js(`document.querySelector('.ned').textContent`));
    is('the keyboard leaves the buttons free', await js(`[...dlg.querySelectorAll('.btns button')].every(b => { const r = b.getBoundingClientRect(); return r.height > 20 && r.bottom <= visualViewport.height + 1; })`));
    sh('input keyevent BACK'); await nap(900); if (await js('dlg.open')) { sh('input keyevent BACK'); await nap(900); } is('back closes and keeps the note', !(await js('dlg.open')) && (await js('Cards.read().pad.map(x => x.text).join()')) === '• one\n• **two** more', await js('Cards.read().pad'));
    await js(`Cards.edit(d => { const n = Date.now(); d.pad = ['aa', 'bb', 'cc'].map((t, i) => ({ id: Core.newId(), text: t, c: n - i * 1000, u: n })); }); document.querySelector('.s-notes').scrollIntoView({ block: 'center' })`); await nap(900);
    const tiles = () => js(`Core.tiles(Cards.read()).map(x => x.text).join()`), t0 = await mid('.tile'), first = await tiles(), w = await js(`document.querySelector('.tile').offsetWidth`);
    await carry(...t0, w + 10, 0); await nap(1000); shot('3d-note-moved'); is('a held note moves', (await tiles()) !== first, [first, await tiles()]); is('and doesn’t open', !(await js('dlg.open')));
    const y0 = await js('scrollY'), t1 = await mid('.tile'); sh(`input swipe ${t1[0]} ${t1[1]} ${t1[0]} ${t1[1] + 500} 200`); await nap(1200); is('a swipe over a note scrolls', Math.abs((await js('scrollY')) - y0) > 20 && !(await js('dlg.open')), [y0, await js('scrollY')]);
    const order = () => js(`[...document.querySelectorAll('.slot')].map(x => x.dataset.c).join()`), was = await order();
    await js(`document.querySelector('.s-todo').scrollIntoView({ block: 'center' })`); await nap(600); const [a, b] = await mid('.s-todo h3');
    await carry(a, b, 0, -250); await nap(1200); shot('3c-cards-moved'); if (+(await js(`(navigator.userAgent.match(/Chrome\\/(\\d+)/) || [])[1]`)) < 100) console.log('skipped moving a card: this old browser engine (91) scrolls the page and gives no say in it. 124 and later are fine'); else is('a card moves with a long press', (await order()) !== was, { was, now: await order()});
    is('and selects no text', !(await js('String(getSelection())')), await js('String(getSelection())')); await js(`Cards.edit(d => { d.pad = []; d.tiles = { u: Date.now(), l: [] }; d.order = { u: Date.now(), l: [] }; }); scrollTo(0, 0)`);
  });
  await test('reminders', async () => {
    const quiet = muted();
    await js(`closeSheet(); if (!idle()) stopEarly(false); go('timer')`); let before = rang(); await add(`{ text: 'Open reminder', at: n + 5000 }`); await nap(9000); is('reminder in the open app', (await js('dlg.open && dlg.textContent')) + '' !== 'false' && (await js('dlg.textContent')).includes('Open reminder'), await js('dlg.textContent')); is('it sounds', rang() > before); is('no notification as well', !cardNotes().includes('Open reminder'), cardNotes()); shot('40-reminder-open');
    await js(`[...dlg.querySelectorAll('button')].find(b => b.textContent === 'Done').click()`); await nap(600); is('Done removes it', await js(`!Cards.read().rem.some(r => r.text === 'Open reminder')`));
    before = rang(); const id = await add(`{ text: 'Drink water', at: n + 9000 }`), daily = await add(`{ text: 'Daily walk', rep: 'day', at: n + 9000 }`), at = await js(`Cards.read().rem.find(r => r.id === '${daily}').at`); home(); await nap(14000);
    is('reminders with the app in the background', ['Drink water', 'Daily walk'].every(x => cardNotes().includes(x)), cardNotes()); is('they sound', rang() > before); is('and aren’t muted in the background', muted() === quiet, adb('logcat', '-d').match(/AudioHardening[^\n]*midfocus[^\n]*partial/g));
    sh('cmd statusbar expand-notifications'); await nap(2000); shot('41-reminder-note'); if (await press('Done')) { sh('cmd statusbar collapse'); await nap(1500); is('Done in the notification', cardNotes().length < 2, cardNotes()); } else console.log('skipped the Done button: not found'); sh('cmd statusbar collapse');
    open(); await nap(2500); is('the daily one moved to tomorrow', (await js(`Cards.read().rem.find(r => r.id === '${daily}').at`)) === at + 864e5); is('the ring’s service is gone', !/ServiceRecord[^\n]*RingService/.test(sh(`dumpsys activity services ${PKG}`))); is('nothing passed unnoticed', !(await js(`store.get('missed')`)), await js(`store.get('missed')`)); await js(`Cards.edit(d => { for (const r of d.rem) bury(d, r.id); d.rem = []; })`); await nap(800); is('a deleted reminder takes its notification along', !cardNotes().length, cardNotes());
  });
  await test('alarms', async () => {
    const quiet = muted();
    /* the next full minute that is at least 25 seconds away */
    const soon = 'Core.hm(Math.ceil((n + 25000) / 6e4) * 6e4)', left = async id => { const at = JSON.parse(pref('cards')).find(x => x.id === id).at; return at - +sh('date +%s%3N'); };
    let id = await add(`{ t: ${soon}, days: 0, on: true, name: 'Wake up' }`), ms = (await nap(1500), await left(id)); is('phone knows the alarm', /midfocus/.test(sh('dumpsys alarm | grep -A3 "Next alarm clock"')) || ms > 0, ms);
    if (SDK >= 34) { is('full screen alarms are allowed', JSON.parse(await js('MidNative.setup()')).full === true); sh(`appops set ${PKG} USE_FULL_SCREEN_INTENT deny`); is('and the app notices when they aren’t', JSON.parse(await js('MidNative.setup()')).full === false); sh(`appops set ${PKG} USE_FULL_SCREEN_INTENT allow`); }
    home(); await nap(1000); sh(`su 0 kill -9 ${pid()}`); sh('input keyevent SLEEP'); await nap(Math.max(0, ms - 1500) + 7000);
    const late = +pref('alarmRang') - (+sh('date +%s%3N')); is('alarm rings with the app killed and the phone locked', late > -15000, { late }); is('its screen is up', onTop()); is('screen is on', /mWakefulness=Awake/.test(sh('dumpsys power'))); is('it sounds as an alarm', sounds()); is('and isn’t muted', muted() === quiet, adb('logcat', '-d').match(/AudioHardening[^\n]*midfocus[^\n]*partial/g)); shot('42-alarm-locked');
    await nap(20000); is('goes on ringing', sounds()); is('Snooze is there', await press('Snooze 5 min')); is('snooze stops it', !sounds() && !onTop()); const s = JSON.parse(pref('cardsLater') || '[]'); is('snoozed for five minutes', s.length === 1 && s[0].at - +sh('date +%s%3N') > 240000, s);
    sh('wm dismiss-keyguard'); open(); await connect(); await nap(1500); is('a single alarm turns itself off', (await js(`Cards.read().alarm.find(a => a.id === '${id}').on`)) === false); is('and isn’t called missed', !(await js(`store.get('missed')`)), await js(`store.get('missed')`)); shot('43-clock-tab');
    await js(`Cards.edit(d => { for (const a of d.alarm) bury(d, a.id); d.alarm = []; })`); await nap(1000); is('deleting it ends the snooze', JSON.parse(pref('cardsLater') || '[]').length === 0, pref('cardsLater'));
    id = await add(`{ t: ${soon}, days: 127, on: true, name: 'Every day' }`); await nap(1500); ms = await left(id); await nap(ms + 4000); is('alarm over the open app', onTop() && sounds()); shot('44-alarm-open'); is('Stop is there', await press('Stop')); is('stop stops it', !sounds() && !onTop()); await nap(1000);
    const next = await left(id); is('and it comes back tomorrow', next > 23 * 36e5 && next < 24 * 36e5, next); is('back in the app', sh('dumpsys activity activities').match(/(topR|mR)esumedActivity[^\n]*/g).join().includes('.MainActivity')); await js(`Cards.edit(d => { for (const a of d.alarm) bury(d, a.id); d.alarm = []; })`);
  });
  const looks = () => test('looks', async () => {
    /* whether Android has dark icons in the status bar, as on the light glass */
    const bars = () => /LIGHT_STATUS_BARS/.test(sh(`dumpsys window windows | grep -A40 '${PKG}/.*MainActivity'`)), look = o => js(`Look.set(${o})`);
    await js('closeSheet()'); await nap(600); is('starts light', bars());
    await look(`{ dark: 'on' }`); await nap(1500); shot('20-dark'); is('dark: light icons in the status bar', !bars());
    await js(`go('style')`); await nap(1500); shot('21-dark-style'); await js(`go('timer')`); await look(`{ ui: 'holo' }`); await js(`put1('font', 'holo')`); await nap(1500); shot('22-holo'); is('holo: light icons', !bars());
    is('holo clears the status bar', (await js(`$('header img.l-holo').getBoundingClientRect().top`)) >= (await js(`parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat'))`)));
    await js(`$('#subject').click()`); await nap(600); shot('23-holo-list'); is('list opens', await js('!!menuEl')); sh('input keyevent BACK'); await nap(800); is('Back closes only the list', (await js('!menuEl')) && sh('dumpsys activity activities').match(/(topR|mR)esumedActivity[^\n]*/g).join().includes(PKG));
    await js('settingsSheet()'); await nap(800); shot('24-holo-settings'); await js('closeSheet()');
    /* every other theme is inside the app: no download, the right bar icons, nothing under the status bar */
    await js(`closeSheet(); go('timer'); scrollTo(0, 0); put1('font', 'auto')`); let k = 27;
    for (const [ui, night, light] of [['aero', 'off', true], ['aero', 'on', false], ['metro', 'off', true], ['luna', 'off', false], ['classic', 'off', false], ['skeuo', 'off', false], ['material', 'off', true], ['flat', 'off', true], ['bw', 'off', true], ['brick', 'off', true], ['terminal', 'off', false]]) {
      const id = ui + (night === 'on' ? '-dark' : ''); await js(`Look.set({ dark: '${night}' }), wearLook('${ui}').then(() => 1)`); await nap(3500);
      is(id + ' is on', (await js(`Look.name() + (Look.have('${ui}') ? '' : ' not loaded') + (document.documentElement.classList.contains('${ui}') ? '' : ' no class')`)) === id, await js('Look.name()'));
      is(id + ' bar icons', bars() === light); is(id + ' clears the status bar', await js(`$('#settings').getBoundingClientRect().top >= parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat'))`)); shot(k++ + '-' + id);
      if (/classic|brick/.test(ui)) { await js('settingsSheet()'); await nap(900); shot(k++ + '-' + id + '-settings'); await js('closeSheet()'); await nap(400); }
    }
    await js(`put1('font', 'dots')`);
    /* a cold start keeps the look, with no light flash from the window */
    await js('Look.set({ ui: "holo" })'); await nap(7000); /* Chromium writes saved settings to disk a few seconds late */ sh(`am force-stop ${PKG}`); sh(`am start -n ${PKG}/.MainActivity`); await nap(700); shot('25-holo-start'); await connect(); is('look is remembered', await js('Look.holo()')); is('no light bars after a restart', !bars());
    /* follow the phone */
    await look(`{ ui: 'glass', dark: 'auto' }`); const turns = async want => { for (let i = 0; i < 20; i++) { if (await js('Look.dark()') === want && bars() === !want) return true; await nap(500); } return false; };
    sh('cmd uimode night yes'); let t0 = Date.now(); is('follows the phone into dark', await turns(true), (Date.now() - t0) + ' ms'); sh('cmd uimode night no'); t0 = Date.now(); is('and back to light', await turns(false), (Date.now() - t0) + ' ms');
    await look(`{ dark: 'off' }`); await js(`put1('font', 'dots')`);
  });
  /* The Android 16 emulator itself sometimes dies while it draws the themes, so there everything else is checked first. */
  if (SDK < 36) await looks();
  await test('what\'s new', async () => { is('not for someone new', (await js(`store.get('news') === NEWS.seen && !newsDue`))); await js(`store.set('timer', tm); localStorage.removeItem('midfocus.news'); location.reload()`); await nap(5000); await connect(); is('shown after an update', (await js(`dlg.open && dlg.getAttribute('aria-label')`)) === 'What’s new'); shot('26-news'); await js('closeSheet(); location.reload()'); await nap(5000); await connect(); is('only once', !(await js('dlg.open'))); });
  await test('haptics', async () => { is('haptics reach Android', (await js(`(() => { let k = ''; const h = haptic; haptic = x => { k = x; h(x); }; buzz('tick'); haptic = h; return k; })()`)) === 'tick'); is('haptics switch', (await js(`settingsSheet(), dlg.textContent`)).includes('Haptics')); is('no full screen switch', !/Full screen(?! alarms)/.test(await js('dlg.textContent'))); await js('closeSheet()'); });
  const stylePage = () => test('style', async () => { await js(`go('style')`); await nap(2500); shot('6-style'); await js('scrollTo(0, 420)'); await nap(900); shot('6b-bar-over-page'); await js('scrollTo(0, 0)'); is('dim switch', (await js(`$('#p-style').textContent`)).includes('Dim the screen too')); sh('input keyevent BACK'); for (let i = 0; i < 20 && (await js('page')) !== 'timer'; i++) await nap(500); is('back goes to the timer', (await js('page')) === 'timer'); });
  if (SDK < 36) await stylePage();
  const bar = () => /type=statusBars[^\n]*visible=true|ITYPE_STATUS_BAR[^\n]*[vV]isible=true/.test(sh('dumpsys window')), send = (method, params) => new Promise(r => { const id = ++n; calls[id] = r; ws.send(JSON.stringify({ id, method, params })); });
  await test('pinch', async () => { await send('Input.synthesizePinchGesture', { x: 200, y: 300, scaleFactor: 2.5, gestureSourceType: 'touch' }); await nap(800); is('pinching doesn\'t zoom', (await js('visualViewport.scale')) === 1, await js('visualViewport.scale')); });
  await test('black screen', async () => {
    await js('st.black = 5; saveSt()'); const top = await js(`$('header').getBoundingClientRect().top`); await round('focus', 600000); await nap(1500); is('status bar stays while running', bar()); await nap(9000); const s = await state(); is('goes black by itself', s.black, s); await nap(2500); shot('7-black');
    is('status bar hides on black', !bar()); is('screen kept on', /KEEP_SCREEN_ON/.test(sh('dumpsys window windows'))); sh('input tap 300 300'); await nap(150); shot('7b-leaving-black'); await nap(1500); is('tap wakes it', !(await state()).black); shot('8-running'); is('status bar is back', bar()); is('page didn\'t jump', (await js(`$('header').getBoundingClientRect().top`)) === top);
  });
  await test('notification', async () => {
    home(); await nap(2500); const l = notes(); is('countdown notification', l.some(x => x.live && x.title === 'Focus' && x.chrono), l); is('with the end and the cycle', l.some(x => x.live && /^Until .*Cycle \d of \d/.test(x.text || '')), l); if (SDK >= 36) console.log('live update promoted:', l.some(x => x.promoted));
    if (SDK >= 37) { console.log('skipped the notification shade: it crashes this emulator'); await js('pause()'); await nap(1200); is('stays as Paused', notes().some(x => x.live && /paused$/.test(x.title || '') && /^\d\d:\d\d left/.test(x.text || '')), notes()); open(); await nap(1200); return; }
    sh('cmd statusbar expand-notifications'); await nap(2500); shot('9-notification');
    let ui = ''; for (let i = 0; i < 3 && !/text="Pause"/i.test(ui); i++) { try { sh('uiautomator dump /sdcard/u.xml'); ui = sh('cat /sdcard/u.xml'); } catch (e) {} }
    if (!/text="Pause"/i.test(ui)) { const h = ui.match(/text="Focus"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); if (h) { sh(`input swipe 500 ${+h[2]} 500 ${+h[2] + 500} 400`); await nap(1500); shot('9b-opened'); sh('uiautomator dump /sdcard/u.xml'); ui = sh('cat /sdcard/u.xml'); } }
    const m = ui.match(/text="Pause"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/i); if (!m) { if (/Focus/.test(ui)) is('Pause button found', false); else console.log('skipped the Pause button: this Android can\'t list a screen with a running clock'); await js('pause()'); }
    else { sh(`input tap ${(+m[1] + +m[3]) / 2} ${(+m[2] + +m[4]) / 2}`); await nap(2000); is('Pause button pauses', !(await state()).run); is('stays as Paused', notes().some(x => x.live && /paused$/.test(x.title || '') && /^\d\d:\d\d left/.test(x.text || '')), notes()); shot('10-paused'); }
    sh('cmd statusbar collapse'); await js('Native.skip()'); await nap(1500); is('Skip starts the break', notes().some(x => x.live && x.title === 'Break' && x.chrono), notes()); await js('Native.skip(); pause()'); await nap(1000);
    open(); await nap(1500); is('paused notification leaves in the app', !notes().some(x => x.live), notes());
  });
  await test('do not disturb', async () => {
    const zen = () => sh('settings get global zen_mode'), become = async want => { for (let i = 0; i < 10; i++) { if (zen() === want) return true; await nap(400); } return false; }, box = `[...dlg.querySelectorAll('label')].find(l => l.textContent.startsWith('Do Not Disturb')).querySelector('input')`, on = () => js(`${box}.checked`);
    const kept = (id, mark) => sh('dumpsys notification --noredact').split('NotificationRecord(').slice(1).filter(x => x.includes('pkg=' + id) && x.includes(mark)).map(x => (x.match(/mIntercept=(\w+)/) || [])[1]);
    const top = () => (sh('dumpsys activity activities').match(/(topR|mR)esumedActivity[^\n]*/g) || []).join();
    await nap(2500); if (SDK >= 33) sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`); sh(`cmd notification disallow_dnd ${PKG}`); sh('cmd notification set_dnd off');
    await js(`closeSheet(); if (!idle()) stopEarly(false); settingsSheet(); ${box}.scrollIntoView({ block: 'center' })`); await nap(900); is('switch starts off', !(await on())); shot('50-dnd-switch');
    await js(`${box}.click()`); await nap(3000); is('it opens the phone’s settings', !top().includes(PKG + '/'), top()); shot('51-dnd-phone-settings'); open(); await nap(2000); is('off again without the permission', !(await on()));
    await js(`${box}.click()`); await nap(2500); sh(`cmd notification allow_dnd ${PKG}`); open(); await nap(2000); is('on with the permission', await on());
    await round('focus', 600000); is('on while focusing', await become('1'), zen()); const d = sh('dumpsys notification'), policy = (d.match(/mConsolidatedPolicy=[^\n]*/) || d.match(/onsolidated[^\n]*/) || [''])[0];
    is('only calls and alarms', /CALLS/.test(policy) && /ALARMS/.test(policy) && /priorityCallSenders=\w*ANY/.test(policy) && !/priorityCategories=[^\]]*?CATEGORY_(MESSAGES|REMINDERS|EVENTS|CONVERSATIONS)[^\]]*?priorityCallSenders/.test(policy), policy);
    sh(`cmd notification post -t Chat chatter 'a message'`); await add(`{ text: 'Stand up', at: n + 5000 }`); const before = rang(); home(); await nap(9000); is('a message is kept quiet', kept('com.android.shell', 'chatter').includes('true'), kept('com.android.shell', 'chatter'));
    is('our countdown isn’t', kept(PKG, 'channel=timer ').includes('false'), kept(PKG, 'channel=timer ')); is('nor a reminder', kept(PKG, 'channel=cards ').includes('false'), kept(PKG, 'channel=cards ')); is('which rings', rang() > before); shot('52-dnd-home'); open(); await nap(1500); await js(`closeSheet(); Cards.edit(d => { for (const r of d.rem) bury(d, r.id); d.rem = []; })`);
    await js('pause()'); is('off in a pause', await become('0'), zen()); await js('start()'); is('on again', await become('1'), zen()); await js('Native.skip()'); is('off in a break', await become('0') && (await state()).run, await state());
    await js(`stopEarly(false); tm = T.fresh(st, 'watch'); start()`); is('on with the stopwatch', await become('1'), zen()); await js(`stopEarly(false); tm = T.fresh(st, 'pomo'); saveTm(); sync()`); is('off when it stops', await become('0'), zen());
    await round('focus', 600000); await become('1'); await js(`settingsSheet(); ${box}.click()`); is('the switch ends it at once', await become('0'), zen()); await nap(800); is('and leaves no rule', !/AutomaticZenRule\[[^\n]*Mid Focus|name=Mid Focus/.test(sh('dumpsys notification').split('mConsolidatedPolicy')[0].split('ZenModeHelper').pop()));
    await js(`${box}.click()`); is('and starts it again', await become('1'), zen()); await js('closeSheet(); pause()'); await become('0');
    sh('cmd notification set_dnd priority'); is('the person’s own', await become('1')); await js('start()'); await nap(1500); await js('pause()'); await nap(2500); is('stays on after a round', zen() === '1', zen()); sh('cmd notification set_dnd off'); is('until they end it', await become('0'), zen());
    let r = rang(); await round('focus', 14000); is('on before the end', await become('1')); home(); await nap(20000); is('the end rings in the background', rang() > r); is('and says so', notes().some(x => x.up), notes()); is('off after the end', await become('0'), zen()); open(); await nap(1500);
    r = rang(); await round('focus', 25000); await become('1'); home(); await nap(1000); sh(`su 0 kill -9 ${pid()}`); await nap(36000); is('rings after being killed', rang() > r); is('off after being killed', await become('0'), zen()); open(); await connect(); await js(`if (!idle()) stopEarly(false); MidNative.set('dnd', '0'); MidNative.dnd()`); await nap(800);
  });
  await test('end in the background', async () => {
    const before = rang(); await round('focus', 14000); const quiet = (adb('logcat', '-d').match(/AudioHardening[^\n]*midfocus[^\n]*partial/g) || []).length; home(); await nap(20000); const s = await state(), l = notes();
    is('focus ended, break runs', s.phase !== 'focus' && s.run, s); is('rang', rang() > before); is('says so', l.some(x => x.up && x.title === 'Focus done.'), l); is('break countdown', l.some(x => x.live && x.title === 'Break'), l);
    is('audio not blocked', (adb('logcat', '-d').match(/AudioHardening[^\n]*midfocus[^\n]*partial/g) || []).length === quiet);
  });
  await test('end in deep sleep', async () => {
    await js(`toast('Old news')`); await nap(6000); open(); await nap(2000); is('a message from the background is gone', !(await js(`$('#toast').classList.contains('show')`))); const before = rang(); await round('focus', 40000); const end = await js('T.endAt(tm)'), off = Date.now() - +sh('date +%s%3N'); home(); sh('dumpsys battery unplug; input keyevent SLEEP'); await nap(2000); console.log(sh('dumpsys deviceidle force-idle')); console.log('idle:', sh('dumpsys deviceidle get deep')); await nap(Math.max(0, end + off - Date.now()) + 9000);
    const r = rang(); is('rings on time in deep sleep', r > before && r - end < 1500, { late: r - end }); sh('dumpsys deviceidle unforce; dumpsys battery reset; input keyevent WAKEUP; wm dismiss-keyguard'); await nap(1500);
  });
  await test('swiped away', async () => {
    open(); await nap(1000); const before = rang(); await round('focus', 25000); const p = pid(), task = (sh('dumpsys activity activities').match(new RegExp('Task\\{[^}]*#(\\d+)[^}]*' + PKG.replace(/\./g, '\\.'))) || [])[1]; home(); await nap(800); sh('am stack remove ' + task); await nap(3000); for (let i = 0; i < 4 && sh('dumpsys activity activities').includes(PKG + '/.MainActivity'); i++) await nap(1500);
    is('app keeps running', pid() === p, { p, now: pid(), task }); is('screen is gone', !sh('dumpsys activity activities').includes(PKG + '/.MainActivity')); await nap(26000); is('rings after being swiped away', rang() > before); open(); await nap(2000); await connect(); is('page is back', (await state()).phase !== 'focus', await state()); shot('11-back');
  });
  await test('killed by the system', async () => {
    const before = rang(); await round('focus', 30000); home(); await nap(1000); sh(`su 0 kill -9 ${pid()}`); await nap(41000); is('rings after being killed', rang() > before); open(); await connect(); const s = await state(); is('time kept', s.phase !== 'focus', s);
  });
  await test('animal download', async () => { await js(`(async () => { if (!idle()) stopEarly(false); go('style'); await new Promise(r => setTimeout(r, 900)); [...document.querySelectorAll('#p-style .chip')].find(b => b.textContent === 'Dog').click(); })()`); await nap(5000); await js(`[...document.querySelectorAll('#p-style button')].find(b => /^Download/.test(b.textContent)).click()`); await nap(5000); is('dog downloaded', (await js('st.pal')) === 'dog', await js(`$('#p-style .pi').textContent.slice(0,200)`)); await js(`$('#p-style .stage').scrollIntoView()`); await nap(1500); shot('12-dog'); });
  await test('MarvelTubes clock', async () => {
    /* the emulator loses its Wi-Fi now and then */
    const wifi = () => /WIFI[^\n]*VALIDATED|Transports: WIFI[^\n]*NOT_SUSPENDED/.test(sh('dumpsys connectivity').split('Current Networks')[1] || ''); for (let i = 0; i < 4 && !wifi(); i++) { console.log('no Wi-Fi, turning it on again'); sh('svc wifi disable'); await nap(2000); sh('svc wifi enable'); await nap(12000); }
    const c = require('./tube-clock.js')(8099), see = () => ({ state: c.state, stage: c.stage, left: Math.round(c.has() / 1000), mode: c.mode, plan: c.plan.join(), log: c.log.join() }), left = () => js('T.left(tm, Date.now())');
    await js(`(() => { if (!idle()) stopEarly(false); tm = T.fresh(st, 'pomo'); st.focus = 30; saveSt(); saveTm(); sync(); go('timer'); settingsSheet(); [...dlg.querySelectorAll('button')].find(b => b.textContent.startsWith('MarvelTubes clock')).click(); })()`); await nap(800); shot('13-clock-off');
    await js(`dlg.querySelector('input').value = '8.8.8.8'; [...dlg.querySelectorAll('button')].find(b => b.textContent === 'Connect').click()`); await nap(3000); is('only home addresses', (await js('dlg.textContent')).includes('home network'), await js('dlg.textContent'));
    await js(`dlg.querySelector('input').value = 'http://10.0.2.2:8099/'; [...dlg.querySelectorAll('button')].find(b => b.textContent === 'Connect').click()`); await nap(5000);
    /* The emulator's own network sometimes loses a first connection. */
    for (let i = 0; i < 2 && (await js('dlg.textContent')).includes('Nothing answered'); i++) { console.log('no answer from the pretend clock, trying again'); await js(`[...dlg.querySelectorAll('button')].find(b => b.textContent === 'Connect').click()`); await nap(6000); }
    is('connects', (await js('dlg.textContent')).includes('Connected to IPS MINI'), await js('dlg.textContent')); is('leaves the clock alone until a start', !c.log.length, see());
    await js('closeSheet(); start()'); await nap(6000); is('clock starts with the same lengths', c.state === 'running' && c.stage === 0 && c.plan[0] === 30 && c.mode === 'pomodoro' && Math.abs(c.has() - await left()) < 3000, { ...see(), app: await left() });
    await js('Native.back(); $("#settings").click()'); await nap(700); await js(`[...dlg.querySelectorAll('button')].find(b => b.textContent.startsWith('MarvelTubes clock')).click()`); await nap(700); shot('14-clock-on'); is('says so', (await js('dlg.textContent')).includes('In step'), await js('dlg.textContent')); await js('closeSheet()');
    await js('pause()'); await nap(3000); is('clock pauses', c.state === 'paused' && c.stage === 0, see()); await js('start()'); await nap(3000); is('clock resumes', c.state === 'running' && c.stage === 0, see());
    /* both reach the end while the phone is locked */
    home(); sh('input keyevent SLEEP'); await js('tm.acc += T.left(tm, Date.now()) - 9000; saveTm(); sync()'); c.end = Date.now() + 9400; c.log.length = 0; await nap(17000); is('break on both, without a skip', c.state === 'running' && c.stage === 1 && !c.log.includes('skip') && (await state()).phase === 'short', see()); sh('input keyevent WAKEUP; wm dismiss-keyguard'); open(); await nap(1500);
    await js('stopEarly(true)'); await nap(4000); is('skip waits at the next focus', c.stage === 2 && c.state !== 'running', see());
    await js(`(() => { tm = T.fresh(st, 'pomo'); saveTm(); sync(); })()`); await nap(4000); is('clock is free after a reset', c.state === 'ready' && c.stage === 0 && c.mode === 'time', see());
    c.server.close(); if (c.server.closeAllConnections) c.server.closeAllConnections(); await js('start()'); await nap(14000); is('timer runs without the clock', (await state()).run && JSON.parse(await js('MidNative.tube()')).say.includes('can’t be reached'), await js('MidNative.tube()')); await js('stopEarly(false); MidNative.tubeForget()');
  });
  await test('planner', async () => {
    const c = require('./ai.js')(8098), web = (path, key) => js(`Native.web('GET', 'http://10.0.2.2:8098${path}', '${key}', '').then(r => r, e => ({ s: 0, t: e.message }))`), there = () => js(`(() => { const x = document.querySelector('.s-plan'); return !!x && x.getClientRects().length > 0; })()`);
    try {
      await js(`(() => { closeSheet(); if (!idle()) stopEarly(false); go('timer'); })()`); is('no planner card at first', !(await there()));
      let r = await web('/v1/models', 'k1'); for (let i = 0; i < 2 && !r.s; i++) { await nap(4000); r = await web('/v1/models', 'k1'); }
      is('reaches the AI', r.s === 200 && r.t.includes('m-a'), r); r = await web('/v1/models', 'no'); is('tells a wrong key', r.s === 401 && r.t.includes('bad key'), r); r = await web('/away', 'k1'); is('follows no redirect', r.s === 302, r);
      is('the internet needs https', (await js(`Native.web('GET', 'http://8.8.8.8/', 'k1', '').then(() => '', e => e.message)`)).includes('https'));
      /* due while the app is out of sight and the phone sleeps */
      await js(`store.set('ai', { on: true, ok: 1, url: 'http://10.0.2.2:8098/v1', key: 'k1', model: 'm-a', auto: 'time', time: '00:00' }); store.set('plan', null); store.set('planTry', null); Native.planAt(Date.now() + 12000)`);
      home(); sh('input keyevent SLEEP'); await nap(35000); is('makes the plan by itself', c.asked === 1, c.asked); is('says it is ready', notes().some(n => /plan for today is ready/.test(n.title)), notes());
      sh('input keyevent WAKEUP; wm dismiss-keyguard'); open(); await nap(2000); await js('location.reload()'); await nap(4000); await connect(); is('planner card is there', await there()); await js(`document.querySelector('.s-plan').scrollIntoView()`); await nap(600); shot('60-plan');
      await js('Planner.forget(); location.reload()'); await nap(4000); await connect(); is('card is gone when off', !(await there())); shot('61-syllabus');
    } finally { c.server.close(); if (c.server.closeAllConnections) c.server.closeAllConnections(); }
  });
  await test('ArchiveTune', async () => {
    const T = 'moe.rukamori.archivetune', me = PKG + '/' + PKG + '.TuneAccess', t = () => js('JSON.parse(MidNative.tune())'), there = () => js(`(() => { const x = document.querySelector('.s-music'); return !!x && x.getClientRects().length > 0; })()`), tap = x => js(`(b => { if (b) b.click(); return !!b; })([...dlg.querySelectorAll('button')].find(b => b.textContent.startsWith('${x}')))`);
    const row = async () => { await js(`closeSheet(); settingsSheet()`); await nap(700); await tap('ArchiveTune'); await nap(700); return js('dlg.textContent'); };
    await js(`(() => { closeSheet(); if (!idle()) stopEarly(false); go('timer'); })()`); is('no music card at first', !(await there()));
    is('says when ArchiveTune is missing', (await row()).includes('isn’t on this phone')); await js('closeSheet()');
    if (!fs.existsSync('tune.apk')) return console.log('SKIPPED: no ArchiveTune to try the bridge with');
    try { console.log(adb('install', '-r', 'tune.apk').trim()); } catch (e) { return console.log('SKIPPED: ArchiveTune does not install here: ' + e.message.slice(0, 300)); }
    sh(`monkey -p ${T} -c android.intent.category.LAUNCHER 1`); await nap(15000); shot('70-archivetune'); open(); await nap(2500); await connect();
    is('asks for the access first', (await row()).includes('notification access')); shot('71-ask'); await tap('Allow'); await nap(3000); shot('72-phone-settings');
    sh(`cmd notification allow_listener ${me}`); await nap(2000); open(); await nap(3000); await connect();
    is('turns on after the access', (await js('dlg.textContent')).includes('Play with the timer'), await js('dlg.textContent')); await js('closeSheet()'); await nap(1000); is('music card is there', await there());
    for (let i = 0; i < 14 && !(await t()).connected; i++) await nap(1000); is('connects', (await t()).connected, await t());
    const list = at => js(`Native.tuneList(${JSON.stringify(at)}).then(l => l.map(x => [x.id, x.title, x.play, x.open]), e => e.message)`), top = await list(''); is('shows its folders', Array.isArray(top) && top.length > 0, top);
    await js(`document.querySelector('.s-music').scrollIntoView({ block: 'center' })`); await nap(800); shot('73-card'); await js(`[...document.querySelectorAll('.s-music button')].find(b => b.textContent === 'Choose music').click()`); await nap(4000); shot('74-folders'); await js('closeSheet()');
    /* Needs the real internet and a service that may refuse a data centre, so it's only written down. */
    await js(`MidNative.tuneDo('search', 'lofi')`); await nap(20000); console.log('after a search: ' + JSON.stringify(await t())); shot('75-playing');
    if ((await t()).playing) {
      await js(`Native.back(); document.querySelector('.s-music .mid').click()`); await nap(2500); is('pauses', !(await t()).playing, await t());
      await js(`MidNative.set('tuneFollow', '1')`); await round('focus', 60000); await nap(3500); is('starts with the focus', (await t()).playing, await t()); await js('pause()'); await nap(2500); is('pauses with the timer', !(await t()).playing, await t()); await js('stopEarly(false)');
    } else console.log('SKIPPED: nothing plays here, so play and pause were not tried');
    sh(`cmd notification disallow_listener ${me}`); home(); await nap(1500); open(); await nap(2500); await connect(); is('card goes when the access is taken away', !(await there())); sh(`am force-stop ${T}`);
  });
  await test('files and updates', async () => { await js('exportData()'); await nap(2500); is('backup in Downloads', sh('ls /sdcard/Download').includes('mid-focus-'), sh('ls /sdcard/Download')); is('update check answers', (await js(`Native.check(true).then(() => $('#toast').textContent)`)).length > 5, await js(`$('#toast').textContent`)); });
  await test('sign-in link', async () => { await js(`window.__got = null; window.AppSignIn = Object.assign(window.AppSignIn || {}, { returned: (c, s) => { window.__got = c + '|' + s; } })`); sh(`am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'midfocus://signin?code=4%2Fab%22c&state=p.x'`); await nap(2000); is('code reaches the page', (await js('window.__got')) === '4/ab"c|p.x', await js('window.__got')); });
  fs.writeFileSync(path.join(out, SDK + '-logcat.txt'), adb('logcat', '-d').split('\n').filter(l => /midfocus|AndroidRuntime|AudioHardening|chromium/i.test(l)).slice(-1500).join('\n'));
  is('no crashes', !new RegExp('FATAL EXCEPTION[\\s\\S]{0,300}' + PKG).test(adb('logcat', '-d')));
  if (SDK >= 36) { console.log('EVERYTHING BUT THE THEMES: ' + (bad ? bad + ' failed' : 'all good')); camera = true; await stylePage(); await looks(); is('no crashes with the themes', !new RegExp('FATAL EXCEPTION[\\s\\S]{0,300}' + PKG).test(adb('logcat', '-d'))); }
  console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e); try { shot('crash'); fs.writeFileSync(path.join(out, SDK + '-logcat.txt'), adb('logcat', '-d')); } catch (x) {} process.exit(1); });
