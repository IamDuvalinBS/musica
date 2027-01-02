// Guarda la app para que abra sin internet (primero la red, si falla la copia)
const C = 'mambo-51';
const BASE = ['./', 'app', 'style.css', 'inicio.js', 'menu.js', 'misiones.js', 'juegos.js', 'ajustes.js', 'descargas.js', 'app.js', 'extras.js', 'tarantula.js', 'portadas.js', 'qr.js', 'comparte.js', 'mp4.js', 'logo.png', 'logo-diamante.png',
  ...['app', 'auth', 'firestore'].map(n => `https://www.gstatic.com/firebasejs/10.12.2/firebase-${n}-compat.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => Promise.allSettled(BASE.map(u => c.add(u)))).then(() => skipWaiting())));
// Borra las copias de versiones anteriores, que se quedaban ocupando espacio
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(l => Promise.all(l.filter(n => n === 'api' || n === 'api2' || /^mambo-\d+$/.test(n) && n !== C).map(n => caches.delete(n))))
  .then(() => clients.claim())));

// Portadas: se usan las guardadas y solo quedan las 200 más recientes
async function portada(e) {
  const c = await caches.open('portadas');
  const ya = await c.match(e.request) || await caches.match(e.request.url); // también las de tus descargas
  if (ya) return ya;
  const r = await fetch(e.request);
  if (r.ok || r.type === 'opaque') e.waitUntil(c.put(e.request, r.clone()).then(async () => {
    const l = await c.keys();
    await Promise.all(l.slice(0, Math.max(0, l.length - 200)).map(k => c.delete(k)));
  }).catch(() => {}));
  return r;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const propio = u.origin === location.origin && !u.pathname.startsWith('/api/');
  if (e.request.method !== 'GET' || !(propio || /(ytimg|gstatic|googleapis|googleusercontent|dzcdn)\.(com|net)$/.test(u.hostname) && !/^(firestore|identitytoolkit|securetoken)/.test(u.hostname))) return;
  if (/(ytimg|googleusercontent|dzcdn)\.(com|net)$/.test(u.hostname)) return e.respondWith(portada(e).catch(() => Response.error()));
  // Las librerías de Firebase y las letras de Google no cambian: salen de la copia sin esperar a la red
  const fija = u.hostname === 'fonts.gstatic.com' || u.pathname.startsWith('/firebasejs/');
  const deRed = () => fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') { const copia = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, copia))); }
    return r;
  });
  if (fija) return e.respondWith(caches.match(e.request).then(ya => ya || deRed()));
  e.respondWith(deRed().catch(async () => (await caches.match(e.request)) || Response.error()));
});
