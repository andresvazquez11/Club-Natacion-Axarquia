/* Modo de la página: «acuatico» (predeterminado) o «clara»; se recuerda en el dispositivo (leerModo/guardarModo). */
function aplicarModo(m) {
  const c = document.documentElement.classList;
  c.toggle('clara', m === 'clara'); c.toggle('acuatico', m === 'acuatico');
  const tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.setAttribute('content', m === 'clara' ? '#0a2f73' : '#05365f');
  document.querySelectorAll('.modo-b').forEach(b => b.innerHTML = modoTxt());
  pintarAgua();
}
function cambiarModo() {
  const m = leerModo() === 'clara' ? 'acuatico' : 'clara';
  guardarModo(m); aplicarModo(m);
}
const modoTxt = () => ico('gota') + (leerModo() === 'clara' ? 'Acuático' : 'Claro');

/* Fondo del modo acuático (DESIGN.md §2): azulejos del fondo vistos a través del agua (las juntas se doblan con
   feTurbulence + feDisplacementMap), reflejos de luz finos y la línea negra del carril. Todo es SVG dibujado por el
   navegador: no hay imágenes que cargar. Los reflejos derivan despacio; con prefers-reduced-motion se quedan quietos
   (estilos.css). «Agua clara» es la misma piscina a pleno sol: solo cambian los colores (AGUA_COLOR). Sin gotas ni corcheras. */
const AGUA_COLOR = {acuatico: {azulejo: '#0b5f9e', junta: '#7fc8f0', op: '.35', carril: '#0a1a2e'}, clara: {azulejo: '#8fdcf1', junta: '#ffffff', op: '.75', carril: '#1666a8'}};
function pintarAgua() {
  const capa = document.querySelector('.agua');
  if (!capa) return;
  const modo = document.documentElement.classList.contains('clara') ? 'clara' : 'acuatico', C = AGUA_COLOR[modo];
  if (capa.dataset.modo === modo && capa.querySelector('.agua-fondo')) return;     // ya dibujada
  capa.dataset.modo = modo;
  capa.innerHTML =
    '<svg class="agua-defs" aria-hidden="true"><defs>' +
      '<pattern id="agua-az" width="18" height="18" patternUnits="userSpaceOnUse">' +
        '<rect width="18" height="18" fill="' + C.azulejo + '"/>' +
        '<path d="M0 .5H18M.5 0V18" stroke="' + C.junta + '" stroke-opacity="' + C.op + '" stroke-width="1"/></pattern>' +
      '<filter id="agua-refr" x="0" y="0" width="100%" height="100%">' +
        '<feTurbulence type="fractalNoise" baseFrequency="0.018 0.026" numOctaves="2" seed="3" result="w"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="w" scale="14" xChannelSelector="R" yChannelSelector="G"/></filter>' +
      '<filter id="agua-caus" x="0" y="0" width="100%" height="100%">' +
        '<feTurbulence type="fractalNoise" baseFrequency="0.022 0.03" numOctaves="2" seed="11" result="n"/>' +
        '<feComponentTransfer in="n" result="b"><feFuncR type="table" tableValues="1 1"/><feFuncG type="table" tableValues="1 1"/>' +
          '<feFuncB type="table" tableValues="1 1"/><feFuncA type="table" tableValues="0 0 0 0 .9 0 0 0 0 .6 0 0"/></feComponentTransfer>' +
        '<feGaussianBlur in="b" stdDeviation=".5"/></filter>' +
    '</defs></svg>' +
    '<svg class="agua-fondo" aria-hidden="true"><rect width="100%" height="100%" fill="url(#agua-az)" filter="url(#agua-refr)"/></svg>' +
    '<svg class="agua-carril" aria-hidden="true"><rect x="19" width="22" height="100%" fill="' + C.carril + '" filter="url(#agua-refr)"/></svg>' +
    '<svg class="agua-luz" aria-hidden="true"><rect width="100%" height="100%" filter="url(#agua-caus)"/></svg>' +
    '<div class="agua-hondo"></div>';
}

/* Toque en el agua (los dos modos): el agua del fondo se agita y se calma sola en ~2,6 s.
   Se anima la refracción de los azulejos (#agua-refr): más desplazamiento y un ligero cambio del oleaje,
   con una oscilación que se apaga. No hay nada encima del contenido. Sin efecto con prefers-reduced-motion. */
const AGUA_BASE = {escala: 14, fx: 0.018, fy: 0.026};
let aguaOla = null;
function agitarAgua() {
  const disp = document.querySelector('#agua-refr feDisplacementMap'), turb = document.querySelector('#agua-refr feTurbulence');
  if (!disp || !turb) return;
  const t0 = performance.now(), dur = 2600, fase = Math.random() * Math.PI;
  if (aguaOla) cancelAnimationFrame(aguaOla);
  const paso = ahora => {
    const k = Math.min(1, (ahora - t0) / dur);
    const env = k < .1 ? k / .1 : Math.pow(1 - (k - .1) / .9, 2);        // sube rápido y se apaga despacio
    const osc = Math.sin(fase + k * Math.PI * 7);
    disp.setAttribute('scale', (AGUA_BASE.escala + env * (14 + 6 * osc)).toFixed(1));
    turb.setAttribute('baseFrequency', `${(AGUA_BASE.fx + env * .004 * osc).toFixed(4)} ${(AGUA_BASE.fy - env * .004 * osc).toFixed(4)}`);
    if (k < 1) aguaOla = requestAnimationFrame(paso);
    else { disp.setAttribute('scale', AGUA_BASE.escala); turb.setAttribute('baseFrequency', `${AGUA_BASE.fx} ${AGUA_BASE.fy}`); aguaOla = null; }
  };
  aguaOla = requestAnimationFrame(paso);
  const luz = document.querySelector('.agua .agua-luz');
  if (luz) { luz.classList.remove('agitada'); void luz.getBoundingClientRect(); luz.classList.add('agitada'); }
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') return;      // en el móvil cada gesto de desplazar contaría como un toque y recalcularía el filtro del agua sin parar (calentaba el móvil)
  if (!e.isPrimary || document.documentElement.classList.contains('ligero')) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  agitarAgua();
}, {passive: true});
