/* =====================================================================
   SERVICE WORKER · permite usar la app sin conexión.
   - Solo controla la carpeta gimnasio/ (está dentro de ella).
   - Archivos de la app: con internet, siempre lo más nuevo; sin internet, la copia.
   - Fotos: se guardan al instalar y se sirven desde la copia (no cambian).
   - Si cambias archivos, sube la versión para renovar la copia.
   ===================================================================== */
const VERSION = "gym-v2";

const ARCHIVOS = [
  "./",
  "./index.html",
  "./estilos.css",
  "./app.js",
  "./ejercicios.js",
  "./manifest.webmanifest",
  "./icono-180.png",
  "./icono-192.png",
  "./icono-512.png",
  "./icono-maskable-512.png"
];

// La lista de fotos sale del propio archivo de ejercicios
self.window = self;
let FOTOS = [];
try {
  importScripts("./ejercicios.js");
  FOTOS = (self.GYM_EJERCICIOS || []).flatMap((e) => e.imagenes);
} catch (error) { /* sin lista de fotos: se guardarán al verlas */ }

self.addEventListener("install", (evento) => {
  evento.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(ARCHIVOS);
    // Las fotos, sin que un fallo suelto impida instalar
    await Promise.allSettled(FOTOS.map((f) => cache.add(f)));
  })());
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  // Borra solo las copias antiguas de ESTA app (empiezan por "gym-")
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves
        .filter((clave) => clave.startsWith("gym-") && clave !== VERSION)
        .map((clave) => caches.delete(clave))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  if (peticion.method !== "GET") return;
  const url = new URL(peticion.url);
  // Solo lo que está dentro de la carpeta de la app
  if (url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;

  // Fotos: primero la copia (en el gimnasio a veces no hay cobertura)
  if (url.pathname.includes("/imagenes/")) {
    evento.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const guardada = await cache.match(peticion, { ignoreSearch: true });
      if (guardada) return guardada;
      const respuesta = await fetch(peticion);
      if (respuesta.ok) cache.put(peticion, respuesta.clone());
      return respuesta;
    })());
    return;
  }

  evento.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      // Primero internet (sin usar copias viejas del navegador)
      const respuesta = await fetch(url.href, { cache: "no-cache", credentials: "same-origin" });
      if (respuesta.ok) cache.put(peticion, respuesta.clone());
      return respuesta;
    } catch (error) {
      // Sin conexión: la copia guardada
      const guardada = await cache.match(peticion, { ignoreSearch: true });
      if (guardada) return guardada;
      if (peticion.mode === "navigate") {
        const portada = await cache.match("./index.html");
        if (portada) return portada;
      }
      throw error;
    }
  })());
});
