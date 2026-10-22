/* Offline cache scoped to this app and installation path. */
var CACHE_PREFIX = 'glass-hydration-nudge-' + self.registration.scope + '-';
var CACHE = CACHE_PREFIX + 'v2';
var ASSETS = ['./', './index.html', './demo.html', './app.js', './styles.css', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.startsWith(CACHE_PREFIX) && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.match(e.request).then(function (resp) {
    return resp || fetch(e.request).catch(function () {
      if (e.request.mode === 'navigate') return caches.match(new URL('./index.html', self.registration.scope).href);
      return Response.error();
    });
  }));
});
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
