/*
 * Paso único de la versión antigua de la PWA (se actualizaba sola, sin aviso)
 * a la que avisa con «¡Hay una versión nueva!».
 *
 * La página antigua no sabe enseñar el aviso, así que el service worker nuevo
 * se quedaría «en espera» hasta que se cerrara la app del todo, y recargar no
 * basta. Si al instalarse ve restos de la versión antigua (el registerSW.js
 * que solo ella guardaba), se activa solo y recarga las ventanas abiertas.
 * Después de eso ya no queda registerSW.js y las actualizaciones van con aviso.
 *
 * Lo carga sw.js con importScripts (ver workbox.importScripts en vite.config.ts).
 */
let migrating = false;

async function comesFromOldVersion() {
  for (const name of await caches.keys()) {
    const requests = await (await caches.open(name)).keys();
    if (requests.some((r) => new URL(r.url).pathname === "/registerSW.js")) return true;
  }
  return false;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    comesFromOldVersion().then((old) => {
      if (!old) return;
      migrating = true;
      return self.skipWaiting();
    }),
  );
});

self.addEventListener("activate", (event) => {
  if (!migrating) return;
  const claimed = self.clients.claim();
  event.waitUntil(claimed);
  // La recarga va FUERA de waitUntil: la petición de la página recargada no se
  // atiende hasta que termina la activación, así que esperarla dentro la
  // bloquearía para siempre.
  claimed
    .then(() => new Promise((resolve) => setTimeout(resolve, 100)))
    .then(() => self.clients.matchAll({ type: "window" }))
    .then((windows) => windows.forEach((w) => w.navigate(w.url).catch(() => {})));
});
