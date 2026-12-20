const VERSION = '__VERSION__'
const FILES = ['__FILES__']
const CACHE = `still-cold-${VERSION}`

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  const dropOld = (names) =>
    Promise.all(
      names
        .filter((name) => name.startsWith('still-cold-') && name !== CACHE)
        .map((name) => caches.delete(name)),
    )
  event.waitUntil(
    caches
      .keys()
      .then(dropOld)
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  const path = url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(new URL(path, url.origin).href))
      .then((cached) => cached ?? fetch(request)),
  )
})
