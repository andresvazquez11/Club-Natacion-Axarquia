/* Vista Familias: página de una prueba, «cómo nadó», próxima competición, compartir un resultado por WhatsApp,
   primera visita y la tarjeta «Tu nadador» de Rankings. Cada bloque responde a una pregunta con una frase y deja el detalle a un toque. */

/* ── Lugar de las competiciones: dato clave para el nadador ──────────────────────────────────────────────
   La RFEN a veces da solo «Provincia» como lugar; el bueno lo tiene la federación (resultados de la competición y carreras guardadas).
   Una sola fuente para toda la web: cualquier sitio con una competición pone <span data-lg="título|desde|hasta"> y se rellena solo. */
let LUG_PROM = null, LUG_LISTA = [];
const lugNorm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const lugGenerico = l => !l || /^provincia$/i.test(String(l).trim());
const lugTitulo = l => /[a-záéíóúñ]/.test(String(l)) ? String(l) : String(l).toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu, (m, b, c) => b + c.toUpperCase());   // «TORRE DEL MAR» → «Torre Del Mar»; si ya viene bien escrito («Torre del Mar (Vélez - Málaga)») no se toca
/* Lugar de una competición del directo: el de sus resultados y, si aún no hay, el de su ficha en la FAN */
const lugarC = c => { const l = (c && c.lenex && c.lenex.lugar) || (c && c.lugar) || ''; return l ? lugTitulo(l) : ''; };
function lugaresCargar() {
  if (!LUG_PROM) LUG_PROM = (async () => {
    const L = [];
    try { if (typeof carIndice === 'function') for (const x of carLista(await carIndice())) if (x[3]) L.push({d1: x[2], d2: x[2], t: x[1], lugar: x[3]}); } catch (e) {}
    try { const d = typeof dirCargar === 'function' ? await dirCargar(false) : null; ((d || {}).competiciones || []).forEach(c => { const lg = (c.lenex && c.lenex.lugar) || c.lugar; if (lg) L.push({d1: c.desde, d2: c.hasta || c.desde, t: c.titulo, lugar: lg}); }); } catch (e) {}
    LUG_LISTA = L; return L;
  })();
  return LUG_PROM;
}
/* Lugar de una competición por su título y sus fechas (±4 días); '' si no se sabe */
function lugarDe(titulo, d1, d2) {
  if (!d1) return '';
  const A = Date.parse(d1), B = Date.parse(d2 || d1), dia = 864e5, t = lugNorm(titulo).slice(0, 10);
  // 1) mismo nombre de competición y fechas parecidas (±4 días); 2) sin nombre que coincida, solo si las fechas encajan exactamente y hay una sola
  let z = LUG_LISTA.find(y => lugNorm(y.t).slice(0, 10) === t && !(Date.parse(y.d2) < A - 4 * dia || Date.parse(y.d1) > B + 4 * dia));
  if (!z) { const C = LUG_LISTA.filter(y => Date.parse(y.d1) <= B && Date.parse(y.d2) >= A); if (C.length === 1) z = C[0]; }
  return z ? lugTitulo(z.lugar) : '';
}
/* Texto que se escribe en el sitio del lugar. Pasa por el lenguaje sencillo («Malaga» → «Málaga») para que coincida con lo que deja
   lenguajeAplicar: si no, los dos se deshacían el cambio uno al otro sin parar y la página se quedaba colgada. */
const lugTexto = (pre, l) => typeof lenguajeTexto === 'function' ? lenguajeTexto(pre + l) : pre + l;
async function lugaresRellenar(raiz) {
  if (!raiz || !raiz.querySelector || !raiz.querySelector('[data-lg]')) return;
  await lugaresCargar();
  raiz.querySelectorAll('[data-lg]').forEach(el => {
    const [t, d1, d2] = el.dataset.lg.split('|'), l = lugarDe(t, d1, d2);
    const t2 = lugTexto(el.dataset.pre || '', l);
    if (l && el.textContent !== t2) el.textContent = t2;   // solo si cambia: el observador de #app vuelve a llamar aquí y no debe entrar en bucle
  });
}
const lugarSpan = (titulo, d1, d2, previo = '', pre = '') => `<span class="fam-lugar" data-pre="${esc(pre)}" data-lg="${esc(String(titulo || '').replace(/\|/g, ' '))}|${esc(d1 || '')}|${esc(d2 || d1 || '')}">${previo ? esc(pre + previo) : ''}</span>`;

const famSeg = cs => secs(cs);                                   // 1.15 → «1.15»
const famEs = n => String(n).replace('.', ',');

/* ── Compartir un resultado (imagen + mensaje para WhatsApp) ──────────────────────────────────────────
   Pensado para quien lo recibe (un familiar que no estaba allí): de quién se trata, en qué competición, dónde y cuándo,
   y de cada prueba el tiempo, en qué serie y calle nadó, cómo le fue frente a su mejor marca y cómo quedó.
   o = {titulo (nadador), comp (competición), donde (lugar · fecha · piscina), resumen (frase), filas: [{l, t, a, b, c, ok}], pie}
   a = serie y calle · b = cómo quedó (puesto oficial, puesto en su serie) · c = cómo le fue frente a su mejor marca.
   Un objeto puede traer armar(): se llama al pulsar, para usar los datos que hayan llegado después de pintar la pantalla. */
