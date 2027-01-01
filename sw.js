const VERSION = "menus-mobile-v12";
const RACINE = new URL("./", self.registration.scope).href;
const ASSETS = [
  "./",
  "index.html",
  "app.js",
  "style.css",
  "manifest.webmanifest",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

function url(relatif) {
  return new URL(relatif, RACINE).href;
}

self.addEventListener("install", (evenement) => {
  evenement.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      await Promise.all(
        ASSETS.map(async (actif) => {
          try {
            await cache.add(url(actif));
          } catch (erreur) {
            /* un actif manquant ne doit pas empêcher l'installation */
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    (async () => {
      const cles = await caches.keys();
      await Promise.all(cles.filter((cle) => cle !== VERSION).map((cle) => caches.delete(cle)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (evenement) => {
  if (evenement.request.method !== "GET") return;
  const adresse = new URL(evenement.request.url);
  if (adresse.origin !== self.location.origin) return;
  const estDonnees = adresse.pathname.endsWith("/data/menus.enc.json");

  evenement.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      try {
        const reponse = await fetch(evenement.request);
        if (reponse && reponse.ok) {
          const cle = estDonnees ? url("data/menus.enc.json") : evenement.request;
          await cache.put(cle, reponse.clone());
        }
        return reponse;
      } catch (erreur) {
        let reponseCache;
        if (estDonnees) {
          reponseCache = await cache.match(url("data/menus.enc.json"));
        } else {
          reponseCache = await cache.match(evenement.request, { ignoreSearch: true });
        }
        if (!reponseCache && evenement.request.mode === "navigate") {
          reponseCache = await cache.match(url("index.html"));
        }
        if (reponseCache) return reponseCache;
        return new Response("Hors ligne", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    })(),
  );
});
