const prefix = "tripbudget-static-";
const name = prefix + version;
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(name)
      .then((cache) =>
        cache.addAll(
          files.map(
            (path) =>
              new Request(path, { cache: "reload", credentials: "omit" }),
          ),
        ),
      ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Never cache OAuth callbacks, authorized requests, API responses or map tiles.
  if (
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.search ||
    req.headers.has("authorization")
  )
    return;
  const path = url.pathname === "/index.html" ? "/" : url.pathname;
  if (!files.includes(path)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name);
      if (path === "/") {
        try {
          const response = await fetch(req, {
            signal: AbortSignal.timeout(5000),
          });
          if (response.ok || response.status < 500) return response;
        } catch {}
      }
      return (await cache.match(path)) || fetch(req);
    })(),
  );
});
