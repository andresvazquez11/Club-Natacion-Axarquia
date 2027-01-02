/* Enrutador. Cuatro secciones: Mi nadador (#mi, #nadador/<id>), Club, Campeonatos y Rankings (+ Comparar y «elegir nadador»).
   resolverRuta() es pura: traduce una dirección (también las antiguas #benicio…, #inicio) a la pantalla que toca. */
const SYNC_LS = 'cna_sync';   // última vez con conexión (para el aviso «sin conexión»)
const SUB_NADADOR = ['resumen', 'resultados', 'progreso', 'marcas', 'evolucion', 'ranking', 'espana', 'andalucia', 'relevos', 'club', 'entrenos', 'pelicula'];
const SUB_EQUIV = {pruebas: 'marcas', historial: 'evolucion', rivales: 'ranking', minimas: 'espana'};
function resolverRuta(hash, ben, sw) {
  const raw = String(hash || '').replace(/^#/, '');
  const qi = raw.indexOf('?');
  const qs = qi < 0 ? '' : raw.slice(qi + 1);
  let parts;
  try { parts = decodeURIComponent(qi < 0 ? raw : raw.slice(0, qi)).split('/').filter(Boolean); } catch (e) { parts = []; }
  const params = Object.fromEntries(new URLSearchParams(qs));
  const query = qs ? '?' + qs : '';
  const sec0 = parts[0] || 'inicio';
  const aClub = () => ({sec: 'club', sub: '', params: {}, parts: ['club'], redirigir: '#club'});
  if (sec0 === 'inicio') return Object.assign(ben ? resolverRuta('#mi', ben, sw) : aClub(), {redirigir: ben ? '#mi' : '#club'});
  if (sec0 === 'mi' || sec0 === 'benicio' || sec0 === 'nadador') {
    const enNadador = sec0 === 'nadador';
    if (enNadador && !Object.hasOwn(sw, parts[1])) return aClub();
    const s = enNadador ? sw[parts[1]] : ben;
    const sub0 = (enNadador ? parts[2] : parts[1]) || 'resumen';
    const base = enNadador ? '#nadador/' + parts[1] : '#mi';
    // «objetivos» (enlace antiguo): España si es Alevín; si no, Andalucía si tiene claves, y si no, sus relevos (si su categoría tiene)
    const objetivo = () => s && s.cat === 'ALE' ? 'espana' : 'andalucia';
    let sub = sub0 === 'objetivos' ? objetivo() : SUB_EQUIV[sub0] || sub0;
    if (!SUB_NADADOR.includes(sub)) sub = 'resumen';
    const canon = base + (sub === 'resumen' ? '' : '/' + sub) + query;
    const x = {sec: s ? 'nadador' : 'elegir', sub, params, parts};
    if (s) x.id = String(s.id);
    if (canon !== '#' + raw) x.redirigir = canon;
    return x;
  }
  if (['club', 'campeonatos', 'rankings', 'comparar', 'entrenamientos', 'directo', 'historia', 'ayuda'].includes(sec0)) return {sec: sec0, sub: parts[1] || '', params, parts};
  if (sec0 === 'elegir') return {sec: 'elegir', sub: '', params, parts};      // «Añadir otro hijo o hija» (o elegir nadador si no hay ninguno)
  return Object.assign(ben ? resolverRuta('#mi', ben, sw) : aClub(), {redirigir: ben ? '#mi' : '#club'});
}
/* Camino recorrido (para «Volver a …» dentro del nadador). Una entrada por pantalla: cambiar un filtro o una prueba
   dentro de la misma pantalla sustituye su entrada; volver a la pantalla anterior la quita. Pura: devuelve la pila nueva. */
const rutaSinFiltros = h => String(h || '').split('?')[0];
function apuntarNav(pila, h) {
  const p = pila.slice(), n = p.length;
  if (n && rutaSinFiltros(p[n - 1]) === rutaSinFiltros(h)) p[n - 1] = h;
  else if (n > 1 && rutaSinFiltros(p[n - 2]) === rutaSinFiltros(h)) { p.pop(); p[p.length - 1] = h; }
  else p.push(h);
  return p.slice(-40);
}
const anteriorNav = pila => pila.length > 1 ? pila[pila.length - 2] : null;
/* nombre corto de una pantalla para el botón «Volver a …» */
function nombrePantalla(h, ben, sw) {
  const r = resolverRuta(h, ben, sw);
  if (r.sec === 'nadador') {
    const s = sw[r.id];
    if (r.sub === 'resumen') return s ? esc(String(s.n).split(' ')[0]) : 'el nadador';
    const a = s && typeof accesosDe === 'function' ? accesosDe(s).find(x => x[0] === r.sub) : null;
    return a ? a[1] : {resultados: 'Resultados', progreso: 'Progreso'}[r.sub] || 'la pantalla anterior';
  }
  return {club: 'Club', campeonatos: 'Campeonatos', rankings: 'Rankings', comparar: 'Comparar', entrenamientos: 'Entrenamientos', directo: 'Competiciones', elegir: 'Elegir nadador', ayuda: 'Ayuda'}[r.sec] || 'la pantalla anterior';
}
/* ── Contador de visitas por sección (GoatCounter) ──
   Cada pantalla se apunta como «sección», sin ids de nadador ni filtros, para ver qué partes se usan más.
   No cuenta: la página personal de Andrés (estrella fija) ni los dispositivos marcados con ?no-contar
   (se guarda skipgc, que es lo que respeta GoatCounter; ?contar lo quita). Las estadísticas no se enlazan desde la
   página: el enlace va solo en el correo de cada actualización. */
const NOM_SECC = {pelicula: 'En movimiento', marcas: 'Marcas', evolucion: 'Temporadas', ranking: 'Rankings', espana: 'Cto. España', andalucia: 'Cto. Andalucía',
  relevos: 'Sus relevos', club: 'En el club', entrenos: 'Entrenamientos', resumen: 'Resumen', resultados: 'Resultados', progreso: 'Progreso'};
function seccionVisita(h, ben, sw) {
  const r = resolverRuta(h, ben, sw);
  if (r.sec === 'nadador') {
    const mio = ben && r.id === String(ben.id), sub = r.sub || 'resumen';
    return {path: `${mio ? 'mi-nadador' : 'otro-nadador'}/${sub}`, title: `${mio ? 'Mi nadador' : 'Ficha de otro nadador'} · ${NOM_SECC[sub] || sub}`};
  }
  if (r.sec === 'club') {
    const tab = ['nadadores', 'relevos', 'records', 'historia'].includes(r.parts[2]) ? r.parts[2] : r.parts[1] === 'pelicula' ? 'pelicula' : 'portada';
    return {path: `club/${tab}`, title: `Club · ${{portada: 'Portada', nadadores: 'Nadadores', relevos: 'Relevos', records: 'Récords', historia: 'Historia', pelicula: 'La película'}[tab]}`};
  }
  const T = {campeonatos: 'Campeonatos', rankings: 'Rankings', comparar: 'Comparar', entrenamientos: 'Entrenamientos', elegir: 'Elegir nadador', ayuda: 'Ayuda'};
  return {path: r.sec, title: T[r.sec] || r.sec};
}
const noContar = () => { try { return localStorage.getItem('skipgc') === 't'; } catch (e) { return false; } };
let visitaPendiente = null, ultimaVisita = null;
function contarVisita(h) {
  if (DATA.estrella_fija || noContar() || /^(localhost|127\.|file)/.test(location.hostname || 'file')) return;
  const v = seccionVisita(h, BEN, SW);
  if (v.path === ultimaVisita) return;               // filtros dentro de la misma sección: no es otra visita
  ultimaVisita = v.path;
  const base = location.pathname.replace(/\.html$/, '');
  const d = {path: `${base}/${v.path}`, title: v.title, referrer: document.referrer};
  if (window.goatcounter && window.goatcounter.count) window.goatcounter.count(d); else visitaPendiente = d;
}
function contarPendiente() { if (visitaPendiente && window.goatcounter && window.goatcounter.count) { window.goatcounter.count(visitaPendiente); visitaPendiente = null; } }
/* ?no-contar / ?contar en la dirección: marca o desmarca este dispositivo (un aviso lo confirma) */
function marcarContador() {
  const q = new URLSearchParams(location.search);
  if (!q.has('no-contar') && !q.has('contar')) return;
  const no = q.has('no-contar');
  try { if (no) localStorage.setItem('skipgc', 't'); else localStorage.removeItem('skipgc'); } catch (e) {}
  history.replaceState(null, '', location.pathname + location.hash);
  const a = document.createElement('div'); a.className = 'aviso-contador';
  a.textContent = no ? 'Listo: las visitas desde este dispositivo ya no se cuentan.' : 'Las visitas desde este dispositivo vuelven a contarse.';
  document.body.appendChild(a); setTimeout(() => a.remove(), 4000);
}

/* ── Lenguaje sencillo ──
   Las pantallas están escritas con los términos de la federación (Cto., pts, top-10…). Se cambian por palabras normales al pintar
   (y cada vez que una pantalla añade contenido después, p. ej. el directo), y se arreglan los nombres antiguos de competiciones. */
const LENGUAJE_FAMILIAS = [
  [/\bCto\. de (España|Andalucía)/g, 'Campeonato de $1'], [/\bCto\. (España|Andalucía)/g, 'Campeonato de $1'], [/\bCtos?\.(?=\s|$)/g, 'Campeonato'],
  [/\bpts\b/g, 'puntos'], [/\ben el top-(\d+)/gi, 'entre los $1 primeros'], [/\bel top-(\d+)/gi, 'los $1 primeros'], [/\btop-(\d+)\b/gi, 'Top $1'],
  // nombres de competiciones antiguas tal como los da la RFEN («Xxxvi Campeonato Andalucia Benjamin…» → «XXXVI Campeonato Andalucía Benjamín…»)
  [/\b([IVXLCDM][ivxlcdm]{1,6})(?= (?:Campeonato|Trofeo|Copa|Memorial|Torneo|Open|Liga|Desafio|Desafío|Jornada)\b)/g, (m, r) => !/^(Mix|Mil|Mid|Dim|Mi|Di|Li|Vi)$/i.test(r) && /^(?=[IVXLCDM])M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(r.toUpperCase()) ? r.toUpperCase() : m],
  [/\bAndalucia\b/g, 'Andalucía'], [/\bPrebenjamin\b/g, 'Prebenjamín'], [/\bAlevin\b/g, 'Alevín'], [/\bMalaga\b/g, 'Málaga'], [/\bCordoba\b/g, 'Córdoba'], [/\bNatacion\b/g, 'Natación'],
  [/(?<=Prebenjam[ií]n-|Andalucía |Andalucia )Benjamin\b(?=[ -]|$)/g, 'Benjamín'],
  [/Frente a su inscripción/g, 'Respecto a su inscripción'], [/\bTodas juntas\b/g, '25 y 50 m juntas'], [/\bparciales\b/g, 'tiempos por tramo'], [/\bParciales\b/g, 'Tiempos por tramo'],
];
const lenguajeTexto = t => LENGUAJE_FAMILIAS.reduce((x, [a, b]) => x.replace(a, b), typeof tildar === 'function' ? tildar(t) : t);
function lenguajeAplicar(raiz) {
  if (!raiz) return;      // el lenguaje sencillo («puntos», «tiempos por tramo»…) vale para todos
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {acceptNode: n => /[A-Za-zÁÉÍÓÚáéíóú]/.test(n.nodeValue) && !(n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT});
  const L = []; for (let n = w.nextNode(); n; n = w.nextNode()) L.push(n);
  L.forEach(n => { const v = lenguajeTexto(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });
}
/* ── Tiempos por confirmar ──
   DATA.dudosos = [[pid, nombre, cs], …] (pipeline/tiempos_dudosos.json): marcas que la RFEN da por buenas pero que no cuadran.
   Salen en decenas de sitios, así que la etiqueta se pone al pintar: junto al tiempo, si la fila nombra a ese nadador o es su ficha. */
const dudaNorm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* ¿el tiempo escrito en `texto` es el dudoso de ese nadador? fila: texto de su fila · ajena: fila de una lista con más nadadores · idFicha: nadador de la pantalla */
function dudaDe(texto, fila, ajena, idFicha, L = DATA.dudosos || []) {
  return L.find(([pid, n, cs]) => new RegExp('(^|[^\\d:])' + fmt(cs).replace(',', '[.,]') + '(?!\\d)').test(texto) && (dudaNorm(fila).includes(dudaNorm(n)) || (!ajena && String(pid) === String(idFicha)))) || null;
}
function dudaAplicar(raiz) {
  const L = DATA.dudosos || []; if (!raiz || !L.length) return;
  const r = resolverRuta(location.hash, BEN, SW), id = r.sec === 'nadador' ? r.id : null, H = [], w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) if (L.some(x => n.nodeValue.includes(fmt(x[2])) || n.nodeValue.includes(fmt(x[2]).replace(',', '.')))) H.push(n);
  H.forEach(n => {
    const el = n.parentElement; if (!el || el.closest('svg,script,style,option')) return;
    const lista = el.closest('.rk-r'), fila = lista || el.closest('tr,a,button,li,p') || el.parentElement;
    // en «Comparar» el nadador está en la cabecera de la columna, con el nombre corto; en las fichas de «Promesas», en el enlace que envuelve la lista
    const td = el.closest('td'), c0 = td && td.closest('table').rows[0].cells[td.cellIndex], cab = c0 ? dudaNorm(c0.textContent).replace(/[^a-z ]/g, '').trim() : '';
    const suyo = cab.length > 5 && L.find(x => dudaNorm(x[1]).startsWith(cab)), fuera = el.closest('a');
    const quien = [fila.textContent, suyo ? suyo[1] : '', fuera ? fuera.textContent : ''].join(' ');
    if (fila.querySelector('.duda-tag') || !dudaDe(n.nodeValue, quien, !!lista && !lista.classList.contains('me'), id, L)) return;
    const t = document.createElement('span'); t.className = 'duda-tag'; t.textContent = 'Tiempo por confirmar'; t.title = 'Figura así en la RFEN, pero no cuadra con sus otras marcas. No cuenta como récord del club hasta que se confirme.';
    (/^(B|STRONG|SMALL)$/.test(el.tagName) ? el : n).after(t);
  });
}
function lenguajeFamilias() {
  if (typeof MutationObserver === 'undefined') return;
  ['app', 'modal'].forEach(id => { const el = document.getElementById(id); if (el) lenguajeVigilar(el); });
}
function lenguajeVigilar(app) {
  let pendiente = false, rondas = 0, t0 = 0;
  new MutationObserver(() => { if (pendiente) return; pendiente = true; Promise.resolve().then(() => { pendiente = false;
    // cortafuegos: si dos retoques se deshacen el uno al otro, esto se repetiría sin parar y colgaría la página; tras 40 vueltas seguidas en 2 s se deja de insistir
    const ahora = Date.now(); if (ahora - t0 > 2000) { t0 = ahora; rondas = 0; } if (++rondas > 40) return;
    lenguajeAplicar(app); dudaAplicar(app); if (typeof lugaresRellenar === 'function') lugaresRellenar(app); }); }).observe(app, {childList: true, subtree: true});
}

let pilaNav = [];
let lastSec = null;
let lastHash = null;        // dirección completa de la última pantalla mostrada
let hashAnterior = null;    // pantalla desde la que se llegó a la actual (no cambia al tocar filtros dentro de ella)
let lastFicha = null;       // nadador de la última ficha mostrada
let volverA = null;         // pantalla a la que lleva el botón «Volver» de la ficha
const scrollPos = {};       // altura de scroll de cada pantalla visitada
let RESTORE_Y = null;       // al cambiar un filtro dentro de la misma pantalla, altura a recuperar tras dibujar
/* Volver al punto exacto. No basta con la altura: parte de la página llega un instante después (el panel del club, el de cada nadador)
   y otra cambia (un análisis ya leído se pliega). Se apunta qué se tocó, a qué altura de la pantalla estaba y qué desplegables
   había abiertos; al volver se coloca ahí mismo y se corrige mientras la página termina de cargarse, hasta que se toca la pantalla. */
const VUELTAS = {}; let TOCADO = null, soltarVuelta = () => {};
const vueltaFirma = e => e.tagName + '|' + (e.getAttribute('href') || '') + '|' + (e.dataset.id || e.dataset.cel || '') + '|' + (e.textContent || '').trim().slice(0, 60);
function vueltaApuntar(app) {
  const t = TOCADO; TOCADO = null; let el = t && Date.now() - t.t < 1500 && app.contains(t.el) ? t.el : null;
  if (!el) el = [...app.querySelectorAll('h2,h3,.card,.dir-c,summary,.p-gen')].find(e => { const r = e.getBoundingClientRect(); return r.height && r.top > 60 && r.top < innerHeight; });
  const v = {y: window.scrollY, abiertos: [...app.querySelectorAll('details[open] > summary')].map(vueltaFirma)};
  if (el) { v.sel = el.tagName; v.firma = vueltaFirma(el); v.top = el.getBoundingClientRect().top; v.n = [...app.querySelectorAll(v.sel)].filter(e => vueltaFirma(e) === v.firma).indexOf(el); }
  return v;
}
function vueltaRecuperar(app, v) {
  soltarVuelta(); if (!v || typeof ResizeObserver === 'undefined') return;
  const hechos = new Set(), EV = ['touchstart', 'pointerdown', 'wheel', 'keydown', 'hashchange'];
  const poner = () => {
    app.querySelectorAll('details:not([open]) > summary').forEach(s => { const f = vueltaFirma(s); if (v.abiertos.includes(f) && !hechos.has(f)) { hechos.add(f); s.parentElement.open = true; } });
    const el = v.firma && [...app.querySelectorAll(v.sel)].filter(e => vueltaFirma(e) === v.firma)[v.n], r = el && el.getBoundingClientRect();
    window.scrollTo({top: r && r.height ? window.scrollY + r.top - v.top : v.y, behavior: 'instant'});
  };
  const ro = new ResizeObserver(poner), fin = setTimeout(() => soltarVuelta(), 4000);
  soltarVuelta = () => { ro.disconnect(); clearTimeout(fin); EV.forEach(e => window.removeEventListener(e, soltarVuelta, true)); soltarVuelta = () => {}; };
  poner(); ro.observe(app); EV.forEach(e => window.addEventListener(e, soltarVuelta, {capture: true, passive: true}));
}
function route() {
  closeEvo();
  const app = document.getElementById('app');
  const r = resolverRuta(location.hash, BEN, SW);
  if (r.redirigir && r.redirigir !== location.hash) history.replaceState(null, '', r.redirigir);   // enlaces antiguos: misma pantalla, dirección nueva
  const {params} = r;
  let sec = r.sec;
  if (sec === 'elegir' && !ESTRELLA_ELEGIBLE) sec = 'club';
  const yAntes = window.scrollY;
  const key = sec + '/' + (r.id || r.parts[1] || '') + '/' + (sec === 'nadador' ? r.sub : r.parts[2] || '');
  RESTORE_Y = key === lastSec ? yAntes : null;
  if (key !== lastSec) hashAnterior = lastHash;
  // Al entrar en una ficha desde otra pantalla, se guarda esa pantalla para «Volver».
  // Cambiar de pestaña o filtro dentro de la misma ficha no la sustituye.
  const esFicha = sec === 'nadador';
  if (esFicha && r.id !== lastFicha) volverA = lastHash;
  if (!esFicha) volverA = null;
  if (lastHash && key !== lastSec && typeof app.contains === 'function') VUELTAS[lastHash] = vueltaApuntar(app);
  if (lastHash) scrollPos[lastHash] = window.scrollY;   // recordar por dónde iba en la pantalla que deja
  lastHash = location.hash || '#club';
  pilaNav = apuntarNav(pilaNav, lastHash);
  contarVisita(lastHash);
  lastFicha = esFicha ? r.id : null;

  document.documentElement.classList.toggle('ligero', sec === 'directo');   // en el directo, fondo quieto: menos trabajo para el móvil
  if (sec === 'club') {
    vistaClub(app, Object.assign({cat: r.parts[1], tab: r.parts[2]}, params));
    app.insertAdjacentHTML('beforeend', `<p class="small"><a class="manual-l" href="#ayuda">Ayuda y vídeo</a>${entAccesoHTML()}${FIRMA}</p>`);
  }
  else if (sec === 'campeonatos') vistaCampeonatos(app, params);
  else if (sec === 'rankings') vistaRankings(app, params);
  else if (sec === 'comparar') vistaComparar(app, params);
  else if (sec === 'entrenamientos') vistaEntrenamientos(app, params);
  else if (sec === 'directo') vistaDirecto(app, params);
  else if (sec === 'historia') vistaHistoriaClub(app);
  else if (sec === 'ayuda') vistaAyuda(app);
  else if (sec === 'elegir') vistaElegir(app, params);
  else vistaFicha(app, SW[r.id], r.sub, params);

  // Sección iluminada: la ficha de «mi nadador» ilumina Mi nadador; la de otro nadador, la sección de la que se llegó (Club por defecto)
  const cmpId = sec === 'comparar' ? (params.ids || '').split(',')[0] : null;
  const navSec = sec === 'elegir' ? 'nadador'
    : sec === 'nadador' ? (BEN && r.id === String(BEN.id) ? 'nadador' : (volverA || '').startsWith('#rankings') ? 'rankings' : 'club')
    : sec === 'comparar' ? (BEN && cmpId === String(BEN.id) ? 'nadador' : (cmpId ? 'club' : 'rankings')) : sec === 'campeonatos' ? 'rankings' : sec === 'historia' ? 'club' : sec;
  const ne = document.getElementById('nav-ent'); if (ne) ne.hidden = !(esEntrenadorLocal() || sec === 'entrenamientos');   // «Entrenador» solo para quien ya entró como entrenador
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.sec === navSec));
  // al cambiar de sección o de nadador se sube arriba; al cambiar un filtro se mantiene la posición
  // al volver a una pantalla ya vista se recupera su altura; si es nueva, se empieza arriba
  if (key !== lastSec) { window.scrollTo(0, scrollPos[location.hash || '#club'] || 0); vueltaRecuperar(app, VUELTAS[location.hash || '#club']); }
  else window.scrollTo(0, yAntes);      // mismo apartado (p. ej. otra prueba): no saltar arriba
  lastSec = key;
  if (typeof lugaresRellenar === 'function') lugaresRellenar(app);   // el lugar de cada competición sale de la federación, no de «Provincia»
}

