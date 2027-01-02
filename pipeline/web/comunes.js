/* Utilidades y constantes compartidas por todas las vistas */

/* Mínimas XIV Campeonato de España Alevín 2027 (RFEN, normativa 27-406, 12/10/2026).
   Tabla A = piscina 50 m · Tabla B = piscina 25 m · columnas 12 años (2015) y 13 años (2014).
   Valen marcas del 08/05/2026 al 20/06/2027 con cronometraje electrónico o semiautomático. */
const MIN_FUENTE = 'https://www.rfen.es/';
const MIN_DESDE = '2026-05-08', MIN_HASTA = '2027-06-20';
const MINIMAS = (() => {
  const t = s => { const [m, r] = s.split(':'); const [a, b] = r.split(','); return +m * 6000 + +a * 100 + +b; };
  const raw = {
    '50m': {
      M: {'50 Libre':['00:28,10','00:29,95'],'100 Libre':['01:02,00','01:06,45'],'200 Libre':['02:16,00','02:25,70'],'400 Libre':['04:50,00','05:08,00'],'800 Libre':['09:57,00','10:40,00'],'50 Espalda':['00:33,15','00:35,50'],'100 Espalda':['01:11,15','01:16,90'],'200 Espalda':['02:34,75','02:45,00'],'50 Braza':['00:36,25','00:39,35'],'100 Braza':['01:20,00','01:26,00'],'200 Braza':['02:53,95','03:06,00'],'50 Mariposa':['00:30,90','00:33,35'],'100 Mariposa':['01:09,85','01:16,00'],'200 Mariposa':['02:37,90','02:51,50'],'200 Estilos':['02:35,00','02:46,50'],'400 Estilos':['05:32,70','05:52,50']},
      F: {'50 Libre':['00:29,30','00:30,50'],'100 Libre':['01:03,90','01:07,60'],'200 Libre':['02:20,00','02:27,00'],'400 Libre':['04:54,35','05:11,00'],'800 Libre':['10:07,45','10:47,00'],'50 Espalda':['00:33,95','00:36,15'],'100 Espalda':['01:13,30','01:17,50'],'200 Espalda':['02:38,15','02:47,80'],'50 Braza':['00:37,25','00:39,40'],'100 Braza':['01:21,95','01:26,70'],'200 Braza':['02:58,00','03:08,00'],'50 Mariposa':['00:31,75','00:33,50'],'100 Mariposa':['01:12,00','01:17,50'],'200 Mariposa':['02:42,40','02:54,50'],'200 Estilos':['02:40,00','02:48,00'],'400 Estilos':['05:40,10','05:58,00']}},
    '25m': {
      M: {'50 Libre':['00:26,75','00:28,50'],'100 Libre':['00:59,90','01:04,20'],'200 Libre':['02:11,50','02:20,85'],'400 Libre':['04:39,85','04:57,20'],'800 Libre':['09:41,60','10:23,50'],'50 Espalda':['00:31,10','00:33,35'],'100 Espalda':['01:06,40','01:11,75'],'200 Espalda':['02:25,35','02:34,95'],'50 Braza':['00:34,85','00:37,85'],'100 Braza':['01:17,75','01:23,60'],'200 Braza':['02:45,70','02:57,15'],'50 Mariposa':['00:29,60','00:31,95'],'100 Mariposa':['01:07,35','01:13,30'],'200 Mariposa':['02:32,90','02:46,10'],'200 Estilos':['02:29,75','02:40,85'],'400 Estilos':['05:22,15','05:41,30']},
      F: {'50 Libre':['00:28,35','00:29,50'],'100 Libre':['01:01,70','01:05,25'],'200 Libre':['02:16,40','02:23,25'],'400 Libre':['04:49,40','05:05,80'],'800 Libre':['09:53,95','10:32,60'],'50 Espalda':['00:31,90','00:33,95'],'100 Espalda':['01:09,30','01:13,30'],'200 Espalda':['02:30,70','02:39,90'],'50 Braza':['00:36,25','00:38,35'],'100 Braza':['01:19,70','01:24,30'],'200 Braza':['02:51,45','03:01,10'],'50 Mariposa':['00:30,85','00:32,55'],'100 Mariposa':['01:09,50','01:14,80'],'200 Mariposa':['02:39,10','02:50,95'],'200 Estilos':['02:34,80','02:42,55'],'400 Estilos':['05:29,55','05:46,90']}}};
  const o = {};
  for (const pl in raw) { o[pl] = {}; for (const g in raw[pl]) { o[pl][g] = {};
    for (const ev in raw[pl][g]) { const [a13, a12] = raw[pl][g][ev]; o[pl][g][ev] = {13: t(a13), 12: t(a12)}; } } }
  return o;
})();

const LV = [['ma', 'Málaga'], ['an', 'Andalucía'], ['es', 'España']];
const SW = Object.assign(Object.create(null), Object.fromEntries(DATA.swimmers.map(s => [String(s.id), s])));   // sin prototipo: 'constructor' o '__proto__' no cuentan como nadador
/* ★ Nadador estrella.
   · temporada.html (la tuya): fijo, DATA.estrella_fija = Benicio.
   · club.html (la que se comparte): cada familia elige al suyo y queda guardado en su dispositivo;
     también se puede mandar un enlace con ?nadador=ID para que ya venga elegido. */