const COMPARTIR = new Map();
function compartirReg(o) { const id = 'c' + COMPARTIR.size; COMPARTIR.set(id, o); return id; }
const compartirBtn = (o, txt = 'Compartir en WhatsApp') => `<button type="button" class="btn ghost comp-b" data-comp="${compartirReg(o)}">${ico('enviar')}${esc(txt)}</button>`;
/* El mensaje que acompaña a las imágenes: solo el enlace a la web (todo lo demás va dentro de las imágenes) */
/* Dirección pública de la web: la de donde se abre (así, al poner un dominio propio, todo lo que se comparte apunta ya a él); en local o sin red, la de sitio.json */
const SITIO_URL = (() => { try { const h = location.hostname; if (/^https?:$/.test(location.protocol) && h && !/^(localhost|127\.|\[::1\])/.test(h)) return location.origin + location.pathname.replace(/[^/]*$/, ''); } catch (e) { /* sin location */ } return 'https://andresvazquez11.github.io/Club-Natacion-Axarquia/'; })();
const SITIO_TXT = SITIO_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');
const COMPARTIR_WEB = SITIO_URL + 'club.html';
const compartirTexto = o => o.enlace || COMPARTIR_WEB;
/* Etiqueta redondeada alineada a la derecha (xDer): «Piscina de 25 m», «Carrera 2 de 4»… */
function compartirPildora(x, font, texto, xDer, y, fondo, color) {
  x.font = font; const w = x.measureText(texto).width + 36, X = xDer - w;
  x.fillStyle = fondo; x.beginPath(); x.roundRect ? x.roundRect(X, y - 30, w, 44, 22) : x.rect(X, y - 30, w, 44); x.fill();
  x.fillStyle = color; x.fillText(texto, X + 18, y + 2);
}
function compartirAjuste(x, txt, max) { txt = String(txt || ''); while (txt.length > 1 && x.measureText(txt).width > max) txt = txt.slice(0, -2) + '…'; return txt; }
function compartirLineas(x, txt, max, n) {   // parte un texto en hasta n líneas
  const P = String(txt || '').split(' '), out = []; let l = '';
  P.forEach(w => { if (l && x.measureText(l + ' ' + w).width > max) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; });
  if (l) out.push(l); return out.slice(0, n).map((t, i, a) => i === n - 1 && out.length > n ? compartirAjuste(x, t + '…', max) : t);
}
/* Dibuja la tarjeta (1080 × 1350, formato de estado de WhatsApp) y la devuelve como imagen PNG */
function compartirImagen(o) {
  return new Promise(res => {
    const nF = Math.min((o.filas || []).length, 6), W = 1080;
    const med = document.createElement('canvas').getContext('2d'); med.font = '700 30px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    const parr = o.resumenP && o.resumenP.length ? o.resumenP : (o.resumen ? [o.resumen] : []);   // el resumen en párrafos (una frase cada uno) o en un solo texto
    const cm = o.comparacion && o.comparacion.filas && o.comparacion.filas.length ? o.comparacion : null;   // la comparación se dibuja en líneas, una por prueba
    const nR = parr.reduce((a, t) => a + compartirLineas(med, t, W - 112, 9).length, 0) + Math.max(0, parr.length - 1) * 0.3;   // líneas del resumen: la imagen crece lo que haga falta (antes solo 2)
    const H = Math.max(1350, 540 + nF * 206 + ((o.carreras || []).length ? 130 : 0) + 110 + Math.max(0, Math.ceil(nR) - 2) * 40 + (cm ? 40 + cm.filas.length * 64 + (cm.nota ? 34 : 0) : 0)), c = document.createElement('canvas'); c.width = W; c.height = H;   // la altura crece con las pruebas para que quepan todas las líneas
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0e6a8f'); g.addColorStop(1, '#042b45');
    const F = (w, px) => `${w} ${px}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
    const pinta = logo => {
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      // el resumen se distingue de las carreras: banda amarilla arriba y su título
      x.fillStyle = '#ffd400'; x.fillRect(0, 0, W, 176);
      if (logo) x.drawImage(logo, 48, 40, 96, 96);
      x.fillStyle = '#05223b'; x.font = F('800', 28); x.fillText('C.N. AXARQUÍA · NATACIÓN', logo ? 168 : 56, 82);
      x.font = F('800', 52); x.fillText(o.cabecera || 'RESUMEN DE LA COMPETICIÓN', logo ? 168 : 56, 138);
      let y = 250;
      x.fillStyle = '#fff'; x.font = F('800', 68); x.fillText(compartirAjuste(x, o.titulo, W - 112), 56, y); y += 50;
      x.fillStyle = '#eaf6ff'; x.font = F('700', 36);
      compartirLineas(x, o.comp, W - 112, 2).forEach(t => { x.fillText(t, 56, y); y += 44; });
      x.fillStyle = '#b9d9ea'; x.font = F('500', 30); if (o.donde) { x.fillText(compartirAjuste(x, o.donde, W - 112 - (o.piscina ? 290 : 0)), 56, y); if (o.piscina) compartirPildora(x, F('800', 28), `Piscina de ${o.piscina}`, W - 56, y, 'rgba(255,212,0,.2)', '#ffd400'); y += 42; }
      parr.forEach((par, i) => { x.fillStyle = i ? '#eaf6ff' : '#ffd400'; x.font = F(i ? '600' : '800', 30); compartirLineas(x, par, W - 112, 9).forEach(t => { x.fillText(t, 56, y); y += 40; }); y += 12; });   // la primera frase (la jornada) en amarillo, las demás en claro, cada una en su párrafo
      y += 12;
      const filas = (o.filas || []).slice(0, 6), libre = H - 90 - y, gap = 12, uno = filas.length === 1;
      const lin = f => (uno ? [f.a, ...String(f.b || '').split(' · '), f.c] : [f.a, f.b, f.c]).filter(Boolean);
      // cuántas líneas caben en cada tarjeta: primero se quita la última (frente a su mejor), luego la del medio
      let nl = 5; const alto = k => filas.map(f => 80 + Math.min(k, lin(f).length) * 34 + 12);
      while (nl > 0 && alto(nl).reduce((a, b) => a + b, 0) + gap * (filas.length - 1) > libre) nl--;
      filas.forEach((f, i) => {
        const L = lin(f).slice(0, nl), h = uno ? Math.min(libre, 150 + L.length * 52) : 80 + L.length * 34 + 12;
        x.fillStyle = '#f6fafd'; x.beginPath(); x.roundRect ? x.roundRect(56, y, W - 112, h, 24) : x.rect(56, y, W - 112, h); x.fill();
        x.fillStyle = '#0b2a36'; x.font = F('800', uno ? 56 : 40); x.fillText(compartirAjuste(x, f.l, 500), 88, y + (uno ? 82 : 58));
        x.fillStyle = '#05345c'; x.font = F('800', uno ? 120 : 60); x.textAlign = 'right'; x.fillText(f.t, W - 88, y + (uno ? 100 : 64)); x.textAlign = 'left';
        L.forEach((t, k) => { x.fillStyle = t === f.c && f.ok ? '#0a7a43' : '#46636f'; x.font = F('600', uno ? 36 : 29);
          x.fillText(compartirAjuste(x, t, W - 176), 88, y + (uno ? 176 : 100) + k * (uno ? 52 : 34)); });
        y += h + gap;
      });
      if (cm) {   // dato extra, pequeño y al final: una línea por prueba («antes → ahora» y la diferencia en color)
        y += 6; x.fillStyle = '#9fd0ea'; x.font = F('800', 22); x.fillText(cm.titulo.toUpperCase(), 56, y + 18); y += 30;
        cm.filas.forEach(i => {
          x.fillStyle = 'rgba(255,255,255,.10)'; x.beginPath(); x.roundRect ? x.roundRect(56, y, W - 112, 56, 14) : x.rect(56, y, W - 112, 56); x.fill();
          x.fillStyle = '#ffffff'; x.font = F('800', 28); const nom = compartirAjuste(x, i.e, 330); x.fillText(nom, 78, y + 38); const wn = x.measureText(nom).width;
          x.fillStyle = '#b9d9ea'; x.font = F('600', 23); x.fillText(famPiscinaTxt(i.pool), 78 + wn + 12, y + 37);
          const d = `${i.dif < 0 ? '−' : '+'}${famEs(famSeg(Math.abs(i.dif)))} s`;
          x.textAlign = 'right'; x.fillStyle = i.dif < 0 ? '#5ee6a8' : '#ffd400'; x.font = F('800', 28); x.fillText(d, W - 78, y + 38); const wd = x.measureText(d).width;
          x.fillStyle = '#eaf6ff'; x.font = F('600', 26); x.fillText(`${fmt(i.vieja)} → ${fmt(i.nueva)}`, W - 78 - wd - 18, y + 38); x.textAlign = 'left';
          y += 64; });
        if (cm.nota) { x.fillStyle = '#cfe6f3'; x.font = F('600', 24); x.fillText(cm.nota, 56, y + 14); y += 34; }
      }
      const nc = (o.carreras || []).length;   // aviso de lo que viene después
      if (nc && y + 130 < H - 70) { y += 14; x.fillStyle = 'rgba(255,212,0,.16)'; x.beginPath(); x.roundRect ? x.roundRect(56, y, W - 112, 100, 22) : x.rect(56, y, W - 112, 100); x.fill();
        x.fillStyle = '#ffd400'; x.font = F('800', 30); x.fillText(nc === 1 ? 'Sigue la carrera completa' : `Siguen ${nc} imágenes, una por carrera`, 88, y + 44);
        x.fillStyle = '#eaf6ff'; x.font = F('600', 26); x.fillText('con su serie completa, los primeros de la clasificación y cómo le fue', 88, y + 80); }
      x.fillStyle = '#9fc3da'; x.font = F('500', 26); x.fillText(o.pie || SITIO_TXT, 56, H - 50);
      c.toBlob(b => res(b), 'image/png');
    };
    const img = new Image(); img.onload = () => pinta(img); img.onerror = () => pinta(null); img.src = 'logo_cna.png';
  });
}
/* ── Una carrera completa: su serie como en la web de la federación (con los nadadores del club resaltados), los primeros de la
   clasificación y lo que añadimos nosotros (frente a su mejor marca, cómo repartió el esfuerzo, diferencia con el ganador) ── */
const carFilaObj = a => Array.isArray(a) ? {serie: a[0], calle: a[1], n: a[2], club: a[3], nac: a[4], t: a[5], parc: a[6], puesto: a[7], estado: a[8], rfen: a[9], cat: a[11] || '', rt: a[12] == null ? null : a[12]} : a;
const famNombre = n => { const w = String(n || '').trim().split(/\s+/); return w.length > 2 ? `${w[0]} ${w[1]}` : w.join(' '); };   // «Alexis Gonzalez Garcia» → «Alexis Gonzalez»
/* p = prueba {nombre, sexo, filas} (filas como objeto o como fila guardada), f = la fila del nadador, vs = {txt, ok} frente a su mejor marca */
function compartirCarreraDe(p, f, vs) {
  const yo = carFilaObj(f), valid = (p.filas || []).map(carFilaObj).filter(y => y.t && !y.estado), cat = yo.cat || '';
  const esYo = y => y.n === yo.n && y.t === yo.t;
  const serie = yo.serie ? valid.filter(y => y.serie === yo.serie).sort((u, v) => u.t - v.t) : [];
  const clas = valid.filter(y => !cat || y.cat === cat).sort((u, v) => (u.puesto || 999) - (v.puesto || 999) || u.t - v.t);
  // parciales (acumulados) de cada nadador de la serie, como los publica la federación
  const dist0 = parseInt(p.nombre, 10), acuDe = y => y.parc && y.parc.length ? (y.parc[y.parc.length - 1] === y.t ? y.parc : [...y.parc, y.t]) : null;
  const sp0 = y => { const a = acuDe(y); return a && typeof gParcCarrera === 'function' ? gParcCarrera(a, dist0) : null; };
  const mio = sp0(yo), nT = mio ? mio.sp.length : 0;
  const idx = nT >= 2 ? (nT <= 4 ? [...Array(nT - 1).keys()] : [Math.floor(nT / 4) - 1, Math.floor(nT / 2) - 1, Math.floor(3 * nT / 4) - 1]) : [];
  const cols = idx.map(i => `${Math.round((i + 1) * mio.paso)} m`);
  const parcDe = y => { const a = acuDe(y); return a && nT && a.length === nT ? idx.map(i => a[i]) : null; };
  const fila = (y, pos) => ({pos, calle: y.calle, n: y.n, club: typeof carClubCorto === 'function' ? carClubCorto(y.club) : y.club, t: y.t, nuestro: /axarq/i.test(y.club || ''), yo: esYo(y), p: parcDe(y)});
  const series = new Set(valid.map(y => y.serie).filter(Boolean)).size, posSerie = serie.findIndex(esYo) + 1, posClas = clas.findIndex(esYo) + 1;
  const top = clas.slice(0, 3).map((y, i) => fila(y, y.puesto || i + 1)), lineas = [];
  const may = t => String(t || '').replace(/^./, m => m.toUpperCase()), nombre1 = famNombre(yo.n).split(' ')[0];
  if (vs && vs.txt) lineas.push({t: may(vs.txt), ok: !!vs.ok});
  if (posClas) lineas.push({t: `Clasificación oficial: ${yo.puesto || posClas}º de ${clas.length}${cat ? ' (' + cat + ')' : ''}.`});
  if (posClas > 1 && clas[0]) lineas.push({t: `${nombre1} quedó a ${famEs(secs(yo.t - clas[0].t))} s del 1º de la clasificación (${famNombre(clas[0].n)}, ${fmt(clas[0].t)}).`});
  if (posSerie > 1 && serie[0]) lineas.push({t: `La serie la ganó ${famNombre(serie[0].n)} (${fmt(serie[0].t)}).`});
  else if (posSerie === 1 && serie.length > 1) lineas.push({t: 'Ganó su serie.', ok: true});
  const dist = parseInt(p.nombre, 10), acu = yo.parc && yo.parc.length ? (yo.parc[yo.parc.length - 1] === yo.t ? yo.parc : [...yo.parc, yo.t]) : null;
  const sp = acu && typeof gParcCarrera === 'function' ? gParcCarrera(acu, dist) : null, ft = sp ? famFraseTramos(sp.sp) : null;
  if (ft) lineas.push({t: ft.texto});
  // parciales de la carrera del nadador (cada tramo o, si son muchos, cada varios tramos) frente a los del ganador de su serie
  let parc = null;
  if (mio && nT >= 2) {
    const g = Math.ceil(nT / 8), gan = posSerie > 1 && serie[0] ? sp0(serie[0]) : null, acu = acuDe(yo), filasP = [];
    for (let k = 0; k * g < nT; k++) { const e = Math.min((k + 1) * g, nT) - 1, ini = k * g, suma = (sp, a, b) => sp.slice(a, b + 1).reduce((u, v) => u + v, 0);
      filasP.push({m: Math.round((e + 1) * mio.paso), acu: acu[e], tramo: suma(mio.sp, ini, e), gan: gan && gan.sp.length === nT ? suma(gan.sp, ini, e) : null}); }
    parc = {filas: filasP, tieneGan: filasP.some(f => f.gan), cada: Math.round(g * mio.paso)};
  }
  return {l: `${p.nombre} ${p.sexo === 'F' ? 'femenino' : p.sexo === 'M' ? 'masculino' : ''}`.trim(), t: fmt(yo.t), serie: yo.serie, series, calle: yo.calle, posSerie, de: clas.length, posClas: yo.puesto || posClas, cat,
    tabla: serie.map((y, i) => fila(y, i + 1)), cols, parc, top, lineas, sp: sp ? sp.sp : null, paso: sp ? sp.paso : 0, ok: !!(vs && vs.ok)};
}
/* Imagen de una carrera completa (anchura 1080, altura según las filas).
   Fondo azul solo en la cabecera; cada bloque es un panel claro con su franja de color para que se vea dónde empieza y acaba cada cosa:
   su serie (azul), los primeros (dorado), parciales (verde azulado) y cómo le fue (pizarra). */
function compartirImagenCarrera(o, r, num, total) {
  return new Promise(res => {
    const W = 1080, F = (w, px) => `${w} ${px}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
    const TINTA = '#0b2a36', SUAVE = '#46636f', ZEBRA = '#eaf3f9', MIO = '#ffe58a';
    const dibuja = (x, logo) => {
      const rect = (X, Y, w, h, col, rad = 20) => { x.fillStyle = col; x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, rad) : x.rect(X, Y, w, h); x.fill(); };
      let y = 0;
      if (logo) x.drawImage(logo, 56, 44, 96, 96);
      x.fillStyle = '#ffd400'; x.font = F('800', 30); x.fillText('C.N. AXARQUÍA · NATACIÓN', logo ? 176 : 56, 88);
      x.fillStyle = '#cfe6f5'; x.font = F('600', 26); x.fillText('Resultado de competición', logo ? 176 : 56, 126);
      y = 210; x.fillStyle = '#fff'; x.font = F('800', 64); x.fillText(compartirAjuste(x, o.titulo, W - 112), 56, y); y += 48;
      const comp = r.comp || o.comp, donde = r.donde || o.donde, pisc = r.piscina || o.piscina;   // en el resumen de la temporada cada carrera lleva su propia competición
      x.fillStyle = '#eaf6ff'; x.font = F('700', 34); compartirLineas(x, comp, W - 112, 2).forEach(t => { x.fillText(t, 56, y); y += 42; });
      x.fillStyle = '#9fc3da'; x.font = F('500', 28); if (donde) { x.fillText(compartirAjuste(x, donde, W - 112 - (pisc ? 290 : 0)), 56, y); if (pisc) compartirPildora(x, F('800', 26), `Piscina de ${pisc}`, W - 56, y, 'rgba(255,212,0,.2)', '#ffd400'); y += 30; }
      if (num && total > 1) compartirPildora(x, F('800', 28), `CARRERA ${num} DE ${total}`, W - 56, 96, '#ffd400', '#05223b');
      y += 26;
      // la carrera: prueba, serie y calle, tiempo grande (tarjeta oscura: es lo principal)
      rect(56, y, W - 112, 196, '#052a49');
      x.fillStyle = '#fff'; x.font = F('800', 50); x.fillText(compartirAjuste(x, r.l, 520), 88, y + 66);
      x.fillStyle = '#cfe6f5'; x.font = F('600', 30); x.fillText(`${r.serie ? `Serie ${r.serie}${r.series ? ' de ' + r.series : ''}` : ''}${r.calle ? ' · calle ' + r.calle : ''}`.replace(/^ · /, ''), 88, y + 112);
      x.fillStyle = '#ffd400'; x.font = F('800', 100); x.textAlign = 'right'; x.fillText(r.t, W - 88, y + 100); x.textAlign = 'left';
      x.fillStyle = '#eaf6ff'; x.font = F('700', 30); x.fillText([r.posClas ? `${r.posClas}º de ${r.de}${r.cat ? ' · ' + r.cat : ''}` : '', r.posSerie ? `${r.posSerie}º de ${r.tabla.length} en su serie` : ''].filter(Boolean).join('   ·   '), 88, y + 164);
      y += 196 + 30;
      // un panel: franja de color con el título y, debajo, el contenido sobre fondo claro (cuerpo(Y) dibuja y devuelve la altura que ocupa)
      const panel = (titulo, color, textoTitulo, cuerpo) => {
        const alto = cuerpo(0, true), total = 58 + alto + 18;
        rect(56, y, W - 112, total, '#f6fafd');
        x.save(); x.beginPath(); x.roundRect ? x.roundRect(56, y, W - 112, 58, [20, 20, 0, 0]) : x.rect(56, y, W - 112, 58); x.clip(); x.fillStyle = color; x.fillRect(56, y, W - 112, 58); x.restore();
        x.fillStyle = textoTitulo; x.font = F('800', 25); x.fillText(titulo.toUpperCase(), 80, y + 38);
        cuerpo(y + 58, false); y += total + 26;
      };
      const nc = r.cols ? r.cols.length : 0, cx = k => 650 + k * 120;
      // ── su serie
      if (r.tabla.length) panel(`Su serie${r.series ? ` · ${r.serie} de ${r.series}` : ''}`, '#0b4f86', '#fff', (Y, medir) => {
        const rowH = nc ? 74 : 56; let h = nc ? 42 : 12;
        if (!medir) { if (nc) { x.fillStyle = SUAVE; x.font = F('700', 22); x.textAlign = 'right'; r.cols.forEach((t, k) => x.fillText(t, cx(k), Y + 30)); x.fillText('FINAL', W - 80, Y + 30); x.textAlign = 'left'; x.fillStyle = SUAVE; x.fillText('PUESTO · CALLE · NADADOR', 80, Y + 30); } }
        r.tabla.forEach((f, i) => { const y0 = Y + h;
          if (!medir) { if (f.yo) rect(66, y0, W - 132, rowH, MIO, 12); else if (i % 2) rect(66, y0, W - 132, rowH, ZEBRA, 12);
            const base = nc ? 32 : 38; x.fillStyle = f.yo || f.nuestro ? '#05345c' : TINTA; x.font = F(f.yo || f.nuestro ? '800' : '600', 30);
            x.fillText(`${f.pos}º`, 84, y0 + base); x.fillText(String(f.calle || ''), 160, y0 + base); x.fillText(compartirAjuste(x, famNombre(f.n), nc ? 300 : 380), 214, y0 + base);
            x.font = F('600', 23); x.fillStyle = f.nuestro ? '#8a5d00' : SUAVE;
            if (nc) x.fillText(compartirAjuste(x, f.club + (f.nuestro ? ' · del club' : ''), 300), 214, y0 + 62); else x.fillText(compartirAjuste(x, f.club, 240), 640, y0 + base);
            if (nc) { x.font = F('600', 26); x.fillStyle = TINTA; x.textAlign = 'right'; for (let k = 0; k < nc; k++) x.fillText(f.p && f.p[k] ? fmt(f.p[k]) : '—', cx(k), y0 + base); x.textAlign = 'left'; }
            x.fillStyle = TINTA; x.font = F('800', 30); x.textAlign = 'right'; x.fillText(fmt(f.t), W - 80, y0 + base); x.textAlign = 'left'; }
          h += rowH + 4; });
        return h + 6; });
      // ── los primeros de la clasificación
      if (r.top.length) panel(`Los primeros de la clasificación${r.cat ? ' · ' + r.cat : ''}`, '#e3b100', '#2a2000', (Y, medir) => {
        const rowH = 58, medalla = ['#e3b100', '#aab6c1', '#c98a52'], filas = r.top.slice(), yo = r.posClas > 3 ? (r.tabla.find(f => f.yo) || null) : null;
        let h = 12; const dib = (f, esYo, pos) => { const y0 = Y + h;
          if (!medir) { if (esYo) rect(66, y0, W - 132, rowH, MIO, 12); else if (pos % 2 === 0) rect(66, y0, W - 132, rowH, ZEBRA, 12);
            if (pos <= 3 && !esYo) { x.fillStyle = medalla[pos - 1]; x.beginPath(); x.arc(106, y0 + 29, 21, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = F('800', 25); x.textAlign = 'center'; x.fillText(String(pos), 106, y0 + 38); x.textAlign = 'left'; }
            else { x.fillStyle = TINTA; x.font = F('800', 28); x.fillText(`${f.pos}º`, 84, y0 + 38); }
            x.fillStyle = f.nuestro || esYo ? '#05345c' : TINTA; x.font = F(f.nuestro || esYo ? '800' : '600', 30); x.fillText(compartirAjuste(x, famNombre(f.n), 360), 150, y0 + 38);
            x.font = F('600', 24); x.fillStyle = f.nuestro ? '#8a5d00' : SUAVE; x.fillText(compartirAjuste(x, f.club, 230), 540, y0 + 38);
            x.fillStyle = TINTA; x.font = F('800', 30); x.textAlign = 'right'; x.fillText(fmt(f.t), W - 80, y0 + 38); x.textAlign = 'left'; }
          h += rowH + 4; };
        filas.forEach((f, i) => dib(f, false, i + 1));
        if (yo) { if (!medir) { x.fillStyle = SUAVE; x.font = F('700', 26); x.fillText('· · ·', 100, Y + h + 22); } h += 30; dib(Object.assign({}, yo, {pos: r.posClas}), true, 99); }
        return h + 6; });
      // ── parciales con números
      if (r.parc) panel(`Parciales de ${famNombre(o.titulo).split(' ')[0]}${r.parc.cada ? ' · cada ' + r.parc.cada + ' m' : ''}`, '#0f8a78', '#fff', (Y, medir) => {
        const rowH = 50, G = r.parc.tieneGan, mn = Math.min(...r.parc.filas.map(f => f.tramo)), mx = Math.max(...r.parc.filas.map(f => f.tramo)); let h = 44;
        if (!medir) { x.fillStyle = SUAVE; x.font = F('700', 22); x.fillText('MARCA', 84, Y + 30); x.textAlign = 'right'; x.fillText('ACUMULADO', 400, Y + 30); x.fillText('TRAMO', 580, Y + 30);
          if (G) { x.fillText('GANADOR', 790, Y + 30); x.fillText('DIFERENCIA', 980, Y + 30); } x.textAlign = 'left'; }
        r.parc.filas.forEach((f, k) => { const y0 = Y + h;
          if (!medir) { if (k % 2 === 0) rect(66, y0, W - 132, rowH, ZEBRA, 10);
            x.fillStyle = TINTA; x.font = F('800', 28); x.fillText(`${f.m} m`, 84, y0 + 34); x.font = F('600', 28); x.textAlign = 'right'; x.fillText(fmt(f.acu), 400, y0 + 34);
            x.fillStyle = f.tramo === mn && mn !== mx ? '#0a7a43' : f.tramo === mx && mn !== mx ? '#b07800' : TINTA; x.font = F('800', 28); x.fillText(fmt(f.tramo), 580, y0 + 34);
            if (G && f.gan) { x.fillStyle = SUAVE; x.font = F('600', 28); x.fillText(fmt(f.gan), 790, y0 + 34); const d = f.tramo - f.gan; x.fillStyle = d > 0 ? '#b3261e' : '#0a7a43'; x.font = F('800', 28); x.fillText(`${d > 0 ? '+' : '−'}${famEs(secs(d))}`, 980, y0 + 34); } x.textAlign = 'left'; }
          h += rowH + 2; });
        if (!medir) { x.fillStyle = SUAVE; x.font = F('500', 22); x.fillText('Verde = su tramo más rápido · Ámbar = el más lento · Rojo = pierde ante el ganador', 84, Y + h + 26); }
        return h + 44; });
      // ── cómo le fue
      if (r.lineas.length) panel('Cómo le fue', '#2b4a63', '#fff', (Y, medir) => {
        let h = 18; r.lineas.forEach(l => { x.font = F('600', 29); const L = compartirLineas(x, l.t, W - 200, 3);
          if (!medir) { x.fillStyle = l.ok ? '#0a7a43' : '#2b4a63'; x.beginPath(); x.arc(90, Y + h + 18, 7, 0, 7); x.fill(); x.fillStyle = l.ok ? '#0a7a43' : TINTA; L.forEach((t, i) => x.fillText(t, 116, Y + h + 28 + i * 38)); }
          h += L.length * 38 + 14; });
        return h; });
      x.fillStyle = '#9fc3da'; x.font = F('500', 26); x.fillText(o.pie || SITIO_TXT, 56, y + 22);
      return y + 66;
    };
    const cargar = cb => { const img = new Image(); img.onload = () => cb(img); img.onerror = () => cb(null); img.src = 'logo_cna.png'; };
    cargar(logo => {
      const medir = document.createElement('canvas').getContext('2d'), H = dibuja(medir, null);   // primera pasada: solo para saber la altura
      const c = document.createElement('canvas'); c.width = W; c.height = Math.max(H, 1000);
      const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, '#0b4f86'); g.addColorStop(0.3, '#073a63'); g.addColorStop(1, '#032a4d');
      x.fillStyle = g; x.fillRect(0, 0, W, c.height); dibuja(x, logo); c.toBlob(b => res(b), 'image/png');
    });
  });
}
/* Todas las imágenes de un mensaje: la portada con el resumen y, si hay carreras completas, una imagen por carrera */
async function compartirImagenes(o, portada = (o.carreras || []).length !== 1) {
  if (o.grupos) return compartirImagenesTemporada(o);   // resumen de la temporada: 1 o 2 hojas, no una por carrera
  const C = o.carreras || [], out = [];
  if (portada) out.push(await compartirImagen(o));
  for (let k = 0; k < C.length; k++) out.push(await compartirImagenCarrera(o, C[k], k + 1, C.length));
  return out;
}
function compartirAviso(txt) {
  let a = document.querySelector('.aviso-contador'); if (!a) { a = document.createElement('div'); a.className = 'aviso-contador'; document.body.appendChild(a); }
  a.textContent = txt; clearTimeout(compartirAviso.t); compartirAviso.t = setTimeout(() => a.remove(), 5000);
}
const compartirMovil = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
/* Pulsar «Compartir»: en el móvil abre directamente el menú de compartir con la imagen; en el ordenador, una ventana con la vista previa
   y los pasos que funcionan (abrir WhatsApp con el mensaje, copiar la imagen para pegarla, descargarla). */
