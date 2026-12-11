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

/* Jornada terminada: cada carrera del club de ese día (nadador, prueba, tiempo, puesto y mejor marca ★) y los números del día */
function tjJornada(c, fecha) {
  const R = dirCarrerasClub(c).filter(x => x.ok && (x.p.fecha || c.desde) === fecha).sort((a, b) => corto(a.nom).localeCompare(corto(b.nom)) || (a.p.num - b.p.num));
  const nad = new Set(R.map(x => x.f.rfen)).size, pbs = R.filter(x => x.pb).length, pods = R.filter(x => x.f.puesto && x.f.puesto <= 3).length;
  const nrow = R.length, h = nrow > 26 ? 52 : 68, alto = 430 + nrow * h + 110, {cv, x} = tjLienzo(alto);
  const d = new Date(fecha + 'T12:00:00'), dia = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getDay()];
  tjCabecera(x, c, 'Resumen de la jornada', `${dia} ${d.getDate()}/${d.getMonth() + 1} · nadadores del club`);
  [['Nadadores', nad], ['Carreras', R.length], ['Mejores marcas', pbs], ['Podios', pods]].forEach(([l, v], i) => {
    const cx = 60 + i * 245; x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(cx, 276, 225, 104);
    tjTexto(x, v, 52, 336, {x: cx + 20, peso: 800, col: i === 2 && v ? TJ.oro : TJ.texto}); tjTexto(x, l, 20, 366, {x: cx + 20, col: TJ.suave});
  });
  let y = 420, ult = null;
  R.forEach(r => {
    const nuevo = r.f.rfen !== ult; ult = r.f.rfen;
    x.fillStyle = TJ.linea; x.fillRect(60, y + h - 2, TJ.ancho - 120, 1);
    tjTexto(x, nuevo ? tjCorto(r.nom) : '', h > 60 ? 30 : 26, y + h * .62, {x: 60, peso: 800, max: 330});
    tjTexto(x, r.p.nombre, h > 60 ? 28 : 24, y + h * .62, {x: 410, col: TJ.suave, max: 270});
    tjTexto(x, fmt(r.f.t), h > 60 ? 32 : 28, y + h * .62, {x: 800, alin: 'right', peso: 800, col: r.pb ? TJ.oro : TJ.texto});
    tjTexto(x, (r.pb ? '★ ' : '') + (r.f.puesto ? r.f.puesto + 'º' : ''), h > 60 ? 28 : 24, y + h * .62, {x: 1020, alin: 'right', col: r.pb ? TJ.oro : TJ.suave});
    y += h;
  });
  tjTexto(x, '★ = mejor marca personal en esa piscina', 20, alto - 74, {x: 60, col: TJ.suave});
  tjPie(x, alto); return cv;
}

/* Ventana con la tarjeta como imagen (se puede mantener pulsada para guardarla) y botón de compartir/guardar */
function tarjetaAbrir(c, spec) {
  if (!c || !c.lenex || typeof abrirVentana !== 'function') return;
  const m = /^([sj]):(.+)$/.exec(spec || ''); if (!m) return;
  let cv, nombre = 'cna-resultados';
  if (m[1] === 's') {
    const [pid, n] = [m[2].replace(/:\d+$/, ''), Number((/:(\d+)$/.exec(m[2]) || [])[1])], p = c.lenex.pruebas.find(q => String(q.id || q.num) === pid);
    if (!p || !n) return; cv = tjSerie(c, p, n); nombre = `cna-${p.nombre.replace(/\W+/g, '-')}-serie-${n}`;
  } else { if (!/^\d{4}-\d{2}-\d{2}$/.test(m[2])) return; cv = tjJornada(c, m[2]); nombre = `cna-resumen-${m[2]}`; }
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
function avAviso(txt, enlace) {
  let t = document.getElementById('av-toast'); if (!t) { t = document.createElement('div'); t.id = 'av-toast'; document.body.appendChild(t); }
  t.innerHTML = esc(txt) + (enlace ? ` <a href="${enlace}">Activar avisos</a>` : ''); t.classList.add('on'); clearTimeout(t.__t); t.__t = setTimeout(() => t.classList.remove('on'), enlace ? 7000 : 2800);
}
async function avAlternar(b) {
  const e = await avEstado(true);
  if (!e.sub) { avAviso('Primero activa los avisos en este móvil.', 'avisos.html'); return; }
  const [t, v] = [b.dataset.av.slice(0, 2), b.dataset.av.slice(3)], cid = new URLSearchParams(location.hash.split('?')[1] || '').get('c') || '';
  const est = e.est || {ids: [], cats: [], sr: [], tipos: {}}, ids = [...(est.ids || [])], sr = [...(est.sr || [])], cats = [...(est.cats || [])];
  const k = t === 'sr' ? cid + '|' + v : v, lista = t === 'sr' ? sr : ids, i = lista.indexOf(k), quita = i >= 0;
  if (quita) lista.splice(i, 1); else lista.push(k);
  if (t === 'id' && !quita) { const cat = Object.hasOwn(SW, v) ? SW[v].cat : ''; if (cat && !cats.includes(cat)) cats.push(cat); }
  b.disabled = true;
  try {
    const r = await avLlamar('alta', {sub: e.sub.toJSON(), ids, cats, sr, tipos: est.tipos});
    if (!r.ok) throw new Error(r.error || 'error');
    AV_ESTADO = null; b.classList.toggle('on', !quita); b.setAttribute('aria-pressed', quita ? 'false' : 'true');
    avAviso(quita ? 'Aviso quitado.' : t === 'sr' ? 'Te avisaremos cuando termine esta serie.' : 'Te avisaremos de este nadador.');
  } catch (x) { avAviso('No se pudo guardar. ¿Hay conexión?'); }
  b.disabled = false;
}
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-av]'); if (b) { ev.preventDefault(); ev.stopPropagation(); avAlternar(b); } }, true);