const ESTRELLA_LS = 'cna_estrella';
/* La RFEN cambia a veces el número de un nadador. Quien lo guardó o abre un enlace con el otro número sigue viendo al mismo (pipeline/identidades.json) */
const MISMO_NUM = {'7091647': '3135314'};
const mismoNum = t => String(t).replace(/(?<!\d)\d{7}(?!\d)/g, n => MISMO_NUM[n] || n);
try { ['cna_estrella', 'cna_familia', 'cna_avisos', 'cna_grupo'].forEach(k => { const v = localStorage.getItem(k); if (v && mismoNum(v) !== v) localStorage.setItem(k, mismoNum(v)); }); } catch (e) { /* sin almacenamiento */ }
try { if (mismoNum(location.hash) !== location.hash) history.replaceState(null, '', location.pathname + location.search + mismoNum(location.hash)); } catch (e) { /* nada */ }
function idEstrella() {
  if (DATA.estrella_fija) return String(DATA.estrella_fija);
  const q = new URLSearchParams(location.search).get('nadador') && mismoNum(new URLSearchParams(location.search).get('nadador'));
  if (q && Object.hasOwn(SW, q)) { try { localStorage.setItem(ESTRELLA_LS, q); } catch (e) {} return q; }
  try {
    const v = localStorage.getItem(ESTRELLA_LS);
    if (v && Object.hasOwn(SW, v)) return v;
    if (v) localStorage.removeItem(ESTRELLA_LS);   // guardado que ya no existe: se descarta
  } catch (e) {}
  return null;
}
DATA.swimmers.forEach(s => { s.benicio = false; });
const BEN_ID = idEstrella();
if (BEN_ID) SW[BEN_ID].benicio = true;
const BEN = BEN_ID ? SW[BEN_ID] : null;
const ESTRELLA_ELEGIBLE = !DATA.estrella_fija;
const nombreCorto = s => esc(String(s.n).split(' ')[0]);
/* ¿Entre quiénes es un puesto en una competición? Desde la 26-27, Infantil, Junior y Absoluto se clasifican por CATEGORÍA; Alevín y menores, y las
   temporadas anteriores, por AÑO de nacimiento. Devuelve la frase que va detrás de «3º de 40»: «en Infantil» / «nacidas en 2012». */
const CAT_PUESTO = {INF: 'Infantil', JUN: 'Junior', ABS: 'Absoluto'};
function puestoGrupo(g, y, cat, fecha) {
  if (String(fecha || '') >= '2026-09-01' && CAT_PUESTO[cat]) return 'en ' + CAT_PUESTO[cat];
  return (g === 'F' ? 'nacidas' : 'nacidos') + ' en ' + y;
}
/* Familia: una misma familia puede seguir a varios hijos; el «activo» es la ★ de siempre. Se guarda solo en este dispositivo. */
const FAMILIA_LS = 'cna_familia';
function familiaIds() {
  try { const L = JSON.parse(localStorage.getItem(FAMILIA_LS) || '[]'); return (Array.isArray(L) ? L : []).map(String).filter(x => Object.hasOwn(SW, x)).slice(0, 6); } catch (e) { return []; }
}
function guardarFamilia(L) { try { localStorage.setItem(FAMILIA_LS, JSON.stringify([...new Set(L.map(String))].slice(0, 6))); } catch (e) {} }
/* «Cambiar»: sustituye al nadador que se ve ahora por otro (el anterior deja de seguirse); si no se elige a nadie, no cambia nada. */
function cambiarNadador(id) {
  if (BEN && String(BEN.id) !== String(id)) { guardarFamilia(familiaIds().filter(x => x !== String(BEN.id))); avisosQuitar(BEN.id); }
  elegirEstrella(id);
}
function elegirEstrella(id) {
  try { if (id) localStorage.setItem(ESTRELLA_LS, String(id)); else localStorage.removeItem(ESTRELLA_LS); } catch (e) {}
  if (id) guardarFamilia([...familiaIds(), id]);
  location.hash = '#mi';   // con nadador, su pantalla; sin él (Cambiar), el selector
  location.reload();
}
/* Añade a otro hijo o hija a «Mi nadador» sin cambiar el principal; vuelve a Mi nadador, donde aparece junto a los demás. */
function anadirHijo(id) {
  const base = familiaIds(); if (BEN && !base.includes(String(BEN.id))) base.unshift(String(BEN.id));   // el principal siempre está en la lista
  guardarFamilia([...base, id]);
  location.hash = '#mi'; location.reload();
}
/* Al dejar de seguir a un nadador también se le quitan los avisos del móvil (en este móvil y en el servidor de avisos). Si no hay conexión,
   se puede quitar desde la página «Avisos en el móvil». */
async function avisosQuitar(id) {
  try {
    const L = JSON.parse(localStorage.getItem('cna_avisos') || 'null');
    if (!L) return;
    const seguia = (L.ids || []).includes(String(id));
    L.ids = (L.ids || []).filter(x => x !== String(id));
    if (L.nombres) delete L.nombres[String(id)]; if (L.cats) delete L.cats[String(id)];      // se olvida también su nombre: ya no aparece en la lista de avisos
    localStorage.setItem('cna_avisos', JSON.stringify(L));
    if (!seguia) return;      // no tenía avisos activos: no hay nada que cambiar en el servidor
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription(); if (!sub) return;
    const P = typeof DIR_PROXY === 'string' && DIR_PROXY ? DIR_PROXY : 'https://cna-directo.andrescovidelpi.workers.dev', llamar = (a, o) => fetch(P + '/?push=' + a, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(o)}).then(r => r.json());
    const est = await llamar('estado', {endpoint: sub.endpoint}); if (!est.activo) return;
    await llamar('alta', {sub: sub.toJSON(), ids: L.ids, cats: [...new Set(L.ids.map(i => (L.cats || {})[i]).filter(Boolean))], tipos: est.tipos});
  } catch (e) { /* sin conexión: queda para la página de avisos */ }
}
function quitarDeFamilia(id) {
  const resto = familiaIds().filter(x => x !== String(id));
  guardarFamilia(resto);
  try { if (String(id) === String(BEN_ID)) { if (resto.length) localStorage.setItem(ESTRELLA_LS, resto[0]); else localStorage.removeItem(ESTRELLA_LS); } } catch (e) {}   // si quedan otros hijos, pasa a verse el primero (no se queda sin nadador)
  Promise.race([avisosQuitar(id), new Promise(ok => setTimeout(ok, 3000))]).finally(() => { location.hash = '#mi'; location.reload(); });
}
/* Objetivos privados: un tiempo que la familia se pone para una prueba y piscina; se guardan solo en este dispositivo y no
   salen en ningún ranking. {«prueba|piscina»: centésimas} */
