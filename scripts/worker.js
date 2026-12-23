// Build injects the shared library and current asset map.
const coreName = "wildready-core-" + VERSION;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(coreName);
      await cache.addAll(
        CORE.map((path) => new Request(path, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith("wildready-core-") && name !== coreName)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== location.origin ||
    url.searchParams.has("__wildready_download")
  )
    return;
  event.respondWith(
    (async () => {
      const key = url.pathname;
      const core = await caches.open(coreName);
      const lookup = async (id) => {
        if (!id) return;
        const bundle = await libraryEntry(id).catch(() => null);
        if (bundle?.version !== VERSION) return;
        const blob = bundle.files?.[key];
        if (blob)
          return new Response(blob, { headers: { "Content-Type": blob.type } });
      };
      if (CORE.includes(key)) {
        const hit = await core.match(key);
        if (hit) return hit;
      }
      if (Object.hasOwn(OWNERS, key)) {
        for (const id of OWNERS[key]) {
          const response = await lookup(id);
          if (response) return response;
        }
      }
      try {
        return await fetch(request);
      } catch (error) {
        const backup = await lookup("@shell");
        if (backup) return backup;
        if (request.mode === "navigate") {
          const shell = await libraryEntry("@shell").catch(() => null);
          const page = shell?.files?.["/offline/"];
          if (page)
            return new Response(page, {
              headers: { "Content-Type": page.type },
            });
          return (await core.match("/offline/")) || Response.error();
        }
        throw error;
      }
    })(),
  );
});
