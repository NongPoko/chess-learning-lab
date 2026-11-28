/* Service worker template. vite.config.ts fills in the version and file list below at build time and emits it as /sw.js. */
const VERSION = 'c2fb5d89dc5d';
const PRECACHE = ["/chess-learning-lab/","/chess-learning-lab/apple-touch-icon.png","/chess-learning-lab/assets/BoardSetup-DWHz7NVj.js","/chess-learning-lab/assets/MatchHistory-rTRugvt5.js","/chess-learning-lab/assets/OpeningTrainer-Dvrbi8K3.js","/chess-learning-lab/assets/book-Db2IZ6S0.js","/chess-learning-lab/assets/index-D_AdV43Y.js","/chess-learning-lab/assets/index-TsEjIbEW.css","/chess-learning-lab/assets/openings-CJ6Gj-o9.js","/chess-learning-lab/engine/LICENSE.txt","/chess-learning-lab/engine/SOURCE.txt","/chess-learning-lab/engine/stockfish-19-lite-single.js","/chess-learning-lab/engine/stockfish-19-lite-single.wasm","/chess-learning-lab/engine/stockfish-19-lite.js","/chess-learning-lab/engine/stockfish-19-lite.wasm","/chess-learning-lab/favicon.svg","/chess-learning-lab/icon-192.png","/chess-learning-lab/icon-512.png","/chess-learning-lab/icon-maskable-512.png","/chess-learning-lab/manifest.webmanifest"];
// The app's base path: '/' locally, '/chess-learning-lab/' on GitHub Pages.
const BASE = '/chess-learning-lab/';
const CACHE = `chess-lab-${VERSION}`;
const FONT_CACHE = 'chess-lab-fonts';

// Install: download the whole app (pages, code, both engine builds, icons) so it runs with no connection.
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

// Activate: drop caches from older versions and take control of open pages straight away.
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('chess-lab-') && key !== CACHE && key !== FONT_CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

// Cross-origin isolation lets the multi-threaded engine use SharedArrayBuffer. Adding the headers here makes it work
// even on static hosts that cannot set response headers (the page reloads once after the worker first takes over).
function isolate(response) {
  if (!response || response.type === 'opaque' || response.status === 0) return response;
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// Built files are served with "Vary: Origin", and module imports send an Origin header while the precache did not,
// so lookups ignore Vary; every cached URL has exactly one body per app version anyway.
const LOOKUP = { ignoreSearch: true, ignoreVary: true };

async function fromNetworkThenCache(request, cacheKey) {
  try {
    const response = await fetch(request);
    if (response.ok) (await caches.open(CACHE)).put(cacheKey ?? request, response.clone());
    return response;
  } catch {
    return (await caches.match(cacheKey ?? request, LOOKUP)) ?? Response.error();
  }
}

async function fromCacheThenNetwork(request) {
  return (await caches.match(request, LOOKUP)) ?? fromNetworkThenCache(request);
}

// Fonts: serve the saved copy instantly and refresh it in the background.
async function font(request) {
  const cache = await caches.open(FONT_CACHE);
  const saved = await cache.match(request);
  const fresh = fetch(request).then(response => { if (response.ok) cache.put(request, response.clone()); return response; }).catch(() => saved);
  return saved ?? fresh;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    // Pages: try the network first so updates arrive, fall back to the saved app when offline.
    if (request.mode === 'navigate') event.respondWith(fromNetworkThenCache(request, BASE).then(isolate));
    // Code, engine and icons have fixed content per version, so the saved copy is always right.
    else event.respondWith(fromCacheThenNetwork(request).then(isolate));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') event.respondWith(font(request));
});
