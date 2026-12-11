// FilamentBox Lite v3.0.1 — cache offline
const CACHE = 'filamentbox-lite-3.0.1';
const FILES = ["./","edition.js","i18n.js","icon-180.png","icon-192.png","icon-512.png","index.html","local-api.js","manifest.webmanifest","prismatica/index.html","qr/index.html","scatole/index.html","solido/index.html","strati/index.html","tratto/index.html","vendor/bambu-colors.js","vendor/invoice-parser.js","vendor/pdfjs/pdf.min.js","vendor/pdfjs/pdf.worker.min.js","vendor/zxing-browser.min.js"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
