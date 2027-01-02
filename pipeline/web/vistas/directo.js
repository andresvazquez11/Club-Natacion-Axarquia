/* Directo: competiciones de la Federación Andaluza (calendario, series y resultados) a partir de directo.json,
   que actualiza el proceso pipeline/fan_directo.py (cada 10 minutos de viernes a domingo, cada hora el resto).
   Además, a través del intermediario (directo-proxy, en Cloudflare), la web busca al momento la web de las competiciones
   de la semana que aún no la tienen y, durante una competición en curso, lee los resultados cada 30 s,
   los descomprime y los lee aquí mismo (misma forma que fan_directo.py). */

const DIR_PROXY = 'https://cna-directo.andrescovidelpi.workers.dev';   // intermediario (directo-proxy/worker.js en Cloudflare); vacío = solo directo.json

const DIR_ARCH = new Map();   // competiciones guardadas (carreras/<id>.json) ya convertidas a «lenex»: id → {lenex, titulo, fecha…} o null
let DIR = null, DIR_T = 0, DIR_RELOJ = null, DIR_REPINTAR = null, DIR_CL = {};   // DIR_CL = clasificación por clubes de toda la temporada (clasif_clubes.json)
/* Al volver a la pestaña, el directo se pone al día enseguida (mientras estaba oculta no se leía nada) */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (!document.hidden && DIR_RELOJ && DIR_REPINTAR) DIR_REPINTAR(); });
/* Solo enlaces seguros a la federación (los datos vienen de su web) */
const dirUrlOk = u => typeof u === 'string' && /^https:\/\/(www\.)?(fan\.es|fanatacion\.es)\//.test(u);
/* En curso / próxima / terminada según la fecha de hoy en este móvil (directo.json puede llevar horas sin actualizarse:
   así el día de la competición se empiezan a leer los resultados al momento aunque GitHub no haya pasado todavía) */
function dirEstadoHoy(c, antes, hoy = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.desde || '') || !/^\d{4}-\d{2}-\d{2}$/.test(c.hasta || '')) return antes;
  const h = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  return c.desde > h ? 'proxima' : c.hasta < h ? 'terminada' : 'en_curso';
}
/* Con el intermediario, los resultados en vivo van aparte cada 30 s; directo.json (calendario, series de base) solo cambia en GitHub
   cada 10 minutos: se vuelve a pedir cada 5 (con la misma dirección dentro de ese rato, el navegador solo comprueba si cambió) */
async function dirCargar(forzar) {
  if (DIR && Date.now() - DIR_T < 55e3 && (!forzar || DIR_PROXY)) return DIR;      // se comprueba cada minuto (con la copia al día solo cuesta unos 300 bytes)
  try {
    const r = await fetch('directo.json', {cache: 'no-cache'});      // misma dirección siempre: el servidor contesta «sin cambios» (304, sin descargar nada) si no hay nada nuevo
    if (r.ok) { const d = await r.json(); if (d && Array.isArray(d.competiciones)) { d.competiciones.forEach(c => { c.estado = dirEstadoHoy(c, c.estado); dirCerrarSiNadada(c); }); DIR = d; DIR_T = Date.now(); } }
    try { const q = await fetch('clasif_clubes.json?t=' + Math.floor(Date.now() / 6e5)); if (q.ok) DIR_CL = await q.json() || {}; } catch (e) { /* sin clasificaciones: no pasa nada */ }
    if (DIR) DIR.competiciones.forEach(c => { const k = DIR_CL[String(c.id)]; if (!c.clubes && k && k.url) c.clubes = k; });
  } catch (e) { /* sin conexión: lo último que hubiera */ }
  return DIR;
}
const dirDePdf = c => !!(c && c.lenex && c.lenex.origen === 'pdf');
/* sesiones con nombre (series en PDF o resultados en PDF de cada sede): se muestran tal cual, no como «Sesión N» */
const dirSesTexto = c => !!(c && c.lenex && ['pdf', 'web-pdf'].includes(c.lenex.origen));
const DIR_AVISO_PDF = '<p class="small dir-aviso">Series publicadas por la federación. Los tiempos y puestos aparecerán aquí en cuanto se nade.</p>';
/* «En directo» de verdad: es el día de la competición Y hay series o resultados que seguir (una competición de hoy sin series
   publicadas, p. ej. una prueba de larga distancia sin nadadores del club, no enciende el botón rojo ni el punto de la barra) */
const dirEnVivo = c => !!c && c.estado === 'en_curso' && !!(c.lenex || dirUrlOk(c.web));
/* Todas sus pruebas ya tienen clasificación (cada nadador con tiempo o estado) el último día: se acabó, no se actualizará más
   hasta los resultados definitivos (es lo mismo que hace la federación/el correo de resumen: grupo terminado) */
function dirTodoNadado(c) {
  const ps = (c && c.lenex && c.lenex.pruebas) || [];
  return ps.length > 0 && ps.every(p => (p.filas || []).length && p.filas.every(f => f.t || f.estado));
}
function dirCerrarSiNadada(c) {
  if (c && c.estado === 'en_curso' && c.hasta === dirHoy() && dirTodoNadado(c)) c.estado = 'terminada';
  return c;
}
const dirEnCurso = d => !!d && d.competiciones.some(dirEnVivo);

/* ── Lectura en directo del Lenex (results.lxf = zip con un XML) ── */
// Descomprime el primer archivo de un zip (deflate o sin comprimir) con las herramientas del navegador
async function dirUnzip(buf) {
  const v = new DataView(buf);
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;                 // fin del directorio central
  if (e < 0) throw new Error('zip no válido');
  const cd = v.getUint32(e + 16, true);
  if (v.getUint32(cd, true) !== 0x02014b50) throw new Error('zip no válido');
  const metodo = v.getUint16(cd + 10, true), tam = v.getUint32(cd + 20, true), loc = v.getUint32(cd + 42, true);
  const ini = loc + 30 + v.getUint16(loc + 26, true) + v.getUint16(loc + 28, true);
  const datos = new Uint8Array(buf, ini, tam);
  if (metodo === 0) return new TextDecoder().decode(datos);
  if (metodo !== 8) throw new Error('zip no admitido');
  const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(flujo).text();
}
const dirNorm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean).join(' ');
const dirCs = t => { const m = /(\d+):(\d+):(\d+)\.(\d+)/.exec(t || ''); if (!m) return null;
  const v = ((+m[1] * 60 + +m[2]) * 60 + +m[3]) * 100 + +String(m[4]).slice(0, 2).padEnd(2, '0'); return v || null; };
/* Tiempo de cada relevista: parciales acumulados (Map distancia → cs) y tiempo final → [4 tiempos] (null si falta un parcial) */
const dirPostas = (acu, total, dist) => { const fin = [1, 2, 3].map(i => acu.get(dist * i) ?? null).concat(total);
  return fin.map((b, i) => { const a = i ? fin[i - 1] : 0; return a !== null && b ? b - a : null; }); };
const DIR_ESTILO = {FREE: 'Libre', BACK: 'Espalda', BREAST: 'Braza', FLY: 'Mariposa', MEDLEY: 'Estilos'};
/* XML Lenex → {nombre, lugar, piscina, sesiones, pruebas} (como leer_lenex de pipeline/fan_directo.py).
   Nuestros nadadores: club «Axarquía» y nombre + año de nacimiento iguales a los de la web. */
function dirLeerLenex(xml) {
  if (/<!(DOCTYPE|ENTITY)/i.test(xml.slice(0, 4000))) throw new Error('Lenex no válido');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Lenex no válido');
  const nuestros = new Map(Object.values(SW).filter(s => s.n && s.y).map(s => [dirNorm(s.n) + '|' + s.y, String(s.id)]));
  const meet = doc.querySelector('MEET'), eventos = new Map(), sesiones = [];
  doc.querySelectorAll('SESSION').forEach(ses => {
    sesiones.push({n: ses.getAttribute('number'), fecha: ses.getAttribute('date'), nombre: ses.getAttribute('name') || ''});
    ses.querySelectorAll('EVENT').forEach(ev => {
      const st = ev.querySelector('SWIMSTYLE'), rel = +(st && st.getAttribute('relaycount')) || 1, dist = st ? st.getAttribute('distance') : '?';
      const estilo = DIR_ESTILO[st && st.getAttribute('stroke')] || (st && st.getAttribute('stroke')) || '';
      const heats = new Map([...ev.querySelectorAll('HEAT')].map(h => [h.getAttribute('heatid'), +h.getAttribute('number') || 0]));
      const cats = new Map();
      ev.querySelectorAll('AGEGROUP').forEach(ag => { const lo = ag.getAttribute('agemin'), hi = ag.getAttribute('agemax');
        const et = lo && lo !== '-1' ? (lo !== hi ? `${lo}-${hi} años` : `${lo} años`) : 'Absoluto';
        ag.querySelectorAll('RANKING').forEach(rk => { const l = +rk.getAttribute('place') || 0; cats.set(rk.getAttribute('resultid'), [et, l > 0 ? l : null]); }); });
      eventos.set(ev.getAttribute('eventid'), {id: ev.getAttribute('eventid'), num: +ev.getAttribute('number') || 0, nombre: (rel > 1 ? `${rel}x${dist} ${estilo}` : `${dist} ${estilo}`).trim(),
        sexo: ev.getAttribute('gender') || '', hora: ev.getAttribute('daytime') || '', sesion: ses.getAttribute('number'), fecha: ses.getAttribute('date'),
        estado: ev.getAttribute('status') || '', _heats: heats, _cats: cats, _dist: +dist || 0, filas: []});
    });
  });
  const fila = (res, nombre, club, nac, rfen, atletas) => { const ev = eventos.get(res.getAttribute('eventid')); if (!ev) return;
    const [cat, puesto] = ev._cats.get(res.getAttribute('resultid')) || ['', null];
    const parc = [...res.querySelectorAll('SPLIT')].map(x => dirCs(x.getAttribute('swimtime')));
    const f = {serie: ev._heats.get(res.getAttribute('heatid')) || 0, calle: +res.getAttribute('lane') || 0, n: nombre, club, nac,
      t: dirCs(res.getAttribute('swimtime')), ins: dirCs(res.getAttribute('entrytime')), puesto, cat, estado: res.getAttribute('status') || '', rfen, rt: dirRtLenex(res.getAttribute('reactiontime')), parc: parc.length ? parc : null};
    // relevos: los 4 relevistas en orden, con el tiempo de su posta (sale de los parciales), como leer_lenex en Python
    const pos = [...res.querySelectorAll('RELAYPOSITION')].sort((a, b) => (+a.getAttribute('number') || 0) - (+b.getAttribute('number') || 0));
    if (pos.length && atletas) {
      const acu = new Map([...res.querySelectorAll('SPLIT')].map(x => [+x.getAttribute('distance') || 0, dirCs(x.getAttribute('swimtime'))]));
      const t = ev._dist ? dirPostas(acu, f.t, ev._dist) : [];
      f.rel = pos.map((p, i) => { const [n, nac, rfen] = atletas.get(p.getAttribute('athleteid')) || ['?', null, null]; return {n, nac, rfen, t: t[i] ?? null}; });
    }
    ev.filas.push(f); };
  doc.querySelectorAll('CLUB').forEach(club => {
    const nc = club.getAttribute('name') || '', es = /AXARQ/i.test(nc), atletas = new Map();   // athleteid → [nombre, año, licencia]
    club.querySelectorAll('ATHLETE').forEach(a => {
      const nombre = `${a.getAttribute('firstname') || ''} ${a.getAttribute('lastname') || ''}`.trim(), nac = +(a.getAttribute('birthdate') || '').slice(0, 4) || null;
      const rfen = es ? (nuestros.get(dirNorm(nombre) + '|' + nac) || '?') : null;
      atletas.set(a.getAttribute('athleteid'), [nombre, nac, rfen]);
      const hechas = new Set([...a.querySelectorAll('RESULT')].map(r => r.getAttribute('eventid')));
      a.querySelectorAll('RESULT').forEach(r => fila(r, nombre, nc, nac, rfen));
      a.querySelectorAll('ENTRY').forEach(en => { if (!hechas.has(en.getAttribute('eventid'))) fila(en, nombre, nc, nac, rfen); });
    });
    club.querySelectorAll('RELAY').forEach(rl => rl.querySelectorAll('RESULT').forEach(r => fila(r, `${nc} (relevo)`, nc, null, es ? 'club' : null, atletas)));
  });
  const pruebas = [...eventos.values()].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || a.num - b.num)
    .map(ev => { const {_heats, _cats, _dist, ...x} = ev; x.filas.sort((a, b) => a.serie - b.serie || a.calle - b.calle);
      x.nadadas = x.filas.filter(f => f.t || f.estado).length; return x; }).filter(x => x.filas.length);
  return {nombre: meet ? meet.getAttribute('name') : '', lugar: meet ? meet.getAttribute('city') : '',
    piscina: {SCM: '25 m', LCM: '50 m'}[meet && meet.getAttribute('course')] || '', sesiones, pruebas};
}
/* ── Competiciones que no publican results.lxf: SPLASH pone un PDF por prueba (ResultList_N.pdf) ──
   La página de la competición y sus PDF llegan por el intermediario; el texto se saca aquí con pdf.js (cdnjs, solo se
   carga si hace falta) y se lee como dirLeerResultadosTexto ↔ leer_resultados_texto de pipeline/fan_directo.py.
   Cada PDF se guarda y solo se vuelve a pedir a los 3 minutos (los resultados provisionales casi nunca cambian). */
const DIR_PDFJS = ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'];
const DIR_RES_PDF = new Map();      // url del PDF → {t, pruebas}
/* Memoria en este móvil: lo que ya se leyó no se vuelve a bajar. Los resultados en vivo de cada competición se guardan para pintar al
   instante la próxima vez, y los PDF de pruebas que ya son definitivas (hay otra posterior) no se piden ni se leen otra vez. */
const DIR_LS = {vivo: 'cna_dir_vivo2_', pdf: 'cna_dir_pdf2'};   // «2»: descarta lo guardado por versiones anteriores (mezclaba Prelim y Final y perdía las pruebas por nadar)
const dirLsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const dirLsSet = (k, v) => { try { const t = JSON.stringify(v); if (t.length < 1.5e6) localStorage.setItem(k, t); } catch (e) {} };
const dirHashTxt = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) | 0; return h; };
const dirHashBuf = buf => { const v = new Uint8Array(buf); let h = 5381; for (let i = 0; i < v.length; i++) h = (h * 33 ^ v[i]) | 0; return h + ':' + v.length; };
let DIR_PDF_FIN = null;
const dirPdfFinal = () => DIR_PDF_FIN || (DIR_PDF_FIN = dirLsGet(DIR_LS.pdf) || {});
function dirPdfGuardarFinal(clave, pruebas) {
  const m = dirPdfFinal(); m[clave] = pruebas;
  const ks = Object.keys(m); if (ks.length > 150) ks.slice(0, ks.length - 150).forEach(k => delete m[k]);   // solo las más recientes
  dirLsSet(DIR_LS.pdf, m);
}
/* Campeonatos con series por la mañana y finales por la tarde (Prelim/Final, varias sesiones): el servidor ya los lee bien (directo.json cada pocos minutos);
   el lector del navegador no distingue Prelim de Final ni conserva las pruebas aún por nadar, así que en ellos no se usa */
const dirConFinales = c => !!(c.lenex && (c.lenex.pruebas || []).some(p => /-F$/.test(String(p.id || '')) || /Final/.test(p.categoria || '')));
const DIR_LXF = new Map();      // id de la competición → {h (huella del zip), lenex}: si el zip no cambió, no se vuelve a descomprimir ni a leer
/* Antes de que llegue lo del momento: lo último que este móvil leyó de las competiciones en curso (si es más reciente que directo.json) */
function dirAplicarGuardado(d) {
  if (!d) return;
  const base = Date.parse(String(d.actualizado || '').replace(' ', 'T')) || 0;
  d.competiciones.forEach(c => {
    if (c.estado !== 'en_curso' || c.lenex && c.alMomento || dirConFinales(c)) return;
    const g = dirLsGet(DIR_LS.vivo + c.id);
    if (g && g.lenex && g.t > base && Array.isArray(g.lenex.pruebas)) { c.lenex = g.lenex; c.alMomento = new Date(g.t); }
  });
}
const DIR_TPDF = String.raw`(NT|\d{1,2}:\d{2}\.\d{2}|\d{1,2}\.\d{2})`;
const DIR_RE = {
  prueba: /^Prueba (\d+),? (Fem|Masc|Mixto)\.?,? (\d+(?:\s*x\s*\d+)?)m ([A-Za-zÁÉÍÓÚáéíóúÑñ]+)(?:\s+(.+?))?\s*$/i,   // 5: categoría
  hora: /^(\d{2})\/(\d{2})\/(\d{4}) - (\d{1,2}):(\d{2})\b/,
  /* 6 = tiempo de reacción («+0,78», pegado al club o con espacio; no siempre está); 7 = tiempo. En los equipos: 3 = reacción, 4 = tiempo */
  res: new RegExp(String.raw`^(\d+)\. ([^,]+), (.+?) (\d{2}) (.+?)(?:\s*([+-]\d[.,]\d{2}))? ${DIR_TPDF}(?: [\d.,]+)?(?: .*)?$`),
  resEq: new RegExp(String.raw`^(\d+)\. (.+?)(?:\s*([+-]\d[.,]\d{2}))? ${DIR_TPDF}(?: [\d.,]+)?(?: .*)?$`),
  sin: /^(?:\d+\.\s*)?([^,\d][^,]*), (.+?) (\d{2}) (.+?) (DSQ|DNS|DNF|BAJA|NP|Desc\w*)\b/i,
  parc: new RegExp(String.raw`(\d+)m: ${DIR_TPDF}`, 'g'),
  // relevistas, dos por línea y por columnas (1.ª línea: postas 1 y 3; 2.ª: 2 y 4), como RE_RELEVISTA en Python
  relevista: /([^,\d]+?), ([^,\d]+?) ?(\d{2})((?: (?:\d{1,2}:\d{2}\.\d{2}|\d{1,2}\.\d{2}))+)/g,
};
const dirCsTexto = t => { const m = /^(?:(\d+):)?(\d+)\.(\d{2})$/.exec(t || ''); return m ? ((+m[1] || 0) * 60 + +m[2]) * 100 + +m[3] : null; };
/* tiempo de reacción en centésimas con signo: «+0,78» → 78 (PDF) · «+78» (Lenex); null si no hay */
const dirRtTexto = t => { const m = /^([+-])(\d)[.,](\d{2})$/.exec(t || ''); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 100 + +m[3]) : null; };
const dirRtLenex = v => { const m = /^([+-]?)(\d+)$/.exec(String(v || '').trim()); return m ? (m[1] === '-' ? -1 : 1) * +m[2] : null; };
const dirTitulo = s => s.toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu, (a, b, c) => b + c.toUpperCase());
const dirAnio = yy => (+yy < 50 ? 2000 : 1900) + +yy;
/* nadadores del club por nombre y año → licencia (como nuestros_de en Python) */
let DIR_NUESTROS = null;
const dirNuestro = (nombre, nac, club) => {
  if (!/AXARQ/i.test(club || '')) return null;
  if (!DIR_NUESTROS) DIR_NUESTROS = new Map(Object.values(SW).map(s => [dirNorm(s.n) + '|' + s.y, String(s.id)]));
  return DIR_NUESTROS.get(dirNorm(nombre) + '|' + nac) || '?';
};
function dirLeerResultadosTexto(texto, grupo) {
  const pruebas = new Map(); let actual = null, ultima = null; const parcDe = new Map();
  const fila = o => Object.assign({serie: 0, calle: 0, nac: null, t: null, ins: null, puesto: null, cat: '', estado: '', rfen: null, parc: null, rt: null}, o);
  for (const linea of String(texto).split('\n').map(l => l.trim().replace(/\s+/g, ' '))) {
    let m = DIR_RE.prueba.exec(linea);
    if (m) {
      const num = +m[1], dist = m[3].toLowerCase().replace(/\s*x\s*/, 'x');
      if (!pruebas.has(num)) pruebas.set(num, {id: `${grupo}-${num}`, num, nombre: `${dist} ${m[4].charAt(0).toUpperCase()}${m[4].slice(1).toLowerCase()}`,
        sexo: ({fem: 'F', masc: 'M', mixto: 'X'})[m[2].toLowerCase()] || '', hora: '', fecha: '', sesion: grupo, estado: '', filas: [], src: 'res', categoria: (m[5] || '').trim()});
      actual = pruebas.get(num); ultima = null; continue;
    }
    if (!actual) continue;
    if ((m = DIR_RE.hora.exec(linea))) { actual.fecha = `${m[3]}-${m[2]}-${m[1]}`; actual.hora = `${m[4].padStart(2, '0')}:${m[5]}`; continue; }
    if (/^\d+m: /.test(linea) && ultima) {      // SPLASH reparte los parciales en varias líneas por columnas (800 m: 50/250/450/650, luego 100/300/…): se juntan todos y se ordenan por distancia
      const d = parcDe.get(ultima) || new Map(); parcDe.set(ultima, d);
      for (const x of linea.matchAll(DIR_RE.parc)) d.set(+x[1], dirCsTexto(x[2]));
      ultima.parc = [...d.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]); continue; }
    const relevo = actual.nombre.includes('x');
    if (!relevo && (m = DIR_RE.res.exec(linea))) {
      const nombre = `${m[3].trim()} ${dirTitulo(m[2].trim())}`, nac = dirAnio(m[4]), club = m[5].trim();
      actual.filas.push(ultima = fila({n: nombre, club, nac, t: dirCsTexto(m[7]), rt: dirRtTexto(m[6]), puesto: +m[1], rfen: dirNuestro(nombre, nac, club)})); continue;
    }
    if (relevo && (m = DIR_RE.resEq.exec(linea))) {
      const club = m[2].trim().replace(/^(.+?) \d+ \1$/, '$1');      // «C.N. Axarquia 14 C.N. Axarquia» → «C.N. Axarquia»
      actual.filas.push(ultima = fila({n: `${club} (relevo)`, club, t: dirCsTexto(m[4]), rt: dirRtTexto(m[3]), puesto: +m[1], rfen: /AXARQ/i.test(club) ? 'club' : null})); continue;
    }
    if (relevo && ultima && (ultima.rel || []).length < 4) {      // relevistas del último equipo
      const nad = [...linea.matchAll(DIR_RE.relevista)];
      if (nad.length) {
        nad.forEach(x => { const nombre = `${x[2].trim()} ${dirTitulo(x[1].trim())}`, nac = dirAnio(x[3]);
          (ultima.rel = ultima.rel || []).push({n: nombre, nac, rfen: dirNuestro(nombre, nac, ultima.club), t: dirCsTexto(x[4].trim().split(' ').pop())}); });
        continue;
      }
    }
    if ((m = DIR_RE.sin.exec(linea))) {
      const nombre = `${m[2].trim()} ${dirTitulo(m[1].trim())}`, nac = dirAnio(m[3]), club = m[4].trim(), e = m[5].toLowerCase();
      actual.filas.push(ultima = fila({n: nombre, club, nac, estado: e.startsWith('desc') ? 'DSQ' : e === 'baja' ? 'SICK' : e === 'np' ? 'DNS' : e.toUpperCase(), rfen: dirNuestro(nombre, nac, club)}));
    }
  }
  pruebas.forEach(p => p.filas.forEach(f => { if ((f.rel || []).length === 4) f.rel = [0, 2, 1, 3].map(i => f.rel[i]); }));   // por columnas → orden de nado
  return [...pruebas.values()].filter(p => p.filas.length).map(p => Object.assign(p, {nadadas: p.filas.filter(f => f.t || f.estado).length}));
}
/* Página de la competición → [lugar, números de las pruebas con resultados] */
function dirIndice(html) {
  const t = html.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const m = /([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ .\-]+?) \([A-Z]{3}\) \d{2}\/\d{2}\/\d{4}/.exec(t);
  return [m ? dirTitulo(m[1].trim()) : '', [...new Set([...html.matchAll(/href="ResultList_(\d+)\.pdf"/g)].map(x => +x[1]))].sort((a, b) => a - b)];
}
let DIR_PDFLIB = null;
function dirPdfjs() {
  if (!DIR_PDFLIB) DIR_PDFLIB = new Promise((ok, ko) => {
    if (window.pdfjsLib) return ok(window.pdfjsLib);
    const el = document.createElement('script'); el.src = DIR_PDFJS[0];
    el.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = DIR_PDFJS[1]; ok(window.pdfjsLib); };
    el.onerror = () => { DIR_PDFLIB = null; ko(new Error('pdf.js')); };
    document.head.appendChild(el);
  });
  return DIR_PDFLIB;
}
/* Texto de un PDF en líneas (cada línea = trozos con la misma altura, de izquierda a derecha) */
async function dirTextoPdf(buf) {
  const lib = await dirPdfjs(), pdf = await lib.getDocument({data: new Uint8Array(buf)}).promise, lineas = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const items = (await (await pdf.getPage(i)).getTextContent()).items.filter(x => x.str && x.str.trim());
    const filas = new Map();
    items.forEach(x => { const y = Math.round(x.transform[5]); const k = [...filas.keys()].find(z => Math.abs(z - y) <= 2) ?? y;
      (filas.get(k) || filas.set(k, []).get(k)).push(x); });
    [...filas.entries()].sort((a, b) => b[0] - a[0]).forEach(([, xs]) => lineas.push(xs.sort((a, b) => a.transform[4] - b.transform[4]).map(x => x.str.trim()).join(' ')));
  }
  return lineas.join('\n');
}
/* …/1_LIGA_PBA/FAN_1/ → «FAN 1»; …/IMPULSO/ → «Impulso» (como etiqueta_web en Python: nombre del grupo si hay varias webs) */
const dirEtiquetaWeb = w => { const f = w.replace(/\/+$/, '').split('/').pop().replace(/_/g, ' ').trim(); return /\d/.test(f) ? f : dirTitulo(f); };
const dirWebsDe = c => (Array.isArray(c.webs) && c.webs.length ? c.webs : [c.web]).filter(dirUrlOk);
/* Resultados al momento de una competición sin results.lxf (o con varios grupos, cada uno con su web): lee la página de
   cada web y sus ResultList, y añade (o reemplaza) en c.lenex las pruebas ya nadadas */