function arrancar() {
  document.body.insertAdjacentHTML('afterbegin', ICONOS);   // sprite de iconos, una sola vez
  aplicarModo(leerModo());
  document.getElementById('cab-bus').innerHTML = buscadorHTML('q-cab', 'Buscar nadador');
  bindBuscador('q-cab');
  entNavModo();
  dirCargar(false).then(d => { const b = document.getElementById('nav-dir'); if (b) { const v = dirEnCurso(d); b.classList.toggle('vivo', v); const p = b.querySelector('.nav-vivo'); if (p) p.hidden = !v; } });
  /* botón rojo «EN DIRECTO» en la cabecera, visible en cualquier pantalla mientras haya una competición en curso */
  dirCargar(false).then(d => { try {
    const c = ((d && d.competiciones) || []).find(dirEnVivo), cab = document.getElementById('cab'); if (!c || !cab || document.getElementById('cab-directo')) return;
    cab.insertAdjacentHTML('beforeend', `<a class="directo-b" id="cab-directo" href="#directo?c=${encodeURIComponent(c.id)}" aria-label="Ver la competición en directo"><span class="dir-punto"></span>EN DIRECTO</a>`);
  } catch (e) {} });   // punto «en directo» en la pestaña Competiciones   // botón «Directo» en rojo si hay competición
  marcarContador();
  document.getElementById('nav-foot').innerHTML = `<a class="manual-l" href="#ayuda">Ayuda y vídeo</a>${entAccesoHTML()}${actBtn(`Actualizado ${DATA.fecha}`)}<br>Datos: RFEN${FIRMA}`;
  document.addEventListener('click', e => { if (e.target.closest('[data-actualizar]')) abrirActualizar(); });
  document.addEventListener('click', e => {
    const fb = e.target.closest('[data-fbar-t]'); if (fb) fbarAlternar(fb);
    else if (e.target.classList && e.target.classList.contains('fbar') && e.target.classList.contains('hoja')) fbarAlternar(e.target.querySelector('[data-fbar-t]'));   // toque en el fondo oscuro: cierra la hoja
    const cp = e.target.closest('[data-copiar]');
    if (cp) { navigator.clipboard.writeText(cp.dataset.copiar).then(() => compartirAviso('Enlace copiado: pégalo en tu calendario.'), () => compartirAviso('No se pudo copiar: ' + cp.dataset.copiar)); return; }
    const bt = e.target.closest('[data-temporada]'); if (bt && SW[bt.dataset.temporada]) abrirTemporada(SW[bt.dataset.temporada]);   // resumen de la temporada
    const bc = e.target.closest('[data-comp]'); if (bc) { e.preventDefault(); e.stopPropagation(); compartirResultado(COMPARTIR.get(bc.dataset.comp)); }   // compartir por WhatsApp
    const an = e.target.closest('[data-ancla]'); if (an) { e.preventDefault(); const el = document.getElementById(an.dataset.ancla); if (el) irAElemento(el); }
    if (e.target.closest('[data-primera-ok]')) { try { localStorage.setItem(PRIMERA_LS, '1'); } catch (x) {} route(); }
  });
  lenguajeFamilias();
  if ('serviceWorker' in navigator) {
    // al tocar un aviso con la web abierta, el service worker pide ir a la competición o al resultado
    navigator.serviceWorker.addEventListener('message', ev => { if (ev.data && ev.data.tipo === 'ir' && /^https:\/\//.test(ev.data.url)) { if (typeof DIR_TARJ !== 'undefined') DIR_TARJ = ''; const igual = ev.data.url === location.href; location.href = ev.data.url; if (igual) route(); } });      // un aviso siempre vuelve a abrir su tarjeta (aunque ya estuviera abierta esa misma dirección)
    // el service worker pide siempre la página nueva al servidor y, sin cobertura, enseña lo último descargado
    try { navigator.serviceWorker.register('sw.js'); } catch (e) { /* sin service worker: no pasa nada */ }
  }
  sinConexionIniciar();
  if (typeof MutationObserver !== 'undefined') {   // filtros compactos (barra resumida + desplegables) en todas las pantallas, también las que se pintan más tarde
    const app = document.getElementById('app'); let pend = false, rondas = 0, t0 = 0;
    new MutationObserver(() => { if (pend) return; pend = true; Promise.resolve().then(() => { pend = false;
      const ahora = Date.now(); if (ahora - t0 > 2000) { t0 = ahora; rondas = 0; } if (++rondas > 40) return;   // cortafuegos (ver lenguajeFamilias): nunca un bucle infinito
      compactarFiltros(app); }); }).observe(app, {childList: true, subtree: true});
  }
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';   // la altura al volver la pone la web (ver «Volver al punto exacto»)
  document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('a,button,[data-id],summary'); if (el) TOCADO = {el, t: Date.now()}; }, true);
  window.addEventListener('hashchange', route);
  /* iPhone: si la página se va (otra app u otra pantalla) con el teclado abierto o cerrándose, Safari puede dejar la cabecera y la barra inferior subidas la altura del teclado,
     y al volver no avisa de ningún cambio. Por eso se recolocan también al volver y al cambiar de pantalla, varias veces (Safari tarda en asentarse), y con un desplazamiento
     de verdad de 1 px: mover la página al sitio donde ya está no hace nada. Mientras se escribe o hay un dedo en la pantalla no se toca. */
  const fijas = ['cab', 'nav'].map(i => document.getElementById(i)).filter(Boolean);
  if (fijas.length) {
    let t = 0, tandas = [], dedo = false;
    const escribe = () => { const a = document.activeElement; return !!a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName); };
    const pintarFijas = () => fijas.forEach(b => { b.style.display = 'none'; void b.offsetHeight; b.style.display = ''; });
    const reponer = () => { clearTimeout(t); t = setTimeout(() => { if (!escribe()) pintarFijas(); }, 120); };
    const empujar = () => { if (dedo || escribe() || document.hidden) return; const y = window.scrollY, d = y > 0 ? -1 : 1;
      pintarFijas(); window.scrollTo(window.scrollX, y + d); requestAnimationFrame(() => { if (Math.abs(window.scrollY - y - d) < 1) window.scrollTo(window.scrollX, y); }); };
    const recolocar = () => { tandas.forEach(clearTimeout); tandas = [60, 350, 900].map(ms => setTimeout(empujar, ms)); };
    const tactil = window.matchMedia && matchMedia('(pointer:coarse)').matches;
    if (window.visualViewport) { visualViewport.addEventListener('resize', reponer); visualViewport.addEventListener('scroll', reponer); }
    if (tactil) {
      ['touchstart', 'touchend', 'touchcancel'].forEach(e => document.addEventListener(e, x => { dedo = x.touches.length > 0; }, {passive: true}));
      document.addEventListener('focusout', recolocar);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) recolocar(); else if (escribe()) document.activeElement.blur(); });   // al irse se cierra el teclado (lo escrito se queda)
      window.addEventListener('pageshow', recolocar); window.addEventListener('orientationchange', recolocar);
      window.addEventListener('hashchange', () => { if (escribe() && document.activeElement.closest('#cab')) document.activeElement.blur(); recolocar(); });
    }
  }
  /* Efectos: la pantalla nueva sale del botón tocado; deslizar a la derecha (no desde el borde, que es del navegador) vuelve a la anterior */
  const appEl = document.getElementById('app'), baseRuta = h => String(h || '').split('?')[0].split('/').slice(0, 2).join('/');
  let baseAntes = baseRuta(location.hash);
  window.addEventListener('hashchange', () => { const b = baseRuta(location.hash); if (b !== baseAntes) EFECTOS.entrar(appEl, '#nav a, .tabs a, .chip, .seg button, select, .fbar'); baseAntes = b; });
  EFECTOS.deslizarVolver({app: appEl, margen: 24, esperar: true,
    puede: () => !!anteriorNav(pilaNav) && !document.getElementById('modal').classList.contains('open') && !document.querySelector('.fbar.abierta'),
    volver: () => { location.hash = anteriorNav(pilaNav); }});
  route();
  if (ESTRELLA_ELEGIBLE) bienvenidaIniciar();
}

