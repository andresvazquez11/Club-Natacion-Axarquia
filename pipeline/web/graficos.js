/* Gráficos SVG y ventana de evolución */

/* ── Base común de las gráficas (al estilo de los medidores de brazada): aviso al pasar el dedo, ejes, barras de
   parciales, líneas superpuestas, números de cabecera, pestañas, selector ‹ › e interruptores de capas.
   Cualquier elemento con data-tip enseña su aviso al pasar el ratón, al tocarlo o al llegar con el teclado:
   un solo aviso para toda la página y el texto entra con textContent (nunca HTML). La primera línea va en negrita. */
const tipAttr = txt => ` data-tip="${esc(txt)}" tabindex="0" aria-label="${esc(txt.replace(/\n/g, ' · '))}"`;
let G_TIP = null;
function tipMostrar(el) {
  if (!G_TIP) { G_TIP = document.createElement('div'); G_TIP.className = 'ent-tip'; G_TIP.setAttribute('role', 'tooltip'); document.body.appendChild(G_TIP); }
  G_TIP.textContent = '';
  el.dataset.tip.split('\n').forEach((l, i) => { const d = document.createElement(i ? 'div' : 'b'); d.textContent = typeof lenguajeTexto === 'function' ? lenguajeTexto(l) : l; G_TIP.appendChild(d); });
  const r = el.getBoundingClientRect();
  G_TIP.style.display = 'block';
  const w = G_TIP.offsetWidth, arriba = r.top - G_TIP.offsetHeight - 6;
  G_TIP.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  G_TIP.style.top = (arriba > 8 ? arriba : r.bottom + 6) + window.scrollY + 'px';   // si no cabe encima, debajo
}
const tipOcultar = () => { if (G_TIP) G_TIP.style.display = 'none'; };
if (typeof document !== 'undefined' && typeof window.scrollY === 'number') {   // (en los tests no hay página)
  document.addEventListener('pointerover', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) tipMostrar(el); });
  /* Con el dedo, el aviso se queda al levantarlo (si no, desaparece antes de poder leerlo): se cierra al tocar fuera,
     al mover la página o a los 8 segundos. Con ratón se quita al salir, como siempre. */
  let tipReloj = 0;
  document.addEventListener('pointerout', e => { if (e.pointerType !== 'mouse') return; if (e.target.closest && e.target.closest('[data-tip]')) tipOcultar(); });
  document.addEventListener('pointerdown', e => {
    clearTimeout(tipReloj);
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (!el) { tipOcultar(); return; }
    if (e.pointerType !== 'mouse') { tipMostrar(el); tipReloj = setTimeout(tipOcultar, 8000); }
  });
  document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) tipMostrar(el); });
  document.addEventListener('focusout', tipOcultar);
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.ent-graf')) e.preventDefault(); });
  window.addEventListener('scroll', tipOcultar, {passive: true});
  // interruptores de capas (p. ej. «Ver entrenos»): ocultan o enseñan una capa de la gráfica sin volver a dibujarla
  document.addEventListener('change', e => { const i = e.target.closest && e.target.closest('[data-g-capa]');
    if (i) { const g = i.closest('.ent-graf'); if (g) g.classList.toggle('g-sin-' + i.dataset.gCapa, !i.checked); } });
}
/* Glosario: al tocar un «?» (button.glos) sale la explicación junto a él; se cierra al tocar fuera */
if (typeof document !== 'undefined' && typeof window.scrollY === 'number') {
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-glos]'), viejo = document.getElementById('glos-pop');
    if (viejo) viejo.remove();
    if (!b || (viejo && viejo.dataset.k === b.dataset.glos && viejo.dataset.t === String(b.dataset.t || ''))) return;
    e.preventDefault(); e.stopPropagation();
    const [t, d] = GLOSARIO[b.dataset.glos] || []; if (!t) return;
    const pop = document.createElement('div'); pop.id = 'glos-pop'; pop.className = 'ent-tip glos-pop'; pop.setAttribute('role', 'note'); pop.dataset.k = b.dataset.glos; pop.dataset.t = ''; pop._t = Date.now();
    const h = document.createElement('b'); h.textContent = t; const p = document.createElement('div'); p.textContent = d; pop.append(h, p); document.body.appendChild(pop);
    const r = b.getBoundingClientRect(), w = pop.offsetWidth;
    pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    pop.style.top = (r.bottom + window.scrollY + 6) + 'px';
  }, true);
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-glos]')) { e.preventDefault(); e.target.click(); } });
  window.addEventListener('scroll', () => { const v = document.getElementById('glos-pop'); if (v && Date.now() - (v._t || 0) > 500) v.remove(); }, {passive: true});
}
const gMovil = () => typeof window !== 'undefined' && window.innerWidth < 600;
const gSuma = L => L.reduce((a, b) => a + b, 0);
const gMedia = L => gSuma(L) / L.length;
const gDif = d => `${d <= 0 ? '−' : '+'}${tSeg(d)}`;
/* Pruebas de ESTILOS (individual): cada tramo es un estilo, en este orden. 100 m con tramos de 50: «Mariposa + Espalda» y «Braza + Libre». null si no es de estilos */
const G_ESTILOS = ['Mariposa', 'Espalda', 'Braza', 'Libre'];
const G_ESTILO_COL = ['#b48cff', '#5bc0ff', '#5ee6a8', '#ffb27a'];      // mariposa, espalda, braza, libre: el mismo color en todos los gráficos
function gEstiloIdx(ev, i, paso) {
  const m = /^(\d+)\s+Estilos/i.exec(String(ev || '').trim()); if (!m || !paso) return null;
  const D = Number(m[1]), L = D / 4; if (D % paso || !Number.isInteger(L) && L % 1) return null;
  const a = Math.floor(i * paso / L + 1e-9), b = Math.ceil((i + 1) * paso / L - 1e-9) - 1;
  return a >= 0 && b <= 3 && b >= a ? [a, b] : null;
}
function gEstiloTramo(ev, i, paso) { const r = gEstiloIdx(ev, i, paso); return r ? G_ESTILOS.slice(r[0], r[1] + 1).join(' + ') : null; }
/* Tramos seguidos con el mismo estilo → [{txt, i0, i1}] para escribirlo una vez centrado debajo del eje */
function gGruposEstilo(ev, n, paso) {
  const G = []; for (let i = 0; i < n; i++) { const t = gEstiloTramo(ev, i, paso); if (!t) return []; if (G.length && G[G.length - 1].txt === t) G[G.length - 1].i1 = i; else G.push({txt: t, i0: i, i1: i, col: G_ESTILO_COL[gEstiloIdx(ev, i, paso)[0]]}); }
  return G;
}
/* Fondo de color de cada estilo (suave) y su nombre debajo: x0/x1 = borde izquierdo y derecho de cada grupo */
const gBandasEstilo = (GE, x0, x1, yTop, yBot, yTxt) => GE.map(q => `<rect x="${x0(q)}" y="${yTop}" width="${x1(q) - x0(q)}" height="${yBot - yTop}" rx="4" fill="${q.col}" opacity=".045" class="ent-banda-est"/>`).join('')
  + GE.map(q => `<line x1="${x0(q) + 4}" x2="${x1(q) - 4}" y1="${yTxt - 13}" y2="${yTxt - 13}" stroke="${q.col}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`).join('')
  + GE.map(q => `<text x="${(x0(q) + x1(q)) / 2}" y="${yTxt}" text-anchor="middle" class="ent-est" style="fill:${q.col}">${esc(q.txt)}</text>`).join('');
