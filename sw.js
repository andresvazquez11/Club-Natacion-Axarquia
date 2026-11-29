/* Service worker del club: recibe los avisos (notificaciones push) y los muestra aunque la web esté cerrada.
   Cada aviso trae su texto (cifrado: solo este móvil lo lee), la dirección a abrir y una etiqueta. Sin texto, muestra uno de prueba.
   No guarda nada de las familias: solo reacciona a los avisos que llegan a este móvil.
   Además, en la app instalada pide siempre la página al servidor (sin usar la copia guardada del móvil), para que las mejoras de la web
   se vean enseguida (en iPhone, la app instalada guardaba la versión antigua). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  // solo las páginas (no los datos ni las imágenes); si no hay conexión, se deja el comportamiento normal del móvil
  if (e.request.mode === 'navigate' && e.request.method === 'GET') {
    e.respondWith(fetch(e.request.url, {cache: 'no-cache', credentials: 'same-origin', redirect: 'follow'}).catch(() => fetch(e.request)));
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
// si no estaba abierta, se abre directamente en ella. (Antes solo se ponía delante y se quedaba donde estaba.)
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