async function compartirResultado(o) {
  if (!o) return;
  if (o.preparar) { try { await o.preparar(); } catch (e) { /* se comparte con lo que haya */ } }
  if (o.armar) o = o.armar();
  if ((o.carreras || []).length > 1) return compartirElegir(o);   // varias carreras: primero se elige qué enviar
  return compartirEnviar(o, true);
}
/* Elegir qué enviar: el resumen de la competición y/o cada carrera con su serie completa */
function compartirElegir(o) {
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.2rem;font-weight:900">¿Qué quieres enviar?</h1>
      <p class="small muted" style="margin:2px 0 10px">Marca lo que quieras compartir. Cada carrera se envía como una imagen con su serie completa, los primeros de la clasificación y cómo le fue.</p>
      <div class="comp-elegir">
        <label class="comp-op"><input type="checkbox" data-el="portada" checked><span><b>Resumen de la competición</b><small>${esc(o.resumen || o.comp || '')}</small></span></label>
        ${o.carreras.map((r, k) => `<label class="comp-op"><input type="checkbox" data-el="${k}" checked><span><b>${esc(r.l)}</b><small>${r.comp ? esc(String(r.comp).replace(/\s*\(provisional\)/i, '')) + ' · ' : ''}${esc(r.t)}${r.posClas ? ' · ' + r.posClas + 'º de ' + r.de : ''}${r.serie ? ' · serie ' + r.serie : ''}</small></span></label>`).join('')}
      </div>
      <div class="comp-pasos"><button type="button" class="btn" data-el-ok>${ico('enviar')}Preparar para compartir</button>
        <button type="button" class="ent-x-link" data-el-todas>Marcar / desmarcar todas</button></div>`;
    const marcas = () => [...box.querySelectorAll('[data-el]')];
    box.querySelector('[data-el-todas]').onclick = () => { const alguna = marcas().some(m => m.checked); marcas().forEach(m => { m.checked = !alguna; }); };
    box.querySelector('[data-el-ok]').onclick = () => {
      const portada = box.querySelector('[data-el="portada"]').checked, idx = marcas().filter(m => m.dataset.el !== 'portada' && m.checked).map(m => +m.dataset.el);
      if (!portada && !idx.length) { compartirAviso('Marca al menos una opción.'); return; }
      const carreras = idx.map(k => o.carreras[k]), vistas = new Set(carreras.map(r => r.i));
      compartirEnviar(Object.assign({}, o, {carreras, filas: carreras.length && !portada ? o.filas.filter((f, i) => vistas.has(i)) : o.filas}), portada);
    };
    abrirModal();
  });
}
async function compartirEnviar(o, portada) {
  try {
    const blobs = await compartirImagenes(o, portada), files = blobs.map((b, i) => new File([b], `resultado-cna-${i + 1}.png`, {type: 'image/png'})), texto = compartirTexto(o);
    if (compartirMovil() && navigator.canShare && navigator.canShare({files})) { await navigator.share({files, text: texto}); return; }
    compartirVentana(o, blobs, texto);
  } catch (e) { if (e && e.name !== 'AbortError') compartirAviso('No se pudo preparar la imagen para compartir.'); }
}
function compartirVentana(o, blobs, texto) {
  const urls = blobs.map(b => URL.createObjectURL(b)), puedeCopiar = !!(navigator.clipboard && window.ClipboardItem);
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.2rem;font-weight:900">Compartir por WhatsApp</h1>
      <p class="small muted" style="margin:2px 0 10px">Se comparte ${urls.length === 1 ? 'esta imagen' : `estas ${urls.length} imágenes`} con todos los datos y, en el mensaje, solo el enlace a la web para que quien lo reciba pueda entrar también.</p>
      <div class="comp-prev">${urls.map((u, i) => `<figure><img src="${u}" alt="Imagen ${i + 1} para compartir"><figcaption>
        ${puedeCopiar ? `<button type="button" class="btn ghost" data-comp-copiar="${i}">Copiar imagen ${i + 1}</button>` : ''}<a class="btn ghost" href="${u}" download="resultado-cna-${i + 1}.png">Descargar ${i + 1}</a></figcaption></figure>`).join('')}</div>
      <div class="comp-pasos">
        <a class="btn" href="https://wa.me/?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener">${ico('enviar')}Abrir WhatsApp con el enlace</a>
        <button type="button" class="btn ghost" data-comp-copiar-texto>Copiar el enlace</button>
        <p class="tiny muted" style="margin:0">En el ordenador WhatsApp Web no deja adjuntar solo: copia o descarga cada imagen y pégala en el chat (Ctrl+V).</p>
      </div>
      <details class="dir-mas"><summary>Ver el enlace que se envía</summary><pre class="comp-texto">${esc(texto)}</pre></details>`;
    box.querySelectorAll('[data-comp-copiar]').forEach(cp => cp.onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({'image/png': blobs[+cp.dataset.compCopiar]})]); compartirAviso('Imagen copiada: pégala en el chat de WhatsApp con Ctrl+V.'); } catch (e) { compartirAviso('No se pudo copiar: descárgala y adjúntala.'); } });
    const ct = box.querySelector('[data-comp-copiar-texto]');
    if (ct) ct.onclick = async () => { try { await navigator.clipboard.writeText(texto); compartirAviso('Enlace copiado.'); } catch (e) { compartirAviso('No se pudo copiar el enlace.'); } };
    abrirModal();
  });
}

