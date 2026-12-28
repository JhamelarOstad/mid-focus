const { execFileSync } = require('child_process'), fs = require('fs');
const [, , PKG, APK, tag] = process.argv;
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 27 }), sh = c => { try { return adb('shell', c).trim(); } catch (e) { return 'ERR ' + e.message; } }, nap = ms => new Promise(r => setTimeout(r, ms));
let k = 0; const shot = n => fs.writeFileSync(`shots/${tag}-${++k}-${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 27 }));
const ver = () => (sh('dumpsys package ' + PKG).match(/versionName=(\S+)/) || [])[1];
const ents = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&amp;/g, '&');
function nodes() { sh('rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml'); return (sh('cat /sdcard/u.xml').match(/<node [^>]*>/g) || []).map(n => { const g = a => ents((n.match(new RegExp(` ${a}="([^"]*)"`)) || [, ''])[1]), b = g('bounds').match(/\d+/g) || [0, 0, 0, 0]; return { t: (g('text') || g('content-desc')).trim(), p: g('package'), b: b.map(Number) }; }); }
async function find(re, other, secs = 60) { const end = Date.now() + secs * 1000; let l = []; while (Date.now() < end) { l = nodes(); const m = l.filter(x => re.test(x.t) && (x.p !== PKG) === !!other && x.b[2] > x.b[0] && x.b[3] > x.b[1]); if (m.length) return m[m.length - 1]; await nap(1500); } console.log('seen:', JSON.stringify(l.filter(x => x.t).map(x => x.p.split('.').pop() + ':' + x.t.slice(0, 50))).slice(0, 2500)); throw Error('not found: ' + re); }
const tap = async m => { sh(`input tap ${(m.b[0] + m.b[2]) >> 1} ${(m.b[1] + m.b[3]) >> 1}`); await nap(1500); };
const [W, H] = (sh('wm size').match(/(\d+)x(\d+)/) || [0, 1080, 2400]).slice(1).map(Number);
const open = () => sh(`monkey -p ${PKG} -c android.intent.category.${/tv$/.test(PKG) ? 'LEANBACK_LAUNCHER' : 'LAUNCHER'} 1`);
let lastNodes = [];
async function settings() {
  await tap(await find(/^Settings$/)); await nap(1500); let last;
  for (let i = 0; i < 25; i++) { lastNodes = nodes(); const m = lastNodes.filter(x => /Check for updates/.test(x.t)).pop(); const y = m && (m.b[1] + m.b[3]) >> 1; if (m && m.b[3] > m.b[1] && y > H * .15 && y < H * .85) return m; sh(`input swipe ${W >> 1} ${H * .7 | 0} ${W >> 1} ${H * .35 | 0} 500`); await nap(900); }
  console.log('seen:', JSON.stringify(lastNodes.filter(x => x.t).map(x => x.t.slice(0, 40) + '@' + x.b)).slice(0, 6000)); throw Error('no Check for updates');
}
(async () => {
  let ok = false; for (let i = 0; i < 12 && !ok; i++) { try { adb('install', '-r', APK); ok = true; } catch (e) { await nap(10000); } }
  console.log('installed', ver()); if (ver() !== '0.9.9') throw Error('wrong start version');
  sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`); console.log('allow', sh(`appops set ${PKG} REQUEST_INSTALL_PACKAGES allow`));
  sh('input keyevent WAKEUP; wm dismiss-keyguard; settings put system screen_off_timeout 1800000; settings put secure immersive_mode_confirmations confirmed'); adb('logcat', '-c');
  open(); await nap(8000); shot('start');
  if (!/tv$/.test(PKG)) await tap(await find(/^Done$/));
  let v; for (let i = 0; i < 4 && !v; i++) { const m = i ? nodes().filter(x => /Check for updates/.test(x.t)).pop() : await settings(); if (!m) break; await nap(1500); await tap(m); shot('tapped'); console.log('page says:', nodes().map(x => x.t).filter(t => /GitHub|internet|newest|is out/.test(t)).join(' | ')); v = await find(/is out/, false, 12).catch(() => null); }
  if (!v) throw Error('no offer'); shot('found'); console.log('ok   offered:', v.t);
  await tap(await find(/^Update$/)); await nap(2000); shot('downloading');
  const y = await find(/^(Update|Install)$/i, true, 90); shot('android-asks'); console.log('ok   Android asks,', y.p); await tap(y);
  for (let i = 0; i < 60 && ver() !== '1.0.1'; i++) await nap(1000);
  console.log((ver() === '1.0.1' ? 'ok   ' : 'FAIL ') + 'now at', ver()); if (ver() !== '1.0.1') { shot('stuck'); process.exitCode = 1; }
  await nap(4000); shot('after'); open(); await nap(8000); shot('reopened');
  const m = await settings(); shot('settings'); console.log('setup sheet again:', nodes().some(x => /Before you start/.test(x.t)));
  await tap(m); await nap(3000); shot('newest'); await find(/You have the newest version/, false, 8).then(() => console.log('ok   newest version'), () => console.log('newest toast not caught'));
  console.log('sha', sh(`sha256sum $(pm path ${PKG} | cut -d: -f2)`));
})().catch(e => { console.log('FAIL', e.message); try { shot('fail'); } catch (x) {} process.exitCode = 1; }).finally(() => fs.writeFileSync(`shots/${tag}-log.txt`, adb('logcat', '-d').split('\n').filter(l => /midfocus|PackageInstaller|AndroidRuntime/i.test(l)).slice(-1200).join('\n')));
