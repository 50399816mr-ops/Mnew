// عامل الخدمة: يعمل التطبيق دون إنترنت بعد أول فتح
const CACHE = 'ml-pos-v17';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon.svg', './xlsx.full.min.js', './access-reader.min.js',
  './src/main.js', './src/core.bundle.js', './src/shared/bridge.js', './src/shared/clear-x.js',
  './src/data/excel-repository.js', './src/data/merge.js', './src/data/shared-file.js',
  './src/features/suppliers/supply-lock.js', './src/features/documents/documents-ui.js',
  './src/styles/base.css', './src/styles/screens.css', './src/styles/printing.css',
  './src/styles/shell-settings.css', './src/styles/documents.css'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(a => c.add(a).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok && new URL(e.request.url).origin === location.origin) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
