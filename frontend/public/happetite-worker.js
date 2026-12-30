const offlinePage = new URL('offline.html', self.registration.scope).href
const cachePrefix = 'happetite-offline-'
const cacheName = cachePrefix + 'v2:' + self.registration.scope

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName)
    .then(cache => cache.add(new Request(offlinePage, { cache: 'reload' })))
    .then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(cachePrefix) && key.endsWith(':' + self.registration.scope) && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  const appPath = new URL(self.registration.scope).pathname
  // API, account requests, media and assets continue to go directly to the server.
  if (request.mode !== 'navigate' || request.method !== 'GET' || url.origin !== self.location.origin ||
      !url.pathname.startsWith(appPath) || /^(api|ws|media|health|assets)\//.test(url.pathname.slice(appPath.length))) {
    return
  }
  event.respondWith(fetch(request).catch(async () =>
    await caches.match(offlinePage, { cacheName }) || new Response('Happetite is offline. Reconnect and try again.', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })))
})
