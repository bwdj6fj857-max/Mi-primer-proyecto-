/* =====================================================================
   SERVICE WORKER · permite usar la app sin conexión.
   - Solo controla la carpeta ingles/ (está dentro de ella).
   - Con internet, siempre pide lo más nuevo; sin internet, usa la copia.
   - Si cambias archivos, sube la versión para renovar la copia.
   ===================================================================== */
const VERSION = "ingles-v7";

const ARCHIVOS = [
  "./",
  "./index.html",
  "./estilos.css",
  "./app.js",
  "./contenido.js",
  "./frases.js",
  "./ilustraciones.js",
  "./manifest.webmanifest",
  "./icono-180.png",
  "./icono-192.png",
  "./icono-512.png",
  "./icono-maskable-512.png"
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  // Borra solo las copias antiguas de ESTA app (empiezan por "ingles-")
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves
        .filter((clave) => clave.startsWith("ingles-") && clave !== VERSION)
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
