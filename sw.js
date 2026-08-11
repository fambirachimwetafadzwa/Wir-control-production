/* ============================================================================
   WIR Control — Service Worker

   Caching strategy, deliberately conservative:
     · App shell (HTML, icons, manifest) — network-first, cache fallback.
       Network-first means the client always gets the latest build when online,
       and still gets a working shell when the connection drops.
     · CDN libraries (supabase-js, pdf-lib, chart.js, fonts) — cache-first.
       These URLs are version-pinned, so a cached copy is always correct.
     · Supabase (database, auth, storage) — NEVER cached, always network.
       These responses are user-specific, permission-checked and mutable;
       serving a stale copy could show one user another user's data or a
       stale approval state. Correctness beats offline access here.
   ============================================================================ */

const VERSION     = 'v1.0.0';
const SHELL_CACHE = `wir-shell-${VERSION}`;
const LIB_CACHE   = `wir-libs-${VERSION}`;

const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
];

// Hosts whose responses must always come from the network, never the cache.
const NEVER_CACHE_HOSTS = [
  'supabase.co',
  'supabase.in',
];

// Hosts serving version-pinned library code — safe to cache aggressively.
const LIB_HOSTS = [
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdnjs.cloudflare.com',
];

function isNeverCache(url) {
  return NEVER_CACHE_HOSTS.some(h => url.hostname === h || url.hostname.endsWith('.' + h));
}
function isLib(url) {
  return LIB_HOSTS.some(h => url.hostname === h || url.hostname.endsWith('.' + h));
}

/* ---------- Install: precache the shell ---------- */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(SHELL_ASSETS))
      .catch(err => console.warn('[sw] precache failed', err))
  );
});

/* ---------- Activate: drop caches from older versions ---------- */
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter(k => k.startsWith('wir-') && k !== SHELL_CACHE && k !== LIB_CACHE)
          .map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

/* ---------- Fetch ---------- */
self.addEventListener('fetch', event => {
  const req = event.request;

  // Only GET is cacheable; everything else goes straight to the network.
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch { return; }

  // Supabase and any other non-cacheable origin: straight through, untouched.
  if (isNeverCache(url)) return;

  // Navigations: network-first so updates land, cached shell as offline fallback.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(SHELL_CACHE);
        cache.put('./index.html', fresh.clone());
        return fresh;
      } catch {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match('./index.html'))
            || (await cache.match('./'))
            || new Response('Offline and no cached copy available.', {
                 status: 503, headers: { 'Content-Type': 'text/plain' }
               });
      }
    })());
    return;
  }

  // Version-pinned libraries: cache-first, refresh quietly in the background.
  if (isLib(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(LIB_CACHE);
      const hit = await cache.match(req);
      if (hit) {
        fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); }).catch(() => {});
        return hit;
      }
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (err) {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })());
    return;
  }

  // Same-origin static assets (icons etc.): cache-first.
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
        return res;
      } catch {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })());
  }
});

/* ---------- Allow the page to activate a waiting update immediately ---------- */
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