const gTramo = (i, paso = 50, ev = null) => `${i * paso}–${(i + 1) * paso} m${gEstiloTramo(ev, i, paso) ? ' · ' + gEstiloTramo(ev, i, paso) : ''}`;
/* Rejilla y tiempos del eje vertical (centésimas) */
function gEjeY(lo, hi, Y, P, W) {
  let g = '';
  for (let k = 0; k <= 4; k++) { const c = lo + (hi - lo) * k / 4, y = Y(c);
    g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}" class="ent-eje"/><text x="${P.l - 6}" y="${y + 4}" text-anchor="end" class="ent-tx">${fmt(Math.round(c))}</text>`; }
  return g;
}
const gPunto = (x, y, col, tip, cls = '') => `<g class="ent-pt-g ${cls}"${tipAttr(tip)}><circle cx="${x}" cy="${y}" r="14" class="ent-hit"/><circle cx="${x}" cy="${y}" r="4.5" fill="${col}" class="ent-dot"/></g>`;
/* Números de cabecera: [[etiqueta, valor, debajo, clase del valor]] */
const gKpis = L => `<div class="ent-pk">${L.filter(Boolean).map(([k, v, d, c]) => `<div><span>${k}</span><b${c ? ` class="${c}"` : ''}>${v}</b>${d ? `<i>${d}</i>` : ''}</div>`).join('')}</div>`;
/* Pestañas: opts = [[valor, texto]]; los botones llevan data-<attr>="valor" */
const gTabs = (attr, opts, cur) => `<div class="ent-tabs" role="tablist">${opts.map(([v, t]) => `<button role="tab" aria-selected="${v === cur}" class="${v === cur ? 'on' : ''}" data-${attr}="${esc(v)}">${t}</button>`).join('')}</div>`;
/* Selector ‹ 1 2 3 › : items = [[valor, texto, título, apagado]]; attr = atributo de cada botón; las flechas llevan data-paso */
const gNav = (attr, items, cur, etiqueta) => { const i = items.findIndex(x => String(x[0]) === String(cur));
  return `<div class="ent-nav-s" aria-label="${esc(etiqueta || '')}"><button data-paso="-1" aria-label="Anterior"${i > 0 ? '' : ' disabled'}>‹</button>${items.map(([v, t, tit, apag]) =>
    `<button class="${String(v) === String(cur) ? 'on' : ''}${apag ? ' sin' : ''}" data-${attr}="${esc(v)}"${tit ? ` title="${esc(tit)}"` : ''}>${esc(t)}</button>`).join('')}<button data-paso="1" aria-label="Siguiente"${i < items.length - 1 ? '' : ' disabled'}>›</button></div>`; };
const gSwitch = (attrs, on, txt) => `<label class="ent-sw"><input type="checkbox" ${attrs}${on ? ' checked' : ''}>${txt}</label>`;
/* Barras de cada tramo (azul) con, opcionalmente, otra carrera al lado (naranja) y una línea de referencia (amarilla).
   o = {sp: [cs de cada tramo], paso: m de cada tramo, nom, quien, prev: {nom, sp}|null, ref: [cs]|null, refNom, aria} */
function gBarrasParc(o) {
  const sp = o.sp, n = sp.length, paso = o.paso || 50, prev = o.prev, ref = o.ref;
  const movil = gMovil(), W = Math.max(movil ? 400 : 760, n*106+80), GE = gGruposEstilo(o.ev, n, paso), H = (movil ? 250 : 280) + (GE.length ? 16 : 0), P = {l: 50, r: 14, t: 24, b: (prev ? 46 : 30) + (GE.length ? 16 : 0)};
  const vals = [...sp, ...(ref || []), ...(prev ? prev.sp : []), ...(o.rango || [])], mn = Math.min(...vals), mx = Math.max(...vals);
  const lo = Math.max(0, mn - Math.max((mx - mn) * 1.5, 200)), hi = mx + Math.max((mx - mn) * .2, 30);
  const Y = c => P.t + (hi - c) / (hi - lo) * (H - P.t - P.b), base = H - P.b;
  const bw = (W - P.l - P.r) / n, cx = i => P.l + bw * (i + .5), ancho = Math.min(bw * (prev ? .32 : .5), 48);
  const conTexto = true;
  let g = gEjeY(lo, hi, Y, P, W);
  sp.forEach((v, i) => {
    const xc = cx(i), bx = prev ? xc + 1 : xc - ancho / 2;
    const tip = [`${fmt(v)} · ${gTramo(i, paso, o.ev)}`, [o.quien, o.nom].filter(Boolean).join(' · '),
      ...(ref ? [`${o.refNom} ${fmt(Math.round(ref[i]))} (${gDif(v - ref[i])})`] : []),
      ...(prev ? [`${prev.nom}: ${fmt(prev.sp[i])} (${gDif(v - prev.sp[i])})`] : []), `Paso a los ${(i + 1) * paso} m: ${fmt(gSuma(sp.slice(0, i + 1)))}`].join('\n');
    g += `<g class="ent-col-g"${tipAttr(tip)}><rect x="${xc - bw / 2}" y="${P.t}" width="${bw}" height="${base - P.t}" class="ent-col-hit"/>`
      + (prev ? `<rect x="${xc - ancho - 1}" y="${Y(prev.sp[i])}" width="${ancho}" height="${base - Y(prev.sp[i])}" rx="3" class="ent-pb ent-pb-ant" style="animation-delay:${i * 45}ms"/>` : '')
      + `<rect x="${bx}" y="${Y(v)}" width="${ancho}" height="${base - Y(v)}" rx="6" class="ent-pb" style="animation-delay:${i * 45 + 20}ms"/>`
      + (conTexto ? `<text x="${bx + ancho / 2}" y="${Y(v) - 6}" text-anchor="middle" class="ent-etq">${fmt(v)}</text>` : '')
      + (prev && conTexto ? `<text x="${xc - ancho / 2 - 1}" y="${Y(prev.sp[i]) - 6}" text-anchor="middle" class="ent-etq ent-etq-o">${fmt(prev.sp[i])}</text>` : '')
      + `<text x="${xc}" y="${prev ? H - 24 : H - 9}" text-anchor="middle" class="ent-tx">${(i + 1) * paso} m</text>`
      + (prev ? `<text x="${xc}" y="${H - 8}" text-anchor="middle" class="ent-dif ${v <= prev.sp[i] ? 'ok' : 'lento'}">${gDif(v - prev.sp[i]).replace(' s', '')}</text>` : '') + `</g>`;
  });
  if (GE.length) g = gBandasEstilo(GE, q => cx(q.i0) - bw / 2 + 1, q => cx(q.i1) + bw / 2 - 1, P.t - 6, H - 2, prev ? H - 40 : H - 25) + g;
  // Ritmo medio (pruebas de 200 m o más): una raya a lo que tardó de media en cada tramo, para ver quién va por encima y por debajo de su ritmo
  if (n >= 3 && n * paso >= 200) {
    const med = v => v.reduce((x, y) => x + y, 0) / v.length, raya = (v, cls, etq) => `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" class="ent-media ${cls}"/>`
      + `<text x="${cls ? P.l + 4 : W - P.r - 3}" y="${Y(v) + (cls ? 12 : -4)}" text-anchor="${cls ? 'start' : 'end'}" class="ent-media-t ${cls}">${etq}</text>`;
    g += raya(med(sp), '', `Ritmo medio ${fmt(Math.round(med(sp)))}`);
    if (prev && prev.sp.length === n) g += raya(med(prev.sp), 'o', `ritmo ${fmt(Math.round(med(prev.sp)))}`);
  }
  if (ref) g += `<polyline points="${ref.map((v, i) => `${cx(i)},${Y(v)}`).join(' ')}" pathLength="1" class="ent-pl"/>`
    + ref.map((v, i) => `<circle cx="${cx(i)}" cy="${Y(v)}" r="3.5" class="ent-pl-dot"/>`).join('');
  return `<div class="ent-graf"><div class="ent-ref">${esc(o.textoRef || `Tiempo de cada tramo de ${paso} m · más baja = más rápida`)}</div><svg data-tramos-largos="${paso}" data-recorrido="${n}" class="chart ent-chart${prev ? ' con-prev' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || 'Tiempo de cada tramo')}">${g}</svg>
    <div class="ent-leyenda"><span><i class="ent-l-bar" style="background:var(--s1)"></i>${esc(o.nom || '')}</span>${prev ? `<span><i class="ent-l-bar" style="background:var(--s2)"></i>${esc(prev.nom)}</span>` : ''}${ref ? `<span><i class="ent-l-med"></i>${esc(o.refNom)}</span>` : ''}</div></div>`;
}
/* Líneas superpuestas (x = cada tramo, y = su tiempo); la elegida, gruesa y encima.
   L = [{k, nombre, sp, col, on}] (todas con el mismo número de tramos) */
