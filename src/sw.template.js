// Service worker: зберігає ВЕСЬ застосунок (код, усі теми, картинки), щоб він працював без інтернету.
// Список файлів з хешами підставляє плагін offlinePlugin у vite.config.ts під час збирання.
const FILES = __FILES__ // { 'data/index.json': 'хеш', ... }
const CACHE = 'med-chem-trainer-files'
const ROOT = new URL('./', self.location.href).href

// Хеш у ключі: незмінені файли не качаються повторно, а після оновлення не береться застаріла копія.
const keyOf = (path) => `${ROOT}${path}?v=${FILES[path]}`

async function download(cache, path) {
  const res = await fetch(keyOf(path), { cache: 'no-cache' })
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  await cache.put(keyOf(path), res.clone())
  return res
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      // якщо хоч один файл не завантажився — встановлення не вдається і далі працює попередня версія
      await Promise.all(Object.keys(FILES).map(async (path) => (await cache.match(keyOf(path))) || download(cache, path)))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      const actual = new Set(Object.keys(FILES).map(keyOf))
      await Promise.all((await cache.keys()).filter((req) => !actual.has(req.url)).map((req) => cache.delete(req)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = request.url.split(/[?#]/)[0]
  if (request.method !== 'GET' || !url.startsWith(ROOT)) return
  const path = decodeURI(url.slice(ROOT.length)) || 'index.html'
  if (!Object.hasOwn(FILES, path)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      return (await cache.match(keyOf(path))) || download(cache, path)
    })(),
  )
})
