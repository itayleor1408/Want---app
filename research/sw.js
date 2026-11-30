const C = 'research-v1-__BUILD__', FILES = ['./', 'index.html', 'tokens.css', 'app.css', 'core.js', 'fmt.js', 'conn.js', 'ui1.js', 'ui2.js', 'main.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); self.skipWaiting() });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('research-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())) });
/* Network first so a new version shows at once; the saved copy when offline. Only this app's own files: nothing from other sites is cached. */
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => { const c = await caches.open(C); try { const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 4000); const res = await fetch(r, { cache: 'no-cache', signal: ctl.signal }); clearTimeout(to); if (res.ok) c.put(r, res.clone()); return res } catch (err) { return (await c.match(r, { ignoreSearch: true })) || (await c.match('./')) || Response.error() } })());
});