const objLS = id => 'cna_obj_' + id;
function objPriv(id) { try { const o = JSON.parse(localStorage.getItem(objLS(id)) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function objFijar(id, ev, pool, cs) { const o = objPriv(id), k = ev + '|' + pool; if (cs > 0) o[k] = cs; else delete o[k]; try { localStorage.setItem(objLS(id), JSON.stringify(o)); } catch (e) {} }
/* «2:50.00», «50.5», «1:05,30» → centésimas (null si no es un tiempo) */
function parseCs(t) {
  const m = /^\s*(?:(\d{1,2})[:.])?(\d{1,2})[.,](\d{1,2})\s*$/.exec(String(t || '')) || /^\s*(?:(\d{1,2}):)?(\d{1,2})\s*$/.exec(String(t || ''));
  if (!m) return null;
  const min = m[1] ? +m[1] : 0, seg = +m[2], cen = m[3] ? +String(m[3]).padEnd(2, '0') : 0;
  return seg < 60 && cen < 100 ? (min * 60 + seg) * 100 + cen : null;
}
/* Glosario: un «?» junto a un término técnico abre su explicación en una línea (se maneja en graficos.js) */
const GLOSARIO = {
  pts: ['Puntos World Aquatics', 'Una escala internacional que permite comparar marcas de pruebas, piscinas y edades distintas. 1000 puntos = récord del mundo.'],
  nivel: ['Nivel', 'Media de los puntos World Aquatics de sus 3 mejores pruebas en esa temporada. Sirve para ver su evolución global.'],
  mediana: ['Mediana', 'El tiempo del nadador del medio del grupo: la mitad nada más rápido y la otra mitad más lento. Se ve menos afectada por casos extremos que la media.'],
  constancia: ['Constancia', 'Lo parecidos que son sus tiempos de una serie a otra. Se mide con la desviación típica (±): lo que se suele separar de su tiempo medio. Menos segundos = más constante.'],
  ritmo: ['Ritmo de 200 / de 400', 'Lo que tardaría en cada tramo si nadara a la velocidad media de su mejor 200 o 400. Sirve para saber si una serie va a su ritmo.'],
  caida: ['Caída', 'La diferencia entre su tramo más rápido y el más lento. Una caída pequeña indica que reparte bien el esfuerzo.'],
  split: ['Split negativo', 'Nadar la segunda mitad más rápido que la primera. Es la señal de una carrera bien repartida.'],
  parcial: ['Parciales', 'El tiempo en cada tramo de la carrera (por ejemplo, cada 50 m). El primer tramo es más rápido porque lleva la salida.'],
  rota: ['Rota', 'Una serie partida en tramos con descansos. El tiempo que se guarda es el neto, sin contar los descansos.'],
  cto: ['Cto. (Campeonato)', 'Campeonato de Andalucía o de España. «Cto. España» = Campeonato de España.'],
  top: ['Top-10 / top-8', 'Estar entre los 10 (o los 8) mejores de su año de nacimiento en un ranking o en un campeonato.'],
  presencias: ['Presencias', 'Cuántas veces un club mete a un nadador entre los 8 primeros de su año en cada prueba. Sirve para comparar clubes.'],
  inscripcion: ['Inscripción', 'El tiempo con el que el nadador se apunta a la competición. La federación usa su mejor marca de cualquier piscina, por eso a veces es de 50 m aunque la competición sea en 25 m.'],
  serie: ['Serie', 'Cada tanda de una prueba. En una prueba con muchos nadadores se nada por series; el puesto final se decide por tiempo entre todas.'],
  piscina: ['Piscina de 25 m y de 50 m', 'En 25 m hay más giros y salen tiempos más rápidos que en 50 m. Para seguir a un nadador que cambia de piscina, la web pasa los tiempos de 50 m a 25 m restando los segundos de la tabla de la RFEN y los marca con «≈». Es orientativo: para mínimas, récords y rankings cuenta siempre la marca real.'],
  pb: ['Mejor marca personal (★)', 'Su mejor tiempo hasta ahora en esa prueba y esa piscina. La estrella marca cuando lo mejora.'],
  puesto: ['Puesto', 'En una competición, el puesto OFICIAL es el de la clasificación de la federación, que agrupa por tramos de edad (por ejemplo «14-90 años» = todos los de 14 años o más juntos). «En su año» es el puesto solo entre los nacidos en su mismo año.'],
  categorias: ['Categorías 2026-27 (RFEN)', 'Prebenjamín 2018-2019 · Benjamín 2016-2017 · Alevín 2014-2015 · Infantil 2012-2013 · Júnior 2009-2011 · Sub20 2007-2008 · Absoluta: todas las edades. En los rankings de la RFEN se filtra por año de nacimiento.'],
};
const glos = (k, txt) => GLOSARIO[k] ? `<span role="button" tabindex="0" class="glos" data-glos="${k}" aria-label="Qué es: ${esc(txt || GLOSARIO[k][0])}">?</span>` : '';
const SEXO = {M: 'Masc.', F: 'Fem.'};
const SEXO_TXT = {M: 'Masculino', F: 'Femenino'};
/* Banderas dibujadas (no emoji: el emoji 🇪🇸 sale como «ES» en Windows y Andalucía no tiene emoji) */
const bandera = (cols, t) => `<svg class="flag" viewBox="0 0 18 12" width="18" height="12" role="img" aria-label="${t}"><title>${t}</title>` +
  cols.map(([y, h, f]) => `<rect y="${y}" width="18" height="${h}" fill="${f}"/>`).join('') + '<rect width="18" height="12" fill="none" stroke="rgba(0,0,0,.25)" stroke-width=".8"/></svg>';
const FLAG_ES = bandera([[0, 3, '#AA151B'], [3, 6, '#F1BF00'], [9, 3, '#AA151B']], 'España');
const FLAG_AN = bandera([[0, 4, '#007A3D'], [4, 4, '#FFFFFF'], [8, 4, '#007A3D']], 'Andalucía');
/* Niveles de una marca: España y Andalucía con su bandera, Málaga con punto azul */
const NIVEL_NOM = {es: 'España', an: 'Andalucía', ma: 'Málaga'};
const MA_DOT = '<span class="ma-dot" role="img" aria-label="Málaga" title="Málaga"></span>';
const nivelHTML = lv => lv === 'es' ? FLAG_ES : lv === 'an' ? FLAG_AN : MA_DOT;
/* Ranking (borde fino + barras) ≠ Campeonato (relleno + copa; oro/plata/bronce si es podio) */
const badgeRanking = (lv, pos, ev) => `<span class="bdg rk">${ico('barras')}${pos}º ranking ${NIVEL_NOM[lv]} · ${esc(ev)}</span>`;
const badgeCto = (lv, pos, ev) => `<span class="bdg ch ${pos >= 1 && pos <= 3 ? 'p' + pos : 'px'}">${ico('copa')}${pos}º Cto. ${NIVEL_NOM[lv]} · ${esc(ev)}</span>`;
/* Modo de la página: 'acuatico' (predeterminado) o 'clara' (solo si el usuario la eligió); los valores antiguos 'normal' y 'agua' no cuentan */
const MODO_LS = 'cna_modo';
function leerModo() {
  try {
    const v = localStorage.getItem(MODO_LS);
    return v === 'clara' ? 'clara' : 'acuatico';     // acuático por defecto; «Claro» solo si se eligió (el valor antiguo 'normal' era el predeterminado de antes: no cuenta como elección)
  } catch (e) { return 'acuatico'; }
}
function guardarModo(m) { try { localStorage.setItem(MODO_LS, m); } catch (e) {} }
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const SEASON_NEW = '2026-09-01';
const STROKES = ['Libre', 'Espalda', 'Braza', 'Mariposa', 'Estilos'];

/* ── formato ── */
const fmt = tFmt;                                   // el formato y los colores de los tiempos, en tiempos.js
const secs = cs => tNum(Math.abs(cs) / 100);
const pctTxt = p => tSg(p) + tNum(Math.abs(p), 1) + '%';
/* Lleva el elemento justo debajo de lo que queda fijo arriba (cabecera y, en móvil, las pestañas pegajosas) */
function irAElemento(el, suave = true) {
  if (typeof soltarVuelta === 'function') soltarVuelta();
  const tapa = [...document.querySelectorAll('.cab, .tabs')].filter(x => /fixed|sticky/.test(getComputedStyle(x).position))
    .reduce((a, x) => Math.max(a, x.classList.contains('tabs') ? parseFloat(getComputedStyle(x).top) + x.offsetHeight : x.offsetHeight), 0);
  window.scrollTo({top: scrollY + el.getBoundingClientRect().top - tapa - 12, behavior: suave ? 'smooth' : 'auto'});
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const club = c => esc(String(c).replace(/^C\.?\s?D\.?\s?N\.?\s?|^C\.?\s?N\.?\s?|^CLUB NATACION /i, '').trim()).slice(0, 26);
const corto = n => { const p = String(n).split(' '); let i = 1; while (i < p.length - 1 && /^(de|del|la|las|los|van|von|der)$/i.test(p[i])) i++; return esc(p.slice(0, i + 1).join(' ')); };   // nombre y primer apellido, con sus partículas («Martín de las Nieves»)
const posB = (p, t) => `<span class="pos ${p == 1 ? 'p1' : p == 2 ? 'p2' : p == 3 ? 'p3' : p <= 10 ? 'p10' : ''}">${p}º</span>${t ? `<span class="of">/${t}</span>` : ''}`;
const dfmt = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(2, 4) : '—';
const dcls = d => !d ? '' : d >= SEASON_NEW ? 'new' : d < '2026-01-01' ? 'old' : '';
const dtag = d => `<span class="dt ${dcls(d)}" title="${d >= SEASON_NEW ? 'Temporada 26-27' : d < '2026-01-01' ? 'Marca de hace tiempo' : 'Temporada 25-26'}">${dfmt(d)}</span>`;
const strokeOf = ev => ev.split(' ').slice(1).join(' ');
const distOf = ev => +ev.split(' ')[0];
const catOf = key => DATA.cats.find(c => c.key === key);
const scopeKey = (s, sk) => sk === 'y' ? `${s.g}|${s.y}` : `${s.g}|${s.cat}`;
const scopeLbl = (s, sk) => sk === 'y' ? `nacidos en ${s.y}` : `${s.catl} ${SEXO_TXT[s.g].toLowerCase()} (${s.cat === 'ABS' ? 'todas las edades' : (catOf(s.cat) || {}).yt || ''})`;
/* «Alevín 1º año» (los absolutos no tienen año dentro de la categoría) y años de una categoría («2014-2015», «2008 y ant.») */
const catAnyo = s => (s.catl ? (s.cy ? `${s.catl} ${s.cy}º año` : s.catl) : 'fuera de categoría') + (s.y === 2007 || s.y === 2008 ? ' · Sub20' : '');   // Sub20 = nacidos en 2007-2008 (RFEN 2026-27); compiten como Absolutos
const catYrs = c => c.yt || c.yrs.join('-');
/* Dirección de la pantalla de un nadador: #mi/<sub> si es «mi nadador», #nadador/<id>/<sub> si no (el resumen va sin sub) */
const fichaHref = (s, sub) => (s.benicio ? '#mi' : `#nadador/${s.id}`) + (sub && sub !== 'resumen' ? '/' + sub : '');

/* ── Piscinas de 25 y 50 m ──
   Por defecto, todas juntas (convertidas a una sola piscina); o solo las marcas de 25 m, o solo las de 50 m.
   La conversión suma o resta los segundos de la tabla de la RFEN (piscinas.js, pasarPiscina).
   Es una equivalencia orientativa; los rankings y las mínimas oficiales siguen siendo por piscina. */
const PISC_LS = 'cna_piscina2';   // «2»: antes se guardaba otra cosa (separadas / todo a 25 / todo a 50) y todos vuelven al valor por defecto
let PISC = (() => { try { return localStorage.getItem(PISC_LS) || 'jun'; } catch (e) { return 'jun'; } })();
const piscDestino = () => PISC === 'jun' ? '25m' : null;                       // junto: piscina a la que se convierte todo
const piscSolo = () => PISC === '50' ? '50m' : PISC === '25' ? '25m' : null;   // solo: la única piscina que se enseña, sin convertir
const conv = pasarPiscina;
function piscSeg() {
  return `<div class="seg" data-pisc title="«Todas juntas» convierte las marcas de 50 m a su equivalente en 25 m (tabla de la RFEN); «Solo» enseña únicamente las marcas reales de esa piscina">${[['jun', 'Todas juntas'], ['25', 'Solo 25 m'], ['50', 'Solo 50 m']]
    .map(([v, l]) => `<button data-v="${v}" class="${PISC === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
}
function bindPisc(root) {
  /* al cambiar de piscina se redibuja la pantalla: el selector (y con él la gráfica) se queda en el mismo sitio de la pantalla, no salta */
  root.querySelectorAll('[data-pisc] button').forEach(b => b.onclick = () => {
    const sel = b.closest('[data-pisc]'), cont = sel && sel.parentElement, idx = cont ? [...document.querySelectorAll('[data-pisc]')].indexOf(sel) : -1;
    const top0 = sel ? sel.getBoundingClientRect().top : null;
    PISC = b.dataset.v; try { localStorage.setItem(PISC_LS, PISC); } catch (e) {} route();
    if (top0 === null) return;
    const ajusta = () => { const n = document.querySelectorAll('[data-pisc]')[Math.max(0, idx)]; if (n) window.scrollBy(0, n.getBoundingClientRect().top - top0); };
    ajusta(); setTimeout(ajusta, 250); setTimeout(ajusta, 700); });
}
/* mejor marca de una prueba convertida a la piscina elegida: [cs equivalente, cs original, piscina original, fecha] */
function mejorConv(s, e) {
  const to = piscDestino(); if (!to) return null;
  let m = null;
  e.h.forEach(x => { const c = conv(x[1], x[2], to, s.g, e.e); if (c !== null && (!m || c < m[0])) m = [c, x[1], x[2], x[0]]; });
  return m;
}

/* mejor marca por piscina válida para las mínimas del Cto. de España: en el periodo y con crono electrónico (x[10] = 'E').
   También devuelve la mejor marca manual del periodo si es mejor (no acredita, se avisa). */
function bestMinimas(e) {
  const o = {}, man = {};
  e.h.forEach(x => { if (x[8] || x[0] < MIN_DESDE || x[0] > MIN_HASTA) return;
    const t = x[10] === 'E' ? o : man; if (!t[x[2]] || x[1] < t[x[2]][1]) t[x[2]] = x; });
  return {o, man};
}

/* mini gráfico de evolución (piscina de su mejor marca); abajo = más rápido */
function spark(h, w = 90, hgt = 26) {
  if (!h || h.length < 2) return '';
  const v = h.map(x => x[1]), mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1;
  const pts = v.map((y, i) => `${(3 + i / (v.length - 1) * (w - 6)).toFixed(1)},${(3 + (mx - y) / r * (hgt - 6)).toFixed(1)}`).join(' ');
  const last = pts.split(' ').pop().split(',');
  return `<svg width="${w}" height="${hgt}" aria-hidden="true"><polyline fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" points="${pts}"/><circle cx="${last[0]}" cy="${last[1]}" r="3" fill="#ffd60a"/></svg>`;
}

/* filas de chips de filtro: opts = [[valor, texto, n?]] */
function chipsHTML(name, opts, cur) {
  return `<div class="chips" data-chips="${name}">${opts.map(([v, t, n]) =>
    `<button class="chip ${String(v) === String(cur) ? 'on' : ''}" data-v="${v}">${t}${n !== undefined ? ` <span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
}
/* Opciones cortas (sexo, nivel…) como chips dentro de la hoja de filtros, con su etiqueta encima (mismo data-chips que el desplegable) */
function chipsSel(name, label, opts, cur) {
  return `<div class="fsel fsel-chips"><span>${label}</span>${chipsHTML(name, opts, cur)}</div>`;
}
/* Filtros compactos: un desplegable por filtro, agrupados en una barra resumida («Masc · 2015 · 100 Braza · Andalucía»).
   Con «Cambiar» se abren los desplegables; al elegir, la pantalla se vuelve a pintar y la barra se queda cerrada.
   selHTML: un desplegable (mismo nombre que los chips: onChips(root, name, fn) sirve para los dos). */
function selHTML(name, label, opts, cur) {
  return `<label class="fsel"><span>${label}</span><select data-chips="${name}" aria-label="${label}">${opts.map(([v, t]) =>
    `<option value="${esc(String(v))}"${String(v) === String(cur) ? ' selected' : ''}>${esc(String(t))}</option>`).join('')}</select></label>`;
}
/* Estado abierto/cerrado de cada barra (en memoria): al elegir un filtro la pantalla se repinta, y la barra debe quedarse como estaba
   para poder elegir todo seguido; solo se cierra cuando se toca «Ver…» (o «Cerrar»). porDefecto: cómo sale la primera vez. */
const FBAR_EST = {};
function filtrosBarra(resumen, panel, clave, porDefecto = false, okTxt = 'Ver resultados') {
  const ab = clave && clave in FBAR_EST ? FBAR_EST[clave] : porDefecto;
  return `<div class="fbar${ab ? ' abierta' : ''}" data-fbar data-fbar-k="${esc(clave || '')}"><button type="button" class="fbar-b" aria-expanded="${ab}" data-fbar-t><span class="fbar-t">${resumen}</span><b class="fbar-c">${ab ? 'Cerrar' : 'Cambiar'}</b></button>
    <div class="fbar-p"${ab ? '' : ' hidden'}>${panel}<button type="button" class="btn fbar-ok" data-fbar-t>${okTxt}</button></div></div>`;
}
function fbarAlternar(el) {
  const bar = el.closest('.fbar'); if (!bar) return;
  const p = bar.querySelector('.fbar-p'), ab = p.hidden;
  p.hidden = !ab; bar.classList.toggle('abierta', ab); bar.classList.toggle('hoja', ab);   // al pulsar «Cambiar» se abre como hoja desde abajo; si sale abierta de inicio, queda en la pantalla
  const b = bar.querySelector('.fbar-b'); b.setAttribute('aria-expanded', ab); b.querySelector('.fbar-c').textContent = ab ? 'Cerrar' : 'Cambiar';
  if (bar.dataset.fbarK) FBAR_EST[bar.dataset.fbarK] = ab;
  if (!ab) bar.scrollIntoView({block: 'nearest'});
}
/* Selector de prueba: dos desplegables (estilo y, a su lado, la distancia de ese estilo) para no tener una lista enorme.
   evs = pruebas disponibles (en orden de preferencia); n = {prueba: texto a mostrar} opcional.
   plano = true → solo los dos desplegables (para meterlos en otra barra); si no, con su propia barra resumida. */
function pruebaSel(name, evs, cur, n, etiqueta = 'Prueba', plano = false) {
  if (!evs.length) return '';
  if (!evs.includes(cur)) cur = evs[0];
  const est = STROKES.filter(st => evs.some(e => strokeOf(e) === st)), stCur = strokeOf(cur);
  const dist = evs.filter(e => strokeOf(e) === stCur).sort((a, b) => distOf(a) - distOf(b));
  const valorDe = st => { const de = evs.filter(e => strokeOf(e) === st); return de.find(e => distOf(e) === distOf(cur)) || de[0]; };   // al cambiar de estilo se mantiene la distancia si existe
  const dos = `<div class="fsel2">${selHTML(name, 'Estilo', est.map(st => [valorDe(st), st]), cur)}${selHTML(name, 'Distancia', dist.map(e => [e, `${distOf(e)} m${n && n[e] !== undefined && n[e] !== '' ? ' · ' + n[e] : ''}`]), cur)}</div>`;
  return plano ? dos : `<div class="flt psel">${filtrosBarra(`${etiqueta}: <b>${esc(cur)}</b>`, dos, 'ps|' + name + '|' + location.hash.split('?')[0])}</div>`;
}
/* Compacta, en TODAS las pantallas, los filtros hechos con botones («chips»): cada grupo de 2 o más filtros seguidos (o uno solo con más de
   5 opciones) se convierte en una barra resumida con desplegables. Los botones originales se quedan ocultos y el desplegable «pulsa» el
   botón que toca, así que cada pantalla sigue haciendo lo mismo que antes. Se puede llamar muchas veces (marca lo ya compactado). */
function compactarFiltros(raiz) {
  if (!raiz || !raiz.querySelectorAll) return;
  const grupo = f => f.children.length === 2 && f.children[0].classList.contains('flt-l') ? f.children[1] : null;
  const chipsDe = f => { const c = grupo(f); return c && c.classList.contains('chips') && !c.classList.contains('sub') && c.dataset.chips ? c : null; };
  [...raiz.querySelectorAll('.flt:not([data-fc])')].forEach(f => {
    if (f.dataset.fc || !chipsDe(f) || f.closest('.fbar,#modal')) return;
    const run = [f], envolturas = [];   // envolturas: cuadrículas (.grid) que solo contienen filtros: se ocultan enteras
    for (let n = f.nextElementSibling; n; n = n.nextElementSibling) {
      if (n.classList.contains('flt') && !n.dataset.fc && chipsDe(n)) run.push(n);
      else if (n.classList.contains('grid') && n.children.length && [...n.children].every(h => h.classList.contains('flt') && !h.dataset.fc && chipsDe(h))) { run.push(...n.children); envolturas.push(n); }
      else break;
    }
    const nOpc = run.reduce((a, x) => a + chipsDe(x).querySelectorAll('.chip').length, 0);
    if (run.length < 2 && nOpc <= 5) { run.forEach(x => { x.dataset.fc = '0'; }); return; }
    const txt = b => { const c = b.cloneNode(true); c.querySelectorAll('.n,svg,.flag').forEach(n => n.remove()); return c.textContent.replace(/\s+/g, ' ').replace(/^★\s*/, '').trim(); };
    const partes = [], selects = [];
    run.forEach((x, i) => {
      const ch = chipsDe(x), bs = [...ch.querySelectorAll('.chip')], on = bs.find(b => b.classList.contains('on')) || bs[0], et = x.children[0].textContent.trim();
      partes.push(on ? txt(on) : '');
      selects.push(`<label class="fsel"><span>${esc(et)}</span><select data-fc-i="${i}" aria-label="${esc(et)}">${bs.map((b, k) => { const n = b.querySelector('.n');
        return `<option value="${k}"${b === on ? ' selected' : ''}>${esc(txt(b) + (n ? ' (' + n.textContent.trim() + ')' : ''))}</option>`; }).join('')}</select></label>`);
      x.dataset.fc = '1'; x.classList.add('fc-oculto');
    });
    const bar = document.createElement('div'); bar.className = 'flt fc-barra';
    bar.innerHTML = filtrosBarra(partes.filter(Boolean).map(esc).join(' · ') || 'Filtros', `<div class="fgrid">${selects.join('')}</div>`, 'fc|' + location.hash.split('?')[0] + '|' + (raiz.querySelectorAll('.fc-barra').length));
    envolturas.forEach(w => w.classList.add('fc-oculto'));
    run[0].parentNode.insertBefore(bar, run[0]);
    bar.querySelectorAll('select').forEach(sel => sel.onchange = () => { const b = chipsDe(run[+sel.dataset.fcI]).querySelectorAll('.chip')[+sel.value]; if (b) b.click(); });
  });
}
function onChips(root, name, fn) {
  root.querySelectorAll(`[data-chips="${name}"] .chip`).forEach(b => b.onclick = () => fn(b.dataset.v));
  root.querySelectorAll(`select[data-chips="${name}"]`).forEach(x => x.onchange = () => fn(x.value));
}

/* Primera posta de un relevo: es marca oficial (ficha, mínimas y récords), pero no entra en los rankings ni en sus puntos.
   x[11] = relevo en el que la hizo. Si la MEJOR marca de la prueba es una de ellas, e.posta = relevo y e.ri = su mejor marca individual (o null). */
const marcaRk = e => e.posta ? e.ri : e;
const postaTag = r => r ? `<span class="posta-tag" title="La hizo abriendo el relevo ${esc(r)}. El tiempo de quien abre un relevo es marca oficial.">1.ª posta de relevo</span>` : '';
/* aviso junto a los puestos cuando no son los de la marca que se enseña */
const postaRk = e => !e.posta ? '' : e.ri ? `Puestos con ${fmt(e.ri.cs)} individual` : 'Sin puesto: aún sin marca individual';

/* estadísticas de club (KPIs) */
function kpisClub(list) {
  let t10 = 0, podAn = 0, oroMa = 0;
  list.forEach(s => s.ev.forEach(e => { const r = e.rk.y || {};
    if (r.es && r.es[0] <= 10) t10++; if (r.an && r.an[0] <= 3) podAn++; if (r.ma && r.ma[0] == 1) oroMa++; }));
  // podios (1º-3º) en Campeonatos de Andalucía y de España, puesto real en la competición
  const ids = new Set(list.map(s => s.id));
  const ctoPod = (DATA.destacados || []).filter(x => ids.has(x.id) && x.pos <= 3).length;
  return {t10, podAn, oroMa, ctoPod};
}

/* Datos de «importancia» de un nadador: campeonatos de España nadados (no cuenta la Copa de Clubes),
   prueba con su mejor puesto en el ranking de España (entre los de su año) y prueba de más puntos. */
const CTO_ES = /\b(cto|campeonato)\b.*espa[ñn]a/i;
function nadImp(s) {
  const ctos = new Set(); let evEs = null, evPts = null;
  s.ev.forEach(e => {
    e.h.forEach(x => { if (CTO_ES.test(x[3] || '') && !/clubes/i.test(x[3])) ctos.add(x[3]); });
    const r = (e.rk.y || {}).es, rb = evEs && evEs.rk.y.es;
    const m = marcaRk(e); if (!m) return;      // solo tiene la primera posta de un relevo: sin ranking
    const x = m === e ? e : Object.assign({}, e, m);      // la prueba con su marca individual, la de los puestos y los puntos
    if (r && (!rb || r[0] < rb[0] || (r[0] === rb[0] && x.pts > evEs.pts))) evEs = x;
    if (!evPts || x.pts > evPts.pts) evPts = x;
  });
  return {ctoEs: ctos.size ? [...ctos] : null, evEs: evEs || evPts, evPts, esPos: evEs ? evEs.rk.y.es[0] : 1e9};
}
/* Órdenes de nadadores que usa toda la página (fichas del club y ventanas de detalle).
   «Importancia» (por defecto): 1º quien ha nadado un Campeonato de España, 2º su mejor puesto
   en el ranking de España (entre los de su año), 3º los puntos World Aquatics. */
const ORDEN_NAD = {
  imp: (a, b) => (b.ctoEs ? 1 : 0) - (a.ctoEs ? 1 : 0) || a.esPos - b.esPos || b.best - a.best,
  pts: (a, b) => b.best - a.best || a.esPos - b.esPos,
  es: (a, b) => a.esPos - b.esPos || b.best - a.best,
  np: (a, b) => b.np - a.np || b.best - a.best,
  y: (a, b) => b.y - a.y || b.best - a.best,
  n: (a, b) => a.n.localeCompare(b.n)};
const ORDEN_NAD_TXT = [['imp', 'Importancia'], ['pts', 'Puntos'], ['es', 'Puesto en España'], ['np', 'Nº de pruebas'], ['y', 'Año'], ['n', 'Nombre']];
DATA.swimmers.forEach(s => Object.assign(s, nadImp(s)));   // se calcula una vez al cargar
const ctoTag = s => s.ctoEs ? ` <span class="cto-es" title="Ha nadado: ${esc(s.ctoEs.join(' · '))}">${FLAG_ES} Cto. España</span>` : '';

// Firma del autor: en el pie de la barra lateral y al final de la pantalla Club
const FIRMA = '<a class="firma-l" href="https://www.instagram.com/andresvazquez11/" target="_blank" rel="noopener">Desarrollado por @andresvazquez11</a>';

/* Buscador de nadadores del club: escribe un nombre y lleva a su ficha */
const sinAc = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function buscadorHTML(id, ph) {
  return `<div class="buscador"><input class="search" id="${id}" type="search" placeholder="${ph || 'Busca a cualquier nadador del club…'}" autocomplete="off">
    <div class="bus-res" id="${id}-r" hidden></div></div>`;
}
function bindBuscador(id) {
  const inp = document.getElementById(id), res = document.getElementById(id + '-r'); if (!inp) return;
  inp.oninput = () => {
    const q = sinAc(inp.value.trim());
    if (q.length < 2) { res.hidden = true; return; }
    const L = DATA.swimmers.filter(s => sinAc(s.n).includes(q)).sort((a, b) => a.n.localeCompare(b.n)).slice(0, 8);
    res.innerHTML = L.length ? L.map(s => `<a href="${fichaHref(s)}">${s.benicio ? '★ ' : ''}<b>${esc(s.n)}</b> <span class="of">${s.y} · ${SEXO[s.g]} · ${s.catl || ''}</span></a>`).join('')
      : '<p class="small muted" style="padding:10px 12px">Ningún nadador del club con ese nombre.</p>';
    res.hidden = false;
  };
  // El desplegable se cierra solo: al elegir a un nadador (y se vacía el campo), con Esc, al pulsar fuera y al cambiar de página
  res.onclick = e => { if (e.target.closest('a')) { res.hidden = true; inp.value = ''; inp.blur(); } };
  inp.onkeydown = e => { if (e.key === 'Escape') { res.hidden = true; inp.blur(); } };
  inp.onfocus = () => { if (sinAc(inp.value.trim()).length >= 2 && res.innerHTML) res.hidden = false; };
  cierreBuscadores();
}
let _busCierre = false;
function cierreBuscadores() {   // una sola vez, aunque se monten varios buscadores
  if (_busCierre) return; _busCierre = true;
  const cerrar = () => document.querySelectorAll('.bus-res').forEach(r => { r.hidden = true; });
  document.addEventListener('click', e => { if (!e.target.closest('.buscador')) cerrar(); });
  window.addEventListener('hashchange', cerrar);
}

/* Relevos de un nadador: titular (T), en un equipo aún incompleto (I) o lo que le falta para entrar (F) */
function relevosDe(s, pools = ['mix']) {
  const c = REL.cats.find(x => x.key === s.cat); if (!c) return [];
  const out = [], yo = relPrincipal(s).id;
  c.rel.forEach(r => {
    if ((r.g !== 'X' && r.g !== s.g) || !r.of) return;   // solo relevos oficiales (de los Campeonatos de Andalucía y de España)
    pools.forEach(pl => {
      const P = relCalc(c, r, pl);
      const t = P.eq.find(x => x[0] === yo);
      if (t) out.push({r, pl, P, rol: P.tot ? 'T' : 'I', leg: t[2], cs: t[3]});
      else { const f = P.falta.find(x => x[0] === yo); if (f) out.push({r, pl, P, rol: 'F', leg: f[1], cs: f[2], need: f[3], gap: f[4]}); }
    });
  });
  return out;
}
const relId = r => (r.g + '-' + r.n).replace(/[^A-Za-z0-9]+/g, '-');
/* marca original (y su piscina) de un relevista: en el modo «25 y 50 m juntas» las marcas van convertidas a 50 m */
function relOrig(x) {
  const fila = x.rol === 'F' ? x.P.falta.find(f => f[2] === x.cs && f[1] === x.leg) : x.P.eq.find(e => e[2] === x.leg && e[3] === x.cs);
  if (x.pl === 'mix' && fila) return x.rol === 'F' ? {cs: fila[5] ?? x.cs, pl: fila[6] || ''} : {cs: fila[5], pl: fila[6]};
  return {cs: x.cs, pl: x.pl === 'mix' ? '' : x.pl};
}
/* Cómo se convierte el tiempo entre piscinas: la cuenta de una prueba, con una marca de ejemplo (cs, hecha en 50 m) */
function convCuenta(g, ev, cs) {
  const v = segPiscinas(g, ev); if (v === null) return '';
  return `<b>${fmt(cs)}</b> en 50 m − ${v.toFixed(2).replace('.', ',')} s = <b>${fmt(pasarPiscina(cs, '50m', '25m', g, ev))}</b> en 25 m`;
}
/* Los segundos de cada prueba, chicos y chicas */
function convTabla(g, ev) {
  const evs = Object.keys(TABLA_PISCINAS.M);
  return `<details class="conv-tab"><summary>Ver los segundos de cada prueba</summary><table class="rt"><tr><th>Prueba</th><th class="num">Chicos</th><th class="num">Chicas</th></tr>${evs.map(x =>
    `<tr${x === ev ? ' class="me"' : ''}><td>${x}</td>${['M', 'F'].map(q => `<td class="num">${segPiscinas(q, x).toFixed(2).replace('.', ',')} s</td>`).join('')}</tr>`).join('')}</table></details>`;
}
/* Nota con el sistema de conversión entre piscinas (se pone en todos los sitios donde se convierten tiempos).
   Con prueba y marca de 50 m, el ejemplo es la del propio nadador. */
function convNota(g, ev, cs50) {
  const suya = cs50 && segPiscinas(g, ev) !== null, G = suya ? g : 'M', E = suya ? ev : '100 Libre';
  return `<details class="tiny muted conv-nota"><summary>Cómo se convierte el tiempo entre piscinas</summary><p>En 25 m hay más virajes y se nada más rápido. Para comparar, a lo nadado en 50 m se le <b>restan</b> unos segundos fijos según la prueba (y se <b>suman</b> para pasar de 25 a 50 m).</p>
    <p>${suya ? 'Su caso' : 'Ejemplo'}, ${E}${suya ? '' : ' de chicos'}: ${convCuenta(G, E, suya ? cs50 : 7400)}.</p>
    <p>Los segundos son los de la tabla de conversión de la RFEN (normas 2022-23). Los tiempos calculados llevan «≈» y son orientativos: para mínimas, récords y rankings oficiales cuenta la marca real en su piscina.</p>${convTabla(G, suya ? ev : null)}</details>`;
}
/* Edad federativa: año en que TERMINA la temporada − año de nacimiento. La temporada va de octubre a septiembre,
   así que una marca de octubre de 2026 es de la 26-27 y cuenta con la edad de 2027 (Benicio, 2015 → 12 años). */
const finTemp = d => +String(d).slice(0, 4) + (+String(d).slice(5, 7) >= 10 ? 1 : 0);
const edadFecha = (d, y) => d && y ? finTemp(d) - y : null;
const edadTemp = (t, y) => `${2000 + +t.slice(2) - y} años`;
const edadTag = (d, y) => { const e = edadFecha(d, y); return e ? `<span class="edad">${e} años</span>` : ''; };

/* ── Lista compacta de ranking (móvil y escritorio): una línea por nadador que se despliega al pulsarla ──
   o = {pos, nom, sub, marca, pool, det: [[etiqueta, html]], acc: [[etiqueta, 'href="…"' | 'data-…="…"']], cls}
   cls: 'me' = nadador del club · 'yo' = el nadador elegido ("mi hijo", se ve más). Los textos ya van escapados. */
const rkFila = o => {
  const acc = (o.acc || []).map(([l, a]) => /^href=/.test(a) ? `<a class="rk-ver" ${a}>${l} ›</a>` : `<button type="button" class="rk-ver" ${a}>${l} ›</button>`).join('');
  const det = (o.det || []).map(([l, h]) => `<span class="rk-k"><i>${l}</i>${h}</span>`).join('');
  return `<div class="rk-r ${o.cls || ''}"><button type="button" class="rk-l" aria-expanded="false">
      <span class="rk-p">${o.pos}</span>
      <span class="rk-n"><b>${o.nom}</b>${o.sub ? `<small>${o.sub}</small>` : ''}</span>
      <span class="rk-m"><b>${o.marca}</b>${o.pool ? `<small>${o.pool}</small>` : ''}</span></button>
    <div class="rk-d" hidden>${det}${acc}</div></div>`;
};
const rkSep = () => '<div class="rk-sep" aria-hidden="true">· · ·</div>';
const rkLista = (filas, cls) => `<div class="rk ${cls || ''}">${filas.join('')}</div>`;
/* despliega/pliega cada línea (escritorio ancho: los detalles ya van a la vista y el botón no hace nada) */
function rkBind(root) {
  root.querySelectorAll('.rk-l').forEach(b => b.onclick = () => {
    const d = b.nextElementSibling, abre = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', abre ? 'true' : 'false'); d.hidden = !abre; });
}

/* Las tres herramientas de datos del club, juntas bajo «Rankings»: los rankings, los campeonatos (medallero) y comparar nadadores */
function rankingsNavHTML(actual) {
  return `<nav class="tabs seccion-nav" aria-label="Rankings, campeonatos y comparar">${[['rankings', 'Rankings', '#rankings', 'barras'], ['campeonatos', 'Campeonatos', '#campeonatos', 'copa'], ['comparar', 'Comparar nadadores', '#comparar', 'balanza']]
    .map(([k, l, h, i]) => `<a href="${h}" class="${k === actual ? 'on' : ''}"${k === actual ? ' aria-current="page"' : ''}>${ico(i)}<span>${l}</span></a>`).join('')}</nav>`;
}

/* Convención del club en SVG. El eje Y crece hacia abajo. */
function alturaTiempo(t,menor,mayor,arriba,abajo){
 return mayor===menor?(arriba+abajo)/2:arriba+(mayor-t)/(mayor-menor)*(abajo-arriba);
}
function etiquetaPiscina(pl){
 const m=String(pl).replace(/ /g,'');
 return ['25m','50m'].includes(m)?`<span class="pool-tag" aria-label="Piscina de ${m.slice(0,2)} metros">${m.slice(0,2)} m</span>`:'';
}
