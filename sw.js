const CACHE_NAME = "bookwords-pwa-v35";
const VOICE = "./vendor/flite.wasm";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./theme-night.css",
  "./cards.css",
  "./art-vocabulary.js",
  "./card-art.js",
  "./speech.js",
  "./speech-worker.js",
  "./assets/life.webp",
  "./assets/study.webp",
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
    caches.open(CACHE_NAME).then(cache => Promise.all([
      cache.addAll(APP_SHELL.map(url => new Request(url, {cache:"reload"}))),
      // A failed optional voice download must not prevent installation of the dictionary.
      cache.add(VOICE).catch(() => {})
    ]))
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

  if (requestUrl.href === new URL(VOICE, self.registration.scope).href) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache => {
      const saved = await cache.match(VOICE);
      if (saved) return saved;
      const response = await fetch(event.request);
      if (response.ok) await cache.put(VOICE, response.clone()).catch(() => {});
      return response;
    }));
    return;
  }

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
