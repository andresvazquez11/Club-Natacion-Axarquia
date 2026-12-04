/* ── Efectos de navegación (compartidos con el cronómetro) ──
   · entrar(app, o): al tocar un botón o tarjeta, la pantalla nueva «sale» de ese punto (zoom suave, como en el Mac y el iPhone).
   · deslizarVolver({app, puede, volver, ajeno, margen, esperar}): arrastrar hacia la derecha mueve la pantalla con el dedo;
     al soltar pasado un tercio (o rápido) vuelve atrás; si no, regresa a su sitio. Se desactiva con «reducir movimiento». */
const EFECTOS = (() => {
  const sinMovimiento = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
  let tap = null;
  addEventListener('pointerdown', e => { tap = {x: e.clientX, y: e.clientY, t: Date.now(), el: e.target}; }, true);
  const ajenoPorDefecto = el => {   // ¿el dedo empezó en algo que ya usa el gesto horizontal?
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (/^(INPUT|TEXTAREA|SELECT|SVG|CANVAS)$/i.test(n.tagName) || n.isContentEditable) return true;
      const o = getComputedStyle(n).overflowX; if ((o === 'auto' || o === 'scroll') && n.scrollWidth > n.clientWidth + 2) return true;
    }
    return false;
  };
  function entrar(app, omitir) {
    const t = tap; tap = null;
    if (!app || !app.animate || sinMovimiento() || !t || Date.now() - t.t > 900) return;
    if (omitir && t.el && t.el.closest && t.el.closest(omitir)) return;
    const r = app.getBoundingClientRect(), ox = Math.max(0, Math.min(r.width, t.x - r.left)), oy = Math.max(0, Math.min(Math.max(r.height, 1), t.y - r.top));
    app.style.transformOrigin = ox + 'px ' + Math.min(oy, innerHeight) + 'px';
    app.animate([{opacity: 0, transform: 'scale(.86)'}, {opacity: 1, transform: 'scale(1)'}], {duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)'})
      .onfinish = () => { app.style.transformOrigin = ''; };
  }
  function entrarVolviendo(app) {
    if (!app || !app.animate || sinMovimiento()) return;
    app.animate([{opacity: .5, transform: 'translateX(-22%)'}, {opacity: 1, transform: 'translateX(0)'}], {duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)'});
  }
  function deslizarVolver(o) {
    const app = o.app, margen = o.margen || 0; let st = null;
    const limpiar = () => { app.style.transform = ''; app.style.boxShadow = ''; app.style.willChange = ''; };
    document.addEventListener('touchstart', e => {
      st = null; if (sinMovimiento() || e.touches.length !== 1) return;
      const t = e.touches[0]; if (t.clientX < margen) return;
      if ((o.ajeno || ajenoPorDefecto)(e.target) || !o.puede()) return;
      st = {x: t.clientX, y: t.clientY, t: Date.now(), drag: false, dx: 0};
    }, {passive: true});
    document.addEventListener('touchmove', e => {
      if (!st) return; const t = e.touches[0], dx = t.clientX - st.x, dy = Math.abs(t.clientY - st.y);
      if (!st.drag) {
        if (dy > 12 && dy > dx) { st = null; return; }
        if (dx > 14 && dx > dy * 1.5) { st.drag = true; st.dx0 = dx; tap = null; app.style.willChange = 'transform'; } else return;
      }
      e.preventDefault();
      st.dx = Math.max(0, dx - st.dx0);
      app.style.transform = 'translateX(' + st.dx + 'px)';
      app.style.boxShadow = '-14px 0 32px rgba(0,0,0,' + Math.max(0, .38 - st.dx / innerWidth * .3).toFixed(2) + ')';
    }, {passive: false});
    const fin = async e => {
      const s = st; st = null; if (!s || !s.drag) return;
      const w = innerWidth, vel = s.dx / Math.max(1, Date.now() - s.t);
      if (e.type !== 'touchcancel' && (s.dx > w * .33 || (vel > .6 && s.dx > 60))) {
        const sale = app.animate([{transform: 'translateX(' + s.dx + 'px)'}, {transform: 'translateX(' + w + 'px)'}], {duration: 170, easing: 'ease-in', fill: 'forwards'});
        await sale.finished.catch(() => {}); limpiar();
        const llega = o.esperar ? new Promise(r => { addEventListener('hashchange', r, {once: true}); setTimeout(r, 350); }) : null;
        o.volver(); if (llega) await llega;
        sale.cancel(); entrarVolviendo(app);
      } else {
        const a = app.animate([{transform: 'translateX(' + s.dx + 'px)'}, {transform: 'translateX(0)'}], {duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)'});
        limpiar(); a.onfinish = a.oncancel = limpiar;
      }
    };
    document.addEventListener('touchend', fin, {passive: true});
    document.addEventListener('touchcancel', fin, {passive: true});
  }
  return {entrar, entrarVolviendo, deslizarVolver};
})();