async function dirPdfAlMomento(c) {
  if (dirConFinales(c)) return;   // se queda lo de directo.json, completo (Prelim, Final, series por nadar)
  const webs = dirWebsDe(c), varias = webs.length > 1;
  const base = c.lenex && c.lenex.origen === 'web-pdf' ? c.lenex : {nombre: '', lugar: '', piscina: '', sesiones: [], pruebas: [], origen: 'web-pdf'};
  const nuevas = []; let lugarWeb = '';
  for (const web of webs) {
    const ruta = new URL(web).pathname.replace(/\/?$/, '/');
    let html;
    try { const r = await fetch(`${DIR_PROXY}/?p=${encodeURIComponent(ruta)}`, {cache: 'no-store'}); if (!r.ok) continue; html = await r.text(); } catch (e) { continue; }
    const [lugar, nums] = dirIndice(html);
    lugarWeb = lugarWeb || lugar;
    const unaSes = [...new Set(base.pruebas.map(p => p.sesion))];
    const grupo = varias ? dirEtiquetaWeb(web) : unaSes.length === 1 ? unaSes[0] : lugar || dirEtiquetaWeb(web);
    const ultima = nums[nums.length - 1];
    for (let i = 0; i < nums.length; i += 4) {          // de 4 en 4 para no saturar
      await Promise.all(nums.slice(i, i + 4).map(async n => {
        const url = `${ruta}ResultList_${n}.pdf`, clave = `${url}|${grupo}`, guardada = dirPdfFinal()[clave];
        const ya = DIR_RES_PDF.get(clave) || (guardada ? {t: 0, fin: true, pruebas: guardada} : null);
        // una prueba con otra posterior ya es definitiva: no se vuelve a pedir; solo la última se repasa cada 30 s
        if (ya && (ya.fin || Date.now() - ya.t < 30e3)) { nuevas.push(...ya.pruebas); return; }
        try {
          const rp = await fetch(`${DIR_PROXY}/?p=${encodeURIComponent(url)}`);
          if (!rp.ok) { if (ya) nuevas.push(...ya.pruebas); return; }
          const pruebas = dirLeerResultadosTexto(await dirTextoPdf(await rp.arrayBuffer()), grupo), fin = n < ultima;
          DIR_RES_PDF.set(clave, {t: Date.now(), pruebas, fin}); nuevas.push(...pruebas);
          if (fin) dirPdfGuardarFinal(clave, pruebas);
        } catch (e) { if (ya) nuevas.push(...ya.pruebas); }
      }));
    }
  }
  if (!nuevas.length) return;
  const porId = new Map(base.pruebas.map(p => [p.id, p]));
  nuevas.forEach(p => {
    const antes = porId.get(p.id);
    if (antes) p.filas.forEach(f => { const s = antes.filas.find(x => x.n === f.n); if (s) Object.assign(f, {serie: s.serie, calle: s.calle, ins: s.ins}); });  // serie y calle de la lista de salida
    porId.set(p.id, p);
  });
  c.lenex = Object.assign({}, base, {lugar: base.lugar || lugarWeb, pruebas: [...porId.values()].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || (a.hora || '').localeCompare(b.hora || '') || a.num - b.num)});
  c.alMomento = new Date();
  dirLsSet(DIR_LS.vivo + c.id, {t: Date.now(), lenex: c.lenex});
}
/* Web de la competición al momento: si una competición de los próximos días aún no la tiene en directo.json,
   se pregunta al intermediario por la página del evento en la FAN (devuelve solo el enlace). Así se enlaza en cuanto
   la federación la publica, sin esperar al proceso de GitHub. Cada evento se vuelve a mirar como mucho cada 2 minutos. */
const DIR_WEBS = new Map();   // id de la competición → {web, t}
const dirWebOk = u => typeof u === 'string' && /^https:\/\/(www\.)?fanatacion\.es\/resultados\/[A-Za-z0-9_\-\/]+\/$/.test(u);
const dirEventoRuta = c => { try { const u = new URL(c.url); return /^(www\.)?fan\.es$/.test(u.hostname) && /\/eventodetalle\/\d+\//.test(u.pathname) ? u.pathname : null; } catch (e) { return null; } };
function dirBuscable(c, hoy = new Date()) {
  if (c.estado === 'terminada' || dirUrlOk(c.web) || !dirEventoRuta(c)) return false;
  const dias = (new Date(c.desde + 'T00:00:00') - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 864e5;
  return dias <= 7;   // las de esta semana (y las que ya han empezado)
}
async function dirBuscarWebs(d) {
  await Promise.all(d.competiciones.filter(c => dirBuscable(c)).map(async c => {
    const x = DIR_WEBS.get(c.id);
    if (x && (x.web || Date.now() - x.t < 120e3)) { if (x.web) Object.assign(c, {web: x.web, webAlMomento: true}); return; }
    try {
      const r = await fetch(`${DIR_PROXY}/?evento=${encodeURIComponent(dirEventoRuta(c))}`);
      const w = r.ok ? (await r.json()).web : null;
      DIR_WEBS.set(c.id, {web: dirWebOk(w) ? w : null, t: Date.now()});
      if (dirWebOk(w)) Object.assign(c, {web: w, webAlMomento: true});
    } catch (e) { DIR_WEBS.set(c.id, {web: null, t: Date.now()}); }
  }));
}
/* ── «Al momento» con la web nueva de la FAN (candresultados): SOLO mientras se está dentro de una competición en curso, de pantalla encendida y
   dentro de la ventana de sus sesiones (15 min antes de la primera prueba a 60 min después de la última). El servidor sigue leyendo cada 4 min
   y publica directo.json; esto solo adelanta lo que ya tiene calles y nadadores (tiempos, puestos y estados) sin esperar al servidor.
   PUNTO DE RETORNO: con «activo: false» la página se comporta exactamente como antes. Para gastar menos, subir «cadaMs» (lo marca el reloj de pintar()).
   Gasto: la lista (≈3 KB) solo cuando la FAN cambia algo y, entonces, ≤2 pruebas (2-5 KB cada una); sin cambios no se pide nada más. */
const DIR_VIVO = {activo: true, antesMin: 15, despuesMin: 60, maxPruebas: 2};
const DIR_VIVO_ST = {ver: {}, filas: {}, lecturas: 0, bytes: 0, desde: Date.now()};
const dirVivoMin = h => /^\d{1,2}:\d{2}$/.test(h || '') ? +h.split(':')[0] * 60 + +h.split(':')[1] : null;
/* ¿Ahora mismo es hora de una sesión de hoy? (por sesión: en el hueco entre mañana y tarde no se lee) */
function dirVivoEnVentana(c, ahora) {
  ahora = ahora || new Date();
  const hoy = ahora.toLocaleDateString('sv'), min = ahora.getHours() * 60 + ahora.getMinutes(), por = {};
  ((c.lenex && c.lenex.pruebas) || []).filter(p => p.fecha === hoy && dirVivoMin(p.hora) !== null).forEach(p => (por[p.sesion || ''] = por[p.sesion || ''] || []).push(dirVivoMin(p.hora)));
  return Object.values(por).some(h => min >= Math.min(...h) - DIR_VIVO.antesMin && min <= Math.max(...h) + DIR_VIVO.despuesMin);
}
const dirVivoClave = f => dirNorm(f.n).split(' ').sort().join(' ') + '|' + (f.nac || '');
/* Pone en las filas de una prueba lo que dice la FAN (tiempo, estado y puesto), buscando a cada nadador por nombre y año (nunca por número de serie: no
   siempre coincide con el de los PDF); en relevos, por serie y calle. Devuelve cuántas filas cambió. */
function dirVivoAplicar(p, rows) {
  const ESTADO = {dsq: 'DSQ', dns: 'DNS', dnf: 'DNF', baja: 'SICK', np: 'DNS'};
  const porNom = new Map(); let n = 0;
  (p.filas || []).forEach(f => { if (f.nac !== null && f.nac !== undefined) porNom.set(dirVivoClave(f), f); });
  for (const r of rows || []) {
    const t = dirCsTexto(r.t), st = String(r.st || '').toLowerCase().trim();
    const est = t ? '' : (ESTADO[st] || (st.startsWith('desc') ? 'DSQ' : st.toUpperCase()));
    if (!t && !est) continue;
    const ap = String(r.n || '').split(','), nombre = ap.length > 1 ? `${ap.slice(1).join(',').trim()} ${ap[0].trim()}` : String(r.n || '');
    const f = r.n && /^\d{4}$/.test(r.y || '') ? porNom.get(dirVivoClave({n: nombre, nac: +r.y}))
      : (p.filas || []).find(x => String(x.serie) === String(r.heat) && String(x.calle) === String(r.lane) && x.nac === null);      // relevos
    if (!f) continue;
    const puesto = t && /^\d+$/.test(r.place || '') ? +r.place : null;
    if (f.t !== t || (f.estado || '') !== est || (f.puesto || null) !== puesto) { f.t = t; f.estado = est; f.puesto = puesto; n++; }
  }
  return n;
}
/* Prueba de hoy a la que corresponde un evento de la lista de la FAN (mismo número, sexo, día y ser o no final) */
function dirVivoPrueba(c, ses, e) {
  const sexo = /femenin/i.test(e.name) ? 'F' : /masculin/i.test(e.name) ? 'M' : 'X', final = /^final/i.test(e.round || '');
  const mismas = (c.lenex.pruebas || []).filter(p => p.num === parseInt(e.num, 10) && p.sexo === sexo && p.fecha === ses.date);
  return mismas.find(p => e.time && p.hora === e.time) || mismas.find(p => dirEsFinal(p) === final || /\dx|x\d/i.test(p.nombre || ''));   // los relevos son «Final directa» en la API pero en nuestros datos no llevan «Final»
}
async function dirVivoPedir(ruta, dia) {
  const r = await fetch(`${DIR_PROXY}/?fan=${encodeURIComponent(ruta)}${dia ? '&dia=' + dia : ''}`, {cache: 'no-store'});
  if (!r.ok) throw new Error(r.status);
  const txt = await r.text(); DIR_VIVO_ST.lecturas++; DIR_VIVO_ST.bytes += txt.length;
  return JSON.parse(txt);
}
async function dirVivoApi(d, idc) {
  if (!DIR_VIVO.activo || !DIR_PROXY || document.hidden) return;
  const c = (d.competiciones || []).find(x => String(x.id) === String(idc));
  if (!c || c.estado !== 'en_curso' || !c.lenex || !c.lenex.api || !c.lenex.api.ruta) return;
  // lo ya leído se vuelve a poner encima (cada minuto se recarga directo.json y lo pisaría hasta la siguiente lectura)
  for (const p of c.lenex.pruebas) if (DIR_VIVO_ST.filas[c.id + '|' + p.id]) dirVivoAplicar(p, DIR_VIVO_ST.filas[c.id + '|' + p.id]);
  if (!dirVivoEnVentana(c)) return;
  try {
    const hoy = new Date().toLocaleDateString('sv'), raiz = await dirVivoPedir(c.lenex.api.ruta, hoy);
    if (DIR_VIVO_ST.ver[c.id] === raiz.version) { c.alMomento = new Date(); return; }      // la FAN no ha cambiado nada
    const ses = (raiz.sessions || []).filter(s => s.date === hoy);
    const pend = c.lenex.pruebas.filter(p => p.fecha === hoy && p.filas.length && (dirMarcha(p).estado !== 'hecha' || dirMarcha(p).porPublicar)).slice(0, DIR_VIVO.maxPruebas);
    let ok = true;
    for (const p of pend) {
      const todos = ses.flatMap(s => s.events.map(x => [s, x]));
      let es = todos.filter(([s, x]) => dirVivoPrueba(c, s, x) === p);
      if (es.length) es = es.concat(todos.filter(([s, x]) => !es.includes([s, x]) && /directa/i.test(x.round || '') && s.date === p.fecha && parseInt(x.num, 10) === p.num && dirVivoPrueba(c, s, x) !== p && (c.lenex.pruebas || []).some(q => q !== p && dirVivoPrueba(c, s, x) === q && q.num === p.num && q.sexo === p.sexo)));   // 800/1500 «final directa»: la FAN junta mañana y tarde en un evento; los tiempos de cada serie se reparten por nombre
      if (!es.length) continue;
      try {
        let rows = [];
        for (const [, ev] of es) { const j = await dirVivoPedir(`${c.lenex.api.ruta}/prueba/${ev.id}`); rows = rows.concat((j.groups || []).flatMap(g => g.rows || [])); }
        DIR_VIVO_ST.filas[c.id + '|' + p.id] = rows; dirVivoAplicar(p, rows);
      } catch (x) { ok = false; }
    }
    if (ok) DIR_VIVO_ST.ver[c.id] = raiz.version;      // si alguna prueba falló, se reintenta en la siguiente vuelta
    c.alMomento = new Date();
    if (/[?&]diag=1/.test(location.hash)) console.info(`directo al momento: ${DIR_VIVO_ST.lecturas} lecturas, ${(DIR_VIVO_ST.bytes / 1024).toFixed(1).replace('.', ',')} KB en ${Math.round((Date.now() - DIR_VIVO_ST.desde) / 60000)} min`);
  } catch (e) { /* sin red o la FAN no contesta: se queda lo de directo.json */ }
}
/* Competiciones en curso con web de resultados (y las recién enlazadas, para ver sus series): se leen al momento a través del intermediario */
async function dirAlMomento(d) {
  if (!DIR_PROXY || !d) return;
  await dirBuscarWebs(d);
  await Promise.all(d.competiciones.filter(c => (c.estado === 'en_curso' || c.webAlMomento) && dirUrlOk(c.web)).map(async c => {
    try {
      if (dirConFinales(c)) return;      // Prelim/Final: el servidor ya trae todo (series, calles, finales, todos los días); el results.lxf de la web vieja se quedó congelado y lo pisaba
      if (dirWebsDe(c).length > 1) return await dirPdfAlMomento(c);   // varios grupos (FAN 1, FAN 2, Impulso…): los PDF de cada web
      const ruta = new URL(c.web).pathname.replace(/\/?$/, '/') + 'results.lxf';
      const r = await fetch(`${DIR_PROXY}/?p=${encodeURIComponent(ruta)}`, {cache: 'no-store'});
      if (r.status === 404) return await dirPdfAlMomento(c);     // sin results.lxf: un PDF por prueba
      if (!r.ok) return;
      const buf = await r.arrayBuffer(), h = dirHashBuf(buf), ant = DIR_LXF.get(c.id);
      if (ant && ant.h === h) c.lenex = ant.lenex;      // mismo archivo que hace 30 s: nada nuevo que leer
      else { const nuevo = dirLeerLenex(await dirUnzip(buf)); if (c.lenex && (c.lenex.pruebas || []).length > (nuevo.pruebas || []).length) return;      // nunca se cambia lo del servidor por algo con menos pruebas
        c.lenex = nuevo; DIR_LXF.set(c.id, {h, lenex: c.lenex}); dirLsSet(DIR_LS.vivo + c.id, {t: Date.now(), lenex: c.lenex}); }
      c.alMomento = new Date();
    } catch (e) { /* si falla, se queda lo último de directo.json */ }
  }));
}
const dirFechas = c => (c.desde === c.hasta ? dfmt(c.desde) : `${dfmt(c.desde)} – ${dfmt(c.hasta)}`) + (c.aprox ? '*' : '');
/* horas de la sesión que trae el PDF de series (calentamiento y entrega de bajas): «Calentamiento 9:55 · bajas hasta 10:30» */
const dirSesPrep = (c, nombre) => {
  const s = ((c && c.lenex && c.lenex.sesiones) || []).find(x => x.nombre === nombre); if (!s || !s.calentamiento) return '';
  const h = t => t.replace(/^0/, '');
  return `<div class="tiny muted dir-prep">Abren la instalación a las ${esc(h(s.apertura || s.calentamiento))} · calentamiento ${esc(h(s.calentamiento))}${s.bajas ? ` · entrega de bajas hasta las ${esc(h(s.bajas))}` : ''}</div>`;
};
const dirNotaAprox = c => c.aprox ? '<div class="tiny muted">* Fecha aproximada: se corregirá en cuanto la federación la publique.</div>' : '';
const dirSexo = x => ({F: 'Fem.', M: 'Masc.', X: 'Mixto'})[x] || '';
const DIR_ESTADO = {DSQ: 'Descalificado', DNS: 'No presentado', DNF: 'No terminó', SICK: 'Baja', WDR: 'Retirado', EXH: 'Exhibición'};
/* Celda del tiempo. El TIEMPO es siempre lo principal: el de hoy si ya nadó; si no, la marca de inscripción (en grande y algo más tenue, con «inscrito» en la cabecera).
   Debajo, muy discretos, la piscina en que se hizo la marca (25/50 m) y sus puntos AQUA. Una vez nadado: su tiempo, la diferencia y, debajo, la marca de referencia con su piscina (sin puntos). */
const dirCeldaTiempo = f => {
  const hecho = f.t || f.estado;
  if (!f.ins) return `<b>${dirTiempo(f)}</b>${dirDelta(f)}`;
  const pi = f.pi ? `<span class="dir-pi dir-pi-${Number(f.pi)}" title="Marca de inscripción en piscina de ${Number(f.pi)} m">${Number(f.pi)} m</span>` : '';
  const pts = f.pts ? `<span class="dir-pts" title="Puntos AQUA de la marca de inscripción">${Number(f.pts)} pts</span>` : '';
  const extra = [pi, pts].filter(Boolean).join(' · ');
  const sub = extra ? `<small class="dir-ref dir-ref-2">${extra}</small>` : '';
  if (!hecho) return `<b class="dir-ins-b" title="Marca de inscripción">${fmt(f.ins)}</b>${sub}`;
  // ya nadó: su tiempo, la diferencia (gris si la marca es de otra piscina) y, para poder comparar, la marca de referencia con su piscina (sin puntos)
  return `<b>${dirTiempo(f)}</b>${dirDelta(f)}<small class="dir-ref" title="Marca de inscripción">${fmt(f.ins)}${pi ? ` · ${pi}` : ''}</small>`;
};
const dirTiempo = f => f.t ? (f.tt ? `<span class="tt tt-${f.tt}${f.pb ? ' tt-pb' : ''}" ${f.pb ? 'title="Mejor marca personal"' : ''}>${fmt(f.t)}</span>` : fmt(f.t)) : f.estado ? `<span class="muted">${esc(DIR_ESTADO[f.estado] || f.estado)}</span>` : '<span class="muted">—</span>';
/* Filas de nuestros nadadores (rfen = su licencia en la web; '?' = del club sin emparejar; 'club' = relevo del club) */
const dirNuestras = c => !c.lenex ? [] : c.lenex.pruebas.flatMap(p => p.filas.filter(f => f.rfen).map(f => Object.assign({p}, f)));
/* Con la prueba (carreras individuales), tocar su nombre abre su evolución en ESA prueba contra todo lo que tiene registrado
   (ventana con gráfico, marcas y tabla); sin marcas en la prueba o en un relevo, va a su ficha */
const dirInsignia = f => f.fl ? ` <span class="dir-fl dir-fl-${f.fl}">Final ${f.fl}</span>` : f.dst ? ` <span class="dir-fl dir-fl-${f.dst.pasa ? (f.dst.letra || 'F') : 'no'}">${esc(dirDestinoTxt(f.dst))}</span>` : '';
const dirNombre = (f, prueba) => dirNombre0(f, prueba) + dirInsignia(f);
const dirNombre0 = (f, prueba) => {
  if (!(f.rfen && f.rfen !== '?' && f.rfen !== 'club' && Object.hasOwn(SW, f.rfen))) return esc(f.n);
  const ev = prueba && !f.rel && typeof phIndividual === 'function' && phIndividual(prueba) && (SW[f.rfen].ev || []).some(e => e.e === prueba);
  return `<a href="#nadador/${f.rfen}"${ev ? ` class="dir-nom" data-dir-evo="${f.rfen}|${esc(prueba)}" title="Ver su evolución en ${esc(prueba)}"` : ''}>${esc(f.n)}</a>`;
};
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', ev => {
  const a = ev.target && ev.target.closest && ev.target.closest('a[data-dir-evo]'); if (!a || ev.metaKey || ev.ctrlKey) return;
  const [id, ...n] = a.dataset.dirEvo.split('|'); if (!Object.hasOwn(SW, id)) return;
  ev.preventDefault(); openEvo(id, n.join('|'), null);
});
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', ev => {
  const b = ev.target && ev.target.closest && ev.target.closest('[data-tj-arch]'); if (!b) return;
  const c = DIR_RES_ARCH.get(b.dataset.tjArch); if (!c || typeof tarjetaAbrir !== 'function') return;
  const abrir = L => L && tarjetaAbrir(Object.assign({}, c, {lenex: L}), 'c:*');
  /* con lo guardado de esa competición (carreras/<id>.json: todos los clubes y los relevos) si existe; si no, con las marcas del club en esas fechas */
  (typeof carCompeticion === 'function' ? carCompeticion(String(c.id)).catch(() => null) : Promise.resolve(null))
    .then(a => (a && a.pruebas && typeof carComoLenex === 'function' ? carComoLenex(a) : null) || dirLenexArchivo(c)).then(abrir);
});
/* ¿Nada este nadador en esta fila? (la suya o, en un relevo, como relevista) */
const dirEsDe = (f, rfen) => f.rfen === rfen || (f.rel || []).some(r => r.rfen === rfen);
/* Relevistas de un equipo: «1. Nombre 26.35 · 2. …» (tiempo de su posta); el que se sigue, en negrita */
const dirRelevistas = (f, rfen) => (f.rel || []).map((r, i) => { const t = `${i + 1}. ${dirNombre(r)}${r.t ? ` <b>${fmt(r.t)}</b>` : ''}`;
  return rfen && r.rfen === rfen ? `<span class="dir-rel-yo">${t}</span>` : t; }).join(' · ');
/* Su posta en un relevo → «2.ª posta: 1:02.81» ('' si no es relevista de esa fila) */
const dirSuPosta = (f, rfen) => { const i = (f.rel || []).findIndex(r => r.rfen === rfen);
  return i < 0 ? '' : `${i + 1}.ª posta${f.rel[i].t ? `: <b>${fmt(f.rel[i].t)}</b>` : ''}`; };

/* Categorías a las que va una competición, según su nombre (null si el nombre no lo dice).
   «Absoluto» incluye a infantiles y júniors (pueden nadarlo); «Máster» no es de ninguna categoría del club. */
function dirCatsDe(titulo) {
  const t = String(titulo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Máster y Larga Distancia no van en la ficha de los nadadores (siguen en Directo, para quien quiera verlo todo)
  if (/master|larga distancia/.test(t)) return new Set();
  const c = new Set();
  if (/prebenjamin/.test(t)) c.add('PRE');
  if (/(?<!pre)benjamin/.test(t)) c.add('BEN');
  if (/alevin/.test(t)) c.add('ALE');
  if (/infantil/.test(t)) c.add('INF');
  if (/junior/.test(t)) c.add('JUN');
  if (/absolut/.test(t)) ['INF', 'JUN', 'ABS'].forEach(x => c.add(x));
  if (!c.size && (/clubes/.test(t) && /andaluc/.test(t) || /campeonato fan/.test(t))) ['INF', 'JUN', 'ABS'].forEach(x => c.add(x));   // clubes y Campeonatos FAN (P50/P25): de infantil en adelante   // el Campeonato de Andalucía de clubes (jornadas y final) es de infantil en adelante: los alevines no nadan
  return c.size ? c : null;
}
/* ¿Puede ser una competición de este nadador? (por su categoría; si el nombre no lo dice, sí) */
const dirEsDeSuCat = (c, s) => { const cats = dirCatsDe(c.titulo); return !cats || !s || !s.cat || cats.has(s.cat); };

/* ── Seguir a un nadador en una competición ──
   Sus pruebas en orden de hora: serie y calle, cuántas series tiene la prueba y cuántas van, su resultado,
   con quién nada (su serie) y la prueba completa. Pensado para la familia que lo sigue desde la grada o desde casa. */
function dirSusPruebas(c, rfen) {
  if (!c || !c.lenex || !rfen) return [];
  return c.lenex.pruebas.map(p => {
    const f = p.filas.find(x => dirEsDe(x, rfen)); if (!f) return null;
    const series = [...new Set(p.filas.map(x => x.serie))].sort((a, b) => a - b);
    const hechas = series.filter(n => p.filas.some(x => x.serie === n && (x.t || x.estado)));
    const estado = f.t || f.estado ? 'hecha' : hechas.length ? 'en_marcha' : 'pendiente';
    return {p, f, series: series.length, posSerie: series.indexOf(f.serie) + 1, hechas: hechas.length, estado,
      rivales: p.filas.filter(x => x.serie === f.serie).sort((a, b) => a.calle - b.calle)};
  }).filter(Boolean).sort((a, b) => (a.p.fecha || '').localeCompare(b.p.fecha || '') || (a.p.hora || '').localeCompare(b.p.hora || '') || a.p.num - b.p.num);
}
/* Cuenta atrás hasta la hora de inicio de la prueba, solo el día de la competición y si aún no ha empezado
   (la hora del programa es la de la piscina; se da por hecho que el móvil está en la misma hora) */
const dirHoy = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };
function dirCuentaHTML(c, x) {
  const f = x.p.fecha || (c.desde === c.hasta ? c.desde : '');
  if (x.estado !== 'pendiente' || f !== dirHoy() || !/^\d{1,2}:\d{2}$/.test(x.p.hora || '')) return '';
  const [h, m] = x.p.hora.split(':').map(Number);
  const t = new Date(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10), h, m).getTime();
  return `<div class="dir-cuenta" data-cuenta="${t}" data-serie="${x.posSerie}" data-series="${x.series}">${dirCuentaTexto(t, x.posSerie, x.series)}</div>`;
}
function dirCuentaTexto(t, serie, series) {
  const ms = t - Date.now();
  if (ms <= 0) return `<span>Su prueba ya ha empezado: nada en la serie <b>${Number(serie)}</b> de ${Number(series)}.</span>`;
  const s = Math.floor(ms / 1000), hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
  return `<span>Faltan</span><b>${hh ? `${hh} h ${String(mm).padStart(2, '0')}` : mm} min ${String(ss).padStart(2, '0')} s</b><span>para que empiece su prueba (nada en la serie ${Number(serie)} de ${Number(series)})</span>`;
}
let DIR_CUENTA = null, DIR_TARJ = '';
function dirCuentaTic() {
  const els = document.querySelectorAll('[data-cuenta]');
  els.forEach(el => { const t = Number(el.dataset.cuenta); el.innerHTML = dirCuentaTexto(t, el.dataset.serie, el.dataset.series); el.classList.toggle('ya', t <= Date.now()); });
  return els.length;
}
// Un reloj por segundo mientras haya alguna cuenta atrás en pantalla (se para solo al salir de ella)
const dirCuentaArrancar = () => { clearInterval(DIR_CUENTA); if (dirCuentaTic()) DIR_CUENTA = setInterval(() => { if (!dirCuentaTic()) clearInterval(DIR_CUENTA); }, 1000); };

