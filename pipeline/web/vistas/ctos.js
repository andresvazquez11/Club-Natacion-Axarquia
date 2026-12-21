/* Campeonatos de cada categoría (temporada 2026-27): fechas, requisitos y mínimas, con lo cerca que está cada nadador.
   Fuentes: circulares de la FAN NAT.01 a NAT.22/26 (fan.es → Secretaría → Circulares → Natación) y normativas de la RFEN 2026-27
   (aspectos generales de natación 17-07-2026; 27-401, 27-402, Júnior y Infantil de verano publicadas el 12-10 y el 04-11-2026).
   Las mínimas están en minimas_ctos.js. El Alevín tiene sus pantallas propias (tabMinimas y la clasificación de Andalucía). */

/* amb: 'es' (RFEN) o 'an' (FAN). cats: categorías a las que afecta. tabla: qué tabla de mínimas usa
   ('fan' = circular NAT.22; 'inf', 'jun', 'open' = RFEN). anios: años de nacimiento con mínima propia.
   desde/hasta: marcas válidas (14 meses antes). ins: último día de inscripción. d1/d2: fechas (ISO). fechaTxt si falta el día exacto. */
const CTOS = [
  {id: 'an-infjun', amb: 'an', cats: ['INF', 'JUN'], nombre: 'XLII Campeonato de Andalucía Infantil-Júnior de invierno', d1: '2026-12-10', d2: '2026-12-13',
   lugar: 'Cádiz (C.D. Ciudad de Cádiz)', ins: '2026-11-24', desde: '2025-10-10', tabla: 'fan', circ: 'NAT.09/26',
   reglas: ['Hasta <b>4 pruebas individuales</b> y todos los relevos.', 'Entran con la <b>mínima A</b>; las series que quedan libres se completan con la <b>mínima B</b> (primero Júnior de más edad, después Infantil de más edad).',
     'Puntúan solo con la mínima B refrendada. Máximo 4 nadadores por club y prueba puntúan.', 'Mañana: eliminatorias; tarde: finales A y B por categoría.']},
  {id: 'an-absinv', amb: 'an', cats: ['JUN', 'ABS'], nombre: 'XLI Campeonato de Andalucía Absoluto Open de invierno', d1: '2027-03-18', d2: '2027-03-20',
   lugar: 'Málaga (Inacua)', ins: '2027-02-23', desde: '2026-01-12', tabla: 'fan', circ: 'NAT.12/26', soloA: ['JUN'],
   reglas: ['Hasta <b>4 pruebas individuales</b> y todos los relevos.', 'Los nacidos en 2008 y 2007 (Sub-20) tienen mínimas propias, pero no forman categoría aparte.',
     'Los <b>Júnior no pueden entrar con la mínima B</b>: necesitan la A (también para puntuar).', 'Relevos: se inscriben con la suma de las marcas de cuatro relevistas en pruebas individuales.']},
  {id: 'an-infver', amb: 'an', cats: ['INF'], nombre: 'XXI Campeonato de Andalucía Infantil de verano', d1: '2027-06-25', d2: '2027-06-27',
   lugar: 'Torremolinos (P. Virgen del Carmen II)', ins: '2027-06-08', desde: '2026-04-25', tabla: 'fan', circ: 'NAT.14/26',
   reglas: ['Hasta <b>4 pruebas individuales</b> y todos los relevos.', 'Mínima A para entrar; la B completa las plazas libres (primero 2012, luego 2013). Puntúan con la mínima B.',
     'Relevos: se pueden inscribir con la suma de cuatro marcas individuales o con marcas de relevo (válidas desde el 1-09-2026).']},
  {id: 'an-absver', amb: 'an', cats: ['JUN', 'ABS'], nombre: 'XXXVI Campeonato de Andalucía Absoluto-Júnior Open de verano', d1: '2027-07-29', d2: '2027-07-31',
   lugar: 'Málaga (Inacua)', ins: '2027-07-13', desde: '2026-05-30', tabla: 'fan', circ: 'NAT.17/26',
   reglas: ['Hasta <b>4 pruebas individuales</b> y todos los relevos.', 'Categorías: Absoluta (2008 y anteriores) y Júnior (2009, 2010 y 2011). Los de 2008 y 2007 tienen mínimas distintas a las de 2006 y anteriores.',
     'La mínima B completa plazas libres (orden: Absoluto, Sub-20, Júnior 2009, 2010, 2011). Puntúan con la mínima B en la final.',
     'La dirección técnica puede <b>invitar a Infantiles</b> a menos del 3 % de la mínima internacional de referencia (sin puntuar, pero optando a medalla).']},
  {id: 'an-fan', amb: 'an', cats: ['INF', 'JUN', 'ABS'], nombre: 'Campeonatos FAN de invierno (50 m) y de primavera (25 m)', d1: '2027-02-05', d2: '2027-05-08',
   fechaTxt: '5-6 feb 2027 en Cádiz (50 m) · 7-8 may 2027 en La Rinconada, Sevilla (25 m)', ins: '2027-01-19', desde: '2025-12-06', tabla: null, circ: 'NAT.11/26',
   reglas: ['Nacidos en 2013 y anteriores. <b>No hay mínima</b>: entran los <b>100 mejores del ranking</b> de cada prueba según el Campeonato de Andalucía de Clubes (jornadas 1ª y 2ª para el de invierno; 3ª, 4ª y 5ª para el de primavera).',
     'Hasta 4 pruebas individuales. La dirección técnica forma los relevos FAN «A» y «B».']},
  {id: 'an-ben', amb: 'an', cats: ['BEN'], nombre: 'XXXVII Campeonato de Andalucía Benjamín de verano (Final, zona oriental)', d1: '2027-07-17', d2: '2027-07-18',
   lugar: 'Torremolinos (P. Virgen del Carmen II) — Málaga está en la zona oriental', ins: '2027-07-06', desde: '2026-05-17', tabla: null, circ: 'NAT.16/26',
   reglas: ['Nacidos en 2016 y 2017. <b>No hay mínima</b> y se admiten inscripciones sin marca.', 'Hasta <b>3 pruebas individuales</b> (máximo 2 en la misma sesión) y todos los relevos.',
     'Plazas limitadas en las pruebas largas: 150 y 200 libre (20 de 2016 y 10 de 2017) y 300 libre (16 y 8). 50 y 100 sin límite.',
     'Todas las pruebas son contrarreloj. Medalla a los tres primeros de cada prueba y año; por clubes, suma de individuales y relevos (máximo 4 nadadores por club y prueba puntúan).']},
  {id: 'an-pre', amb: 'an', cats: ['PRE'], nombre: 'VII Desafío de Andalucía Prebenjamín (zona oriental)', d1: '2027-07-03', d2: '2027-07-03',
   lugar: 'Vélez-Málaga (P.M. J. Eduardo Hernández)', ins: '2027-06-22', desde: '2026-05-03', tabla: null, circ: 'NAT.15/26',
   reglas: ['Nacidos en 2018 y 2019. Abierto a todos los clubes con licencia en vigor: se puede nadar <b>todas las pruebas</b> individuales y de relevos.',
     'Puntúan los 16 primeros de cada prueba; los relevos valen doble. Todos los participantes en pruebas individuales reciben un gorro de la FAN.']},
  {id: 'es-infinv', amb: 'es', cats: ['INF'], nombre: 'XLVI Campeonato de España Infantil de invierno (27-401)', d1: '2027-03-12', d2: '2027-03-14',
   lugar: 'Cádiz (según la web de la RFEN) · piscina de 50 m', ins: '2027-02-24', desde: '2026-01-12', hasta: '2027-02-21', tabla: 'inf', sin: ['1500 Libre'], circ: 'RFEN 27-401',
   reglas: ['Hasta <b>5 pruebas individuales</b> (no hay relevos).', 'Valen las marcas con cronometraje <b>electrónico o semiautomático</b> en piscina de 50 m (tabla A) o de 25 m (tabla B).',
     'Eliminatorias por la mañana y finales A y B por la tarde. Puntúan solo quienes refrenden la mínima.']},
  {id: 'es-infver', amb: 'es', cats: ['INF'], nombre: 'XLVIII Campeonato de España Infantil de verano (27-407)', d1: '2027-07-12', d2: '2027-07-18',
   fechaTxt: 'Semana del 12 al 18 de julio de 2027 (día exacto y sede por confirmar)', ins: null, desde: '2026-05-15', hasta: '2027-06-27', tabla: 'inf', circ: 'RFEN 27-407',
   reglas: ['Las mínimas ya están publicadas (04-11-2026); la normativa completa (sede, fechas y programa) todavía no.', 'Marcas con cronometraje electrónico o semiautomático, en 50 m (tabla A) o 25 m (tabla B).']},
  {id: 'es-junio', amb: 'es', cats: ['JUN'], nombre: 'XLIII Campeonato de España Júnior de invierno (27-402)', d1: '2027-03-03', d2: '2027-03-07',
   lugar: 'Sabadell (según la web de la RFEN) · piscina de 50 m', ins: '2027-02-17', desde: '2026-01-03', hasta: '2027-02-14', tabla: 'jun', circ: 'RFEN 27-402',
   reglas: ['Hasta <b>5 pruebas individuales</b>; relevos con la suma de cuatro marcas individuales o marca de relevo.', 'Se nada junto al Open: finales «D» (nacidos 2011), «C» (2009-2010).',
     'Valen las marcas con crono electrónico o semiautomático en 50 m (tabla A) o 25 m (tabla B). Puntúan solo quienes refrenden la mínima.']},
  {id: 'es-junver', amb: 'es', cats: ['JUN'], nombre: 'XLVIII Campeonato de España Júnior de verano', d1: '2027-07-19', d2: '2027-07-25',
   fechaTxt: 'Semana del 19 al 25 de julio de 2027 (día exacto y sede por confirmar)', ins: null, desde: '2026-05-22', hasta: '2027-07-04', tabla: 'jun', circ: 'RFEN (mínimas 04-11-2026)',
   reglas: ['Las mínimas ya están publicadas (misma tabla que el de invierno); la normativa completa todavía no.']},
  {id: 'es-open', amb: 'es', cats: ['ABS'], nombre: 'XXVII Campeonato de España Absoluto Open P50 (27-402)', d1: '2027-03-03', d2: '2027-03-07',
   lugar: 'Sabadell (según la web de la RFEN) · piscina de 50 m', ins: '2027-02-17', desde: '2026-01-03', hasta: '2027-02-14', tabla: 'open', circ: 'RFEN 27-402',
   reglas: ['Se puede nadar <b>todas las pruebas</b> en las que se tenga la mínima.', 'Categorías: Absoluta (todas las edades) y Sub-20 (2007-2008). Las mínimas Sub-20 también valen para menores.',
     'Marcas con crono electrónico o semiautomático en 50 m (tabla A) o 25 m (tabla B).']},
  {id: 'es-ccaa', amb: 'es', cats: ['ALE', 'INF', 'JUN'], nombre: 'Campeonatos de España por comunidades (selección andaluza)', d1: '2027-02-08', d2: '2027-02-21',
   fechaTxt: 'Infantil-Júnior: 12-14 feb 2027 · Alevín (CSD): semana del 8 al 21 de feb de 2027', ins: null, desde: null, tabla: null, circ: 'FAN NAT.21/26 y RFEN 27-400',
   reglas: ['No se entra por mínima: <b>convoca la dirección técnica de la FAN</b> (Selección Andaluza).',
     'Competición de referencia: el Campeonato de Andalucía Infantil-Júnior de invierno (Infantil y Júnior) y el Campeonato de Andalucía Alevín de invierno (Alevín).',
     'También cuentan las jornadas de tecnificación de la FAN, el compromiso en el club y la técnica.']},
  {id: 'an-alever', amb: 'an', cats: ['ALE'], soloAnios: [2014], nombre: 'XLI Campeonato de Andalucía Alevín de verano · nacidos en 2014 (2º año)', d1: '2027-06-18', d2: '2027-06-20',
   lugar: 'Dos Hermanas (P.M. Los Montecillos)', ins: '2027-06-08', desde: '2026-04-18', tabla: 'fan', circ: 'NAT.13/26 y NAT.22/26',
   reglas: ['Los nacidos en <b>2014</b> no entran por ranking: necesitan la <b>mínima A</b> de cada prueba (hasta <b>4 pruebas individuales</b>).',
     'Las series que no se completan con mínima A se cubren con nadadores que tengan la <b>mínima B</b>.',
     'Los nacidos en 2015 sí entran por ranking (los 120 mejores de la suma de puntos AQUA de 100 mariposa, espalda, braza y 200 libre). En el de invierno entran los dos años por ranking.',
     'Hay además marcas tope en 400 y 800 libre, 200 mariposa y 400 estilos (mira la circular NAT.13/26).']},
  {id: 'liga', amb: 'an', cats: ['PRE', 'BEN', 'ALE'], nombre: 'X Liga Prebenjamín-Benjamín-Alevín (Delegación de Málaga)', d1: '2026-10-19', d2: '2027-05-29',
   fechaTxt: 'Jornadas de octubre a mayo; próximas en Málaga: 27 feb, 10 abr y Final provincial el 29 may de 2027', ins: null, desde: null, tabla: null, circ: 'NAT.04/26 y NAT.05/26',
   reglas: ['Prebenjamín y Benjamín: seis jornadas y la final provincial. Alevín: cuatro jornadas, dos zonales y la final.', 'En la final, cada Alevín nada 3 pruebas y cada Prebenjamín o Benjamín 2; todos los participantes reciben medalla.',
     'Las pruebas marcadas en la Liga sirven de <b>ranking participativo</b> para los campeonatos de Andalucía.']},
];