/* Tarjeta «Avisos en el móvil» en el Resumen de MI nadador (o de los de la familia): lleva a la página donde se activan los avisos de ese nadador
   y, una vez activados, avisa de que lo están. Las elecciones se guardan en este móvil (cna_avisos) y en el intermediario (solo la dirección anónima). */
/* Sin activar: tarjeta compacta (una línea y el botón) arriba del Resumen. Activados: una línea mínima al final del Resumen. */
/* Sin el permiso del móvil no puede llegar ningún aviso: abrir la página de avisos y salir sin activarlos ya deja al nadador apuntado en cna_avisos,
   así que eso solo no basta para darlos por activados (la tarjeta dejaba de salir a quien no los tenía). */
const avisosPermiso = () => typeof Notification !== 'undefined' && Notification.permission === 'granted';
function avisosEstado(s) {
  const mio = (BEN && String(BEN.id) === String(s.id)) || (typeof familiaIds === 'function' && familiaIds().includes(String(s.id)));
  if (!mio) return null;
  let L = {ids: []}; try { L = JSON.parse(localStorage.getItem('cna_avisos')) || L; } catch (e) { /* sin almacenamiento */ }
  const nombre = String(s.n).split(' ')[0];
  return {nombre, href: `avisos.html?n=${encodeURIComponent(s.id)}:${encodeURIComponent(nombre)}:${encodeURIComponent(s.cat || '')}`, on: (L.ids || []).includes(String(s.id)) && avisosPermiso()};
}
function avisosCardHTML(s) {      // arriba: solo si aún no los ha activado
  const e = avisosEstado(s); if (!e || e.on) return '';
  const app = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);      // ya instalada: sobra explicar cómo instalarla
  return `<div class="card avisos-card"><div class="avisos-l">${ico('campana')}<span><b>Recibe un aviso cuando nade ${esc(e.nombre)}</b><small>Con su resultado y el resumen de la jornada.${app ? '' : ' Antes hay que instalar la web en el móvil: <a href="#ayuda">cómo se hace</a>.'}</small></span><a class="btn" href="${e.href}">Activar</a></div></div>`;
}
function avisosPieHTML(s) {      // abajo: una línea mínima cuando ya están activados
  const e = avisosEstado(s); if (!e || !e.on) return '';
  return `<p class="avisos-min">${ico('campana')}Avisos activados para ${esc(e.nombre)} · <a href="${e.href}">Gestionar</a></p>`;
}

