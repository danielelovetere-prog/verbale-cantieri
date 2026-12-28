// Fa funzionare l'app anche senza rete. A ogni modifica dei file: aumentare VERSIONE.
const VERSIONE = 'sopralluoghi-v10';
const FILE = ['./', 'index.html', 'app.css', 'exif.js', 'documenti.js', 'app.js', 'manifest.webmanifest',
  'img/logo-dlv.jpg', 'img/logo-nd.jpg', 'img/casa.png', 'img/icona-180.png', 'img/icona-192.png', 'img/icona-512.png',
  'pdfjs/pdf.min.mjs', 'pdfjs/pdf.worker.min.mjs'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSIONE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('sopralluoghi-') && n !== VERSIONE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSIONE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