/* Nadadores del club (emparejados con su ficha) que nadan en una competición */
const dirDelClub = c => !c || !c.lenex ? [] : [...new Map(dirNuestras(c).flatMap(f => [f, ...(f.rel || [])]).filter(f => f.rfen && Object.hasOwn(SW, f.rfen)).map(f => [f.rfen, SW[f.rfen]])).values()]
  .sort((a, b) => a.n.localeCompare(b.n));
/* ¿A qué nadador seguir? Tarjeta grande con todos los nadadores del club que nadan en la competición, cada uno un botón
   (los tuyos y el último que viste, primero y destacados); con muchos, un buscador. Con un nadador ya elegido, queda plegada («Cambiar de nadador»). */
const DIR_ULT_LS = 'cna_dir_ult';
const dirUltimo = () => { try { return localStorage.getItem(DIR_ULT_LS) || ''; } catch (e) { return ''; } };
const dirRecordarUltimo = id => { try { localStorage.setItem(DIR_ULT_LS, String(id)); } catch (e) {} };
let DIR_BUSCA = '';
const dirSelector = (c, actual) => {
  const L = dirDelClub(c); if (!L.length) return '';
  const mias = new Set([BEN, ...familiaIds().map(id => SW[id])].filter(Boolean).map(x => String(x.id))), ult = dirUltimo();
  const rango = s => mias.has(String(s.id)) ? 0 : String(s.id) === ult ? 1 : 2;
  const orden = L.slice().sort((a, b) => rango(a) - rango(b) || a.n.localeCompare(b.n));
  const buscador = L.length > 8;   // con buscador, solo se ven los tuyos; el resto aparece al escribir
  const chip = s => `<a class="dir-nad${String(s.id) === actual ? ' on' : ''}${rango(s) < 2 ? ' mia' : ''}"${buscador && rango(s) === 2 && String(s.id) !== actual ? ' hidden' : ''} href="#directo?c=${Number(c.id)}&n=${Number(s.id)}" data-nom="${esc(dirNorm(s.n))}">${rango(s) < 2 ? '<i aria-hidden="true">★</i>' : ''}${esc(s.n)}</a>`;
  const cuerpo = `${L.length > 8 ? `<input type="search" class="dir-buscar" data-dir-buscar placeholder="Escribe el nombre del nadador…" value="${esc(DIR_BUSCA)}" autocomplete="off" aria-label="Buscar nadador">` : ''}
    <div class="dir-nads">${orden.map(chip).join('')}</div>`;
  return actual ? `<details class="card dir-elegir dir-elegir-c"><summary>${ico('nadador')}Cambiar de nadador <span class="muted small">(${L.length} del club en esta competición)</span></summary>${cuerpo}</details>`
    : `<div class="card dir-elegir${mias.size && orden.some(s => rango(s) < 2) ? ' dir-elegir-p' : ''}"><div class="h">${ico('nadador')}¿A quién quieres seguir?</div>
      <p class="small muted dir-elegir-txt" style="margin:0 0 8px">Escribe su nombre y elígelo de la lista: verás sus pruebas, horas, series y calles, y sus resultados en directo.</p>${cuerpo}</div>`;
};
/* Clasificación conjunta de los grupos de una misma jornada (FAN 1 + FAN 2…): la misma prueba, sexo y categoría en grupos
   del mismo nombre salvo el número se ordena junta por tiempo → f.conj (puesto entre todos) y f.conjN (cuántos con tiempo).
   Impulso no se mezcla con FAN; sin categoría en el título no se junta nada (para no comparar edades distintas). */
function dirConjunta(c) {
  if (!c || !c.lenex) return;
  dirMarcarSuperadas(c);
  const base = g => String(g || '').replace(/\s*\d+$/, '').trim(), grupos = new Map();
  c.lenex.pruebas.forEach(p => { delete p.conjCon; delete p.conjPend; p.filas.forEach(f => { delete f.conj; delete f.conjN; });
    if (!p.categoria || !/\d$/.test(p.sesion || '')) return;
    const k = [base(p.sesion), p.nombre, p.sexo, dirNorm(p.categoria)].join('|');
    grupos.set(k, (grupos.get(k) || []).concat([p])); });
  grupos.forEach(ps => {
    if (new Set(ps.map(p => p.sesion)).size < 2) return;
    const todos = [...new Set(ps.map(p => p.sesion))].sort(), pend = [...new Set(ps.filter(p => dirMarcha(p).estado !== 'hecha').map(p => p.sesion))].sort();
    ps.forEach(p => { p.conjCon = todos; p.conjPend = pend; });
    const filas = ps.flatMap(p => p.filas.filter(f => f.t && !f.estado)).sort((a, b) => a.t - b.t);
    filas.forEach((f, i) => { f.conj = i && filas[i - 1].t === f.t ? filas[i - 1].conj : i + 1; f.conjN = filas.length; });
  });
}
/* Colores de los tiempos (como los sectores de la F1): morado = el mejor de la prueba (con aro verde si además es su mejor marca personal); verde = mejor marca personal (frente a lo que tenía el nadador
   del club antes de esta competición, misma piscina); amarillo = sin mejora; sin color = sin marca anterior (o nadador de otro club). En los parciales,
   morado = el mejor tramo de esa prueba. Se calcula al pintar y se deja en cada fila: f.tt (tiempo) y f.tm (tramos). */
function dirColores(c) {
  DIR_PISC = ({'25 m': 25, '50 m': 50})[(c.lenex || {}).piscina] || 0;
  const L = c.lenex || {}, pool = {'25 m': '25m', '50 m': '50m'}[L.piscina] || null;
  (L.pruebas || []).forEach(p => {      // Final A / Final B (en las finales) y a qué final pasa cada nadador del club (en las eliminatorias)
    const fin = dirEsFinal(p);
    p.filas.forEach(f => { f.fl = fin ? dirLetraFinal(p, f) : ''; f.fc = fin ? (f.cat || (dirCatLabel(dirCatDeNac(f.nac)) || '')) : ''; f.dst = !fin && f.rfen && /^\d+$/.test(String(f.rfen)) ? dirDestino(c, p, f) : null; });
  });
  (L.pruebas || []).forEach(p => {
    if (/\dx|x\d/i.test(p.nombre || '')) return;      // relevos: sin colores
    const ok = p.filas.filter(f => f.t && !f.estado), min = ok.length ? Math.min(...ok.map(f => f.t)) : null;
    // categorías clasificadas por separado (Infantil y Júnior…): los puestos se repiten, así que se pone la categoría pequeña junto al puesto
    const veces = new Map(); ok.forEach(f => { if (f.puesto) veces.set(f.puesto, (veces.get(f.puesto) || 0) + 1); });
    const sep = [...veces.values()].some(v => v > 1) && new Set(ok.map(f => dirCatFinal(f)).filter(Boolean)).size > 1;
    p.filas.forEach(f => { f.pc = sep && f.puesto ? dirCatCorta(dirCatFinal(f)) : ''; });
    const tramos = f => { const a = f.parc && f.parc.length ? (f.parc[f.parc.length - 1] === f.t ? f.parc : [...f.parc, f.t]) : null; return a && a.length > 1 && a.every((t, i) => !i || t > a[i - 1]) ? a.map((t, i) => t - (i ? a[i - 1] : 0)) : null; };   // parciales que no crecen: se ignoran
    const mejor = {};
    ok.forEach(f => { const t = tramos(f); if (t) t.forEach((v, i) => { const k = `${t.length}|${i}`; if (mejor[k] == null || v < mejor[k]) mejor[k] = v; }); });
    p.filas.forEach(f => {
      f.tt = ''; f.tm = null; f.pb = false;
      if (!f.t || f.estado) return;
      const t = tramos(f); if (t && ok.length >= 3) f.tm = t.map((v, i) => v === mejor[`${t.length}|${i}`]);
      const mor = ok.length >= 3 && f.t === min;
      if (mor) f.tt = 'mor';
      if (!/^\d+$/.test(String(f.rfen || ''))) return;
      const s = Object.hasOwn(SW, f.rfen) ? SW[f.rfen] : null, e = s && s.ev && s.ev.find(x => x.e === p.nombre);
      const antes = e ? e.h.filter(x => !x[8] && x[2] === pool && x[0] < (p.fecha || c.desde)).map(x => x[1]) : [];
      if (antes.length) { f.pb = f.t < Math.min(...antes); if (!mor) f.tt = f.pb ? 'ver' : 'ama'; }
    });
  });
}
const dirLeyenda = () => '<div class="tt-ley"><div class="tt-f"><span class="tt tt-mor">Morado</span><span>el mejor de la prueba (o su mejor tramo)</span></div><div class="tt-f"><span class="tt tt-mor tt-pb">Morado</span><span>con aro verde: además, su mejor marca personal</span></div><div class="tt-f"><span class="tt tt-ver">Verde</span><span>mejor marca personal</span></div><div class="tt-f"><span class="tt tt-ama">Naranja</span><span>no mejora su marca</span></div><p class="tt-nota">Las marcas personales solo se calculan para nadadores del club.</p></div>';
/* Parciales acumulados (con o sin el tiempo final) → «50 m 28.51 · 100 m 59.81 (31.30) · …»: cada paso, su acumulado y entre paréntesis el tramo */
function dirParciales(f, dist) {
  if (!f.t || !f.parc || !f.parc.length) return '';
  const acu = f.parc[f.parc.length - 1] === f.t ? f.parc : [...f.parc, f.t];
  if (acu.length < 2) return '';
  const paso = dist && dist % acu.length === 0 ? dist / acu.length : 0;
  // cada tramo en su cajita tenue: distancia (diminuta), el parcial del tramo (lo principal) y debajo el acumulado, más apagado; el tramo más rápido de la prueba, en morado
  return `<span class="dir-pg">${acu.map((t, i) => `<span class="dir-pt${f.tm && f.tm[i] ? ' dir-pt-mor' : ''}"><small>${paso ? paso * (i + 1) + ' m' : i + 1 + 'º'}</small><b title="Lo que tardó en este tramo">${fmt(i ? t - acu[i - 1] : t)}</b>${i ? `<i title="Tiempo acumulado">${fmt(t)}</i>` : '<i></i>'}</span>`).join('')}</span>`;
}
const dirDist = nombre => { const m = /^(?:(\d+)\s*[x×]\s*)?(\d+)/i.exec(nombre || ''); return m ? (+m[1] || 1) * +m[2] : 0; };   // «4x50 Libre» → 200
/* Filas debajo de un resultado: relevistas (en los relevos) y parciales; n = columnas que ocupan */
/* Tiempo de reacción en la salida (centésimas con signo → «+0,78 s»); '' si la federación no lo publica. Se enseña solo en la tarjeta del nadador, no en las tablas */
const dirReaccion = rt => rt == null || !isFinite(rt) ? '' : `${rt < 0 ? '−' : ''}${(Math.abs(rt) / 100).toFixed(2).replace('.', ',')} s`;
const dirDebajo = (f, dist, cls, n, rfen) => { const rel = dirRelevistas(f, rfen), parc = dirParciales(f, dist);
  return {filas: (rel ? 1 : 0) + (parc ? 1 : 0), html: `${rel ? `<tr${cls}><td colspan="${n}" class="tiny dir-parc dir-rel">Relevistas: ${rel}</td></tr>` : ''}${parc ? `<tr${cls}><td colspan="${n}" class="tiny dir-parc"><span class="dir-pg-t">Parciales</span>${parc}</td></tr>` : ''}`}; };
const dirRowspan = d => d.filas ? ` rowspan="${d.filas + 1}"` : '';
/* El club va bajo el nombre (no en columna aparte) para que la tabla entre entera en la pantalla del móvil */
/* Una fila de nadador con tiempo es pulsable: abre su carrera en esa competición (sus «Marcas» si es del club, o una ventana con su carrera) */
const dirRelAttr = f => f.t && !f.estado && Array.isArray(f.rel) && f.rel.length >= 2 ? ` data-nad="relevo" data-relequipo="${f.serie}|${f.calle}" title="Ver su relevo, posta a posta, y compararlo con los demás equipos"` : '';
const dirNadAttr = f => dirRelAttr(f) || (f.t && !f.estado && !f.rel && !/\(relevo\)/.test(f.n || '') ? ` data-nad="${esc(f.n)}|${f.nac || ''}|${esc(f.club || '')}|${f.rfen && f.rfen !== '?' && f.rfen !== 'club' ? esc(String(f.rfen)) : ''}" title="Ver su carrera, sus tiempos por tramo y compararla"` : '');
/* Diferencia del tiempo de hoy con su marca de referencia (la inscripción): verde si bajó (mejor), naranja si subió. Si la marca es de otra piscina que la de la
   competición (25 frente a 50 m) no es comparable: se enseña en gris. */
let DIR_PISC = 0;
function dirDelta(f) {
  if (!f.t || f.estado || !f.ins || f.rel) return '';
  const d = f.t - f.ins, ok = !f.pi || !DIR_PISC || f.pi === DIR_PISC;
  return `<small class="dir-delta ${!ok ? 'dir-d-nc' : d < 0 ? 'dir-d-bien' : d > 0 ? 'dir-d-mal' : ''}"${!ok ? ` title="Su marca de referencia es de piscina de ${Number(f.pi)} m: no es comparable con esta carrera"` : ''}>${d < 0 ? '−' : d > 0 ? '+' : '='}${d ? secs(d) : ''}</small>`;
}
const dirTablaFilas = (filas, marcar, dist = 0, rfen, prueba) => { const ins = filas.some(f => f.ins);
  // posición dentro de la serie (por tiempo); solo cuando ya hay tiempos en la serie. Va junto a la calle en una sola columna estrecha
  const conT = filas.filter(f => f.t && !f.estado), pos = new Map(); if (conT.length) conT.slice().sort((a, b) => a.t - b.t).forEach((f, i, L) => pos.set(f, i && L[i - 1].t === f.t ? pos.get(L[i - 1]) : i + 1));
  const colPos = conT.length > 0;
  return `<div class="tw"><table class="rt dir-t dir-t2"><tr><th class="dir-pos-h" title="${colPos ? 'Posición en su serie · en la cajita, la calle' : 'Calle'}">${colPos ? 'Pos.' : 'Calle'}</th><th>Nadador</th><th class="num c-t">Tiempo${ins ? '<small class="dir-th-ref"> · inscrito</small>' : ''}</th><th class="num c-p">Puesto</th></tr>
  ${filas.map(f => { const cls = marcar(f) ? ' class="dir-yo"' : f.rfen ? ' class="dir-nuestro"' : '', d = dirDebajo(f, dist, cls, 3, rfen);
    return `<tr${cls}${dirNadAttr(f)}><td class="dir-pos"${dirRowspan(d)}>${colPos ? (pos.has(f) ? `<b>${pos.get(f)}º</b>` : '<b class="muted">—</b>') + `<span class="dir-calle" title="Calle ${f.calle}"><small>calle</small>${f.calle}</span>` : `<span class="dir-calle dir-calle-g" title="Calle ${f.calle}"><small>calle</small>${f.calle}</span>`}</td><td><b>${dirNombre(f, prueba)}</b><div class="tiny muted dir-club">${esc(f.club)}${f.nac ? ` · ${f.nac}` : ''}</div></td>
    <td class="num dir-tt">${dirCeldaTiempo(f)}</td><td class="num">${f.puesto ? `${f.puesto}º` : '—'}${f.pc ? `<small class="dir-pc">${esc(f.pc)}</small>` : ''}${f.conj ? `<div class="tiny dir-conj" title="Puesto entre todos los grupos">${f.conj}º total</div>` : ''}</td></tr>${d.html}`; }).join('')}</table></div>`; };
/* Prueba terminada: clasificación por año de nacimiento (del más pequeño al mayor) y, dentro, por puesto/tiempo;
   las bajas y descalificados al final de su año */
/* Puesto OFICIAL de la federación: «14º de 19 · 16-90 años». La federación clasifica por tramos de edad («14-90 años» = todos los de 14 años o más
   juntos, «16-90 años», «14-15 años»), no por año de nacimiento. «de N» = los que tienen tiempo en esa misma clasificación. */
function dirPuestoOficial(p, f) {
  if (!f || !f.puesto) return null;
  const de = p.filas.filter(y => y.t && !y.estado && (!f.cat || y.cat === f.cat)).length;
  return {puesto: f.puesto, de, cat: f.cat || '', txt: `${f.puesto}º${de >= f.puesto ? ` de ${de}` : ''}${f.cat ? ` · ${f.cat}` : ''}`};
}
/* ── Finales A y B ──
   En los campeonatos con eliminatorias y final, cada categoría (Infantil, Júnior) tiene su final: los más rápidos nadan la FINAL A (la última serie de esa categoría)
   y los demás la FINAL B (las series anteriores). Si la categoría solo tiene una serie, es una final sin letra. Todo sale de los datos de la final (serie y categoría). */
const dirEsFinal = p => /final/i.test((p && p.categoria) || '');
/* fila de una final → 'A' | 'B' | '' */
/* categoría de una fila de una final: la que publica la federación o, si no la trae (es lo habitual en las finales), la que corresponde a su año de nacimiento.
   Así Infantil y Júnior tienen cada uno su final y no se confunden dos categorías distintas con «Final A» y «Final B» */
const dirCatFinal = f => f.cat || dirCatDeNac(f.nac) || '';
/* «Infantil Fem.» / «INF» / «Junior» → «Inf.» / «Jún.» (3 letras): la categoría pequeña que va junto al puesto */
const dirCatCorta = k => { const t = String(dirCatLabel(k) || k || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return t ? t.slice(0, 3).replace(/^./, m => m.toUpperCase()) + '.' : ''; };
function dirLetraFinal(p, f) {
  const cat = dirCatFinal(f), series = [...new Set(p.filas.filter(y => dirCatFinal(y) === cat && y.serie != null).map(y => y.serie))].sort((a, b) => a - b);
  if (series.length < 2 || f.serie == null) return '';
  return f.serie === series[series.length - 1] ? 'A' : 'B';
}
/* la final de una eliminatoria (misma prueba y sexo, posterior o del mismo día, ya con sus series publicadas) */
const dirFinalDe = (c, p) => dirEsFinal(p) ? null : c.lenex.pruebas.find(q => q !== p && dirEsFinal(q) && q.nombre === p.nombre && q.sexo === p.sexo && (q.fecha || '') >= (p.fecha || '') && q.filas.some(y => y.serie != null)) || null;
/* destino de un nadador tras la eliminatoria: {letra: 'A'|'B'|'', pasa: true|false} o null si aún no se sabe (la final no está publicada) */
function dirDestino(c, p, f) {
  if (dirEsFinal(p) || !f.t || f.estado) return null;
  const q = dirFinalDe(c, p);
  if (q) { const g = q.filas.find(y => dirNorm(y.n) === dirNorm(f.n) && y.nac === f.nac); return g ? {pasa: true, letra: dirLetraFinal(q, g)} : {pasa: false, letra: ''}; }
  // la final aún no tiene lista (la FAN la carga más tarde): con la eliminatoria terminada se deduce del puesto en su categoría (10 por categoría con 2 series, 20 con 4)
  const hueco = c.lenex.pruebas.find(h => h !== p && dirEsFinal(h) && !h.filas.length && h.hn && h.nombre === p.nombre && h.sexo === p.sexo && (h.fecha || '') >= (p.fecha || ''));
  if (hueco && f.puesto && !p.prov && p.filas.every(y => y.t || y.estado)) {
    const pos = 1 + p.filas.filter(y => y.t && !y.estado && (y.cat || '') === (f.cat || '') && y.t < f.t).length;      // el puesto que cuenta es el de su categoría, no el general
    if (pos > hueco.hn * 5) return {pasa: false, letra: '', prov: true};
    return {pasa: true, letra: hueco.hn >= 4 ? (pos <= 10 ? 'A' : 'B') : '', prov: true};
  }
  return null;
}
const dirDestinoTxt = d => !d ? '' : (d.pasa ? (d.letra ? 'Final ' + d.letra : 'Pasa a la final') : 'No se clasifica') + (d.prov ? ' (prov.)' : '');
/* «Infantil Fem.» / «Junior Masc.» → «Infantil» / «Júnior»: la categoría de cada año de nacimiento sale de las finales */
function dirCatPorNac(c) {
  const m = {}; c.lenex.pruebas.filter(dirEsFinal).forEach(q => q.filas.forEach(y => { if (y.cat && y.nac && !m[y.nac]) m[y.nac] = y.cat.replace(/\s*(fem|masc)\.?$/i, '').replace(/^junior$/i, 'Júnior').trim(); }));
  return m;
}
/* puestos de una eliminatoria como en las hojas de los clubes: general (por tiempo entre todos), de su categoría (el oficial) y de su año de nacimiento */
function dirRangos(p, f) {
  if (!f.t || f.estado) return null;
  const ok = p.filas.filter(y => y.t && !y.estado);
  return {gen: 1 + ok.filter(y => y.t < f.t).length, cat: f.puesto || 0, ano: 1 + ok.filter(y => y.nac === f.nac && y.t < f.t).length, n: ok.length};
}
const dirOrdenClasif = (a, b) => (!a.t - !b.t) || (a.puesto || 999) - (b.puesto || 999) || (a.t || 0) - (b.t || 0);
const dirTablaClasif = (filas, marcar, dist = 0, rfen, prueba) => { const ins = filas.some(f => f.ins);
  // misma tabla que «Por serie» (nombre · club y año · tiempo grande con su diferencia y la marca de inscripción), pero la primera columna es el PUESTO
  return `<div class="tw"><table class="rt dir-t dir-t2 dir-t3"><tr><th class="dir-pos-h">Puesto</th><th>Nadador</th><th class="num c-t">Tiempo${ins ? '<small class="dir-th-ref"> · inscrito</small>' : ''}</th></tr>
  ${filas.map(f => { const cls = marcar(f) ? ' class="dir-yo"' : f.rfen ? ' class="dir-nuestro"' : '', d = dirDebajo(f, dist, cls, 2, rfen);
    return `<tr${cls}${dirNadAttr(f)}><td class="dir-pos"${dirRowspan(d)}><b>${f.puesto ? `${f.puesto}º` : '—'}</b>${f.pc ? `<small class="dir-pc">${esc(f.pc)}</small>` : ''}${f.conj ? `<div class="tiny dir-conj" title="Puesto entre todos los grupos">${f.conj}º total</div>` : ''}</td>
    <td><b>${dirNombre(f, prueba)}</b><div class="tiny muted dir-club">${esc(f.club)}${f.nac ? ` · ${f.nac}` : ''}</div></td>
    <td class="num dir-tt">${dirCeldaTiempo(f)}</td></tr>${d.html}`; }).join('')}</table></div>`; };
/* Orden de los tramos oficiales: de menor a mayor edad de inicio («14-15 años», «14-90 años», «16-90 años») */
const dirOrdenTramo = t => { const m = /(\d+)\D+(\d+)/.exec(t || ''); return m ? +m[1] * 1000 + +m[2] : 1e9; };
function dirClasificacion(p, marcar, ano, rfen) {
  const dist = dirDist(p.nombre);
  if (p.filas.some(f => f.cat)) {   // como la clasificación oficial: por tramo de edad de la federación; el año de nacimiento es solo un filtro
    const tramos = [...new Set(p.filas.map(f => f.cat || ''))].sort((a, b) => dirOrdenTramo(a) - dirOrdenTramo(b));
    return tramos.map(t => { const L = p.filas.filter(f => (f.cat || '') === t && (!ano || f.nac === Number(ano))); if (!L.length) return '';
      return `<div class="ent-sel">${t ? `Clasificación ${esc(t)}` : 'Sin clasificación'} <span class="of">${L.filter(f => f.t && !f.estado).length} con tiempo</span></div>${dirTablaClasif(L.sort(dirOrdenClasif), marcar, dist, rfen, p.nombre)}`; }).join('');
  }
  const anos = [...new Set(p.filas.map(f => f.nac || 0))].sort((a, b) => b - a).filter(y => !ano || y === Number(ano));
  return anos.map(y => `<div class="ent-sel">${y ? `Nacidos en ${y}` : 'Sin año'}</div>${dirTablaClasif(p.filas.filter(f => (f.nac || 0) === y).sort(dirOrdenClasif), marcar, dist, rfen, p.nombre)}`).join('');
}
/* ── Unificar la clasificación de una prueba ──
   Por defecto se ve como siempre: por categoría o año de nacimiento y solo el grupo del nadador. Dos botones permiten verla de otra manera:
   «Todos los años juntos» (una sola tabla, por tiempo) y «Todos los grupos juntos» (los demás grupos de la MISMA prueba, p. ej. FAN 1 y FAN 2:
   sus tiempos, no solo el puesto «total»). La elección se mantiene mientras la web está abierta. */
let DIR_UNIF = {anos: false, grupos: false, serie: true};
const DIR_CLASIF = new Map(); let DIR_CLASIF_N = 0;
/* Otros grupos de la misma prueba (mismo nombre, sexo y categoría; «FAN 1» con «FAN 2»): los mismos que junta dirConjunta */
function dirPares(c, p) {
  const base = g => String(g || '').replace(/\s*\d+$/, '').trim();
  if (!c || !c.lenex || !p.categoria || !/\d$/.test(p.sesion || '')) return [];
  return c.lenex.pruebas.filter(q => q !== p && q.categoria && /\d$/.test(q.sesion || '') && q.sesion !== p.sesion && base(q.sesion) === base(p.sesion)
    && q.nombre === p.nombre && q.sexo === p.sexo && dirNorm(q.categoria) === dirNorm(p.categoria));
}
/* Filas ordenadas por tiempo (los sin tiempo, al final) con el puesto recalculado entre las que se enseñan */
function dirPorTiempo(filas) {
  const ok = filas.filter(f => f.t && !f.estado).sort((a, b) => a.t - b.t), resto = filas.filter(f => !(f.t && !f.estado));
  let pos = 0;
  return [...ok.map((f, i) => { if (!i || ok[i - 1].t !== f.t) pos = i + 1; return Object.assign({}, f, {puesto: pos, conj: undefined}); }), ...resto.map(f => Object.assign({}, f, {puesto: null, conj: undefined}))];
}
function dirClasifHTML(c, p, rfen, marcar, ano, op) {
  const pares = op.grupos ? dirPares(c, p) : [], dist = dirDist(p.nombre);
  if (!op.anos && !pares.length) return dirAvisoConj(p) + dirClasificacion(p, marcar, ano, rfen);
  const filas = [p, ...pares].flatMap(q => q.filas.map(f => pares.length ? Object.assign({}, f, {club: `${f.club || ''} · ${q.sesion}`}) : f)).filter(f => !ano || f.nac === Number(ano));
  const con = L => L.filter(f => f.t && !f.estado).length;
  if (op.anos) return `<div class="ent-sel">${pares.length ? 'Todos los grupos y todos los años' : 'Todos los años'} juntos <span class="of">${con(filas)} con tiempo</span></div>${dirTablaClasif(dirPorTiempo(filas), marcar, dist, rfen, p.nombre)}`;
  // grupos juntos pero cada categoría (o año) en su tabla, ordenada por tiempo entre todos los grupos
  const clave = f => p.filas.some(x => x.cat) ? (f.cat || '') : (f.nac || 0);
  const grupos = [...new Set(filas.map(clave))].sort((a, b) => p.filas.some(x => x.cat) ? dirOrdenTramo(a) - dirOrdenTramo(b) : b - a);
  return grupos.map(g => { const L = filas.filter(f => clave(f) === g);
    return `<div class="ent-sel">${p.filas.some(x => x.cat) ? (g ? `Clasificación ${esc(g)}` : 'Sin clasificación') : (g ? `Nacidos en ${g}` : 'Sin año')} · ${esc([p, ...pares].map(q => q.sesion).join(' + '))} <span class="of">${con(L)} con tiempo</span></div>${dirTablaClasif(dirPorTiempo(L), marcar, dist, rfen, p.nombre)}`; }).join('');
}
function dirClasifInterior(id) {
  const k = DIR_CLASIF.get(id); if (!k) return '';
  const {c, p, rfen, marcar, ano} = k, pares = dirPares(c, p);
  const varios = p.filas.some(f => f.cat) ? new Set(p.filas.map(f => f.cat || '')).size > 1 || new Set(p.filas.map(f => f.nac || 0)).size > 1 : new Set(p.filas.map(f => f.nac || 0)).size > 1;
  const boton = (clave, v, txt) => `<button type="button" class="chip${DIR_UNIF[clave] === v ? ' on' : ''}" data-unif="${clave}:${v ? 1 : 0}">${txt}</button>`;
  const ctl = [varios ? `<div class="chips sub dir-unif">${boton('anos', false, 'Por año')}${boton('anos', true, 'Todos los años juntos')}</div>` : '',
    pares.length ? `<div class="chips sub dir-unif">${boton('grupos', false, 'Solo este grupo')}${boton('grupos', true, 'Todos los grupos juntos')}</div>` : ''].join('');
  const hayS = p.filas.some(f => f.serie) && new Set(p.filas.map(f => f.serie)).size > 1, m = hayS ? dirMarcha(p) : null;
  const ord = hayS ? `<div class="chips sub dir-unif">${boton('serie', true, 'Por serie')}${boton('serie', false, 'Por puesto')}</div>` : '';
  const vp = '';
  const cuerpo = hayS && DIR_UNIF.serie ? dirSeries(p, m, false) : ctl + dirClasifHTML(c, p, rfen, marcar, ano, {anos: varios && DIR_UNIF.anos, grupos: pares.length && DIR_UNIF.grupos});
  return ord + vp + cuerpo;
}
/* La clasificación de una prueba con sus botones de unir; se vuelve a pintar sola al pulsarlos */
function dirClasifBloque(c, p, rfen, marcar, ano) {
  if (DIR_CLASIF.size > 400) DIR_CLASIF.clear();
  const id = 'dc' + (++DIR_CLASIF_N); DIR_CLASIF.set(id, {c, p, rfen, marcar, ano});
  return `<div class="dir-clasif" data-dc="${id}">${dirClasifInterior(id)}</div>`;
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-unif]'); if (!b) return;
  const w = b.closest('[data-dc]'); if (!w) return;
  const [clave, v] = b.dataset.unif.split(':'); DIR_UNIF[clave] = v === '1';
  w.innerHTML = dirClasifInterior(w.dataset.dc);
  document.querySelectorAll('[data-dc]').forEach(o => { if (o !== w) o.innerHTML = dirClasifInterior(o.dataset.dc); });   // las demás pruebas abiertas siguen la misma elección
});
// Aviso de la clasificación conjunta: con qué grupos se compara y si falta alguno por nadar
const dirAvisoConj = p => !p.conjCon ? '' : `<div class="tiny dir-aviso-conj">«Total» = puesto entre ${p.conjCon.join(' y ')}${p.conjPend.length
  ? ` · <b>provisional: pendiente de finalizar ${p.conjPend.join(' y ')}</b>` : ' · definitivo'}</div>`;