function gConstancia(L, pie, paso = 50, B = null, ev = null) {
  /* B (relevos) = {n: tramos por posta, tit: [{col, nom: [nadador de cada posta]}]}: bandas alternas por posta con el nombre del nadador arriba;
     y cada l.nads[i] = nadador de ese tramo, para el aviso de cada punto */
  const n = L[0].sp.length, movil = gMovil(), W = Math.max(movil ? 400 : 760, n*106+80), GE = gGruposEstilo(ev, n, paso), H = (movil ? 250 : 280 + (B ? 8 : 0)) + (GE.length ? 16 : 0), P = {l: 50, r: 22, t: B ? 18 + 14 * B.tit.length : 16, b: 30 + (GE.length ? 16 : 0)};
  const vals = L.flatMap(l => l.sp), mn = Math.min(...vals), mx = Math.max(...vals), pad = Math.max((mx - mn) * .12, 30), lo = mn - pad, hi = mx + pad;
  const X = i => P.l + 12 + i * (W - P.l - P.r - 24) / Math.max(1, n - 1), Y = c => P.t + (hi - c) / (hi - lo) * (H - P.t - P.b);
  let g = '', pts = '';
  if (B) {   // una banda por posta (alternas), una raya discontinua entre postas y, arriba, quién nada cada una
    const paso_x = (W - P.l - P.r - 24) / Math.max(1, n - 1), np = Math.round(n / B.n);
    for (let k = 0; k < np; k++) {
      const x0 = Math.max(P.l, X(k * B.n) - paso_x / 2), x1 = X((k + 1) * B.n - 1) + paso_x / 2;
      g += `<rect x="${x0}" y="${P.t - 4}" width="${x1 - x0}" height="${H - P.b - P.t + 4}" class="ent-banda${k % 2 ? ' b' : ''}"/>`
        + (k ? `<line x1="${x0}" x2="${x0}" y1="${P.t - 4}" y2="${H - P.b}" class="ent-sep"/>` : '')
        + B.tit.map((t, j) => [...Array(Math.ceil(B.n / 2)).keys()].map(m => `<text x="${X(k * B.n + 2 * m)}" y="${14 + 14 * j}" text-anchor="middle" class="ent-pnom" style="fill:${t.col}">${k + 1}ª · ${esc(t.nom[k] || '')}</text>`).join('')).join('');   // el nombre se repite cada 2 tramos: al deslizar siempre hay uno a la vista
    }
  }
  g += gEjeY(lo, hi, Y, P, W);
  for (let i = 0; i < n; i++) g += `<text x="${X(i)}" y="${H - 9}" text-anchor="middle" class="ent-tx">${(i + 1) * paso} m</text>`;
  if (GE.length) { const paso_ = n > 1 ? X(1) - X(0) : 60; g = gBandasEstilo(GE, q => Math.max(P.l, X(q.i0) - paso_ / 2) + 1, q => Math.min(W - P.r, X(q.i1) + paso_ / 2) - 1, P.t - 6, H - 2, H - 25) + g; }
  [...L].sort((a, b) => a.on - b.on).forEach(l => {
    g += `<polyline points="${l.sp.map((v, i) => `${X(i)},${Y(v)}`).join(' ')}" pathLength="1" stroke="${l.col}" class="ent-cl${l.on ? ' on' : ''}"/>`;
    l.sp.forEach((v, i) => { pts += gPunto(X(i), Y(v), l.col, `${fmt(v)} · ${gTramo(i, paso, ev)}\n${l.nads && l.nads[i] ? `${B ? Math.floor(i / B.n) + 1 + 'ª posta · ' : l.nads.length === n ? i + 1 + 'ª posta · ' : ''}${l.nads[i]}\n` : ''}${l.nombre}${pie ? ' · ' + pie : ''}\nTotal ${fmt(gSuma(l.sp))}`, l.on ? '' : 'ent-pt-tenue'); });
  });
  // los dos que se comparan (etq) llevan su tiempo escrito, pequeño: el más alto arriba del punto y el otro debajo; el resto, al pulsar el punto
  const marcadas = L.filter(l => l.etq);
  if (marcadas.length) for (let i = 0; i < n; i++) [...marcadas].sort((a, b) => b.sp[i] - a.sp[i]).forEach((l, k) => {
    const arriba = k === 0 && marcadas.length > 1 || marcadas.length === 1;
    pts += `<text x="${X(i)}" y="${Y(l.sp[i]) + (arriba ? -8 : 15)}" text-anchor="middle" class="ent-etq-s" style="fill:${l.col}">${fmt(l.sp[i])}</text>`; });
  return `<div class="ent-graf"><div class="ent-ref">Tiempo de cada tramo de ${paso} m · una línea por nadador · más baja = más rápida</div><svg data-tramos-largos="${paso}" data-recorrido="${n}" class="chart ent-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Constancia: tiempo de cada tramo en varias carreras">${g}${pts}</svg></div>`;
}
/* Parciales de una carrera de competición: acumulados (el último = tiempo final) → {sp: cs de cada tramo, paso: m} o null */
function gParcCarrera(acu, dist) {
  if (!Array.isArray(acu) || acu.length < 2 || !dist || dist % acu.length) return null;
  const sp = acu.map((v, i) => v - (i ? acu[i - 1] : 0));
  return sp.every(v => v > 0) ? {sp, paso: dist / acu.length} : null;
}
/* Panel de parciales de un nadador en una prueba: números arriba, pestañas «Cada tramo» / «Constancia» y, abajo,
   el selector de carreras. Sirve para sus carreras de competición y para sus series de entreno.
   C = [{nom, corto (texto de la pastilla), sp, paso, t, kpis: [[…]] extra, alt: {nom, sp} referencia si es su mejor carrera}]
   en orden de fecha; empieza en la última. */
function gParcPanel(host, C, o = {}) {
  if (!host || !C.length) return;
  let i = o.i0 >= 0 ? o.i0 : C.length - 1, vista = 'barras', ant = true;
  const pintar = () => {
    tipOcultar();
    const x = C[i], mismos = C.filter(y => y.sp.length === x.sp.length && y.paso === x.paso);
    const prevC = C.slice(0, i).reverse().find(y => mismos.includes(y));
    const mejorC = mismos.reduce((a, b) => b.t < a.t ? b : a);
    const mejor = Math.min(...x.sp), peor = Math.max(...x.sp);
    // o.resumido (ficha de una carrera): solo lo que se entiende de un vistazo —tiempo, puesto, ritmo y mejor tramo—; peor tramo y caída se quedan para el resto de pantallas
    const kp = gKpis([[o.que || 'Tiempo', fmt(x.t), esc(x.nom)], ['Mejor tramo', fmt(mejor), gTramo(x.sp.indexOf(mejor), x.paso, x.ev)],
      ...(o.resumido ? [] : [['Peor tramo', fmt(peor), gTramo(x.sp.indexOf(peor), x.paso, x.ev)], [`Caída${glos('caida')}`, difH(peor - mejor), 'del mejor al peor tramo']]),
      ...(x.sp.length >= 3 && x.sp.length * x.paso >= 200 ? [['Ritmo medio', fmt(Math.round(x.t / (x.sp.length * x.paso) * 50)), `por 50 m · ${fmt(Math.round(x.t / (x.sp.length * x.paso) * 100))} por 100 m`]] : []), ...(x.kpis || [])]);
    const graf = vista === 'barras'
      ? (prevC ? gSwitch('data-ant', ant, `Ver al lado la anterior (${esc(prevC.corto)})`) : '')
        + gBarrasParc({sp: x.sp, paso: x.paso, ev: x.ev, nom: x.nom, prev: ant && prevC ? {nom: prevC.nom, sp: prevC.sp} : null,
          ref: mejorC !== x ? mejorC.sp : x.alt ? x.alt.sp : null, refNom: mejorC !== x ? `Su mejor (${mejorC.corto})` : x.alt ? x.alt.nom : '', aria: `Tiempo de cada ${x.paso} m`})
      : mismos.length > 1 ? gConstancia(mismos.map((y, j) => ({k: j, nombre: y.nom, sp: y.sp, col: y === x ? 'var(--hl)' : `var(--s${j % 8 + 1})`, on: y === x})), '', x.paso, null, x.ev)
      : '<p class="empty">Con dos carreras iguales se verá si las reparte igual.</p>';
    host.innerHTML = kp + gTabs('gv', [['barras', `Cada ${x.paso} m`], ['constancia', 'Constancia']], vista) + graf
      + `<p class="tiny muted" style="margin-top:4px">${vista === 'barras'
        ? `Cada barra es lo que tardó en ese tramo (más alta = más lenta). ${mejorC !== x ? 'La línea amarilla, su mejor carrera de esta prueba.' : `Esta es su mejor carrera de esta prueba${x.alt ? `; la línea amarilla, ${esc(x.alt.nom.charAt(0).toLowerCase() + x.alt.nom.slice(1))}` : ''}.`} ${o.resumido ? '' : 'El primer tramo lleva la salida. '}Pasa el dedo por una columna para ver los números.`
        : 'Cada línea es una carrera: si van juntas, la reparte igual; si una se abre al final, ahí se cansó.'}</p>`
      + (C.length > 1 ? gNav('gi', C.map((y, j) => [j, y.corto, y.nom]), i, o.etiqueta || 'Carrera') : '');
  };
  host.onclick = e => {
    const b = e.target.closest('[data-gv],[data-gi],[data-paso]'); if (!b || b.disabled) return;
    if (b.dataset.gv) vista = b.dataset.gv;
    else if (b.dataset.gi) i = Number(b.dataset.gi);
    else i = Math.max(0, Math.min(C.length - 1, i + Number(b.dataset.paso)));
    pintar();
  };
  host.onchange = e => { if (e.target.matches('[data-ant]')) { ant = e.target.checked; pintar(); } };
  pintar();
}
/* Minigráfica de tendencia (para las tarjetas de números): vals = [[etiqueta, valor]]; el último punto, resaltado.
   Avisos al pasar el dedo sin foco de teclado: va dentro de botones y los números ya están escritos al lado. */
