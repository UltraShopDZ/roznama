/* يفتح التطبيق دون اتصال، ويستقبل ما يُشارك إليه من تطبيقات الهاتف. لا يحفظ أي بيانات من Google. */
const V = 'rz-04dfd6cb56', SHARED = 'rz-shared', FONTS = 'rz-fonts';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('rz-') && ![V, SHARED, FONTS].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/share')) return e.respondWith(receive(r));
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate' && u.origin === location.origin) return e.respondWith(fetch(r).then(x => x.ok ? x : Promise.reject(x)).catch(() => caches.match('./')));
  if (/^https:\/\/fonts\.(googleapis|gstatic)\.com$/.test(u.origin)) return e.respondWith(caches.open(FONTS).then(async c => await c.match(r) || fetch(r).then(x => { if (x.ok) c.put(r, x.clone()); return x; })));
  if (u.origin === location.origin) e.respondWith(caches.match(r).then(x => x || fetch(r)));
});
async function receive(r) {
  try {
    const f = await r.formData(), files = f.getAll('images').filter(x => x && x.size && /^image\//.test(x.type)).slice(0, 10);
    await caches.delete(SHARED); const c = await caches.open(SHARED);
    await Promise.all(files.map((x, i) => c.put('file-' + i, new Response(x, { headers: { 'Content-Type': x.type } }))));
    const text = [...new Set(['title', 'text', 'url'].map(k => String(f.get(k) || '').trim()).filter(Boolean))].join('\n').slice(0, 8000);
    await c.put('info', new Response(JSON.stringify({ text, n: files.length })));
  } catch (e) { console.warn(e); }
  return Response.redirect('./?shared=1', 303);
}