const dirNombrePrueba = p => `<b class="dir-prueba">${esc(p.nombre)}</b> <span class="muted">${dirSexo(p.sexo)}${p.categoria ? ` · ${esc(p.categoria)}` : ''}</span>`;
function dirSeguirHTML(c, rfen, op = {}) {
  dirConjunta(c); dirColores(c);
  const s = Object.hasOwn(SW, rfen) ? SW[rfen] : null, L = dirSusPruebas(c, rfen), varios = c.desde !== c.hasta;
  const cab = op.sinCab ? '' : `<a class="volver" href="#directo?c=${Number(c.id)}">${ico('flecha-atras')}Toda la competición</a>
    <div class="card sub-cab"><span class="ante">${c.estado === 'en_curso' ? '<span class="dir-punto"></span>EN DIRECTO · ' : ''}${esc(c.titulo)} · ${dirFechas(c)}${lugarSpan(c.titulo, c.desde, c.hasta, lugarC(c), ' · ')}</span>
      <h1>${s ? esc(s.n) : 'Nadador'}</h1>${s ? avBtn('id:' + Number(s.id), 'Avisarme de ' + s.n.split(' ')[0]) : ''}</div>
    ${dirDePdf(c) ? DIR_AVISO_PDF : ''}
    ${dirSelector(c, rfen)}`;
  if (!L.length) return cab + `<div class="vacio">${s ? esc(s.n.split(' ')[0]) : 'Este nadador'} no aparece en las series publicadas de esta competición.</div>`;
  const prim = L.find(x => x.estado !== 'hecha'), hechas = L.filter(x => x.estado === 'hecha' && x.f.t && !x.f.rel);
  const resumen = `${s && hechas.length > 1 ? `<div class="fam-botones" style="margin:10px 0 0">${dirCompartirTodoBtn(s, c, hechas)}</div>` : ''}<p class="small" style="margin:10px 2px">${L.length} ${L.length === 1 ? 'prueba' : 'pruebas'}${prim ? ` · la próxima, <b>${esc(prim.p.nombre)}</b>${prim.p.hora ? ` (empieza a las <b>${esc(prim.p.hora)}</b>)` : ''}` : ' · todas nadadas'}.</p>`;
  const tarjeta = x => {
    const series = [...new Set(x.p.filas.map(f => f.serie))].sort((a, b) => a - b);
    const posta = dirSuPosta(x.f, rfen);
    const est = x.estado === 'hecha' ? `<div class="dir-res">${posta ? `Relevo · ${posta} · equipo ` : 'Resultado '}<b>${dirTiempo(x.f)}</b>${x.f.puesto ? ` · <b>${(o => o ? esc(o.puesto + 'º' + (o.de >= o.puesto ? ' de ' + o.de : '')) : '')(dirPuestoOficial(x.p, x.f))}</b> ${esc(x.f.cat ? 'en ' + x.f.cat : x.f.conj ? `en ${x.p.sesion}` : '')}<span class="tiny muted"> (puesto oficial de la federación)</span>` : ''}${x.f.conj ? ` · <b>${x.f.conj}º de ${x.f.conjN}</b> entre ${x.p.conjCon.join(' y ')}${x.p.conjPend.length ? ` <span class="muted">(provisional: pendiente de finalizar ${x.p.conjPend.join(' y ')})</span>` : ''}` : ''}${x.f.dst ? `<div class="dir-destino">${dirInsignia(x.f).trim()}</div>` : x.f.fl ? `<div class="dir-destino">${dirInsignia(x.f).trim()}</div>` : ''}${posta ? `<div class="tiny dir-parc">Relevistas: ${dirRelevistas(x.f, rfen)}</div>` : ''}</div>`
      : x.estado === 'en_marcha' ? `<div class="dir-res vivo">Se está nadando: van ${x.hechas} de ${x.series} series. La suya es la ${x.posSerie}ª.</div>`
      : `<div class="dir-res pend">Por nadar</div>`;
    /* Cada prueba es una tarjeta plegada con su resumen (hora, prueba, tiempo y puesto); al pulsarla se abre con todos sus datos, gráficas y comparación */
    const po = x.estado === 'hecha' ? dirPuestoOficial(x.p, x.f) : null;
    const corto = x.estado === 'hecha' ? `<b>${dirTiempo(x.f)}</b>${po ? ` · ${esc(po.puesto + 'º' + (po.de >= po.puesto ? ' de ' + po.de : ''))}` : ''}${posta ? ' · relevo' : ''}`
      : x.estado === 'en_marcha' ? `<span class="dir-punto"></span><b>Se está nadando</b> · serie ${x.posSerie} de ${x.series}` : `Serie ${x.posSerie} de ${x.series} · calle ${x.f.calle}`;
    return `<details class="card dir-seg dir-seg-${x.estado}" data-car-clave="${esc(`${x.p.sesion || ''}|${x.p.num}`)}"${L.length === 1 ? ' open' : ''}>
      <summary class="dir-seg-top"><div class="dir-hora">${dirHoraTxt(x.p, varios && x.p.fecha ? dfmt(x.p.fecha) : 'empieza')}</div>
        <div class="dir-seg-txt">${dirNombrePrueba(x.p)}<div class="dir-seg-corto">${corto}</div></div><span class="dir-chev" aria-hidden="true">›</span></summary>
      <div class="dir-seg-cuerpo">
      <div class="tiny muted" style="margin:0 0 6px">Prueba ${x.p.num}${x.p.sesion ? (dirSesTexto(c) ? ` · ${esc(x.p.sesion)}` : ` · sesión ${esc(x.p.sesion)}`) : ''}</div>
      <div class="dir-datos"><div><small>Serie</small><b>${x.posSerie} de ${x.series}</b></div><div><small>Calle</small><b>${x.f.calle}</b></div><div><small>Inscrito</small><b>${x.f.ins ? fmt(x.f.ins) : '—'}</b></div>${x.f.rt != null ? `<div><small>Reacción</small><b>${dirReaccion(x.f.rt)}</b></div>` : ''}</div>
      ${x.estado !== 'hecha' && x.p.id && x.f.serie && typeof avBtn === 'function' ? `<div class="dir-av-fila">${avBtn('sr:' + x.p.id + '|' + x.f.serie, 'Avisarme cuando termine su serie')}<span class="tiny muted">Avisarme cuando termine su serie</span></div>` : ''}
      ${dirCuentaHTML(c, x)}
      ${est}
      ${x.estado === 'hecha' ? phHTML(s, c, x.p, x.f) : ''}
      ${x.estado === 'hecha' && s && x.f.t && !x.f.rel ? dirCompartirBtn(s, c, x) : ''}
      <details class="dir-mas"><summary>Con quién nada (su serie)</summary>${dirTablaFilas(x.rivales, f => dirEsDe(f, rfen), dirDist(x.p.nombre), rfen, x.p.nombre)}</details>
      <details class="dir-mas"><summary>Toda la prueba (${x.p.filas.length} ${x.f.rel ? 'equipos' : 'nadadores'})${x.estado === 'hecha' ? ' · clasificación' : ''}</summary>${x.estado === 'hecha' ? dirClasifBloque(c, x.p, rfen, f => dirEsDe(f, rfen), null) : series.map(n => `<div class="ent-sel">Serie ${n}</div>${dirTablaFilas(x.p.filas.filter(f => f.serie === n), f => dirEsDe(f, rfen), dirDist(x.p.nombre), rfen, x.p.nombre)}`).join('')}</details>
      </div>
    </details>`;
  };
  if (op.sinCab) return resumen + L.map(tarjeta).join('');      // dentro de la página de la competición: sin cabecera ni enlaces
  return cab + resumen + L.map(tarjeta).join('') + `<a class="btn" href="#directo?c=${Number(c.id)}&solo=0" style="margin-top:6px">Ver toda la competición</a>
    <p class="tiny muted" style="margin-top:8px">La hora es la de inicio de cada prueba según el programa. Su serie se nada después de las anteriores: con «serie 3 de 8», nada en la tercera.</p>`;
}

/* Categorías de una competición para mostrar: «Prebenjamín · Benjamín · Alevín» (o «Todas las categorías» si el nombre no las dice) */
const DIR_CATS = [['PRE', 'Prebenjamín'], ['BEN', 'Benjamín'], ['ALE', 'Alevín'], ['INF', 'Infantil'], ['JUN', 'Junior'], ['ABS', 'Absoluto']];
function dirCatEtiquetas(titulo) {
  const t = String(titulo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/master/.test(t)) return ['Máster'];
  if (/larga distancia/.test(t)) return ['Larga distancia'];
  const L = [];
  if (/prebenjamin/.test(t)) L.push('Prebenjamín');
  if (/(?<!pre)benjamin/.test(t)) L.push('Benjamín');
  if (/alevin/.test(t)) L.push('Alevín');
  if (/infantil/.test(t)) L.push('Infantil');
  if (/junior/.test(t)) L.push('Junior');
  if (/absolut/.test(t)) L.push('Absoluto');
  if (!L.length && (/clubes/.test(t) && /andaluc/.test(t) || /campeonato fan/.test(t))) return ['Infantil', 'Junior', 'Absoluto'];
  return L.length ? L : ['Todas las categorías'];
}
/* ¿Es una competición de esta categoría? (clave vacía = todas; si el nombre no dice categoría, vale para todas) */
function dirCompDeCat(c, key) {
  if (!key) return true;
  const cats = dirCatsDe(c.titulo);
  return !cats || cats.has(key);
}
/* Fecha bien visible: día y mes grandes (o «10–13» si dura varios días) y el año pequeño */
function dirFechaTile(c) {
  const a = String(c.desde || ''), z = String(c.hasta || c.desde || '');
  if (!a) return '';
  const da = +a.slice(8, 10), dz = +z.slice(8, 10), ma = MES[+a.slice(5, 7) - 1], mz = MES[+z.slice(5, 7) - 1];
  return `<div class="dir-fecha" aria-label="${esc(dirFechas(c))}"><b>${a === z ? da : `${da}–${dz}`}</b><span>${ma === mz ? ma : `${ma}–${mz}`}</span><small>${a.slice(0, 4)}</small>${dirNuestras(c).length ? '<img class="dir-logo" src="logo_cna.png" alt="Nada el club" title="Nada el club">' : ''}</div>`;
}
const dirAlMomentoTxt = c => `Resultados al momento · ${[c.alMomento.getHours(), c.alMomento.getMinutes(), c.alMomento.getSeconds()].map(n => String(n).padStart(2, '0')).join(':')}`;
const dirPts = n => Number(n).toLocaleString('es', {maximumFractionDigits: 1});
/* Clasificación por clubes de la competición (archivo que publica la FAN): UNA línea con el puesto y los puntos del club, que se despliega
   para ver todos los clubes. Va dentro de la propia competición (tarjeta y resumen), no en una sección aparte. */
function dirClubesLinea(c) {
  const k = c && c.clubes; if (!k || !dirUrlOk(k.url)) return '';
  const F = k.filas || [], mio = F.find(f => /axarq/i.test(f[1])), enlace = `<a class="small sun" href="${esc(k.url)}" target="_blank" rel="noopener">Ver el archivo de la federación ›</a>`;
  if (!F.length) return `<p class="small" style="margin:6px 0 0">${ico('grupo')} La federación ha publicado la clasificación por clubes · ${enlace}</p>`;
  const fila = f => `<tr class="${/axarq/i.test(f[1]) ? 'me' : ''}"><td class="num">${f[0]}º</td><td>${/axarq/i.test(f[1]) ? '<b>' + esc(f[1]) + '</b>' : esc(f[1])}</td><td class="num"><b>${dirPts(f[2])}</b></td></tr>`;
  return `<details class="dir-clubes-d"><summary>${ico('grupo')} Clasificación de clubes: <b>${mio ? `${mio[0]}º de ${F.length}` : `${F.length} clubes`}</b>${mio ? ` · <b class="sun">${dirPts(mio[2])} puntos</b>` : ''}<span class="dir-clubes-v">ver todos ›</span></summary>
    <table class="rt">${F.map(fila).join('')}</table><p class="tiny muted" style="margin:6px 0 0">Puntos totales de la clasificación de la federación. ${enlace}</p></details>`;
}
/* Dónde fue, por las marcas de los nadadores del club en esas fechas (la RFEN lleva el lugar de cada marca); la más repetida */
function dirLugarPorMarcas(desde, hasta) {
  const n = {};
  DATA.swimmers.forEach(sw => sw.ev.forEach(e => e.h.forEach(x => { if (!x[8] && x[4] && x[0] >= desde && x[0] <= (hasta || desde)) n[x[4]] = (n[x[4]] || 0) + 1; })));
  const L = Object.entries(n).sort((a, b) => b[1] - a[1]);
  return L.length ? lugTitulo(L[0][0]) : '';
}
/* Competiciones ya terminadas que ya no están en directo.json (solo guarda los últimos días): salen de clasif_clubes.json (todas las de la temporada) */
const dirPasadas = d => { const ids = new Set(((d && d.competiciones) || []).map(c => String(c.id)));
  return Object.entries(DIR_CL).filter(([id, v]) => v && v.titulo && !ids.has(id)).map(([id, v]) => ({id: Number(id), titulo: v.titulo, ambito: v.ambito || '', desde: v.desde, hasta: v.hasta || v.desde, estado: 'terminada', archivo: true,
    lugar: v.lugar || dirLugarPorMarcas(v.desde, v.hasta), instalacion: v.instalacion || '', inicio: v.inicio || '', fin: v.fin || '', web: v.web || null, docs: v.docs || [], clubes: v.url ? v : null})); };
/* ¿Compitió este nadador en esa competición ya terminada? (por las fechas de sus marcas) */
const dirCompitio = (s, c) => competicionesDe(s).some(u => u.fecha >= c.desde && u.desde <= (c.hasta || c.desde));
/* Dónde y cuándo, con todo lo que la federación publica de esa competición: instalación y localización, día y hora de inicio y fin.
   Para las familias es lo más importante de la tarjeta. (El tamaño de la piscina no se muestra: la federación no lo publica.) */
const DIR_DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const dirDiaHora = iso => { const d = new Date(String(iso).slice(0, 10) + 'T00:00:00'), h = String(iso).slice(11, 16); return `${DIR_DIAS[d.getDay()]} ${d.getDate()} ${MES[d.getMonth()]}${h ? ' · ' + h : ''}`; };
function dirDondeCuando(c) {
  const lug = lugarC(c) || c.lugar || '', sitio = [c.instalacion, lug].filter((x, i, L) => x && L.indexOf(x) === i);
  const cuando = c.inicio && c.inicio.length > 10 ? `${dirDiaHora(c.inicio)} → ${dirDiaHora(c.fin || c.inicio)}` : '';
  const fila = (t, v) => v ? `<div class="dir-i"><b>${t}</b><span>${v}</span></div>` : '';
  const html = fila('Dónde', sitio.length ? sitio.map(esc).join(' · ') : '') + fila('Cuándo', esc(cuando));
  return html ? `<div class="dir-info">${html}</div>` : '';
}
/* Suscribirse al calendario de toda la temporada: un solo enlace (ics/<CAT>.ics) que el móvil vuelve a leer solo, así se añaden y corrigen
   todas las competiciones sin hacer nada más. En iPhone se abre con webcal://; en Android se copia el enlace y se pega en Google Calendar. */
const dirCalHref = cat => `ics/${/^(PRE|BEN|ALE|INF|JUN|ABS)$/.test(cat) ? cat : 'CNA'}.ics`;
function dirSuscripcionHTML(cat) {
  const k = /^(PRE|BEN|ALE|INF|JUN|ABS)$/.test(cat) ? cat : 'CNA', nom = k === 'CNA' ? 'toda la temporada' : `la temporada (${(DIR_CATS.find(x => x[0] === k) || [])[1]})`;
  const https = SITIO_URL + dirCalHref(k), web = 'webcal://' + https.replace(/^https?:\/\//, '');
  return `<details class="dir-susc"><summary>${ico('calendario')}Suscribirme al calendario de ${nom}</summary>
    <p class="tiny muted">Un solo enlace y el calendario de tu móvil se llena con todas las competiciones; si cambia un día o un lugar, se corrige solo.</p>
    <div class="dir-susc-pasos"><div><b>iPhone</b><a class="btn" href="${esc(web)}">Suscribirme</a></div>
    <div><b>Android</b><button type="button" class="btn ghost" data-copiar="${esc(https)}">Copiar enlace</button><span class="tiny muted">En Google Calendar (web): Otros calendarios → Desde URL.</span></div></div></details>`;
}
/* Cómo llegar (mapa) y Añadir al calendario: en la ficha de una competición y en el Resumen */
/* Botón «Mi vídeo de la carrera» (página video-carrera/): en las competiciones de esta temporada que ya tienen carreras (en curso, terminadas o con resultados) */
function dirBtnVideo(c) {
  const hay = c.estado === 'en_curso' || c.estado === 'terminada' || c.archivo || (c.lenex && (c.lenex.pruebas || []).some(p => (p.filas || []).some(f => f.t && f.serie && f.calle)));
  return String(c.desde || '') >= '2026-09-01' && hay ? `<a class="btn ghost" href="video-carrera/?c=${Number(c.id)}" style="margin-top:8px">${ico('crono')}Foto finish con tu vídeo</a>` : '';
}
function dirAccionesComp(c) {
  const lugar = [c.instalacion, lugarC(c) || c.lugar].filter((x, i, A) => x && A.indexOf(x) === i).join(', ');
  const mapa = lugar && !/confirmar|designar|determinar/i.test(lugar) ? `<a class="btn btn-ama" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}" target="_blank" rel="noopener">${ico('ubicacion')}Cómo llegar</a>` : '';
  const cal = c.estado !== 'terminada' ? `<a class="btn btn-ama" href="${dirIcsHref(c)}">${ico('calendario')}Añadir al calendario</a>` : '';
  const cats = dirCatEtiquetas(c.titulo).map(l => (DIR_CATS.find(x => x[1] === l) || [])[0]).filter(Boolean);
  const susc = c.estado !== 'terminada' ? dirSuscripcionHTML(cats.length === 1 ? cats[0] : '') : '';
  return mapa || cal ? `<div class="dir-prox-acc">${mapa}${cal}</div>${susc}` : '';
}
/* Ficha de una competición que aún no tiene series ni resultados (la del calendario): dónde, cuándo, documentos y las dos acciones */
function dirFichaCompeticion(c) {
  const docs = (c.docs || []).filter(d => dirUrlOk(d.url)).map(d => `<a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.t)} ›</a>`);
  if (dirUrlOk(c.web)) docs.unshift(`<a href="${esc(c.web)}" target="_blank" rel="noopener">Web de la competición ›</a>`);
  // aviso si los datos que llegan a este móvil son viejos (mala cobertura: la página enseña la última copia guardada)
  const hace = DIR && DIR.actualizado ? (Date.now() - Date.parse(String(DIR.actualizado).replace(' ', 'T'))) / 6e4 : 0;
  const viejo = c.estado === 'en_curso' && hace > 45 ? `<div class="card dir-aviso-viejo"><b>Datos de hace ${hace >= 120 ? Math.round(hace / 60) + ' horas' : Math.round(hace) + ' minutos'}</b> (${esc(String(DIR.actualizado).replace('T', ' a las ').slice(5))}). Puede que falte cobertura o que la federación no haya publicado nada nuevo. Cierra y vuelve a abrir la app con buena conexión.</div>` : '';
  return `<a class="volver" href="#directo">${ico('flecha-atras')}Todas las competiciones</a>${viejo}
    <div class="card sub-cab"><span class="ante">${dirFechas(c)} · ${esc(c.ambito || '')}${lugarSpan(c.titulo, c.desde, c.hasta, lugarC(c), ' · ')}</span><h1>${esc(c.titulo)}</h1>
      <div class="dir-cats">${dirCatEtiquetas(c.titulo).map(l => `<span class="dir-cat">${esc(l)}</span>`).join('')}${c.estado !== 'terminada' ? `<span class="dir-cuando">${esc(ccFalta(c))}</span>` : ''}</div>
      ${dirDondeCuando(c)}${dirNotaAprox(c)}</div>
    ${dirAccionesComp(c)}${dirBtnVideo(c)}
    <div class="card"><p class="small" style="margin:0">${c.estado === 'terminada' || c.archivo ? 'Competición terminada: las series y los resultados completos están en la web de la federación; los tiempos de cada nadador del club, en su ficha.' : 'Las series y los resultados aparecerán aquí cuando la federación publique la web de la competición. Si tienes los avisos activados, te avisamos al móvil en cuanto salgan.'}</p></div>
    ${docs.length ? `<div class="card"><div class="h">Documentos de la federación</div><div class="dir-docs">${docs.join('')}</div></div>` : ''}`;
}
/* Competiciones ya archivadas (sin series de la FAN): se arma el mismo «lenex» con lo que ya sabemos de cada nadador del club (sus marcas de esos días
   y el puesto que guardó la RFEN), para poder sacar el mismo «Resumen del campeonato · para compartir» que en las demás. Sin relevos (no se guardan). */
const DIR_RES_ARCH = new Map();
function dirLenexArchivo(c) {
  const hasta = c.hasta || c.desde, P = new Map(); let pool = '';
  DATA.swimmers.forEach(s => (s.ev || []).forEach(e => (e.h || []).forEach(x => {
    if (x[8] || x[11] || !(x[1] > 0) || x[0] < c.desde || x[0] > hasta) return;      // x[11]: primera posta de un relevo, no es una prueba de la jornada
    pool = pool || ({'25m': '25 m', '50m': '50 m'}[x[2]] || '');
    const k = [e.e, s.g, x[0]].join('|');
    if (!P.has(k)) P.set(k, {nombre: e.e, sexo: s.g, fecha: x[0], hora: '', num: P.size + 1, categoria: '', filas: []});
    P.get(k).filas.push({rfen: String(s.id), n: s.n, club: 'C.N. Axarquia', t: x[1], puesto: x[6] || 0, nac: s.y, serie: 0, calle: 0, estado: ''});
  })));
  const pruebas = [...P.values()].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre));
  return pruebas.length ? {piscina: pool, lugar: c.lugar || '', pruebas} : null;
}
/* Cuadro de la izquierda de cada prueba: la hora de salida; si la federación no la publica (competiciones ya archivadas), el número de la prueba
   en lugar de un «--:--» que no dice nada */
