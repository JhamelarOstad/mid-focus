/* Offline copy of the whole app. Made by tools/build.sh, do not edit. */
const VERSION = '87be796d99', FILES = ['app.js','cards.css','cards.js','clock.js','companions/zimi.js','config.js','core.js','effects.js','fonts/clock-aero.woff2','fonts/clock-ascii.woff2','fonts/clock-flip.woff2','fonts/clock-glass.woff2','fonts/clock-player.woff2','fonts/dseg.woff2','fonts/inter.woff2','fonts/nunito.woff2','fonts/outfit.woff2','fonts/playfair.woff2','fonts/roboto-100.woff2','fonts/roboto-700.woff2','friends.js','icons/apple.png','icons/favicon-32.png','icons/favicon.svg','icons/icon-192.png','icons/icon-512.png','icons/logo-dark.svg','icons/logo-holo.svg','icons/logo.svg','icons/mask-512.png','./','look.js','manifest.webmanifest','motion.js','notes.js','pals.js','planner.js','rings/bloom.mp3','rings/bowl.mp3','rings/drops.mp3','rings/hassium.mp3','rings/knock.mp3','rings/rise.mp3','rings/tide.mp3','rooms.js','share.js','study.js','style.css','sync.js','themes.css'], NAME = 'midfocus-' + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('midfocus-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  const home = u.pathname === new URL(self.registration.scope).pathname;
  e.respondWith(caches.open(NAME).then(c => c.match(home ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
/* "Time's up" from the server. The message itself carries nothing; the words come from this device. */
self.addEventListener('push', e => e.waitUntil((async () => {
  const w = await self.clients.matchAll({ type: 'window' });
  if (w.some(c => c.visibilityState === 'visible' && c.url.startsWith(self.registration.scope))) return;
  let news = null; try { news = e.data && e.data.json(); } catch (x) {}
  if (news && news.t) return self.registration.showNotification('@' + String(news.from).slice(0, 20), { body: { invite: 'Invites you to study together.', ask: 'Wants to be friends.', msg: 'Sent a message in your room.' }[news.t] || '', tag: 'mf-' + news.t, renotify: true, icon: 'icons/icon-192.png', data: { t: news.t } });
  let t = ''; try { const r = await (await caches.open('mfbell')).match('./bell'); if (r) t = await r.text(); } catch (x) {}
  await self.registration.showNotification('Time’s up.', { body: t, tag: 'midfocus', renotify: true, requireInteraction: true, icon: 'icons/icon-192.png', vibrate: [220, 140, 220] });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(w => { const c = w.find(c => c.url.startsWith(self.registration.scope)); if (c) { if (e.notification.data) c.postMessage(e.notification.data); return c.focus(); } return self.clients.openWindow(e.notification.data ? './?open=room' : './'); })); });
