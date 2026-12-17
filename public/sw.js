// Shows reminder alerts, and lets the app shell open without internet. Never stores health data.
const CACHE = 'shell-1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (e.request.mode === 'navigate') {
    // Login codes arrive in the address, so only the plain shell is ever stored.
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok && u.pathname === '/') { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put('/', copy))) }
      return r
    }).catch(() => caches.match('/').then(r => r || Response.error())))
  } else if (u.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))) }
      return r
    })))
  }
})

self.addEventListener('push', e => {
  let body = 'You have a reminder'
  try { body = e.data.json().body || body } catch {}
  e.waitUntil(self.registration.showNotification('Companion+', { body, icon: '/icon-192.png', badge: '/badge.png', tag: body }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(self.clients.openWindow('/?open=remind'))
})
