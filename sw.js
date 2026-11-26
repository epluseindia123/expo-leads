// Offline cache. Bump VERSION whenever you change index.html.
const VERSION = 'expo-lead-v2';
const OCR_CACHE = 'expo-ocr-v7';   // card-reader engine files (large, rarely change)
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png',
               './ocr/tesseract.min.js', './ocr/worker.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== OCR_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // never touch Google Sheet calls
  if (url.pathname.includes('/ocr/') && !/\.min\.js$/.test(url.pathname)) {
    // big OCR files: cache-first (downloaded once, then always offline)
    e.respondWith(caches.open(OCR_CACHE).then(c => c.match(e.request).then(hit => hit ||
      fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  e.respondWith(
    fetch(e.request).then(res => {               // network first, so app updates arrive
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