function gSpark(vals, W = 132, H = 34) {
  const v = vals.map(x => x[1]), mn = Math.min(...v), mx = Math.max(...v), r = (mx - mn) || 1, n = vals.length;
  const X = i => 4 + i * (W - 8) / Math.max(1, n - 1), Y = x => H - 5 - (x - mn) / r * (H - 10);
  return `<svg class="g-spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${v.map((x, i) => `${X(i)},${Y(x)}`).join(' ')}" pathLength="1"/>`
    + vals.map(([k, x], i) => `<g data-tip="${esc(`${k}: ${x}`)}"><circle cx="${X(i)}" cy="${Y(x)}" r="7" class="tip-hit"/><circle cx="${X(i)}" cy="${Y(x)}" r="${i === n - 1 ? 3.2 : 1.8}"${i === n - 1 ? ' class="u"' : ''}/></g>`).join('') + '</svg>';
}

/* Parciales de competición del club (parciales.json, lo va guardando el directo de la FAN) */
let PARC = null;
const cargarParciales = () => PARC ? Promise.resolve(PARC)
  : fetch('parciales.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : {c: {}, n: {}}).catch(() => ({c: {}, n: {}})).then(d => (PARC = d));

/* Gráfico de evolución de una prueba en una piscina.
   rows = [[fecha, cs, piscina, competición, lugar, pts, puesto, de, parcial, otros]] ordenadas por fecha.
   Tiempo más alto arriba, mejor marca abajo. Puntos amarillos = mejor marca personal en ese momento; la línea
   discontinua, su mejor marca en cada momento. Solo se escriben la primera, la última y la mejor; el resto, al pasar el dedo.
   ent = tiempos de entreno [[día, cs, texto]] (capa que se enseña u oculta con su interruptor). */
let numCurvaCNA=0;
function evoChart(rows, s, ent, obj) {
  const movil = gMovil();   // en el móvil se dibuja más estrecho para que el texto se lea
  const W = Math.max(movil ? 400 : 860, rows.length * 82), H = movil ? 260 : 280, P = {l: movil ? 50 : 58, r: movil ? 30 : 40, t: 22, b: 40};
  ent = (ent || []).filter(x => x[1] > 0);
  const ts = [...rows, ...ent].map(x => Date.parse(x[0])), v = [...rows, ...ent].map(x => x[1]);
  if (obj) v.push(obj);
  const t0 = Math.min(...ts), t1 = Math.max(...ts), tr = (t1 - t0) || 1;
  const mn = Math.min(...v), mx = Math.max(...v), hi = mx + Math.max((mx - mn) * 0.12, 20), lo = mn - Math.max((mx - mn) * 0.3, 45);
  const X = t => ts.length === 1 ? W / 2 : P.l + (t - t0) / tr * (W - P.l - P.r);
  const Y = c => alturaTiempo(c,lo,hi,P.t,H-P.b);
  const fillId='ola-cna-'+(++numCurvaCNA);
  const pts=rows.map(r=>X(Date.parse(r[0]))+','+Y(r[1])).join(' ');
  let g = `<defs><linearGradient id="${fillId}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="var(--link)" stop-opacity=".38"/><stop offset="1" stop-color="var(--link)" stop-opacity=".01"/></linearGradient></defs>
    <polygon points="${X(Date.parse(rows[0][0]))},${H-P.b} ${pts} ${X(Date.parse(rows.at(-1)[0]))},${H-P.b}" fill="url(#${fillId})"/>` + gEjeY(lo, hi, Y, {l: P.l + 2, r: P.r}, W);
  const months = []; const d = new Date(t0); d.setDate(1);
  while (d.getTime() <= t1) { if (d.getTime() >= t0) months.push(d.getTime()); d.setMonth(d.getMonth() + 1); }
  const step = Math.ceil(months.length / (movil ? 4 : 7)) || 1;
  months.forEach((m, k) => { if (k % step) return; const dd = new Date(m);
    g += `<text x="${X(m)}" y="${H - P.b + 18}" text-anchor="middle" class="ent-tx">${MES[dd.getMonth()]} ${String(dd.getFullYear()).slice(2)}</text>`; });
  let best = Infinity; const pb = [];
  rows.forEach(x => { if (x[1] < best) best = x[1]; pb.push(X(Date.parse(x[0])) + ',' + Y(best)); });
  g += `<polyline points="${pb.join(' ')}" class="g-evo-pb"/>`;
  if (obj) g += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(obj)}" y2="${Y(obj)}" class="g-obj"/><text x="${W - P.r}" y="${Y(obj) - 5}" text-anchor="end" class="g-obj-t">Objetivo ${fmt(obj)}</text>`;
  g += `<polyline points="${rows.map(x => X(Date.parse(x[0])) + ',' + Y(x[1])).join(' ')}" pathLength="1" class="g-evo-l"/>`;
  if (ent.length) g += `<g class="g-capa-ent">${ent.map(x => `<g class="ent-pt-g"${tipAttr(`${fmt(x[1])} · entreno\n${dfmt(x[0])}${x[2] ? '\n' + x[2] : ''}`)}><circle cx="${X(Date.parse(x[0]))}" cy="${Y(x[1])}" r="12" class="ent-hit"/><circle cx="${X(Date.parse(x[0]))}" cy="${Y(x[1])}" r="3.5" class="g-evo-ent"/></g>`).join('')}</g>`;
  best = Infinity;
  const mejor = Math.min(...rows.map(x => x[1])), iMejor = rows.findIndex(x => x[1] === mejor);
  rows.forEach((x, i) => { const isPb = x[1] < best, antes = best; if (isPb) best = x[1];
    const cx = X(Date.parse(x[0])), cy = Y(x[1]), ant = i ? rows[i - 1][1] : null;
    const tip = [`${Array.isArray(x[10]) ? '≈ ' : ''}${fmt(x[1])}${isPb ? (Array.isArray(x[10]) ? ' · mejor tiempo calculado' : ' · ★ mejor marca') : ''}`, `${dfmt(x[0])}${s ? ` · ${edadFecha(x[0], s.y)} años` : ''}`, x[3] || '', x[11] ? `1.ª posta de relevo (${x[11]})` : '',
      x[6] ? `${x[6]}º de ${x[7]}${s ? ' ' + puestoGrupo(s.g, s.y, s.cat, x[0]) : ''}${x[5] ? ` · ${x[5]} pts` : ''}` : x[5] ? `${x[5]} pts` : '',
      ant ? `Frente a la anterior: ${gDif(x[1] - ant)}${isPb && antes < Infinity ? ` · mejora su marca ${gDif(x[1] - antes)}` : ''}` : 'Primera marca',
      s ? 'Pulsa para ver la competición' : ''].filter(Boolean).join('\n');
    g += `<g class="ent-pt-g g-evo-pt"${tipAttr(tip)} ${s ? cmpAttr(s, x[0], x[3], x[10]?.ev||'')+' tabindex="0" role="button"'+(x[10]?.ev?` data-marca-exacta="${x[10].t}" data-piscina-exacta="${x[10].pool}"`:'') : ''}><line x1="${cx}" x2="${cx}" y1="${P.t}" y2="${H - P.b}" class="g-guia"/><circle cx="${cx}" cy="${cy}" r="16" class="ent-hit"/><circle cx="${cx}" cy="${cy}" r="${isPb ? 6 : 4.5}" class="${isPb ? 'g-evo-dpb' : 'g-evo-d'}"/></g>`;
    if (i === 0 || i === rows.length - 1 || i === iMejor) {   // solo se escriben la primera, la última y la mejor
      const anc = cx > W - 60 ? 'end' : cx < P.l + 30 ? 'start' : 'middle', ty = i === iMejor ? cy + 21 : cy - 11;
      g += `<text x="${cx}" y="${ty}" text-anchor="${anc}" class="ent-etq${i === iMejor ? ' g-evo-tpb' : ''}">${fmt(x[1])}</text>`;
    } });
  const cambio=rows[0][1]-rows.at(-1)[1];
  return `<div class="ent-graf nueva-evo"><div class="lect-caption">${rows.length>1?(cambio===0?'La primera y la última marca coinciden':difH(-cambio)+' entre la primera y la última marca')+' · ':''}Abajo = más rápido</div><svg data-recorrido="${rows.length}" class="chart ent-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución de las marcas">${g}</svg>
    <div class="ent-leyenda"><span><i class="ent-l-linea" style="background:var(--link)"></i>Cada marca</span><span><i class="ent-l-med"></i>Su mejor marca en cada momento</span>
      ${obj ? '<span><i class="ent-l-linea" style="background:var(--good)"></i>Su objetivo</span>' : ''}${ent.length ? gSwitch('data-g-capa="ent"', true, `Entrenos (${ent.length})`) : ''}</div></div>`;
}

