/* Gráficos del panel que cobran vida al verse: la línea se dibuja con un destello de luz en la punta, las barras crecen desde su base
   y los puntos aparecen de izquierda a derecha. Una sola vez por gráfico dibujado; quieto con «reducir movimiento».
   Las animaciones no dejan nada puesto: al acabar, el gráfico es exactamente el que dibujó panel.js. */
const VIVO = (() => {
  const puede = () => 'IntersectionObserver' in window && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const SUAVE = 'cubic-bezier(.2,.8,.2,1)', NS = 'http://www.w3.org/2000/svg', FILAS = '.p-gen i,.p-barra summary i,.p-suma i,.p-via > i,.p-via > u,.p-nado > i';
  const invisible = e => /^(transparent|none)$/.test(e.getAttribute('fill') || '') && !e.getAttribute('stroke');
  const crece = (e, eje, t0) => { e.style.transformBox = 'fill-box'; e.style.transformOrigin = eje === 'Y' ? '50% 100%' : '0 50%'; e.animate([{transform: `scale${eje}(0)`}, {transform: `scale${eje}(1)`}], {duration: 650, delay: t0, easing: SUAVE, fill: 'backwards'}); };
  const aparece = (e, t0, ms = 400) => e.animate([{opacity: 0}, {opacity: getComputedStyle(e).opacity}], {duration: ms, delay: t0, fill: 'backwards'});
  function trazo(e, ms, luz) {
    const L = e.getTotalLength(); if (!L) return;
    e.animate([{strokeDasharray: `${L} ${L}`, strokeDashoffset: L}, {strokeDasharray: `${L} ${L}`, strokeDashoffset: 0}], {duration: ms, easing: 'linear', fill: 'backwards'});
    if (!luz) return;
    const g = document.createElementNS(NS, 'g'); g.setAttribute('pointer-events', 'none'); g.innerHTML = '<circle r="10" fill="#fff" opacity=".25"/><circle r="4" fill="#fff"/>'; e.after(g);
    const t0 = performance.now(), paso = t => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); if (k >= 1 || !e.isConnected) { g.remove(); return; } const p = e.getPointAtLength(L * k); g.setAttribute('transform', `translate(${p.x} ${p.y})`); requestAnimationFrame(paso); };
    paso(t0);
  }
  function grafico(s) {
    const W = s.viewBox.baseVal.width || 300, MS = 1100, x = e => { const b = e.getBBox(); return Math.max(0, Math.min(1, (b.x + b.width / 2) / W)); };
    s.querySelectorAll('path,rect,circle').forEach(e => {
      if (e.closest('.p-cur') || e.classList.contains('p-cur') || e.classList.contains('off') || invisible(e)) return;
      if (e.tagName === 'circle') aparece(e, x(e) * MS, 220);
      else if (e.tagName === 'path' && e.getAttribute('fill') === 'none') { if (e.getAttribute('stroke-dasharray')) aparece(e, 500); else trazo(e, MS, e.getAttribute('stroke') === 'var(--p-yo)' && +e.getAttribute('stroke-width') >= 3); }
      else if (e.closest('g[data-tip]')) crece(e, 'Y', x(e) * 500);
      else aparece(e, 200, 700);
    });
  }
  function filas(e) {   // barras y puntos hechos con HTML
    if (e.parentElement.matches('.p-via,.p-nado')) { const w = e.parentElement.clientWidth * (parseFloat(e.style.left) || 0) / 100; e.animate([{transform: `translateX(${-w}px)`}, {transform: 'none'}], {duration: 800, easing: SUAVE, fill: 'backwards'}); }
    else { e.style.transformOrigin = '0 50%'; e.animate([{transform: 'scaleX(0)'}, {transform: 'none'}], {duration: 700, easing: SUAVE, fill: 'backwards'}); }
  }
  let ver = null;
  const mirar = raiz => {
    raiz.querySelectorAll('.pnl svg[role="img"]:not([data-viv])').forEach(s => { s.dataset.viv = 1; s.classList.add('viv-espera'); ver.observe(s); });
    raiz.querySelectorAll(FILAS).forEach(e => { if (e.dataset.viv || !e.closest('.pnl')) return; e.dataset.viv = 1; ver.observe(e.parentElement); });
  };
  function arrancar() {
    const app = document.getElementById('app'); if (!app || !puede() || typeof MutationObserver === 'undefined') return;
    ver = new IntersectionObserver(L => L.forEach(o => {
      if (!o.isIntersecting) return; ver.unobserve(o.target);
      if (o.target.tagName.toLowerCase() === 'svg') { o.target.classList.remove('viv-espera'); grafico(o.target); }
      else [...o.target.children].filter(c => c.matches(FILAS)).forEach(filas);
    }), {threshold: .35});
    let p = false; new MutationObserver(() => { if (p) return; p = true; Promise.resolve().then(() => { p = false; mirar(app); }); }).observe(app, {childList: true, subtree: true}); mirar(app);
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', arrancar) : arrancar();
  return {arrancar};
})();