/* ── Actualización manual (botón discreto) ──
   El texto «Actualizado …» (menú lateral y portada del Club) es un botón que parece texto: abre una ventana para lanzar
   la actualización con los datos de la RFEN a través del intermediario (directo-proxy → ?actualizar), con una clave que
   se guarda en este dispositivo. Enseña el estado de la última actualización y avisa al terminar. */
const ACT_LS = 'cna_act_clave';
const actBtn = txt => `<button type="button" class="act-btn" data-actualizar>${esc(txt)}</button>`;
let ACT_RELOJ = null;
function abrirActualizar() {
  const leer = () => { try { return localStorage.getItem(ACT_LS) || ''; } catch (e) { return ''; } };
  const guardar = v => { try { if (v) localStorage.setItem(ACT_LS, v); else localStorage.removeItem(ACT_LS); } catch (e) {} };
  const pide = (clave, metodo) => fetch(`${DIR_PROXY}/?actualizar=1`, {method: metodo, headers: {'X-Clave': clave}, cache: 'no-store'})
    .then(r => r.json().then(d => Object.assign({status: r.status}, d))).catch(() => ({status: 0, error: 'Sin conexión con el intermediario.'}));
  const hora = iso => { if (!iso) return ''; const d = new Date(iso); return `${dfmt(iso.slice(0, 10))} a las ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const estadoTxt = u => !u ? 'Todavía no hay ninguna actualización registrada.'
    : u.estado !== 'completed' ? `<b class="sun">En marcha</b> desde el ${hora(u.inicio)}. Tarda unos minutos; después la web se publica en 1-2 minutos más.`
    : u.resultado === 'success' ? `<b class="good">Terminada</b> el ${hora(u.fin)}${u.manual ? ' (lanzada a mano)' : ''}.`
    : `<b class="bad">Falló</b> el ${hora(u.fin)}. <a href="${esc(u.url)}" target="_blank" rel="noopener">Ver en GitHub</a>`;
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.2rem;font-weight:900">Actualizar la web</h1>
      <p class="small muted" style="margin:4px 0 12px">Vuelve a leer los resultados de la RFEN y regenera la web. Los datos actuales son del ${esc(DATA.fecha)}.</p>
      <label class="act-l" for="act-clave">Clave</label>
      <div class="act-fila"><input id="act-clave" type="password" autocomplete="current-password" value="${esc(leer())}"><button class="btn" id="act-lanzar">Actualizar ahora</button></div>
      <p class="small" id="act-estado" style="margin-top:12px" aria-live="polite"></p>
      <p class="tiny muted" style="margin-top:10px">La clave se guarda en este dispositivo. Para olvidarla, bórrala y pulsa «Actualizar ahora».</p>`;
    const inp = box.querySelector('#act-clave'), est = box.querySelector('#act-estado'), btn = box.querySelector('#act-lanzar');
    const mirar = async () => {
      if (!inp.value) { est.textContent = 'Escribe la clave.'; return; }
      const d = await pide(inp.value, 'GET');
      if (d.error) { est.textContent = d.error; return; }
      est.innerHTML = estadoTxt(d.ultima);
      clearTimeout(ACT_RELOJ);
      if (d.ultima && d.ultima.estado !== 'completed' && document.getElementById('act-estado')) ACT_RELOJ = setTimeout(mirar, 15000);   // mientras esté abierta
      else if (d.ultima && d.ultima.resultado === 'success' && d.ultima.manual && Date.parse(d.ultima.fin) > Date.now() - 10 * 60e3)
        est.innerHTML += ' <button class="btn ghost" onclick="location.reload()">Recargar la web</button>';
    };
    btn.onclick = async () => {
      guardar(inp.value);
      if (!inp.value) { est.textContent = 'Clave olvidada en este dispositivo.'; return; }
      btn.disabled = true; est.textContent = 'Enviando…';
      const d = await pide(inp.value, 'POST');
      btn.disabled = false;
      if (d.error && d.status !== 409) { est.textContent = d.error; return; }
      est.textContent = d.status === 409 ? 'Ya había una en marcha.' : 'Actualización lanzada.';
      setTimeout(mirar, 4000);
    };
    if (inp.value) mirar();
    abrirModal();
  });
}
if (document.getElementById('app')) arrancar();   // (en las pruebas no hay página: solo se cargan las funciones)