/* ── Frases ── */
/* «4 pruebas, ninguna mejor marca esta vez, a entre 0,9 y 2,9 s de sus mejores.» */
function famFraseJornada(c) {
  const F = c.filas, n = F.length, pb = F.filter(f => f.pb), otras = F.filter(f => !f.pb && !f.primera && f.dif > 0).map(f => f.dif);
  const pr = `${n} prueba${n === 1 ? '' : 's'}`;
  const prim = F.filter(f => f.primera).length;
  const mejores = pb.length ? `${pb.length} mejor${pb.length === 1 ? '' : 'es'} marca${pb.length === 1 ? '' : 's'}` : prim === n ? (n === 1 ? 'primera marca disponible en esa prueba y piscina' : 'sin marca previa en esa piscina') : prim ? `${prim} sin referencia previa en esa piscina, ninguna mejor marca` : 'ninguna mejor marca esta vez';
  let resto = '';
  if (otras.length) { const a = Math.min(...otras), b = Math.max(...otras); resto = otras.length === 1 ? `, a ${famEs(famSeg(a))} s de su mejor` : `${pb.length ? ' y las demás' : ','} a entre ${famEs(famSeg(a))} y ${famEs(famSeg(b))} s de sus mejores`; }
  return `${pr}, ${mejores}${resto}.`;
}
/* Resumen cálido para la familia de cómo le fue en una competición, pensado para lo que ven las familias: qué ha pasado hoy,
   qué es lo mejor y cómo va la temporada frente a la pasada. Solo usa datos que ya tenemos (marcas, estrenos, puestos). Sin pronombres:
   «su», el nombre y frases neutras. Devuelve una lista de frases (texto plano). */
function famListado(L) { return L.length < 2 ? (L[0] || '') : L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1]; }
function famContextoTemporada(s) {
  // mejores marcas de esta temporada (misma prueba y piscina) y comparación con la mejor de la temporada pasada
  let mejoras = 0; const pruebasMej = new Set(); const items = [];   // items: cada prueba y piscina con marca de esta temporada y de la pasada
  (s.ev || []).forEach(e => {
    const hs = (e.h || []).filter(x => !x[8] && x[1] > 0).sort((a, b) => a[0] < b[0] ? -1 : 1), mejor = {};
    hs.forEach(x => { if (mejor[x[2]] !== undefined && x[1] < mejor[x[2]] && x[0] >= SEASON_NEW) { mejoras++; pruebasMej.add(e.e); } if (mejor[x[2]] === undefined || x[1] < mejor[x[2]]) mejor[x[2]] = x[1]; });
    ['25m', '50m'].forEach(pl => {
      const nueva = hs.filter(x => x[2] === pl && x[0] >= SEASON_NEW).map(x => x[1]), vieja = hs.filter(x => x[2] === pl && x[0] < SEASON_NEW).map(x => x[1]);
      if (nueva.length && vieja.length) { const a = Math.min(...nueva), b = Math.min(...vieja); items.push({e: e.e, pool: pl, nueva: a, vieja: b, dif: a - b}); }
    });
  });
  return {mejoras, pruebasMej: pruebasMej.size, items};
}
/* «en la categoría Infantil» / «entre los nacidos en 2014»: contra quién es un puesto (ver puestoGrupo) */
function famQuien(s, fecha) {
  const g = puestoGrupo(s.g, s.y, s.cat, fecha);
  return /^en /.test(g) ? 'en la categoría ' + g.slice(3) : 'entre los ' + (s.g === 'F' ? 'nacidas' : 'nacidos') + ' en ' + s.y;
}
function famResumenCalido(s, c, sinComparacion) {
  const nombre = String(s.n).split(' ')[0], F = c.filas || [], n = F.length; if (!n) return [];
  // «estreno» solo si no hay NINGUNA marca anterior en esa prueba (en ninguna piscina); si la nadó antes en la otra piscina, es su primera marca en esta
  const hayAntes = f => ((s.ev || []).find(e => e.e === f.e) || {h: []}).h.some(x => !x[8] && x[0] < f.fecha);
  const pb = F.filter(f => f.pb), prim = F.filter(f => f.primera && !hayAntes(f)), otraPisc = F.filter(f => f.primera && hayAntes(f)), resto = F.filter(f => !f.pb && !f.primera);
  const L = [], ord = f => `${f.puesto}º de ${f.de}`;
  // 1) cómo fue la jornada
  if (pb.length === n) L.push(n === 1 ? `¡Gran jornada de ${nombre}! Mejoró su mejor marca en ${pb[0].e}.` : `¡Jornada redonda de ${nombre}! Mejoró su mejor marca en las ${n} pruebas.`);
  else if (pb.length) L.push(`¡Buena jornada de ${nombre}! Mejoró su mejor marca en ${pb.length} de ${n} pruebas.`);
  else if (prim.length === n && !otraPisc.length) L.push(`${nombre} estrenó ${famListado(prim.map(f => f.e))} en competición: ya hay una primera marca de referencia para ir mejorando.`);
  else if (prim.length) L.push(`${nombre} nadó ${n} prueba${n === 1 ? '' : 's'}, con ${famListado(prim.map(f => f.e))} sin referencia previa en esa piscina.`);
  else if (otraPisc.length === n) L.push(`${nombre} nadó ${famListado(otraPisc.map(f => f.e))} en piscina de ${otraPisc[0].pool.replace('m', ' m')}: primera marca ahí para ir mejorando.`);
  else {
    const cerca = resto.filter(f => f.dif > 0).sort((a, b) => a.dif - b.dif)[0];
    L.push(`Jornada de rodaje para ${nombre}: ${n} prueba${n === 1 ? '' : 's'} nadada${n === 1 ? '' : 's'}.` + (cerca && cerca.dif < 150 ? ` En ${cerca.e} estuvo a solo ${famEs(famSeg(cerca.dif))} s de su mejor marca.` : ''));
  }
  // 2) lo mejor: la mayor mejora, los estrenos (si hubo mejoras además) y un buen puesto
  const mayor = [...pb].sort((a, b) => (a.dif / a.ant) - (b.dif / b.ant))[0];
  if (mayor) L.push(`Lo mejor: ${mayor.e}, ${fmt(mayor.t)}, ${famEs(famSeg(-mayor.dif))} s menos que su mejor marca anterior.`);
  if (prim.length && pb.length) L.push(`Además, primera referencia disponible en ${famListado(prim.map(f => f.e))}.`);
  const podio = F.filter(f => f.puesto && f.de >= 4 && f.puesto <= 3).sort((a, b) => a.puesto - b.puesto)[0];
  if (podio) L.push(podio.puesto === 1 ? `¡Primer puesto ${famQuien(s, c.fecha)} en ${podio.e}: ${ord(podio)}!` : `Muy buen puesto ${famQuien(s, c.fecha)} en ${podio.e}: ${ord(podio)}.`);
  // 3) cómo va la temporada y frente a la anterior (solo si la competición es de esta temporada)
  if (c.fecha >= SEASON_NEW) {
    const t = famContextoTemporada(s);
    if (t.mejoras > 0) L.push(`En lo que va de temporada suma ${t.mejoras} mejor${t.mejoras === 1 ? '' : 'es'} marca${t.mejoras === 1 ? '' : 's'} personal${t.mejoras === 1 ? '' : 'es'} en ${t.pruebasMej} prueba${t.pruebasMej === 1 ? '' : 's'}.`);
    const cmp = sinComparacion ? null : famComparacionDatos(s, c);
    if (cmp) L.push(famComparacionTexto(cmp));
  }
  if (!pb.length && L.length < 3) L.push('Cada competición suma experiencia: lo importante es seguir sumando.');
  return L;
}
/* Frente a la temporada pasada, con números: primero las pruebas de esta competición; si no hay ninguna comparable, las de toda la temporada.
   → {titulo, filas: [{e, pool, nueva, vieja, dif}], nota} o null (otra temporada o sin marcas de la pasada) */
