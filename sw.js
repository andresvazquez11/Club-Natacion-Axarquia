/* Service worker del club: recibe los avisos (notificaciones push) y los muestra aunque la web esté cerrada.
   Prototipo: el aviso de prueba lleva un texto fijo. Más adelante, cada aviso pedirá su texto al intermediario (cna-directo).
   No guarda nada de las familias: solo reacciona a los avisos que llegan a este móvil. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let d = {titulo: 'C.N. Axarquía', cuerpo: 'Aviso de prueba: ¡funciona! Así te avisaremos cuando nade tu hijo o hija.', url: 'club.html'};
    try { if (e.data) Object.assign(d, e.data.json()); } catch (x) { /* sin texto propio: se usa el de prueba */ }
    await self.registration.showNotification(d.titulo, {
      body: d.cuerpo, icon: 'icono-192.png', tag: d.tag || 'cna', data: {url: d.url},
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || 'club.html', self.registration.scope).href;
  e.waitUntil((async () => {
    const todas = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    for (const c of todas) { if ('focus' in c) { await c.focus(); if ('navigate' in c) await c.navigate(url); return; } }
    await self.clients.openWindow(url);
  })());
});
