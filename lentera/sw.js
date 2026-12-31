// Menyimpan semua berkas game supaya halaman web tetap bisa dibuka tanpa internet setelah kunjungan pertama.
const CACHE = 'jejak-lentera', FILES = ['./', 'style.css', 'manifest.json', 'icon.png', 'src/skills.js', 'src/data.js', 'src/game.js', 'src/map.js', 'src/battle.js', 'src/art.js', 'src/sprites.js', 'src/rig.js', 'src/scene.js', 'src/main.js', 'fonts/pixelify-sans-latin-400-normal.woff2', 'fonts/pixelify-sans-latin-700-normal.woff2', 'fonts/nunito-latin-700-normal.woff2', 'fonts/nunito-latin-800-normal.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
// Jaringan dulu supaya selalu versi terbaru; simpanan dipakai saat jaringan tidak ada atau lebih dari 3 detik.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  const fresh = fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; });
  const slow = new Promise(ok => setTimeout(ok, 3000)).then(saved).then(r => r || fresh);
  e.respondWith(Promise.race([fresh, slow]).catch(async () => (await saved()) || Response.error()));
});
