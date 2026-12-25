// Works offline. The network is tried first so students always get the newest version; the saved copy is the fallback.
// Raise VERSION with every release, and add new files to FILES.
const VERSION = 'iut-tracker-13';
const FILES = ['./', 'privacy.html', 'terms.html', 'style.css', 'manifest.webmanifest', 'fonts/hanken-grotesk.woff2', 'img/iut.png', 'icons/32.png', 'icons/180.png', 'icons/192.png', 'icons/512.png',
  'img/campus.webp', 'img/campus-tall.webp',
  ...['main', 'app', 'calc', 'calendar', 'catalog', 'store', 'share', 'theme', 'records', 'ui', 'cloud', 'merge', 'move', 'install', 'views/today', 'views/courses', 'views/course', 'views/edit', 'views/setup', 'views/cgpa', 'views/calendar', 'views/leave', 'views/routine', 'views/tasks', 'views/rules', 'views/section', 'views/catchup', 'views/report', 'views/records', 'views/settings'].map(f => `src/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('iut-tracker-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url); if (url.origin !== location.origin || e.request.method !== 'GET') return;
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  if (/\.(webp|png|woff2|jpg)$/.test(url.pathname)) { e.respondWith(saved().then(hit => hit || fetch(e.request))); return; }
  // Code: a short wait for the network, then the saved copy, so a weak signal does not hold the page up.
  e.respondWith((async () => {
    const hit = await saved(); if (!hit) return fetch(e.request);
    return new Promise(done => { const t = setTimeout(() => done(hit), 2500); fetch(e.request).then(r => { clearTimeout(t); done(r.ok ? r : hit); }, () => { clearTimeout(t); done(hit); }); });
  })());
});
