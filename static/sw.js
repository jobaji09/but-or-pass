const CACHE_NAME = 'buy-or-pass-v1';
const ASSETS = [
  '/',
  '/static/index.html',
  '/static/styles.css',
  '/static/js/db.js',
  '/static/js/camera.js',
  '/static/js/app.js',
  'https://unpkg.com/dexie/dist/dexie.js'
];

// Instalación: Guardar archivos base en caché
self.addEventListener('install', (event) => {
  console.log("Service Worker installing. Caching assets...");
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
});

// Estrategia: Cache First, luego Red
self.addEventListener('fetch', (event) => {
  console.log("Fetch event for:", event.request.url);
  // No cachear peticiones a la API (el sync se encarga de eso)
  if (event.request.url.includes('/products') || event.request.url.includes('/sync')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});