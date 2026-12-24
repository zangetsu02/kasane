// Hand-written service worker: app shell, cache-first images, network-first API reads. No offline writes.
const SHELL = 'shell-v1'
const IMAGES = 'images'
const API = 'api'
const MAX_IMAGES = 500

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(['/', '/manifest.webmanifest', '/icon-192.png'])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

async function cacheFirst(cacheName, req, limit) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) {
    await cache.put(req, res.clone())
    if (limit) cache.keys().then(keys => keys.slice(0, Math.max(0, keys.length - limit)).forEach(k => cache.delete(k)))
  }
  return res
}

async function networkFirst(cacheName, req, fallbackUrl) {
  const cache = await caches.open(cacheName)
  try {
    const res = await fetch(req)
    if (res.ok) cache.put(fallbackUrl ?? req, res.clone())
    return res
  } catch (err) {
    const hit = await cache.match(fallbackUrl ?? req)
    if (hit) return hit
    throw err
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  // Image paths are versioned per cut-out, so cache-first never serves a stale picture.
  if (url.pathname.startsWith('/images/')) return e.respondWith(cacheFirst(IMAGES, req, MAX_IMAGES))
  if (url.pathname.startsWith('/api/')) return e.respondWith(networkFirst(API, req))
  // Hashed build assets never change.
  if (url.pathname.startsWith('/_nuxt/')) return e.respondWith(cacheFirst(SHELL, req))
  // SPA: every navigation is the same shell.
  if (req.mode === 'navigate') return e.respondWith(networkFirst(SHELL, req, '/'))
})
