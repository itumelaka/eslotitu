// eSlot service worker: cache shell sahaja. API & gambar sentiasa network-only.
const CACHE_NAME = "eslot-cache-v14";
const APP_SHELL_ASSETS = [
  "./",
  "./index.html",
  "./eslot.css?v=10",
  "./eslot.js?v=8",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./assets/eslot-header-logo.png?v=2",
  "assets/style.css?v=2.4.0-r31",
  "assets/theme.css?v=3",
  "assets/glass.css?v=3",
  "assets/dialog.js?v=3"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(APP_SHELL_ASSETS.map((asset) => cache.add(asset).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names
        .filter((name) => name.startsWith("eslot-cache-") && name !== CACHE_NAME)
        .map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.searchParams.has("action")) {
    event.respondWith(fetch(event.request));
    return;
  }
  event.respondWith(networkFirst(event.request, event.request.mode === "navigate" ? "./index.html" : null));
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    return (await cache.match(request)) ||
      (fallbackUrl ? await cache.match(fallbackUrl) : null) ||
      new Response("Offline", { status: 504, statusText: "Offline" });
  }
}
