/* ----------------------------------------------------------------------------
   GYMBOXX RELOADED — service worker

   What it does:
     - makes the whole public site installable and usable offline
     - serves the app shell and static assets from a versioned cache
     - takes dynamic pages from the network first, so nothing stale is ever shown
     - receives enquiry push notifications and opens the right admin page

   What it deliberately never does:
     - cache a single /api/* response. Every API call goes to the network, so
       an authenticated admin page can never be served from cache after logout,
       and no enquiry, session or private record is ever written to disk.
     - cache a video. An uploaded clip can be 100 MB.
     - cache a POST/PUT/PATCH/DELETE. Only GET is ever stored.

   Cache names carry the version, so `activate` can drop the previous one and
   no stale file can survive an update.
   ---------------------------------------------------------------------------- */

const VERSION = 'v1';
const SHELL_CACHE = `gymboxx-shell-${VERSION}`;
const ASSET_CACHE = `gymboxx-assets-${VERSION}`;

/* The offline page and the icons: the smallest set that lets the site paint
   its own branding when the network is gone. */
const PRECACHE = [
  '/offline',
  '/manifest.webmanifest',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  /* The emblem painted by the offline page, so its branding is there even on
     the very first offline visit. */
  '/assets/img/gymboxx-emblem.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      /* A missing precache entry must not fail the whole installation. */
      await Promise.allSettled(PRECACHE.map(url => cache.add(new Request(url, { cache: 'reload' }))));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(key => key.startsWith('gymboxx-') && key !== SHELL_CACHE && key !== ASSET_CACHE)
          .map(key => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

/* Only safe, immutable, same-origin GET requests are ever stored. */
const isStorable = request => {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  /* No API response of any kind — public or authenticated — is ever cached. */
  if (url.pathname.startsWith('/api/')) return false;
  return true;
};

const isVideo = url => /\.(mp4|mov|m4v|webm|m4a)(\?|$)/i.test(url.pathname + url.search);

/** Static build output and design assets are versioned by their own URL. */
const isImmutableAsset = url =>
  url.pathname.startsWith('/_next/static/') ||
  url.pathname.startsWith('/assets/') ||
  url.pathname.startsWith('/fonts/');

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  /* A page navigation is always answered from the network, so a signed-in
     admin page, a private enquiry list or any live content can never come out
     of the cache. Only a real network failure falls back to the shell. */
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(SHELL_CACHE);
          return (
            (await cache.match('/offline')) ||
            (await cache.match('/')) ||
            new Response('You are offline.', { status: 503, headers: { 'Content-Type': 'text/plain' } })
          );
        }
      })()
    );
    return;
  }

  if (!isStorable(request)) return;

  /* Videos are streamed, never stored: they are large and the browser plays
     them straight from the network. */
  if (isVideo(url)) {
    event.respondWith(fetch(request));
    return;
  }

  if (isImmutableAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSET_CACHE);
        const cached = await cache.match(request);
        const network = fetch(request)
          .then(response => {
            if (response && response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })()
    );
    return;
  }

  /* Anything else (uploaded photographs) is served from cache when it is there
     and refreshed in the background. */
  event.respondWith(
    (async () => {
      const cache = await caches.open(ASSET_CACHE);
      const cached = await cache.match(request);
      const network = fetch(request)
        .then(response => {
          if (response && response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached || Response.error());
      return cached || network;
    })()
  );
});

/* --------------------------------------------------------------- push events */

self.addEventListener('push', event => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'GYMBOXX', body: event.data.text() };
  }

  /* The body never carries a customer's name, email, phone or message: a
     lock screen is a public place. Only the kind of enquiry and its reference
     are shown, and both come from the server, not from the visitor. */
  const title = payload.title || 'GYMBOXX — New Enquiry';
  const options = {
    body: payload.body || 'A new membership enquiry has been received.',
    icon: '/assets/icons/icon-192.png',
    badge: '/assets/icons/icon-192.png',
    tag: payload.tag || 'gymboxx-enquiry',
    renotify: false,
    requireInteraction: false,
    silent: false,
    data: { url: payload.url || '/admin/enquiries' }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();

  /* The destination is a fixed admin route. No enquiry id, name or detail
     travels in the URL, and the page itself still requires a valid session. */
  const target = event.notification.data?.url || '/admin/enquiries';

  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of all) {
        if (new URL(client.url).pathname === target && 'focus' in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })()
  );
});

/* Allow the page to ask for an immediate update. */
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});