function dirHoraTxt(p, etiqueta) {
  if (p && /^\d{1,2}:\d{2}$/.test(String(p.hora || ''))) return `<small>${etiqueta}</small><b>${esc(p.hora)}</b>`;
  return p && p.num ? `<small>prueba</small><b>${esc(String(p.num))}</b>` : `<small>&nbsp;</small><b>·</b>`;
}
function dirTarjeta(c) {
  const nos = dirNuestras(c), hechas = nos.filter(f => f.t || f.estado).length;
  const docs = (c.docs || []).filter(d => dirUrlOk(d.url)).map(d => `<a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.t)}</a>`);
  if (dirUrlOk(c.web)) docs.unshift(`<a href="${esc(c.web)}" target="_blank" rel="noopener">Web de la competición</a>`);
  const mias = new Set([BEN, ...familiaIds().map(id => SW[id])].filter(Boolean).map(x => x.cat)), cuando = c.estado === 'proxima' ? ccFalta(c) : '';
  return `<div class="card dir-c dir-${c.estado}" id="dir-c-${Number(c.id)}">
    <a class="dir-c-abrir" href="#directo?c=${Number(c.id)}" aria-label="Abrir ${esc(c.titulo)}"></a>
    <div class="dir-c-top">${dirFechaTile(c)}<div class="dir-c-tit">
      <div class="h">${c.estado === 'en_curso' ? '<span class="dir-punto"></span>EN DIRECTO · ' : ''}${esc(c.titulo)}</div>
      <div class="dir-cats">${dirCatEtiquetas(c.titulo).map(l => { const k = (DIR_CATS.find(x => x[1] === l) || [])[0], propia = k && (mias.has(k) || (k === 'ABS' && ['INF', 'JUN', 'ABS'].some(x => mias.has(x)))); return `<span class="dir-cat${propia ? ' mia' : ''}">${esc(l)}</span>`; }).join('')}${cuando ? `<span class="dir-cuando">${esc(cuando)}</span>` : ''}</div></div></div>
    ${c.alMomento ? `<div class="tiny muted" data-alm="${Number(c.id)}">${dirAlMomentoTxt(c)}</div>` : ''}
    <div class="tiny muted">${dirFechas(c)} · ${esc(c.ambito)}${c.instalacion || c.inicio ? '' : lugarSpan(c.titulo, c.desde, c.hasta, lugarC(c), ' · ')}</div>
    ${c.instalacion || c.inicio ? dirDondeCuando(c) : ''}${dirNotaAprox(c)}
    ${(c.estado === 'proxima' || c.estado === 'en_curso') ? dirAccionesComp(c) : ''}
    ${c.archivo ? '<p class="small muted" style="margin:6px 0">Competición terminada. Las series y los resultados completos están en la web de la federación; los tiempos de cada nadador del club, en su ficha.</p>' : nos.length ? `<p class="small" style="margin:6px 0">${nos.length} ${nos.length === 1 ? 'participación' : 'participaciones'} del club${hechas ? ` · ${hechas} con resultado` : dirDePdf(c) ? ' · series publicadas, aún sin resultados' : ''}</p>`
      : c.lenex ? '<p class="small muted" style="margin:6px 0">Sin nadadores del club.</p>'
      : dirUrlOk(c.web) ? '<p class="small muted" style="margin:6px 0">La web de la competición ya está publicada: las series y los resultados aparecerán aquí en cuanto la federación suba sus datos.</p>'
      : '<p class="small muted" style="margin:6px 0">Las series y los resultados aparecerán aquí cuando la federación publique la web de la competición.</p>'}
    ${dirClubesLinea(c)}
    ${c.lenex ? `<a class="btn" href="#directo?c=${Number(c.id)}" style="margin-top:8px">${dirDePdf(c) ? 'Ver las series' : 'Ver series y resultados'}</a>` : ''}
    ${dirBtnVideo(c)}
    ${typeof tarjetaAbrir !== 'function' ? '' : c.lenex && hechas ? `<a class="btn ghost" href="#directo?c=${Number(c.id)}&tarjeta=c:*" style="margin-top:8px">Resumen del campeonato · para compartir</a>`
      : c.archivo && !c.lenex && (DIR_RES_ARCH.set(String(c.id), c), dirLenexArchivo(c)) ? `<button type="button" class="btn ghost" data-tj-arch="${Number(c.id)}" style="margin-top:8px">Resumen del campeonato · para compartir</button>` : ''}
    ${docs.length ? `<div class="dir-docs"><span class="muted">Documentos de la federación:</span>${docs.join('')}</div>` : ''}
    ${c.archivo ? [BEN, ...familiaIds().map(id => SW[id])].filter((x, i, L) => x && L.indexOf(x) === i && dirCompitio(x, c)).map(x => `<a class="btn dir-btn-mio" href="#nadador/${x.id}/resultados">Ver los resultados de ${esc(String(x.n).split(' ')[0])} ›</a>`).join('') : BEN && dirSusPruebas(c, String(BEN.id)).length ? `<a class="btn dir-btn-mio" href="#directo?c=${Number(c.id)}&n=${Number(BEN.id)}">Seguir a ${esc(BEN.n.split(' ')[0])}: sus pruebas y horarios</a>` : ''}
  </div>`;
}

/* ── Una competición: cronograma de todas las pruebas, en orden de hora, con filtros ──
   Cada prueba es una fila (hora, nombre, cuántas series y cómo va, quién del club nada) que se abre para ver sus series.
   Filtros (en la dirección, para poder compartirla): del club o todas, categoría, año de nacimiento y sexo
   (las pruebas mixtas salen tanto en femenino como en masculino). */
const DIR_SEXOS = [['', 'Todos'], ['F', 'Femenino'], ['M', 'Masculino']];
// Categoría de un nadador por su año de nacimiento (las del club; más pequeños que benjamín = prebenjamín)
function dirCatDeNac(nac) {
  if (!nac) return null;
  const c = DATA.cats.find(x => (x.yrs || []).includes(nac));
  if (c) return c.key;
  const abs = DATA.cats.find(x => x.key === 'ABS');
  if (abs && nac < Math.min(...abs.yrs)) return 'ABS';   // más mayores que los años que hoy tiene el club: también Absoluto
  const ben = DATA.cats.find(x => x.key === 'BEN');
  return ben && nac > Math.max(...ben.yrs) ? 'PRE' : null;
}
const dirCatLabel = k => k === 'PRE' ? 'Prebenjamín' : (DATA.cats.find(x => x.key === k) || {}).label || k;
// Cómo va una prueba: series hechas de cuántas
function dirMarcha(p) {
  const series = [...new Set(p.filas.map(f => f.serie))].sort((a, b) => a - b);
  const hechas = series.filter(n => p.filas.some(f => f.serie === n && (f.t || f.estado))).length;
  // la federación va añadiendo las series de una final según se nadan: «hn» es cuántas tendrá en total (mientras falten, la prueba NO está terminada)
  const total = Math.max(series.length, p.hn || 0);
  // una prueba con series sin publicar, cuando YA se nada una posterior (los chicos tras las chicas…), no puede seguir «nadándose»: sus series ya se nadaron y la federación aún no ha subido el resultado
  const sup = !!p.__sup && hechas > 0 && hechas < total;
  return {series, total, hechas, porPublicar: sup, estado: !hechas ? 'pendiente' : hechas >= total || sup ? 'hecha' : 'en_marcha'};
}
/* Las pruebas se nadan UNA tras otra: si una prueba posterior del mismo día ya tiene resultados, las anteriores ya acabaron (aunque la federación tarde en publicar alguna serie) */
function dirMarcarSuperadas(c) {
  const dias = new Map();
  ((c.lenex && c.lenex.pruebas) || []).forEach(p => { const k = p.fecha || ''; if (!dias.has(k)) dias.set(k, []); dias.get(k).push(p); });
  dias.forEach(L => {
    L.sort((a, b) => (a.hora || '').localeCompare(b.hora || '') || (a.num || 0) - (b.num || 0));
    let ult = -1; L.forEach((p, i) => { if (p.filas.some(f => f.t || f.estado)) ult = i; });
    L.forEach((p, i) => { p.__sup = i < ult; });
  });
}
// Una prueba entra si alguno de sus nadadores cumple categoría y año (y, con «del club», si es del club)
function dirFiltrar(c, f) {
  const vale = x => (!f.solo || x.rfen) && (!f.cat || dirCatDeNac(x.nac) === f.cat) && (!f.ano || x.nac === Number(f.ano));
  // las finales de la tarde que aún no tienen lista (huecos del horario oficial) entran con todas las pruebas y, con «solo club», si en su eliminatoria nada alguien del club
  const hueco = p => !p.filas.length && p.src === 'horario' && !f.cat && !f.ano &&
    (!f.solo || c.lenex.pruebas.some(q => q !== p && q.num === p.num && q.sexo === p.sexo && q.fecha === p.fecha && q.filas.some(x => x.rfen)));
  return c.lenex.pruebas.filter(p => (!f.sx || p.sexo === f.sx || p.sexo === 'X') && (p.filas.some(vale) || hueco(p)));
}
// Series de una prueba, cada una con sus calles (la que se está nadando, marcada)
/* Una serie ya nadada se ordena por tiempo (el que llegó primero arriba; sin tiempo al final); la que no ha salido, por calle */
const dirOrdenSerie = L => L.some(f => f.t) ? L.slice().sort((a, b) => (!a.t - !b.t) || (!!a.estado - !!b.estado) || (a.t || 0) - (b.t || 0) || a.calle - b.calle) : L;
const dirSeries = (p, m, vivo) => m.series.map(n => `<div class="ent-sel${n === m.hechas + 1 ? ' dir-serie-ya' : ''}">Serie ${n}${(f0 => f0 ? (f0.fc ? ' · ' + esc(f0.fc) : '') + (f0.fl ? ' · Final ' + f0.fl : '') : '')(p.filas.find(x => x.serie === n))}${n <= m.hechas ? '' : vivo && n === m.hechas + 1 ? ' · <b class="dir-vivo-txt">nadándose</b>' : m.porPublicar ? ' · <span class="muted">resultados por publicar</span>' : ''}${n > m.hechas && p.id && !m.porPublicar ? avBtn('sr:' + p.id + '|' + n, 'Avisarme cuando termine esta serie') : ''}</div>${dirTablaFilas(dirOrdenSerie(p.filas.filter(x => x.serie === n)), () => false, dirDist(p.nombre), undefined, p.nombre)}`).join('') + (m.total > m.series.length ? `<p class="tiny muted dir-faltan">Faltan ${m.total - m.series.length} ${m.total - m.series.length === 1 ? 'serie' : 'series'} por publicar: la federación las añade según se van nadando.</p>` : '') + (m.hechas && m.estado !== 'hecha' ? `<details class="dir-mas" open><summary>Clasificación provisional (${p.filas.filter(f => f.t && !f.estado).length} con tiempo, faltan series)</summary>${dirClasificacion(Object.assign({}, p, {filas: p.filas.filter(f => f.t || f.estado)}), () => false)}</details>` : '');
/* Botón «Compartir en WhatsApp» de una carrera: tiempo, veredicto (mejor marca / a X s de su mejor) y puesto oficial */
/* Datos para compartir las carreras X (una o varias) de un nadador en una competición */
function dirCompartirObj(s, c, X) {
  const L = c.lenex || {}, filas = [], carreras = [];
  X.forEach((x, i) => {
    const H = typeof phHistoria === 'function' ? phHistoria(s, c, x.p, x.f) : null, v = H ? phVeredicto(H, x.f.t) : null, o = dirPuestoOficial(x.p, x.f);
    const enSerie = x.rivales.filter(y => y.t && !y.estado).sort((u, w) => u.t - w.t), k = enSerie.findIndex(y => y === x.f) + 1;
    const vs = v ? {txt: v.txt.replace(/[¡!]/g, '').replace(/(\d)\.(\d)/g, '$1,$2').replace(/^./, m => m.toUpperCase()), ok: v.cls === 'good'} : null;
    filas.push({l: `${x.p.nombre} ${x.p.sexo === 'F' ? 'fem.' : x.p.sexo === 'M' ? 'masc.' : ''}`.trim(), t: fmt(x.f.t), a: `Serie ${x.posSerie} de ${x.series} · calle ${x.f.calle}`,
      b: [o ? `${o.puesto}º de ${o.de} en la clasificación${o.cat ? ' (' + o.cat + ')' : ''}` : '', k ? `${k}º de ${enSerie.length} en su serie` : ''].filter(Boolean).join(' · '),
      c: vs ? vs.txt.replace(/^./, m => m.toLowerCase()) : '', ok: !!(vs && vs.ok)});
    carreras.push(Object.assign(compartirCarreraDe(x.p, x.f, vs), {i}));
  });
  const solo = X.length === 1;
  return {enlace: `${COMPARTIR_WEB}#directo?c=${Number(c.id)}&n=${Number(s.id)}`, titulo: s.n, comp: String(c.titulo || '').replace(/\s*\(provisional\)/i, ''),
    donde: [lugarDe(c.titulo, c.desde, c.hasta) || lugarC(c), dirFechas(c)].filter(Boolean).join(' · '), piscina: L.piscina || '',
    resumen: solo ? '' : `${X.length} pruebas nadadas`, filas, carreras};
}
/* «Compartir en WhatsApp» de una carrera */
const dirCompartirBtn = (s, c, x) => compartirBtn({armar: () => dirCompartirObj(s, c, [x])});
/* «Compartir todas sus carreras» de la competición: permite elegir cuáles enviar */
const dirCompartirTodoBtn = (s, c, X) => compartirBtn({armar: () => dirCompartirObj(s, c, X)}, 'Compartir sus carreras de esta competición');
/* Tus nadadores primero: los que sigues en este dispositivo y nadan en esta competición, con acceso directo a sus pruebas */
function dirMisNadadores(c) {
  const ids = [BEN, ...familiaIds().map(id => SW[id])].filter(Boolean).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i);
  const L = ids.map(x => ({x, P: dirSusPruebas(c, String(x.id))})).filter(o => o.P.length);
  if (!L.length) return '';
  return `<div class="card dir-mios"><div class="h">${ico('nadador')}${L.length === 1 ? 'Tu nadador en esta competición' : 'Tus nadadores en esta competición'}</div>${L.map(({x, P}) => {
    const hechas = P.filter(o => o.estado === 'hecha').length;
    return `<div class="dir-mio-f"><div><b>${esc(x.n)}</b><div class="tiny muted">${P.length} prueba${P.length === 1 ? '' : 's'}${hechas ? ` · ${hechas} con resultado` : ' · aún por nadar'}</div></div>
      <a class="btn dir-btn-mio" href="#directo?c=${Number(c.id)}&n=${Number(x.id)}">Ver ${hechas ? 'resultados' : 'horas y calles'} ›</a></div>`; }).join('')}</div>`;
}
let DIR_CUERPOS = new Map();
/* Monta el contenido de una prueba la primera vez que se abre */
/* Aviso de «serie terminada» (tarjeta=s:PRUEBA:SERIE): la página abre esa prueba, se coloca en esa serie y la resalta un momento. Si la prueba no está en pantalla
   (otro día o filtro), devuelve false y se enseña la tarjeta-foto de la serie, como antes. */
function dirIrSerie(host, spec) {
  const m = /^s:(.+):(\d+)$/.exec(spec || ''); if (!m || !host) return false;
  let pid = m[1]; try { pid = decodeURIComponent(pid); } catch (e) { /* tal cual */ }
  const det = [...host.querySelectorAll('details[data-pid]')].find(x => x.dataset.pid === pid); if (!det) return false;
  for (let a = det.parentElement; a; a = a.parentElement) if (a.tagName === 'DETAILS' && !a.open) a.open = true;
  det.open = true; dirLlenar(det); det.querySelectorAll('details.dir-mas').forEach(x => { x.open = true; });
  const h = [...det.querySelectorAll('.ent-sel')].find(e => new RegExp('^Serie ' + m[2] + '(\\D|$)').test(e.textContent.trim()));
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = h || det, cab = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cab-h')) || 64) + 12;
    window.scrollTo({top: Math.max(0, window.scrollY + el.getBoundingClientRect().top - cab - 8), behavior: 'auto'});
    el.classList.add('dir-serie-aviso'); setTimeout(() => el.classList.remove('dir-serie-aviso'), 6000);
  }));
  return true;
}
function dirLlenar(det) {
  const h = det && det.querySelector && det.querySelector(':scope > .dir-cuerpo[data-cuerpo]');
  if (!h || h.dataset.listo) return;
  const f = DIR_CUERPOS.get(h.dataset.cuerpo); if (!f) return;
  h.dataset.listo = '1'; h.innerHTML = f();
}
/* ── Calendario del mes ──
   Cuadrícula (lunes a domingo) con las competiciones en sus días: nombre claro, lugar y cuánto falta, y un color por categoría (el de la
   categoría del nadador si la competición va a ella). Encima, la próxima competición; tocar una lleva a su tarjeta, que sale debajo con todos
   sus datos. Las de varios días ocupan todos sus días. mes = 'AAAA-MM'. */
const DIR_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIR_COLOR_CAT = {PRE: '#e0861a', BEN: '#0f9d8a', ALE: '#1f9d55', INF: '#8b3fd9', JUN: '#d4537e', ABS: '#0a6cff'};
const DIR_COLOR_TODAS = '#5b7380';
function dirColorComp(c) {
  const cats = dirCatsDe(c.titulo); if (!cats || !cats.size) return DIR_COLOR_TODAS;
  const mia = BEN && BEN.cat; return DIR_COLOR_CAT[mia && cats.has(mia) ? mia : [...cats][0]] || DIR_COLOR_TODAS;
}
/* Nombre corto pero claro para la casilla del calendario («Liga 2ª», «Andalucía Alevín invierno», «Cto. clubes 2ª»…) */
function dirNombreCorto(titulo) {
  const t = String(titulo || ''), x = t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const jn = /(\d+)\s*[ªa]?\s*jornada/.exec(x), jor = jn ? ` ${jn[1]}ª` : '';
  const cats = dirCatEtiquetas(t), catTxt = cats.length === 1 && cats[0] !== 'Todas las categorías' ? cats[0] : cats.length === 2 ? cats.map(k => k.slice(0, 3)).join('-') : '';
  const est = /invierno/.test(x) ? ' invierno' : /verano/.test(x) ? ' verano' : /primavera/.test(x) ? ' primavera' : '';
  if (/larga distancia/.test(x)) return 'Larga distancia';
  if (/master/.test(x)) return 'Máster';
  if (/desafio/.test(x)) return 'Desafío ' + (/oriental/.test(x) ? 'oriental' : 'occidental');
  if (/final/.test(x) && /liga/.test(x)) return 'Final Liga';
  if (/liga/.test(x)) return 'Liga' + jor + (/zona oriental|zonal/.test(x) ? ' zonal' : '');
  if (/copa/.test(x)) return 'Copa clubes';
  if (/final/.test(x) && /clubes/.test(x)) return 'Final clubes';
  if (/clubes/.test(x)) return 'Cto. clubes' + jor;
  if (/espana/.test(x)) return 'España' + (catTxt ? ' ' + catTxt : '');
  if (/campeonato fan/.test(x)) return 'Cto. FAN' + (/p50/.test(x) ? ' P50' : /p25/.test(x) ? ' P25' : '');
  if (/campeonato andalucia/.test(x)) return 'Andalucía' + (catTxt ? ' ' + catTxt : '') + est;
  return t.replace(/^[IVXLC]+\s+/, '').split(/\s+/).slice(0, 3).join(' ');
}
/* Etiqueta mínima para las casillas estrechas del móvil (el nombre completo va en la agenda de debajo) */
function dirEtiquetaCal(c) {
  const n = dirNombreCorto(c.titulo);
  if (/^Liga/.test(n)) return /zonal/.test(n) ? 'Zonal' : 'Liga';
  if (/clubes/.test(n)) return 'Clubes';
  if (/^Andaluc/.test(n)) return 'Andal.';
  if (/^Larga/.test(n)) return 'Larga';
  if (/^Cto\. FAN/.test(n)) return 'FAN';
  return n.split(' ')[0].slice(0, 7);
}
/* Nombre de la competición para la casilla del calendario: el de la federación, sin el número romano ni «- Lugar» (el lugar va debajo) y con
   abreviaturas de lo largo («Jornada» → «J.», «Prebenjamín – Benjamín – Alevín» → «Pre-Ben-Alevín») */
