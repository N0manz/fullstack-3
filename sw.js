//  Стратегии кэширования:
//     App Shell (статика)  ->  Cache First
//     /content/*           ->  Network First
//     push события         ->  показываем уведомление (Практика 16)
//     notificationclick    ->  Отложить на 5 мин (Практика 17)

const CACHE_NAME         = 'app-shell-v3';
const DYNAMIC_CACHE_NAME = 'dynamic-content-v2';

const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/app.js',
  '/manifest.json',
  '/content/home.html',
  '/content/about.html',
  '/icons/favicon.ico',
  '/icons/favicon-16x16.png',
  '/icons/favicon-32x32.png',
  '/icons/favicon-48x48.png',
  '/icons/favicon-64x64.png',
  '/icons/favicon-128x128.png',
  '/icons/favicon-256x256.png',
  '/icons/favicon-512x512.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

//Установка
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

//Активация
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_NAME && k !== DYNAMIC_CACHE_NAME)
          .map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});
// Network-first прикол
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  if (event.request.method !== 'GET') return;

  if (url.pathname.startsWith('/content/')) {
    event.respondWith(networkFirst(event.request));
  } else {
    event.respondWith(cacheFirst(event.request));
  }
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    const cache    = await caches.open(CACHE_NAME);
    cache.put(request, response.clone());
    return response;
  } catch {
    return new Response('Ресурс недоступен офлайн', { status: 503 });
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    const cache    = await caches.open(DYNAMIC_CACHE_NAME);
    cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    const fallback = await caches.match('/content/home.html');
    return fallback || new Response('<p>Офлайн</p>', {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
      status: 503
    });
  }
}

// ── Push-уведомления (Практика 16 + 17) ──────────────────────
self.addEventListener('push', event => {
  let data = { title: 'Новое уведомление', body: '', reminderId: null };
  if (event.data) {
    try { data = event.data.json(); } catch {}
  }

  const options = {
    body:  data.body,
    icon:  '/icons/favicon-128x128.png',
    badge: '/icons/favicon-48x48.png',
    data:  { reminderId: data.reminderId },
    // Вибрация на мобильных
    vibrate: [200, 100, 200],
  };

  // Кнопка «Отложить» только для напоминаний (Практика 17)
  if (data.reminderId) {
    options.actions = [
      { action: 'snooze', title: '⏰ Отложить на 5 минут' }
    ];
    options.requireInteraction = true; // не скрывать автоматически
  }

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// ── Клик по уведомлению (Практика 17) ────────────────────────
self.addEventListener('notificationclick', event => {
  const notification = event.notification;
  const action       = event.action;
  const reminderId   = notification.data && notification.data.reminderId;

  if (action === 'snooze' && reminderId) {
    // Откладываем напоминание на сервере
    event.waitUntil(
      fetch(`/snooze?reminderId=${reminderId}`, { method: 'POST' })
        .then(() => {
          console.log('[SW] Напоминание отложено:', reminderId);
          notification.close();
        })
        .catch(err => {
          console.error('[SW] Snooze failed:', err);
          notification.close();
        })
    );
  } else {
    // Клик на само уведомление — открываем/фокусируем приложение
    notification.close();
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then(clientList => {
          if (clientList.length > 0) {
            return clientList[0].focus();
          }
          return clients.openWindow('/');
        })
    );
  }
});
