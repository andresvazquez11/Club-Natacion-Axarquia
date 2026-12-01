/* Bienvenida de la primera vez (3 diapositivas): qué hay aquí, cómo se añade al hijo o hija y cómo se activan los avisos.
   Sale una sola vez por móvil (cna_bienvenida) y nunca encima de un aviso (enlaces a una competición o a un resultado). */
const BIENVENIDA_LS = 'cna_bienvenida';
const BIENVENIDA = [
  {ic: 'barras', t: 'Todo el club en tu móvil', p: 'Marcas, resultados, rankings y las competiciones en directo de cada nadador del Club Natación Axarquía. Sin cuentas ni contraseñas.'},
  {ic: 'nadador', t: 'Añade a tu hijo o hija', p: 'Escribe su nombre en «Buscar nadador» (arriba), entra en su ficha y pulsa para hacerlo «mi nadador». La próxima vez se abrirá directo, y puedes añadir a todos tus hijos.'},
  {ic: 'crono', t: 'Activa los avisos', p: 'Te avisamos en el móvil cuando nade, con su resultado y con el resumen de la jornada. Para recibirlos hay que tener la web instalada como app: iPhone → Compartir → «Añadir a pantalla de inicio»; Android → menú ⋮ → «Instalar aplicación».', enlace: ['instalar-app.pdf', 'Guía de instalación paso a paso (PDF)']},
];
function bienvenidaVista() { try { return localStorage.getItem(BIENVENIDA_LS) === '1'; } catch (e) { return true; } }
function bienvenidaCerrar() {
  try { localStorage.setItem(BIENVENIDA_LS, '1'); } catch (e) { /* sin almacenamiento: se volverá a mostrar */ }
  const b = document.getElementById('bienv'); if (b) b.remove();
  document.body.classList.remove('bienv-abierta');
}
function bienvenidaAbrir(n = 0) {
  let b = document.getElementById('bienv');
  if (!b) { b = document.createElement('div'); b.id = 'bienv'; b.className = 'bienv'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-label', 'Bienvenida'); document.body.appendChild(b); document.body.classList.add('bienv-abierta'); }
  const d = BIENVENIDA[n], ultima = n === BIENVENIDA.length - 1;
  b.innerHTML = `<div class="bienv-c"><div class="bienv-ico">${ico(d.ic)}</div><h2>${d.t}</h2><p>${d.p}</p>${d.enlace ? `<a class="bienv-a" href="${d.enlace[0]}" target="_blank" rel="noopener">${d.enlace[1]} ›</a>` : ''}
    <div class="bienv-pts">${BIENVENIDA.map((_, i) => `<i class="${i === n ? 'on' : ''}"></i>`).join('')}</div>
    <button type="button" class="btn bienv-sig" data-bv="${ultima ? 'fin' : n + 1}">${ultima ? 'Empezar' : 'Siguiente'}</button>
    ${ultima ? '' : '<button type="button" class="ent-x-link" data-bv="fin">Saltar</button>'}</div>`;
  const sig = b.querySelector('.bienv-sig'); if (sig) sig.focus();
}
function bienvenidaIniciar() {
  const h = location.hash || '';
  if (bienvenidaVista() || (typeof BEN !== 'undefined' && BEN) || /[?&](c|n|p)=/.test(h) || /^#nadador\//.test(h)) return;
  bienvenidaAbrir(0);
}
document.addEventListener('click', e => {
  const x = e.target.closest && e.target.closest('[data-bv]'); if (!x) return;
  if (x.dataset.bv === 'fin') bienvenidaCerrar(); else bienvenidaAbrir(+x.dataset.bv);
});
