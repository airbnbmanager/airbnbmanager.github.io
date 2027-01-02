const CACHE_NAME = 'tuhh-live-v768';
const RUNTIME_CACHE = 'tuhh-runtime-v711';
const SW_PREFS_CACHE = 'tuhh-prefs-v1';

const CORE_ASSETS = [
  '/index.html',
  '/properties.html',
  '/vikalp-khand-homestays.html',
  '/vishesh-khand-villas.html',
  '/khargapur-gomti-grand-villa.html',
  '/lulu-mall-golf-city-stays.html',
  '/admin.html',
  '/staff.html',
  '/vendors.html',
  '/guest.html',
  '/privacy.html',
  '/welcome.html',
  '/manifest-guest.json',
  '/tv.html',
  '/manifest-tv.json',
  '/css/welcome-tv.css',
  '/js/welcome-tv.js',
  '/css/tuhh-public.css',
  '/css/tuhh-crm.css',
  '/css/guest-app.css',
  '/js/guest-app-ui.js',
  '/js/guest-auth.js',
  '/js/staff-page-guard.js',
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
  '/js/wa-concierge-widget.js',
  '/js/core.js',
  '/js/user-audit.js',
  '/js/airbnb-audit-data.js',
  '/js/dashboard.js',
  '/js/daily-report.js',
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
    caches.open(CACHE_NAME).then(cache => Promise.allSettled(CORE_ASSETS.map(u => cache.add(u))))
  );
});

