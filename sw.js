/* Service worker del club.
   1) Avisos (notificaciones push): los recibe y los muestra aunque la web esté cerrada. Cada aviso trae su texto (cifrado: solo este móvil
      lo lee), la dirección a abrir y una etiqueta. No guarda nada de las familias.
   2) Modo sin conexión: la página y los datos (directo, rankings, historial, carreras…) se piden siempre al servidor (así las mejoras se ven
      enseguida) y se guardan en el móvil; si no hay cobertura (o tarda más de unos segundos), se enseña lo último guardado. */
const CACHE = 'cna-datos-v1';
const DATOS = /\/(lecturas|directo|parciales|historial|ranking|comparar|clasif_clubes|sitio)\.json$|\/carreras\/[^/]+\.json$|\/cronometro\/rankings\.json$|\/panel\/[^/]+\.json$|\/ics\/[^/]+\.ics$/;
const ESTATICOS = /\/(img\/[^/]+|icono-\d+\.png|logo_cna\.png|manifest\.webmanifest)$/;
const ESPERA_PAGINA = 9000, ESPERA_DATOS = 12000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const clave = url => { const u = new URL(url); return new Request(u.origin + u.pathname); };   // sin ?t=… : la misma copia para todas las versiones
function conEspera(p, ms) { return Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('espera')), ms))]); }
async function redPrimero(req, k, ms, opciones) {
  const c = await caches.open(CACHE);
  const red = fetch(req.url, opciones);
  // la copia guardada se actualiza SIEMPRE que la red conteste, aunque tarde más que la espera: antes, con mala cobertura, la respuesta lenta se tiraba y el móvil
  // se quedaba para siempre con una copia vieja (el directo enseñaba la competición de hace horas)
  red.then(r => { if (r && r.ok) c.put(k, r.clone()).catch(() => { /* sin espacio: se sigue sin guardar */ }); }, () => {});
  try {
    return await conEspera(red.then(r => r.clone()), ms);
  } catch (x) {
    const m = await c.match(k);
    if (m) return m;
    return red;
  }
}
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(redPrimero(req, clave(req.url), ESPERA_PAGINA, {cache: 'no-cache', credentials: 'same-origin', redirect: 'follow'}));
  } else if (DATOS.test(u.pathname)) {
    e.respondWith(redPrimero(req, clave(req.url), ESPERA_DATOS, {cache: 'no-cache'}));
  } else if (ESTATICOS.test(u.pathname)) {
    e.respondWith((async () => { const c = await caches.open(CACHE), m = await c.match(clave(req.url)); if (m) return m; const r = await fetch(req); if (r.ok) c.put(clave(req.url), r.clone()).catch(() => {}); return r; })());
  }
});

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let d = {titulo: 'C.N. Axarquía', cuerpo: 'Aviso de prueba: ¡funciona! Así te avisaremos cuando nade tu hijo o hija.', url: 'club.html'};
    try { if (e.data) Object.assign(d, e.data.json()); } catch (x) { /* sin texto propio: se usa el de prueba */ }
    await self.registration.showNotification(d.titulo, {
      body: d.cuerpo, icon: 'icono-192.png', tag: d.tag || 'cna', data: {url: d.url},
    });
  })());
});

// Al tocar el aviso: si la web está abierta, se pone delante y la propia página va a esa dirección (la competición o el resultado);
// si no estaba abierta, se abre directamente en ella.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || 'club.html', self.registration.scope).href;
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    const c = abiertas.find(x => 'focus' in x);
    if (c) { try { await c.focus(); } catch (x) { /* nada */ } c.postMessage({tipo: 'ir', url}); return; }
    await self.clients.openWindow(url);
  })());
});
