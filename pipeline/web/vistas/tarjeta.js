/* ── Tarjetas-foto de los avisos y avisos desde el directo ──
   1) Tarjeta de una SERIE terminada o resumen de la JORNADA del club: se dibujan en el móvil (canvas) con los datos del directo y se enseñan como
      imagen para guardarla o compartirla. Se abren al tocar el aviso (club.html#directo?c=ID&tarjeta=s:PRUEBA:SERIE  |  tarjeta=j:AAAA-MM-DD).
   2) Campanita discreta en cada serie (y en la vista de un nadador del club): «avisarme». Guarda la elección en el intermediario (?push=alta). */

const TJ = {ancho: 1080, fondo: ['#0f3a6b', '#071a33'], oro: '#f2c94c', texto: '#ffffff', suave: '#9db6d6', linea: 'rgba(255,255,255,.12)'};
const tjFuente = (peso, px) => `${peso} ${px}px -apple-system, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
const tjCorto = n => { const w = tildar(n || '').split(/\s+/).filter(Boolean), i = w.findIndex((t, k) => k > 0 && !/^(de|del|la|las|los|y)$/i.test(t)); return i > 0 ? w[0] + ' ' + w[i] : w[0] || ''; };   // nombre + primer apellido (sin partículas)
const tjClub = n => String(n || '').replace(/^(C\.?\s?N\.?|C\.?D\.?N\.?|Club (Natacion|Natación))(?=\s)\s*/i, '').trim() || String(n || '');

function tjLienzo(alto) {
  const cv = document.createElement('canvas'); cv.width = TJ.ancho; cv.height = alto; const x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, alto); g.addColorStop(0, TJ.fondo[0]); g.addColorStop(1, TJ.fondo[1]); x.fillStyle = g; x.fillRect(0, 0, TJ.ancho, alto);
  x.fillStyle = TJ.oro; x.fillRect(0, 0, TJ.ancho, 10);
  return {cv, x};
}
function tjTexto(x, t, px, y, o = {}) {
  x.font = tjFuente(o.peso || 500, px); x.fillStyle = o.col || TJ.texto; x.textAlign = o.alin || 'left'; x.textBaseline = 'alphabetic';
  let s = String(t); const max = o.max;
  if (max) { while (s.length > 1 && x.measureText(s).width > max) s = s.slice(0, -1); if (s !== String(t)) s = s.slice(0, -1) + '…'; }
  x.fillText(s, o.x, y);
}
function tjCabecera(x, c, titulo, sub) {
  tjTexto(x, 'C.N. AXARQUÍA', 30, 76, {x: 60, peso: 800, col: TJ.oro});
  tjTexto(x, String(c.titulo || '').replace(/\s*\(provisional\)/i, ''), 26, 116, {x: 60, col: TJ.suave, max: 960});
  tjTexto(x, titulo, 56, 196, {x: 60, peso: 800, max: 960});
  if (sub) tjTexto(x, sub, 30, 244, {x: 60, col: TJ.suave, max: 960});
}
function tjPie(x, alto) { tjTexto(x, 'Resultados de la Federación Andaluza · club.html', 22, alto - 34, {x: TJ.ancho / 2, alin: 'center', col: TJ.suave}); }

/* Serie terminada: puesto en la serie, calle, nadador, tiempo y puesto en el total de la prueba. Los del club, en dorado. */
function tjSerie(c, p, n) {
  const filas = p.filas.filter(f => f.serie === n).sort((a, b) => (!a.t - !b.t) || (a.t || 0) - (b.t || 0));
  const todos = p.filas.filter(f => f.t && !f.estado).sort((a, b) => a.t - b.t), pos = f => todos.indexOf(f) + 1;
  const ncol = 74, alto = 330 + filas.length * ncol + 110, {cv, x} = tjLienzo(alto);
  tjCabecera(x, c, p.nombre + (p.sexo ? (p.sexo === 'F' ? ' · chicas' : ' · chicos') : ''), `Serie ${n} de ${new Set(p.filas.map(f => f.serie)).size}${p.categoria ? ' · ' + p.categoria : ''}`);
  const y0 = 292; ['SER.', 'CALLE', 'NADADOR', 'TIEMPO', 'PRUEBA'].forEach((t, i) => tjTexto(x, t, 20, y0, {x: [60, 160, 260, 880, 1020][i], peso: 700, col: TJ.suave, alin: i > 2 ? 'right' : 'left'}));
  filas.forEach((f, i) => {
    const y = y0 + 24 + i * ncol, nos = String(f.rfen || '').match(/^\d+$/);
    if (nos) { x.fillStyle = 'rgba(242,201,76,.14)'; x.fillRect(40, y, TJ.ancho - 80, ncol - 6); }
    x.fillStyle = TJ.linea; x.fillRect(60, y + ncol - 3, TJ.ancho - 120, 1);
    const col = nos ? TJ.oro : TJ.texto, ps = f.t && !f.estado ? filas.filter(g => g.t && !g.estado).indexOf(f) + 1 : 0;
    tjTexto(x, ps ? ps + 'º' : '—', 34, y + 46, {x: 60, peso: 800, col});
    tjTexto(x, f.calle || '', 30, y + 46, {x: 160, col: TJ.suave});
    tjTexto(x, tjCorto(f.n), 32, y + 40, {x: 260, peso: nos ? 800 : 600, col, max: 560});
    tjTexto(x, tjClub(f.club), 19, y + 62, {x: 260, col: TJ.suave, max: 560});
    tjTexto(x, f.estado ? f.estado : f.t ? fmt(f.t) : '—', 34, y + 46, {x: 880, alin: 'right', peso: 800, col});
    tjTexto(x, f.t && !f.estado ? pos(f) + 'º' : '', 28, y + 46, {x: 1020, alin: 'right', col: TJ.suave});
  });
  tjTexto(x, '«Prueba» = puesto por tiempo entre todos los nadadores' + (p.filas.some(f => !f.t && !f.estado) ? ' (provisional: faltan series)' : ''), 20, alto - 74, {x: 60, col: TJ.suave, max: 960});
  tjPie(x, alto); return cv;
}

/* Carreras del club de ese día, sin repetir (misma persona, prueba y tiempo) y con lo que hace «oficial» su puesto:
   en una prueba con eliminatorias y final, el podio y el top 10 se cuentan solo en la final (en la eliminatoria el puesto solo da acceso a ella). */
const tjEnDia = (c, p, fecha) => fecha === '*' || (p.fecha || c.desde) === fecha;      // '*' = toda la competición
function tjCarrerasDia(c, fecha) {
  const vistos = new Set(), pr = c.lenex.pruebas, esFinal = p => /final/i.test(p.categoria || '');
  return dirCarrerasClub(c).filter(x => x.ok && tjEnDia(c, x.p, fecha)).filter(x => { const k = [x.f.rfen, x.p.nombre, x.p.sexo, x.f.t].join('|'); if (vistos.has(k)) return false; vistos.add(k); return true; })
    .map(x => { const final = esFinal(x.p), conFinal = !final && pr.some(q => q.nombre === x.p.nombre && q.sexo === x.p.sexo && esFinal(q)), pu = x.f.puesto || 0;
      return Object.assign({}, x, {fase: final ? 'Final' : conFinal ? 'Elim.' : '', pos: conFinal ? 0 : pu, puesto: pu}); })
    .sort((a, b) => tjCorto(a.nom).localeCompare(tjCorto(b.nom)) || (a.p.num - b.p.num));
}
/* Nadadores del club que ese día NO tienen tiempo válido: descalificados, no terminaron, no se presentaron, bajas. Su familia también quiere saber cómo le fue */
const TJ_SIN = {DSQ: 'Descalificación', DNF: 'No terminó', DNS: 'No se presentó', SICK: 'Baja'};
function tjSinTiempoDia(c, fecha) {
  const vistos = new Set();
  return dirCarrerasClub(c).filter(x => !x.ok && x.f.estado && tjEnDia(c, x.p, fecha)).filter(x => { const k = [x.f.rfen, x.p.nombre, x.p.sexo, x.f.estado].join('|'); if (vistos.has(k)) return false; vistos.add(k); return true; })
    .map(x => Object.assign({}, x, {txt: TJ_SIN[x.f.estado] || x.f.estado, nunca: x.f.estado === 'DNS' || x.f.estado === 'SICK'}))
    .sort((a, b) => tjCorto(a.nom).localeCompare(tjCorto(b.nom)) || (a.p.num - b.p.num));
}
/* Relevos del club ese día (dirCarrerasClub los deja fuera): prueba, puesto en su prueba, tiempo y los cuatro relevistas con su posta */
function tjRelevosDia(c, fecha) {
  const R = [];
  c.lenex.pruebas.forEach(p => { if (!/\dx\d|x\s*\d/i.test(p.nombre) || !tjEnDia(c, p, fecha)) return;
    p.filas.forEach(f => { if (f.rfen === 'club' && f.t && !f.estado) R.push({p, f, puesto: f.puesto || 0, rel: f.rel || []}); }); });
  return R.sort((a, b) => (a.p.hora || '').localeCompare(b.p.hora || '') || a.p.num - b.p.num);
}
/* Lo más destacado en frases (reglas fijas sobre los resultados, sin inventar nada) */
function tjDestacados(R, rels = []) {
  const L = [], nm = x => tjCorto(x.nom), pbs = R.filter(x => x.pb), pods = R.filter(x => x.pos && x.pos <= 3), top = R.filter(x => x.pos && x.pos > 3 && x.pos <= 10);
  const mejor = pbs.slice().sort((a, b) => dirPct(a) - dirPct(b))[0];
  if (pbs.length) L.push(`${pbs.length} mejor${pbs.length > 1 ? 'es' : ''} marca${pbs.length > 1 ? 's' : ''} personal${pbs.length > 1 ? 'es' : ''} en ${R.length} carreras (${Math.round(pbs.length / R.length * 100)} %).`);
  if (mejor) L.push(`Mayor mejora: ${nm(mejor)}, −${secs(-mejor.dif)} s en ${mejor.p.nombre} (${fmt(mejor.f.t)}).`);
  const rp = rels.filter(x => x.puesto && x.puesto <= 3);
  if (pods.length || rp.length) L.push(`${pods.length + rp.length} podio${pods.length + rp.length > 1 ? 's' : ''}: ${[...pods.slice(0, 4).map(x => `${nm(x)} (${x.pos}º ${x.p.nombre})`), ...rp.map(x => `relevo ${x.p.nombre} ${x.p.categoria || ''} (${x.puesto}º)`.replace(/\s+/g, ' '))].join(', ')}${pods.length > 4 ? '…' : '.'}`);
  if (top.length) L.push(`${top.length} carrera${top.length > 1 ? 's' : ''} entre los 10 primeros: ${top.slice(0, 3).map(x => `${nm(x)} (${x.pos}º)`).join(', ')}${top.length > 3 ? '…' : '.'}`);
  const pri = R.filter(x => x.primera); if (pri.length) L.push(`${pri.length} primera${pri.length > 1 ? 's' : ''} marca${pri.length > 1 ? 's' : ''} en su prueba.`);
  const veces = new Map(); R.forEach(x => veces.set(x.f.rfen, (veces.get(x.f.rfen) || []).concat(x)));
  const varios = [...veces.values()].filter(v => v.length > 1).sort((a, b) => b.length - a.length);
  if (varios.length) L.push(`Nadaron más de una vez: ${varios.slice(0, 5).map(v => `${nm(v[0])} (${v.length})`).join(', ')}${varios.length > 5 ? '…' : '.'}`);
  if (rels.length) L.push(`${rels.length} relevo${rels.length > 1 ? 's' : ''}: ${rels.slice(0, 3).map(x => `${x.p.nombre} ${x.p.categoria || ''}${x.puesto ? ' ' + x.puesto + 'º' : ''}`.replace(/\s+/g, ' ')).join(', ')}${rels.length > 3 ? '…' : '.'}`);
  return L;
}
function tjParrafo(x, t, px, y0, ancho, xi, col, paso) {
  x.font = tjFuente(500, px); let y = y0, l = '';
  t.split(' ').forEach(w => { const q = l ? l + ' ' + w : w; if (x.measureText(q).width > ancho && l) { tjTexto(x, l, px, y, {x: xi, col}); y += paso; l = w; } else l = q; });
  if (l) { tjTexto(x, l, px, y, {x: xi, col}); y += paso; } return y;
}
/* Puesto como insignia: medalla (1.º oro, 2.º plata, 3.º bronce) · aro dorado del 4.º al 10.º · número suelto si no */
function tjInsignia(x, pos, cx, cy, grande) {
  const r = grande ? 22 : 17, med = ['#f2c94c', '#d3dae6', '#d18b4b'][pos - 1];
  if (med) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = med; x.fill(); tjTexto(x, pos, r * 1.15, cy + r * .4, {x: cx, alin: 'center', peso: 800, col: '#0b2447'}); }
  else if (pos <= 10) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.lineWidth = 2.5; x.strokeStyle = TJ.oro; x.stroke(); tjTexto(x, pos, r * (pos > 9 ? .95 : 1.1), cy + r * .38, {x: cx, alin: 'center', peso: 800, col: TJ.oro}); }
  else tjTexto(x, pos + 'º', r * 1.2, cy + r * .4, {x: cx, alin: 'center', col: TJ.suave});
}
function tjJornadaDetalle(c, fecha) {
  const R = tjCarrerasDia(c, fecha), rels = tjRelevosDia(c, fecha), SIN = tjSinTiempoDia(c, fecha), nad = new Set(R.concat(SIN.filter(x => !x.nunca)).map(x => x.f.rfen)).size, pbs = R.filter(x => x.pb).length, pods = R.filter(x => x.pos && x.pos <= 3);
  const medallas = pods.slice().sort((a, b) => a.pos - b.pos || a.p.num - b.p.num), dest = tjDestacados(R, rels), nPodios = pods.length + rels.filter(x => x.puesto && x.puesto <= 3).length;
  const veces = R.reduce((m, x) => (m[x.f.rfen] = (m[x.f.rfen] || 0) + 1, m), {});
  const ctx0 = tjLienzo(10).x; ctx0.font = tjFuente(500, 27);
  let nl = 0; dest.forEach(t => { let l = '', n = 1; t.split(' ').forEach(w => { const q = l ? l + ' ' + w : w; if (ctx0.measureText(q).width > 900 && l) { n++; l = w; } else l = q; }); nl += n; });
  const h = R.length > 26 ? 56 : 68, altoMed = medallas.length ? 70 + medallas.length * 64 : 0, altoDest = dest.length ? 70 + nl * 38 + dest.length * 8 : 0;
  const altoRel = rels.length ? 70 + rels.length * 90 + 20 : 0, altoSin = SIN.length ? 70 + SIN.length * 64 + 10 : 0, alto = 430 + altoDest + altoMed + altoRel + 60 + R.length * h + altoSin + 110, {cv, x} = tjLienzo(alto);
  const d = new Date(fecha + 'T12:00:00'), dia = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getDay()];
  tjCabecera(x, c, 'Resumen de la jornada', `${dia} ${d.getDate()}/${d.getMonth() + 1} · nadadores del club`);
  [['Nadadores', nad], ['Carreras', R.length], ['Mejores marcas', pbs], ['Podios', nPodios]].forEach(([l, v], i) => {
    const cx = 60 + i * 245; x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(cx, 276, 225, 104);
    tjTexto(x, v, 52, 336, {x: cx + 20, peso: 800, col: i >= 2 && v ? TJ.oro : TJ.texto}); tjTexto(x, l, 20, 366, {x: cx + 20, col: TJ.suave});
  });
  let y = 430;
  if (dest.length) {
    tjTexto(x, 'LO MÁS DESTACADO', 22, y + 12, {x: 60, peso: 800, col: TJ.oro}); y += 52;
    dest.forEach(t => { x.beginPath(); x.arc(70, y - 9, 5, 0, 7); x.fillStyle = TJ.oro; x.fill(); y = tjParrafo(x, t, 27, y, 900, 92, TJ.texto, 38) + 8; });
    y += 14;
  }
  if (medallas.length) {
    tjTexto(x, 'PODIOS', 22, y + 12, {x: 60, peso: 800, col: TJ.oro}); y += 40;
    medallas.forEach(r => { tjInsignia(x, r.pos, 86, y + 26, true);
      tjTexto(x, tjCorto(r.nom), 31, y + 24, {x: 130, peso: 800, max: 500}); tjTexto(x, `${r.p.nombre}${r.fase ? ' · ' + r.fase : ''}`, 22, y + 50, {x: 130, col: TJ.suave, max: 500});
      tjTexto(x, fmt(r.f.t), 33, y + 40, {x: 1020, alin: 'right', peso: 800, col: r.pb ? TJ.oro : TJ.texto}); y += 64; });
    y += 34;
  }
  if (rels.length) {
    tjTexto(x, `RELEVOS (${rels.length})`, 22, y + 12, {x: 60, peso: 800, col: TJ.oro}); y += 44;
    rels.forEach(r => { const pu = r.puesto;
      if (pu && pu <= 10) tjInsignia(x, pu, 86, y + 30, true); else if (pu) tjTexto(x, pu + 'º', 26, y + 38, {x: 100, alin: 'center', col: TJ.suave});
      tjTexto(x, `${r.p.nombre}${r.p.categoria ? ' · ' + r.p.categoria : ''}`, 29, y + 26, {x: 130, peso: 800, max: 640});
      tjTexto(x, fmt(r.f.t), 33, y + 26, {x: 1020, alin: 'right', peso: 800});
      const quien = r.rel.map(q => `${tjCorto(q.n).split(' ')[0]} ${q.t ? fmt(q.t) : ''}`.trim()).join('  ·  ');
      tjTexto(x, quien, 21, y + 62, {x: 130, col: TJ.suave, max: 900}); y += 90; });
    y += 20;
  }
  tjTexto(x, 'TODAS LAS CARRERAS', 22, y + 12, {x: 60, peso: 800, col: TJ.oro}); y += 40;
  let ult = null;
  R.forEach(r => {
    const nuevo = r.f.rfen !== ult, g = h > 60; ult = r.f.rfen;
    x.fillStyle = TJ.linea; x.fillRect(60, y + h - 2, TJ.ancho - 120, 1);
    tjTexto(x, nuevo ? tjCorto(r.nom) : '', g ? 30 : 26, y + h * .62, {x: 60, peso: 800, max: 320});
    if (nuevo && veces[r.f.rfen] > 1) { x.font = tjFuente(800, g ? 30 : 26); const w = Math.min(x.measureText(tjCorto(r.nom)).width, 320); tjTexto(x, `×${veces[r.f.rfen]}`, g ? 22 : 20, y + h * .62, {x: 60 + w + 8, col: TJ.suave}); }
    tjTexto(x, r.p.nombre + (r.fase ? ' · ' + r.fase : ''), g ? 26 : 23, y + h * .62, {x: 400, col: TJ.suave, max: 300});
    tjTexto(x, fmt(r.f.t), g ? 32 : 28, y + h * .62, {x: 840, alin: 'right', peso: 800, col: r.pb ? TJ.oro : TJ.texto});
    if (r.pb) tjTexto(x, '★', 28, y + h * .64, {x: 884, alin: 'center', col: TJ.oro});
    if (r.pos) tjInsignia(x, r.pos, 1000, y + h * .5, false); else if (r.puesto) tjTexto(x, r.puesto + 'º', g ? 26 : 23, y + h * .62, {x: 1010, alin: 'right', col: TJ.suave});
    y += h;
  });
  if (SIN.length) {
    y += 24; tjTexto(x, 'SIN TIEMPO VÁLIDO', 22, y + 12, {x: 60, peso: 800, col: TJ.oro}); y += 44;
    SIN.forEach(r => {
      x.fillStyle = TJ.linea; x.fillRect(60, y + 58, TJ.ancho - 120, 1);
      tjTexto(x, tjCorto(r.nom), 30, y + 26, {x: 60, peso: 800, max: 520});
      tjTexto(x, r.txt, 27, y + 26, {x: 1020, alin: 'right', peso: 800, col: r.nunca ? TJ.suave : '#ff8f8f'});
      tjTexto(x, r.p.nombre + (r.p.fecha ? '' : ''), 22, y + 52, {x: 60, col: TJ.suave, max: 700}); y += 64;
    });
  }
  tjTexto(x, '★ mejor marca personal · medalla = podio · aro = top 10 · en pruebas con final, solo cuenta la final', 19, alto - 74, {x: 60, col: TJ.suave, max: 960});
  tjPie(x, alto); return cv;
}

/* ── Resumen de la jornada para compartir (una sola imagen) ──
   Agrupado por prueba, en dos columnas, como las hojas de resultados de los clubes: cada nadador con su tiempo y, debajo, los puestos
   (general · categoría · año de nacimiento) y a qué final pasa (Final A / Final B / no se clasifica). Abajo, la conclusión de la jornada.
   El detalle completo (lo más destacado, podios, todas las carreras) es la otra imagen: tjJornadaDetalle. */
function tjGruposDia(c, fecha) {
  const R = tjCarrerasDia(c, fecha), cats = dirCatPorNac(c), grupos = new Map();
  R.forEach(x => {
    const fin = dirEsFinal(x.p), clave = x.p.id || (x.p.num + x.p.nombre);
    if (!grupos.has(clave)) { const conFinal = !fin && !!dirFinalDe(c, x.p); grupos.set(clave, {p: x.p, fin, conFinal, unica: !fin && !conFinal, items: []}); }
    const rg = !fin ? dirRangos(x.p, x.f) : null, dst = !fin ? dirDestino(c, x.p, x.f) : null, letra = fin ? dirLetraFinal(x.p, x.f) : '';
    const cat = cats[x.f.nac] || '';
    let l2 = [];
    if (fin) { l2.push(letra ? 'Final ' + letra : 'Final'); if (x.f.puesto) l2.push(x.f.puesto + 'º'); }
    else if (rg) { l2.push(rg.gen + 'º gen.'); if (rg.cat) l2.push(rg.cat + 'º ' + (cat ? cat.slice(0, 3).toLowerCase() + '.' : 'cat.')); l2.push(rg.ano + 'º de ' + x.f.nac); if (dst) l2.push(dst.pasa ? dirDestinoTxt(dst) : 'Sin plaza'); }
    grupos.get(clave).items.push(Object.assign({}, x, {l2: l2.join(' · '), dst, letra, pos: fin || grupos.get(clave).unica ? (x.f.puesto || 0) : 0, ord: fin ? (x.f.puesto || 99) : 0}));      // prueba única (800, 1500…, sin eliminatoria ni final): su puesto ya es el definitivo y da podio
  });
  const G = [...grupos.values()];
  G.forEach(g => g.items.sort((a, b) => a.ord - b.ord || a.f.t - b.f.t));
  return G.sort((a, b) => (a.p.fecha || '').localeCompare(b.p.fecha || '') || (a.p.hora || '').localeCompare(b.p.hora || '') || a.p.num - b.p.num);
}
/* Fondo de piscina: agua turquesa que se oscurece hacia abajo, corcheras con boyas de colores y reflejos de luz */
function tjAgua(x, alto, desde = 0) {
  const W = TJ.ancho, g = x.createLinearGradient(0, 0, 0, alto);
  g.addColorStop(0, '#0f6fb0'); g.addColorStop(.35, '#0a5290'); g.addColorStop(1, '#052f5a'); x.fillStyle = g; x.fillRect(0, 0, W, alto);
  // reflejos de luz (ondas)
  x.save(); x.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const cy = 30 + i * (alto / 46), ph = i * 1.7;
    x.beginPath(); x.lineWidth = 2 + (i % 3); x.strokeStyle = `rgba(190,235,255,${.07 + (i % 4) * .025})`;
    for (let px = -20; px <= W + 20; px += 18) { const py = cy + Math.sin(px / 70 + ph) * 9 + Math.sin(px / 31 + ph * 2) * 4; px === -20 ? x.moveTo(px, py) : x.lineTo(px, py); }
    x.stroke();
  }
  x.restore();
  // corcheras verticales con boyas rojas, blancas y azules
  const cols = ['#e8433f', '#f4f8fb', '#2f7fd6'];
  for (let lx = 0, k = 0; lx <= W; lx += W / 6, k++) {
    const cx = Math.round(lx) + (k === 0 ? 14 : k === 6 ? -14 : 0);
    x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(cx - 1, desde, 2, alto - desde);
    for (let y = desde + 8, i = 0; y < alto; y += 26, i++) { x.beginPath(); x.arc(cx, y, 6, 0, 7); x.fillStyle = cols[Math.floor(i / 5) % 3]; x.globalAlpha = .75; x.fill(); x.globalAlpha = 1; }
  }
  const sombra = x.createLinearGradient(0, 0, 0, alto); sombra.addColorStop(0, 'rgba(2,20,45,0)'); sombra.addColorStop(1, 'rgba(2,20,45,.45)'); x.fillStyle = sombra; x.fillRect(0, 0, W, alto);
}
function tjJornada(c, fecha) {
  const G = tjGruposDia(c, fecha), rels = tjRelevosDia(c, fecha), todas = G.flatMap(g => g.items);
  const SIN = tjSinTiempoDia(c, fecha), nad = new Set(todas.concat(SIN.filter(x => !x.nunca)).map(x => x.f.rfen)).size, pbs = new Set(todas.filter(x => x.pb).map(x => x.f.rfen + '|' + x.p.nombre)).size;
  const pods = todas.filter(x => x.pos && x.pos <= 3).length + rels.filter(x => x.puesto && x.puesto <= 3).length;
  const pases = new Map(); G.filter(g => !g.fin).forEach(g => g.items.forEach(x => { if (x.dst && x.dst.pasa) pases.set(x.f.rfen + '|' + g.p.nombre + '|' + g.p.sexo, x.dst.letra); }));
  const nA = [...pases.values()].filter(l => l === 'A').length, nB = [...pases.values()].filter(l => l === 'B').length;
  const sinPlaza = new Set(); G.filter(g => !g.fin).forEach(g => g.items.forEach(x => { if (x.dst && !x.dst.pasa) sinPlaza.add(x.f.rfen + '|' + g.p.nombre + '|' + g.p.sexo); }));
  // lo más destacado (reglas fijas sobre los resultados): mayor mejora, podios, quién nadó más de una vez… sin repetir lo que ya está abajo (relevos)
  const dest = tjDestacados(todas, rels).filter(t => !/^\d+ (relevo|primera)/.test(t) && !/^\d+ carrera/.test(t)).slice(0, 4);
  const ctx0 = tjLienzo(10).x; ctx0.font = tjFuente(500, 26);
  let nl = 0; dest.forEach(t => { let l = '', n = 1; t.split(' ').forEach(w => { const q = l ? l + ' ' + w : w; if (ctx0.measureText(q).width > 880 && l) { n++; l = w; } else l = q; }); nl += n; });
  const W = 440, X = [74, 566], HF = 74, HR = 108, HG = 70, PAD = 0;
  const alt = g => HG + g.items.length * HF + 24, altRel = x => HR + (x.rel.length > 2 ? 22 : 0);
  const bloques = G.map(g => ({t: 'g', g, h: alt(g)}));
  if (rels.length) bloques.push({t: 'r', h: 62 + rels.reduce((a, x) => a + altRel(x), 0) + 18});
  if (SIN.length) bloques.push({t: 's', h: 62 + SIN.length * HF + 6 + 18});
  const total = bloques.reduce((a, b) => a + b.h, 0), mitad = total / 2, cols = [[], []], hs = [0, 0];
  let ci = 0; bloques.forEach(b => { if (ci === 0 && hs[0] + b.h / 2 > mitad && hs[0] > 0) ci = 1; cols[ci].push(b); hs[ci] += b.h; });
  const conBanner = pases.size > 0 || sinPlaza.size > 0;
  let yd = conBanner ? 500 : 410;               // dónde empieza «lo más destacado»
  const altDest = dest.length ? 56 + nl * 36 + dest.length * 10 + 20 : 0, yp = yd + altDest, cuerpoH = Math.max(hs[0], hs[1]);
  const alto = yp + cuerpoH + 150, {cv, x} = tjLienzo(alto); tjAgua(x, alto, yp - 24); x.fillStyle = TJ.oro; x.fillRect(0, 0, TJ.ancho, 10);
  const d = new Date(fecha + 'T12:00:00'), dia = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getDay()];
  tjCabecera(x, c, 'Resumen de la jornada', `${dia} ${d.getDate()}/${d.getMonth() + 1} · nadadores del club`);
  [['Nadadores', nad], ['Carreras', todas.length + rels.length], ['Mejores marcas', pbs], ['Podios', pods]].forEach(([l, v], i) => {
    const cx = 60 + i * 245; x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(cx, 276, 225, 104);
    tjTexto(x, v, 52, 336, {x: cx + 20, peso: 800, col: i >= 2 && v ? TJ.oro : TJ.texto}); tjTexto(x, l, 20, 366, {x: cx + 20, col: TJ.suave});
  });
  if (conBanner) {
    x.fillStyle = TJ.oro; x.fillRect(60, 404, 960, 70);
    const t = `${pases.size} PASE${pases.size === 1 ? '' : 'S'} A FINAL` + (nA || nB ? `: ${nA} FINAL A, ${nB} FINAL B` : '') + (sinPlaza.size ? ` · ${sinPlaza.size} SIN PLAZA` : '');
    tjTexto(x, t, 27, 449, {x: 540, alin: 'center', peso: 800, col: '#1a1200', max: 930});
  }
  if (dest.length) {
    tjTexto(x, 'LO MÁS DESTACADO', 22, yd + 14, {x: 60, peso: 800, col: TJ.oro}); let y = yd + 52;
    dest.forEach(t => { x.beginPath(); x.arc(72, y - 9, 5, 0, 7); x.fillStyle = TJ.oro; x.fill(); y = tjParrafo(x, t, 26, y, 880, 92, TJ.texto, 36) + 10; });
  }
  // fondo de piscina (como la web en modo acuático) y una tarjeta por prueba, igual que las tarjetas de la página
  const AZ = '#8fd0f2', TX = '#eaf6ff', TX2 = '#bcd8ea', VERDE = '#5ee6a8', AMA = '#ffd400', LIN = 'rgba(255,255,255,.08)';
  const tarjeta = (cx, y, h) => { x.fillStyle = 'rgba(3,22,44,.86)'; x.beginPath(); if (x.roundRect) x.roundRect(cx - 16, y, W + 32, h, 18); else x.rect(cx - 16, y, W + 32, h); x.fill(); x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.09)'; x.stroke(); };
  const insignia = (pos, cx, cy) => {
    const med = ['#f2c94c', '#d3dae6', '#d18b4b'][pos - 1];
    x.beginPath(); x.arc(cx, cy, 17, 0, 7);
    if (med) { x.fillStyle = med; x.fill(); } else { x.lineWidth = 2.5; x.strokeStyle = pos <= 10 ? AMA : 'rgba(188,216,234,.55)'; x.stroke(); }
    tjTexto(x, pos, pos > 9 ? 15 : 18, cy + 6, {x: cx, alin: 'center', peso: 800, col: med ? '#0b2447' : pos <= 10 ? AMA : TX2});
  };
  const GUT = 46;           // hueco a la izquierda del nombre (medalla o puesto), igual en todas las filas para que todo quede alineado
  cols.forEach((col, k) => {
    let y = yp; const cx = X[k];
    col.forEach(b => {
      const cab = (txt, etiqueta, h) => { tarjeta(cx, y, h); tjTexto(x, txt, 23, y + 40, {x: cx, peso: 800, col: AZ, max: W - 150}); if (etiqueta) tjTexto(x, etiqueta, 15, y + 38, {x: cx + W, alin: 'right', peso: 800, col: etiqueta === 'FINAL' ? AMA : TX2}); x.fillStyle = LIN; x.fillRect(cx, y + 54, W, 1); y += 62; };
      if (b.t === 'g') {
        const g = b.g, sx = g.p.sexo === 'F' ? 'chicas' : g.p.sexo === 'M' ? 'chicos' : '';
        cab(g.p.nombre + (sx ? ' · ' + sx : ''), g.fin ? 'FINAL' : g.conFinal ? 'ELIMINATORIA' : '', 62 + g.items.length * HF + 6);
        g.items.forEach((r, i) => {
          const conPuesto = g.fin || g.unica;
          if (conPuesto && r.pos) insignia(r.pos, cx + 17, y + 24);
          const xn = cx + (conPuesto ? GUT : 0), gw = conPuesto ? GUT : 0;
          tjTexto(x, tjCorto(r.nom), 27, y + 30, {x: xn, peso: 800, col: '#ffffff', max: W - gw - 120});
          tjTexto(x, fmt(r.f.t), 28, y + 30, {x: cx + W - (r.pb ? 28 : 0), alin: 'right', peso: 800, col: r.pb ? AMA : '#ffffff'});
          if (r.pb) tjTexto(x, '★', 26, y + 30, {x: cx + W - 9, alin: 'center', col: AMA});
          const mejora = r.pb && r.dif != null ? ' · ★ −' + secs(-r.dif) + ' s' : '';
          const col2 = r.dst ? (r.dst.pasa ? (r.dst.letra === 'A' ? AMA : VERDE) : '#8fa8bd') : (r.letra === 'A' ? AMA : r.letra === 'B' ? VERDE : TX2);
          tjTexto(x, r.l2 + mejora, 18, y + 55, {x: xn, col: col2, peso: r.dst && r.dst.pasa || r.letra ? 700 : 500, max: W - gw});
          if (i < g.items.length - 1) { x.fillStyle = LIN; x.fillRect(cx, y + HF - 7, W, 1); }
          y += HF;
        });
        y += 6 + 18;
      } else if (b.t === 's') {
        cab('Sin tiempo válido', '', 62 + SIN.length * HF + 6);
        SIN.forEach((r, i) => {
          tjTexto(x, tjCorto(r.nom), 27, y + 30, {x: cx, peso: 800, col: '#ffffff', max: W - 190});
          tjTexto(x, r.txt, 22, y + 30, {x: cx + W, alin: 'right', peso: 800, col: r.nunca ? TX2 : '#ff8f8f', max: 190});
          tjTexto(x, r.p.nombre, 18, y + 55, {x: cx, col: TX2, max: W});
          if (i < SIN.length - 1) { x.fillStyle = LIN; x.fillRect(cx, y + HF - 7, W, 1); }
          y += HF;
        });
        y += 18;
      } else {
        cab(`Relevos (${rels.length})`, '', 62 + rels.reduce((a, r) => a + altRel(r), 0) + 0);
        rels.forEach((r, i) => {
          if (r.puesto) insignia(r.puesto, cx + 17, y + 24);
          const xn = cx + GUT, cat = (r.p.categoria || '').replace(/\s*·.*$/, '').replace('Masc.', 'M.').replace('Fem.', 'F.');
          tjTexto(x, `${r.p.nombre} ${cat}`.trim(), 23, y + 30, {x: xn, peso: 800, col: '#ffffff', max: W - GUT - 115});
          tjTexto(x, fmt(r.f.t), 28, y + 30, {x: cx + W, alin: 'right', peso: 800, col: '#ffffff'});
          const legs = r.rel.map(q => `${tjCorto(q.n).split(' ')[0]} ${q.t ? fmt(q.t) : ''}`.trim());
          tjTexto(x, legs.slice(0, 2).join(' · '), 18, y + 55, {x: xn, col: TX2, max: W - GUT});
          if (legs.length > 2) tjTexto(x, legs.slice(2).join(' · '), 18, y + 77, {x: xn, col: TX2, max: W - GUT});
          if (i < rels.length - 1) { x.fillStyle = LIN; x.fillRect(cx, y + altRel(r) - 8, W, 1); }
          y += altRel(r);
        });
        y += 18;
      }
    });
  });
  tjTexto(x, 'Puestos: general · de su categoría · de su año de nacimiento.  ★ mejor marca personal', 19, alto - 84, {x: 60, col: TJ.suave, max: 960});
  tjPie(x, alto); return cv;
}


/* Resumen de TODA la competición (todos los días) para compartir: cifras, lo más destacado, podios, relevos y una línea por nadador del club */
/* Una tarjeta muy larga no se lee en el móvil (ni en WhatsApp): se parte en varias imágenes de tamaño móvil (1080 × ≤1440), cortando siempre
   entre filas, nunca por la mitad. Cada una lleva arriba el título (menos la primera, que ya tiene la cabecera) y «1 / 3» abajo.
   Devuelve un array de lienzos (uno solo si cabe). cortes = alturas (y) donde se puede cortar; fin = y hasta donde llega el contenido. */
function tjPaginar(cv, c, titulo, cortes, fin, maxAlto = 1440) {
  const CAB = 128, PIE = 96, util = maxAlto - CAB - PIE, pts = [...new Set(cortes)].filter(v => v > 0 && v < fin).sort((a, b) => a - b);
  if (cv.height <= maxAlto) return [cv];
  let ini = 0; const paginas = [];      // [desde, hasta] de cada página
  while (ini < fin) {
    const lim = ini + (paginas.length ? util : util + CAB - 10);      // la primera ya trae su cabecera dentro del contenido
    if (fin <= lim) { paginas.push([ini, fin]); break; }
    const corte = pts.filter(v => v > ini && v <= lim).pop();
    if (!corte) { paginas.push([ini, lim]); ini = lim; continue; }
    paginas.push([ini, corte]); ini = corte;
  }
  const n = paginas.length;
  return paginas.map(([a, b], i) => {
    const alto = (i ? CAB : 0) + (b - a) + PIE, {cv: pg, x} = tjLienzo(alto), off = i ? CAB : 0;
    x.drawImage(cv, 0, a, TJ.ancho, b - a, 0, off, TJ.ancho, b - a);
    if (i) {
      tjTexto(x, 'C.N. AXARQUÍA', 26, 62, {x: 60, peso: 800, col: TJ.oro});
      tjTexto(x, `${titulo} · ${String(c.titulo || '').replace(/\s*\(provisional\)/i, '')}`, 22, 92, {x: 60, col: TJ.suave, max: 960});
    }
    tjTexto(x, `${i + 1} / ${n}`, 24, alto - 34, {x: 1020, alin: 'right', peso: 800, col: TJ.oro});
    tjTexto(x, 'Resultados de la Federación Andaluza · club.html', 20, alto - 34, {x: 60, col: TJ.suave});
    return pg;
  });
}
function tjCompeticion(c) {
  const R = tjCarrerasDia(c, '*'), rels = tjRelevosDia(c, '*'), SIN = tjSinTiempoDia(c, '*');
  const nad = new Set(R.concat(SIN.filter(x => !x.nunca)).map(x => x.f.rfen)).size, pbs = R.filter(x => x.pb).length, pods = R.filter(x => x.pos && x.pos <= 3);
  const medallas = pods.slice().sort((a, b) => a.pos - b.pos || (a.p.fecha || '').localeCompare(b.p.fecha || '') || a.p.num - b.p.num), dest = tjDestacados(R, rels), nPodios = pods.length + rels.filter(x => x.puesto && x.puesto <= 3).length;
  const nuevo = nom => ({nom, n: 0, pb: 0, pods: [], rel: 0, relPods: []});
  const por = new Map(); R.forEach(r => { const k = r.f.rfen; if (!por.has(k)) por.set(k, nuevo(r.nom)); const o = por.get(k); o.n++; if (r.pb) o.pb++; if (r.pos && r.pos <= 3) o.pods.push(r.pos); });
  SIN.filter(x => !x.nunca).forEach(r => { if (!por.has(r.f.rfen)) por.set(r.f.rfen, nuevo(r.nom)); });
  rels.forEach(r => (r.rel || []).forEach(q => { const k = String(q.rfen || ''); if (!/^\d+$/.test(k)) return;      // cada relevista suma su relevo (y su medalla si el equipo subió al podio)
    if (!por.has(k)) por.set(k, nuevo(q.n)); const o = por.get(k); o.rel++; if (r.puesto && r.puesto <= 3) o.relPods.push(r.puesto); }));
  const nads = [...por.values()].sort((a, b) => (b.pods.length + b.relPods.length) - (a.pods.length + a.relPods.length) || b.pods.length - a.pods.length || b.pb - a.pb || b.n - a.n || tjCorto(a.nom).localeCompare(tjCorto(b.nom)));
  const ctx0 = tjLienzo(10).x; ctx0.font = tjFuente(500, 27);
  let nl = 0; dest.forEach(t => { let l = '', n = 1; t.split(' ').forEach(w => { const q = l ? l + ' ' + w : w; if (ctx0.measureText(q).width > 900 && l) { n++; l = w; } else l = q; }); nl += n; });
  const altoMed = medallas.length ? 70 + medallas.length * 64 : 0, altoDest = dest.length ? 70 + nl * 38 + dest.length * 8 : 0, altoRel = rels.length ? 70 + rels.length * 90 + 20 : 0, altoSin = SIN.length ? 70 + SIN.length * 64 + 10 : 0;
  const alto = 430 + altoDest + altoMed + altoRel + 60 + nads.length * 70 + altoSin + 110, {cv, x} = tjLienzo(alto);
  const dias = [...new Set(c.lenex.pruebas.map(p => p.fecha).filter(Boolean))].sort(), f1 = dias[0] || c.desde, f2 = dias[dias.length - 1] || c.hasta || f1;
  tjCabecera(x, c, 'Resumen del campeonato', `${typeof dfmt === 'function' ? dfmt(f1) : f1}${f2 !== f1 ? ' – ' + (typeof dfmt === 'function' ? dfmt(f2) : f2) : ''} · nadadores del club`);
  [['Nadadores', nad], ['Carreras', R.length + rels.length], ['Mejores marcas', pbs], ['Podios', nPodios]].forEach(([l, v], i) => {
    const cx = 60 + i * 245; x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(cx, 276, 225, 104);
    tjTexto(x, v, 52, 336, {x: cx + 20, peso: 800, col: i >= 2 && v ? TJ.oro : TJ.texto}); tjTexto(x, l, 20, 366, {x: cx + 20, col: TJ.suave});
  });
  let y = 430; const cortes = [];
  if (dest.length) {
    tjTexto(x, 'LO MÁS DESTACADO', 22, y + 12, {x: 60, peso: 800, col: TJ.oro}); y += 52;
    dest.forEach(t => { x.beginPath(); x.arc(70, y - 9, 5, 0, 7); x.fillStyle = TJ.oro; x.fill(); y = tjParrafo(x, t, 27, y, 900, 92, TJ.texto, 38) + 8; cortes.push(y); });
    y += 14; cortes.push(y);
  }
  if (medallas.length) {
    cortes.push(y); tjTexto(x, 'PODIOS', 22, y + 12, {x: 60, peso: 800, col: TJ.oro}); y += 40;
    medallas.forEach(r => { tjInsignia(x, r.pos, 86, y + 26, true);
      tjTexto(x, tjCorto(r.nom), 31, y + 24, {x: 130, peso: 800, max: 500}); tjTexto(x, `${r.p.nombre}${r.fase ? ' · ' + r.fase : ''}`, 22, y + 50, {x: 130, col: TJ.suave, max: 500});
      tjTexto(x, fmt(r.f.t), 33, y + 40, {x: 1020, alin: 'right', peso: 800, col: r.pb ? TJ.oro : TJ.texto}); y += 64; cortes.push(y); });
    y += 34; cortes.push(y);
  }
  if (rels.length) {
    cortes.push(y); tjTexto(x, `RELEVOS (${rels.length})`, 22, y + 12, {x: 60, peso: 800, col: TJ.oro}); y += 44;
    rels.forEach(r => { const pu = r.puesto;
      if (pu && pu <= 10) tjInsignia(x, pu, 86, y + 30, true); else if (pu) tjTexto(x, pu + 'º', 26, y + 38, {x: 100, alin: 'center', col: TJ.suave});
      tjTexto(x, `${r.p.nombre}${r.p.categoria ? ' · ' + r.p.categoria : ''}`, 29, y + 26, {x: 130, peso: 800, max: 640});
      tjTexto(x, fmt(r.f.t), 33, y + 26, {x: 1020, alin: 'right', peso: 800});
      tjTexto(x, r.rel.map(q => `${tjCorto(q.n).split(' ')[0]} ${q.t ? fmt(q.t) : ''}`.trim()).join('  ·  '), 21, y + 62, {x: 130, col: TJ.suave, max: 900}); y += 90; cortes.push(y); });
    y += 20; cortes.push(y);
  }
  cortes.push(y); tjTexto(x, `NADADORES DEL CLUB (${nads.length})`, 22, y + 12, {x: 60, peso: 800, col: TJ.oro}); y += 40;
  nads.forEach(o => {
    x.fillStyle = TJ.linea; x.fillRect(60, y + 68, TJ.ancho - 120, 1);
    tjTexto(x, tjCorto(o.nom), 30, y + 30, {x: 60, peso: 800, max: 520});
    const ind = o.pods.sort((a, b) => a - b).slice(0, 5), rp = o.relPods.sort((a, b) => a - b).slice(0, 4), COL = ['#f2c94c', '#d3dae6', '#d18b4b'];
    const izqInd = ind.length ? 1020 - (ind.length - 1) * 46 - 22 : 1042, ancho = rp.length ? 20 + 76 + rp.length * 40 + 6 : 0, izqCap = izqInd - 14 - ancho;
    tjTexto(x, `${o.n} ${o.n === 1 ? 'carrera' : 'carreras'}${o.rel ? ` · ${o.rel} ${o.rel === 1 ? 'relevo' : 'relevos'}` : ''}${o.pb ? ` · ${o.pb} ${o.pb === 1 ? 'mejor marca' : 'mejores marcas'} ★` : ''}`, 22, y + 58, {x: 60, col: o.pb ? TJ.oro : TJ.suave, max: Math.min(700, (rp.length ? izqCap : izqInd) - 70)});
    ind.forEach((pos, i) => tjInsignia(x, pos, 1020 - i * 46, y + 36, true));
    if (rp.length) {      // medallas de relevo: en una cápsula con la palabra RELEVO, a la izquierda de las individuales
      x.beginPath(); x.roundRect(izqCap, y + 12, ancho, 48, 24); x.fillStyle = 'rgba(255,255,255,.10)'; x.fill();
      tjTexto(x, 'RELEVO', 17, y + 42, {x: izqCap + 16, peso: 800, col: TJ.suave});
      rp.forEach((pos, i) => { const cx = izqCap + 20 + 76 + 18 + i * 40; x.beginPath(); x.arc(cx, y + 36, 15, 0, 7); x.fillStyle = COL[pos - 1]; x.fill(); tjTexto(x, pos, 19, y + 43, {x: cx, alin: 'center', peso: 800, col: '#0b2447'}); });
    }
    y += 70; cortes.push(y);
  });
  if (SIN.length) {
    y += 24; cortes.push(y); tjTexto(x, 'SIN TIEMPO VÁLIDO', 22, y + 12, {x: 60, peso: 800, col: TJ.oro}); y += 44;
    SIN.forEach(r => {
      x.fillStyle = TJ.linea; x.fillRect(60, y + 58, TJ.ancho - 120, 1);
      tjTexto(x, tjCorto(r.nom), 30, y + 26, {x: 60, peso: 800, max: 520});
      tjTexto(x, r.txt, 27, y + 26, {x: 1020, alin: 'right', peso: 800, col: r.nunca ? TJ.suave : '#ff8f8f'});
      tjTexto(x, r.p.nombre, 22, y + 52, {x: 60, col: TJ.suave, max: 700}); y += 64; cortes.push(y);
    });
  }
  tjTexto(x, '★ mejor marca personal · medalla grande = podio individual · cápsula RELEVO = podio en relevo', 19, alto - 74, {x: 60, col: TJ.suave, max: 960});
  tjPie(x, alto); return tjPaginar(cv, c, 'Resumen del campeonato', [430, ...cortes], alto - 110);
}

/* Ventana con la tarjeta como imagen (se puede mantener pulsada para guardarla) y botón de compartir/guardar */
function tarjetaAbrir(c, spec) {
  if (!c || !c.lenex || typeof abrirVentana !== 'function') return false;
  const m = /^(jd|[sjcgn]):(.+)$/.exec(spec || ''); if (!m) return false;
  const gN = m[1] === 'n' ? (([f, id]) => ({fecha: f, g: {nombre: tjCorto(SW[id] ? SW[id].n : ''), ids: SW[id] ? [String(id)] : []}}))(m[2].split(':')) : null, opN = {club: TJ_CLUB_N};
  if (m[1] === 'g' || m[1] === 'n') {      // grupo: necesita el análisis (si aún no se ha pedido, se pide y se vuelve a intentar) y que haya grupo elegido
    if (ANALISIS === undefined) { analisisCargar().then(() => tarjetaAbrir(c, spec)); return true; }
    if (m[1] === 'g' && !grupoLeer().ids.length) { grupoEditar(c, m[2]); return true; }
    if (m[1] === 'n' && !gN.g.ids.length) return false;
  }
  let cv, nombre = 'cna-resultados';
  if (m[1] === 's') {
    const [pid, n] = [m[2].replace(/:\d+$/, ''), Number((/:(\d+)$/.exec(m[2]) || [])[1])], p = c.lenex.pruebas.find(q => String(q.id || q.num) === pid);
    if (!p || !n) return false; cv = tjSerie(c, p, n); nombre = `cna-${p.nombre.replace(/\W+/g, '-')}-serie-${n}`;
  } else if (m[1] === 'c') { cv = tjCompeticion(c); nombre = 'cna-resumen-campeonato';
  } else if (m[1] === 'g') { cv = tjGrupo(c, m[2], grupoLeer()); nombre = 'cna-resumen-grupo-' + m[2];
  } else if (m[1] === 'n') { cv = tjGrupo(c, gN.fecha, gN.g, opN); nombre = 'cna-resumen-' + gN.g.nombre.replace(/\W+/g, '-') + '-' + gN.fecha;
  } else { if (!/^\d{4}-\d{2}-\d{2}$/.test(m[2])) return false; cv = m[1] === 'jd' ? tjJornadaDetalle(c, m[2]) : tjJornada(c, m[2]); nombre = `cna-resumen-${m[2]}${m[1] === 'jd' ? '-detalle' : ''}`; }
  const cvs = Array.isArray(cv) ? cv : [cv], urls = cvs.map(q => q.toDataURL('image/png')), url = urls[0];
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `<button class="close" onclick="closeEvo()">Cerrar ✕</button><h1 style="font-size:1.2rem;font-weight:900">${m[1] === 's' ? 'Serie terminada' : m[1] === 'g' ? esc(grupoLeer().nombre) : m[1] === 'n' ? esc('Resumen de ' + gN.g.nombre) : m[1] === 'c' ? 'Resumen del campeonato' : m[1] === 'jd' ? 'Resumen de la jornada · detalle' : 'Resumen de la jornada'}</h1>
      ${cvs.length > 1 ? `<p class="small muted" style="margin:6px 0 0">Son ${cvs.length} imágenes, cada una cabe en la pantalla del móvil. «Compartir o guardar» las envía todas juntas.</p>` : ''}
      ${urls.map((u, i) => `<img src="${u}" alt="Tarjeta de resultados${cvs.length > 1 ? ` ${i + 1} de ${cvs.length}` : ''}" style="width:100%;height:auto;border-radius:12px;margin:10px 0;display:block">`).join('')}
      <div class="fam-botones"><button type="button" class="btn" data-tj-comp>Compartir o guardar${cvs.length > 1 ? ` (${cvs.length} imágenes)` : ''}</button>${m[1] === 'g' ? '<button type="button" class="btn ghost" data-tj-wa>Enviar el texto por WhatsApp</button><button type="button" class="btn ghost" data-tj-grupo>Cambiar el grupo</button>' : m[1] === 'n' ? '<button type="button" class="btn ghost" data-tj-wa>Enviar el texto por WhatsApp</button>' : ''}${m[1] === 's' || m[1] === 'c' || m[1] === 'n' ? '' : `<button type="button" class="btn ghost" data-tj-otra>${m[1] === 'jd' ? 'Ver el resumen para compartir' : 'Ver el detalle completo'}</button>`}</div>
      ${m[1] === 'n' ? `<label class="ent-sw" style="margin:6px 0"><input type="checkbox" data-tj-club${TJ_CLUB_N ? ' checked' : ''}>Con la crónica del club como primera página</label>` : ''}
      <p class="tiny muted">También puedes mantener pulsada una imagen para guardarla.</p>`;
    const ck = box.querySelector('[data-tj-club]'); if (ck) ck.onchange = () => { TJ_CLUB_N = ck.checked; closeEvo(); setTimeout(() => tarjetaAbrir(c, spec), 50); };
    const wa = box.querySelector('[data-tj-wa]'); if (wa) wa.onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(m[1] === 'n' ? tjGrupoTexto(c, gN.fecha, gN.g, opN) : tjGrupoTexto(c, m[2], grupoLeer())), '_blank', 'noopener');
    const gr = box.querySelector('[data-tj-grupo]'); if (gr) gr.onclick = () => { closeEvo(); setTimeout(() => grupoEditar(c, m[2]), 50); };
    const otra = box.querySelector('[data-tj-otra]'); if (otra) otra.onclick = () => tarjetaAbrir(c, (m[1] === 'jd' ? 'j:' : 'jd:') + m[2]);
    box.querySelector('[data-tj-comp]').onclick = async () => {
      const blobs = await Promise.all(cvs.map(q => new Promise(ok => q.toBlob(ok, 'image/png')))), files = blobs.map((b, i) => new File([b], nombre + (blobs.length > 1 ? `-${i + 1}de${blobs.length}` : '') + '.png', {type: 'image/png'}));
      try { if (navigator.canShare && navigator.canShare({files})) { await navigator.share({files, title: 'C.N. Axarquía'}); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      urls.forEach((u, i) => setTimeout(() => { const a = document.createElement('a'); a.href = u; a.download = files[i].name; a.click(); }, i * 400));
    };
    abrirModal();
  });
  return true;
}


/* ── Resumen de un GRUPO de nadadores (p. ej. el grupo de un hijo) en una jornada, para compartir por WhatsApp ──
   El grupo se guarda solo en este dispositivo. Cada nadador lleva sus carreras (tiempo, mejora frente a su mejor marca, ritmo y puesto) y un
   texto: el análisis hecho por Claude tras la competición (analisis.json) o, si aún no está, uno automático con reglas fijas. */
const GRUPO_LS = 'cna_grupo';
let TJ_CLUB_N = true;

/* Análisis «nuevo / ya leído»: cada móvil recuerda qué análisis ya ha visto. Nuevo = arriba del todo y abierto; ya leído = plegado (se ve el título y se abre al tocar). */
const ANA_VISTO_LS = 'cna_ana_visto';
const anaVistos = () => { try { return new Set(JSON.parse(localStorage.getItem(ANA_VISTO_LS) || '[]')); } catch (e) { return new Set(); } };
function anaMarcar(clave) { const v = anaVistos(); v.add(clave); try { localStorage.setItem(ANA_VISTO_LS, JSON.stringify([...v].slice(-300))); } catch (e) {} }
const anaReciente = a => !!(a && a.fecha) && (Date.now() - Date.parse(a.fecha)) / 864e5 <= 21;      // solo se anuncia como «nuevo» durante 3 semanas
/* Se da por leído cuando el bloque se ve (≥ 60 %) un segundo y medio seguido */
function anaAlVer(el, clave) {
  if (!('IntersectionObserver' in window)) { anaMarcar(clave); return; }
  let t = null; const ver = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && (e.intersectionRatio >= .6 || e.intersectionRect.height >= Math.min(420, e.boundingClientRect.height * .6))) { if (!t) t = setTimeout(() => { anaMarcar(clave); ver.disconnect(); el.classList.remove('ana-nueva'); const p = el.querySelector('.ana-pill'); if (p) p.remove(); }, 1500); }
    else if (t) { clearTimeout(t); t = null; }
  }), {threshold: [0, .3, .6, 1]});
  ver.observe(el);
}
      // resumen de un solo nadador: ¿con la crónica del club como primera página?
function grupoLeer() {
  try { const g = JSON.parse(localStorage.getItem(GRUPO_LS) || 'null'); if (g && Array.isArray(g.ids)) return {nombre: String(g.nombre || 'Mi grupo').slice(0, 40), ids: g.ids.map(String).filter(x => Object.hasOwn(SW, x)).slice(0, 8)}; } catch (e) {}
  return {nombre: 'Mi grupo', ids: []};
}
const grupoGuardar = g => { try { localStorage.setItem(GRUPO_LS, JSON.stringify({nombre: g.nombre, ids: [...new Set(g.ids.map(String))].slice(0, 8)})); } catch (e) {} };
/* Análisis hecho por Claude (analisis.json: {"<id de competición>": {club, nadadores: {"<id RFEN>": texto}, grupo: {…}}}); undefined = aún sin pedir */
let ANALISIS;
const analisisCargar = () => ANALISIS !== undefined ? Promise.resolve(ANALISIS) : fetch('analisis.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(d => (ANALISIS = d || {}));
const tjDif = cs => (cs < 0 ? '−' : '+') + (Math.abs(cs) / 100).toFixed(2).replace('.', ',');
const tjDist = nombre => { const m = /^(\d+)\s*m?\b/i.exec(String(nombre || '')); return m ? Number(m[1]) : 0; };
const tjRitmo = r => { const d = tjDist(r.p.nombre); return d >= 200 && r.f.t ? Math.round(r.f.t / d * 50) : 0; };      // cs por 50 m, solo en 200 m o más
/* Texto automático de un nadador (reglas fijas sobre sus resultados del día); solo cosas verificables */
function tjTextoAuto(R, nombre) {
  if (!R.length) return `${nombre} no tiene carreras con tiempo este día.`;
  const pb = R.filter(r => r.pb), fr = tjCorto(nombre).split(' ')[0], pods = R.filter(r => r.pos && r.pos <= 3);
  const L = [`${fr} nadó ${R.length} prueba${R.length === 1 ? '' : 's'}${pb.length ? ` y mejoró su marca en ${pb.length === R.length && R.length > 1 ? 'todas' : pb.length}` : ''}.`];
  if (pb.length) { const m = pb.reduce((a, b) => b.dif < a.dif ? b : a); L.push(`La mayor mejora, en ${m.p.nombre}: ${tjDif(m.dif).replace('−', '').replace('+', '')} s menos que su mejor marca.`); }
  else { const cerca = R.filter(r => r.dif != null).sort((a, b) => a.dif - b.dif)[0]; if (cerca) L.push(`Lo más cerca de su mejor marca: ${cerca.p.nombre}, a ${(cerca.dif / 100).toFixed(2).replace('.', ',')} s.`); }
  if (pods.length) L.push(`Subió al podio en ${pods.map(r => r.p.nombre).join(', ')}.`);
  return L.join(' ');
}
function tjGrupoDatos(c, fecha, g) {
  const R = tjCarrerasDia(c, fecha), SIN = tjSinTiempoDia(c, fecha), ia = (ANALISIS && ANALISIS[String(c.id)]) || null;
  return g.ids.map(id => {
    const rs = R.filter(x => String(x.f.rfen) === id).sort((a, b) => (a.p.hora || '').localeCompare(b.p.hora || '') || a.p.num - b.p.num), sin = SIN.filter(x => String(x.f.rfen) === id), nom = SW[id].n;
    return {id, nom, rs, sin, txt: (ia && ia.nadadores && ia.nadadores[id]) || tjTextoAuto(rs, nom), ia: !!(ia && ia.nadadores && ia.nadadores[id])};
  });
}
function tjLineasN(x, t, px, ancho) { x.font = tjFuente(500, px); let l = '', n = 1; String(t).split(' ').forEach(w => { const q = l ? l + ' ' + w : w; if (x.measureText(q).width > ancho && l) { n++; l = w; } else l = q; }); return n; }
function tjGrupo(c, fecha, g, op = {}) {
  const D = tjGrupoDatos(c, fecha, g), ctx0 = tjLienzo(10).x, HR = 74, TXTP = 25, LH = 34;
  const parrs = d => String(d.txt).split(/\n\s*\n/), altTxt = d => parrs(d).reduce((a, t) => a + tjLineasN(ctx0, t, TXTP, 900) * LH + 14, -14), f2 = cs => fmt(cs).replace('.', ',');
  const alt = d => 92 + d.rs.length * HR + d.sin.length * 54 + (d.rs.length || d.sin.length ? 0 : 40) + 30 + altTxt(d) + 40;
  // primera página: la crónica del club de esa jornada (si ya está en analisis.json)
  const ana = (ANALISIS && ANALISIS[String(c.id)]) || null, parrClub = ana && ana.club && op.club !== false ? String(ana.club).split(/\n\s*\n/) : [];
  const altClub = parrClub.length ? 96 + parrClub.reduce((a, t) => a + tjLineasN(ctx0, t, TXTP, 940) * LH + 18, 0) + 26 : 0;
  const total = altClub + D.reduce((a, d) => a + alt(d), 0), alto = 300 + total + 190, {cv, x} = tjLienzo(alto), cortes = [];
  const d0 = fecha === '*' ? null : new Date(fecha + 'T12:00:00'), dia = d0 ? ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d0.getDay()] + ' ' + d0.getDate() + '/' + (d0.getMonth() + 1) : 'toda la competición';
  tjCabecera(x, c, g.nombre, 'Resumen · ' + dia + ' · ' + g.ids.length + ' nadador' + (g.ids.length === 1 ? '' : 'es'));
  let y = 280;
  if (altClub) {
    x.fillStyle = 'rgba(242,201,76,.10)'; x.fillRect(40, y, TJ.ancho - 80, altClub - 18);
    x.fillStyle = TJ.oro; x.fillRect(40, y, 6, altClub - 18);
    tjTexto(x, 'LA JORNADA DEL CLUB', 22, y + 46, {x: 64, peso: 800, col: TJ.oro});
    let yc = y + 90; parrClub.forEach(t => { yc = tjParrafo(x, t, TXTP, yc, 940, 64, TJ.texto, LH) + 18; });
    tjTexto(x, 'Análisis de Claude', 18, y + altClub - 30, {x: 1016, alin: 'right', col: TJ.suave});
    y += altClub;
  }
  D.forEach(d => {
    cortes.push(y - 14); x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(40, y, TJ.ancho - 80, alt(d) - 18);
    const pbs = d.rs.filter(r => r.pb).length;
    tjTexto(x, tjCorto(d.nom), 38, y + 56, {x: 64, peso: 800, max: 640});
    tjTexto(x, d.rs.length ? `${d.rs.length} carrera${d.rs.length === 1 ? '' : 's'}${pbs ? ` · ${pbs} ★` : ''}` : 'sin carreras', 24, y + 54, {x: 1016, alin: 'right', col: pbs ? TJ.oro : TJ.suave});
    let yy = y + 92;
    d.rs.forEach(r => {
      x.fillStyle = TJ.linea; x.fillRect(64, yy - 6, TJ.ancho - 128, 1);
      tjTexto(x, r.p.nombre + (r.fase ? ' · ' + r.fase : ''), 27, yy + 30, {x: 64, peso: 700, max: 470});
      const rit = tjRitmo(r), serie = r.enSerie && r.deSerie > 1 ? `${r.enSerie}º de ${r.deSerie} en su serie` : '';
      tjTexto(x, [rit ? `ritmo ${f2(rit)} / 50 m` : '', serie].filter(Boolean).join(' · '), 20, yy + 58, {x: 64, col: TJ.suave, max: 560});
      tjTexto(x, f2(r.f.t), 33, yy + 38, {x: 760, alin: 'right', peso: 800, col: r.pb ? TJ.oro : TJ.texto});
      if (r.pb) tjTexto(x, '★', 28, yy + 38, {x: 792, alin: 'center', col: TJ.oro});
      if (r.dif != null) tjTexto(x, tjDif(r.dif), 22, yy + 62, {x: 760, alin: 'right', col: r.dif <= 0 ? '#5ee6a8' : '#ffb27a'});
      if (r.pos) tjInsignia(x, r.pos, 990, yy + 34, false); else if (r.puesto) tjTexto(x, r.puesto + 'º', 26, yy + 42, {x: 1000, alin: 'right', col: TJ.suave});
      yy += HR;
    });
    d.sin.forEach(r => { tjTexto(x, r.p.nombre, 24, yy + 30, {x: 64, col: TJ.suave, max: 520}); tjTexto(x, r.txt, 24, yy + 30, {x: 1000, alin: 'right', peso: 800, col: r.nunca ? TJ.suave : '#ff8f8f'}); yy += 54; });
    if (!d.rs.length && !d.sin.length) yy += 40;
    yy += 14; x.fillStyle = TJ.oro; x.fillRect(64, yy - 4, 4, altTxt(d) + 6);
    yy += 22; parrs(d).forEach((t, k) => { yy = tjParrafo(x, t, TXTP, yy, 900, 86, TJ.texto, LH) + (k < parrs(d).length - 1 ? 14 : 0); });
    if (d.ia) tjTexto(x, 'Análisis de Claude', 18, yy + 4, {x: 1016, alin: 'right', col: TJ.suave});
    y += alt(d);
  });
  tjTexto(x, '★ mejor marca personal · verde = más rápido que su mejor marca · medalla = podio', 19, alto - 74, {x: 60, col: TJ.suave, max: 960});
  tjPie(x, alto); return tjPaginar(cv, c, g.nombre, cortes, alto - 190);
}
/* Mensaje de WhatsApp con el mismo resumen en texto */
function tjGrupoTexto(c, fecha, g, op = {}) {
  const D = tjGrupoDatos(c, fecha, g), d0 = fecha === '*' ? null : new Date(fecha + 'T12:00:00'), dia = d0 ? ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d0.getDay()] + ' ' + d0.getDate() + '/' + (d0.getMonth() + 1) : '';
  const L = [`*${g.nombre}* · ${String(c.titulo || '').replace(/\s*\(provisional\)/i, '')}${dia ? ' (' + dia + ')' : ''}`, ''];
  const ana = (ANALISIS && ANALISIS[String(c.id)]) || null;
  if (ana && ana.club && op.club !== false) L.push(ana.club, '');
  D.forEach(d => {
    L.push(`*${tjCorto(d.nom)}*`);
    d.rs.forEach(r => { const rit = tjRitmo(r); L.push(`• ${r.p.nombre}: ${fmt(r.f.t)}${r.pb ? ' ★' : ''}${r.dif != null ? ` (${tjDif(r.dif)})` : ''}${rit ? ` · ritmo ${fmt(rit)}/50` : ''}${r.puesto ? ` · ${r.puesto}º` : ''}`); });
    d.sin.forEach(r => L.push(`• ${r.p.nombre}: ${r.txt}`));
    L.push(d.txt, '');
  });
  return L.join('\n').replace(/(\d)\.(\d)/g, '$1,$2') + `\n${COMPARTIR_WEB}#directo?c=${Number(c.id)}`;
}
/* Elegir el grupo: buscador, lista de elegidos (se quitan con un toque) y nombre. Al guardar, abre el resumen del día */
function grupoEditar(c, fecha, alGuardar) {      // alGuardar: desde el directo se vuelve a la vista del grupo en vez de abrir el resumen
  const g = grupoLeer();
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    const pinta = () => {
      box.innerHTML = `<button class="close" onclick="closeEvo()">Cerrar ✕</button><h1 style="font-size:1.2rem;font-weight:900">Mi grupo de nadadores</h1>
        <p class="small muted" style="margin:6px 0 10px">Elige hasta 8 nadadores (por ejemplo, el grupo de entreno de tu hijo). Se guarda solo en este móvil.</p>
        <input class="search" data-g-nom type="text" value="${esc(g.nombre)}" maxlength="40" aria-label="Nombre del grupo" style="margin-bottom:8px">
        <div class="fam" data-g-sel>${g.ids.map(id => `<button type="button" data-g-quita="${esc(id)}"><b>${esc(String(SW[id].n).split(' ')[0])}</b><small>quitar ✕</small></button>`).join('') || '<span class="muted small">Aún no hay nadadores en el grupo.</span>'}</div>
        <input class="search" data-g-q type="search" placeholder="Busca un nadador por su nombre…" autocomplete="off" style="margin-top:10px"><div class="lista" data-g-l style="margin-top:6px"></div>
        <div class="fam-botones" style="margin-top:12px"><button type="button" class="btn" data-g-ok${g.ids.length ? '' : ' disabled'}>${alGuardar ? 'Guardar grupo' : 'Guardar y ver el resumen'}</button></div>`;
      const nom = box.querySelector('[data-g-nom]'); nom.oninput = () => { g.nombre = nom.value.trim() || 'Mi grupo'; };
      box.querySelectorAll('[data-g-quita]').forEach(b => b.onclick = () => { g.ids = g.ids.filter(i => i !== b.dataset.gQuita); pinta(); });
      const q = box.querySelector('[data-g-q]'), lista = box.querySelector('[data-g-l]');
      q.oninput = () => { const v = sinAc(q.value.trim()); if (v.length < 2) { lista.textContent = ''; return; }
        const L = DATA.swimmers.filter(s => sinAc(s.n).includes(v) && !g.ids.includes(String(s.id))).sort((a, b) => a.n.localeCompare(b.n)).slice(0, 8);
        lista.innerHTML = L.map(s => `<button class="fila" data-g-add="${s.id}"><span><b>${esc(s.n)}</b><br><span class="muted">${s.y}${s.catl ? ' · ' + esc(s.catl) : ''}</span></span><span class="dcha">Añadir ›</span></button>`).join('') || '<div class="vacio">Ningún nadador con ese nombre.</div>';
        lista.querySelectorAll('[data-g-add]').forEach(b => b.onclick = () => { if (g.ids.length < 8) { g.ids.push(String(b.dataset.gAdd)); pinta(); } }); };
      box.querySelector('[data-g-ok]').onclick = () => { grupoGuardar(g); closeEvo(); setTimeout(() => alGuardar ? alGuardar() : tarjetaAbrir(c, 'g:' + fecha), 50); };
    };
    pinta(); abrirModal();
  });
}

