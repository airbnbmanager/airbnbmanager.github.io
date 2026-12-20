const CACHE_NAME = 'tuhh-live-v642';
const RUNTIME_CACHE = 'tuhh-runtime-v642';

const CORE_ASSETS = [
  '/admin.html',
  '/staff.html',
  '/vendors.html',
  '/pay.html',
  '/review.html',
  '/guest.html',
  '/manifest-guest.json',
  '/css/guest-app.css',
  '/js/guest-app-ui.js',
  '/book.html',
  '/book.css',
  '/book.js',
  '/calendar.html',
  '/blossom-skyline.html',
  '/style.css',
  '/css/homeyindia-crm-theme.css',
  '/css/appcrafting-ui.css',
  '/css/internal-pages.css',
  '/config.js',
  '/manifest.json',
  '/assets/logo.png',
  '/assets/logo-emblem.png',
  '/assets/logo-emblem-white.png',
  '/assets/logo-white.png',
  '/assets/logo-crest.png',
  '/assets/tuhh-office-board-contact.jpg',
  '/assets/signature-stamp.svg',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/screenshot-wide.png',
  '/assets/screenshot-narrow.png',
  '/js/glassy-otp.js',
  '/js/sms-service.js',
  '/js/biometric-auth.js',
  '/js/core.js',
  '/js/user-audit.js',
  '/js/airbnb-audit-data.js',
  '/js/dashboard.js',
  '/js/ohsm-suite.js',
  '/js/brand-kit.js',
  '/js/calendar.js',
  '/js/bookings.js',
  '/js/smart-bookings.js',
  '/js/html2canvas.min.js',
  '/js/booking-receipt.js',
  '/js/gst-invoice.js',
  '/js/ca-audit-pack.js',
  '/js/properties.js',
  '/js/employees.js',
  '/js/directory-manager.js',
  '/js/expenses.js',
  '/js/store.js',
  '/js/maintenance.js',
  '/js/investors.js',
  '/js/sop.js',
  '/js/whatsapp.js',
  '/js/whatsapp-hub.js',
  '/js/reconciliation.js',
  '/js/notifications.js',
  '/js/live-location.js',
  '/js/claims.js',
  '/js/per-day-calc.js',
  '/js/uhhs-od-manager.js',
  '/js/company-advances.js',
  '/js/analytics.js',
  '/js/showcase-data.js',
  '/js/command-palette.js',
  '/js/help-guide.js'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS).catch(() => { }))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter(k => k !== CACHE_NAME && k !== RUNTIME_CACHE).map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'CLEAR_ALL_CACHES') {
    event.waitUntil(
      caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k))))
    );
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;

  // Only GET
  if (req.method !== 'GET') {
    event.respondWith(fetch(req));
    return;
  }

  const url = new URL(req.url);

  // Bypass Service Worker completely for WhatsApp Gateway hosts so API calls never hit stale cache or 503
  if (url.hostname.includes('sslip.io') || url.hostname === 'wa.uniquehavenhomesstay.com' || url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
    return;
  }

  // Supabase REST: Network first, cache last-good response for offline
  if (url.hostname.includes('supabase.co') || url.hostname.includes('supabase.in')) {
    // Realtime WebSocket - always network
    if (url.pathname.includes('realtime')) {
      event.respondWith(fetch(req));
      return;
    }
    // REST API: network first, fallback to cache
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.status === 200 && req.method === 'GET') {
            const clone = res.clone();
            caches.open(RUNTIME_CACHE).then(cache => {
              try { cache.put(req, clone); } catch (e) { }
            });
          }
          return res;
        })
        .catch(() => {
          return caches.match(req).then(cached => {
            if (cached) {
              console.log('📴 Serving from cache:', url.pathname);
              return cached;
            }
            return new Response(JSON.stringify({ offline: true, data: [] }), {
              headers: { 'Content-Type': 'application/json' }
            });
          });
        })
    );
    return;
  }

  // HTML navigation & document requests: ALWAYS Network-first so updates are received immediately
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/' || url.pathname === '') {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(cache => {
              try { cache.put(req, clone); } catch (e) { }
            });
          }
          return res;
        })
        .catch(() => caches.match(req).then(cached => cached || caches.match(url.pathname.includes('admin') ? '/admin.html' : '/index.html')))
    );
    return;
  }

  // Versioned assets (?v=), JS scripts, and brand logos/icons: ALWAYS Network-first (respect ?v= query!)
  const isBrandIcon = /\/(assets\/(logo|icon|favicon)|favicon\.ico|apple-touch-icon\.png)/i.test(url.pathname);
  if (url.pathname.endsWith('.js') || url.search.includes('v=') || isBrandIcon) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(cache => {
              try { cache.put(req, clone); } catch (e) { }
            });
          }
          return res;
        })
        .catch(() => caches.match(req).then(c => c || caches.match(req, { ignoreSearch: true })).then(cached => cached || new Response('Offline', { status: 503 })))
    );
    return;
  }

  // Other static assets (property photos, unversioned css): cache first
  event.respondWith(
    caches.match(req).then(cached => {
      const fetchPromise = fetch(req)
        .then(res => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(cache => {
              try { cache.put(req, clone); } catch (e) { }
            });
          }
          return res;
        })
        .catch(() => cached || new Response('Offline', { status: 503 }));
      return cached || fetchPromise;
    })
  );
});

// ═══════════════════════════════════════════════════════════
// 🔔 PWA NATIVE PUSH & NOTIFICATION HANDLING
// ═══════════════════════════════════════════════════════════

self.addEventListener('push', event => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'TUHH Alert', body: event.data.text() };
    }
  }

  const title = data.title || 'The Unique Haven Homes';
  const options = {
    body: data.body || data.message || 'New update from TUHH CRM',
    icon: data.icon || '/assets/icon-192.png',
    badge: '/assets/logo.png',
    tag: data.tag || ('tuhh-notif-' + Date.now()),
    data: data,
    vibrate: [100, 50, 100],
    requireInteraction: true,
    actions: [
      { action: 'open', title: 'Open TUHH' },
      { action: 'dismiss', title: 'Dismiss' }
    ]
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const d = event.notification.data || {};
  let targetUrl = '/admin.html';
  if (d.page === 'bookings' || d.entityType === 'booking') {
    targetUrl = '/admin.html#bookings';
  } else if (d.page === 'whatsapp-hub') {
    targetUrl = '/admin.html#whatsapp-hub';
  } else if (d.page === 'investors') {
    targetUrl = '/admin.html#investors';
  } else if (d.page === 'daily-report') {
    targetUrl = '/admin.html#daily-report';
  } else if (d.page === 'store') {
    targetUrl = '/admin.html#store';
  } else if (d.page === 'expenses') {
    targetUrl = '/admin.html#expenses';
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if (client.url.includes('admin.html') && 'focus' in client) {
          if (d.entityId) {
            client.postMessage({ type: 'OPEN_NOTIFICATION_TARGET', data: d });
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SHOW_NATIVE_NOTIF') {
    const n = event.data.payload || {};
    self.registration.showNotification(n.title || 'The Unique Haven Homes', {
      body: n.body || n.message || '',
      icon: n.icon || '/assets/icon-192.png',
      badge: '/assets/logo.png',
      tag: n.tag || ('uhhs-' + Date.now()),
      data: n,
      vibrate: [100, 50, 100],
      requireInteraction: false
    });
  }
});

