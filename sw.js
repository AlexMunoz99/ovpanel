// Guarda la app para que abra aunque no haya señal. Los datos nunca pasan por aquí.
const VERSION = 'ovpanel-1';
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'config.js', 'nube.js', 'app.js', 'jsqr.js', 'archivo.woff2', 'manifest.webmanifest', 'iconos/logo.png', 'iconos/icono-192.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /^\/(rest|auth|prueba)\//.test(u.pathname)) return;
  // Primero la red, para que las mejoras lleguen solas; sin señal, lo guardado
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia)); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./')))
  );
});

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* aviso sin texto */ }
  e.waitUntil(self.registration.showNotification(m.titulo || 'OVPanel', { body: m.cuerpo || 'Abre OVPanel para ver qué pasó.', icon: 'iconos/icono-192.png', badge: 'iconos/insignia.png', lang: 'es-MX', data: { ir: { licencia: 'licencias', stock: 'mercancia' }[m.tipo] || 'inicio' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL('./#' + (e.notification.data?.ir || 'inicio'), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => (l[0] ? l[0].navigate(url).then((c) => (c || l[0]).focus()) : self.clients.openWindow(url))));
});
