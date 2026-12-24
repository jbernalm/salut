// La meua salut · funcionamiento sin conexión
'use strict';
const APP = 'salut';
const VERSION = 'v3'; // subir en cada entrega
const CACHE = `${APP}-${VERSION}`;
const PROPIAS = new RegExp(`^${APP}-v\\d+$`);
const ARCHIVOS = ['./', 'index.html', 'styles.css', 'manrope.woff2', 'iconos.js', 'cripto.js', 'db.js', 'modelo.js', 'archivos.js',
  'sync.js', 'tiempo.js', 'bloqueo.js', 'vistas.js', 'editores.js', 'informe.js', 'ajustes.js', 'app.js',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(ARCHIVOS.map(async (f) => {
      const r = await fetch(`${f}?v=${VERSION}`, { cache: 'reload' });
      if (!r.ok) throw new Error(`No se pudo descargar ${f}`);
      await cache.put(f, r);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const claves = await caches.keys();
    await Promise.all(claves.filter((k) => PROPIAS.test(k) && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const opciones = { ignoreSearch: true, cacheName: CACHE };
    const guardado = await caches.match(e.request, opciones);
    if (guardado) return guardado;
    try { return await fetch(e.request); } catch (err) {
      if (e.request.mode === 'navigate') {
        const inicio = await caches.match('index.html', opciones);
        if (inicio) return inicio;
      }
      throw err;
    }
  })());
});
