/* Offline copy of the whole app. Made by tools/build.sh, do not edit. */
const VERSION = 'b86b35154b', FILES = ['app.js','clock.js','core.js','effects.js','fonts/dseg.woff2','fonts/inter.woff2','fonts/nunito.woff2','fonts/outfit.woff2','fonts/playfair.woff2','icons/apple.png','icons/icon-192.png','icons/icon-512.png','icons/mask-512.png','./','manifest.webmanifest','rings/bloom.mp3','rings/bowl.mp3','rings/drops.mp3','rings/hassium.mp3','rings/knock.mp3','rings/rise.mp3','rings/tide.mp3','share.js','style.css'], NAME = 'midfocus-' + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('midfocus-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  const home = u.pathname === new URL(self.registration.scope).pathname;
  e.respondWith(caches.open(NAME).then(c => c.match(home ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
