// Service worker de Swift Africa : rend l'application installable et affiche une page claire hors connexion.
// Il ne met JAMAIS en cache les appels à l'API (commandes, paiements, positions) : ces données doivent rester à jour.
const VERSION = 'v1'
const STATIQUE = `sa-statique-${VERSION}`
const PAGES = `sa-pages-${VERSION}`

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.add('/offline.html')))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((noms) =>
      Promise.all(noms.filter((n) => ![STATIQUE, PAGES].includes(n)).map((n) => caches.delete(n))),
    ).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // API, Cloudinary, cartes : directement sur le réseau

  // Pages : réseau d'abord ; hors connexion, page d'explication
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match('/offline.html')))
    return
  }

  // Fichiers de l'application (versionnés par Next) : cache d'abord, c'est plus rapide à chaque ouverture
  if (url.pathname.startsWith('/_next/static/') || /\.(?:png|svg|jpg|jpeg|webp|woff2)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(STATIQUE).then(async (cache) => {
        const enCache = await cache.match(req)
        if (enCache) return enCache
        const reponse = await fetch(req)
        if (reponse.ok) cache.put(req, reponse.clone())
        return reponse
      }),
    )
  }
})

// Alertes envoyées par le serveur
self.addEventListener('push', (event) => {
  let d = {}
  try {
    d = event.data ? event.data.json() : {}
  } catch {
    d = {}
  }
  event.waitUntil(
    self.registration.showNotification(d.titre || 'Swift Africa', {
      body: d.corps || 'Vous avez un nouveau message.',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      vibrate: [200, 100, 200],
      data: { url: d.url || '/?onglet=messages' },
    }),
  )
})

// Toucher l'alerte ouvre les messages
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (fenetres) => {
      const ouverte = fenetres.find((f) => new URL(f.url).origin === self.location.origin)
      if (!ouverte) return self.clients.openWindow(url)
      await ouverte.focus()
      ouverte.postMessage({ type: 'ouvrir-messages' })
    }),
  )
})
