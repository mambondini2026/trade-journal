/* =====================================================================
   Trade Journal - Service Worker
   ---------------------------------------------------------------------
   Shell strategy:
   - ./index.html (and navigations) : network-first, falling back to the
     cached shell when offline, so online updates deploy immediately and
     the app still opens with zero internet connection.
   - Supabase CDN script            : cache-first, so the SDK is available
     offline for the cached app shell.
   - Other same-origin assets       : cache-first with runtime caching.

   Bump CACHE_NAME whenever the shell / cache strategy changes.
   ===================================================================== */

var CACHE_NAME = 'trade-journal-v3';

var SCOPE_URL = new URL('./', self.location.href).href;
var ROOT_URL = SCOPE_URL;
var SHELL_URL = new URL('./index.html', SCOPE_URL).href;
var SUPABASE_CDNS = [
  'https://unpkg.com/@supabase/supabase-js@2',
  'https://fastly.jsdelivr.net/npm/@supabase/supabase-js@2',
  'https://gcore.jsdelivr.net/npm/@supabase/supabase-js@2'
];

/* Optional shell assets: cached when present, ignored when absent. */
var OPTIONAL_ASSETS = ['./manifest.json', './icon-192.png', './icon-512.png'];

function fetchAndCache(cache, url, options) {
  return fetch(url, options || { cache: 'reload' }).then(function (res) {
    if (res && res.ok) {
      return cache.put(url, res.clone()).then(function () { return res; }, function () { return res; });
    }
    return res;
  }).catch(function () { return null; });
}

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    var cache = await caches.open(CACHE_NAME);

    /* Essential app shell (same-origin). */
    await Promise.all([
      fetchAndCache(cache, ROOT_URL, { cache: 'reload' }),
      fetchAndCache(cache, SHELL_URL, { cache: 'reload' })
    ]);

    /* Optional assets (manifest / icons) - never fail install if missing. */
    await Promise.all(OPTIONAL_ASSETS.map(function (url) {
      return fetchAndCache(cache, url, { cache: 'reload' });
    }));

    /* Cross-origin Supabase SDK: cache only a healthy response from the first reachable CDN. */
    for (var i = 0; i < SUPABASE_CDNS.length; i++) {
      var sdk = await fetchAndCache(cache, SUPABASE_CDNS[i], { mode: 'cors', cache: 'reload' });
      if (sdk && sdk.ok) break;
    }

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (key) {
      /* Only purge our own versioned caches - github.io is a shared origin. */
      if (key.indexOf('trade-journal-') === 0 && key !== CACHE_NAME) return caches.delete(key);
      return null;
    }));
    await self.clients.claim();
  })());
});

self.addEventListener('message', function (event) {
  if (event.data === 'SKIP_WAITING' || (event.data && event.data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

function isShellRequest(req, url) {
  if (req.mode === 'navigate') return true;
  if (url.origin !== self.location.origin) return false;
  var basePath = new URL(SCOPE_URL).pathname;
  var path = url.pathname;
  return path === basePath ||
    path === basePath.replace(/\/$/, '') ||
    path === new URL(SHELL_URL).pathname ||
    path.indexOf(basePath) === 0 && path.slice(basePath.length).toLowerCase() === 'index.html';
}

async function networkFirstShell(req) {
  var cache = await caches.open(CACHE_NAME);
  try {
    var fresh = await fetch(req);
    if (fresh && fresh.ok) {
      await cache.put(SHELL_URL, fresh.clone());
      try { await cache.put(ROOT_URL, fresh.clone()); } catch (e) {}
      return fresh;
    }
    var cachedOnBadStatus = await cache.match(SHELL_URL) || await cache.match(ROOT_URL);
    if (cachedOnBadStatus) return cachedOnBadStatus;
    return fresh;
  } catch (err) {
    var cached = await cache.match(SHELL_URL) || await cache.match(ROOT_URL) || await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    return new Response(
      '<!DOCTYPE html><html><body style="font-family:system-ui;background:#090d16;color:#f8fafc;padding:24px"><h2>You are offline</h2><p>Open Trade Journal once while online to cache the app shell.</p></body></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

async function cacheFirst(req) {
  var cache = await caches.open(CACHE_NAME);
  var cached = await cache.match(req, { ignoreVary: true });
  if (cached) return cached;
  var crossOrigin = false;
  try { crossOrigin = new URL(req.url).origin !== self.location.origin; } catch (e) {}
  try {
    var fresh = crossOrigin
      ? await fetch(req.url, { mode: 'cors', cache: 'no-cache' })
      : await fetch(req);
    if (fresh && fresh.ok) {
      try { await cache.put(req, fresh.clone()); } catch (e) {}
    }
    return fresh;
  } catch (err) {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (!req || req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  /* Never intercept Supabase API / Auth / Storage traffic. */
  if (/\.supabase\.co$/i.test(url.hostname)) return;

  if (isShellRequest(req, url)) {
    event.respondWith(networkFirstShell(req));
    return;
  }

  /* External CDN assets (Supabase SDK) and same-origin static assets: cache-first. */
  event.respondWith(cacheFirst(req));
});