/* nombre de la columna de la tabla de mínimas de la FAN para un año de nacimiento */
const claveFan = y => y >= 2009 ? String(y) : y >= 2007 ? 'S20' : 'ABS';
const claveOpen = y => y <= 2006 ? 'ABS' : 'S20';

/* campeonatos de la categoría de un nadador, ordenados por fecha. amb = 'an' | 'es' */
function ctosDe(s, amb) {
  return CTOS.filter(c => c.amb === amb && c.cats.includes(s.cat) && (!c.soloAnios || c.soloAnios.includes(s.y)))
    .sort((a, b) => a.d1 < b.d1 ? -1 : 1);
}

/* mínimas de un campeonato para un nadador: {pools: {'50m': {A: cs, B: cs}, '25m': {…}}} por prueba, o null si no usa tabla */
function minimasCto(s, c) {
  if (!c.tabla) return null;
  const out = {};
  if (c.tabla === 'fan') {
    const t = (MIN_FAN[claveFan(s.y)] || {})[s.g] || {};
    Object.keys(t).forEach(ev => { const [a50, a25, b50, b25] = t[ev], soloA = (c.soloA || []).includes(s.cat);
      out[ev] = {'50m': {A: a50, B: soloA ? null : b50}, '25m': {A: a25, B: soloA ? null : b25}}; });
  } else {
    const k = c.tabla === 'open' ? claveOpen(s.y) : String(s.y), t50 = (((MIN_RFEN[c.tabla] || {})['50m'] || {})[s.g] || {})[k] || {}, t25 = (((MIN_RFEN[c.tabla] || {})['25m'] || {})[s.g] || {})[k] || {};
    Object.keys(t50).forEach(ev => { if ((c.sin || []).includes(ev)) return; out[ev] = {'50m': {A: t50[ev], B: null}, '25m': {A: null, B: t25[ev] === undefined ? null : t25[ev]}}; });
  }
  return Object.keys(out).length ? out : null;
}

