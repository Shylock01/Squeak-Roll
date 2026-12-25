// Keeps a copy of the game so that it opens without a connection. Fresh files are fetched first; the copy is the fallback.
const NAME = 'squeak-roll-1.5.14', FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'js/atlas.js', 'js/audio.js', 'js/course.js', 'js/drawn-bedroom.js', 'js/drums.js', 'js/gates.js', 'js/gfx.js', 'js/hazards.js', 'js/ink.js', 'js/kit.js', 'js/levels.js', 'js/levels/bedroom-1.js', 'js/levels/bedroom-10.js', 'js/levels/bedroom-2.js', 'js/levels/bedroom-3.js', 'js/levels/bedroom-4.js', 'js/levels/bedroom-5.js', 'js/levels/bedroom-6.js', 'js/levels/bedroom-7.js', 'js/levels/bedroom-8.js', 'js/levels/bedroom-9.js', 'js/main.js', 'js/mats.js', 'js/maze.js', 'js/mouse.js', 'js/props.js', 'js/props2.js', 'js/roam.js', 'js/roamsim.js', 'js/sim.js', 'js/ui.js', 'js/version.js', 'js/wardrobe.js', 'js/world.js'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('squeak-roll-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const own = new URL(e.request.url).origin === location.origin; // our own files: always check for a newer version
  e.respondWith((own ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request)).then((r) => { if (r.ok || r.type === 'opaque') { const copy = r.clone(); e.waitUntil(caches.open(NAME).then((c) => c.put(e.request, copy))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || Response.error())));
});
