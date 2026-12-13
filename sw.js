const CACHE_NAME = "bookwords-pwa-v34";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./theme-night.css",
  "./cards.css",
  "./card-art.js",
  "./assets/mind.webp",
  "./assets/story.webp",
  "./assets/money.webp",
  "./assets/detail.webp",
  "./ambience.js",
  "./vendor/three.min.js",
  "./vendor/supabase.js",
  "./pairs.css",
  "./pairs.js",
  "./assets/onest-latin.woff2",
  "./assets/onest-cyrillic.woff2",
  "./assets/atlas.webp",
  "./assets/scenes.webp",
  "./assets/reading.webp",
  "./script.js",
  "./sync-engine.js",
  "./context-lesson.js",
  "./book-covers.js",
  "./assets/covers/9780345472328.jpg",
  "./assets/covers/9780547928227.jpg",
  "./assets/covers/9780857197689.jpg",
  "./version.json",
  "./manifest.webmanifest",
  "./icons/bookwords-icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: "reload" })))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("bookwords-pwa-") && key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  const isSameOrigin = requestUrl.origin === self.location.origin;

  if (!isSameOrigin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request, { cache: "reload" })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy)));
          }
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    fetch(event.request, { cache: "reload" })
      .then((response) => {
        const copy = response.clone();
        if (response.ok) {
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.open(CACHE_NAME).then((cache) => cache.match(event.request, {ignoreSearch:true})).then((cached) => {
          if (cached) return cached;
          if (event.request.mode === "navigate") return caches.match("./index.html");
          return Response.error();
        })
      )
  );
});