function famComparacionDatos(s, c) {
  if (!c || !c.fecha || c.fecha < SEASON_NEW) return null;
  const t = famContextoTemporada(s), enComp = new Set((c.filas || []).map(f => f.e)), porMejora = (a, b) => a.dif - b.dif;
  let its = t.items.filter(i => enComp.has(i.e)), deLaComp = true; if (!its.length) { its = t.items; deLaComp = false; }
  if (!its.length) return null;
  const mejoran = its.filter(i => i.dif < 0).sort(porMejora).slice(0, 2);   // como mucho 2: es un dato extra, no puede crecer con la temporada
  if (mejoran.length) return {titulo: deLaComp ? 'Frente a la temporada pasada' : 'Sus mayores mejoras frente a la temporada pasada', filas: mejoran, nota: ''};
  return {titulo: 'Frente a su mejor marca de la temporada pasada', filas: [[...its].sort(porMejora)[0]], nota: 'Queda temporada por delante para alcanzarla.'};
}
const famPiscinaTxt = pool => String(pool || '').replace('m', ' m');
function famComparacionTexto(cm) {
  const pl = famPiscinaTxt;
  if (cm.filas.some(i => i.dif < 0)) return `${cm.titulo}: ${cm.filas.map(i => `${i.e} (${pl(i.pool)}) ${fmt(i.nueva)} en vez de ${fmt(i.vieja)}, −${famEs(famSeg(-i.dif))} s`).join('; ')}.`;
  const i = cm.filas[0]; return `Su mejor ${i.e} (${pl(i.pool)}) de la temporada pasada fue ${fmt(i.vieja)}; esta temporada lleva ${fmt(i.nueva)}, a ${famEs(famSeg(i.dif))} s: queda temporada por delante.`;
}
/* La comparación en líneas (una por prueba): prueba y piscina · tiempo de ahora · «antes» y la diferencia en color */
function famComparacionHTML(cm) {
  if (!cm || !cm.filas.length) return '';
  return `<div class="fam-cmp"><div class="fam-cmp-t">${esc(cm.titulo)}</div>${cm.filas.map(i => `<div class="fam-cmp-f"><span class="fam-cmp-l"><b>${esc(i.e)}</b> <small>${famPiscinaTxt(i.pool)}</small></span>
    <span class="fam-cmp-a">${fmt(i.vieja)} → ${fmt(i.nueva)} <b class="${i.dif < 0 ? 'good' : 'bad'}">${i.dif < 0 ? '−' : '+'}${famEs(famSeg(Math.abs(i.dif)))} s</b></span></div>`).join('')}${cm.nota ? `<p class="fam-cmp-nota">${esc(cm.nota)}</p>` : ''}</div>`;
}
const famCalidoHTML = (s, c) => { const L = famResumenCalido(s, c, true); return L.length ? `<div class="fam-calido">${L.map(x => `<p>${esc(x)}</p>`).join('')}${famComparacionHTML(famComparacionDatos(s, c))}</div>` : ''; };

/* Cómo repartió el esfuerzo: frase a partir de los tiempos por tramo (centésimas) */
function famFraseTramos(sp) {
  if (!sp || sp.length < 3) return null;
  const min = Math.min(...sp), max = Math.max(...sp), ord = n => `${n + 1}.º`, i = sp.indexOf(min), j = sp.indexOf(max);
  let reparto = '';
  if (sp.length % 2 === 0) {
    const a = sp.slice(0, sp.length / 2).reduce((x, y) => x + y, 0), b = sp.slice(sp.length / 2).reduce((x, y) => x + y, 0), d = a - b, tot = a + b;
    reparto = Math.abs(d) / tot < .005 ? 'Repartió el esfuerzo de forma muy pareja.'
      : d < 0 ? `Salió más rápido que llegó: la primera mitad fue ${famEs(famSeg(-d))} s más rápida que la segunda.`
      : `Aceleró al final: la segunda mitad fue ${famEs(famSeg(d))} s más rápida que la primera.`;
  } else reparto = j === sp.length - 1 ? 'Fue bajando el ritmo hacia el final.' : i === sp.length - 1 ? 'Acabó con su tramo más rápido.' : '';
  return {texto: `${reparto} El tramo más rápido fue el ${ord(i)} (${fmt(min)}) y el más lento el ${ord(j)} (${fmt(max)}).`.trim(), i, j};
}



/* ── Próxima competición (arriba del Resumen de la ficha) ──
   Qué día y a qué hora, dónde (con «Cómo llegar»), qué nada su hijo y a qué hora/serie/calle cuando salen las series, los documentos de la
   federación (horario, instrucciones, alojamiento) y «Añadir al calendario». */
/* «Añadir al calendario»: el evento es un archivo real de la web (ics/<id>.ics, lo escribe el proceso del directo). El iPhone solo abre el calendario con un enlace
   a un archivo; los datos metidos en el propio enlace los ignora. */
const dirIcsHref = c => `ics/${Number(c.id)}.ics`;
function dirProximaHTML(d, s) {
  const hoy = dirHoy(), L = (d.competiciones || []).filter(c => (c.estado === 'proxima' || c.estado === 'en_curso') && (c.hasta || c.desde) >= hoy && dirCompDeCat(c, s.cat))
    .sort((a, b) => a.desde.localeCompare(b.desde));
  const c = L[0]; if (!c) return '';
  const suyas = c.lenex ? dirSusPruebas(c, String(s.id)) : [], nombre = esc(String(s.n).split(' ')[0]);
  const lugar = [c.instalacion, lugarC(c) || c.lugar].filter((x, i, A) => x && A.indexOf(x) === i).join(', ');
  const mapa = lugar ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}` : '';
  const docs = (c.docs || []).filter(x => x && dirUrlOk(x.url));
  const prog = suyas.map(x => `<div class="dir-prox-f"><b>${esc(x.p.hora || '--:--')}</b><span>${esc(x.p.nombre)}${dirSuPosta(x.f, String(s.id)) ? ' (relevo)' : ''}${x.posSerie ? ` · serie ${x.posSerie} de ${x.series}` : ''}${x.f && x.f.calle ? ` · calle ${x.f.calle}` : ''}</span></div>`).join('');
  return `<div class="card dir-prox"><div class="h">${ico('carriles')}Próxima competición</div>
    <div class="dir-c-top">${dirFechaTile(c)}<div class="dir-c-tit"><b>${esc(c.titulo)}</b><div class="dir-cats">${dirCatEtiquetas(c.titulo).map(l => `<span class="dir-cat">${esc(l)}</span>`).join('')}<span class="dir-cuando">${esc(ccFalta(c))}</span></div></div></div>
    ${dirDondeCuando(c)}
    ${suyas.length ? `<div class="ent-sel">${nombre} nada ${suyas.length} prueba${suyas.length === 1 ? '' : 's'}</div>${prog}`
      : `<p class="tiny muted" style="margin:8px 0 0">Cuando la federación publique las series verás aquí a qué hora y en qué calle nada ${nombre}. Te avisamos al móvil si activas los avisos.</p>`}
    <div class="dir-prox-acc">${mapa ? `<a class="btn btn-ama" href="${mapa}" target="_blank" rel="noopener">${ico('ubicacion')}Cómo llegar</a>` : ''}<a class="btn btn-ama" href="${dirIcsHref(c)}">${ico('calendario')}Añadir al calendario</a>
      ${suyas.length ? `<a class="btn" href="#directo?c=${Number(c.id)}&n=${Number(s.id)}">Ver sus horas y rivales ›</a>` : ''}</div>
    ${docs.length ? `<details class="dir-mas"><summary>Documentos de la federación (${docs.length})</summary><div class="dir-docs">${docs.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.t)} ›</a>`).join('')}</div></details>` : ''}
    <a class="mas" href="#directo?t=proximas">Ver todas las próximas competiciones ›</a></div>`;
}

/* ── Primera visita ── */
const PRIMERA_LS = 'cna_visto';
function primeraVisitaHTML() {
  try { if (BEN || localStorage.getItem(PRIMERA_LS) === '1') return ''; } catch (e) { if (BEN) return ''; }
  return `<div class="card primera"><div class="h">${ico('nadador')}¿De quién quieres ver las estadísticas?</div>
    <p class="small" style="margin:2px 0 8px">Escribe el nombre y entra en su ficha. Allí puedes marcarlo como «mi nadador» y se abrirá directo la próxima vez.</p>
    ${buscadorHTML('q-primera', 'Nombre de tu nadador…')}
    <details class="como-se-lee"><summary>Cómo se leen los datos</summary>
      <ul><li><b>Tiempo:</b> cuanto más bajo, mejor. Una marca nueva más baja es una mejora.</li>
      <li><b>★</b> marca la mejor marca personal en esa prueba y piscina.</li>
      <li><b>Puesto:</b> «14º de 19» es el puesto oficial de la competición; «5º de 7 en su año» es solo entre los nacidos en su mismo año.</li>
      <li><b>Piscina de 25 o de 50 m:</b> en la de 25 se nada más rápido. Un tiempo con «≈» está pasado de una piscina a otra; el real está siempre al lado.</li></ul></details>
    <button type="button" class="ent-x-link" data-primera-ok>Entendido, no volver a mostrar</button></div>`;
}

/* ── Rankings: «Tu nadador» ── */
function rkTuNadadorHTML(rows, lv, ev, sc) {
  const ids = [BEN, ...familiaIds().map(id => SW[id])].filter((s, i, L) => s && L.findIndex(o => o && o.id === s.id) === i);   // sin repetir (el nadador de la estrella también está en la familia)
  const mios = ids.map(s => { const k = rows.findIndex(x => x[7] && String(x[10]) === String(s.id)); return k < 0 ? null : {s, x: rows[k]}; }).filter(Boolean);
  if (!mios.length) return '';
  return `<div class="card tu-nad"><div class="h">${ico('nadador')}Tu nadador en este ranking</div>${mios.map(({s, x}) =>
    `<button type="button" class="fam-fila fam-b" data-rk-ir="${esc(String(s.id))}"><div class="fam-l"><b>${esc(s.n)}</b><small>${esc(ev)} · ${esc(x[9] || '')}</small></div><div class="fam-r"><b>${x[5]}º</b><small>${fmt(x[3])}</small></div></button>`).join('')}
    <p class="tiny muted" style="margin:6px 0 0">Toca para ir a su línea en la lista.</p></div>`;
}

/* ── Resumen de la temporada ──
   Lo que ha hecho esta temporada (desde el 1 de septiembre): competiciones, carreras, mejores marcas, sus mayores mejoras frente a lo de antes
   de la temporada, podios e insignias. Se ve en una ventana y se comparte como imagen (como el resumen de una competición). */
