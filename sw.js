const C = 'kiarra-9';
const FILES = ['./', 'index.html', 'styles.css', 'logic.js', 'app.js', 'manifest.json', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
// network first so updates arrive; cache when offline
self.addEventListener('fetch', e => e.respondWith(fetch(e.request).then(r => {
  if (r.ok && e.request.method === 'GET') { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
  return r;
}).catch(() => caches.match(e.request))));
