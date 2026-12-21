const CACHE_NAME = 'mm-shell-v3';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache
        .addAll([
          '/',
          '/manifest.webmanifest',
          '/Logo_system/accounting.png',
          '/Logo_system/accounting-192.png',
          '/Logo_system/accounting-180.png',
          '/Logo_system/notif-badge-96.png',
        ])
        .catch(() => {}),
    ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/uploads')) return;

  event.respondWith(
    fetch(request).catch(async () => {
      try {
        const cached = await caches.match(request);
        if (cached) return cached;
      } catch {
        // Cache storage may be unavailable.
      }
      if (request.mode === 'navigate') {
        return new Response('Unable to reach Money Manager. Check your connection and reload the page.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
      return Response.error();
    }),
  );
});

self.addEventListener('push', (event) => {
  const payload = (() => {
    try {
      return event.data ? event.data.json() : {};
    } catch {
      return { body: event.data ? event.data.text() : '' };
    }
  })();

  const title = payload.title || 'Money Manager · Payday Alert';
  const options = {
    body: payload.body || 'Tap to check or claim your salary.',
    icon: '/Logo_system/accounting-192.png',
    badge: '/Logo_system/notif-badge-96.png',
    tag: payload.tag || 'mm-payday',
    vibrate: [120, 60, 120],
    data: { url: payload.url || '/?openPayroll=1' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/?openPayroll=1';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.postMessage({ type: 'OPEN_PAYROLL_NOTIF' });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