/* mejor marca válida por piscina de una prueba dentro del periodo. En la FAN el crono manual se convierte a electrónico (+0,19 s; +0,29 s en 50 m);
   en la RFEN solo valen las de crono electrónico o semiautomático (las manuales se enseñan aparte y no acreditan). */
function mejorEnPeriodo(e, c) {
  const o = {}, man = {}, desde = c.desde || '0000-00-00', hasta = c.hasta || c.d1, fan = c.amb === 'an';
  e.h.forEach(x => { if (x[8] || x[0] < desde || x[0] > hasta) return;
    const elec = x[10] === 'E'; let cs = x[1];
    if (!elec && fan) cs += /^50 /.test(e.e) ? 29 : 19;
    const t = elec || fan ? o : man, ant = t[x[2]];
    if (!ant || cs < ant[1]) t[x[2]] = [x[0], cs, x[3], x[1]]; });
  return {o, man};
}

/* filas de un campeonato con mínimas: por prueba, qué nivel (A/B) ha conseguido o lo que le falta para el más fácil */
function filasCto(s, c) {
  const mins = minimasCto(s, c); if (!mins) return null;
  const evMap = Object.fromEntries(s.ev.map(e => [e.e, e]));
  const orden = Object.keys(mins);
  const rows = orden.map(ev => {
    const e = evMap[ev], bm = e ? mejorEnPeriodo(e, c) : {o: {}, man: {}}, r = {ev, e, min: mins[ev], best: bm.o, man: bm.man, nivel: null, gap: null, pct: null, pool: null};
    ['50m', '25m'].forEach(pl => { const x = bm.o[pl], m = mins[ev][pl]; if (!x) return;
      ['A', 'B'].forEach(n => { if (m[n] === null || m[n] === undefined) return;
        const d = x[1] - m[n], p = d / m[n] * 100;
        if (d <= 0 && (r.nivel === null || n < r.nivel)) r.nivel = n;
        if (d > 0 && r.nivel === null && (r.pct === null || p < r.pct)) { r.pct = p; r.gap = d; r.pool = pl; r.objN = n; } }); });
    if (r.nivel !== null) { r.pct = null; r.gap = null; }
    return r; });
  return {rows, ok: rows.filter(r => r.nivel !== null).length, okA: rows.filter(r => r.nivel === 'A').length};
}

