/* Bella Luna Pizza — service worker (cache shell + assets del origen) */
const CACHE = "bella-luna-v236";

const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/style.css",
  "./js/main.js",
  "./js/pageTurn.js",
  "./js/game.js",
  "./js/ending.js",
  "./js/herald.js",
  "./js/endingText.js",
  "./js/devPreview.js",
  "./js/devMenu.js",
  "./js/devPizza.js",
  "./js/devJumpscare.js",
  "./js/rules.js",
  "./js/audio.js",
  "./js/coffee.js",
  "./js/registerTiming.js",
  "./js/orderVoice.js",
  "./js/jumpscareTiming.js",
  "./js/specterScream.js",
  "./js/renderer.js",
  "./js/menu/MenuScene.js",
  "./js/menu/exterior.js",
  "./js/menu/woodland.js",
  "./js/render/instances.js",
  "./js/render/figure.js",
  "./js/render/weather.js",
  "./js/render/quality.js",
  "./js/render/Renderer.js",
  "./js/render/lights.js",
  "./js/render/materials.js",
  "./js/render/roomSurface.js",
  "./js/render/mesh.js",
  "./js/render/texUtils.js",
  "./js/render/systems/frameUpdate.js",
  ...[
    "index", "chair", "clock", "counter", "counterShadow", "customer", "customerModels", "door", "dust", "embers", "freezer",
    "expressions", "jumpscare", "specter", "specterHands", "velkhareth", "velkharethShadow", "velkharethPassage", "kitchenProps", "lamp", "menu", "neon", "oven", "pizzaBoxes", "plant",
    "portrait", "poster", "rain", "rug", "shell", "stains", "table", "tables", "walk", "window",
  ].map(name => `./js/render/entities/${name}.js`),
  "./vendor/simplex-noise.js",
  "./vendor/three.module.js",
  ...["nurse", "courier", "headphones", "couple", "suit", "braids", "hood", "apron", "pearls", "tourist"]
    .flatMap(id => ["", "-hi", "-hello", "-evening", "-how"].map(suffix =>
      `./assets/audio/greetings/${id}${suffix}.mp3`)),
  "./assets/audio/scream.wav",
  "./assets/audio/velkhareth.mp3",
  "./assets/audio/velkhareth-shadow.mp3",
  "./assets/audio/counter-growl.mp3",
  "./assets/audio/counter-laugh.mp3",
  "./assets/audio/sip.wav",
  "./assets/audio/espresso.mp3",
  "./assets/audio/rain.mp3",
  "./assets/audio/wind.mp3",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/favicon-32.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      // Las fichas, el juego y los modelos deben pertenecer a la misma versión.
      const fresh = url => new Request(url, { cache: "reload" });
      await cache.addAll(PRECACHE.filter(url => !url.endsWith(".png")).map(fresh));
      const icons = PRECACHE.filter(url => url.endsWith(".png"));
      await Promise.all(icons.map(url => cache.add(fresh(url)).catch(() => null)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith("bella-luna-") && k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      const dev = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.hostname.endsWith(".local");
      const page = req.mode === "navigate" || url.pathname.endsWith(".html");
      // El precache se renueva al cambiar CACHE. Evitar una descarga por módulo en cada visita.
      if (cached && !page && !dev) return cached;
      try {
        const response = dev || page ? await fetch(req, { cache: "no-cache" }) : await fetch(req);
        if (response.ok) await cache.put(req, response.clone()).catch(() => {});
        return response;
      } catch (error) {
        if (cached) return cached;
        throw error;
      }
    })
  );
});