function dirNombreCal(c) {
  let t = String(c.titulo || '').replace(/^[IVXLC]+\s+/, '');
  const lug = dirLugarCorto(c); t = t.replace(/\s+[-–]\s+[^-–]+$/, m => (lug && dirNorm(m).includes(dirNorm(lug))) || /\s[-–]\s+[A-ZÁÉÍÓÚ][\wáéíóúñ.]*(\s[A-ZÁÉÍÓÚ][\wáéíóúñ.]*)?$/.test(m) && !/zona|fase|sede/i.test(m) ? '' : m);
  return t.replace(/Prebenjam[ií]n\s*[-–]\s*Benjam[ií]n\s*[-–]\s*Alev[ií]n/i, 'Pre-Ben-Alevín').replace(/Benjam[ií]n\s*[-–]\s*Alev[ií]n/i, 'Ben-Alevín').replace(/Infantil\s*[-–]\s*J[uú]nior/i, 'Inf-Júnior')
    .replace(/\bJornada\b/g, 'J.').replace(/\bCampeonato\b/g, 'Camp.').replace(/\s{2,}/g, ' ').trim();
}
const dirLugarCorto = c => String(lugarC(c) || c.lugar || '').replace(/\s*\(.*?\)/g, '').trim();
function dirDiasPara(c) { const h = new Date(); h.setHours(0, 0, 0, 0); return Math.round((new Date(c.desde + 'T00:00:00') - h) / 864e5); }
const dirCuandoCorto = c => { const n = dirDiasPara(c); return c.estado === 'en_curso' ? 'hoy' : n <= 0 ? 'hoy' : n === 1 ? 'mañana' : n < 60 ? `en ${n} d` : `en ${Math.round(n / 30)} m`; };
function dirCalendarioHTML(comps, mes, qCat) {
  const hoy = dirHoy(), [Y, M] = (/^\d{4}-\d{2}$/.test(mes || '') ? mes : hoy.slice(0, 7)).split('-').map(Number);
  const ym = (y, m) => { const d = new Date(Date.UTC(y, m - 1, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
  const ini = `${Y}-${String(M).padStart(2, '0')}-01`, dias = new Date(Date.UTC(Y, M, 0)).getUTCDate(), desp = (new Date(Date.UTC(Y, M - 1, 1)).getUTCDay() + 6) % 7;
  const fin = `${Y}-${String(M).padStart(2, '0')}-${String(dias).padStart(2, '0')}`;
  const delMes = comps.filter(c => (c.hasta || c.desde) >= ini && c.desde <= fin).sort((a, b) => a.desde.localeCompare(b.desde));
  const sig = [...comps].filter(c => c.estado !== 'terminada').sort((a, b) => a.desde.localeCompare(b.desde))[0];
  /* Calendario de fin de semana: lunes a jueves, columnas estrechas (casi nunca hay nada); viernes, sábado y domingo, anchas, para que quepan el nombre y el lugar.
     Una competición de varios días es UNA sola tarjeta que ocupa todos sus días de la semana (si cruza el domingo, sigue en la semana siguiente). */
  const ancho = i => i >= 4 ? ' df' : ' dn';
  const fechaDe = n => `${Y}-${String(M).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
  const totalCeldas = Math.ceil((desp + dias) / 7) * 7, semanas = [];
  for (let w = 0; w < totalCeldas / 7; w++) {
    const D = Array.from({length: 7}, (_, i) => { const n = w * 7 + i - desp + 1; return n >= 1 && n <= dias ? n : null; });
    const segs = [];
    delMes.forEach(c => { const d0 = c.desde, d1 = c.hasta || c.desde; let a = -1, b = -1;
      D.forEach((n, i) => { if (!n) return; const f = fechaDe(n); if (f >= d0 && f <= d1) { if (a < 0) a = i; b = i; } });
      if (a >= 0) segs.push({c, a, b, ini: fechaDe(D[a]) === d0, fin: fechaDe(D[b]) === d1}); });
    const carriles = [];
    segs.forEach(sg => { let l = 0; while (carriles[l] && carriles[l].some(o => !(sg.b < o.a || sg.a > o.b))) l++; (carriles[l] = carriles[l] || []).push(sg); sg.l = l; });
    const filas = carriles.length;
    const dayHTML = D.map((n, i) => n === null ? `<div class="cal-d vacio${ancho(i)}" style="grid-column:${i + 1};grid-row:1 / span ${filas + 1}"></div>`
      : `<div class="cal-d${ancho(i)}${fechaDe(n) === hoy ? ' hoy' : ''}" style="grid-column:${i + 1};grid-row:1 / span ${filas + 1}"><span class="cal-n">${n}</span></div>`).join('');
    const segHTML = segs.map(({c, a, b, l, ini, fin}) => {
      const lug = dirLugarCorto(c), cuando = c.estado !== 'terminada' && ini ? dirCuandoCorto(c) : '';
      const tit = `${esc(c.titulo)}${lug ? ' · ' + esc(lug) : ''}${c.estado !== 'terminada' ? ' · ' + esc(ccFalta(c)) : ''}`;
      return `<a class="cal-e ${c.estado}${ini ? '' : ' sigue'}${fin ? '' : ' continua'}${b < 4 ? ' estrecha' : ''}" style="--c:${dirColorComp(c)};grid-column:${a + 1} / ${b + 2};grid-row:${l + 2}" href="#directo?c=${Number(c.id)}" title="${tit}"><b class="cal-c">${esc(dirEtiquetaCal(c))}</b><b class="cal-l">${esc(dirNombreCal(c))}</b>${lug ? `<small class="cal-lug">${esc(lug)}</small>` : ''}${cuando ? `<small class="cal-f">${cuando}</small>` : ''}</a>`; }).join('');
    semanas.push(`<div class="cal-w">${dayHTML}${segHTML}</div>`);
  }
  const nav = o => `#directo?v=cal&m=${ym(Y, M + o)}${qCat}`;
  const banner = sig ? `<a class="cal-prox" style="--c:${dirColorComp(sig)}" href="#directo?v=cal&m=${sig.desde.slice(0, 7)}${qCat}"><span class="cal-prox-f">${esc(ccFalta(sig))}</span><span class="cal-prox-t"><b>${esc(sig.titulo)}</b><small>${esc(dirFechas(sig))}${dirLugarCorto(sig) ? ' · ' + esc(dirLugarCorto(sig)) : ''}${sig.ambito ? ' · ' + esc(sig.ambito) : ''}</small></span></a>` : '';
  const ley = [...DIR_CATS.map(([k, l]) => `<span class="cal-ley-i"><i style="background:${DIR_COLOR_CAT[k]}"></i>${l}</span>`), `<span class="cal-ley-i"><i style="background:${DIR_COLOR_TODAS}"></i>Todas</span>`, '<span class="cal-ley-i"><i class="cal-ley-v"></i>En directo</span>'].join('');
  return `${banner}<div class="card cal"><div class="cal-cab"><a class="btn ghost" href="${nav(-1)}" aria-label="Mes anterior">‹</a><b>${DIR_MESES[M - 1]} ${Y}</b><a class="btn ghost" href="${nav(1)}" aria-label="Mes siguiente">›</a></div>
    <div class="cal-wh">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => `<div class="cal-s${ancho(i)}">${d}</div>`).join('')}</div>${semanas.join('')}
    <div class="cal-ley tiny muted">${ley}</div><p class="tiny muted" style="margin:6px 0 0">Toca una competición para ver sus datos. Las ya terminadas salen más apagadas.${delMes.some(c => c.aprox) ? ' * Fecha aproximada: se corregirá en cuanto la federación la publique.' : ''}</p></div>
    ${delMes.length ? `<div class="cal-agenda">${delMes.map(c => { const lug = dirLugarCorto(c), cats = dirCatEtiquetas(c.titulo).join(' · ');
      const d1 = new Date(c.desde + 'T00:00:00'), d2 = new Date((c.hasta || c.desde) + 'T00:00:00'), f1 = `${d1.getDate()} ${MES[d1.getMonth()]}`, fecha = c.desde === (c.hasta || c.desde) ? f1 : `${d1.getDate()}–${d2.getDate()} ${MES[d2.getMonth()]}`;
      return `<a class="cal-ag ${c.estado}" style="--c:${dirColorComp(c)}" href="#directo?c=${Number(c.id)}"><span class="cal-ag-f">${esc(fecha)}</span><span class="cal-ag-t"><b>${esc(dirNombreCorto(c.titulo))}</b><small>${esc([lug, cats].filter(Boolean).join(' · '))}</small></span><span class="cal-ag-c${c.estado === 'terminada' ? ' ok' : ''}">${c.estado === 'terminada' ? 'terminada' : esc(ccFalta(c))}</span></a>`; }).join('')}</div>` : ''}
    ${delMes.length ? delMes.map(dirTarjeta).join('') : '<div class="vacio">No hay competiciones este mes.</div>'}`;
}
function dirDetalle(c, f) {
  dirConjunta(c); dirColores(c);
  f = Object.assign({solo: false, cat: '', sx: '', ano: ''}, f);      // por defecto TODA la competición; las pruebas del club se marcan aparte
  const L = c.lenex, nos = dirNuestras(c), del = dirDelClub(c), pruebas = dirFiltrar(c, f);
  const cats = [...new Set(L.pruebas.flatMap(p => p.filas.map(x => dirCatDeNac(x.nac))).filter(Boolean))]
    .sort((a, b) => (a === 'PRE' ? -1 : DATA.cats.findIndex(x => x.key === a)) - (b === 'PRE' ? -1 : DATA.cats.findIndex(x => x.key === b)));
  // años de nacimiento de la competición (de la categoría elegida, si hay), del más pequeño al mayor
  const anos = [...new Set(L.pruebas.flatMap(p => p.filas.filter(x => (!f.solo || x.rfen) && (!f.cat || dirCatDeNac(x.nac) === f.cat)).map(x => x.nac)).filter(Boolean))].sort((a, b) => b - a);
  const chips = (nombre, ops, actual) => `<div class="chips sub" data-chips="${nombre}">${ops.map(([v, t]) => `<button class="chip ${v === actual ? 'on' : ''}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
  const filtros = `<div class="card dir-filtros">
      ${chips('dsolo', [['', 'Todas las pruebas'], ['1', 'Solo con nadadores del club']], f.solo ? '1' : '')}
      ${cats.length > 1 ? chips('dcat', [['', 'Todas las categorías'], ...cats.map(k => [k, dirCatLabel(k)])], f.cat) : ''}
      ${anos.length > 1 ? chips('dano', [['', 'Todos los años'], ...anos.map(y => [String(y), String(y)])], f.ano) : ''}
      ${chips('dsx', DIR_SEXOS, f.sx)}
    </div>`;
  const varios = c.desde !== c.hasta;
  const hayFiltro = !!(f.cat || f.sx || f.ano || f.solo);
  // los colores se explican abiertos la primera vez que se entra (después, con el botón «Colores»)
  const leyPrimera = (() => { try { if (localStorage.getItem('cna_ley_vista')) return false; localStorage.setItem('cna_ley_vista', '1'); return true; } catch (e) { return false; } })();
  /* Varios días: botones con los días arriba (una sola lista de pruebas, la del día elegido) y, dentro del día, las sesiones de mañana y tarde plegables.
     Por defecto: hoy si la competición está en curso y hoy es un día suyo; si no, el día de lo que se nada ahora o toca después; si no, el primero. */
  const dias = [...new Set(pruebas.map(p => p.fecha).filter(Boolean))].sort();
  const marchaP = pruebas.find(p => dirMarcha(p).estado === 'en_marcha') || pruebas.find(p => dirMarcha(p).estado !== 'hecha');
  const hoyISO = new Date().toLocaleDateString('sv');
  const dia = dias.length < 2 ? '' : dias.includes(f.dia) ? f.dia : c.estado === 'en_curso' && dias.includes(hoyISO) ? hoyISO : c.estado === 'en_curso' && marchaP && marchaP.fecha ? marchaP.fecha : dias[0];
  const diaTxt = d => { const x = new Date(d + 'T12:00:00'); return ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][x.getDay()] + ' ' + x.getDate(); };
  /* Resumen de la jornada en imagen (la misma que llega con el aviso de fin de jornada): se puede abrir cuando se quiera, un botón por día con carreras del club */
  const diasRes = typeof tarjetaAbrir === 'function' ? [...new Set(nos.filter(x => x.t && !x.estado && x.p && x.p.fecha).map(x => x.p.fecha))].sort() : [];
  const diaSel = dia || dias[0] || '', conResumen = diasRes.includes(diaSel);      // el botón «Resumen» de la barra sirve para el día elegido; en gris si ese día aún no hay carreras del club
  // El contenido de cada prueba (sus tablas) solo se monta al abrirla: con cientos de nadadores, dibujar todas a la vez eran ~14.000 elementos
  DIR_CUERPOS = new Map();
  const cuerpoDe = (p, m, vivo) => () => m.estado === 'hecha' ? `${dirClasifBloque(c, p, '', () => false, f.ano)}${m.series.some(n => n) ? `<details class="dir-mas"><summary>Ver por series</summary>${dirSeries(p, m, vivo)}</details>` : ''}` : dirSeries(p, m, vivo);
  const fila = p => {
    // nombres del club en la prueba: solo los de la categoría y el año elegidos
    const m = dirMarcha(p), club = p.filas.filter(x => x.rfen && (!f.cat || dirCatDeNac(x.nac) === f.cat) && (!f.ano || x.nac === Number(f.ano))), vivo = m.estado === 'en_marcha';
    const nombres = [...new Map(club.map(x => [x.rfen === '?' || x.rfen === 'club' ? x.n : x.rfen, x])).values()];
    const quien = nombres.length ? `<div class="dir-quien">${nombres.slice(0, 8).map(x => `<span>${esc(x.rfen === 'club' ? 'Relevo del club' : x.n.split(' ')[0] + (x.n.split(' ')[1] ? ' ' + x.n.split(' ')[1][0] + '.' : ''))}${dirInsignia(x)}</span>`).join('')}${nombres.length > 8 ? `<span class="muted">+${nombres.length - 8}</span>` : ''}</div>` : '';
    const est = m.estado === 'hecha' ? '<span class="dir-est hecha">Terminada</span>' + (m.porPublicar ? ' <span class="tiny muted">· faltan resultados por publicar</span>' : '') : vivo ? `<span class="dir-est vivo"><span class="dir-punto"></span>Serie ${m.hechas + 1} de ${m.total}</span>` : `<span class="dir-est">${m.total} ${m.total === 1 ? 'serie' : 'series'}</span>`;
    if (!p.filas.length) {      // final del horario sin lista todavía: solo la hora y el aviso (se rellena sola cuando la FAN la publica)
      const pre = c.lenex.pruebas.find(q => q !== p && q.num === p.num && q.sexo === p.sexo && q.fecha === p.fecha), hechas = pre && pre.filas.length && pre.filas.every(x => x.t || x.estado);
      return `<div class="card dir-p dir-p-pendiente dir-p-hueco" data-pid="${esc(String(p.id || p.num))}"><div class="dir-hora">${dirHoraTxt(p, 'hora')}</div>
        <div class="dir-p-txt">${dirNombrePrueba(p)}<div class="tiny muted">Prueba ${p.num}${p.sesion ? ` · ${/^\d+$/.test(p.sesion) ? 'sesión ' : ''}${esc(p.sesion)}` : ''} · ${hechas ? 'se publicará la lista de la final en cuanto la FAN la saque' : 'se nada cuando acaben las eliminatorias'}</div>${quien}</div></div>`;
    }
    DIR_CUERPOS.set(String(p.id || p.num), cuerpoDe(p, m, vivo));
    const mia = (f.miosIds || []).some(id => p.filas.some(x => dirEsDe(x, id)));      // prueba de un nadador seguido: destacada, sin ocultar las demás
    return `<details class="card dir-p dir-p-${m.estado}${mia ? ' dir-p-mia' : ''}${club.length ? ' dir-p-club' : ''}" data-pid="${esc(String(p.id || p.num))}" data-car-clave="${esc(`${p.sesion || ''}|${p.num}`)}">
      <summary><div class="dir-hora">${dirHoraTxt(p, varios && p.fecha && !dia ? dfmt(p.fecha) : 'hora')}${club.length ? '<img class="dir-logo" src="logo_cna.png" alt="Nada el club" title="Nada el club">' : ''}</div>
        <div class="dir-p-txt">${dirNombrePrueba(p)}
          <div class="tiny muted">Prueba ${p.num}${p.sesion ? ` · ${/^\d+$/.test(p.sesion) ? 'sesión ' : ''}${esc(p.sesion)}` : ''} · ${p.filas.length} nadadores ${est}</div>${quien}</div>
        <span class="dir-chev" aria-hidden="true">›</span></summary>
      <div class="dir-cuerpo" data-cuerpo="${esc(String(p.id || p.num))}"></div>
    </details>`;
  };
  /* Con nadador designado: arriba, solo SUS pruebas (las tarjetas «X en esta competición»); debajo, «Toda la sesión» plegada con todas las
     pruebas de cada sesión en la que nada, en orden. Al abrirla (y al abrir la pantalla en directo) se coloca en la prueba que se está nadando,
     con borde rojo, sin tener que buscarla. */
  const sesionesHTML = (() => {
    const ids = f.miosIds || []; if (!ids.length) return '';
    const todas = dirFiltrar(c, {solo: false, cat: '', sx: '', ano: ''}), mia = p => ids.some(id => p.filas.some(x => dirEsDe(x, id)));
    const grupo = p => `${p.fecha || ''}|${p.sesion || ''}`;
    const marca = ids.length === 1 && SW[ids[0]] ? SW[ids[0]].n.split(' ')[0] : 'tu nadador';
    const grupos = [...new Set(todas.map(grupo))].map(g => todas.filter(p => grupo(p) === g)).filter(G => G.some(mia));
    if (!grupos.length) return '';
    const todasV = grupos.flat(), actual = todasV.find(p => dirMarcha(p).estado === 'en_marcha');
    const suya = todasV.find(p => mia(p) && dirMarcha(p).estado !== 'hecha');
    const aviso = c.estado === 'en_curso' && actual ? `<div class="card dir-ahora"><span class="dir-punto"></span><span><b>Se está nadando:</b> prueba ${actual.num}, ${esc(actual.nombre)}.${suya && suya !== actual ? ` La siguiente de ${esc(marca)} es la ${suya.num} (${esc(suya.nombre)}): ${todasV.indexOf(suya) - todasV.indexOf(actual) - 1 > 0 ? `faltan ${todasV.indexOf(suya) - todasV.indexOf(actual) - 1} pruebas antes.` : 'es la siguiente.'}` : suya === actual ? ` Es la de ${esc(marca)}.` : ''}</span></div>` : '';
    return aviso;      // las sesiones completas ya están abajo, con los botones de día: aquí solo el aviso de lo que se nada ahora
  })();
  // el día elegido (botones arriba) y, dentro de él, cada sesión (mañana / tarde); con una sola sesión no hace falta plegar nada
  const delDia = dia ? pruebas.filter(p => p.fecha === dia) : pruebas;
  const sesiones = [...new Set(delDia.map(p => `${p.fecha || ''}|${p.sesion || ''}`))].map(g => delDia.filter(p => `${p.fecha || ''}|${p.sesion || ''}` === g));
  const nomSes = G => { const t = G[0].sesion || '', r = t.includes('·') ? t.split('·').slice(1).join('·').trim() : t; return r ? (dirSesTexto(c) ? esc(r) : 'Sesión ' + esc(r)) : ''; };
  const franja = G => { const h = (G.map(p => p.hora).filter(Boolean)[0]) || ''; return h ? (h < '15:00' ? 'Mañana' : 'Tarde') : 'Sesión'; };
  const horas = G => { const h = G.map(p => p.hora).filter(Boolean); return h.length ? ` · ${esc(h[0])}–${esc(h[h.length - 1])}` : ''; };
  const abierta = Math.max(0, sesiones.findIndex(G => G.some(p => dirMarcha(p).estado === 'en_marcha')) >= 0 ? sesiones.findIndex(G => G.some(p => dirMarcha(p).estado === 'en_marcha')) : sesiones.findIndex(G => G.some(p => dirMarcha(p).estado !== 'hecha')));
  const cuerpo = sesiones.length === 1
    ? `<div class="h h-sub dir-ses">${franja(sesiones[0])}${nomSes(sesiones[0]) ? ' · ' + nomSes(sesiones[0]) : ''}${horas(sesiones[0])}</div>${dirSesPrep(c, sesiones[0][0].sesion)}${sesiones[0].map(fila).join('')}`
    : sesiones.map((G, i) => `<details class="dir-mas dir-sesion"${i === abierta ? ' open' : ''}><summary><b>${franja(G)}</b>${nomSes(G) ? ' · ' + nomSes(G) : ''}${horas(G)} · ${G.length} pruebas</summary>${dirSesPrep(c, G[0].sesion)}${G.map(fila).join('')}</details>`).join('');
  return `<a class="volver" href="#directo">${ico('flecha-atras')}Todas las competiciones</a>
    <div class="card sub-cab"><span class="ante">${c.estado === 'en_curso' ? '<span class="dir-punto"></span>EN DIRECTO · ' : ''}${dirFechas(c)} · ${esc(c.ambito)}${lugarSpan(c.titulo, c.desde, c.hasta, lugarC(c), ' · ')}</span><h1>${esc(c.titulo)}</h1>
      ${dirDondeCuando(c)}
      ${nos.length ? `<p class="small" style="margin:6px 0 0">${del.length} nadadores del club · ${nos.length} participaciones</p>` : ''}<div data-ana-club="${Number(c.id)}"></div></div>
    ${dirAccionesComp(c)}${dirBtnVideo(c)}
    ${dirDePdf(c) ? DIR_AVISO_PDF : ''}
    ${c.clubes ? `<div class="card dir-clubes">${dirClubesLinea(c)}</div>` : ''}
    ${f.miosHTML !== undefined && f.miosHTML !== '' ? f.miosHTML : dirMisNadadores(c)}
    ${sesionesHTML}
    ${dirSelector(c, '')}
    ${(lista => lista)(`
    <div class="h dir-toda">Toda la competición</div>
    <div class="card dir-dias">${dias.length > 1 ? chips('ddia', dias.map(d => [d, diaTxt(d)]), dia) : ''}
      <div class="dir-barra"><span class="tiny muted">${delDia.length} de ${L.pruebas.length} pruebas${dia ? ' · ' + diaTxt(dia) : ''}</span>
        <button type="button" class="chip peq${hayFiltro ? ' on' : ''}" data-panel="dir-p-filtros">Filtrar${hayFiltro ? ' •' : ''}</button>
        <button type="button" class="chip peq" data-panel="dir-p-colores">Colores</button>
        ${typeof tarjetaAbrir === 'function' && diasRes.length ? `<button type="button" class="chip peq dir-resumen-b" data-tj="g:${esc(conResumen ? diaSel : '*')}" title="Resumen de tu grupo de nadadores, para compartir por WhatsApp">Mi grupo</button>` : ''}${typeof tarjetaAbrir === 'function' ? `<button type="button" class="chip peq dir-resumen-b"${conResumen ? ` data-tj="j:${esc(diaSel)}"` : ' disabled title="Aún no hay carreras del club este día"'}>${dias.length > 1 ? 'Resumen del día' : 'Resumen'}</button>${diasRes.length && dias.length > 1 ? '<button type="button" class="chip peq dir-resumen-b" data-tj="c:*" title="Todas las carreras del club en el campeonato">Resumen del campeonato</button>' : ''}` : ''}</div>
      <div class="dir-panel" id="dir-p-filtros"${hayFiltro ? '' : ' hidden'}>${filtros}</div>
      <div class="dir-panel" id="dir-p-colores"${leyPrimera ? '' : ' hidden'}>${dirLeyenda()}${(f.miosIds || []).length ? '<p class="tiny muted" style="margin:6px 0 0"><span class="dir-mia-pt"></span> Borde amarillo = pruebas de tu ' + (f.deGrupo ? 'grupo' : 'nadador') + '.</p>' : ''}</div></div>
    ${cuerpo || '<div class="vacio">Ninguna prueba con estos filtros.</div>'}`)}`;
}

/* Lo que se está nadando ahora o, si no, lo próximo: la prueba (en «Seguir a un nadador» y en la competición) y, dentro de ella, su serie.
   En una competición en curso la pantalla se coloca ahí al abrir, y un botón flotante vuelve a ese punto cuando se quiera. */
function dirActualEl(host, todas) {
  // todas = vista de la competición: lo que se nada en la competición (lista de pruebas), no las tarjetas de «mis nadadores» que van arriba
  if (todas) return host.querySelector('.dir-p-en_marcha') || host.querySelector('.dir-p-pendiente');
  return host.querySelector('.dir-seg-en_marcha, .dir-p-en_marcha') || host.querySelector('.dir-seg-pendiente, .dir-p-pendiente');
}
let DIR_SIN_SALTO = false, DIR_Y = null;
function dirIrActual(host, suave, todas) {
  const el = dirActualEl(host, todas); if (!el) return false;
  if (typeof soltarVuelta === 'function') soltarVuelta();
  for (let a = el.parentElement; a; a = a.parentElement) if (a.tagName === 'DETAILS' && !a.open) a.open = true;   // si está dentro de «Toda la sesión» o «Todas las pruebas», se abre
  if (el.tagName === 'DETAILS') { el.open = true; dirLlenar(el); }
  // la serie (cabecera + tabla) queda centrada en la pantalla, entre la cabecera de la web y la barra de abajo; si es más alta, su cabecera arriba
  requestAnimationFrame(() => {
    const ya = el.querySelector('.dir-serie-ya') || el, tabla = ya.nextElementSibling && ya.nextElementSibling.classList.contains('tw') ? ya.nextElementSibling : ya;
    const r1 = ya.getBoundingClientRect(), r2 = tabla.getBoundingClientRect(), cab = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cab-h')) || 64) + 8, pie = 84;
    const util = window.innerHeight - cab - pie, alto = r2.bottom - r1.top;
    window.scrollTo({top: Math.max(0, window.scrollY + r1.top - cab - (alto < util ? (util - alto) / 2 : 6)), behavior: suave ? 'smooth' : 'auto'});
  });
  return true;
}
/* La pantalla no se mueve sola al refrescarse el directo: se recuerda qué tarjeta se estaba viendo (y a qué altura) y, tras repintar, se vuelve a dejar igual.
   También se repite un instante después, por si algo se añade tarde (botones de foto finish, tablas…). Si el usuario toca o desplaza, se deja de corregir. */
let DIR_TOQUE = 0;
if (typeof document !== 'undefined' && document.addEventListener) ['touchstart', 'touchmove', 'wheel', 'keydown', 'mousedown'].forEach(ev => document.addEventListener(ev, () => { DIR_TOQUE = Date.now(); }, {passive: true, capture: true}));
function dirAnclaTomar(host) {
  const cab = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cab-h')) || 64) + 8;
  const gr = host.querySelector('.dir-grupo'), rg = gr && gr.getBoundingClientRect();      // mirando el grupo: que al crecer su lista no se mueva la pantalla
  if (rg && rg.bottom > cab + 30 && rg.top < window.innerHeight) return {sel: '.dir-grupo', top: rg.top};
  for (const el of host.querySelectorAll('details[data-pid], details.dir-seg[data-car-clave]')) {
    const r = el.getBoundingClientRect();
    if (r.bottom > cab + 30) return {sel: el.dataset.pid ? `details[data-pid="${CSS.escape(el.dataset.pid)}"]` : `details.dir-seg[data-car-clave="${CSS.escape(el.dataset.carClave)}"]`, top: r.top};
  }
  return null;
}
function dirAnclaPoner(host, a) {
  if (!a) return;
  const poner = () => {
    const el = host.isConnected && host.querySelector(a.sel); if (!el) return;
    const dy = el.getBoundingClientRect().top - a.top;
    if (Math.abs(dy) > 1) window.scrollBy(0, dy);
  };
  poner();      // una sola corrección, en el mismo instante del repintado (sin saltos escalonados)
}
/* Al refrescar, las tarjetas de prueba que NO han cambiado no se tocan: se conserva el mismo elemento (con su estado, su contenido ya cargado y sus botones).
   Solo se sustituye la que recibió tiempos nuevos. Así no hay parpadeos ni saltos: quien espera ve que solo se rellenan los tiempos cuando llegan. */
const DIR_TARJ_SEL = 'details[data-pid], details.dir-seg[data-car-clave]';
const dirTarjClave = el => { const m = el.closest('.dir-mi'); return (m ? 'm' + m.dataset.mi : '') + '|' + (el.dataset.pid || el.dataset.carClave); };
const dirTarjetasTomar = host => new Map([...host.querySelectorAll(DIR_TARJ_SEL)].map(el => [dirTarjClave(el), el]));
/* la firma incluye los DATOS de la prueba (el cuerpo de la tarjeta se rellena al abrirla, así que su HTML cerrado no cambia cuando llegan tiempos) */
const dirTarjetasFirmar = (host, c) => host.querySelectorAll(DIR_TARJ_SEL).forEach(el => {
  const clave = el.dataset.pid || el.dataset.carClave || '';
  const pr = c && c.lenex ? c.lenex.pruebas.find(q => el.dataset.pid ? String(q.id || q.num) === clave : `${q.sesion || ''}|${q.num}` === clave) : null;
  el.dataset.sig = String(dirHashTxt(el.outerHTML)) + ':' + (pr ? dirHashTxt(JSON.stringify(pr)) : 'x');
});
function dirTarjetasReusar(host, viejas) {
  if (!viejas) return;
  host.querySelectorAll(DIR_TARJ_SEL).forEach(n => { const o = viejas.get(dirTarjClave(n)); if (o && o !== n && o.dataset.sig && o.dataset.sig === n.dataset.sig) n.replaceWith(o); });
}
function vistaDirecto(app, p) {
  clearInterval(DIR_RELOJ);
  app.innerHTML = '<div class="portada" style="--foto:url(img/campeonatos.jpg)"><div class="portada-tit"><div class="portada-txt"><small>Federación Andaluza de Natación</small><h1>Competiciones</h1><p>Calendario, directo y resultados</p></div></div></div><div id="dir-host"><p class="empty">Cargando competiciones…</p></div>';
  // al elegir un día (o un filtro) la pantalla se queda donde está: solo se coloca sola al ABRIR la competición; para ir a la serie en curso está el botón
  let enGrupo = false, pintado = false, firma = '', desplazado = DIR_SIN_SALTO; DIR_SIN_SALTO = false; const toque0 = DIR_TOQUE;      // toque0: si el usuario toca o desplaza la pantalla, ya no se le coloca sola
  // huella de lo que se ve: si en 30 s no cambió nada, no se vuelve a montar la pantalla (menos trabajo y menos calor en el móvil)
  const firmaDe = d => dirHashTxt(JSON.stringify(d.competiciones, (k, v) => k === 'alMomento' ? undefined : v));
  const render = (d, forzar) => {
    const host = app.querySelector('#dir-host'); if (!host) return;
    const y = window.scrollY, abiertos = [...host.querySelectorAll('details[open] summary')].map(x => (x.querySelector('b') || x).textContent).concat([...host.querySelectorAll('details[open] summary')].map(x => x.textContent));
    const abiertasP = [...host.querySelectorAll('details[open][data-pid]')].map(x => x.dataset.pid);
    // sesiones (Mañana / Tarde) y «Todas las pruebas»: se recuerda cuáles estaban abiertas Y cuáles cerradas, para que un refresco no abra la de la tarde ni cierre la que se estaba mirando
    const sesEst = forzar ? new Map([...host.querySelectorAll('details.dir-sesion, details.dir-todas')].map(x => [(x.querySelector('summary') || x).textContent.trim().slice(0, 30), x.open])) : null;
    // lo que se estaba mirando: la primera tarjeta visible y a qué altura de la pantalla estaba; al repintar se vuelve a colocar igual (la pantalla no se mueve sola)
    const ancla = forzar ? dirAnclaTomar(host) : null, viejas = forzar ? dirTarjetasTomar(host) : null;
    // paneles «Filtrar» y «Colores»: si el usuario los tenía abiertos (o cerrados) se quedan así al refrescar
    const paneles = forzar ? new Map([...host.querySelectorAll('[data-panel]')].map(b => { const x = host.querySelector('#' + b.dataset.panel); return [b.dataset.panel, x ? x.hidden : null]; })) : null;
    const abiertasI = forzar ? [...host.querySelectorAll('details[data-pid][open] details[open]')].map(x => (x.closest('details[data-pid]').dataset.pid) + '|' + (x.querySelector('summary') || x).textContent.trim().slice(0, 40)) : [];
    const abiertasS = [...host.querySelectorAll('details.dir-seg[open]')].map(x => x.dataset.carClave);      // tarjetas de las pruebas del nadador que estaban abiertas
    const restS = () => host.querySelectorAll('details.dir-seg').forEach(x => { if (abiertasS.includes(x.dataset.carClave)) x.open = true; });
    let c = p.c ? (d.competiciones.find(x => String(x.id) === String(p.c)) || dirPasadas(d).find(x => String(x.id) === String(p.c))) : null;
    if (p.c && (!c || !c.lenex)) {      // competición ya fuera del directo: sus series y resultados salen de lo guardado (carreras/<id>.json)
      const id = String(p.c), g = DIR_ARCH.get(id);
      if (g) c = Object.assign({id: Number(id), titulo: g.titulo, desde: g.fecha, hasta: g.fecha, ambito: '', docs: [], web: null}, c || {}, {lenex: g.lenex, estado: 'terminada'});
      else if (g === undefined && typeof carCompeticion === 'function') { DIR_ARCH.set(id, null);
        carCompeticion(id).then(a => { if (!a) return; DIR_ARCH.set(id, {titulo: a.titulo, fecha: a.fecha, lenex: carComoLenex(a)}); if (app.isConnected && location.hash.includes('c=' + id)) render(d, true); }); }
    }
    const pie = `<p class="tiny muted" style="margin-top:12px">Datos de la Federación Andaluza (calendario y web de cada competición). Actualizado el ${dfmt(String(d.actualizado || '').slice(0, 10))} a las ${esc(String(d.actualizado || '').slice(11, 16))}.${dirEnCurso(d) ? (DIR_PROXY ? ' Competición en curso: los resultados se leen al momento y la pantalla se refresca sola cada 20 segundos.' : ' Se refresca solo cada minuto; los resultados llegan con unos minutos de retraso.') : ''}</p>`;
    if (c && c.lenex && /^\d{3,12}$/.test(p.n || '')) {
      dirRecordarUltimo(p.n);
      host.innerHTML = dirSeguirHTML(c, String(p.n)) + pie; dirTarjetasFirmar(host, c);
      carBotonesSeguir(host, c, String(p.n));   // foto finish y repetición en cada prueba ya nadada
      restS();
      if (abiertos.length) host.querySelectorAll('details').forEach(x => { if (abiertos.includes(x.querySelector('summary').textContent)) x.open = true; });
    } else if (c && !c.lenex && p.c) {
      host.innerHTML = dirFichaCompeticion(c) + pie;      // competición del calendario: dónde, cuándo, documentos y las dos acciones
    } else if (c && c.lenex) {
      const f = {solo: p.solo === '1', cat: /^[A-Z]{2,4}$/.test(p.cat || '') ? p.cat : '', sx: /^[FM]$/.test(p.sx || '') ? p.sx : '', ano: /^\d{4}$/.test(p.ano || '') ? p.ano : '', dia: /^\d{4}-\d{2}-\d{2}$/.test(p.d || '') ? p.d : ''};
      // con nadador designado (el tuyo o los de tu familia): lo mismo que ve en su página (resumen, gráficas, comparación y relevos) arriba de todos los resultados
      const mios = [BEN, ...familiaIds().map(id => SW[id])].filter((x, i, a) => x && a.findIndex(y => y && y.id === x.id) === i && dirSusPruebas(c, String(x.id)).length);
      const hayMios = mios.length > 0, vista = typeof dirVista === 'function' ? dirVista(hayMios) : 'mio', grupo = vista === 'grupo' ? grupoLeer() : null;      // «Mi nadador» o el grupo del resumen (grupo.js)
      const masAbierto = !!host.querySelector('.dir-g-mas[open]'); enGrupo = !!grupo; if (grupo) mios.length = 0;
      const miosHTML = (typeof dirVistaHTML === 'function' ? dirVistaHTML(vista, hayMios) : '') + (grupo ? dirGrupoHTML(c, grupo) : '') + mios.map(x => `<div class="card dir-mi" data-mi="${Number(x.id)}"><h3 class="dir-mi-h">${esc(x.n.split(' ')[0])} en esta competición${typeof avBtn === 'function' ? avBtn('id:' + Number(x.id), 'Avisarme de ' + x.n.split(' ')[0] + ' (cuando nade pronto, cuando salga y su resultado)') : ''}</h3>${dirSeguirHTML(c, String(x.id), {sinCab: true})}</div>`).join('');
      host.innerHTML = dirDetalle(c, Object.assign({}, f, {miosHTML, deGrupo: !!grupo, miosIds: grupo ? grupo.ids : mios.map(x => String(x.id))})) + pie; dirTarjetasFirmar(host, c);      // sus carreras van justo debajo de la cabecera de la competición, en lugar del acceso rápido antiguo
      mios.forEach(x => carBotonesSeguir(host.querySelector(`.dir-mi[data-mi="${Number(x.id)}"]`), c, String(x.id)));
      restS();
      const ir = o => { DIR_SIN_SALTO = true; DIR_Y = window.scrollY; const q = Object.assign({}, f, o); location.hash = `#directo?c=${Number(c.id)}${q.solo ? '&solo=1' : ''}${q.cat ? '&cat=' + q.cat : ''}${q.ano ? '&ano=' + q.ano : ''}${q.sx ? '&sx=' + q.sx : ''}${q.dia ? '&d=' + q.dia : ''}`; };
      onChips(host, 'dsolo', v => ir({solo: !!v}));
      onChips(host, 'dcat', v => ir({cat: v, ano: ''}));   // al cambiar de categoría, el año vuelve a «todos»
      onChips(host, 'dano', v => ir({ano: v}));
      onChips(host, 'dsx', v => ir({sx: v}));
      onChips(host, 'ddia', v => ir({dia: v}));
      host.querySelectorAll('[data-panel]').forEach(b => { b.onclick = () => { const x = host.querySelector('#' + b.dataset.panel); if (x) x.hidden = !x.hidden; }; });      // «Filtrar» y «Colores»: paneles que se abren y cierran
      const mas = masAbierto && host.querySelector('.dir-g-mas'); if (mas) mas.open = true;
      // cambiar de vista o de grupo: se repinta sin mover la pantalla
      const verVista = v => { dirVistaGuardar(v); const yy = window.scrollY; desplazado = true; render(d, false); window.scrollTo(0, yy); avMarcar(host); };
      host.querySelectorAll('[data-dir-vista]').forEach(b => { b.onclick = () => verVista(b.dataset.dirVista); });
      host.querySelectorAll('[data-grupo-editar]').forEach(b => { b.onclick = () => grupoEditar(c, '*', () => verVista('grupo')); });
      host.querySelectorAll('[data-tj]').forEach(b => { b.onclick = () => tarjetaAbrir(c, b.dataset.tj); });
      if (typeof analisisCargar === 'function') analisisCargar().then(A => { const a = A[String(c.id)], z = host.querySelector('[data-ana-club]'); if (a && a.club && z && !z.innerHTML) z.innerHTML = `<details class="ana-club"><summary>Análisis de la jornada del club</summary>${anaCronicaHTML(a.club, {club: true})}<p class="tiny muted">Análisis hecho por Claude con los resultados de la jornada (solo cifras reales).</p></details>`; });      // resumen de la jornada en imagen
      if (sesEst) host.querySelectorAll('details.dir-sesion, details.dir-todas').forEach(x => { const k = (x.querySelector('summary') || x).textContent.trim().slice(0, 30); if (sesEst.has(k)) x.open = sesEst.get(k); });
      host.querySelectorAll('details[data-pid]').forEach(x => { if (abiertasP.includes(x.dataset.pid)) { x.open = true; dirLlenar(x); x.querySelectorAll('details').forEach(i => { if (abiertasI.includes(x.dataset.pid + '|' + (i.querySelector('summary') || i).textContent.trim().slice(0, 40))) i.open = true; }); } });
      if (!host.__tg) { host.__tg = 1; host.addEventListener('toggle', e => { if (e.target.open) dirLlenar(e.target);
        if (e.target.open && e.target.matches('.dir-sesion, .dir-todas')) {      // al abrir la sesión: directo a la prueba que se está nadando (o a la próxima)
          const ya = e.target.querySelector('.dir-p-en_marcha') || e.target.querySelector('.dir-p-pendiente');
          /* sin mover la pantalla: la abre y ya está; para ir a la serie en curso, el botón flotante */ } }, true); }
    } else {
      const g = e => d.competiciones.filter(x => x.estado === e), vivo = g('en_curso'), prx = g('proxima'),
        rec = [...g('terminada'), ...dirPasadas(d)].sort((a, b) => String(b.hasta || b.desde).localeCompare(String(a.hasta || a.desde)));   // más recientes primero; incluye las de toda la temporada
      // pestañas: En directo (si hay) · Resultados · Próximas. Por defecto: en directo; si no, resultados de la última semana; si no, próximas
      const reciente = rec.length && Math.round((Date.parse(dirHoy()) - Date.parse(rec[0].hasta || rec[0].desde)) / 864e5) <= 7;
      // categoría: por defecto la de tu nadador (si la hay); «todas» la quita
      const catDef = BEN && BEN.cat ? BEN.cat : '', catSel = p.cat === 'todas' ? '' : DIR_CATS.some(x => x[0] === p.cat) ? p.cat : catDef;
      const vivoC = vivo.filter(c => dirCompDeCat(c, catSel));   // «En directo» solo aparece si hay algo en directo en la categoría elegida
      const tabs = [...(vivoC.length ? [['directo', 'En directo']] : []), ['resultados', 'Resultados'], ['proximas', 'Próximas']];
      const cuentaDe = v => ({directo: vivo, resultados: rec, proximas: prx})[v];
      const t = tabs.some(x => x[0] === p.t) ? p.t : vivoC.some(dirEnVivo) ? 'directo' : prx.length ? 'proximas' : 'resultados';   // por defecto: próximas (en directo solo si hay una competición con series o resultados que seguir)
      const mias = (BEN ? [BEN] : []).concat(familiaIds().map(id => SW[id]).filter(x => x && (!BEN || x.id !== BEN.id))).map(x => dirBannerHoy(d.competiciones.map(c => ({c, filas: c.lenex ? dirNuestras(c).filter(f => dirEsDe(f, String(x.id))) : []})), x)).join('');
      const cuenta = L => L.filter(c => dirCompDeCat(c, catSel)).length;
      const lista = {directo: vivo, resultados: rec, proximas: prx}[t].filter(c => dirCompDeCat(c, catSel));
      const misCats = new Set([BEN, ...familiaIds().map(id => SW[id])].filter(Boolean).map(x => x.cat));
      const chipsCat = chipsHTML('dcat2', [['todas', 'Todas'], ...DIR_CATS.map(([k, l]) => [k, (misCats.has(k) ? '★ ' : '') + l])], catSel || 'todas');
      const notaCat = misCats.size ? '<p class="tiny muted" style="margin:2px 2px 8px">★ = la categoría de tu nadador. Las competiciones sin categoría en el nombre salen en todas.</p>' : '';
      const cuerpo = lista.length ? lista.slice(0, t === 'proximas' ? 4 : 6).map(dirTarjeta).join('') + (lista.length > (t === 'proximas' ? 4 : 6) ? `<details class="dir-mas"><summary>Ver las ${lista.length - (t === 'proximas' ? 4 : 6)} ${t === 'proximas' ? 'siguientes' : 'anteriores'}</summary>${lista.slice(t === 'proximas' ? 4 : 6).map(dirTarjeta).join('')}</details>` : '')
        : `<div class="vacio">${catSel ? `No hay competiciones de ${esc((DIR_CATS.find(x => x[0] === catSel) || [])[1] || 'esta categoría')} en esta pestaña. Prueba con «Todas».` : t === 'proximas' ? 'No hay competiciones en las próximas semanas.' : t === 'resultados' ? 'Todavía no hay resultados.' : 'Ahora no hay ninguna competición en directo.'}</div>`;
      const qCat = c => `&cat=${c || 'todas'}`;
      const vistaCal = p.v === 'cal';
      host.innerHTML = mias + `<div class="flt"><span class="flt-l">Categoría</span>${chipsCat}</div>${notaCat}` + PANEL.carril([...d.competiciones, ...dirPasadas(d)].filter(c => dirCompDeCat(c, catSel)), dirHoy()) + dirSuscripcionHTML(catSel) + chipsHTML('dvista', [['lista', 'Lista'], ['cal', 'Calendario']], vistaCal ? 'cal' : 'lista')
        + (vistaCal ? dirCalendarioHTML([...d.competiciones, ...dirPasadas(d)].filter(c => dirCompDeCat(c, catSel)), p.m, qCat(catSel))
          : chipsHTML('dt', tabs.map(([v, l]) => [v, l, cuenta(cuentaDe(v))]), t) + `<div style="margin-top:6px">${cuerpo}</div>` + '') + pie;
      onChips(host, 'dvista', v => { location.hash = `#directo?${v === 'cal' ? 'v=cal&' : ''}t=${t}${qCat(catSel)}`; });
      onChips(host, 'dt', v => { location.hash = `#directo?t=${v}${qCat(catSel)}`; });
      onChips(host, 'dcat2', v => { location.hash = `#directo?${vistaCal ? 'v=cal&' + (p.m ? 'm=' + p.m + '&' : '') : ''}t=${t}${qCat(v === 'todas' ? '' : v)}`; });
    }
    dirCuentaArrancar();
    if (c && c.lenex && !/^\d{3,12}$/.test(p.n || '')) carBotonesDetalle(host, c);   // foto finish y repetición en cada prueba con carrera guardada
    // buscador de nadadores: filtra los botones al escribir y se acuerda de lo escrito
    const bus = host.querySelector('[data-dir-buscar]');
    if (bus) { const filtra = () => { DIR_BUSCA = bus.value; const q = dirNorm(bus.value).split(' ').filter(Boolean); host.querySelectorAll('.dir-nad').forEach(a => { a.hidden = q.length ? !q.every(w => a.dataset.nom.includes(w)) : !a.classList.contains('mia') && !a.classList.contains('on'); }); };
      bus.oninput = filtra; filtra(); }
    // en una competición en curso: colocarse en lo que se está nadando (solo al abrir, mientras no se haya movido la pantalla) y botón para volver a ello
    if (c && c.lenex && c.estado === 'en_curso' && dirActualEl(host, !/^\d{3,12}$/.test(p.n || ''))) {
      const suyo = /^\d{3,12}$/.test(p.n || ''), nadando = !!host.querySelector('.dir-seg-en_marcha, .dir-p-en_marcha');
      // viendo a un nadador cuya prueba aún no ha empezado: el botón lleva a lo que se está nadando ahora en la competición, no a su prueba pendiente
      host.insertAdjacentHTML('beforeend', `<button type="button" class="dir-ir-ya">${ico('flecha-abajo')}${suyo && !nadando ? 'Ver qué se está nadando ahora' : `Ir a ${suyo ? 'su prueba' : 'la serie'} en curso`}</button>`);
      host.querySelector('.dir-ir-ya').onclick = () => suyo && !nadando ? (location.hash = `#directo?c=${Number(c.id)}`) : dirIrActual(host, true, !suyo);
      // solo al ABRIR y mientras no se haya tocado la pantalla; se usa la altura de ANTES de repintar (al repintar la página se encoge y el scroll baja a 0 sin que el usuario haya hecho nada)
      if (!desplazado && !enGrupo && y < 120 && DIR_TOQUE === toque0) { desplazado = true; dirIrActual(host, false, !suyo); }
    }
    if (forzar) desplazado = true;      // los refrescos del directo nunca recolocan la pantalla
    if (DIR_Y !== null) { const yy = DIR_Y; DIR_Y = null; [0, 80, 300, 700].forEach(t => setTimeout(() => window.scrollTo(0, yy), t)); }   // al elegir un día/filtro: la pantalla se queda donde estaba
    if (paneles) paneles.forEach((oculto, id) => { const x = host.querySelector('#' + id); if (x && oculto !== null) x.hidden = oculto; });
    if (forzar) { dirTarjetasReusar(host, viejas); window.scrollTo(0, y); dirAnclaPoner(host, ancla); }
  };
  const pintar = async forzar => {
    const host = app.querySelector('#dir-host'); if (!host) { clearInterval(DIR_RELOJ); return; }
    const d = await dirCargar(forzar);
    if (!location.hash.startsWith('#directo') || !host.isConnected) { clearInterval(DIR_RELOJ); return; }
    if (!d) { host.innerHTML = '<div class="vacio">No se pudo cargar el calendario de competiciones. ¿Hay conexión?</div>'; return; }
    if (!p.tarjeta) DIR_TARJ = '';      // se salió de la imagen: la próxima vez que se pida (mismo aviso o el resumen del campeonato) se vuelve a abrir
    const pedida = () => !p.tarjeta || !p.c || DIR_TARJ === p.c + p.tarjeta || (/^s:/.test(p.tarjeta) && dirIrSerie(host, p.tarjeta) && (DIR_TARJ = p.c + p.tarjeta, true)) || (typeof tarjetaAbrir === 'function' && (cc => cc && tarjetaAbrir(cc, p.tarjeta))(d.competiciones.find(x => String(x.id) === String(p.c))) && (DIR_TARJ = p.c + p.tarjeta, true));      // llegó desde un aviso: la tarjeta-foto
    if (!pintado) { dirAplicarGuardado(d); render(d, false); pintado = true; firma = firmaDe(d); pedida(); }   // se pinta ya, con lo que hay (y la tarjeta del aviso, sin esperar a la red); lo del momento llega después
    try { await dirAlMomento(d); } catch (e) { /* sin red o la FAN no contesta: se queda lo de directo.json */ }
    if (p.c) await dirVivoApi(d, p.c);      // dentro de una competición en curso: los tiempos de la web nueva de la FAN al momento (ver DIR_VIVO)
    if (!pedida() && p.tarjeta && typeof avAviso === 'function') { DIR_TARJ = p.c + p.tarjeta; avAviso('No se pudo preparar la imagen de ese aviso.'); }      // tras lo del momento tampoco hay datos para dibujarla
    d.competiciones.forEach(dirCerrarSiNadada);   // lo que llegó al momento puede cerrar la competición
    if (!location.hash.startsWith('#directo') || !host.isConnected) { clearInterval(DIR_RELOJ); return; }
    if (!dirEnCurso(d)) clearInterval(DIR_RELOJ);   // ya no hay nada en directo: se deja de refrescar
    const f = firmaDe(d);
    if (f !== firma) { firma = f; render(d, true); }
    if (typeof avMarcar === 'function') avMarcar(host);
    else host.querySelectorAll('[data-alm]').forEach(el => { const c = d.competiciones.find(x => String(x.id) === el.dataset.alm); if (c && c.alMomento) el.textContent = dirAlMomentoTxt(c); });
  };
  DIR_REPINTAR = () => pintar(true);
  pintar(false).then(() => { if (dirEnCurso(DIR)) DIR_RELOJ = setInterval(() => { if (!document.hidden) pintar(true); }, DIR_PROXY && p.c ? 20e3 : 60e3); });   // el reloj solo corre dentro de Competiciones (se para al salir): cada 20 s dentro de una competición, cada minuto en la lista; con la pestaña oculta no se lee
}

/* Banner de arriba del Resumen: la competición que importa ahora y un botón directo a la vista «Seguir a un nadador»
   (sus pruebas, horas, calles, resultados con historial y foto finish). En curso > terminada hace ≤ 3 días > próxima en ≤ 7 días. */
function dirBannerHoy(suyas, s, sinResultados) {
  const hoy = Date.parse(dirHoy()), dias = f => Math.round((Date.parse(f) - hoy) / 864e5), n = esc(String(s.n).split(' ')[0]);
  const con = suyas.filter(x => x.filas.length && x.c.lenex);
  const vivo = con.find(x => x.c.estado === 'en_curso');
  const rec = con.filter(x => x.c.estado === 'terminada' && dias(x.c.hasta || x.c.desde) >= -3).sort((a, b) => (b.c.hasta || b.c.desde).localeCompare(a.c.hasta || a.c.desde))[0];
  const prx = con.filter(x => x.c.estado === 'proxima' && dias(x.c.desde) <= 7 && dias(x.c.desde) >= 0).sort((a, b) => a.c.desde.localeCompare(b.c.desde))[0];
  const x = vivo || prx; if (!x) return '';   // sin aviso de «resultados de la última competición»: ya salen en «Su última competición» y en Resultados
  const cab = vivo ? '<span class="dir-punto"></span>En directo ahora' : 'Próxima competición';
  const btn = vivo ? `Seguir a ${n} en directo` : `Ver sus pruebas, horas y calles`;
  return `<div class="card dir-hoy${vivo ? ' vivo' : ''}"><div class="dir-hoy-cab">${cab} · ${n}</div>
    <b>${esc(x.c.titulo)}</b> <span class="tiny muted">${dirFechas(x.c)}</span>${lugarSpan(x.c.titulo, x.c.desde, x.c.hasta, lugarC(x.c), ' · ')}
    <a class="btn dir-btn-mio" href="#directo?c=${Number(x.c.id)}&n=${Number(s.id)}">${btn} ›</a></div>`;
}

/* En la ficha del nadador: sus próximas competiciones y lo último que ha nadado (según el directo) */
async function pintarDirectoNadador(app, s) {
  const d = await dirCargar(false);
  await dirAlMomento(d);
  if (!d || !app.isConnected || !app.querySelector('#res-prox-top, #res-hoy')) return;   // solo en el Resumen (si ya cambió de pantalla, no se pinta en otra)
  const id = String(s.id);
  // Las suyas (aparece en las series) y, del calendario sin series, solo las de su categoría
  const suyas = d.competiciones.map(c => ({c, filas: dirNuestras(c).filter(f => dirEsDe(f, id))}))
    .filter(x => x.filas.length || (x.c.estado !== 'terminada' && !x.c.lenex && dirEsDeSuCat(x.c, s)));
  const rec = suyas.filter(x => x.c.estado === 'terminada' && x.filas.length);
  dirUltimaResumen(app, s, rec);   // «Su última competición» con todas sus pruebas, también las que la RFEN aún no tiene y los relevos
  const top = app.querySelector('#res-prox-top'); if (top) top.innerHTML = dirProximaHTML(d, s); if (typeof TABLERO !== 'undefined') TABLERO.cita();   // próxima competición, con todo lo que un padre necesita
  const hoy = app.querySelector('#res-hoy'); if (hoy) hoy.innerHTML = dirBannerHoy(suyas, s);
  dirCuentaArrancar();
}

/* ── Última competición del club (portada de Club) ──
   La última competición del directo con resultados de nuestros nadadores: números, lo más destacado y, en una ventana,
   cómo le fue a cada uno en su prueba y su serie (puesto en la serie, frente a su mejor marca y a su inscripción)
   y sus parciales frente a los del ganador de su serie. Solo carreras individuales. */
function dirCarrerasClub(c) {
  const L = c.lenex, pool = {'25 m': '25m', '50 m': '50m'}[L.piscina] || null, R = [];
  L.pruebas.forEach(p => {
    if (/\dx\d|x\s*\d/i.test(p.nombre)) return;   // relevos
    p.filas.forEach(f => {
      if (!/^\d+$/.test(String(f.rfen || '')) || (!f.t && !f.estado)) return;
      const s = Object.hasOwn(SW, f.rfen) ? SW[f.rfen] : null, e = s && s.ev && s.ev.find(x => x.e === p.nombre);
      const antes = e ? e.h.filter(x => !x[8] && x[2] === pool && x[0] < (p.fecha || c.desde)).map(x => x[1]) : [];
      const mejor = antes.length ? Math.min(...antes) : null, ok = !!f.t && !f.estado;
      const serie = p.filas.filter(y => y.serie === f.serie && y.t && !y.estado).sort((a, b) => a.t - b.t);
      R.push({p, f, s, pool, nom: s ? s.n : f.n, mejor, ok, pb: ok && mejor != null && f.t < mejor, primera: ok && mejor == null,
        dif: ok && mejor != null ? f.t - mejor : null, enSerie: ok ? serie.indexOf(f) + 1 : null, deSerie: serie.length,
        ganador: ok && serie[0] !== f ? serie[0] : null, conSeries: p.filas.some(y => y.serie > 0)});
    });
  });
  return R;
}
const dirUltimaDelClub = d => !d ? null : d.competiciones.filter(c => c.lenex && c.estado !== 'proxima' && dirCarrerasClub(c).some(x => x.ok))
  .sort((a, b) => (b.hasta || b.desde || '').localeCompare(a.hasta || a.desde || ''))[0] || null;
const dirPct = x => (x.f.t - x.mejor) / x.mejor * 100;
/* Números del resumen y lo más destacado (podios, mejores marcas que más mejoran, series ganadas) */
function dirResumenComp(c) {
  const R = dirCarrerasClub(c), H = R.filter(x => x.ok);
  const pbs = H.filter(x => x.pb).sort((a, b) => dirPct(a) - dirPct(b)), pods = H.filter(x => x.f.puesto && x.f.puesto <= 3).sort((a, b) => a.f.puesto - b.f.puesto);
  const ganadas = H.filter(x => x.enSerie === 1 && x.conSeries && x.deSerie > 1);
  const kpis = [['Nadadores', new Set(H.map(x => x.f.rfen)).size, `${H.length} carreras`], ['Mejores marcas', pbs.length, H.length ? `${Math.round(pbs.length / H.length * 100)} % de las carreras` : '', pbs.length ? 'good' : ''],
    ['Podios', pods.length, 'puestos 1º a 3º'], H.some(x => x.conSeries) ? ['Series ganadas', ganadas.length, 'primero de su serie'] : null, ['Primera vez', H.filter(x => x.primera).length, 'sin marca previa en esa piscina']];
  const dest = [...pods.slice(0, 4).map(x => ['copa', `<b>${corto(x.nom)}</b> ${x.f.puesto}º en ${esc(x.p.nombre)} <span class="of">${fmt(x.f.t)}</span>`]),
    ...pbs.slice(0, 4).map(x => ['crono', `<b>${corto(x.nom)}</b> mejor marca en ${esc(x.p.nombre)}: <b class="t-nad">${fmt(x.f.t)}</b> ${difH(x.dif)}`]),
    ...ganadas.filter(x => !pods.includes(x)).slice(0, 3).map(x => ['medalla', `<b>${corto(x.nom)}</b> gana su serie de ${esc(x.p.nombre)} <span class="of">${fmt(x.f.t)}</span>`])];
  return {R, H, pbs, pods, ganadas, kpis, dest};
}
async function pintarUltimaComp(app) {
  const host = app.querySelector('#ult-comp'); if (!host) return;
  const d = await dirCargar(false); if (!host.isConnected) return;
  const c = dirUltimaDelClub(d);
  if (!c) { const t = app.querySelector('.lu [data-lu="comp"]'); if (t) t.remove(); host.closest('[data-lu-p]').remove(); return; }   // sin competición: sin pestaña
  const {kpis, dest} = dirResumenComp(c);
  host.innerHTML = `<p class="small" style="margin:0 0 6px"><b>${esc(c.titulo)}</b> ${c.estado === 'en_curso' ? '<span class="dir-punto"></span><span class="h-n">en directo</span>' : ''}<span class="muted"> · ${dirFechas(c)}${lugarC(c) ? ' · ' + esc(lugarC(c)) : ''}${c.lenex.piscina ? ' · piscina de ' + esc(c.lenex.piscina) : ''}</span></p>
    ${gKpis(kpis)}
    ${dest.length ? `<ul class="ins">${dest.map(([i, t]) => `<li><i class="ins-i">${ico(i)}</i>${t}</li>`).join('')}</ul>` : ''}
    <button class="btn ghost sem-mas" data-ult-detalle>Ver cómo le fue en cada prueba y serie ›</button>
    <p class="tiny muted" style="margin-top:6px">Resultados de la Federación Andaluza${c.estado === 'en_curso' ? ' (provisionales, se van actualizando)' : ''} · <a href="#directo?c=${Number(c.id)}">Toda la competición</a></p>`;
  host.querySelector('[data-ult-detalle]').onclick = () => abrirUltimaComp(c);
  host.insertAdjacentHTML('beforeend', `<a class="btn" href="#directo?c=${Number(c.id)}" style="margin-top:8px">Todas las pruebas, con foto finish y repetición ›</a>`);
}
/* ── Competiciones en la portada del Club: la próxima (o la que está en directo) con cuánto falta, las siguientes y la última ──
   Lo que antes estaba escondido en «Lo último» y en el botón «Directo». */
function ccFalta(c) {
  const h = new Date(); h.setHours(0, 0, 0, 0);
  const n = Math.round((new Date(c.desde + 'T00:00:00') - h) / 864e5);
  return c.estado === 'en_curso' ? 'En directo ahora' : n <= 0 ? 'Hoy' : n === 1 ? 'Mañana' : n < 60 ? `En ${n} días` : `En ${Math.round(n / 30)} meses`;
}
async function pintarCompClub(app) {
  const host = app.querySelector('#club-comp'); if (!host) return;
  const d = await dirCargar(false); if (!host.isConnected) return;
  if (!d || !d.competiciones.length) { host.remove(); return; }
  const sig = d.competiciones.filter(c => c.estado !== 'terminada').sort((a, b) => (a.desde || '').localeCompare(b.desde || '')), ult = dirUltimaDelClub(d), p = sig[0];
  const part = c => { const n = dirNuestras(c).length; return n ? ` · ${n} ${n === 1 ? 'participación' : 'participaciones'} del club` : ''; };
  const bProx = p ? `<div class="cc-b${p.estado === 'en_curso' ? ' vivo' : ''}"><div class="cc-et">${p.estado === 'en_curso' ? '<span class="dir-punto"></span>En directo' : 'Próxima competición'}<span class="cc-falta">${esc(ccFalta(p))}</span></div>
      <b>${esc(p.titulo)}</b><div class="tiny muted">${dirFechas(p)} · ${esc(p.ambito)}${part(p)}</div>
      <a class="btn" href="#directo${p.lenex ? '?c=' + Number(p.id) : ''}" style="margin-top:8px">${p.lenex ? (p.estado === 'en_curso' ? 'Ver el directo' : 'Ver las series') : 'Ver el calendario'}</a>
      ${sig.length > 1 ? `<div class="cc-sig">${sig.slice(1, 3).map(c => `<div><span class="cc-falta">${esc(ccFalta(c))}</span> <b>${esc(c.titulo)}</b> <span class="tiny muted">${dirFechas(c)}</span></div>`).join('')}</div>` : ''}</div>`
    : '<div class="cc-b"><div class="cc-et">Próxima competición</div><p class="small muted" style="margin:4px 0 0">Todavía no hay competiciones publicadas en el calendario.</p></div>';
  const bUlt = ult ? (() => { const r = dirResumenComp(ult), nad = new Set(r.H.map(x => x.f.rfen)).size;
    return `<div class="cc-b"><div class="cc-et">Última competición</div><b>${esc(ult.titulo)}</b>
      <div class="tiny muted">${dirFechas(ult)}${lugarC(ult) ? ' · ' + esc(lugarC(ult)) : ''} · ${nad} nadadores del club · ${r.pbs.length} mejores marcas</div>
      <div class="cc-acc"><a class="btn" href="#directo?c=${Number(ult.id)}">Todas las pruebas y fotos finish</a><button class="btn ghost" data-cc-det>Resultados del club</button></div></div>`; })() : '';
  host.innerHTML = `<div class="bar-row" style="margin:0 0 8px"><div class="h" style="margin:0">${ico('copa')}Competiciones</div><a class="small sun" href="#directo">Todas las competiciones ›</a></div>${bProx}${bUlt}`;
  const det = host.querySelector('[data-cc-det]');
  if (det) det.onclick = () => abrirUltimaComp(ult);
}

/* Ventana de detalle: frente a su mejor marca (barras a los dos lados), y cada prueba con sus nadadores; al tocar uno, sus parciales */
function abrirUltimaComp(c) {
  dirColores(c);
  const {H, pbs, kpis} = dirResumenComp(c);
  const conMejor = H.filter(x => x.mejor != null).sort((a, b) => dirPct(a) - dirPct(b));
  // barras a los dos lados de su mejor marca (en %): a la izquierda, mejoró
  const graf = (() => {
    if (!conMejor.length) return '<p class="empty">Nadie tenía marca previa en estas pruebas y esta piscina.</p>';
    const movil = gMovil(), W = movil ? 400 : 760, FH = 24, P = {l: movil ? 130 : 230, r: 58, t: 26, b: 6}, Hh = P.t + conMejor.length * FH + P.b;
    // escala a cada lado según lo que haga falta (casi siempre hay más mejoras que lo contrario); el % va al otro lado de la línea
    // con tope del 8 %: una mejora enorme (p. ej. un benjamín que baja 15 s) no deja las demás barras en nada; esas van cortadas
    const TOPE = 8, neg = Math.min(TOPE, Math.max(.5, ...conMejor.map(x => -dirPct(x)))), pos = Math.min(TOPE, Math.max(.5, ...conMejor.map(x => dirPct(x))));
    const k = (W - P.l - P.r - 50) / (neg + pos), x0 = P.l + neg * k;
    let g = `<text x="${x0 - 8}" y="15" text-anchor="end" class="ent-tx">← mejor marca</text><text x="${x0 + 8}" y="15" class="ent-tx">más lento →</text>`;
    conMejor.forEach((x, i) => {
      const y = P.t + i * FH, yc = y + FH / 2, pc = dirPct(x), corta = Math.abs(pc) > TOPE, w = Math.min(Math.abs(pc), TOPE) * k, bx = pc < 0 ? x0 - w : x0;
      const et = `${String(x.nom).split(' ').slice(0, 2).join(' ')} · ${x.p.nombre}`, nom = et.length > (movil ? 20 : 34) ? et.slice(0, movil ? 19 : 33) + '…' : et;
      g += `<g class="ent-col-g"${tipAttr(`${x.nom}\n${x.p.nombre}: ${fmt(x.f.t)}\nSu mejor antes: ${fmt(x.mejor)} (${gDif(x.dif)}, ${pc > 0 ? '+' : ''}${pc.toFixed(1).replace('.', ',')} %)${x.f.puesto ? `\n${x.f.puesto}º` : ''}`)}><rect x="0" y="${y}" width="${W}" height="${FH}" class="ent-col-hit"/>`
        + `<text x="${P.l - 8}" y="${yc + 4}" text-anchor="end" class="ent-tx">${esc(nom)}</text>`
        + `<rect x="${bx}" y="${y + 5}" width="${Math.max(w, 1.5)}" height="${FH - 10}" rx="3" class="ent-mb ${pc < 0 ? 'ent-mit-neg' : 'ent-mit-pos'}" style="transform-origin:${x0}px 0;animation-delay:${Math.min(i, 30) * 25}ms"/>`
        + (corta ? `<path d="M${pc < 0 ? bx + 7 : bx + w - 7} ${y + 5}l${pc < 0 ? -5 : 5} ${(FH - 10) / 2}l${pc < 0 ? 5 : -5} ${(FH - 10) / 2}" class="g-corte"/>` : '')
        + `<text x="${pc < 0 ? x0 + 6 : bx + w + 6}" y="${yc + 4}" class="ent-etq">${pc > 0 ? '+' : '−'}${Math.abs(pc).toFixed(1).replace('.', ',')}%</text></g>`;
    });
    g += `<line x1="${x0}" x2="${x0}" y1="${P.t - 4}" y2="${Hh - P.b}" class="ent-cien"/>`;
    const largo = conMejor.length > 14;   // muchas carreras: se ven las primeras y un botón para verlas todas
    return `<div class="ent-graf${largo ? ' g-plegada' : ''}" data-plegable><svg class="chart ent-chart ent-chart-ritmo" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Cada carrera frente a su mejor marca">${g}</svg></div>
      ${largo ? `<button class="btn ghost sem-mas" data-desplegar>Ver las ${conMejor.length} carreras</button>` : ''}`;
  })();
  // cada prueba: sus nadadores (serie, puesto en la serie, tiempo, puesto, frente a su mejor y a su inscripción); al tocar, parciales
  const porPrueba = new Map(); H.concat(dirCarrerasClub(c).filter(x => !x.ok)).forEach(x => { if (!porPrueba.has(x.p)) porPrueba.set(x.p, []); porPrueba.get(x.p).push(x); });
  const todas = [];
  const secciones = [...porPrueba.entries()].sort((a, b) => (a[0].fecha || '').localeCompare(b[0].fecha || '') || a[0].num - b[0].num).map(([p, L]) => {
    L.sort((a, b) => (a.f.serie || 0) - (b.f.serie || 0) || (a.f.t || 9e9) - (b.f.t || 9e9));
    const npb = L.filter(x => x.pb).length, mejorP = Math.min(...L.map(x => x.f.puesto || 999));
    return `<details class="ult-pr" data-car-clave="${esc(`${p.sesion || ''}|${p.num}`)}"><summary><b>${esc(p.nombre)}</b> <span class="muted">${dirSexo(p.sexo)}${p.categoria ? ' · ' + esc(p.categoria) : ''}</span>
      <span class="ult-pr-r">${L.length} nad.${npb ? ` · <b class="good">${npb} mejor${npb > 1 ? 'es' : ''} marca${npb > 1 ? 's' : ''}</b>` : ''}${mejorP < 999 ? ` · mejor puesto ${mejorP}º` : ''}</span></summary>
      <div class="tw"><table class="rt"><tr><th>Nadador</th><th>${L[0].conSeries ? 'Serie' : 'Prueba'}</th><th class="num">Tiempo</th><th class="num">Puesto</th><th class="num">Frente a su mejor</th><th class="num">Inscripción</th></tr>
      ${L.map(x => { todas.push(x); const j = todas.length - 1, parc = (x.ok && gParcCarrera(dirAcu(x.f), dirDist(p.nombre))) || (x.ok && x.s && phHistoria(x.s, c, p, x.f));
        return `<tr class="${parc ? 'click' : ''}"${parc ? ` data-cr="${j}"` : ''}><td><b>${corto(x.nom)}</b>${parc ? '<div><button class="btn ult-ver" type="button">Ver parciales, historial y foto finish ›</button></div>' : ''}</td>
          <td>${x.ok ? `${x.conSeries ? `${x.f.serie}ª · ` : ''}<b>${x.enSerie}º</b> <span class="of">de ${x.deSerie}</span>` : '—'}</td>
          <td class="num"><b>${x.pb ? '<span class="sun">★ </span>' : ''}${dirTiempo(x.f)}</b></td><td class="num">${(o => o ? `${o.puesto}º${o.de >= o.puesto ? `<span class="of"> de ${o.de}</span>` : ''}${o.cat ? `<div class="tiny muted">${esc(o.cat)}</div>` : ''}` : '—')(dirPuestoOficial(p, x.f))}</td>
          <td class="num">${x.dif != null ? `<b class="${x.dif < 0 ? 'good' : 'bad'}">${gDif(x.dif)}</b>` : x.primera ? '<span class="tiny muted">primera vez</span>' : '—'}</td>
          <td class="num">${x.ok && x.f.ins ? `<span class="${x.f.t <= x.f.ins ? 'good' : 'bad'}">${gDif(x.f.t - x.f.ins)}</span><div class="tiny muted">con ${fmt(x.f.ins)}${(i => i && i.otraPiscina ? ` · marca de ${i.x[2].replace('m', ' m')}` : '')(phInscripcion(x.s, c, p, x.f))}</div>` : '—'}</td></tr>`; }).join('')}</table></div></details>`;
  }).join('');
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.2rem;font-weight:900">${esc(c.titulo)}</h1>
      <p class="muted small" style="margin:2px 0 10px">${dirFechas(c)}${lugarC(c) ? ' · ' + esc(lugarC(c)) : ''}${c.lenex.piscina ? ' · piscina de ' + esc(c.lenex.piscina) : ''} · resultados de la Federación Andaluza</p>
      ${gKpis(kpis)}
      <div class="h h-sub" style="margin-top:14px">${ico('tendencia')}Cada carrera frente a su mejor marca <span class="h-n">· ${conMejor.length} con marca previa en piscina de ${esc(c.lenex.piscina || '')}</span></div>${graf}
      <div class="h h-sub" style="margin-top:14px">${ico('crono')}Cada prueba y serie <span class="h-n">· pulsa «Ver parciales, historial y foto finish» en un nadador</span></div>${dirLeyenda()}${secciones}
      <p class="tiny muted" style="margin-top:8px">★ = mejor marca personal (antes de esta competición, misma piscina). «Serie»: en qué serie nadó y en qué puesto quedó dentro de ella. Inscripción: frente al tiempo con el que se inscribió. ${pbs.length} mejores marcas en ${H.length} carreras.</p>
      <p style="margin-top:10px"><a class="btn ghost" href="#directo?c=${Number(c.id)}" onclick="closeEvo()">Ver toda la competición →</a></p>`;
    carBotonesSeguir(box, c, '');   // foto finish y repetición en cada prueba ya nadada
    const dsp = box.querySelector('[data-desplegar]');
    if (dsp) dsp.onclick = () => { box.querySelector('[data-plegable]').classList.remove('g-plegada'); dsp.remove(); };
    box.querySelectorAll('tr[data-cr]').forEach(tr => tr.onclick = () => {
      const sig = tr.nextElementSibling; if (sig && sig.classList.contains('ult-det')) { sig.remove(); return; }
      const x = todas[Number(tr.dataset.cr)], dist = dirDist(x.p.nombre), r = gParcCarrera(dirAcu(x.f), dist), gr = r && x.ganador && gParcCarrera(dirAcu(x.ganador), dist);
      const ref = r && gr && gr.sp.length === r.sp.length ? gr.sp : null;
      // la tabla se desplaza en horizontal en el móvil: la gráfica, del ancho de lo que se ve y quieta al desplazarla
      const ancho = (tr.closest('.tw') || box).clientWidth;
      tr.insertAdjacentHTML('afterend', `<tr class="ult-det"><td colspan="6"><div style="position:sticky;left:0;width:${ancho}px">${tr.__pf ? tr.__pf() : ''}${r ? gBarrasParc({sp: r.sp, paso: r.paso, nom: `${x.p.nombre} · ${fmt(x.f.t)}`, quien: x.nom,
        ref, refNom: ref ? `Ganador de la serie (${String(x.ganador.n).split(' ')[0]}, ${fmt(x.ganador.t)})` : '', aria: `Parciales de ${x.nom} en ${x.p.nombre}`}) : ''}${x.s ? phHTML(x.s, c, x.p, x.f) : ''}</div></td></tr>`);
      const pf = tr.nextElementSibling.querySelector('[data-pf]'); if (pf) pf.onclick = ev => { ev.stopPropagation(); carAbrirPrueba(CC, x.p.num, x.p.sesion, String(x.f.rfen)); };
    });
    abrirModal();
    // prueba con carrera guardada o en directo → foto finish de ESE nadador dentro de su detalle
    let OKS = new Set(), CC = null;
    carCompletaComp(box, c).then(cc => { if (cc) { CC = cc; OKS = carDisponibles(cc); } });
    box.querySelectorAll('tr[data-cr]').forEach(tr => { tr.__pf = () => { const x = todas[Number(tr.dataset.cr)], k = `${x.p.sesion || ''}|${x.p.num}`;
      return CC && OKS.has(k) ? `<button class="btn ult-pf" type="button" data-pf="${Number(tr.dataset.cr)}">${ico('crono')}Ver la foto finish y la repetición de esta carrera</button>` : ''; }; });
  });
}
/* Acumulados de una fila del directo hasta el final (el último parcial puede ser ya el tiempo final) */
const dirAcu = f => !f || !f.t || !f.parc || !f.parc.length ? null : f.parc[f.parc.length - 1] === f.t ? f.parc : [...f.parc, f.t];

/* «Su última competición» del Resumen, con lo que publica la federación andaluza: todas sus pruebas de esa competición (individuales y relevos),
   aunque la RFEN todavía no tenga alguna de sus marcas. Si la última de la FAN es más reciente que la de la RFEN, la sustituye. */
function dirUltimaResumen(app, s, rec) {
  const card = app.querySelector('#res-ultima'), id = String(s.id);
  const R = rec.filter(x => x.c.lenex).sort((a, b) => String(b.c.hasta || b.c.desde).localeCompare(String(a.c.hasta || a.c.desde)));
  if (!R.length) return;
  const u = R[0], P = dirSusPruebas(u.c, id).filter(y => y.estado === 'hecha'); if (!P.length) return;
  const rel = P.filter(y => dirSuPosta(y.f, id)).length, ind = P.length - rel;
  const minis = P.map(y => { const posta = dirSuPosta(y.f, id);
    return `<span class="fam-mini"><b>${esc(y.p.nombre)}${posta ? ' (relevo)' : ''}</b> ${dirTiempo(y.f)}${y.f.puesto ? ` · ${y.f.puesto}º` : ''}</span>`; }).join('');
  const frase = `${P.length} prueba${P.length === 1 ? '' : 's'}${rel ? `: ${ind} individual${ind === 1 ? '' : 'es'} y ${rel} relevo${rel === 1 ? '' : 's'}` : ''}.`;
  const dia = Math.abs((Date.parse(u.c.desde) - Date.parse(card ? (card.dataset.ultFecha || '1970-01-01') : '1970-01-01')) / 864e5);
  if (card && dia <= 8) {       // la misma competición: se completan sus pruebas
    const m = card.querySelector('[data-ult-minis]'); if (m) m.innerHTML = minis;
    const f = card.querySelector('[data-ult-frase]'); if (f && (rel || P.length > card.querySelectorAll('.fam-mini').length)) f.textContent = frase;
  }
}

/* Pulsar un nadador en una competición: su carrera en esa competición.
   Del club → su pestaña «Marcas» ya abierta en esa prueba y esa competición (sus tiempos por tramo y comparar con otros).
   De otro club → una ventana con su carrera: tiempo, tramos y la comparación con otros nadadores de la prueba. */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => {
  const tr = e.target.closest && e.target.closest('tr[data-nad], tr[data-relequipo]'); if (!tr || e.target.closest('a,button,summary,select,input')) return;
  const host = tr.closest('[data-car-clave]'); if (!host) return;
  const m = /^(.*)\|(\d+)$/.exec(host.dataset.carClave || ''); if (!m) return;
  const cid = (location.hash.match(/[?&]c=(\d+)/) || [])[1]; const comp = cid && DIR && DIR.competiciones.find(c => String(c.id) === cid); if (!comp || !comp.lenex) return;
  const p = comp.lenex.pruebas.find(q => (q.sesion || '') === m[1] && String(q.num) === m[2]); if (!p) return;
  if (tr.dataset.relequipo) { if (typeof carAbrirRelevoDirecto === 'function') carAbrirRelevoDirecto(comp, p, tr.dataset.relequipo); return; }
  const [nombre, nac, club, rfen] = tr.dataset.nad.split('|');
  if (rfen && Object.hasOwn(SW, rfen)) { location.hash = `${fichaHref(SW[rfen], 'marcas')}?ev=${encodeURIComponent(p.nombre)}&c=${cid}`; return; }
  if (typeof carAbrirCarreraDe === 'function') carAbrirCarreraDe(comp, p, {nombre, nac: nac ? Number(nac) : null, club});
});