/* estado temporal de un campeonato respecto a hoy (hoy se puede fijar para las pruebas) */
function estadoCto(c, hoy) {
  hoy = hoy || new Date().toISOString().slice(0, 10);
  if (c.d2 < hoy) return {cls: 'bad', txt: 'Ya celebrado'};
  if (c.ins && c.ins < hoy) return {cls: 'sun', txt: 'Inscripción cerrada'};
  if (c.ins) return {cls: 'good', txt: 'Inscripción hasta el ' + dfmt(c.ins)};
  return {cls: 'muted', txt: 'Fechas por confirmar'};
}
const fechaCto = c => c.fechaTxt || (c.d1 === c.d2 ? dfmt(c.d1) : `${dfmt(c.d1)} al ${dfmt(c.d2)}`);

/* ── pantalla: «Cto. España» y «Cto. Andalucía» de un nadador que no es Alevín ── */
function tabCtos(s, amb, ids) {
  const lista = ctosDe(s, amb).filter(c => !ids || ids.includes(c.id)), hoy = new Date().toISOString().slice(0, 10);
  const flag = amb === 'es' ? FLAG_ES : FLAG_AN, titulo = amb === 'es' ? 'Campeonatos de España de su categoría' : 'Campeonatos de Andalucía de su categoría';
  if (!lista.length) return bloque(flag, titulo, `<p class="empty">En <b>${esc(s.catl)}</b> no hay Campeonato de España: ${amb === 'es' ? 'el objetivo es el de Andalucía y la Liga' : 'mira los de España'}.</p>`,
    amb === 'es' ? 'La RFEN organiza campeonatos de España desde la categoría Alevín.' : '');
  const proximos = lista.filter(c => c.d2 >= hoy), pasados = lista.filter(c => c.d2 < hoy);
  let primera = true;
  const tarjeta = c => {
    const st = estadoCto(c, hoy), F = s.ev.length ? filasCto(s, c) : null, ocultas = c.d2 < hoy;
    const cab = `<div class="cto-cab"><h3 style="margin:0">${esc(c.nombre)}</h3><span class="cto-st ${st.cls}">${esc(st.txt)}</span></div>
      <p class="small" style="margin:4px 0 0"><b>${esc(fechaCto(c))}</b>${c.lugar ? ' · ' + esc(c.lugar) : ''}</p>
      <p class="tiny muted" style="margin:2px 0 0">Circular ${esc(c.circ)}${c.desde ? ` · Marcas válidas desde el ${dfmt(c.desde)}${c.hasta ? ' hasta el ' + dfmt(c.hasta) : ''}` : ''}${c.ins && !ocultas ? ` · Inscripción hasta el ${dfmt(c.ins)}` : ''}</p>
      <ul class="small" style="margin:8px 0 0 18px">${c.reglas.map(r => `<li>${r}</li>`).join('')}</ul>`;
    if (!c.tabla) return `<div class="note cto">${cab}</div>`;
    if (!F) return `<div class="note cto">${cab}<p class="small muted" style="margin-top:8px">No hay mínima para ${esc(s.catl).toLowerCase()} de ${s.y} en este campeonato.</p></div>`;
    const tiene = F.rows.some(r => r.e), abierta = primera && !ocultas; if (!ocultas) primera = false;
    const kp = F.rows.filter(r => r.pct !== null).sort((a, b) => a.pct - b.pct).slice(0, 3);
    /* diferencia (cs) entre su mejor marca y una mínima: negativa = la supera */
    const dif = (x, m) => x && m !== null && m !== undefined ? x[1] - m : null;
    const chip = (n, m, x) => { if (m === null || m === undefined) return ''; const d = dif(x, m), ok = d !== null && d <= 0;
      return `<span class="cto-m ${n}${ok ? ' ok' : ''}" title="Mínima ${n === 'U' ? '' : n}">${n === 'U' ? '' : `<b>${n}</b> `}${fmt(m)}${d === null ? '' : ` <i class="${ok ? 'good' : 'bad'}">${d === 0 ? '=' : ok ? '−' : '+'}${d === 0 ? '' : secs(d)}</i>`}</span>`; };
    const cel = (r, pl) => { const m = r.min[pl], x = r.best[pl], mm = r.man[pl];
      const chips = c.amb === 'an' ? chip('A', m.A, x) + chip('B', m.B, x) : chip('U', m.A !== null ? m.A : m.B, x);
      return `<div class="cto-pl"><span class="tiny muted">${pl === '50m' ? '50 m' : '25 m'}</span> ${chips}<br><span class="${x ? '' : 'muted'}">${x ? `su mejor <b>${fmt(x[1])}</b> ${dtag(x[0])}${x[3] !== x[1] ? ' <span class="tiny muted">(manual +' + (x[1] - x[3]) / 100 + ')</span>' : ''}` : '—'}</span>${mm && !x ? `<div class="tiny muted">${fmt(mm[1])} con crono manual (${dfmt(mm[0])}): no acredita</div>` : ''}</div>`; };
    /* lo que le sobra (o le falta) respecto a una mínima, en la mejor de sus dos piscinas */
    const margen = (r, n) => { const d = ['50m', '25m'].map(pl => dif(r.best[pl], r.min[pl][n])).filter(v => v !== null); return d.length ? Math.min(...d) : null; };
    const estado = r => { if (!r.e) return '<span class="muted">Sin marca</span>';
      if (r.nivel === 'A') { const d = margen(r, 'A'); return `<span class="cto-n A good"><b>✓ Mínima A</b></span>${d !== null ? `<div class="tiny"><span class="good">${d === 0 ? 'justo la mínima' : 'le sobran ' + secs(d) + ' s'}</span></div>` : ''}`; }
      if (r.nivel === 'B') { const d = margen(r, 'A'), dB = margen(r, 'B');
        return `<span class="cto-n B good"><b>✓ Mínima B</b></span>${dB !== null ? `<div class="tiny"><span class="good">${dB === 0 ? 'justo la mínima' : 'le sobran ' + secs(dB) + ' s'}</span></div>` : ''}${c.amb === 'an' && d !== null && d > 0 ? `<div class="tiny">para la A: <span class="bad">faltan ${secs(d)} s</span></div>` : ''}${c.amb === 'an' ? '<div class="tiny muted">entra si quedan plazas libres</div>' : ''}`; }
      return r.pct === null ? '<span class="muted">Sin marca en el periodo</span>' : `faltan <b class="bad">${secs(r.gap)} s</b> <span class="of">(${r.pct.toFixed(1)}%, ${r.pool === '50m' ? '50 m' : '25 m'}${c.amb === 'an' ? ', mínima ' + r.objN : ''})</span><div class="meter"><i style="width:${Math.max(4, 100 - r.pct * 5)}%"></i></div>`; };
    const clave = r => r.nivel !== null ? -1 : r.pct !== null ? r.pct : 1e9, orden = [...F.rows].sort((a, b) => clave(a) - clave(b));
    return `<div class="note cto">${cab}
      <div class="kpis" style="margin:10px 0"><div class="kpi hl"><b>${F.ok}/${F.rows.length}</b><span>pruebas con mínima${c.amb === 'an' ? ` (${F.okA} con la A)` : ''}</span></div>
        ${kp.map(r => `<div class="kpi"><b>${secs(r.gap)} s</b><span>${r.ev} · le faltan (${r.pct.toFixed(1)}%)</span></div>`).join('')}</div>
      ${tiene ? '' : '<p class="small muted">Todavía no tiene marcas en este periodo.</p>'}
      <details class="cto-det"${abierta ? ' open' : ''}><summary>Mínimas prueba a prueba</summary><table class="rt cards"><tr><th>Prueba</th><th>Mínima y su mejor 50 m</th><th>Mínima y su mejor 25 m</th><th>Estado</th></tr>
      ${orden.map(r => `<tr data-prueba="${esc(r.ev)}"><td class="t" data-l=""><b>${r.ev}</b></td><td data-l="50 m">${cel(r, '50m')}</td><td data-l="25 m">${cel(r, '25m')}</td><td data-l="Estado">${estado(r)}</td></tr>`).join('')}</table></details></div>`;
  };
  const intro = amb === 'es' ? 'Lo que pide la RFEN en la temporada 2026-27 (normativas oficiales).' : 'Lo que pide la FAN en la temporada 2026-27 (circulares oficiales).';
  return bloque(flag, titulo, (proximos.map(tarjeta).join('') || '<p class="empty">Ya no quedan campeonatos esta temporada.</p>') +
    (pasados.length ? `<details class="cto-pasados"><summary>Ya celebrados (${pasados.length})</summary>${pasados.map(tarjeta).join('')}</details>` : ''), intro);
}

