// يانع service worker: app shell offline + cached static assets.
// Never caches Supabase or any other cross-origin request (user data stays live).
const VERSION = 'v4';
const SHELL = `adult-self-shell-${VERSION}`;
const ASSETS = `adult-self-assets-${VERSION}`;
// A missing file can be answered with the HTML page: never store that as a script or style.
const isRealFile = res => res.ok && !(res.headers.get('content-type') || '').includes('text/html');
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    await shell.addAll(['/', '/manifest.webmanifest', '/favicon.svg']);
    // precache the hashed JS/CSS the current index.html points to, so the app opens offline
    const html = await (await shell.match('/')).text();
    const urls = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]);
    const assets = await caches.open(ASSETS);
    await Promise.all(urls.map(async u => { const res = await fetch(u, {cache: 'no-cache'}); if (isRealFile(res)) await assets.put(u, res); }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => ![SHELL, ASSETS].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(SHELL).then(c => c.put('/', copy)); } return res; }).catch(() => caches.match('/')));
    return;
  }
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/favicon.svg') {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { if (isRealFile(res)) { const copy = res.clone(); caches.open(ASSETS).then(c => c.put(req, copy)); } return res; })));
  }
});
