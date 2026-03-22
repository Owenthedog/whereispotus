/* WHEREOTUS Service Worker — Lockdown Mode compliant */
const CACHE = 'whereotus-v1';
const PRECACHE = ['/', '/index.html', '/manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => clients.claim())
  );
});

self.addEventListener('fetch', e => {
  // Only cache same-origin GET requests; pass through API calls
  if (e.request.method !== 'GET') return;
  if (e.request.url.includes('anthropic.com')) return;
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
      if (res.ok && e.request.url.startsWith(self.location.origin)) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => caches.match('/index.html')))
  );
});

self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification(d.title || '📍 Location Update', {
      body: d.body || '',
      icon: '/icon-192.png',
      badge: '/icon-badge.png',
      tag: d.tag || 'whereotus',
      renotify: true,
      requireInteraction: false,
      data: { url: d.url || '/', official: d.official || 'POTUS' }
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
      for (const c of cs) {
        if (c.url.includes(self.location.origin) && 'focus' in c) return c.focus();
      }
      return clients.openWindow(e.notification.data.url || '/');
    })
  );
});

/* Allow main thread to trigger a notification directly */
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'NOTIFY') {
    const d = e.data.payload;
    self.registration.showNotification(d.title, {
      body: d.body,
      icon: '/icon-192.png',
      tag: d.tag || 'whereotus',
      renotify: true,
      data: { url: '/' }
    });
  }
});