/* objetivos para el resumen de los nadadores que no son Alevín: la prueba más cercana a una mínima del próximo campeonato con tabla */
function objetivosCtos(s) {
  const O = [], hoy = new Date().toISOString().slice(0, 10);
  if (s.cat === 'ALE' || !s.ev.length) return O;
  [['es', FLAG_ES, 'España', 'espana'], ['an', FLAG_AN, 'Andalucía', 'andalucia']].forEach(([amb, fl, nom, sub]) => {
    const c = ctosDe(s, amb).find(x => x.tabla && x.d2 >= hoy && (!x.ins || x.ins >= hoy)); if (!c) return;
    const F = filasCto(s, c); if (!F) return;
    const cerca = F.rows.filter(r => r.pct !== null).sort((a, b) => a.pct - b.pct)[0];
    if (cerca) O.push([fl, `Mínima del Cto. de ${nom} en <b>${cerca.ev}</b>: le faltan <b>${secs(cerca.gap)} s</b> (${cerca.pool === '50m' ? '50 m' : '25 m'})`, Math.max(4, 100 - cerca.pct * 5), sub + '?ev=' + encodeURIComponent(cerca.ev)]);
    else if (F.ok) O.push([fl, `Ya tiene <b>${F.ok}</b> mínima${F.ok > 1 ? 's' : ''} del Cto. de ${nom}`, 100, sub]);
  });
  return O;
}