function famTemporadaDatos(s) {
  const [d, m, y] = String(DATA.fecha || '').split('/'), anio = Number(y) || new Date().getFullYear(), ini = `${Number(m) >= 9 ? anio : anio - 1}-09-01`;
  const nombreTemp = `${ini.slice(0, 4)}-${String(Number(ini.slice(0, 4)) + 1).slice(2)}`;
  const comps = competicionesDe(s).filter(c => c.fecha >= ini), filas = comps.flatMap(c => c.filas);
  const mejoras = [];
  (s.ev || []).forEach(e => {
    const h = (e.h || []).filter(x => !x[8] && x[1] > 0); ['25m', '50m'].forEach(pool => {
      const antes = h.filter(x => x[2] === pool && x[0] < ini), ahora = h.filter(x => x[2] === pool && x[0] >= ini);
      if (!antes.length || !ahora.length) return;
      const a = Math.min(...antes.map(x => x[1])), b = Math.min(...ahora.map(x => x[1]));
      if (b < a) mejoras.push({e: e.e, pool, antes: a, ahora: b, bajada: a - b, rel: (a - b) / a}); }); });
  mejoras.sort((a, b) => b.rel - a.rel);
  const ins = typeof insignias === 'function' ? insignias(s) : [];
  const relevos = (FAM_RELV.get(String(s.id)) || []).filter(R => R.rel.fecha >= ini).length;   // los relevos cuentan como carreras (si ya están cargados)
  return {ini, nombreTemp, comps: comps.length, carreras: (FAM_CARR.get(String(s.id)) ?? filas.length) + relevos, relevos, pbs: filas.filter(f => f.pb).length, primeras: filas.filter(f => f.primera).length,
    podios: filas.filter(f => f.puesto && f.puesto <= 3).length, victorias: filas.filter(f => f.puesto === 1).length, mejoras, insignias: ins.filter(b => b[3]).length, insigniasTotal: ins.length};
}
function famTemporadaFrases(s, T) {
  const nombre = String(s.n).split(' ')[0], plural = (n, u, v) => `${n} ${n === 1 ? u : v}`;
  const F = [`${nombre} ha nadado ${plural(T.carreras, 'carrera', 'carreras')} en ${plural(T.comps, 'competición', 'competiciones')} esta temporada.`];
  if (T.mejoras.length) F.push(`Ha mejorado su marca en ${plural(T.mejoras.length, 'prueba', 'pruebas')}${T.mejoras[0] ? `; la mayor, ${T.mejoras[0].e}: ${famEs(famSeg(T.mejoras[0].bajada))} s menos que antes de la temporada` : ''}.`);
  else if (T.pbs) F.push(`Ha batido ${plural(T.pbs, 'vez', 'veces')} su mejor marca personal.`);
  if (T.podios) F.push(`${plural(T.podios, 'puesto', 'puestos')} de podio en sus competiciones (por categoría desde Infantil; por año de nacimiento de Alevín para abajo)${T.victorias ? `, ${T.victorias} ${T.victorias === 1 ? 'victoria' : 'victorias'}` : ''}.`);
  return F;
}
/* Relevos que ha nadado el nadador (de las competiciones guardadas): [{c: carreras/<id>.json, rel}] */
const FAM_REL = new Map(), FAM_RELV = new Map(), FAM_CARR = new Map();      // FAM_CARR: carreras individuales de esta temporada según su panel (eliminatoria y final del mismo día son dos)
function famCargarRelevos(s) {
  const k = String(s.id); if (FAM_REL.has(k)) return FAM_REL.get(k);
  const pr = (async () => {
    const out = []; if (typeof carIndice !== 'function') return out;
    try { for (const x of carLista(await carIndice())) { const c = await carCompeticion(x[0]); if (!c || !c.relevos) continue;
      c.relevos.forEach(rel => { if (rel.equipos.some(e => (e[4] || []).some(r => String(r[2]) === k))) out.push({c, rel}); }); } } catch (e) { /* sin relevos */ }
    FAM_RELV.set(k, out); return out;
  })();
  FAM_REL.set(k, pr); return pr;
}
/* Los relevos del nadador en una competición (por fecha: la de la competición o sus días) */
const famRelevosEn = (s, c) => (FAM_RELV.get(String(s.id)) || []).filter(R => R.rel.fecha >= c.desde && R.rel.fecha <= c.fecha);
/* Un relevo con el mismo formato que una carrera para la imagen: su equipo, los primeros, su posta y cómo le fue */
function famRelevoCarrera(R, s) {
  const eqs = R.rel.equipos.filter(e => e[1]).slice().sort((a, b) => (a[2] || 999) - (b[2] || 999) || a[1] - b[1]), id = String(s.id);
  const mio = eqs.find(e => (e[4] || []).some(r => String(r[2]) === id)); if (!mio) return null;
  const pos = mio[4].findIndex(r => String(r[2]) === id), leg = mio[4][pos], nombre1 = famNombre(s.n).split(' ')[0];
  const club = e => typeof carClubCorto === 'function' ? carClubCorto(e[0]) : e[0];
  const fila = e => ({pos: e[2] || 0, calle: '', n: club(e), club: '', t: e[1], nuestro: /axarq/i.test(e[0]), yo: e === mio, p: null});
  const serie = mio[7] ? eqs.filter(e => e[7] === mio[7]).sort((a, b) => a[1] - b[1]) : eqs.slice().sort((a, b) => a[1] - b[1]);
  const series = new Set(eqs.map(e => e[7]).filter(Boolean)).size, de = eqs.filter(e => !e[5]).length;
  const delPuesto = eqs.map(e => e[4] && e[4][pos] && e[4][pos][3]).filter(Boolean).sort((a, b) => a - b), kp = leg && leg[3] ? delPuesto.indexOf(leg[3]) + 1 : 0;
  const lineas = [{t: `${nombre1} nadó el tramo ${pos + 1} de ${mio[4].length} del relevo${leg && leg[3] ? ': ' + fmt(leg[3]) : ''}.`}, {t: `Equipo: ${mio[4].map(r => famNombre(r[0]).split(' ')[0]).join(', ')}.`}];
  if (kp) lineas.push({t: `Su posta fue la ${kp}ª más rápida de ${delPuesto.length} en esa posición${kp === 1 ? ' (la mejor)' : ''}.`, ok: kp === 1});
  const sexo = R.rel.sexo === 'F' ? 'femenino' : R.rel.sexo === 'M' ? 'masculino' : 'mixto';
  return {l: `${R.rel.nombre} relevo`, sexoTxt: sexo, t: fmt(mio[1]), serie: mio[7] || 0, series, calle: 0, posSerie: serie.length > 1 ? serie.indexOf(mio) + 1 : 0, de, posClas: mio[2] || eqs.indexOf(mio) + 1, cat: mio[6] || '',
    tabla: serie.map(fila), cols: [], parc: null, top: eqs.slice(0, 3).map(fila), lineas, sp: null, paso: 0, ok: false,
    comp: String(R.c.titulo || '').replace(/\s*\(provisional\)/i, ''), donde: [lugarDe(R.c.titulo, R.c.fecha, R.c.fecha) || (lugGenerico(R.c.lugar) ? '' : lugTitulo(R.c.lugar)), dfmt(R.rel.fecha)].filter(Boolean).join(' · '), piscina: R.c.piscina ? piscinaTxt(R.c.piscina) : '',
    fila: {l: `${R.rel.nombre} relevo`, t: fmt(mio[1]), a: `Relevo · tramo ${pos + 1} de ${mio[4].length}`, b: `${mio[2] || eqs.indexOf(mio) + 1}º de ${de} equipos`, c: leg && leg[3] ? `Su posta: ${fmt(leg[3])}` : '', ok: false}};
}
const famTemporadaCompartir = s => ({preparar: () => Promise.all([famCargarDetalles(s), famCargarRelevos(s)]), armar: () => famTemporadaObj(s)});
function famTemporadaObj(s) {
  const T = famTemporadaDatos(s), F = famTemporadaFrases(s, T), comps = competicionesDe(s).filter(c => c.fecha >= T.ini).reverse();
  // un resumen de verdad: una línea por prueba nadada (tiempo y nota), agrupadas por competición, en 1 o 2 hojas
  const usados = new Set(), grupos = comps.map(c => {
    const filas = c.filas.map(f => { const d = FAM_DET.get(`${f.e}|${f.fecha}|${f.t}`) || {};
      return {l: d.sexo ? `${f.e} ${d.sexo === 'F' ? 'fem.' : d.sexo === 'M' ? 'masc.' : ''}`.trim() : f.e, t: fmt(f.t), pb: !!f.pb,
        n: [d.puesto ? `${d.puesto}º de ${d.de}` : f.puesto ? `${f.puesto}º de ${f.de || '?'} en su año` : '', f.primera ? 'primera vez' : f.pb ? 'mejor marca' : ''].filter(Boolean).join(' · ')}; });
    famRelevosEn(s, c).forEach(R => { usados.add(R); const r = famRelevoCarrera(R, s); if (r) filas.push({l: r.l, t: r.t, pb: false, n: `${r.posClas}º de ${r.de} equipos`}); });
    const O = famCompartir(s, c).armar();
    return {comp: O.comp, donde: O.donde, filas};
  });
  const sueltos = (FAM_RELV.get(String(s.id)) || []).filter(R => !usados.has(R) && R.rel.fecha >= T.ini).map(R => famRelevoCarrera(R, s)).filter(Boolean);
  if (sueltos.length) grupos.push({comp: 'Otros relevos', donde: '', filas: sueltos.map(r => ({l: r.l, t: r.t, pb: false, n: `${r.posClas}º de ${r.de} equipos`}))});
  const general = F.slice(); if (T.mejoras.length > 1) general.push(`Mejores avances: ${T.mejoras.slice(0, 3).map(m => `${m.e} (−${famEs(famSeg(m.bajada))} s)`).join(', ')}.`);
  return {temporada: true, cabecera: 'RESUMEN DE LA TEMPORADA', titulo: s.n, comp: `Temporada ${T.nombreTemp}`, donde: 'C.N. Axarquía · Natación', resumenP: general, carreras: [], filas: [], grupos,
    kpis: [[T.comps, T.comps === 1 ? 'competición' : 'competiciones'], [T.carreras, T.carreras === 1 ? 'carrera' : 'carreras'], [T.pbs + T.primeras, 'marcas nuevas ★'], [T.podios, T.podios === 1 ? 'podio' : 'podios']],
    enlace: `${COMPARTIR_WEB}#nadador/${s.id}/resultados`};
}
/* Resumen de la temporada como imagen: portada con las cifras y el resumen general + una línea por prueba. 1 hoja si caben; si no, 2 (nunca más). */
function compartirImagenesTemporada(o) {
  const W = 1080, F = (w, px) => `${w} ${px}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`, TINTA = '#0b2a36', SUAVE = '#46636f', ZEBRA = '#eaf3f9';
  const filasTotal = o.grupos.reduce((a, g) => a + g.filas.length, 0), cabs = o.grupos.length;
  const med = document.createElement('canvas').getContext('2d'); med.font = F('700', 30);
  const nR = o.resumenP.reduce((a, t) => a + compartirLineas(med, t, W - 112, 9).length, 0);
  const altoCab = 176 + 40 + 56 + 54 + nR * 40 + o.resumenP.length * 12 + 190;      // banda, título, frases y cifras de la primera hoja
  const MAXH = 1900, libre1 = MAXH - altoCab - 70, libre2 = MAXH - 250 - 70;
  // altura de cada fila: la mayor que quepa en las dos hojas (entre 40 y 64 px)
  let rowH = 64; const necesito = h => cabs * 78 + filasTotal * h;
  while (rowH > 40 && necesito(rowH) > libre1 + libre2) rowH -= 4;
  const items = []; o.grupos.forEach(g => { items.push({cab: g}); g.filas.forEach(f => items.push({f})); });
  const hItem = it => it.cab ? 78 : rowH;
  const paginas = [[]]; let usado = 0, cap = libre1;
  items.forEach((it, i) => {
    const h = hItem(it) + (it.cab && items[i + 1] ? hItem(items[i + 1]) : 0);          // una cabecera nunca queda sola al final de una hoja
    if (usado + h > cap && paginas.length < 2) { paginas.push([]); usado = 0; cap = libre2; }
    paginas[paginas.length - 1].push(it); usado += hItem(it);
  });
  const logoP = new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = 'logo_cna.png'; });
  const pinta = (pag, k, n, logo) => new Promise(res => {
    const mide = (x, ctx) => {
      const rect = (X, Y, w, h, col, rad = 18) => { x.fillStyle = col; x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, rad) : x.rect(X, Y, w, h); x.fill(); };
      let y = 0;
      x.fillStyle = '#ffd400'; x.fillRect(0, 0, W, 176); if (logo) x.drawImage(logo, 48, 40, 96, 96);
      x.fillStyle = '#05223b'; x.font = F('800', 28); x.fillText('C.N. AXARQUÍA · NATACIÓN', logo ? 168 : 56, 82); x.font = F('800', 52); x.fillText(o.cabecera, logo ? 168 : 56, 138);
      if (n > 1) compartirPildora(x, F('800', 26), `HOJA ${k + 1} DE ${n}`, W - 56, 60, '#05223b', '#ffd400');
      y = k === 0 ? 250 : 236;
      x.fillStyle = '#fff'; x.font = F('800', k === 0 ? 68 : 52); x.fillText(compartirAjuste(x, o.titulo, W - 112), 56, y); y += k === 0 ? 46 : 14;
      if (k === 0) {
        x.fillStyle = '#eaf6ff'; x.font = F('700', 36); x.fillText(o.comp, 56, y); y += 48;
        o.resumenP.forEach((par, i) => { x.fillStyle = i ? '#eaf6ff' : '#ffd400'; x.font = F(i ? '600' : '800', 30); compartirLineas(x, par, W - 112, 9).forEach(t => { x.fillText(t, 56, y); y += 40; }); y += 12; });
        y += 6; const kw = (W - 112 - 3 * 14) / 4;
        o.kpis.forEach(([v, l], i) => { const X = 56 + i * (kw + 14); rect(X, y, kw, 130, '#f6fafd'); x.fillStyle = '#05345c'; x.font = F('800', 60); x.textAlign = 'center'; x.fillText(String(v), X + kw / 2, y + 66);
          x.fillStyle = SUAVE; x.font = F('700', 23); x.fillText(l, X + kw / 2, y + 106); x.textAlign = 'left'; });
        y += 130 + 30;
      } else y += 20;
      pag.forEach(it => {
        if (it.cab) { x.fillStyle = '#ffd400'; x.font = F('800', 30); x.fillText(compartirAjuste(x, it.cab.comp, W - 112), 56, y + 34);
          x.fillStyle = '#9fc3da'; x.font = F('500', 23); if (it.cab.donde) x.fillText(it.cab.donde, 56, y + 64); y += 78; return; }
        const f = it.f; if ((y / rowH | 0) % 2) rect(56, y, W - 112, rowH - 4, 'rgba(255,255,255,.96)', 12); else rect(56, y, W - 112, rowH - 4, '#eaf3f9', 12);
        x.fillStyle = TINTA; x.font = F('800', rowH > 52 ? 30 : 26); x.fillText(compartirAjuste(x, f.l, 360), 76, y + rowH / 2 + 8);
        x.fillStyle = SUAVE; x.font = F('600', rowH > 52 ? 24 : 21); x.fillText(compartirAjuste(x, f.n, 360), 450, y + rowH / 2 + 8);
        x.fillStyle = f.pb ? '#0a7a43' : '#05345c'; x.font = F('800', rowH > 52 ? 32 : 28); x.textAlign = 'right'; x.fillText(f.t + (f.pb ? ' ★' : ''), W - 76, y + rowH / 2 + 10); x.textAlign = 'left'; y += rowH; });
      y += 24; x.fillStyle = '#9fc3da'; x.font = F('500', 26); x.fillText(SITIO_TXT, 56, y + 10);
      return y + 56;
    };
    const H = Math.max(mide(med, true), 900), c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0e6a8f'); g.addColorStop(1, '#042b45'); x.fillStyle = g; x.fillRect(0, 0, W, H); mide(x, false);
    c.toBlob(b => res(b), 'image/png');
  });
  return logoP.then(async logo => { const out = []; for (let k = 0; k < paginas.length; k++) out.push(await pinta(paginas[k], k, paginas.length, logo)); return out; });
}
function temporadaCardHTML(s) {
  const T = famTemporadaDatos(s); if (!T.carreras) return '';
  if (!FAM_RELV.has(String(s.id))) famCargarRelevos(s).then(() => { if (typeof document !== 'undefined') document.querySelectorAll(`[data-temp-carr="${Number(s.id)}"]`).forEach(e => { e.textContent = famTemporadaDatos(s).carreras; }); });
  const k = (v, l, href, c) => `<a class="kpi kpi-a kc kc-${c}" href="${href}"><b${l === 'carrera' || l === 'carreras' ? ` data-temp-carr="${Number(s.id)}"` : ''}>${v}</b><span>${l} ›</span></a>`;   // tocar una cifra lleva a esos resultados
  return `<div class="card"><div class="h">${ico('tendencia')}Su temporada ${esc(T.nombreTemp)}</div>
    <div class="kpis">${k(T.comps, T.comps === 1 ? 'competición' : 'competiciones', fichaHref(s, 'resultados'), 'a')}${k(T.carreras, T.carreras === 1 ? 'carrera' : 'carreras', fichaHref(s, 'resultados'), 'b')}${k(T.pbs + T.primeras, 'marcas nuevas ★', fichaHref(s, 'marcas'), 'c')}</div>
    <div class="fam-botones"><button type="button" class="btn" data-temporada="${Number(s.id)}">Ver y compartir su temporada ›</button></div></div>`;
}
async function abrirTemporada(s) {
  await famCargarRelevos(s);
  const T = famTemporadaDatos(s), F = famTemporadaFrases(s, T);
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.2rem;font-weight:900">Temporada ${esc(T.nombreTemp)} · ${esc(String(s.n).split(' ')[0])}</h1>
      ${F.map(t => `<p class="small" style="margin:6px 0">${esc(t)}</p>`).join('')}
      <div class="kpis" style="margin:10px 0">${[[T.comps, 'competiciones', 'a'], [T.carreras, 'carreras', 'b'], [T.pbs, 'mejores marcas personales ★', 'c'], [T.podios, 'podios', 'd'], [`${T.insignias}/${T.insigniasTotal}`, 'insignias', 'e']].map(([v, l, c]) => `<div class="kpi kc kc-${c}"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
      <div class="tp-tit tp-tit-c"><b>Sus competiciones</b><small>toca una para ver sus resultados</small></div>
      ${competicionesDe(s).filter(c => c.fecha >= T.ini).map(c => `<button type="button" class="tp-comp" ${cmpAttr(s, c.fecha, c.comp, '')}><div class="fam-l"><b>${esc(String(c.comp || 'Competición').replace(/\s*\(provisional\)/i, ''))}</b><small>${esc(famRango(c))} · ${c.filas.length} ${c.filas.length === 1 ? 'prueba' : 'pruebas'}</small></div><div class="fam-r"><b>›</b></div></button>`).join('')}
      ${T.mejoras.length ? `<div class="tp-tit tp-tit-m"><b>Sus mayores mejoras</b><small>frente a lo que tenía antes de la temporada</small></div>${T.mejoras.slice(0, 6).map(m => `<div class="tp-mej"><div class="fam-l"><b>${esc(m.e)}</b><small>${fmt(m.antes)} → ${fmt(m.ahora)} · piscina de ${esc(m.pool.replace('m', ' m'))}</small></div><div class="fam-r"><b class="good">−${famEs(famSeg(m.bajada))} s</b></div></div>`).join('')}` : ''}
      <div class="fam-botones" style="margin-top:12px">${compartirBtn(famTemporadaCompartir(s), 'Compartir su temporada')}</div>
      <p class="tiny muted" style="margin-top:8px">Cuenta desde el 1 de septiembre. «Mejora» = su mejor marca de la temporada frente a la mejor que tenía antes, en la misma piscina.</p>`;
    abrirModal();
  });
}
