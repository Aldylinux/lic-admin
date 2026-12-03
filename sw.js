const CACHE_NAME = 'admin-pos-v2'; // ⚠️ SÚBELE ESTE NÚMERO CADA VEZ QUE HAGAS UN CAMBIO
const urlsToCache = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js'
];

// 1. Instalar y forzar activación inmediata
self.addEventListener('install', event => {
  self.skipWaiting(); // No espera a que cierres la app para actualizarse
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
  );
});

// 2. Evento MÁGICO: Borra el caché viejo si el nombre (v2, v3...) cambió
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('Borrando caché antiguo:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim(); // Toma el control de la pantalla al instante
});

// 3. Estrategia "Internet Primero, Caché como Respaldo"
self.addEventListener('fetch', event => {
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});