self.addEventListener('activate', event => {
  // Preserve tuhh-prefs-v1 across cache updates; prune old version caches
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter(k => k !== CACHE_NAME && k !== RUNTIME_CACHE && k !== SW_PREFS_CACHE).map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

let _swNotifPrefs = null;
const _swRecentTags = new Map();

async function _readSwNotifPrefs() {
  if (_swNotifPrefs) return _swNotifPrefs;
  try {
    const c = await caches.open(SW_PREFS_CACHE);
    const res = await c.match('/_tuhh_notif_prefs.json');
    if (res) {
      _swNotifPrefs = await res.json();
      return _swNotifPrefs;
    }
  } catch (e) {}
  return { master: true, push: true, sound: true, vibrate: true };
}

function _resolveSwCategory(data) {
  const raw = String(data?.category || data?.type || data?.entityType || data?.page || '').toLowerCase().trim();
  if (!raw) return 'system';
  if (raw.includes('payment') || raw === 'upi' || raw === 'receipt' || raw === 'due') return 'payment';
  if (raw === 'checkin' || raw === 'arrival') return 'checkin';
  if (raw === 'checkout' || raw === 'departure') return 'checkout';
  if (raw === 'hr' || raw.includes('attendance') || raw.includes('advance') || raw.includes('petrol') || raw === 'salary' || raw === 'shift' || raw === 'employees') return 'hr';
  if (raw.includes('maint') || raw === 'repair' || raw === 'issue') return 'maintenance';
  if (raw === 'task' || raw === 'tasks' || raw === 'housekeeping') return 'task';
  if (raw.includes('whatsapp') || raw === 'wa' || raw === 'lead' || raw === 'whatsapp-hub') return 'whatsapp';
  if (raw.includes('book') || raw === 'pending_approval' || raw === 'pendingapprovals' || raw === 'cancel') return 'booking';
  if (raw === 'reminder' || raw === 'reminders' || raw === 'system' || raw === 'info') return 'system';
  return 'booking';
}

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'SYNC_NOTIF_PREFS' && event.data.prefs) {
    _swNotifPrefs = event.data.prefs;
    event.waitUntil(
      caches.open(SW_PREFS_CACHE).then(c => c.put('/_tuhh_notif_prefs.json', new Response(JSON.stringify(event.data.prefs), {
        headers: { 'Content-Type': 'application/json' }
      }))).catch(() => {})
    );
  }
  if (event.data && event.data.type === 'CLEAR_ALL_CACHES') {
    event.waitUntil(
      caches.keys().then(keys => Promise.all(keys.filter(k => k !== SW_PREFS_CACHE).map(k => caches.delete(k))))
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

  // Other static assets (property photos, unversioned css): cache first with ignoreSearch fallback
  event.respondWith(
    caches.match(req).then(c => c || caches.match(req, { ignoreSearch: true })).then(cached => {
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

  event.waitUntil((async () => {
    const prefs = await _readSwNotifPrefs();
    const cat = _resolveSwCategory(data);
    const stableTag = data.tag || (`tuhh-${cat}-${data.entityId || 'gen'}`);
    const now = Date.now();
    const lastTs = _swRecentTags.get(stableTag);
    if (lastTs && (now - lastTs < 20000)) {
      return; // Prevent rapid duplicate background push stacking
    }
    _swRecentTags.set(stableTag, now);
    if (_swRecentTags.size > 80) {
      for (const [k, ts] of _swRecentTags.entries()) {
        if (now - ts > 60000) _swRecentTags.delete(k);
      }
    }

    const role = String(prefs.role || '').toLowerCase();
    const blockedByPrefs = prefs.master === false || prefs.push === false || prefs[cat] === false ||
      (role === 'owner' && (cat === 'task' || cat === 'hr' || cat === 'whatsapp')) ||
      (role === 'caretaker' && !['booking', 'checkin', 'checkout', 'task', 'maintenance', 'system'].includes(cat)) ||
      ((role === 'employee' || role === 'staff') && !['task', 'hr', 'maintenance', 'system'].includes(cat));

    const title = data.title || 'The Unique Haven Homes';
    const options = {
      body: data.body || data.message || 'New update from TUHH CRM',
      icon: data.icon || '/assets/icon-192.png',
      badge: '/assets/logo.png',
      timestamp: Number(data.timestamp) || now,
      tag: stableTag,
      renotify: !blockedByPrefs,
      silent: blockedByPrefs || prefs.sound === false,
      data: { ...data, category: cat },
      vibrate: (!blockedByPrefs && prefs.vibrate !== false) ? [100, 50, 100] : undefined,
      requireInteraction: !blockedByPrefs,
      actions: [
        { action: 'open', title: 'Open TUHH' },
        { action: 'dismiss', title: 'Dismiss' }
      ]
    };

    if (blockedByPrefs) {
      // Unsubscribe gently if user turned off push altogether; keep silent if just category muted
      try {
        if (prefs.master === false || prefs.push === false) {
          const sub = await self.registration.pushManager.getSubscription();
          if (sub) await sub.unsubscribe().catch(() => {});
        }
      } catch (e) {}
      return;
    }

    return self.registration.showNotification(title, options);
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  const d = event.notification.data || {};
  const allowedPages = ['dashboard', 'bookings', 'calendar', 'pendingApprovals', 'rooms', 'flats', 'expenses', 'analytics', 'investors', 'employees', 'tasks', 'maintenance', 'whatsapp-hub', 'daily-report', 'reminders', 'settings'];
  let targetPage = allowedPages.includes(d.page) ? d.page : '';
  if (!targetPage) {
    if (d.entityType === 'task' || d.category === 'task') targetPage = 'tasks';
    else if (d.entityType === 'maintenance' || d.category === 'maintenance') targetPage = 'maintenance';
    else if (d.entityType === 'hr' || d.category === 'hr') targetPage = 'employees';
    else if (d.entityType === 'whatsapp' || d.category === 'whatsapp') targetPage = 'whatsapp-hub';
    else if (d.entityType === 'reminder') targetPage = 'reminders';
    else if (d.entityType === 'booking' || d.entityType === 'payment') targetPage = 'bookings';
    else targetPage = 'bookings';
  }

  const qp = new URLSearchParams();
  if (targetPage) qp.set('notifPage', targetPage);
  if (d.entityId) qp.set('notifEntity', String(d.entityId));
  if (d.entityType) qp.set('notifType', String(d.entityType));
  if (d.room_id) qp.set('notifRoom', String(d.room_id));
  if (d.title) qp.set('notifTitle', String(d.title).slice(0, 120));
  if (typeof d.sub === 'string' && d.sub) qp.set('notifSub', d.sub.slice(0, 200));
  const qs = qp.toString();
  const targetUrl = '/admin.html' + (qs ? '?' + qs : '') + '#' + targetPage;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if (client.url.includes('admin.html') && 'focus' in client) {
          client.postMessage({ type: 'OPEN_NOTIFICATION_TARGET', data: { ...d, page: targetPage } });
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
      tag: n.tag || ('uhhs-' + _resolveSwCategory(n) + '-' + (n.entityId || 'gen')),
      data: n,
      silent: n.silent === true,
      vibrate: n.silent ? undefined : [100, 50, 100],
      requireInteraction: false
    });
  }
});

