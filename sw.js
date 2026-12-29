/* Eden Store PWA service worker — works whatever the page file is named (index.html etc.) */
const VER = 'eden-store-v20';
const HOME = './';
const SHELL = [HOME, './manifest.webmanifest', './push.js', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache each file on its own, so one missing icon can't break the install
  e.waitUntil(caches.open(VER)
    .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.hostname.endsWith('supabase.co')) return;            // data sync: always live, never cached

  if (r.mode === 'navigate') {                                // app page: network first, cached copy if offline or not found
    e.respondWith(
      fetch(r).then(res => {
        if (res.ok) { const cp = res.clone(); caches.open(VER).then(c => c.put(HOME, cp)); return res; }
        return caches.match(HOME).then(hit => hit || res);    // a 404 never replaces the app
      }).catch(() => caches.match(HOME))
    );
    return;
  }

  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {   // fonts, icons, libs: cache as they load
    if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); }
    return res;
  }).catch(() => hit)));
});
/* ---- Shoot reminder push ---- */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Shoot reminder', {
    body: d.body || '', icon: './icons/icon-192.png', tag: d.tag,
    vibrate: [200, 100, 200], requireInteraction: true
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(list => list[0] ? list[0].focus() : clients.openWindow('./')));
});