/* Sin conexión (piscina sin cobertura): aviso fijo con la hora de lo último descargado. La web y los datos se guardan en el móvil
   (sw.js) cada vez que hay conexión; sin ella se enseña esa copia. */
function sinConexionHora() {
  try {
    const t = +localStorage.getItem(SYNC_LS); if (!t) return '';
    const d = new Date(t), hoy = new Date(), hm = d.toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit'});
    return d.toDateString() === hoy.toDateString() ? 'hoy a las ' + hm : d.toLocaleDateString('es-ES', {day: 'numeric', month: 'short'}) + ' a las ' + hm;
  } catch (e) { return ''; }
}
function sinConexionPintar() {
  let b = document.getElementById('sin-red');
  if (navigator.onLine !== false) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'sin-red'; b.className = 'sin-red'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  const h = sinConexionHora();
  b.textContent = 'Sin conexión: se ve lo último descargado' + (h ? ' (' + h + ')' : '') + '.';
}
function sinConexionIniciar() {
  if (navigator.onLine !== false) { try { localStorage.setItem(SYNC_LS, String(Date.now())); } catch (e) { /* nada */ } }
  window.addEventListener('offline', sinConexionPintar);
  window.addEventListener('online', () => { try { localStorage.setItem(SYNC_LS, String(Date.now())); } catch (e) { /* nada */ } sinConexionPintar(); });
  sinConexionPintar();
}