/* ── Avisos desde el directo: campanita en cada serie y en el nadador del club ── */
const AV_PROXY = () => (typeof DIR_PROXY === 'string' && DIR_PROXY) || 'https://cna-directo.andrescovidelpi.workers.dev';
const avLlamar = (a, o) => fetch(AV_PROXY() + '/?push=' + a, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(o)}).then(r => r.json());
const avBtn = (clave, texto) => `<button type="button" class="av-b" data-av="${esc(clave)}" aria-pressed="false" aria-label="${esc(texto)}" title="${esc(texto)}">${ico('campana')}</button>`;
let AV_ESTADO = null;
let AV_COLGADO = false;      // Safari del iPhone a veces no contesta nunca a getRegistration/getSubscription: con tiempo máximo la campanita avisa en vez de quedarse muda
const avTiempo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), ms))]);
async function avSub() {
  try { if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null; const r = await avTiempo(navigator.serviceWorker.getRegistration(), 5000); AV_COLGADO = false; return r ? await avTiempo(r.pushManager.getSubscription(), 5000) : null; }
  catch (e) { AV_COLGADO = /tiempo/.test(String(e && e.message)); return null; }
}
async function avEstado(forzar) {
  if (AV_ESTADO && !forzar && Date.now() - AV_ESTADO.t < 20e3) return AV_ESTADO;
  const sub = await avSub(); if (!sub) return (AV_ESTADO = {t: Date.now(), sub: null, est: null});
  let est = null; try { est = await avLlamar('estado', {endpoint: sub.endpoint}); } catch (e) { /* sin conexión */ }
  return (AV_ESTADO = {t: Date.now(), sub, est: est && est.ok ? est : null});
}
function avMarcar(raiz) {
  avEstado(false).then(e => { if (!e.est) return; const cid = new URLSearchParams(location.hash.split('?')[1] || '').get('c') || '';
    (raiz || document).querySelectorAll('[data-av]').forEach(b => { const [t, v] = [b.dataset.av.slice(0, 2), b.dataset.av.slice(3)];
      const on = t === 'sr' ? (e.est.sr || []).includes(cid + '|' + v) : (e.est.ids || []).includes(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); });
}
function avAviso(txt, enlace, etiqueta) {
  let t = document.getElementById('av-toast'); if (!t) { t = document.createElement('div'); t.id = 'av-toast'; document.body.appendChild(t); }
  t.innerHTML = esc(txt) + (enlace ? ` <a href="${enlace}">${esc(etiqueta || 'Activar avisos')}</a>` : ''); t.classList.add('on'); clearTimeout(t.__t); t.__t = setTimeout(() => t.classList.remove('on'), enlace ? 7000 : 2800);
}
// Si este móvil aún no está suscrito, la campanita lo suscribe aquí mismo (pide el permiso y lo da de alta) sin mandar a otra página.
const AV_CLAVE = 'BPl_pxlSKWX3FjsvxymbTjrom6OvIyGI46LaXLiIddg8OSp140itQTqFglqICNyeGB-3PVKj7JiLdJq2tGXHTso';      // VAPID (pública), la misma de avisos.html
const AV_TIPOS = {antes: true, res: true, resumen: true, series: true, semana: true, club: true};
const avB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function avActivar() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalada = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if ((ios && !instalada) || !('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) { avAviso('Para recibir avisos hay que instalar la app en la pantalla de inicio.', 'avisos.html', 'Cómo hacerlo'); return null; }
  if (Notification.permission === 'denied') { avAviso('Los avisos están bloqueados para esta web en tu móvil.', 'avisos.html', 'Ver cómo'); return null; }
  try {
    const perm = await Notification.requestPermission();      // se pide al tocar la campanita (iOS lo exige)
    if (perm !== 'granted') { avAviso('No has permitido los avisos.'); return null; }
    const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    return await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: avB64(AV_CLAVE)});
  } catch (x) { avAviso('No se pudieron activar los avisos.', 'avisos.html', 'Probar aquí'); return null; }
}
/* La campanita y la página de avisos comparten lo guardado en este móvil: así la tarjeta «Activar» del Resumen no sigue saliendo a quien ya los tiene */
function avRecordar(id, on) {
  try {
    const L = Object.assign({ids: [], nombres: {}, cats: {}}, JSON.parse(localStorage.getItem('cna_avisos') || '{}')), s = Object.hasOwn(SW, id) ? SW[id] : null;
    L.ids = (L.ids || []).map(String).filter(x => x !== String(id));
    if (on) { L.ids.push(String(id)); if (s) { (L.nombres = L.nombres || {})[id] = String(s.n).split(' ')[0]; (L.cats = L.cats || {})[id] = s.cat || ''; } }
    localStorage.setItem('cna_avisos', JSON.stringify(L));
  } catch (e) { /* sin almacenamiento */ }
}
async function avAlternar(b) {
  let e, nuevo = false;
  if (await avSub()) e = await avEstado(true);
  else if (AV_COLGADO) { avAviso('El móvil no responde a los avisos.', 'avisos.html', 'Reparar'); return; }
  else { b.disabled = true; const sub = await avActivar(); b.disabled = false; if (!sub) return; e = AV_ESTADO = {t: Date.now(), sub, est: null}; nuevo = true; }
  const [t, v] = [b.dataset.av.slice(0, 2), b.dataset.av.slice(3)], cid = new URLSearchParams(location.hash.split('?')[1] || '').get('c') || '';
  const est = e.est || {ids: [], cats: [], sr: [], tipos: {}}, ids = [...(est.ids || [])], sr = [...(est.sr || [])], cats = [...(est.cats || [])];
  const k = t === 'sr' ? cid + '|' + v : v, lista = t === 'sr' ? sr : ids, i = lista.indexOf(k), quita = i >= 0;
  if (quita) lista.splice(i, 1); else lista.push(k);
  if (t === 'id' && !quita) { const cat = Object.hasOwn(SW, v) ? SW[v].cat : ''; if (cat && !cats.includes(cat)) cats.push(cat); }
  b.disabled = true;
  try {
    const r = await avLlamar('alta', {sub: e.sub.toJSON(), ids, cats, sr, tipos: Object.keys(est.tipos || {}).length ? est.tipos : AV_TIPOS});
    if (!r.ok) throw new Error(r.error || 'error');
    if (t === 'id') avRecordar(v, !quita);
    AV_ESTADO = null; b.classList.toggle('on', !quita); b.setAttribute('aria-pressed', quita ? 'false' : 'true');
    avAviso((nuevo ? 'Avisos activados. ' : '') + (quita ? 'Aviso quitado.' : t === 'sr' ? 'Te avisaremos cuando termine esta serie.' : 'Te avisaremos de este nadador.'));
  } catch (x) { avAviso('No se pudo guardar. ¿Hay conexión?'); }
  b.disabled = false;
}
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-av]'); if (b) { ev.preventDefault(); ev.stopPropagation(); avAlternar(b); } }, true);
