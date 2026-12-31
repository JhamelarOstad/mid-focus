/* Offline copy of the whole app. build.sh fills in VERSION and FILES. */
const VERSION = '__V__', FILES = [/*FILES*/], NAME = 'midfocus-' + VERSION;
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
