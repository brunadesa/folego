/* Service worker do Fôlego — gerado no build (ver vite.config.ts).
 * Guarda o app inteiro no aparelho no primeiro acesso; depois disso ele abre sem internet.
 */
const VERSION = '__VERSION__'
const CACHE = `folego-${VERSION}`
const ASSETS = __ASSETS__

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('folego-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// A versão nova fica esperando até o usuário tocar em "Atualizar".
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      // Navegação: sempre o index.html guardado (as telas usam #, então é o mesmo arquivo).
      if (req.mode === 'navigate') {
        const shell = await cache.match(new URL('./', self.registration.scope).href)
        if (shell) return shell
      }
      const hit = await cache.match(req, { ignoreSearch: true })
      if (hit) return hit
      try {
        const res = await fetch(req)
        if (res.ok && res.type === 'basic') cache.put(req, res.clone())
        return res
      } catch (err) {
        if (req.mode === 'navigate') {
          const shell = await cache.match(new URL('./index.html', self.registration.scope).href)
          if (shell) return shell
        }
        throw err
      }
    })(),
  )
})