/* barras horizontales: arr = [[etiqueta, valor, texto derecho, data-attr?]] */
function barsHTML(arr, max) {
  max = max || Math.max(...arr.map(x => x[1]), 1);
  return `<div class="bars">${arr.map(([k, v, txt, attr]) => `<div class="br ${attr ? 'click' : ''}" ${attr || ''}><span>${k}</span><div class="bt"><div class="bf" style="width:${v / max * 100}%"></div></div><b class="num">${txt ?? v}</b></div>`).join('')}</div>`;
}

/* tabla de marcas de una prueba en una piscina */
function tablaMarcas(rows, e, pl, s) {
  const first = rows[0][1]; let best = Infinity;
  const dd = (x, a) => a === null || a === Infinity ? '—' : x - a < 0 ? `<span class="good">−${secs(a - x)}</span>` : x - a > 0 ? `<span class="bad">+${secs(x - a)}</span>` : '=';
  let h = `<table class="rt cards"><tr><th>Fecha</th><th>Competición</th><th class="num">Marca</th><th>Puesto</th><th class="num">Pts</th><th class="num">vs anterior</th><th class="num">vs mejor previa</th></tr>`;
  const filas = [];
  rows.forEach((x, k) => { const prev = k ? rows[k - 1][1] : null, isPb = x[1] < best, prevBest = best; if (isPb) best = x[1];
    const otros = x[9] && x[9].length ? `<div class="tiny muted">También nadó ${x[9].map(o => fmt(o[0])).join(', ')} ese día (eliminatoria/final)</div>` : '';
    filas.push(`<tr class="${x[1] === e.cs && pl === e.pool ? 'me' : ''} ${s ? 'click' : ''}" ${s ? cmpAttr(s, x[0], x[3], e.e) : ''}>
      <td class="t" data-l="Fecha">${dtag(x[0])} ${s ? edadTag(x[0], s.y) : ''}</td>
      <td data-l="Competición" style="white-space:normal">${esc(x[3] || '—')}<div class="tiny muted">${esc(x[4] || '')}</div>${postaTag(x[11])}${otros}</td>
      <td class="num" data-l="Marca"><b>${Array.isArray(x[10]) ? '≈ ' : isPb ? '<span class="sun">★ </span>' : ''}${fmt(x[1])}</b> <span class="pool-tag${Array.isArray(x[10]) ? ' eq' : ''}">${pl.replace('m', ' m')}</span>${Array.isArray(x[10]) ? `<div class="tiny muted">real ${fmt(x[10][0])} <span class="pool-tag">${x[10][1].replace('m', ' m')}</span></div>` : ''}</td>
      <td data-l="Puesto">${x[6] ? posB(x[6]) + `<span class="of">de ${x[7]}</span>` + (s ? `<div class="tiny muted">${puestoGrupo(s.g, s.y, s.cat, x[0])}</div>` : '') : '<span class="muted">—</span>'}</td>
      <td class="num" data-l="Pts">${x[5] || '—'}</td>
      <td class="num" data-l="vs anterior">${k ? dd(x[1], prev) : '—'}</td>
      <td class="num" data-l="vs mejor previa">${k ? dd(x[1], prevBest) : '—'}</td></tr>`); });
  return h + filas.reverse().join('') + '</table>';      // la marca más reciente arriba (los «vs» se calculan en orden cronológico)
}

/* Números de cabecera de la evolución: mejor marca, mejora desde la primera, la última y cuántas */
function evoKpis(rows) {
  const mejor = rows.reduce((a, b) => b[1] < a[1] ? b : a), u = rows[rows.length - 1], tot = rows[0][1] - mejor[1], eq = x => Array.isArray(x[10]);   // x[10] = [marca real, piscina] si está convertida
  return gKpis([eq(mejor) ? ['Mejor tiempo (calculado)', `≈ ${fmt(mejor[1])}`, `hizo ${fmt(mejor[10][0])} en ${mejor[10][1].replace('m', ' m')} · ${dfmt(mejor[0])}`] : ['Mejor marca', fmt(mejor[1]), dfmt(mejor[0])], rows.length > 1 ? ['Mejora', tot > 0 ? difH(-tot) : '—', 'desde la primera', tot > 0 ? 'good' : ''] : null,
    rows.length > 1 ? ['Última', `${eq(u) ? '≈ ' : ''}${fmt(u[1])}`, `${dfmt(u[0])}${u[1] === mejor[1] ? (eq(u) ? '' : ' · ★') : ` · ${gDif(u[1] - mejor[1])} de su mejor`}`] : null, ['Marcas', rows.length, '']]);
}
/* Tiempos de entreno del nadador en una prueba (solo en modo entrenador, si ya se cargaron): [[día, cs, texto]] */
const entrenosDe = (s, ev) => typeof ENT !== 'undefined' && ENT && ENT.T
  ? ENT.T.filter(t => t.rfen === String(s.id) && t.ev === ev).map(t => [t.dia, t.cs, `Serie ${t.ronda}${t.coach ? ' · ' + t.coach : ''}`]) : null;

/* bloque de evolución de una prueba (todas las piscinas) — se usa en la ficha y en la ventana */
function evolucionHTML(s, e) {
  const to = piscDestino();
  if (to) {     // todas las marcas convertidas a una piscina: un solo gráfico
    const rows = e.h.map(x => { const c = conv(x[1], x[2], to, s.g, e.e); return c === null ? null :
      [x[0], c, to, x[3], x[4], x[5], x[6], x[7], x[8], x[9], x[2] !== to ? [x[1], x[2]] : null, x[11]]; })
      .filter(Boolean).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    if (!rows.length) return '<p class="empty">Sin marcas.</p>';
    const tot = rows[0][1] - Math.min(...rows.map(x => x[1]));
    const eq = Object.assign({}, e, {cs: Math.min(...rows.map(x => x[1])), pool: to});
    return `<div class="card" style="margin-bottom:12px"><h3>Todo convertido a piscina de ${to} <span class="muted small">· ${rows.length} marcas${rows.some(x => Array.isArray(x[10])) ? ` (${rows.filter(x => Array.isArray(x[10])).length} nadadas en otra piscina, con su tiempo real debajo)` : ''}${tot > 0 ? ` · mejora ${difH(-tot)}` : ''}</span></h3>
      ${evoKpis(rows)}${rows.length > 1 ? evoChart(rows, s, to === '25m' ? entrenosDe(s, e.e) : null) : ''}<div class="tw" style="margin-top:8px">${tablaMarcas(rows, eq, to, s)}</div></div>
      <p class="tiny muted">Debajo de cada tiempo calculado (≈) está la marca real.</p>${convNota(s.g, e.e, (rows.filter(x => Array.isArray(x[10])).pop() || [])[10]?.[0])}`;
  }
  const solo = piscSolo();
  const pools = [...new Set(e.h.map(x => x[2]))].filter(pl => !solo || pl === solo).sort((a, b) => a === e.pool ? -1 : b === e.pool ? 1 : 0);
  if (!pools.length) return `<p class="empty">Sin marcas en piscina de ${solo.replace('m', ' m')} en esta prueba.</p>`;
  return pools.map(pl => {
    const rows = e.h.filter(x => x[2] === pl).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    const tot = rows[0][1] - Math.min(...rows.map(x => x[1]));
    return `<div class="card" style="margin-bottom:12px"><h3>Piscina de ${pl} <span class="muted small">· ${rows.length} marca${rows.length > 1 ? 's' : ''}${tot > 0 ? ` · mejora ${difH(-tot)}` : ''}</span></h3>
      ${evoKpis(rows)}${rows.length > 1 ? evoChart(rows, s, pl === '25m' ? entrenosDe(s, e.e) : null) : ''}<div class="tw" style="margin-top:8px">${tablaMarcas(rows, e, pl, s)}</div></div>`;
  }).join('') + `<p class="tiny muted">Abajo = más rápido. Línea = cada marca · puntos amarillos y línea discontinua = mejor marca personal en ese momento · pasa el dedo por un punto para ver sus datos. Puesto = clasificación en esa competición entre los nacidos en ${s.y}. Pts = puntos World Aquatics. <b>Pulsa una marca o un punto del gráfico</b> para ver toda esa competición. Aquí se ven solo las marcas reales de esa piscina, sin convertir.</p>`;
}

