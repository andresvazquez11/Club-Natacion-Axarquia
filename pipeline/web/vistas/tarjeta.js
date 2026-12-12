/* ── Tarjetas-foto de los avisos y avisos desde el directo ──
   1) Tarjeta de una SERIE terminada o resumen de la JORNADA del club: se dibujan en el móvil (canvas) con los datos del directo y se enseñan como
      imagen para guardarla o compartirla. Se abren al tocar el aviso (club.html#directo?c=ID&tarjeta=s:PRUEBA:SERIE  |  tarjeta=j:AAAA-MM-DD).
   2) Campanita discreta en cada serie (y en la vista de un nadador del club): «avisarme». Guarda la elección en el intermediario (?push=alta). */

const TJ = {ancho: 1080, fondo: ['#0f3a6b', '#071a33'], oro: '#f2c94c', texto: '#ffffff', suave: '#9db6d6', linea: 'rgba(255,255,255,.12)'};
const tjFuente = (peso, px) => `${peso} ${px}px -apple-system, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
const tjCorto = n => { const w = String(n || '').split(/\s+/).filter(Boolean), i = w.findIndex((t, k) => k > 0 && !/^(de|del|la|las|los|y)$/i.test(t)); return i > 0 ? w[0] + ' ' + w[i] : w[0] || ''; };   // nombre + primer apellido (sin partículas)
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
function tjCarrerasDia(c, fecha) {
  const vistos = new Set(), pr = c.lenex.pruebas, esFinal = p => /final/i.test(p.categoria || '');
  return dirCarrerasClub(c).filter(x => x.ok && (x.p.fecha || c.desde) === fecha).filter(x => { const k = [x.f.rfen, x.p.nombre, x.p.sexo, x.f.t].join('|'); if (vistos.has(k)) return false; vistos.add(k); return true; })
    .map(x => { const final = esFinal(x.p), conFinal = !final && pr.some(q => q.nombre === x.p.nombre && q.sexo === x.p.sexo && esFinal(q)), pu = x.f.puesto || 0;
      return Object.assign({}, x, {fase: final ? 'Final' : conFinal ? 'Elim.' : '', pos: conFinal ? 0 : pu, puesto: pu}); })
    .sort((a, b) => tjCorto(a.nom).localeCompare(tjCorto(b.nom)) || (a.p.num - b.p.num));
}
/* Relevos del club ese día (dirCarrerasClub los deja fuera): prueba, puesto en su prueba, tiempo y los cuatro relevistas con su posta */
function tjRelevosDia(c, fecha) {
  const R = [];
  c.lenex.pruebas.forEach(p => { if (!/\dx\d|x\s*\d/i.test(p.nombre) || (p.fecha || c.desde) !== fecha) return;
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
function tjJornada(c, fecha) {
  const R = tjCarrerasDia(c, fecha), rels = tjRelevosDia(c, fecha), nad = new Set(R.map(x => x.f.rfen)).size, pbs = R.filter(x => x.pb).length, pods = R.filter(x => x.pos && x.pos <= 3);
  const medallas = pods.slice().sort((a, b) => a.pos - b.pos || a.p.num - b.p.num), dest = tjDestacados(R, rels), nPodios = pods.length + rels.filter(x => x.puesto && x.puesto <= 3).length;
  const veces = R.reduce((m, x) => (m[x.f.rfen] = (m[x.f.rfen] || 0) + 1, m), {});
  const ctx0 = tjLienzo(10).x; ctx0.font = tjFuente(500, 27);
  let nl = 0; dest.forEach(t => { let l = '', n = 1; t.split(' ').forEach(w => { const q = l ? l + ' ' + w : w; if (ctx0.measureText(q).width > 900 && l) { n++; l = w; } else l = q; }); nl += n; });
  const h = R.length > 26 ? 56 : 68, altoMed = medallas.length ? 70 + medallas.length * 64 : 0, altoDest = dest.length ? 70 + nl * 38 + dest.length * 8 : 0;
  const altoRel = rels.length ? 70 + rels.length * 90 + 20 : 0, alto = 430 + altoDest + altoMed + altoRel + 60 + R.length * h + 110, {cv, x} = tjLienzo(alto);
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
  tjTexto(x, '★ mejor marca personal · medalla = podio · aro = top 10 · en pruebas con final, solo cuenta la final', 19, alto - 74, {x: 60, col: TJ.suave, max: 960});
  tjPie(x, alto); return cv;
}

/* Ventana con la tarjeta como imagen (se puede mantener pulsada para guardarla) y botón de compartir/guardar */
function tarjetaAbrir(c, spec) {
  if (!c || !c.lenex || typeof abrirVentana !== 'function') return false;
  const m = /^([sj]):(.+)$/.exec(spec || ''); if (!m) return false;
  let cv, nombre = 'cna-resultados';
  if (m[1] === 's') {
    const [pid, n] = [m[2].replace(/:\d+$/, ''), Number((/:(\d+)$/.exec(m[2]) || [])[1])], p = c.lenex.pruebas.find(q => String(q.id || q.num) === pid);
    if (!p || !n) return false; cv = tjSerie(c, p, n); nombre = `cna-${p.nombre.replace(/\W+/g, '-')}-serie-${n}`;
  } else { if (!/^\d{4}-\d{2}-\d{2}$/.test(m[2])) return false; cv = tjJornada(c, m[2]); nombre = `cna-resumen-${m[2]}`; }
  const url = cv.toDataURL('image/png');
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `<button class="close" onclick="closeEvo()">Cerrar ✕</button><h1 style="font-size:1.2rem;font-weight:900">${m[1] === 's' ? 'Serie terminada' : 'Resumen de la jornada'}</h1>
      <img src="${url}" alt="Tarjeta de resultados" style="width:100%;height:auto;border-radius:12px;margin:10px 0;display:block">
      <div class="fam-botones"><button type="button" class="btn" data-tj-comp>Compartir o guardar</button></div>
      <p class="tiny muted">También puedes mantener pulsada la imagen para guardarla.</p>`;
    box.querySelector('[data-tj-comp]').onclick = () => cv.toBlob(async b => {
      const f = new File([b], nombre + '.png', {type: 'image/png'});
      try { if (navigator.canShare && navigator.canShare({files: [f]})) { await navigator.share({files: [f], title: 'C.N. Axarquía'}); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      const a = document.createElement('a'); a.href = url; a.download = nombre + '.png'; a.click();
    }, 'image/png');
    abrirModal();
  });
  return true;
}

/* ── Avisos desde el directo: campanita en cada serie y en el nadador del club ── */
const AV_PROXY = () => (typeof DIR_PROXY === 'string' && DIR_PROXY) || 'https://cna-directo.andrescovidelpi.workers.dev';
const avLlamar = (a, o) => fetch(AV_PROXY() + '/?push=' + a, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(o)}).then(r => r.json());
const avBtn = (clave, texto) => `<button type="button" class="av-b" data-av="${esc(clave)}" aria-pressed="false" aria-label="${esc(texto)}" title="${esc(texto)}">${ico('campana')}</button>`;
let AV_ESTADO = null;
async function avSub() {
  try { if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null; const r = await navigator.serviceWorker.getRegistration(); return r ? await r.pushManager.getSubscription() : null; } catch (e) { return null; }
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
async function avAlternar(b) {
  let e, nuevo = false;
  if (await avSub()) e = await avEstado(true);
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
    AV_ESTADO = null; b.classList.toggle('on', !quita); b.setAttribute('aria-pressed', quita ? 'false' : 'true');
    avAviso((nuevo ? 'Avisos activados. ' : '') + (quita ? 'Aviso quitado.' : t === 'sr' ? 'Te avisaremos cuando termine esta serie.' : 'Te avisaremos de este nadador.'));
  } catch (x) { avAviso('No se pudo guardar. ¿Hay conexión?'); }
  b.disabled = false;
}
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-av]'); if (b) { ev.preventDefault(); ev.stopPropagation(); avAlternar(b); } }, true);
