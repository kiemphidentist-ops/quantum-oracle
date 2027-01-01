// Service worker: lưu vỏ app để mở được khi offline; dữ liệu API luôn lấy mới.
// data/long_model.json luôn lấy mạng trước, không phục vụ bản cũ khi còn mạng.
// Vỏ app dùng cache: 'no-cache' để GitHub Pages không giữ bản cũ 10 phút.
const C = 'qo-v24-02', SHELL = ['./', 'index.html', 'app.css', 'data/long_model.json', 'js/long-core.js', 'js/long-ui.js', 'js/banana-ui.js', 'data/banana_breakout.json', 'manifest.webmanifest', 'icon.svg', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  const model = u.pathname.endsWith('/data/long_model.json') || u.pathname.endsWith('data/long_model.json') || u.pathname.endsWith('data/banana_breakout.json') || u.pathname.endsWith('data/qualified_signals.json');
  if (model) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }).then(r => {
      const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r;
    }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.openWindow('./index.html')); });