/* ventana a pantalla completa */
function openEvo(id, evName, back) {
  const s = SW[String(id)], e = s && s.ev.find(x => x.e === evName); if (!e) return;
  document.querySelector('#modal .box').innerHTML =
    `<button class="close" onclick="closeEvo()">Cerrar ✕</button>${back ? `<button class="close" style="float:left;margin-right:8px" onclick="openStat('${back}')">‹ Volver</button>` : ''}
     <h1 style="font-size:1.3rem;font-weight:900">${esc(s.n)}</h1>
     <p class="muted small" style="margin:2px 0 14px">${e.e} · mejor marca <b class="t-nad">${fmt(e.cs)}</b> (${e.pool}, ${dfmt(e.date)})</p>
     ${evolucionHTML(s, e)}
     <p style="margin-top:12px"><a class="btn ghost" href="${fichaHref(s, 'pruebas')}" onclick="closeEvo()">Ver ficha completa →</a></p>`;
  const m = document.getElementById('modal'); m.classList.add('open'); m.scrollTop = 0;
  document.body.style.overflow = 'hidden';
}
function closeEvo() { const m=document.getElementById('modal'); if(m?.finExtra){m.finExtra();delete m.finExtra} statBack = null; pilaVentana = []; ventanaActual = null; document.getElementById('modal').classList.remove('open'); document.body.style.overflow = ''; }
/* Ventanita centrada con la explicación de una insignia (qué es y cómo se consigue). Se cierra tocando fuera, con ✕ o con Escape.
   Sale en mitad de la pantalla, no al final de la ficha: en el móvil no hace falta bajar a leerla. */
function abrirInsignia(b) {
  cerrarInsignia();
  const on = b.classList.contains('on');
  const el = document.createElement('div'); el.id = 'pop-ins'; el.className = 'pop-ins'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="pop-ins-c"><button type="button" class="pop-ins-x" aria-label="Cerrar">✕</button>
    <div class="pop-ins-i${on ? ' on' : ''}">${b.querySelector('span').innerHTML}</div>
    <h3>${b.querySelector('small').innerHTML}</h3>
    <p class="pop-ins-e">${on ? '<span class="good">Conseguida</span>' : '<span class="muted">Todavía por conseguir</span>'}</p>
    <p><b>Cómo se consigue:</b> ${esc(b.title)}.</p></div>`;
  el.onclick = e => { if (e.target === el || e.target.closest('.pop-ins-x')) cerrarInsignia(); };
  document.body.appendChild(el);
  const x = el.querySelector('.pop-ins-x'); if (x) x.focus();
}
function cerrarInsignia() { const e = document.getElementById('pop-ins'); if (e) e.remove(); }
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') cerrarInsignia(); });
/* Ventanas encadenadas (detalle → ranking → competición): la que se abre desde otra ventana lleva «‹ Volver» a la anterior.
   abrirVentana(pinta): pinta() escribe la ventana; se guarda para poder volver a pintarla. */
let pilaVentana = [], ventanaActual = null;
function abrirVentana(pinta) {
  if (document.getElementById('modal').classList.contains('open') && ventanaActual) pilaVentana.push(ventanaActual);
  else pilaVentana = [];
  ventanaActual = pinta; pinta();
}
function ventanaAtras() { const f = pilaVentana.pop(); if (!f) return closeEvo(); ventanaActual = f; f(); }
const ventanaVolverBtn = () => pilaVentana.length ? '<button class="close" style="float:left;margin-right:8px" onclick="ventanaAtras()">‹ Volver</button>' : '';
const abrirModal = () => { const m = document.getElementById('modal'); m.classList.add('open'); m.scrollTop = 0; document.body.style.overflow = 'hidden'; return m; };
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-evo]');
  if (b) { const back = b.closest('#modal') ? statBack : null; const [id, ...n] = b.dataset.evo.split('|'); openEvo(id, n.join('|'), back); }
  else if (ev.target.id === 'modal') closeEvo();
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeEvo(); });

/* ── Detalle de una competición: todas las pruebas que nadó ese día (o esos días), con tiempo, puesto y puntos ──
   Se abre desde cualquier marca de la página (data-cmp="fecha|competición|prueba" y data-sid="id del nadador").
   Fuente: historial.json (todas sus marcas de todas las temporadas); si no se puede cargar, sus marcas de 25-26 y 26-27. */
function marcasActuales(s) {     // [fecha, prueba, marca, piscina, competición, lugar, pts, puesto, de]
  const L = [];
  s.ev.forEach(e => e.h.forEach(x => { if (!x[8]) L.push([x[0], e.e, x[1], x[2], x[3], x[4], x[5], x[6], x[7], x[11]]);
    (x[9] || []).forEach(o => L.push([x[0], e.e, o[0], x[2], x[3], x[4], 0, null, null])); }));
  return L;
}
function abrirCompeticion(s, fecha, comp, foco, marcaExacta, piscinaExacta) {
  const pinta = todas => {
    const dias = d => Math.abs(Date.parse(d) - Date.parse(fecha)) / 864e5;
    // la misma competición (por nombre) en los días cercanos; si no se sabe el nombre, ese mismo día
    const nc = t => String(t || '').replace(/\s*\(provisional\)/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();   // «(Provisional)», tildes y mayúsculas no cuentan
    let sel = todas.filter(x => comp ? (nc(x[4]) === nc(comp) && dias(x[0]) <= 7) : x[0] === fecha);
    if (!sel.length) sel = todas.filter(x => x[0] === fecha);      // si el nombre no coincide, las pruebas de ese día
    if (!sel.length) return;
    const nombre = sel[0][4] || 'Competición', lugar = sel[0][5] || '';
    // mejor marca personal en ese momento (misma prueba y piscina, con todas las marcas anteriores)
    const esPb = x => !todas.some(y => y[1] === x[1] && y[3] === x[3] && (y[0] < x[0]) && y[2] <= x[2]);
    const porDia = {}; sel.forEach(x => (porDia[x[0]] = porDia[x[0]] || []).push(x));
    const filas = Object.keys(porDia).sort().map(d => `<tr class="sep"><td colspan="4" style="text-align:left">${dtag(d)} ${edadTag(d, s.y)}</td></tr>` +
      porDia[d].sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[2] - b[2]).map(x => `<tr class="${x[1] === foco && (!marcaExacta || (x[0]===fecha && x[2]===+marcaExacta && x[3]===piscinaExacta)) ? 'me' : ''} click" data-ir="${esc(x[1])}" data-pool="${esc(x[3])}">
        <td><b>${x[1]}</b> <span class="of">${x[3] || ''}</span>${x[9] ? `<div>${postaTag(x[9])}</div>` : ''}</td>
        <td class="num"><b>${esPb(x) ? '<span class="sun">★ </span>' : ''}${fmt(x[2])}</b></td>
        <td>${x[7] ? posB(x[7]) + `<span class="of">de ${x[8]}</span><div class="tiny muted">${puestoGrupo(s.g, s.y, s.cat, x[0])}</div>` : '<span class="muted">—</span>'}</td>
        <td class="num">${x[6] || '—'} <span class="of">pts</span></td></tr>`).join('')).join('');
    const pods = sel.filter(x => x[7] && x[7] <= 3).length, pbs = sel.filter(esPb).length;
    const grupo = typeof competicionesDe === 'function' ? competicionesDe(s).find(g => g.comp === nombre && sel.some(x => x[0] >= g.desde && x[0] <= g.fecha)) : null;
    document.querySelector('#modal .box').innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.2rem;font-weight:900">${esc(nombre)}</h1>
      <p class="muted small" style="margin:2px 0 10px">${typeof lugarSpan === 'function' ? lugarSpan(nombre, sel[0][0], sel[sel.length - 1][0], /^provincia$/i.test(lugar) ? '' : lugar, '') : esc(lugar)}${lugar ? ' · ' : ''}${esc(s.n)}</p>
      ${grupo && typeof compartirBtn === 'function' ? `<div class="fam-botones" style="margin:0 0 10px">${compartirBtn(famCompartir(s, grupo))}</div>` : ''}
      <div class="kpis" style="margin-bottom:10px"><div class="kpi hl"><b>${sel.length}</b><span>pruebas nadadas</span></div>
        <div class="kpi"><b>${pbs}</b><span>mejores marcas personales ★</span></div><div class="kpi"><b>${pods}</b><span>podios (puesto 1º-3º)</span></div></div>
      <table class="rt">${filas}</table>
      <p class="tiny muted" style="margin-top:8px">Puesto entre los nacidos en ${s.y} en esa competición · ★ = mejor marca personal en ese momento (misma prueba y piscina) · si nadó eliminatoria y final aparecen las dos marcas. Pulsa una prueba para ver todas sus marcas.</p>`;
    const m = document.getElementById('modal'); m.classList.add('open'); m.scrollTop = 0; document.body.style.overflow = 'hidden';
    if (typeof lugaresRellenar === 'function') lugaresRellenar(m);
    m.querySelectorAll('tr.click[data-ir]').forEach(tr => tr.onclick = () => { closeEvo(); location.hash = enlaceLectura(s,{ev:tr.dataset.ir,pool:tr.dataset.pool}); });
  };
  (typeof cargarHistorial === 'function' ? cargarHistorial() : Promise.reject())
    .then(H => { const T = H.temps[String(s.id)] || {}; const L = Object.values(T).flatMap(t => t.m || []);
      // el historial no trae las competiciones más recientes: se le suman sus marcas actuales (sin repetir)
      const k = x => `${x[0]}|${x[1]}|${x[2]}|${x[3]}`, vistos = new Set(L.map(k)); return L.concat(marcasActuales(s).filter(x => !vistos.has(k(x)))); })
    .catch(() => marcasActuales(s))
    .then(L => abrirVentana(() => pinta(L)));
}
/* un puesto de ranking (España, Andalucía o Málaga) abre ese ranking: data-rkf="id|prueba|nivel|ámbito" */
const rkfAttr = (s, ev, lv, sk = 'y') => `data-rkf="${s.id}|${esc(ev)}|${lv}|${sk}" title="Ver el ranking de ${NIVEL_NOM[lv]}"`;
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-rkf]'); if (!b) return;
  const [id, e, lv, sk] = b.dataset.rkf.split('|'), s = SW[id]; if (!s) return;
  ev.stopPropagation(); ev.preventDefault(); abrirRankingFicha(s, e, lv, sk || 'y');
}, true);
/* atributos para que una marca abra su competición */
const cmpAttr = (s, fecha, comp, ev) => fecha ? `data-cmp="${esc(fecha)}|${esc(comp || '')}|${esc(ev || '')}" data-sid="${s.id}"` : '';
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-cmp]'); if (!b || ev.target.closest('a') || ev.target.closest('[data-rkf]')) return;
  const [f, c, e] = b.dataset.cmp.split('|'), s = SW[b.dataset.sid]; if (!s) return;
  ev.stopPropagation(); abrirCompeticion(s, f, c, e,b.dataset.marcaExacta,b.dataset.piscinaExacta);
}, true);

