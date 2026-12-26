/* يفتح التطبيق دون اتصال، ويستقبل ما يُشارك إليه من تطبيقات الهاتف، ويعرض التنبيهات. */
const V = 'rz-a96888887b', SHARED = 'rz-shared', FONTS = 'rz-fonts', PUSH = 'rz-push';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('rz-') && ![V, SHARED, FONTS, PUSH].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/share')) return e.respondWith(receive(r));
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate' && u.origin === location.origin) return e.respondWith(page(r));
  if (/^https:\/\/fonts\.(googleapis|gstatic)\.com$/.test(u.origin)) return e.respondWith(caches.open(FONTS).then(async c => await c.match(r) || fetch(r).then(x => { if (x.ok) c.put(r, x.clone()); return x; })));
  if (u.origin === location.origin) e.respondWith(caches.match(r).then(x => x || fetch(r)));
});
/* الإشارة تصل فارغة، فنجلب نص التنبيه من خادم صاحب التطبيق نفسه ولا يمر على خدمة التنبيهات */
self.addEventListener('push', e => e.waitUntil(notify()));
async function notify() {
  let list = null;
  for (let i = 0; i < 3 && !list; i++) {
    try {
      const l = await (await (await caches.open(PUSH)).match('link')).json();
      const t = await (await fetch('https://script.google.com/macros/s/' + l.id + '/exec', { method: 'POST', credentials: 'omit', body: JSON.stringify({ k: l.key, a: 'due', x: { ep: l.ep } }) })).text();
      if (t[0] === '+') list = JSON.parse(t.slice(1)).list; else if (t[0] === '-') break;
    } catch (err) { await new Promise(r => setTimeout(r, 2000)); }
  }
  list = list || [{ id: '', title: 'رزنامة', body: 'لديك تنبيه عن نشاط قريب. افتح التطبيق لتراه.' }];
  await Promise.all(list.map(n => self.registration.showNotification(n.title, { body: n.body, tag: n.tag || n.id || 'rz', renotify: true, icon: 'icon-192.png', lang: 'ar', dir: 'rtl', data: { id: n.id } })));
}
self.addEventListener('notificationclick', e => {
  const id = (e.notification.data || {}).id || '';
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.length ? l[0].focus().then(c => c.postMessage({ open: id })) : clients.openWindow(id ? './?e=' + encodeURIComponent(id) : './')));
});
/* نسخة الشبكة إن وصلت بسرعة، وإلا فالمحفوظة فورا */
async function page(r) {
  const had = await caches.match('./'), net = fetch(r).then(x => x.ok ? x : Promise.reject(x));
  if (!had) return net;
  return Promise.race([net.catch(() => had), new Promise(ok => setTimeout(() => ok(had), 1200))]);
}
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
