const version = "tentei-1",
  root = self.registration.scope,
  prefix = "tentei-";
const files = [
  "./",
  "index.html",
  "style.css",
  "brush.ttf",
  "boot.js",
  "visual.mjs",
  "lessons.mjs",
  "puzzles.mjs",
  "game.mjs",
  "coach.mjs",
  "book.mjs",
  "night.webp",
  "manifest.json",
  "icon-32.png",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png",
  ...Array.from({ length: 6 }, (_, i) => "scene" + (i + 1) + ".webp"),
  "engine-host.js",
  "engine/yaneuraou.k-p.js",
  "engine/yaneuraou.k-p.worker.js",
  "engine/yaneuraou.k-p.wasm",
  "rules.mjs",
  "shogi.mjs",
  "ai.mjs",
  "usi.mjs",
  "fallback.mjs",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(files))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (let k of await caches.keys())
        if (k.startsWith(prefix) && k !== version) await caches.delete(k);
      await clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  let req = e.request;
  if (req.method !== "GET" || !req.url.startsWith(root)) return;
  e.respondWith(
    (async () => {
      let c = await caches.open(version),
        r = (await c.match(req, { ignoreSearch: true })) || (await fetch(req));
      let h = new Headers(r.headers);
      h.set("Cross-Origin-Embedder-Policy", "require-corp");
      h.set("Cross-Origin-Opener-Policy", "same-origin");
      return new Response(r.body, {
        status: r.status,
        statusText: r.statusText,
        headers: h,
      });
    })(),
  );
});