document.addEventListener('keydown',ev=>{
 const g=ev.target.closest?.('g[data-cmp][tabindex]');
 if(g&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();g.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
});

function destelloCNA(linea,scroll){
 if(!linea||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const svg=linea.ownerSVGElement;
 const iniciar=()=>{
  if(!svg.isConnected||!svg.clientWidth)return;
  const longitud=linea.getTotalLength(),x=scroll.scrollLeft,escala=svg.viewBox.baseVal.width/svg.clientWidth;
  let desde=0,hasta=longitud;
  // Los gráficos avanzan cronológicamente de izquierda a derecha.
  for(let i=0;i<16;i++){
   const medio=(desde+hasta)/2;
   if(linea.getPointAtLength(medio).x<x*escala)desde=medio;else hasta=medio;
  }
  if(desde>=longitud-.1)return;
  linea.insertAdjacentHTML('afterend',`    <g class="chispa-cna" visibility="hidden"><circle r="8" fill="white" opacity=".26"/><circle r="4" fill="white"/><path d="M-16 0H16M0 -10V10" stroke="white" stroke-width="1"/></g>`);
  const luz=linea.nextElementSibling,inicio=performance.now();
  const anterior=linea.style.strokeDasharray;
  linea.style.animation='none';
  const largo=linea.pathLength.baseVal.value||longitud;
  function dibujar(t){
   const f=Math.max(0,(t-inicio)/1250);
   if(f>=1||!svg.isConnected||Math.abs(scroll.scrollLeft-x)>2){
    linea.style.strokeDasharray=anterior;
    luz.remove();
    return;
   }
   const distancia=desde+(longitud-desde)*f,punto=linea.getPointAtLength(distancia);
   linea.style.strokeDasharray=(distancia*largo/longitud)+' '+(largo+1);
   luz.setAttribute('visibility','visible');
   luz.setAttribute('transform','translate('+punto.x+' '+punto.y+')');
   requestAnimationFrame(dibujar);
  }
  dibujar(inicio);
 };
 // El efecto empieza cuando el gráfico se ve de verdad (al menos el 60 % de su caja), no con el primer píxel: si está más abajo, se vería terminado
 const ver=new IntersectionObserver(entries=>{
  if(entries.some(e=>e.isIntersecting&&e.intersectionRatio>=.6)){ver.disconnect();iniciar()}
 },{threshold:[0,.6,1]});
 ver.observe(scroll);
}

// Comprime (f<1) o restaura (f=1) las coordenadas horizontales de un gráfico a partir de x0; guarda los originales en el propio elemento
const ATR_X=['x','cx','x1','x2','width'];
function comprimirX(svg,x0,f){
 const mx=x=>x0+(x-x0)*f;
 svg.querySelectorAll('*').forEach(el=>{
  if(el.closest('defs')||el.tagName==='svg')return;
  if(!el._x0&&f===1)return;
  const o=el._x0||(el._x0={});
  ATR_X.forEach(a=>{
   if(!el.hasAttribute(a)||el.getAttribute(a).includes('%'))return;
   if(!(a in o))o[a]=Number(el.getAttribute(a));
   el.setAttribute(a,a==='width'?o[a]*f:mx(o[a]));
  });
  if(el.hasAttribute('points')){
   if(!('points' in o))o.points=el.getAttribute('points');
   el.setAttribute('points',f===1?o.points:o.points.trim().split(/\s+/).map(p=>{const [x,y]=p.split(',');return mx(Number(x))+','+y}).join(' '));
  }
 });
}
// Estira el gráfico en vertical (solo posiciones; los textos, puntos y trazos no se deforman) para que, al ampliarlo y reducirse todo el dibujo, no quede achatado.
// Lo de abajo (etiquetas del eje) se desplaza entero; lo de arriba se reparte. delta = 0 lo deja como estaba.
const ATR_Y=['y','cy','y1','y2'];
/* Etiquetas numéricas de las barras en la vista entera: si caben todas en horizontal, encima de su barra; si no, se escriben en vertical DENTRO de cada barra,
   justo bajo su punta, así cada número se ve claramente de qué barra es y no se tapan entre sí. */
function etiquetasSinPisar(svg){
 const et=[...svg.querySelectorAll('.ent-etq:not(.ent-etq-o)')];
 if(!et.length)return;
 et.forEach(e=>{e.style.display='';e.removeAttribute('transform')});
 const G=3,r=et.map(e=>e.getBoundingClientRect()).filter(x=>x.width>0).sort((a,b)=>a.left-b.left);
 const caben=r.every((x,k)=>!k||x.left>=r[k-1].right+G);
 if(caben)return;
 et.forEach(e=>{
  const x=+e.getAttribute('x'),y=+e.getAttribute('y'),len=e.getBBox().width;
  e.setAttribute('transform',`translate(3.5 ${(9+len/2).toFixed(1)}) rotate(-90 ${x} ${y})`);
 });
}
function estirarY(svg,h,delta){
 const T=h-26,f=(T+delta)/T,my=y=>y<=T?y*f:y+delta;
 svg.querySelectorAll('*').forEach(el=>{
  if(el.closest('defs')||el.tagName==='svg')return;
  if(!el._y0&&!delta)return;
  const o=el._y0||(el._y0={});
  ATR_Y.forEach(a=>{
   if(!el.hasAttribute(a)||el.getAttribute(a).includes('%'))return;
   if(!(a in o))o[a]=Number(el.getAttribute(a));
   el.setAttribute(a,my(o[a]));
  });
  if(el.tagName==='rect'&&el.hasAttribute('height')){
   if(!('h' in o)){o.h=Number(el.getAttribute('height'));o.yy=('y' in o)?o.y:Number(el.getAttribute('y')||0)}
   el.setAttribute('height',my(o.yy+o.h)-my(o.yy));
  }
  if(el.hasAttribute('points')){
   if(!('points' in o))o.points=el.getAttribute('points');
   el.setAttribute('points',o.points.trim().split(/\s+/).map(p=>{const [x,y]=p.split(',');return x+','+my(Number(y))}).join(' '));
  }
 });
}
// Vista elegida para todos los gráficos deslizables: 'todo' (el gráfico entero, ajustado al ancho) o 'det' (ampliado, se desliza por tramos). Se recuerda entre gráficos.
let VISTA_GRAF='todo';
// Se conserva el SVG de cada vista con sus capas, enlaces, escalas y leyenda.
function historialDeslizable(svg){
 if(!svg.isConnected||svg.hasAttribute('data-navegable'))return;
 const lineas=[...svg.querySelectorAll('polyline:not(.g-evo-pb)')].filter(l=>l.points.length>1);
 const parc=Number(svg.dataset.tramosLargos);
 if(!lineas.length&&parc){
  const pts=Array.from(svg.querySelectorAll('.ent-col-g .ent-pb'),b=>[+b.getAttribute('x')+b.width.baseVal.value/2,+b.getAttribute('y')]);
  const mini=document.createElementNS(svg.namespaceURI,'polyline');mini.setAttribute('points',pts.join(' '));
  lineas.push(mini);
 }
 if(!lineas.length)return;
 svg.dataset.navegable='';
 let caja=svg.parentElement;
 const ranking=caja.classList.contains('rk-zoom');
 if(!ranking){
  caja=document.createElement('div');
  svg.before(caja);caja.append(svg);
 }
 caja.classList.add('cna-pan');
 caja.tabIndex=0;
 let vista=null;
 if(!ranking){
  vista=document.createElement('div');vista.className='cna-vista';
  vista.innerHTML='<button type="button" data-v="todo">Ver todo</button><button type="button" data-v="det">Ampliar por tramos</button>';
  caja.before(vista);
 }
 const {width:w,height:h}=svg.viewBox.baseVal;
 const total=Number(svg.dataset.recorrido);
 const linea=lineas.reduce((a,b)=>a.points.length>=b.points.length?a:b);
 const barra=document.createElement('div');
 barra.className='cna-hist-nav';
 barra.innerHTML=`<div class="recorre-cna"><button aria-label="Ver anteriores">‹</button><div>
 <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${linea.getAttribute('points')}" fill="none" stroke="currentColor" stroke-width="1.7" vector-effect="non-scaling-stroke"/></svg>
 <i></i><input aria-label="Recorrer historial" type="range" min="0"></div><button aria-label="Ver siguientes">›</button></div>
 <div class="tramo-pie"><span>Desliza para ver más</span><button>Últimas ›</button></div>`;
 if(ranking&&caja.nextElementSibling?.classList.contains('cna-hist-nav'))caja.nextElementSibling.remove();
 caja.after(barra);
 const [prev,next,fin]=barra.querySelectorAll('button'),r=barra.querySelector('input'),cursor=r.previousElementSibling;
 const refrescar=()=>{
  const ancho=caja.clientWidth,max=caja.scrollWidth-ancho;
  barra.hidden=max<=2;
  if(barra.hidden)return;
  r.max=max;r.value=caja.scrollLeft;
  cursor.style.width=ancho/caja.scrollWidth*100+'%';
  cursor.style.left=caja.scrollLeft/caja.scrollWidth*100+'%';
  prev.disabled=caja.scrollLeft<=1;
  next.disabled=fin.disabled=caja.scrollLeft>=max-1;
  fin.textContent=fin.disabled?'Final del historial':'Últimas ›';
  if(parc){
   const visibles=Array.from(svg.querySelectorAll('.ent-tx')).filter(e=>e.textContent.endsWith(' m')&&e.getBoundingClientRect().left>=caja.getBoundingClientRect().left&&e.getBoundingClientRect().right<=caja.getBoundingClientRect().right);
   if(visibles.length)barra.querySelector('.tramo-pie span').textContent=visibles[0].textContent+' – '+visibles.at(-1).textContent+' de '+total*parc+' m';
   fin.textContent='Ver final ›';
  }
 };
 prev.onclick=()=>caja.scrollLeft-=caja.clientWidth*.75;
 next.onclick=()=>caja.scrollLeft+=caja.clientWidth*.75;
 fin.onclick=()=>caja.scrollLeft=caja.scrollWidth;
 r.oninput=()=>caja.scrollLeft=+r.value;
 caja.onscroll=refrescar;
 let anterior=0;
 const etiquetas=[...svg.querySelectorAll('.ent-tx')];
 const medir=()=>{
  const ancho=caja.clientWidth;
  if(!ancho||ancho===anterior)return;
  anterior=ancho;
  const zoom=ranking?parseFloat(svg.style.width)/100:1;
  let min=Math.max(ancho*zoom,parc?w:Math.min(w,total*56*zoom));
  const todo=!ranking&&VISTA_GRAF==='todo';
  caja.classList.toggle('vista-todo',todo);
  caja.querySelectorAll('i').forEach(el=>el.remove());
  caja.classList.remove('parc-largo');
  if(vista){
   // ¿se desliza en la vista ampliada? Si cabe entero, no hace falta el selector
   const bl=parc&&total>=8?Math.max(2,Math.floor((ancho-55)/46)):0, mdet=parc&&total>=8?ancho*w/(55+bl*((w-80)/total)):min;
   vista.hidden=mdet<=ancho+2;
   vista.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===VISTA_GRAF)));
  }
  // Etiquetas del eje: en la vista entera se ven una de cada k, para que no se pisen
  const k=todo&&etiquetas.length?Math.ceil(etiquetas.filter(e=>e.textContent.endsWith(' m')||e.textContent.endsWith('ª')).length*46/ancho)||1:1;
  etiquetas.filter(e=>e.getAttribute('text-anchor')!=='end').forEach((e,j,t)=>{e.style.display=todo&&k>1&&j%k&&j!==t.length-1?'none':''});   // los del eje vertical (alineados a la derecha) no se tocan
  if(todo&&!vista?.hidden){
   // Vista entera: se comprime solo el eje horizontal hasta el ancho disponible (el eje vertical y los textos no se deforman)
   const vb=svg.dataset.vb||(svg.dataset.vb=svg.getAttribute('viewBox')), vw=Number(vb.split(' ')[2]), vh=vb.split(' ')[3];
   const eje=svg.querySelector('.ent-tx[text-anchor="end"]'), x0=eje?Number(eje.getAttribute('x'))+6:50, f=Math.min(1,(ancho-x0)/(vw-x0));
   estirarY(svg,h,0);
   comprimirX(svg,x0,f);
   svg.setAttribute('viewBox',`0 0 ${(x0+(vw-x0)*f).toFixed(1)} ${vh}`);
   svg.style.minWidth='0';svg.style.width='100%';caja.scrollLeft=0;refrescar();etiquetasSinPisar(svg);return;
  }
  svg.querySelectorAll('.ent-etq').forEach(e=>{e.style.display='';e.removeAttribute('transform')});
  if(svg.dataset.vb){comprimirX(svg,0,1);svg.setAttribute('viewBox',svg.dataset.vb);}
  if(!ranking)svg.style.width='';
  if(parc&&total>=8){
   const paso=(w-80)/total;
   const bloque=Math.max(2,Math.floor((ancho-55)/46));
   min=ancho*w/(55+bloque*paso);
   caja.classList.add('parc-largo');
   for(let j=0;j<total-bloque-1;j++){      // el último punto de anclaje normal se quita: lo sustituye el del final, para que no quede un tramo sin ver
    const anchor=document.createElement('i');anchor.style.left=(j*paso*min/w)+'px';caja.append(anchor);
   }
   const ultima=document.createElement('i');ultima.style.left=(min-1)+'px';ultima.style.scrollSnapAlign='end';caja.append(ultima);   // el final también es un punto de anclaje: sin él, al soltar volvía al último tramo anterior y faltaba el trozo de la derecha
  }
  // Al ampliar, todo el dibujo se reduce (min/w): se estira en vertical lo justo para que la altura que se ve sea la del gráfico entero
  if(!ranking){
   if(!svg.dataset.vb)svg.dataset.vb=svg.getAttribute('viewBox');
   const sc=min/w,dl=sc<.95?Math.min(h/sc-h,h*1.2):0;
   estirarY(svg,h,dl);svg.setAttribute('viewBox',`0 0 ${w} ${h+dl}`);
  }
  svg.style.minWidth=min+'px';
  if(!parc&&(!ranking||zoom===1))caja.scrollLeft=caja.scrollWidth;
  refrescar();
 };
 medir();
 if(vista)vista.onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.v===VISTA_GRAF)return;VISTA_GRAF=b.dataset.v;
  document.querySelectorAll('.cna-pan').forEach(c=>c.dispatchEvent(new Event('cna-vista')));};
 caja.addEventListener('cna-vista',()=>{anterior=0;medir()});
 const ro=new ResizeObserver(()=>{if(!svg.isConnected)ro.disconnect();else medir()});
 ro.observe(caja);
 if(linea.ownerSVGElement)destelloCNA(linea,caja);
}
if(typeof MutationObserver!=='undefined'&&typeof document!=='undefined'){
 const selector='svg[data-recorrido]';
 const cambios=new MutationObserver(registros=>{
  for(const reg of registros)for(const nodo of reg.addedNodes){
   if(nodo.nodeType!==1)continue;
   if(nodo.matches(selector))historialDeslizable(nodo);
   else nodo.querySelectorAll(selector).forEach(historialDeslizable);
  }
 });
 cambios.observe(document.documentElement,{childList:true,subtree:true});
}
