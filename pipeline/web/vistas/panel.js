/* Panel del nadador y del club (diciembre de 2026). Todo gira en torno a UNA prueba: al tocarla cambian todos los bloques.
   Datos: panel/<id>.json y panel/club.json (pipeline/panel.mjs). Cálculos: panel-calculo.js (PNL).
   Regla fija del club: en todas las gráficas los tiempos RÁPIDOS van ABAJO y los lentos arriba.
   Las gráficas se dibujan a la medida de la pantalla (1 unidad = 1 px): el texto se lee igual en el móvil y en el ordenador. */
const PANEL = (() => {
  const {plan, proxima, haceUnAnyo, piscinaDe, leToca, uno, fmt, seg, dia, diaC, nomT, dias, diaTemp, fechaTemp, mejor, prob, marcaProb, nivel, deCada, filas, consejos, puntos, carreraPts, ultima} = PNL;
  const T = '2627', TA = '2526', ESC = ['Libre', 'Espalda', 'Braza', 'Mariposa', 'Estilos'], MESES = ['sep', 'oct', 'nov', 'dic', 'ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago'];
  const col = ev => `var(--e-${ev.split(' ')[1].toLowerCase()})`, fr = ev => `<i class="p-fr" style="--c:${col(ev)}"></i>`;
  const ordEv = (a, b) => ESC.indexOf(a.split(' ')[1]) - ESC.indexOf(b.split(' ')[1]) || parseInt(a) - parseInt(b);
  const nom = n => String(n).split(' ')[0], pm = p => p === '25m' ? 'piscina de 25 m' : 'piscina de 50 m', pc = p => p.replace('m', ' m'), pTag = p => p ? etiquetaPiscina(p) : '';
  const plano = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const corto = t => String(t).replace(/^(Final )?[XVLI]+ /, '$1').replace(/Campeonato (de )?/, 'Cto. ').replace(/Prebenjamín – Benjamín( – Alevín)?/, '').replace(/ - Málaga$/, '').replace(/ – Zona oriental/i, '').replace(/\s+/g, ' ').trim();
  const abre = c => c.nombre.replace(/^[XVLI]+ /, '').replace(/Campeonato de /, '').replace(/\s*\(.*?\)/g, '').replace(/ · nacidos.*/, '');
  const para = c => `<p class="p-para">Para el ${esc(c.nombre.replace(/^[XVLI]+ /, '').replace(/\s*\(.*?\)/g, '').replace(/ · nacidos.*/, ''))}</p>`;      // de qué campeonato habla cada bloque
  const S = {}; let D = null, R = null, TB = null;                    // S: lo elegido en pantalla · D: datos del nadador · R: su contenedor
  const $ = (q, e = R) => e.querySelector(q), $$ = (q, e = R) => [...e.querySelectorAll(q)];
  // En el móvil las tarjetas se deslizan: la elegida tiene que quedar a la vista.
  const aLaVista = L => { const on = L.querySelector('.on'); if (on && L.scrollWidth > L.clientWidth && (on.offsetLeft < L.scrollLeft || on.offsetLeft + on.offsetWidth > L.scrollLeft + L.clientWidth)) L.scrollLeft = on.offsetLeft - L.offsetLeft - 14; };
  const mv = () => window.innerWidth < 700, ancho = el => Math.max(260, Math.round(el.clientWidth || 340));
  const svg = (W, H, txt, c, x = '') => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(txt)}" ${x}>${c}</svg>`;
  const ejeY = (lo, hi, Y, x0, x1) => { const p = [20, 50, 100, 200, 500, 1000, 2000, 3000, 6000].find(k => (hi - lo) / k <= 6) || 12000; let o = ''; for (let v = Math.ceil(lo / p) * p; v < hi; v += p) o += `<line class="p-rej" x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${x0 - 7}" y="${Y(v) + 4}" text-anchor="end">${fmt(v).replace('.00', '')}</text>`; return o; };
  // debajo de las edades, en pequeño, la categoría que les toca (las de generar.py: iguales para niños y niñas); resaltada, la de ahora
  const CAT_EDAD = [[7, 9, 'Preb.'], [10, 11, 'Benjamín'], [12, 13, 'Alevín'], [14, 15, 'Infantil'], [16, 18, 'Júnior']];
  const ejeEdad = (eds, X, H, edad, x1) => { const e0 = eds[0], e1 = eds[eds.length - 1], m = (X(e1) - X(e0)) / (e1 - e0) / 2 - 3;
    return eds.map(e => `<text x="${X(e)}" y="${H - 27}" text-anchor="middle" ${e === edad ? 'class="f"' : ''}>${e}</text>`).join('') + CAT_EDAD.filter(c => c[1] >= e0 && c[0] <= e1).map(([a, b, n]) => { const i = X(Math.max(a, e0)) - m, j = Math.min(X(Math.min(b, e1)) + m, x1 + 9), on = edad >= a && edad <= b ? ' on' : '', t = j - i < 48 ? n.slice(0, 4).replace(/\.?$/, '.') : n;
      return `<path class="p-cat${on}" d="M${i} ${H - 20}H${j}"/><text class="p-cat${on}" x="${(i + j) / 2}" y="${H - 7}" text-anchor="middle">${t}</text>`; }).join(''); };
  /* franjas por edad, iguales en todas las gráficas. C[edad] = tiempos del 3, 10, 25, 50 (lo normal), 75 y 90 % más rápido de su edad (panel.mjs).
     Dos franjas por encima de lo normal y tres por debajo; el número de cada línea va en un margen estrecho a la derecha y no hay leyenda que leer */
  const ZN = ['todavía por detrás de lo normal', 'todavía por detrás de lo normal', 'cerca de lo normal', 'en la mitad más rápida', 'entre el 25 % más rápido', 'entre el 10 % más rápido', 'entre el 3 % más rápido'], ZC = ['por detrás de lo normal', 'por detrás de lo normal', 'cerca de lo normal', 'mitad más rápida', '25 % más rápido', '10 % más rápido', '3 % más rápido'];
  const zonaE = (c, cs) => { const i = c.slice(0, 6).findIndex(v => cs <= v); return i < 0 ? 0 : 6 - i; };
  // en proporción: los tiempos rápidos van muy juntos y con la escala de siempre sus franjas no se distinguían
  const escalaE = (lo, hi, y0, y1) => c => y1 - Math.log(c / lo) / Math.log(hi / lo) * (y1 - y0);
  function franjasEdad(C, eds, X, Y, W, x1, pts = []) {   // pts: los puntos dibujados [x, y], para que «más rápidos» no los tape
    const l = j => eds.map(e => X(e) + ' ' + Y(C[e][j])), u = C[eds[eds.length - 1]], yr = [0, 1, 2, 4, 5].map(k => Y(u[k])); for (let k = 1; k < 5; k++) yr[k] = Math.min(yr[k], yr[k - 1] - 12.5);
    const t = (x, y, s) => `<text class="p-frj" x="${x}" y="${y}" text-anchor="end">${s}</text>`;
    return {fondo: [.7, .5, .34, .22, .13].map((o, k) => `<path d="M${l(k).join('L')}L${l(k + 1).reverse().join('L')}Z" fill="var(--p-banda)" opacity="${o}"/>`).join('') + `<path d="M${l(3).join('L')}" class="p-ref" fill="none" stroke="var(--p-claro)"/>`,
      rot: ['3 %', '10 %', '25 %', '25 %', '10 %'].map((s, k) => t(W, yr[k] + 4, s)).join('') + t(x1, Y(u[5]) - 16, 'más lentos ↑') + t(x1, Math.max(Y(u[0]) + 15, ...pts.filter(p => p[0] > x1 - 92).map(p => p[1] + 20)), 'más rápidos ↓')};
  }
  const leyenda = L => `<div class="p-ley">${L.filter(Boolean).map(([c, t, k]) => `<span><i class="${k || ''}" style="--c:${c}"></i>${t}</span>`).join('')}</div>`;
  const datos = f => fetch(`panel/${f}.json`, {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });

  /* ═══ Apartados plegables ═══
     En el móvil, los .p-pleg enseñan solo su título (y data-corto, qué hay dentro) hasta que se tocan; en el ordenador están siempre abiertos.
     PLG recuerda lo que se ha abierto: al volver a la página sigue igual. */
  const PLG = {};
  function plegables(raiz) {
    $$('.p-pleg', raiz).forEach(s => { s.classList.toggle('ab', !!PLG[s.id]); const t = s.querySelector(':scope > h2, :scope > h3'); if (!t) return;
      if (!t.querySelector('.pl-b')) t.innerHTML = `<button type="button" class="pl-b"><span>${t.innerHTML}</span>${s.dataset.corto ? `<small>${s.dataset.corto}</small>` : ''}</button>`;
      const b = t.firstElementChild; if (mv()) { b.removeAttribute('tabindex'); b.setAttribute('aria-expanded', !!PLG[s.id]); } else { b.tabIndex = -1; b.removeAttribute('aria-expanded'); } });
  }
  function abrir(s, si) {
    if (!s || !s.classList.contains('p-pleg') || !!PLG[s.id] === si) return; PLG[s.id] = si;
    if (mv() && si && R && R.contains(s) && D) pintar(); else plegables(document);      // las gráficas miden su hueco: se dibujan al abrir
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.pl-b'); if (b && mv()) { const s = b.closest('.p-pleg'); abrir(s, !PLG[s.id]); } });

  /* ═══ FICHA ═══ */
  async function ficha(host, sw) {
    R = host; host.className = 'pnl'; host.innerHTML = '<p class="cargando" role="status">Preparando su panel…</p>';
    try { const d = await datos(sw.id); if (!host.isConnected) return; D = d; } catch (e) { if (host.isConnected) host.innerHTML = '<div class="p-caja"><p class="p-sub">No se ha podido cargar su panel. Comprueba la conexión y vuelve a entrar; sus marcas y resultados siguen en las pestañas de arriba.</p></div>'; return; }
    const s = D.s, igual = S.id === s.id; S.s = s; S.U = ultima(s); S.simu = igual ? S.simu : {}; if (S.amb === undefined) S.amb = 0;
    if (!igual) { S.id = s.id; const f = s.ctos.filter(c => c.min || c.rk); S.meta = f.length ? f[0].id : null;
      const u = S.U && [...S.U.carreras].sort((a, b) => (b.par ? 1 : 0) - (a.par ? 1 : 0) || ((a.antes ? a.cs / a.antes : 1) - (b.antes ? b.cs / b.antes : 1)))[0];
      S.ev = u ? u.ev : Object.keys(s.evs)[0] || null; S.rp = u ? u.pool : null; S.pool = 'todo'; }
    if (!S.ev) { host.innerHTML = ''; return; } const tb = document.querySelector('[data-tablero]'); TB = tb && tb.isConnected ? tb : null;
    // dos partes con su título: primero todo lo que depende de la prueba elegida (con la barra fija mientras dura) y después lo de todas sus pruebas
    host.innerHTML = `<div class="p-uno" id="p-prueba">
      <div class="p-caja p-elg" data-z="elg"></div>
      <div class="p-pruebas" data-z="pru"></div>
      <section data-z="s1" id="p-ultima"></section>
      <section class="p-cmp" data-z="cmp" hidden></section>
      <section id="p-temporada"><div class="p-caja p-fra" data-z="fra"></div><div class="p-caja" data-z="evo"></div></section>
      <section data-z="edad" id="p-edad" class="p-pleg" data-corto="Sus tiempos frente a lo normal a cada edad"></section>
      <section data-z="ref" id="p-referente"></section></div>
      <section id="p-todas"><h2>De todas sus pruebas</h2><p class="p-sub">Lo mejor de su temporada, su puesto y a qué puede llegar. Toca una prueba para verla a fondo.</p><div class="p-mej" data-z="mej"></div><div class="p-caja" data-z="pos"></div></section>
      <section id="p-objetivos"><h2>A qué puede llegar este año</h2><p class="p-sub">Elige un campeonato: lo que le falta y qué pruebas le acercan más.</p><div class="p-metas" data-z="metas" role="group" aria-label="Elegir campeonato"></div><div data-z="obj"></div><div class="p-caja p-pleg" data-z="esc" id="p-pasos" data-corto="Qué marca toca en cada competición"></div></section>
      <section data-z="prox" id="p-proxima" class="p-pleg" data-corto="A qué tiempo apuntar en cada prueba"></section>`;
    if (typeof FAM_CARR !== 'undefined') FAM_CARR.set(String(s.id), Object.values(s.evs).flat().filter(m => m[4] === T).length);
    host.onclick = clic; if (TB) TABLERO.montar(TB, {S, s, D, sw, clic, deslizar, estadoMeta, abre, frenteHoy, verCita, relevos: typeof famCargarRelevos === 'function' ? famCargarRelevos(sw).then(L => L.map(R => R.rel.fecha)) : null, temporada: typeof famTemporadaDatos === 'function' && famTemporadaDatos(sw).carreras > 0}); pintar();
    if (!ficha.oye) { ficha.oye = 1; let t = 0, w = window.innerWidth; window.addEventListener('resize', () => { if (window.innerWidth === w) return; w = window.innerWidth; clearTimeout(t); t = setTimeout(() => { if (R && R.isConnected && D) pintar(); }, 180); }); }
  }
  /* datos prácticos de la próxima competición: están en «Más de su temporada» (plegado en el móvil) */
  function verCita() { const m = document.getElementById('mas-ficha'), p = document.getElementById('res-prox-top'); if (!m || !p) return; abrir(m, true); p.scrollIntoView({behavior: 'smooth', block: 'start'}); }
  const z = k => $(`[data-z="${k}"]`);
  /* Lo que se mira: 'todo' (las dos piscinas juntas, lo normal), '25m' o '50m'. o.v = sus marcas ya en una sola piscina (o.base); o.src = piscina de la que sale la previsión */
  function vista() {
    const s = S.s, ev = S.ev, todo = S.pool === 'todo', j = todo ? PNL.junta(s, ev) : {base: S.pool, evs: {[ev]: (s.evs[ev] || []).filter(m => m[2] === S.pool)}}, base = j.base, mez = j.evs[ev].some(m => m[7]);
    const a = c => c === null || c === undefined ? null : c, pv = mejor(j, ev, base, {t: '2526'}), p1 = pv && pv[7] ? pv[7].pool : base, hay = p => s.tipico[ev + '|' + p] || s.fan[ev + '|' + p], src = !todo || hay(p1) ? p1 : hay(otra(p1)) ? otra(p1) : p1;
    const paso = (cs, de) => a(PNL.pasar(cs, de, base, s.g, ev)), tp = s.tipico[ev + '|' + src];
    return {v: j, base, mez, todo, src, tip: tp ? [paso(tp[0], src), ...tp.slice(1)] : null, eqSrc: src !== base, paso, tag: todo && mez ? '<span class="pool-tag">25 y 50 m juntas</span>' : pTag(base)};
  }
  /* la previsión de final de temporada, igual en todas las gráficas: la más probable y entre qué tiempos acaban 8 de cada 10 (en la piscina que se mira; si solo la hay en la otra, convertida) */
  function previsto(V) { const s = S.s, p = PNL.piscinaPrev(s, S.ev, [V.base, otra(V.base)].filter(p => s.fan[S.ev + '|' + p]).slice(0, V.todo ? 2 : 1), V.base, T); if (!p) return null; const q = s.fan[S.ev + '|' + p].q, m = s.mod[S.ev + '|' + p], [fin, a, b] = [m ? m.fin : q[10], q[2], q[18]].map(c => p === V.base ? c : PNL.pasar(c, p, V.base, s.g, S.ev)); return fin && a && b ? {fin, a, b} : null; }
  const hoyFin = () => diaTemp(D.hoy, T) >= 330;      // acabada la temporada ya no hay nada que prever
  /* Todo tiempo que NO ha nadado (previsto o esperado) va siempre así: en cursiva, con otra letra y del color de la gráfica (--p-pre). Los nadados, nunca. En las gráficas la previsión va a rayas */
  const pv = cs => `<span class="p-pv">${fmt(cs)}</span>`;
  const cajaPrev = (fin, txt) => `<div class="p-prev"><span>Previsión para final de temporada<em>Es un cálculo, todavía no lo ha nadado</em></span>${pv(fin)}<small>${txt}</small></div>`;
  const barraPrev = (x, Y, R) => `<line x1="${x}" x2="${x}" y1="${Y(R.a)}" y2="${Y(R.b)}" stroke="var(--p-yo)" stroke-width="5" opacity=".45" stroke-linecap="round"/><circle cx="${x}" cy="${Y(R.fin)}" r="6" fill="var(--p-sup)" stroke="var(--p-yo)" stroke-width="2.5"/>`;
  const otra = PNL.otra, real = o => o ? ` <span class="p-eq">(calculado: hizo ${fmt(o.cs)} en ${pc(o.pool)}${o.pool === '50m' ? ` − ${tNum(segPiscinas(S.s.g, S.ev))} s` : ''})</span>` : '', ap = o => o ? '≈\u00a0' : '';
  const notaMez = V => V.mez ? ` Punto hueco: la nadó en 50 m y aquí se le restan ${tNum(segPiscinas(S.s.g, S.ev))} s para pasarla a 25 m. Para ver solo las reales, elige 25 m o 50 m arriba.` : '';
  /* desplegable con la cuenta, usando su última marca de 50 m en esa prueba */
  const comoConv = V => { const c = V.mez && V.v.evs[S.ev].filter(m => m[7]).pop(); return c ? `<div class="p-conv">${convNota(S.s.g, S.ev, c[7].cs)}</div>` : ''; };
  /* Línea que se mueve con el dedo o el ratón y salta al punto más cercano: xs = posiciones, en(i) = escribir lo que hay en ese punto */
  function deslizar(g, xs, i0, y0, y1, en) {
    const sv = g.firstElementChild, W = sv.viewBox.baseVal.width, NS = 'http://www.w3.org/2000/svg', cur = document.createElementNS(NS, 'line'), zo = document.createElementNS(NS, 'rect'); let act = -1;
    const ir = i => { if (i === act) return; act = i; cur.setAttribute('x1', xs[i]); cur.setAttribute('x2', xs[i]); en(i); };
    cur.setAttribute('class', 'p-cur'); cur.setAttribute('y1', y0); cur.setAttribute('y2', y1); cur.setAttribute('stroke', 'var(--p-tx)'); cur.setAttribute('opacity', '.6');
    for (const [k, v] of Object.entries({x: 0, y: 0, width: W, height: sv.viewBox.baseVal.height, fill: 'transparent'})) zo.setAttribute(k, v);
    const mover = e => { const b = sv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W; ir(xs.reduce((m, v, i) => Math.abs(v - x) < Math.abs(xs[m] - x) ? i : m, 0)); };
    sv.style.touchAction = 'pan-y'; sv.append(cur, zo); zo.onpointermove = mover; zo.onpointerdown = mover; zo.onpointerleave = e => { if (e.pointerType === 'mouse') ir(i0); }; ir(i0);
  }
  /* Al elegir una prueba se rehacen todos los bloques y los de arriba cambian de alto: sin esto la página se movía bajo el dedo.
     Se deja en su sitio lo que se ha tocado (o, si se tocó la barra fija de pruebas, el bloque que se estaba leyendo) */
  function quieta(b, hacer) {
    const caja = b.closest('[data-z]'), barra = caja && caja.dataset.z === 'pru', cl = b.classList[0], mas = !!b.closest('details.p-mas'), arriba = e => e.getBoundingClientRect().top;
    let sigue = () => b.isConnected ? b : caja && $(`${cl ? '.' + cl : ''}[data-ev="${b.dataset.ev}"]`, caja), y = arriba(b), ancla = null;
    if (barra) {      // se sujeta la gráfica que se está mirando; si no hay ninguna a la vista, el primer bloque bajo la barra. Con la barra aún sin pegar arriba se sujeta la propia barra
      const q = caja.getBoundingClientRect(), fija = q.top < 90, bajo = q.bottom, ve = e => { const r = e.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, innerHeight - 70) - Math.max(r.top, bajo)); };
      const Z = $$('[data-z]').filter(e => e !== caja && e.dataset.z !== 'metas' && !e.parentElement.closest('[data-z]')), ref = fija && Z.find(e => ve(e) > 8), gs = fija ? Z.flatMap(z => $$('.p-gr', z).map((g, i) => ({z, i, g, v: ve(g)}))) : [], g = gs.reduce((a, x) => x.v > 90 && (!a || x.v > a.v) ? x : a, null);
      const an = S.ancla, sigo = an && fija && an.z.isConnected && Math.abs(scrollY - an.sy) < 3;      // no ha movido la página desde el cambio anterior: sigue mirando la misma gráfica, aunque la prueba de en medio no la tuviera
      if (!fija) y = q.top;
      const G0 = sigo ? an : g && {z: g.z, i: g.i, y: arriba(g.g)}, yg = G0 && G0.y, yr = ref && arriba(ref), vale = e => e && e.isConnected && e.getClientRects().length;
      sigue = !fija ? () => caja : () => { const n = G0 && $$('.p-gr', G0.z)[G0.i]; if (vale(n)) { y = yg; return n; } const e = G0 ? G0.z : ref; if (vale(e)) { y = G0 ? bajo + 12 : yr; return e; }      // esa prueba no tiene esa gráfica: el bloque, o el siguiente, desde el principio
        const k = Z.slice(Z.indexOf(e) + 1).find(vale); y = bajo + 12; return k || null; }; ancla = G0; }
    hacer();
    if (mas && caja) $$('details.p-mas', caja).forEach(m => { m.open = true; });      // la prueba tocada estaba en «Ver las otras»: que no se cierre
    const ajusta = () => { const e = sigue(), d = e && e.isConnected && e.getClientRects().length ? arriba(e) - y : 0; if (Math.abs(d) > 1) window.scrollBy({top: d, behavior: 'instant'}); };
    let sy; const apunta = () => { sy = scrollY; S.ancla = ancla && {...ancla, sy: scrollY}; };
    ajusta(); apunta(); requestAnimationFrame(() => { if (Math.abs(scrollY - sy) < 2) { ajusta(); apunta(); } });      // otra vez antes de que se vea: la web retoca algunos textos nada más pintarlos (lenguajeFamilias)
  }
  function clic(e) {
    if (e.target.closest('[data-abre]')) { const G = z('elg').getBoundingClientRect(); if (G.bottom > 200) z('elg').scrollIntoView({behavior: 'smooth', block: 'start'}); else despliega($('.p-des', z('pru')).hidden); return; }      // si la lista aún se ve, se vuelve a ella en vez de repetirla
    const rf = e.target.closest('[data-ref]'); if (rf) { S.ref = +rf.dataset.ref; referente(); return; }
    const b = e.target.closest('[data-ev],[data-pool],[data-amb],[data-meta],[data-ir]'); if (!b) return; const d = b.dataset;
    if (d.meta) { const M = z('metas'), pegada = M.getBoundingClientRect().bottom > z('obj').getBoundingClientRect().top + 4; S.meta = d.meta; metas(); plegables(R);
      if (pegada) window.scrollBy({top: z('obj').getBoundingClientRect().top - M.getBoundingClientRect().bottom - 12, behavior: 'instant'}); }      // con la barra ya pegada arriba, el campeonato nuevo se ve desde el principio
    else if (d.amb) { S.amb = +d.amb; posicion(); }
    else if (d.ev) { S.ev = d.ev; S.rp = d.pool || null; if (S.pool !== 'todo' && !(S.s.evs[S.ev] || []).some(m => m[2] === S.pool)) S.pool = 'todo'; d.ir ? pintar() : quieta(b, pintar); }
    else if (d.pool) { S.pool = d.pool; quieta(b, pintar); }
    if (d.ir) { const el = document.getElementById(d.ir); if (el) { e.preventDefault(); abrir(el, true); el.scrollIntoView({behavior: d.ev ? 'instant' : 'smooth', block: 'start'}); } }      // si además cambia de prueba, sin recorrido: la página se rehace a la vez
  }
  /* Elegir la prueba: todas a la vista con su mejor marca y, al bajar, una barra fija que dice cuál se está viendo, con flechas y la misma lista */
  function elegir() {
    const s = S.s, evs = Object.keys(s.evs).sort(ordEv), k = evs.indexOf(S.ev), P = z('pru'), G = z('elg'), en = p => (s.evs[S.ev] || []).some(m => m[2] === p);
    const marca = e => { const L = s.evs[e].filter(m => S.pool === 'todo' || m[2] === S.pool); return L.length ? L.reduce((a, b) => b[1] < a[1] ? b : a) : null; };
    const lista = `<div class="p-els">${evs.map(e => { const m = marca(e); return `<button class="p-el${e === S.ev ? ' on' : ''}" data-ev="${e}" aria-pressed="${e === S.ev}">${fr(e)}<b>${e}</b><small>${m ? `${fmt(m[1])} <i>${pc(m[2])}</i>` : 'sin marca'}</small></button>`; }).join('')}</div>`;
    const pis = `<div class="p-elp"><span>Piscina</span><div class="p-pis">${['todo', '25m', '50m'].map(p => `<button data-pool="${p}" aria-pressed="${p === S.pool}" class="${p === S.pool ? 'on' : ''}" ${p === 'todo' ? 'title="Las dos piscinas juntas: lo nadado en 50 m, pasado a 25 m"' : en(p) ? '' : 'disabled title="Sin marcas en esta piscina"'}>${p === 'todo' ? 'Las dos' : pc(p)}</button>`).join('')}</div></div>`;
    G.innerHTML = `<h2>Prueba a prueba</h2><p class="p-sub">Toca una y todo lo de abajo cambia con ella. Debajo de cada una, su mejor marca.</p>${lista}${pis}`;
    const m = marca(S.ev), fl = (d, x, l) => { const e = evs[(k + d + evs.length) % evs.length]; return evs.length > 1 ? `<button class="p-fl" data-ev="${e}" aria-label="${l}: ${e}">${x}</button>` : ''; };
    P.innerHTML = `${fl(-1, '‹', 'Prueba anterior')}<button class="p-act" data-abre aria-expanded="false" aria-label="Estás viendo ${S.ev}. Cambiar de prueba">${fr(S.ev)}<span><small>Estás viendo${S.pool === 'todo' ? '' : `, solo ${pc(S.pool)}`}</small><b>${S.ev}</b></span><em>${m ? fmt(m[1]) : ''}</em><u>Cambiar</u></button>${fl(1, '›', 'Prueba siguiente')}<div class="p-des" hidden>${lista}${pis}</div>`;
  }
  const despliega = si => { const P = z('pru'), d = $('.p-des', P), b = $('.p-act', P); if (!d || d.hidden === !si) return; d.hidden = !si; b.setAttribute('aria-expanded', si); $('u', b).textContent = si ? 'Cerrar' : 'Cambiar'; };
  if (typeof document !== 'undefined' && document.addEventListener) { document.addEventListener('click', e => { if (R && R.isConnected && z('pru') && !(e.target.closest && e.target.closest('.p-pruebas'))) despliega(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && R && R.isConnected && z('pru')) despliega(false); }); }
  /* la comparación con los demás en la prueba elegida, siempre abierta (carrera.js). Llega un poco después: lo que se está leyendo no se mueve */
  async function comparar() {
    const h = z('cmp'), ev = S.ev, clave = `${S.s.id}|${ev}`; if (!h || typeof carCompararPrueba !== 'function' || h.dataset.de === clave) return; h.dataset.de = clave; h.style.opacity = .4;
    const caja = document.createElement('div'); caja.className = 'card'; caja.innerHTML = `<h2>Comparar con otros nadadores</h2><p class="p-sub">En ${ev}. Elige con quién.</p>`; document.body.append(caja); caja.hidden = true;
    let hay = false; try { hay = await carCompararPrueba(caja, s2(), ev, S.rc && S.rc.ev === ev ? S.rc.cs : null); } catch (e) { /* sin carreras guardadas no se enseña */ } caja.remove(); caja.hidden = false;
    if (!h.isConnected || h.dataset.de !== clave) return;
    const ref = $('#p-temporada'), y = ref.getBoundingClientRect().top, bajo = z('pru').getBoundingClientRect().bottom, ab = y < bajo + 200 || (!h.hidden && y < innerHeight && h.getBoundingClientRect().top < bajo);
    h.replaceChildren(...(hay ? [caja] : [])); h.hidden = !hay; h.style.opacity = ''; h.dataset.listo = clave; partes();
    if (ab) { const d = ref.getBoundingClientRect().top - y; if (Math.abs(d) > 1) { const sigo = S.ancla && Math.abs(scrollY - S.ancla.sy) < 3; window.scrollBy({top: d, behavior: 'instant'}); if (sigo) S.ancla.sy = scrollY; } }
  }
  function pintar() {
    elegir();
    plegables(R); if (TB && TB.isConnected) TABLERO.pintar(); carrera(); comparar(); mejores(); franja(); evolucion(); posicion(); crecer(); referente(); metas(); chuleta(); plegables(document);
  }

  /* el tiempo a apuntar, frente a lo que ya hace: en 50 m salen tiempos más altos que en 25 m, así que sin esto parece que tenga que ir más lento */
  const frenteHoy = l => { const d = l.nor - l.hoy, m = d < 0 ? `sería mejorar ${difH(d)}` : 'sería igualarlo';
    return l.de ? `Su ${fmt(l.de.cs)} de ${pc(l.de.pool)} equivale a ${fmt(l.hoy)} en ${pc(l.pool)}: ${m}` : `En ${pc(l.pool)} tiene ${fmt(l.hoy)}: ${m}`; };
  /* ── 1. última competición ── */
  function carrera() {
    const s = S.s, host = z('s1'), U = ultima(s, S.ev, S.pool === 'todo' ? null : S.pool) || ultima(s, S.ev), r = U && (U.carreras.find(x => x.pool === S.rp) || U.carreras[0]); if (!r) { host.innerHTML = ''; return; }
    host.innerHTML = '<div data-z="car"></div>'; const h = z('car');
    const dist = parseInt(r.ev), edad = 2027 - s.y, cur = D.franjas[`${s.g}|${r.ev}|${r.pool}`], esp = s.ctos.find(c => c.amb === 'es' && c.min && c.min[r.ev]), me = esp && esp.min[r.ev][r.pool], meta = me ? Math.max(me[0] || 0, me[1] || 0) : 0;
    h.innerHTML = `<div class="p-caja"><h2>Su última carrera <span class="p-nw">en ${r.ev}</span></h2><p class="p-sub">${esc(U.comp)}, ${dia(r.f)}.</p><h3 class="p-tt"><b>${fmt(r.cs)}</b> ${pTag(r.pool)}</h3>
      <div class="p-dos"><div><h4>Dónde queda ese tiempo</h4>${escala([[r.cs, 'Esta vez', 1], r.antes && [r.antes, 'Su mejor de antes'], cur && cur[edad] && [cur[edad][3], `Lo normal a los ${edad} años`], meta && [meta, 'Mínima de España'], r.gan && [r.gan[r.gan.length - 1], 'Quien ganó']].filter(Boolean))}</div>
      <div data-z="tra"></div></div></div>`;
    S.rc = r; partes();
  }
  /* la gráfica por tramos: si la comparación de abajo ya enseña esta misma carrera, no se repite (en el ordenador, en su sitio, sus últimas veces). Mientras no se sabe, no se ve */
  function partes() {
    const t = z('tra'), r = S.rc, h = z('cmp'); if (!t || !r) return; t.style.opacity = ''; t.hidden = false;
    if (!(r.par && r.par.length > 1)) return veces(t, r);
    const sabe = !h || typeof carCompararPrueba !== 'function' || h.dataset.listo === `${S.s.id}|${S.ev}`, c = h && h.firstElementChild, ya = sabe && c && +c.dataset.t === r.cs && c.querySelector('.cct');
    if (ya && mv()) { t.innerHTML = ''; t.hidden = true; return; }
    if (ya) return veces(t, r);
    tramos(t, r, parseInt(r.ev)); if (!sabe) t.style.opacity = 0;
  }
  function escala(L) {
    L.sort((a, b) => b[0] - a[0]); const W = 320, y0 = 14, y1 = Math.max(120, L.length * 48), H = y1 + 24, hi = L[0][0], lo = L[L.length - 1][0], Y = c => hi === lo ? (y0 + y1) / 2 : y0 + (hi - c) / (hi - lo) * (y1 - y0), ys = L.map(l => Y(l[0])), yo = L.find(x => x[2])[0];
    for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k], ys[k - 1] + 38); if (ys[ys.length - 1] > y1) { ys[ys.length - 1] = y1; for (let k = ys.length - 2; k >= 0; k--) ys[k] = Math.min(ys[k], ys[k + 1] - 38); }
    return svg(W, H, 'Comparación de tiempos, los rápidos abajo', `<line x1="14" x2="14" y1="${y0}" y2="${y1}" stroke="var(--p-via)" stroke-width="3" stroke-linecap="round"/>${L.map(([c, t, me], i) => `<path d="M24 ${Y(c)}L42 ${ys[i]}H50" fill="none" stroke="var(--p-tx3)" opacity=".5"/><circle class="p-pt" cx="14" cy="${Y(c)}" r="${me ? 8 : 5.5}" fill="${me ? 'var(--p-yo)' : 'var(--p-otro)'}"/><text class="f" x="58" y="${ys[i]}" style="font-size:${me ? 18 : 15}px">${fmt(c)}</text><text x="58" y="${ys[i] + 15}">${t}${me ? '' : c < yo ? ', a ' + seg(c - yo) : ', ' + seg(c - yo) + ' más lento'}</text>`).join('')}`, 'style="max-width:100%"');
  }
  function tramos(h, r, dist) {
    if (r.par.length >= 8) return tramosLargos(h, r, dist);      // con tantos tramos las barras no se entienden: líneas
    const n = r.par.length, tr = p => p.map((t, i) => t - (i ? p[i - 1] : 0)), a = tr(r.par), b = r.gan && r.gan.length === n && r.gan[n - 1] !== r.cs ? tr(r.gan) : null, im = /Estilos/.test(r.ev) && n === 4, nm = i => im ? ['Mariposa', 'Espalda', 'Braza', 'Libre'][i] : `${Math.round(dist * i / n)}-${Math.round(dist * (i + 1) / n)} m`;
    let f = ''; if (b) { const q = a.map((x, i) => [x / b[i], i]).sort((x, y) => x[0] - y[0]), c = q[0][1], l = q[n - 1][1]; f = c === l ? '' : `Su tramo más cercano al de quien ganó fue <b>${nm(c).toLowerCase()}</b> (${difH(a[c] - b[c])}) y donde más tiempo se fue, <b>${nm(l).toLowerCase()}</b> (${difH(a[l] - b[l])}).`; }
    else if (n === 2) f = `La segunda mitad fue ${seg(a[1] - a[0])} más ${a[1] > a[0] ? 'lenta' : 'rápida'} que la primera.`;
    h.innerHTML = `<h4>La carrera por tramos</h4>${b ? leyenda([['var(--p-yo)', esc(nom(S.s.n))], ['var(--p-otro)', 'Quien ganó']]) : ''}<div class="p-gr"></div><p class="p-frase">${f}</p>`;
    const g = $('.p-gr', h), W = ancho(g), y1 = 190, H = b ? 252 : 214, mx = Math.max(...a, ...(b || [0])), Y = v => y1 - v / mx * 162, paso = W / n, bw = Math.max(4, Math.min(24, paso / 3)), num = paso > (b ? 72 : 46), cad = Math.ceil(46 / paso), rd = Math.min(4, bw / 3);
    const bar = (x, t, c) => `<path d="M${x} ${y1}V${Y(t) + rd}q0 -${rd} ${rd} -${rd}h${bw - 2 * rd}q${rd} 0 ${rd} ${rd}V${y1}Z" fill="${c}"/>`;
    g.innerHTML = svg(W, H, 'Tiempo de cada tramo', `<line x1="0" x2="${W}" y1="${y1}" y2="${y1}" stroke="var(--p-via)"/>${a.map((v, i) => { const cx = paso * (i + .5), d = b ? r.par[i] - r.gan[i] : null, ver = i % cad === 0 || i === n - 1 && cad === 1;
      return `<g data-tip="${nm(i)}: ${fmt(v)}${b ? `\nQuien ganó: ${fmt(b[i])}\nAl acabar el tramo iba a ${seg(d)}` : ''}"><rect x="${cx - paso / 2}" y="0" width="${paso}" height="${H}" fill="transparent"/>${bar(b ? cx - bw - 1 : cx - bw / 2, v, 'var(--p-yo)')}${b ? bar(cx + 1, b[i], 'var(--p-otro)') : ''}
        ${num ? `<text class="f" x="${b ? cx - 3 : cx}" y="${Y(v) - 7}" text-anchor="${b ? 'end' : 'middle'}">${fmt(v)}</text>${b ? `<text x="${cx + 3}" y="${Y(b[i]) - 7}">${fmt(b[i])}</text>` : ''}` : ''}${ver ? `<text x="${cx}" y="${y1 + 17}" text-anchor="middle">${paso * cad < 60 ? nm(i).replace(/^\d+-/, '').replace('Mariposa', 'Marip.') : nm(i)}</text>${b ? `<text class="f" x="${cx}" y="${y1 + 38}" text-anchor="middle" style="fill:var(--${d > 0 ? 'bad' : 'good'})">${d > 0 ? '+' : '−'}${seg(d).replace(paso * cad < 62 ? ' s' : '~', '')}</text>` : ''}` : ''}</g>`; }).join('')}${b ? `<text x="${W / 2}" y="${H - 4}" text-anchor="middle">lo que le sacaba quien ganó, sumado</text>` : ''}`);
  }
  /* pruebas largas (400, 800 y 1500): una línea por nadador, un punto por tramo; abajo = más rápido, como en las demás gráficas. Al deslizar se lee cada tramo */
  function tramosLargos(h, r, dist) {
    const n = r.par.length, tr = p => p.map((t, i) => t - (i ? p[i - 1] : 0)), a = tr(r.par), b = r.gan && r.gan.length === n && r.gan[n - 1] !== r.cs ? tr(r.gan) : null, yo = esc(nom(S.s.n)), m = i => Math.round(dist * i / n), nm = i => `<span class="p-nw">${m(i)} a ${m(i + 1)} m</span>`;
    let f = ''; if (b) { const q = a.map((x, i) => [x - b[i], i]).sort((x, y) => x[0] - y[0]), c = q[0][1], l = q[n - 1][1]; f = `Su tramo más cercano al de quien ganó fue de <b>${nm(c)}</b> (${difH(a[c] - b[c])}) y donde más tiempo se fue, de <b>${nm(l)}</b> (${difH(a[l] - b[l])}).`; }
    h.innerHTML = `<h4>La carrera por tramos</h4><p class="p-sub">Lo que tardó en cada ${m(1)} m. Cuanto más abajo, más rápido.</p>${b ? leyenda([['var(--p-yo)', yo], ['var(--p-otro)', 'Quien ganó']]) : ''}<p class="p-lee" data-lee></p><div class="p-gr"></div>${f ? `<p class="p-frase">${f}</p>` : ''}`;
    const im = /Estilos/.test(r.ev) && n % 4 === 0, g = $('.p-gr', h), W = ancho(g), H = im ? 262 : 244, x0 = 46, x1 = W - 16, y0 = 12, y1 = H - (im ? 48 : 30), vs = [...a, ...(b || [])], mn = Math.min(...vs), mx = Math.max(...vs), pad = Math.max(60, (mx - mn) * .12), lo = mn - pad, hi = mx + pad;
    const X = i => x0 + 8 + i / (n - 1) * (x1 - x0 - 8), Y = c => y1 - (c - lo) / (hi - lo) * (y1 - y0), P = v => v.map((c, i) => X(i) + ' ' + Y(c)), rr = n > 16 ? 2.5 : 4, cada = [100, 200, 300, 500].find(k => k / dist * (x1 - x0) >= 38) || 500;
    const lin = (v, c, w) => `<path d="M${P(v).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>${v.map((x, i) => `<circle class="p-pt" cx="${X(i)}" cy="${Y(x)}" r="${rr}" fill="${c}" style="stroke-width:1.5"/>`).join('')}`;
    g.innerHTML = svg(W, H, `Tiempo de cada ${m(1)} m de ${nom(S.s.n)}${b ? ' y de quien ganó' : ''}`, `${ejeY(lo, hi, Y, x0, x1)}${b ? `<path d="M${P(a).join('L')}L${P(b).reverse().join('L')}Z" fill="var(--p-otro)" opacity=".16"/>${lin(b, 'var(--p-otro)', 2.5)}` : ''}${lin(a, 'var(--p-yo)', 3)}
      ${a.map((_, i) => m(i + 1) % cada ? '' : `<text x="${X(i)}" y="${y1 + 19}" text-anchor="${i === n - 1 ? 'end' : 'middle'}"${i === n - 1 ? ' dx="10"' : ''}>${m(i + 1)}${i === n - 1 ? ' m' : ''}</text>`).join('')}
      ${im ? ['Mariposa', 'Espalda', 'Braza', 'Libre'].map((t, k) => { const i = X(k * n / 4) - 6, j = X((k + 1) * n / 4 - 1) + 6; return `<path class="p-cat" d="M${i} ${H - 20}H${j}"/><text class="p-cat" x="${(i + j) / 2}" y="${H - 6}" text-anchor="middle">${t}</text>`; }).join('') : ''}`);
    const lee = $('[data-lee]', h);
    deslizar(g, a.map((_, i) => X(i)), n - 1, y0, y1, i => { const d = b && a[i] - b[i], t = b && r.par[i] - r.gan[i];
      lee.innerHTML = `De ${nm(i)}: ${yo} <b>${fmt(a[i])}</b>${b ? `, quien ganó <b>${fmt(b[i])}</b> (${difH(d)}). ${i === n - 1 ? 'Al final' : `A los ${m(i + 1)} m`}, ${t > 0 ? 'le sacaba en total' : 'iba por delante'} ${difH(t)}.` : `. Pasó por los ${m(i + 1)} m en <b>${fmt(r.par[i])}</b>.`}`; });
  }
  function veces(h, r) {
    const M = S.s.evs[r.ev].filter(m => m[2] === r.pool), b = Math.min(...M.map(m => m[1]));
    h.innerHTML = `<h4>Sus últimas veces en ${r.ev}</h4>${M.slice(-5).reverse().map(m => `<div class="p-hist"><b>${fmt(m[1])}</b><em>${m[1] === b ? 'su mejor marca' : difH(m[1] - b)}</em><span>${dia(m[0])}, ${esc(m[5])}</span></div>`).join('')}`;
  }

  /* ── franja de la temporada: lo esperado mes a mes con lo que se sabía antes de que nadara la prueba (si no la ha nadado, con lo de hoy: por eso acaba en la previsión), y sus carreras encima (abajo = más rápido) ── */
  const QF = [['p-m', 'Va muy por delante de lo esperado', 'más rápido que 9 de cada 10 en su caso'], ['p-m', 'Va por delante de lo esperado', 'más rápido que 3 de cada 4 en su caso'], ['', 'Va como se esperaba', 'dentro de la franja central'], ['', 'Va algo por detrás de lo esperado', 'entre la franja central y el borde lento'], ['', 'Va por detrás de lo esperado', 'por encima de la franja']];
  /* la prueba que mejor se le da (dónde quedaría entre los de su edad al acabar la temporada) y la que más progresa (frente a su mejor marca del año pasado) */
  function mejores() {
    const L = Object.entries(S.s.mod).map(([k, m]) => ({ev: k.split('|')[0], pool: k.split('|')[1], ...m})), max = (l, f) => l.reduce((a, b) => !a || f(b) > f(a) ? b : a, null), h = z('mej');
    const a = max(L.filter(m => m.pct !== null), m => m.pct), g = m => 1 - m.fin / m.pas, b = max(L.filter(m => m.pas && m.fin < m.pas), g);
    // siempre delante, lo que ha nadado de verdad: este año en esa piscina; si no, el año pasado; si no, en la otra piscina
    const nadado = m => { const en = (p, t) => mejor(S.s, m.ev, p, {t}), o = otra(m.pool), [r, q] = [[en(m.pool, T), 'este año'], [en(m.pool, TA), 'el año pasado'], [en(o, T), 'este año'], [en(o, TA), 'el año pasado']].find(x => x[0]) || []; return r ? `<span class="p-real"><b>${fmt(r[1])}</b>${r[2] === m.pool ? '' : ' ' + pTag(r[2])}<small>su mejor marca<br>${q}, ${(q === 'este año' ? diaC : dia)(r[0])}</small></span>` : '<span class="p-real"><small>aún sin marca</small></span>'; };
    const junta = a && b && a.ev === b.ev && a.pool === b.pool;   // la misma prueba en las dos: una sola tarjeta con las dos frases, no dos casi iguales
    const t = (et, m, p) => `<button class="p-car${junta || !a || !b ? ' sola' : ''}" data-ir="p-prueba" data-ev="${m.ev}" data-pool="${m.pool}">${fr(m.ev)}<span class="n"><small>${et}</small>${m.ev} ${pTag(m.pool)}</span>${nadado(m)}<span class="p-cpre"><span><em>Previsión</em> para final de temporada</span>${pv(m.fin)}<small>${p}</small></span></button>`;
    const fa = a && (a.pct >= 50 ? `Si lo cumple, iría por delante del ${Math.min(99, a.pct)} % de su edad.` : 'Es donde más cerca quedaría de los de su edad.'), baja = b && `bajaría ${difH(b.fin - b.pas)} su mejor marca del año pasado (${fmt(b.pas)}).`;
    h.hidden = !a && !b; h.innerHTML = (junta ? t('La que mejor se le da para su edad y la que más progresa', a, `${fa} Además, ${baja}`) : (a ? t('La que mejor se le da para su edad', a, fa) : '') + (b ? t('La que más progresa', b, `Si lo cumple, ${baja}`) : '')) + `<p class="p-nota p-mejn"><span>Los tiempos <span class="p-pv">escritos así</span> son <b>cálculos</b>, no marcas: salen de lo que ya ha nadado y de cómo progresan los nadadores de su edad y su nivel.</span></p>`;
  }
  function franja() {
    const s = S.s, ev = S.ev, h = z('fra'), V = vista(), po = PNL.piscinaPrev(s, ev, [V.base, ...(V.todo ? [otra(V.base)] : [])].filter(p => s.mod[ev + '|' + p] && s.mod[ev + '|' + p].b), V.base, T), md = po && s.mod[ev + '|' + po]; h.hidden = !po; if (!po) return;
    const hoyD = diaTemp(D.hoy, T), ds = D.modDias, B = md.b, en = (d, j) => { const x = Math.max(ds[0], Math.min(ds[ds.length - 1], d)); let i = 0; while (i < ds.length - 2 && ds[i + 1] < x) i++; return B[i][j] + (B[i + 1][j] - B[i][j]) * (x - ds[i]) / (ds[i + 1] - ds[i]); };
    const M = (s.evs[ev] || []).filter(m => m[4] === T && (m[2] === po || V.todo)).map(m => ({d: diaTemp(m[0], T), f: m[0], cs: m[2] === po ? m[1] : PNL.pasar(m[1], m[2], po, s.g, ev), o: m[2] === po ? null : {cs: m[1], pool: m[2]}, c: m[5]})).filter(m => m.cs)
      // un punto por competición, con su mejor tiempo: las series y la final salían como dos puntos el mismo día y no se entendía
      .reduce((L, m) => { const a = L[L.length - 1]; if (a && a.c === m.c && m.d - a.d < 6) L[L.length - 1] = {...(m.cs < a.cs ? m : a), L: [...a.L, m]}; else L.push({...m, L: [m]}); return L; }, []), u = M[M.length - 1], mas = M.flatMap(m => m.L).filter(m => !m.o).reduce((a, m) => !a || m.cs < a.cs ? m : a, null);
    const zona = u && [0, 1, 3, 4].map(j => en(u.d, j)), n = u ? u.cs <= zona[0] ? 0 : u.cs <= zona[1] ? 1 : u.cs <= zona[2] ? 2 : u.cs <= zona[3] ? 3 : 4 : null, q = s.fan[ev + '|' + po].q, r10 = q[2], r90 = q[18], cam = md.fin - md.pre, cE = (D.franjas[`${s.g}|${ev}|${po}`] || {})[2027 - s.y], yo = esc(nom(s.n)), edad = 2027 - s.y, normal = cE ? cE[3] : null, pas = md.pas || null;
    // la línea de su edad entra en la gráfica salvo que quede tan lejos que aplaste todo lo demás (entonces se dice en el texto)
    const vs = [...B.flatMap(b => [b[0], b[4]]), ...M.map(m => m.cs), r10, r90, ...(pas ? [pas] : [])], a0 = Math.min(...vs), a1 = Math.max(...vs), conEdad = !!normal && Math.max(normal - a1, a0 - normal) <= (a1 - a0) * .8;
    const b0 = conEdad ? Math.min(a0, normal) : a0, b1 = conEdad ? Math.max(a1, normal) : a1;
    // su última carrera frente a las dos referencias: los de su edad y él o ella el año pasado
    const dif = (a, b) => Math.abs(a - b) < 5 ? 'igual que' : `${difH(a - b)} más ${a < b ? 'rápido' : 'lento'} que`;
    const frente = u && (normal || pas) ? ` Es un tiempo ${[normal && `${dif(u.cs, normal)} lo normal a los ${edad} años (${fmt(normal)})`, pas && `${dif(u.cs, pas)} su mejor marca del año pasado (${fmt(pas)})`].filter(Boolean).join(' y ')}.` : '';
    const guia = L => `<ul class="p-guia">${L.filter(Boolean).map(([k, c, t]) => `<li><i class="${k}" style="--c:${c}"></i><span>${t}</span></li>`).join('')}</ul>`;
    h.innerHTML = `<h3>¿Va como se esperaba en ${ev}? ${pTag(po)}</h3><div class="p-gran">${u ? `<b class="${QF[n][0]}">${QF[n][1]}</b>: el ${diaC(u.f)} hizo <b>${ap(u.o)}${fmt(u.cs)}</b> y por esas fechas se esperaba de ${yo} alrededor de ${pv(en(u.d, 2))}.${frente}` : 'Esta temporada aún no la ha nadado. La franja azul enseña lo que se espera cada mes.'}</div>
      ${cajaPrev(md.fin, `${mas ? `Este año ya ha hecho <b>${fmt(mas.cs)}</b>: ${mas.cs - md.fin > 0 ? `la previsión es que aún baje ${difH(md.fin - mas.cs)}` : 'ya está en lo previsto'}. ` : ''}Lo normal es que acabe entre ${pv(r10)} y ${pv(r90)}.${u && Math.abs(cam) >= 10 ? ` En septiembre se calculaba ${pv(md.pre)}: ahora, ${difH(cam)} más ${cam < 0 ? 'rápido' : 'lento'}.` : ''}`)}
      <p class="p-lee" data-lee></p><div class="p-gr"></div>
      <p class="p-guia-t"><b>Cómo leer la gráfica.</b> Cuanto más abajo, más rápido.</p>
      ${guia([normal && ['g-lin', 'var(--p-claro)', `<b>Lo normal a los ${edad} años: ${fmt(normal)}.</b> La mitad de ${s.g === 'F' ? 'las nadadoras' : 'los nadadores'} de su edad acaba la temporada más rápido y la otra mitad más lento. Es la única línea que habla de los demás.`],
        pas && ['g-pto g-pas', 'var(--p-t1)', `<b>Mejor marca de ${yo} el año pasado: ${fmt(pas)}.</b> Va al principio, antes de que empiece esta temporada.`],
        ['g-esp', 'var(--p-banda)', `<b>Lo que se esperaba de ${yo}</b> cada mes (línea) y su margen normal (franja). Si su punto cae en la parte más marcada, va como se esperaba; más abajo, va mejor; más arriba, le está costando más.`],
        ['g-pto', 'var(--p-yo)', `<b>Lo que ${u ? 'ha nadado' : 'nade'} ${yo} este año</b>: un punto por competición, con su mejor tiempo.`],
        ['g-pre', 'var(--p-yo)', `<b>Previsión de hoy</b>, ${u && u.d < 330 ? 'a rayas: hasta dónde se calcula que llegará' : 'en la barra del final'}. Es un cálculo, no un tiempo nadado: por eso su número va siempre ${pv(md.fin)}, en cursiva.`]])}
      <p class="p-nota">Una carrera suelta puede salir floja: lo que cuenta es la tendencia.${normal && !conEdad ? ` La línea de lo normal a su edad (${fmt(normal)}) queda fuera de la gráfica, muy ${normal > a1 ? 'por encima' : 'por debajo'}.` : ''}${M.some(m => m.o) ? ` Punto hueco: nadada en ${pc(otra(po))} y convertida.` : ''}</p><details class="p-como"><summary>¿De dónde sale lo que se esperaba de ${yo}?</summary><p class="p-nota">De sus propias marcas y de cómo suelen progresar los nadadores de su edad que tenían un nivel parecido. La franja es el margen: 8 de cada 10 veces el tiempo cae dentro, y la mitad de las veces en la parte más marcada. ${u ? 'Se calculó antes de que la nadara este año y ya no cambia; la previsión sí se mueve con cada marca nueva' : 'Hasta que la nade se va ajustando con lo que hace en las demás pruebas'}. El cálculo no sabe de entrenos, estirones ni enfermedades.</p></details>`;
    const g = $('.p-gr', h), W = ancho(g), H = mv() ? 300 : 340, x0 = 52, xt = pas ? x0 + 24 : x0, xp = x0 + 12, x1 = W - 14, y0 = 14, y1 = H - 30, d0 = ds[0], d1 = 345, lo = b0 - (b1 - b0) * .05, hi = b1 + (b1 - b0) * .07;
    const ant = pas ? 1 : 0, X = d => xt + (Math.max(d0, Math.min(d1, d)) - d0) / (d1 - d0) * (x1 - xt), Y = c => y1 - (c - lo) / (hi - lo) * (y1 - y0), ban = (a, b, o) => `<path d="M${ds.map((d, i) => X(d) + ' ' + Y(B[i][a])).join('L')}L${ds.map((d, i) => X(d) + ' ' + Y(B[i][b])).reverse().join('L')}Z" fill="var(--p-banda)" opacity="${o}"/>`;
    // lo normal a su edad es una línea de toda la temporada; su marca del año pasado, un punto en una franja propia antes de que empiece esta. Cada una con su nombre o su tiempo pegado
    const refs = `${pas ? `<rect class="p-antes" x="${x0}" y="${y0}" width="${xt - x0}" height="${y1 - y0}"/><line class="p-rej" x1="${xt}" x2="${xt}" y1="${y0}" y2="${y1}"/><text x="${xp}" y="${H - 15}" text-anchor="middle" class="p-antes-t">Año<tspan x="${xp}" dy="11">pasado</tspan></text><path class="p-pas-l" d="M${xp - 7} ${Y(pas)}H${x0}M${xp + 7} ${Y(pas)}H${xt}"/><circle class="p-pas" cx="${xp}" cy="${Y(pas)}" r="4.5"/>` : ''}${conEdad ? `<line class="p-ref" x1="${xt}" x2="${x1}" y1="${Y(normal)}" y2="${Y(normal)}" stroke="var(--p-claro)"/>` : ''}`;
    // el tiempo del año pasado, encima de su punto; debajo si ahí taparía una carrera, la línea de lo esperado o no cabe
    const tp = pas ? fmt(pas) : '', wp = tp.length * 7.6, tapa = y => (y - 11 < y0 - 6 ? 9 : 0) + (y > y1 - 2 ? 9 : 0) + M.filter(m => X(m.d) < x0 + wp + 8 && Y(m.cs) > y - 18 && Y(m.cs) < y + 8).length * 3 + (wp > xt - x0 && Y(B[0][2]) > y - 12 && Y(B[0][2]) < y + 3 ? 1 : 0) + (conEdad && wp > xt - x0 && Y(normal) > y - 13 && Y(normal) < y + 4 ? 2 : 0), yp = pas ? [-11, 20, -19, 28, -27, 36].map(d => Y(pas) + d).reduce((a, b) => tapa(b) < tapa(a) ? b : a) : 0;
    const nombres = (pas ? `<text class="p-pas-t" x="${x0 + 1}" y="${yp}">${tp}</text>` : '') + (conEdad ? `<g class="p-eti"><text y="12">${fmt(normal)}</text></g>` : '');
    g.innerHTML = svg(W, H, `Lo que se esperaba de ${nom(s.n)} cada mes en ${ev}, sus carreras${conEdad ? ', lo normal a su edad' : ''}${pas ? ' y su marca del año pasado' : ''}`, `${ejeY(lo, hi, Y, x0, x1)}${ban(0, 4, .18)}${ban(1, 3, .26)}${refs}<path d="M${ds.map((d, i) => X(d) + ' ' + Y(B[i][2])).join('L')}" fill="none" stroke="var(--p-otro)" stroke-width="2.4"/>
      ${MESES.slice(1, 11).map((m, i) => mv() && i % 2 !== ant ? '' : `<text x="${X((i + 1) * 30.4 + 15)}" y="${H - 8}" text-anchor="middle">${m}</text>`).join('')}
      ${u && u.d < 330 ? `<path d="M${X(u.d)} ${Y(u.cs)}L${X(d1)} ${Y(r10)}V${Y(r90)}Z" fill="var(--p-yo)" opacity=".14"/><path d="M${X(u.d)} ${Y(u.cs)}L${X(d1)} ${Y(md.fin)}" fill="none" stroke="var(--p-yo)" stroke-width="2" stroke-dasharray="5 5" opacity=".8"/>` : ''}${barraPrev(X(d1), Y, {fin: md.fin, a: r10, b: r90})}
      <path d="${M.length > 1 ? 'M' + M.map(m => X(m.d) + ' ' + Y(m.cs)).join('L') : ''}" fill="none" stroke="var(--p-yo)" stroke-width="2" opacity=".6"/>${M.map(m => `<circle class="p-pt" cx="${X(m.d)}" cy="${Y(m.cs)}" r="6" ${m.o ? 'style="fill:var(--p-sup);stroke:var(--p-yo);stroke-width:2.5"' : 'fill="var(--p-yo)"'}/>`).join('')}${nombres}`);
    // el tiempo normal a su edad va pegado a su línea de puntos, encima o debajo, donde menos tape; qué es se dice en la guía
    const cruza = (a, b, x, y, w) => { for (let k = 0; k <= 40; k++) { const px = a[0] + (b[0] - a[0]) * k / 40, py = a[1] + (b[1] - a[1]) * k / 40; if (px > x - 3 && px < x + w + 3 && py > y - 1 && py < y + 15) return 1; } return 0; };
    const etiqueta = () => { const e = $('.p-eti', g); if (!e) return; const P = M.map(m => [X(m.d), Y(m.cs)]), esp = ds.map((d, i) => [X(d), Y(B[i][2])]), sale = u && u.d < 330 ? P[P.length - 1] : null, tope = x1 - 12;
      const w = Math.ceil($('text', e).getComputedTextLength()), yl = Y(normal); let mej = null;
      for (const dy of [-18, 4]) for (let k = 0; k <= 24; k++) { const ini = xt + 9, x = ini + Math.max(0, tope - w - ini) * k / 24, y = yl + dy; if (y < -8 || y + 14 > y1 + 4) continue;
          const c = P.filter(q => q[0] > x - 9 && q[0] < x + w + 9 && q[1] > y - 9 && q[1] < y + 23).length * 100 + esp.slice(1).reduce((a, q, i) => a || cruza(esp[i], q, x, y, w), 0) * 12 + P.slice(1).reduce((a, q, i) => a || cruza(P[i], q, x, y, w), 0) * 12 + (sale ? cruza(sale, [X(d1), Y(md.fin)], x, y, w) * 12 : 0) + (pas && x < x0 + wp + 6 && yp > y - 2 && yp - 11 < y + 16 ? 100 : 0) + (dy > 0 ? 2 : 0) + k * .1;
          if (!mej || c < mej.c) mej = {c, x, y, w}; }
      if (mej) e.setAttribute('transform', `translate(${mej.x} ${mej.y})`); };
    const pasos = [...new Set([...ds.map(d => Math.min(d, 330)), ...M.map(m => Math.max(d0, m.d))])].sort((a, b) => a - b).concat(d1), lee = $('[data-lee]', h);
    deslizar(g, [...(pas ? [xp] : []), ...pasos.map(X)], ant + (u ? pasos.indexOf(Math.max(d0, u.d)) : Math.max(0, pasos.findIndex(d => d >= hoyD))), y0, y1, i => { if (i < ant) { lee.innerHTML = `Temporada pasada: la mejor marca de ${yo} fue <b>${fmt(pas)}</b>.`; return; } const d = pasos[i - ant], m = M.find(m => Math.max(d0, m.d) === d);
      lee.innerHTML = d === d1 ? `Previsión para final de temporada: ${pv(md.fin)}, entre ${pv(r10)} y ${pv(r90)}.` : `${diaC(fechaTemp(d, T))}: de ${yo} ${d > hoyD ? 'se espera' : 'se esperaba'} ${pv(en(d, 2))}, con un margen normal de ${pv(en(d, 0))} a ${pv(en(d, 4))}.${m ? ` Hizo <b>${ap(m.o)}${fmt(m.cs)}</b>${m.o ? ` (${fmt(m.o.cs)} en ${pc(m.o.pool)})` : ''}, ${esc(corto(m.c))}.${m.L.length > 1 ? ` La nadó ${m.L.length} veces: ${m.L.map(x => fmt(x.o ? x.o.cs : x.cs)).join(' y ').replace(/ y (?=.* y )/g, ', ')}. El punto es la mejor.` : ''}` : ''}`; });
    const sv = g.firstElementChild; $$('.p-eti', sv).forEach(e => sv.insertBefore(e, sv.lastElementChild)); etiqueta();   // por encima de la raya que se desliza y por debajo de la zona que recibe el dedo
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => sv.isConnected && etiqueta());
  }

  /* ── el camino de un referente del club en la misma prueba, sobre las mismas curvas por edad ── */
  function referente() {
    const s = S.s, ev = S.ev, h = z('ref'), L = s.ref[ev] || [], V = vista(), C = D.franjas[s.g + '|' + ev + '|' + V.base]; h.hidden = !L.length || !C; if (h.hidden) { h.innerHTML = ''; return; }
    const r = L[S.ref] || L[0], ir = L.indexOf(r), nr = x => x.n.split(' ').slice(0, -1).join(' ') || x.n, n1 = nr(r), yo = nom(s.n), edad = 2027 - s.y, eds = Object.keys(C).map(Number), e0 = Math.min(...eds), e1 = Math.max(...eds), otr = otra(V.base), iB = V.base === '25m' ? 1 : 3, iO = 4 - iB;
    const cam = r.h.map(x => { const a = x[iB] || null, b = V.todo && x[iO] ? PNL.pasar(x[iO], otr, V.base, s.g, ev) : null, u = b && (!a || b < a); return a || b ? {t: x[0], e: 2000 + +x[0].slice(2) - r.y, cs: u ? b : a, f: u ? x[iO + 1] : x[iB + 1], o: u ? {cs: x[iO], pool: otr} : null} : null; }).filter(x => x && x.e >= e0 && x.e <= e1);
    if (cam.length < 3) { h.hidden = true; h.innerHTML = ''; return; }
    const mio = D.temps.map(t => ({t, e: 2000 + +t.slice(2) - s.y, m: mejor(V.v, ev, V.base, {t})})).filter(x => x.m && x.e >= e0 && x.e <= e1), zona = x => zonaE(C[x.e], x.cs);
    const Z = cam.map(zona), mx = Math.max(...Z), iM = Z.indexOf(mx), igual = cam.find(x => x.e === edad), md = previsto(V), pri = cam[0], ult = cam[cam.length - 1];
    const cuento = iM === 0 ? `Desde los ${pri.e} años ya estaba <b>${ZN[mx]}</b> de su edad.` : `A los ${pri.e} años estaba <b>${ZN[Z[0]]}</b>. A los ${cam[iM].e} ya nadaba <b>${ZN[mx]}</b> de su edad.`;
    h.innerHTML = `<h2>Cómo fue el camino de ${esc(n1)}</h2><p class="p-sub">Uno de los referentes del club en ${ev}${r.act ? ', y sigue nadando con nosotros' : `. Su última marca en esta prueba es de la ${nomT(r.h[r.h.length - 1][0])}`}.</p><div class="p-caja">
      ${L.length > 1 ? `<div class="p-seg p-refs">${L.map((x, i) => `<button data-ref="${i}" class="${i === ir ? 'on' : ''}" aria-pressed="${i === ir}">${esc(nr(x))}</button>`).join('')}</div>` : ''}
      <h3>${ev}, de los ${pri.e} a los ${ult.e} años ${V.todo && cam.some(x => x.o) ? '<span class="pool-tag">25 y 50 m juntas</span>' : pTag(V.base)}</h3><div class="p-gran">${cuento}</div>
      ${igual ? `<p class="p-frase">A los ${edad} años, la edad de ${esc(yo)}, acabó la temporada en <b>${ap(igual.o)}${fmt(igual.cs)}</b>.${md && Math.abs(md.fin / igual.cs - 1) < .1 ? ` A ${esc(yo)} se le calcula para este año ${pv(md.fin)}.` : ''}</p>` : ''}
      <div class="p-cara" data-lee></div><div class="p-gr"></div>
      <p class="p-nota">Cada punto es su mejor marca de esa temporada. Es un ejemplo de cómo se puede llegar, no una previsión: cada nadador tiene su ritmo.${cam.some(x => x.o) ? ` Punto hueco: la nadó en ${pc(otr)} y aquí va convertida.` : ''}</p></div>`;
    const g = $('.p-gr', h), W = ancho(g), H = mv() ? 369 : 409, x0 = 52, x1 = W - 30, y0 = 12, y1 = H - 49, vs = [...eds.flatMap(e => [C[e][0], C[e][5]]), ...cam.map(x => x.cs), ...mio.map(x => x.m[1])], lo = Math.min(...vs) * .945, hi = Math.max(...vs) * 1.01, X = e => x0 + 6 + (e - e0) / (e1 - e0) * (x1 - x0 - 6), Y = escalaE(lo, hi, y0, y1);
    const F = franjasEdad(C, eds, X, Y, W, x1, [...cam.map(x => [X(x.e), Y(x.cs)]), ...mio.map(x => [X(x.e), Y(x.m[1])])]), lin = (P, c, w) => `<path d="M${P.map(p => X(p[0]) + ' ' + Y(p[1])).join('L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>${P.map(p => `<circle class="p-pt" cx="${X(p[0])}" cy="${Y(p[1])}" r="5.5" style="${p[2] ? `fill:var(--p-sup);stroke:${c};stroke-width:2.5` : `fill:${c}`}"/>`).join('')}`;
    g.innerHTML = svg(W, H, `Marcas de ${r.n} en ${ev} a cada edad`, `${ejeY(lo, hi, Y, x0, x1)}${F.fondo}${ejeEdad(eds, X, H, edad, x1)}${lin(cam.map(x => [x.e, x.cs, x.o]), 'var(--p-otro)', 3)}${mio.length ? lin(mio.map(x => [x.e, x.m[1], x.m[7]]), 'var(--p-yo)', 3) : ''}${F.rot}`);
    // cara a cara a la edad elegida: el tiempo de cada uno y la diferencia ya calculada. Empieza en la última edad en que la nadaron los dos
    const lee = $('[data-lee]', h), dos = cam.filter(x => mio.some(y => y.e === x.e)).pop(), i0 = eds.indexOf(dos ? dos.e : igual ? edad : cam[iM].e);
    const fila = (c, k, n, te, sub, t, o, d) => `<tr><th scope="row"><i class="${k}" style="--c:${c}"></i><span>${n}${te ? `<small class="te">Temporada ${nomT(te)}</small>` : ''}${sub ? `<small>${sub}</small>` : ''}</span></th><td class="t">${t}${o ? `<small>${fmt(o.cs)} en ${pc(o.pool)}</small>` : ''}</td><td class="d">${d}</td></tr>`;
    const va = (q, x, y) => { const d = x - y; return `<small>${q}</small>` + (Math.abs(d) < 1 ? 'igual' : `${difH(d)} más ${d < 0 ? 'rápido' : 'lento'}`); };
    deslizar(g, eds.map(X), Math.max(0, i0), y0, y1, i => { const e = eds[i], a = cam.find(x => x.e === e), b = mio.find(x => x.e === e), nr = C[e][3], tb = b && b.m[1];
      lee.innerHTML = `<table><caption>A los ${e} años</caption><tbody>${
        fila('var(--p-yo)', '', esc(yo), b && b.t, b ? ZC[zonaE(C[e], tb)] : '', b ? ap(b.m[7]) + fmt(tb) : '–', b && b.m[7], b ? '' : e > edad ? 'aún no tiene esa edad' : 'no la nadó')}${
        fila('var(--p-otro)', '', esc(n1), a && a.t, a ? ZC[zona(a)] : '', a ? ap(a.o) + fmt(a.cs) : '–', a && a.o, !a ? 'no la nadó' : b ? va(`${esc(yo)} va`, tb, a.cs) : va('frente a lo normal', a.cs, nr))}${
        fila('var(--p-claro)', 'p-disc', 'Lo normal', D.temps[D.temps.indexOf(T) - 1], '', fmt(nr), null, b ? va(`${esc(yo)} va`, tb, nr) : '')}</tbody></table>`; });
  }

  /* ── 2a. evolución: todas las temporadas sobre el mismo calendario ── */
  function evolucion() {
    const s = S.s, ev = S.ev, h = z('evo'), V = vista(), M = V.v.evs[ev];
    if (!M.length) { h.innerHTML = `<h3>De dónde viene en ${ev}</h3><p class="p-sub">Sin marcas en esta piscina.</p>`; return; }
    const ts0 = [...new Set(M.map(m => m[4]))].sort(), ts = ts0.slice(ts0.includes(T) ? -4 : -3), hoyD = diaTemp(D.hoy, T), mAct = mejor(V.v, ev, V.base, {t: T}), R = hoyFin() ? null : previsto(V), ver = !!R, pAnt = mejor(V.v, ev, V.base, {t: TA}), sale = mAct ? mAct[1] : pAnt ? pAnt[1] : R && R.fin;
    // lo que se espera al acabar la temporada; si ya lo ha hecho, se dice
    const prev = !ver || !z('fra').hidden ? '' : cajaPrev(R.fin, `Lo normal es que acabe entre ${pv(R.a)} y ${pv(R.b)}.`);
    const ser = ts.map(t => { const l = M.filter(m => m[4] === t).map(m => [diaTemp(m[0], t), m[1], m[7]]); let b = [0, Infinity]; return {t, l, e: l.map(x => { if (x[1] < b[1]) b = x; return [x[0], b[1], b[2]]; })}; }), act = ts.includes(T), viejas = ts.filter(t => t !== T);
    // en la gráfica, esta temporada y UNA de las otras (se elige tocando su fila): con todas a la vez no se entendía
    const cmp = viejas.includes(S.cmp) ? S.cmp : viejas[viejas.length - 1], enG = ser.filter(x => x.t === T || x.t === cmp), cT = x => x.t === T ? 'var(--p-yo)' : 'var(--p-t1)', fin = x => x.e[x.e.length - 1];
    h.innerHTML = `<h3>De dónde viene en ${ev} ${V.tag}</h3><div class="p-gran" data-z="gr"></div><div class="p-ts" data-z="ts" style="--n:${ser.length}"></div>${viejas.length > 1 ? `<p class="p-nota p-elige">Toca una temporada para compararla con ${act ? 'la de ahora' : 'las demás'} en la gráfica.</p>` : ''}${prev}<div class="p-gr"></div>
      <p class="p-nota">Cada línea es su mejor marca hasta ese día y cada punto, un día en que la bajó. Cuanto más abajo, más rápido. ${mv() ? 'Desliza el dedo' : 'Pasa el ratón'} para ver qué tiempo tenía ese mismo día en cada temporada.${notaMez(V)}${ver ? ` A rayas, la previsión para final de temporada: ${pv(R.fin)}, entre ${pv(R.a)} y ${pv(R.b)}. Es un cálculo del modelo del club, no un tiempo nadado.` : ''}</p>${comoConv(V)}`;
    const g = $('.p-gr', h), W = ancho(g), H = mv() ? 270 : 330, x0 = 52, x1 = W - 10, y0 = 12, y1 = H - 30, vals = [...enG.flatMap(x => x.e.map(l => l[1])), ...(ver ? [R.a, R.b, sale] : [])]; let lo = Math.min(...vals), hi = Math.max(...vals); const ma = Math.max(40, (hi - lo) * .08); lo -= ma; hi += ma;
    const X = d => x0 + Math.max(0, Math.min(364, d)) / 364 * (x1 - x0), Y = c => y1 - (c - lo) / (hi - lo) * (y1 - y0);
    // solo los días en que bajó su marca; dos seguidos (series y final) cuentan como uno
    const baja = x => x.e.filter((p, k) => !k || p[1] < x.e[k - 1][1]).filter((p, k, A) => !A[k + 1] || A[k + 1][0] - p[0] > 4);
    const linea = x => { let d = ''; const e = baja(x); e.forEach(([q, c], k) => { d += k ? `H${X(q)}V${Y(c)}` : `M${X(q)} ${Y(c)}`; }); d += `H${X(Math.max(x.t === T ? hoyD : 364, x.e[x.e.length - 1][0]))}`; return `<path d="${d}" fill="none" stroke="${cT(x)}" stroke-width="${x.t === T ? 3 : 2}" stroke-linejoin="round"/>${e.map(([q, c, o]) => `<circle ${o ? 'class="p-hu"' : 'class="p-pt"'} cx="${X(q)}" cy="${Y(c)}" r="${x.t === T ? 5.5 : 4}" ${o ? `fill="var(--p-sup)" stroke="${cT(x)}" stroke-width="2"` : `fill="${cT(x)}"`}/>`).join('')}${x.t === T ? '' : `<text class="p-evt" x="${x1 - 14}" y="${Y(fin(x)[1]) - 8}" text-anchor="end">${nomT(x.t)}</text>`}`; };
    g.innerHTML = svg(W, H, `Mejor marca a lo largo de cada temporada en ${ev}`, `${ejeY(lo, hi, Y, x0, x1)}${MESES.map((m, i) => mv() && i % 2 ? '' : `<text x="${X(i * 30.4 + 15)}" y="${H - 8}" text-anchor="middle">${m}</text>`).join('')}
      ${ver ? `<path d="M${X(hoyD)} ${Y(sale)}L${X(364)} ${Y(R.a)}V${Y(R.b)}Z" fill="var(--p-yo)" opacity=".14"/><path d="M${X(hoyD)} ${Y(sale)}L${X(364) - 3} ${Y(R.fin)}" fill="none" stroke="var(--p-yo)" stroke-width="2" stroke-dasharray="5 5"/>${barraPrev(X(364) - 3, Y, R)}` : ''}${enG.map(linea).join('')}<line class="p-cur" y1="${y0}" y2="${y1}" stroke="var(--p-tx)" opacity=".6"/>${enG.map((x, i) => `<circle class="p-cur" data-cp="${i}" r="6" fill="${cT(x)}" stroke="var(--p-tx)" stroke-width="2.5"/>`).join('')}<rect x="${x0}" y="0" width="${x1 - x0}" height="${H}" fill="transparent"/>`, 'style="touch-action:pan-y"');
    const cur = $('.p-cur', g), cps = $$('[data-cp]', g), gr = z('gr'), en = d => { cur.setAttribute('x1', X(d)); cur.setAttribute('x2', X(d));
      const hasta = x => { const e = x.e.filter(p => p[0] <= d); return e.length ? e[e.length - 1] : null; }, f = diaC(fechaTemp(d, T)), a = ser.find(x => x.t === T), fut = d > hoyD, v = a ? fut ? fin(a) : hasta(a) : null;   // en fechas que aún no han llegado se compara con su marca de hoy
      enG.forEach((x, i) => { const w = x.t === T && fut ? null : hasta(x), c = cps[i]; c.style.display = w ? '' : 'none'; if (w) { c.setAttribute('cx', X(d)); c.setAttribute('cy', Y(w[1])); } });
      gr.innerHTML = `<b>${f}</b>: ${fut ? a ? 'lo que tenía ese día otros años, frente a su marca de hoy.' : 'lo que tenía ese día otros años.' : ser.length > (a ? 1 : 0) ? 'el tiempo que tenía ese mismo día cada temporada.' : 'es su primera temporada en esta prueba.'}`;
      z('ts').innerHTML = [...ser].reverse().map(x => { const yo = x.t === T, w = yo ? v : hasta(x), q = w && v && !yo ? w[1] - v[1] : null, u = fin(x);
        const el = !yo && viejas.length > 1; return `<div class="${yo ? 'yo' : x.t === cmp ? 'cmp' : 'no'}"${el ? ` data-cmp="${x.t}" role="button" tabindex="0" aria-pressed="${x.t === cmp}"` : ''} style="--c:${cT(x)}"><span class="t"><i></i>${nomT(x.t)}</span><b>${w ? ap(w[2]) + fmt(w[1]) : '—'}</b><span class="d">${!w ? 'aún sin nadarla' : yo ? fut ? 'marca de hoy' : 'esta temporada' : q === null ? '' : q > 0 ? `ahora ${difH(-q)} más rápido` : q < 0 ? (fut ? `hoy le faltan ${faltaH(q)}` : `ahora ${difH(-q)} por detrás`) : 'igual que ahora'}</span><small>${[yo ? '' : `acabó en ${ap(u[2])}${fmt(u[1])}`, w && w[2] ? `hizo ${fmt(w[2].cs)} en ${pc(w[2].pool)}` : ''].filter(Boolean).join(' · ')}</small></div>`; }).join(''); };
    const elige = e => { const b = e.target.closest('[data-cmp]'); if (!b || b.dataset.cmp === cmp) return; S.cmp = b.dataset.cmp; evolucion(); const f = $(`[data-cmp="${S.cmp}"]`, h); if (f && e.type === 'keydown') f.focus(); };
    z('ts').onclick = elige; z('ts').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elige(e); } };
    en(hoyD); const mover = e => { const b = g.firstElementChild.getBoundingClientRect(); en(Math.round(Math.max(0, Math.min(364, ((e.clientX - b.left) / b.width * W - x0) / (x1 - x0) * 364)))); }, zo = $('rect', g); zo.onpointermove = mover; zo.onpointerdown = mover; zo.onpointerleave = e => { if (e.pointerType === 'mouse') en(hoyD); };
  }

  /* ── 2b. puesto entre los de su año ── */
  function posicion() {
    const s = S.s, rk = s.rk[T] || {}, ant = s.rk[TA] || {}, h = z('pos'), A = ['España', 'Andalucía', 'Málaga'], pct = x => x[1] > 1 ? (x[0] - 1) / (x[1] - 1) * 100 : 0;
    const f = Object.entries(rk).filter(([, r]) => r[S.amb] && r[S.amb][0]).map(([ev, r]) => ({ev, p: r[S.amb], a: ant[ev] && ant[ev][S.amb] && ant[ev][S.amb][0] ? ant[ev][S.amb] : null})).sort((a, b) => pct(a.p) - pct(b.p)), m = f[0], k = ['es', 'an', 'ma'][S.amb], g = m && ((s2().ev || []).find(e => e.e === m.ev) || {rk: {}}).rk.y, l = g && g[k];
    // el otro puesto que ve en la web, con su explicación: si no, parecen dos datos que se contradicen
    const dos = l && (l[0] !== m.p[0] || l[1] !== m.p[1]) ? `<p class="p-nota"><b>¿Has visto otro puesto?</b> En Rankings sale ${l[0]}º de ${l[1]} en ${m.ev} porque allí cuentan las marcas de la temporada pasada y las de esta. Aquí solo las hechas desde septiembre: ${m.p[0]}º de ${m.p[1]}.</p>` : '';
    h.innerHTML = `<h3>Su puesto esta temporada</h3><p class="p-sub">Solo entre ${s.g === 'F' ? 'las nacidas' : 'los nacidos'} en ${s.y}, como ${s.g === 'F' ? 'ella' : 'él'}. No es toda la categoría.</p><div class="p-gran">${m ? `Su mejor puesto en ${A[S.amb]} es en <b>${m.ev}</b>: <b>${m.p[0]}º</b> de ${m.p[1]}.` : 'Aún no tiene puestos esta temporada.'}</div>
      <div class="p-seg">${A.map((a, i) => `<button data-amb="${i}" class="${i === S.amb ? 'on' : ''}">${a}</button>`).join('')}</div>${f.length ? '<div class="p-ejes"><span></span><span><span>primero</span><span>último</span></span><span></span></div>' : ''}
      ${f.map(x => `<button class="p-pos" data-ev="${x.ev}" data-ir="p-prueba" data-tip="${x.ev}: ${x.p[0]}º de ${x.p[1]}${x.a ? `\nEn la 25-26 acabó ${x.a[0]}º de ${x.a[1]}` : ''}"><span class="n">${fr(x.ev)}${x.ev}</span><span class="p-via">${x.a ? `<u style="left:${pct(x.a)}%"></u>` : ''}<i style="left:${pct(x.p)}%"></i></span><span class="v"><b>${x.p[0]}º</b> de ${x.p[1]}</span></button>`).join('')}
      <p class="p-nota">Punto lleno: esta temporada. Círculo hueco: cómo acabó la 25-26. Aún quedan nadadores por marcar tiempo este año, así que el puesto se moverá.</p>${dos}<a class="p-lb" href="${fichaHref(s2(), 'ranking')}">Ver el ranking completo</a>`;
  }
  const s2 = () => SW[S.s.id] || {id: S.s.id};

  /* ── 2c. lo normal a cada edad y sus saltos ── */
  const de10 = p => p >= 90 ? 'más que 9 de cada 10' : p >= 75 ? 'más que 3 de cada 4' : p >= 60 ? 'algo más de lo normal' : p >= 40 ? 'lo normal' : p >= 25 ? 'algo menos de lo normal' : 'menos de lo normal';
  function crecer() {
    const s = S.s, ev = S.ev, V = vista(), C = D.franjas[s.g + '|' + ev + '|' + V.base], h = z('edad'), edad = 2027 - s.y, tip = V.tip;
    // sus saltos: con las dos piscinas juntas, el de la piscina en la que acabó mejor cada temporada (siempre con marcas reales)
    const sj = {}; for (const p of V.todo ? ['25m', '50m'] : [V.base]) for (const x of s.saltos[ev + '|' + p] || []) { const q = V.paso(x[3], p) ?? x[3]; if (!sj[x[0]] || q < sj[x[0]].q) sj[x[0]] = {q, p, x}; }
    const sal = Object.keys(sj).sort().reverse().map(t => [...sj[t].x.slice(0, 5), sj[t].p]);
    const eds = C ? Object.keys(C).map(Number) : [], pts = D.temps.map(t => ({t, e: 2000 + +t.slice(2) - s.y, m: mejor(V.v, ev, V.base, {t})})).filter(x => x.m);
    const cab = `<h2>Cómo progresa para su edad</h2><p class="p-sub">Como las curvas de crecimiento del pediatra, pero con tiempos. Las franjas salen de todos los que nadaron cada prueba en España la temporada pasada; los saltos, de ${D.nPar.toLocaleString('es')} comparaciones de un año al siguiente, de ${D.nNad.toLocaleString('es')} nadadores desde 2013.</p>`;
    if (!C || !pts.length) { h.innerHTML = cab + `<div class="p-caja"><p class="p-sub" style="margin:0">No hay bastantes datos de ${ev} en ${pm(V.base)} para dibujar la curva.</p></div>`; return; }
    const act = pts.find(p => p.t === T), ed = C[edad], R = hoyFin() ? null : previsto(V), e0 = Math.min(...eds), e1 = Math.max(...eds);
    const donde = act && ed ? ZN[zonaE(ed, act.m[1])] : null;
    h.innerHTML = cab + `<div class="p-g p-g2"><div class="p-caja"><h3>${ev}, de los ${e0} a los ${e1} años ${V.tag}</h3><div class="p-gran">${donde ? `Con <b>${ap(act.m[7])}${fmt(act.m[1])}</b> ${zonaE(ed, act.m[1]) > 2 ? 'ya está' : 'está'} <b>${donde}</b> de su edad.` : `Esta temporada aún no la ha nadado${V.todo ? '' : ` en ${pm(V.base)}`}.`}</div>
      ${leyenda([['var(--p-yo)', esc(nom(s.n))], ['var(--p-claro)', 'lo normal', 'p-disc'], ...(R ? [['var(--p-yo)', 'su previsión (cálculo)', 'p-b1']] : [])])}<p class="p-lee" data-lee></p><div class="p-gr"></div><p class="p-nota">${mv() ? 'Desliza el dedo' : 'Pasa el ratón'} por la gráfica para ver cada edad. Cuanto más abajo, más rápido. La edad es la que cumple en la temporada; debajo, su categoría según las edades de ahora. Son nadadores que compiten, no niños en general.${notaMez(V)}</p>${comoConv(V)}</div>
      <div class="p-caja"><h3>Sus saltos hasta ahora</h3><p class="p-sub">Lo que bajó de un año al siguiente, comparado con quienes tenían su edad y una marca parecida.</p>${sal.length ? `` + sal.map(([t, e, a, b, p, pl]) => `<div class="p-hist"><b>A los ${e} años (${nomT(t)})</b><em>${difH(b - a)}</em><span>${fmt(a)} → ${fmt(b)}${V.mez ? ` en ${pc(pl)}` : ''}</span><span class="d">${p >= 90 ? 'Fuera de lo normal: ' : ''}${de10(p)}</span></div>`).join('') : '<p class="p-sub">Hacen falta dos temporadas seguidas en esta prueba.</p>'}</div></div>`;
    const g = $('.p-gr', h), W = ancho(g), H = mv() ? 369 : 409, x0 = 52, x1 = W - 30, y0 = 10, y1 = H - 49, vs = [...eds.flatMap(e => [C[e][0], C[e][5]]), ...pts.map(p => p.m[1]), ...(R ? [R.a, R.b] : [])], lo = Math.min(...vs) * .945, hi = Math.max(...vs) * 1.01, X = e => x0 + 6 + (e - e0) / (e1 - e0) * (x1 - x0 - 6), Y = escalaE(lo, hi, y0, y1), P = pts.filter(p => p.e >= e0 && p.e <= e1);
    const F = franjasEdad(C, eds, X, Y, W, x1, P.map(p => [X(p.e), Y(p.m[1])]));
    g.innerHTML = svg(W, H, `Marcas normales por edad en ${ev}`, `${ejeY(lo, hi, Y, x0, x1)}${F.fondo}
      ${ejeEdad(eds, X, H, edad, x1)}${R && edad >= e0 && edad <= e1 ? barraPrev(X(edad), Y, R) : ''}
      <path d="${P.length ? 'M' : ''}${P.map(p => X(p.e) + ' ' + Y(p.m[1])).join('L')}" fill="none" stroke="var(--p-yo)" stroke-width="3" stroke-linejoin="round"/>${P.map(p => `<circle class="p-pt" cx="${X(p.e)}" cy="${Y(p.m[1])}" r="6" ${p.m[7] ? 'style="fill:var(--p-sup);stroke:var(--p-yo);stroke-width:2.5"' : 'fill="var(--p-yo)"'}/>`).join('')}${F.rot}`);
    const lee = $('[data-lee]', h), ult = P.length ? Math.max(...P.map(p => p.e)) : edad;
    deslizar(g, eds.map(X), Math.max(0, eds.indexOf(ult)), y0, y1, i => {
      const e = eds[i], p = P.find(p => p.e === e), n = C[e][3], d = p && p.m[1] - n;
      lee.innerHTML = (p ? `A los ${e} años (${nomT(p.t)}) hizo <b>${ap(p.m[7])}${fmt(p.m[1])}</b>${real(p.m[7])}. ` : `A los ${e} años${e === edad ? ', esta temporada, aún sin marca' : ''}. `) + `Lo normal es <b>${fmt(n)}</b>${p ? (d < 0 ? `: iba ${difH(d)} más rápido` : d > 0 ? `: iba ${difH(d)} por detrás` : ', justo lo suyo') : ''}.` + (e === edad && R ? ` Su previsión para final de temporada es ${pv(R.fin)}, entre ${pv(R.a)} y ${pv(R.b)}.` : ` El 10 % más rápido baja de ${fmt(C[e][1])}.`);
    });
  }

  /* ── 3. campeonatos ── */
  const unir = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : L[0];
  function estadoMeta(s, c) {
    if (c.rk) { const m = c.rk.me; if (!m) return ['', 'Sin puntos todavía']; const sin = c.rk.pruebas.filter((e, i) => !m.ev[i]); if (sin.length && m.pts >= c.rk.corte) return ['', `Le falta nadar ${unir(sin)}`]; return m.pts >= c.rk.corte ? ['p-m', `Hoy entra: ${m.pos}º, van ${c.rk.plazas}`] : ['', `Le faltan ${c.rk.corte - m.pts} puntos`]; }
    if (c.min) { const F = filas(s, c, D.cal), ok = F.filter(r => r.ok).length; if (ok) return ['p-m', `${ok} ${ok > 1 ? 'mínimas conseguidas' : 'mínima conseguida'}`]; const p = F.find(r => r.pct !== null); return ['', p ? `Más cerca: ${p.ev}, faltan ${seg(p.gap)}` : 'Sin marca válida todavía']; }
    return ['', c.id === 'es-ccaa' ? 'Por convocatoria' : c.id === 'an-fan' ? 'Por ranking, sin mínima' : 'Sin mínima'];
  }
  function metas() {
    const s = S.s, L = s.ctos, h = z('obj'), M = z('metas'), xs = M.scrollLeft; if (!L.length) { $('#p-objetivos').hidden = true; return; }
    if (!S.meta) S.meta = L[0].id;
    M.innerHTML = L.map(c => `<button class="p-meta${c.id === S.meta ? ' on' : ''}" data-meta="${c.id}" aria-pressed="${c.id === S.meta}">${esc(abre(c))}</button>`).join(''); M.scrollLeft = xs; aLaVista(M); 
    const c = L.find(x => x.id === S.meta) || L[0], E = z('esc'); E.hidden = !(c.rk || c.min);
    if (c.rk) { porRanking(c, h); escalones(c, E); } else if (c.min) { porMinima(c, h); escalones(c, E); }
    else h.innerHTML = `<div class="p-caja"><h3>${esc(c.nombre)}</h3><p class="p-sub" style="margin:8px 0 0">${c.ft ? esc(c.ft) : dia(c.d1)}. ${esc(c.regla || estadoMeta(s, c)[1] + '.')} ${esc(c.lugar)}</p></div>`;
  }
  const mejorOtraVez = (ev) => `<button class="p-lb" data-ev="${ev}" data-ir="p-temporada">Ver su evolución</button>`;
  function porMinima(c, h) {
    const s = S.s, F = filas(s, c, D.cal), con = consejos(F), vis = F.filter(r => r.ok || r.pct !== null || r.vieja || s.evs[r.ev]), max = 25, X = p => Math.max(2, 100 - Math.min(max, Math.max(0, p)) / max * 98), ok = F.filter(r => r.ok), cierra = c.ins || c.hasta || c.d1, sel = vis.find(r => r.ev === S.ev) || con[0] && con[0].r || vis[0], cerc = vis.find(r => r.pct !== null);
    // Andalucía tiene mínima A (entra) y B (entra si quedan plazas); en España hay una sola por prueba, con un tiempo para cada piscina
    const dosM = Object.values(c.min).some(p => ['25m', '50m'].some(k => p[k][0] && p[k][1])), la = r => c.min[r.ev][r.pool][0] && c.min[r.ev][r.pool][1] ? ' B' : '';
    const logrado = r => { const A = la(r) ? c.min[r.ev][r.pool][0] : r.meta; return r.ok === 'B' && la(r) ? `para la A faltan ${faltaH(r.marca - A)}` : `le sobran ${sobraH(A - r.marca)}`; };
    const cuales = dosM ? '<b>Hay dos mínimas.</b> Con la <b>A</b> entra; con la <b>B</b>, que es más fácil, solo si quedan plazas libres. Donde pone cuánto falta, es para la B.' : '<b>Hay una sola mínima por prueba</b>, sin A ni B. Cada piscina, la de 25 m y la de 50 m, tiene su tiempo y vale hacerla en cualquiera de las dos.';
    const fila = r => { const v = !r.ok && r.pct === null && r.vieja, n = nivel(r.p); return `<button class="p-fila${sel && r.ev === sel.ev ? ' on' : ''}" data-ev="${r.ev}"><span class="n">${fr(r.ev)}${r.ev}</span><span class="p-nado" data-tip="${r.marca ? `Su marca válida: ${fmt(r.marca)}\n${dia(r.fecha)}, ${pc(r.pool)}\nMínima: ${fmt(r.meta)}` : v ? `Su mejor marca, ${fmt(r.vieja.cs)}, es del ${dia(r.vieja.f)}\nYa no cuenta por fecha\nMínima: ${fmt(r.vieja.meta)}` : 'Sin marca'}"><i class="${r.ok ? 'ok' : v ? 'v' : ''}" style="left:${r.ok ? 100 : X(r.pct !== null ? r.pct : v ? r.vieja.pct : 99)}%"></i></span>
      <span class="q">${r.ok ? `<b>${fmt(r.marca)}</b><small>${logrado(r)}</small>` : r.pct !== null ? `<b>faltan ${faltaH(r.gap)}</b><small>${fmt(r.marca)} → ${fmt(r.meta)}${la(r)}</small>` : `<b>sin marca válida</b><small>mínima${la(r)} ${fmt(r.meta)}</small>`}</span><span class="p-niv ${r.ok ? 'okk' : n[0]}">${r.ok ? 'Mínima' + (c.min[r.ev]['25m'][1] && c.min[r.ev]['25m'][0] ? ' ' + r.ok : '') : r.p === null ? 'Sin datos' : uno(r.p)}</span></button>`; }, TOPE = mv() ? 6 : 12;
    h.innerHTML = `<div class="p-g p-g3"><div class="p-caja"><h3>${esc(c.nombre)}</h3><p class="p-sub">${c.ft ? esc(c.ft) : diaC(c.d1) + ' al ' + dia(c.d2)}${c.lugar ? ', ' + esc(c.lugar) : ''}. Cuentan las marcas desde el ${dia(c.desde || '2026-01-01')}${c.ins ? ` y la inscripción cierra el ${dia(c.ins)}` : c.hasta ? ` hasta el ${dia(c.hasta)}` : ''}.</p><p class="p-cual">${cuales}</p>${vis.length ? `<p class="p-cual"><b>El dato de la derecha</b> («1 de cada 7») es de toda España, no del club: cuántos nadadores con su misma marca y edad consiguieron esa mínima en una temporada.</p>` : ''}
      ${vis.slice(0, TOPE).map(fila).join('') || '<p class="p-sub">Todavía no ha nadado ninguna de las pruebas de este campeonato.</p>'}${vis.length > TOPE ? `<details class="p-mas"><summary>Ver las otras ${vis.length - TOPE} pruebas</summary>${vis.slice(TOPE).map(fila).join('')}</details>` : ''}
      <p class="p-nota">La pared de la derecha es la mínima${dosM ? ' B' : ''} y el punto, su marca válida (hueco: marca antigua que ya no cuenta). «1 de cada 7» no quiere decir que no vaya a llegar.</p></div>
      <div class="p-caja">${para(c)}<h3>Qué le conviene nadar</h3>${con.length ? `<ul class="p-cons">${con.map(({ev, tipo, r}) => `<li><b>${ev}</b><span>${tipo === 'ya' ? `Ya hizo ${fmt(r.vieja.cs)}, que vale la mínima (${fmt(r.vieja.meta)}), pero es del ${dia(r.vieja.f)}. Solo tiene que repetirlo dentro de plazo.` : `${r.gap ? `Le faltan ${faltaH(r.gap)}. ` : 'No tiene marca válida. '}De ${r.n} nadadores como ${s.g === 'F' ? 'ella' : 'él'}, lo ${deCada(r.p) === 'más o menos la mitad' ? 'consiguió' : 'consiguieron'} ${deCada(r.p)}.`}</span>${mejorOtraVez(ev)}</li>`).join('')}</ul>${cierra < '2027-05-01' ? `<p class="p-nota">La previsión es para toda la temporada y este campeonato cierra antes (${diaC(cierra)}), así que aquí es más difícil.</p>` : ''}`
        : ok.length ? '<p class="p-sub" style="margin-top:8px">Ya tiene la mínima en lo que está a su alcance. Las demás quedan lejos este año.</p>' : `<p class="p-sub" style="margin-top:8px">${F.some(r => r.p !== null) ? 'Hoy ninguna mínima está a mano: casi ningún nadador con sus marcas a esta edad la consiguió en una temporada.' : 'No hay bastantes datos para decir qué prueba le conviene.'} ${cerc ? `La que queda más cerca es <b>${cerc.ev}</b>: le faltan ${faltaH(cerc.gap)}.` : ''}</p>`}${sel ? simulador(sel) : ''}</div></div>`;
    const i = $('.p-sim input', h); if (i) { i.oninput = () => simTxt(h, c, sel, +i.value); simTxt(h, c, sel, +i.value); }
  }
  function simulador(r) {
    const m = mejor(S.s, r.ev, r.pool), base = r.marca || (m && m[1]); if (!base) return '';
    return `<div class="p-sim"><h3>¿Y si en ${r.ev} hiciera…?</h3><div class="t"><b></b><span>${pm(r.pool)}</span></div><input type="range" min="${Math.round(Math.min(base * .8, r.meta * .985))}" max="${Math.round(base)}" value="${Math.round(base)}" style="direction:rtl" aria-label="Tiempo que haría en ${r.ev}"><p></p></div>`;
  }
  function simTxt(h, c, r, v) {
    const s = S.s, d = v - r.meta, p = prob(s, r.ev, r.pool, v, D.cal), [A, B] = c.min[r.ev][r.pool], hoy = r.marca || (mejor(s, r.ev, r.pool) || [])[1]; $('.p-sim .t b', h).textContent = fmt(v);
    $('.p-sim p', h).innerHTML = `${d <= 0 ? `<b class="p-m">Entraría${A && B ? (v <= A ? ' con la mínima A' : ' con la mínima B, si quedan plazas') : ' con la mínima'}.</b>` : `Aún le faltarían ${faltaH(d)}.`} ${v >= hoy ? 'Es la marca que tiene hoy. Mueve la barra para ver qué pasa si baja.' : `Son ${difH(v - hoy)} respecto a hoy. ${p ? `Una bajada así la consiguió, de los que nadaban como ${s.g === 'F' ? 'ella' : 'él'}, ${deCada(p.p)}.` : ''}`}`;
  }
  /* al tocar una prueba: qué carrera da esos puntos, cuándo fue, las últimas veces que la nadó y hasta dónde puede llegar */
  const haceT = f => { const d = Math.round(Math.abs(dias(D.hoy, f))), m = Math.round(d / 30.4); return d < 1 ? 'hoy' : d === 1 ? 'ayer' : d < 45 ? `hace ${d} días` : m < 12 ? `hace ${m} meses` : m < 18 ? 'hace un año' : `hace ${Math.round(m / 12)} años`; };
  function detalleRk(c, p) {
    const s = S.s, wr = D.wr, m = p.pts ? p.real : p.ant, L = [...(s.evs[p.ev] || [])].sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, 4), pt = x => puntos(wr, s.g, p.ev, x[2], x[1]), g = p.med && p.pts ? puntos(wr, s.g, p.ev, p.pool, p.med) - p.pts : 0;
    return `<p><b>${fmt(m[1])}</b> ${pTag(m[2])} ${dia(m[0])}, ${haceT(m[0])}.<br>${esc(m[5])}${m[6] && !plano(m[5]).includes(plano(m[6])) ? `, ${esc(m[6])}` : ''}.${p.pts ? '' : ` No cuenta para este campeonato: solo valen marcas desde el ${dia(c.desde)}.`}</p>
      <h5>¿La puede mejorar?</h5><p>${!p.pts ? `Con ese mismo tiempo sumaría ${pt(m)} puntos.` : !p.med ? 'No hay bastantes nadadores parecidos para calcularlo.' : g > 0 ? `Lo normal es que acabe la temporada en <b>${fmt(p.med)}</b> ${pTag(p.pool)}: ${g > 1 ? 'serían' : 'sería'} <b class="p-m">${g} ${g > 1 ? 'puntos' : 'punto'} más</b>.` : 'Ya tiene el tiempo que se espera para final de temporada.'}</p>
      <h5>${L.length > 1 ? `Sus últimas ${L.length} veces` : 'Solo la ha nadado una vez'}</h5>${L.length > 1 ? `<ul>${L.map(x => `<li class="${x === m ? 'on' : ''}"><span>${dia(x[0])}</span><span>${pTag(x[2])}</span><b>${fmt(x[1])}</b><span>${pt(x)} puntos</span></li>`).join('')}</ul>` : ''}${mejorOtraVez(p.ev)}`;
  }
  function porRanking(c, h) {
    const s = S.s, Q = c.rk, me = Q.me || {ev: Q.pruebas.map(() => 0), pts: 0}, wr = D.wr;
    const P = Q.pruebas.map((ev, i) => { const v = carreraPts(wr, s, ev, c.desde, me.ev[i]), a = carreraPts(wr, s, ev), b = v || a, pool = b ? b[2] : '25m', w = ((wr[s.g] || {})[ev] || {})[pool]; return {ev, i, pts: me.ev[i], pool, hoy: me.ev[i] && w ? Math.round(w / Math.cbrt(me.ev[i] / 1000)) : null, real: v, ant: a, med: marcaProb(s, ev, pool, .5, D.cal) ?? PNL.pasar(marcaProb(s, ev, otra(pool), .5, D.cal), otra(pool), pool, s.g, ev)}; });
    const falta = P.filter(p => !p.pts), sube = P.filter(p => p.pts && p.med).map(p => ({...p, g: puntos(wr, s.g, p.ev, p.pool, p.med) - p.pts})).filter(p => p.g > 0).sort((a, b) => b.g - a.g).slice(0, falta.length ? 1 : 2), flojo = P.filter(p => p.pts).sort((a, b) => a.pts - b.pts)[0], sim = S.simu[c.id] = S.simu[c.id] || {};
    h.innerHTML = `<div class="p-g p-g3"><div class="p-caja"><h3>${esc(c.nombre)}</h3><p class="p-sub">${diaC(c.d1)} al ${dia(c.d2)}, ${esc(c.lugar)}. No hay mínima: entran los ${Q.plazas} con más puntos sumando estas ${Q.pruebas.length} pruebas, con marcas ${c.hasta ? `del ${dia(c.desde)} al ${dia(c.hasta)}` : `desde el ${dia(c.desde)}`}.</p><div class="p-gran" data-z="rks"></div><div class="p-pts" data-z="rkb"></div>
      <h4 class="p-ysi">¿Y si mejora? Mueve los círculos</h4><p class="p-sub p-ysi2">Toca el nombre de una prueba para ver cuándo la hizo.</p>
      ${P.map(p => { const b = p.hoy || (p.ant && p.ant[1]); return b ? `<div class="p-rk"><button type="button" class="n" data-det="${p.i}" aria-expanded="${S.det === c.id + p.ev}">${fr(p.ev)}<span>${p.ev}<small>${p.pts ? dia(p.real[0]) : 'ver su marca antigua'}</small></span></button><input type="range" data-i="${p.i}" min="${Math.round(b * .82)}" max="${Math.round(b * 1.02)}" value="${sim[p.i] || (p.hoy ? b : Math.round(b * 1.02))}" style="direction:rtl" aria-label="Tiempo en ${p.ev}"><b data-t="${p.i}"></b><span data-p="${p.i}"></span></div><div class="p-rkd" data-dt="${p.i}"${S.det === c.id + p.ev ? '' : ' hidden'}>${detalleRk(c, p)}</div>` : `<div class="p-rk"><span class="n">${fr(p.ev)}${p.ev}</span><span class="nun">Nunca la ha nadado</span><b></b><span>0 pts</span></div>`; }).join('')}
      <button class="p-lb" data-cero>Volver a sus marcas de hoy</button><p class="p-nota">Los puntos son los oficiales (World Aquatics). Hoy hay ${Q.n} nadadores en la lista. Lo que hace falta para entrar subirá según vayan nadando los demás.${falta.length ? ` La circular no aclara si se puede entrar sin haber nadado las ${Q.pruebas.length} pruebas; por eso no lo damos por dentro hasta que las tenga.` : ''}</p></div>
      <div class="p-caja">${para(c)}<h3>Qué le conviene nadar</h3><ul class="p-cons">${falta.map(p => `<li><b>${p.ev}</b><span>Ahora suma 0 puntos porque no tiene marca desde el ${dia(c.desde)}. ${p.ant ? `Con lo mismo que ya hizo (${fmt(p.ant[1])}, ${dia(p.ant[0])}) sumaría <strong>${puntos(wr, s.g, p.ev, p.ant[2], p.ant[1])} puntos</strong>.` : 'Cualquier tiempo le suma.'}</span></li>`).join('')}
      ${sube.map(p => `<li><b>${p.ev}</b><span>Es donde más puede crecer: si mejora como suelen hacerlo los de su nivel (hasta ${fmt(p.med)}), ganaría unos ${p.g} puntos.</span>${mejorOtraVez(p.ev)}</li>`).join('')}${flojo && !sube.some(p => p.ev === flojo.ev) ? `<li><b>${flojo.ev}</b><span>De las que ya nada, es la que menos le suma (${flojo.pts} puntos): ahí hay margen.</span></li>` : ''}</ul></div></div>`;
    const pinta = () => { const v = P.map(p => { const i = $(`input[data-i="${p.i}"]`, h); if (!i) return 0; const toc = sim[p.i] !== undefined, x = toc ? puntos(wr, s.g, p.ev, p.pool, +i.value) : p.pts; $(`[data-t="${p.i}"]`, h).innerHTML = toc || (p.pts && p.real) ? `<span>${fmt(toc ? +i.value : p.real[1])}</span>${pTag(p.pool)}` : 'sin marca'; $(`[data-p="${p.i}"]`, h).textContent = x + ' pts'; return x; }), tot = v.reduce((a, b) => a + b, 0), cam = Object.keys(sim).length, dif = tot - Q.corte, sin = P.filter((p, i) => !v[i]).map(p => p.ev);
      z('rks').innerHTML = `${cam ? 'Con esos tiempos sumaría' : 'Hoy suma'} <b>${tot} puntos</b>${!cam && me.pos ? ` y va <b>${me.pos}º</b> de ${Q.n}` : ''}. ${dif >= 0 && sin.length ? `Por puntos entraría, pero <b>le ${cam ? 'faltaría' : 'falta'} nadar ${unir(sin)}</b>` : dif >= 0 ? `<b class="p-m">Dentro, con ${dif} de margen</b>` : `Le ${cam ? 'faltarían' : 'faltan'} <b>${-dif}</b> para entrar`}.`;
      const tope = Math.max(tot, Q.corte), an = x => x / tope * 100;
      z('rkb').innerHTML = `<div class="p-pt ${dif >= 0 && !sin.length ? 'si' : 'no'}"><span>${esc(nom(s.n))}${cam ? ', con esos tiempos' : ''}</span><b>${tot}</b><div class="p-pt-b">${v.map((x, i) => x ? `<i style="--c:${col(P[i].ev)};width:${an(x)}%" data-tip="${P[i].ev}: ${x} puntos">${an(x) >= 11 ? x : ''}</i>` : '').join('')}${dif < 0 ? `<em style="width:${an(-dif)}%"></em>` : ''}</div>
        <div class="p-pt-r"><i style="width:${an(Q.corte)}%"></i>${dif > 0 ? `<i style="width:${an(dif)}%"></i>` : ''}</div><div class="p-pt-t"><span>Para entrar hoy: <b>${Q.corte}</b></span><span>${dif > 0 ? 'Le sobran' : dif < 0 ? 'Le faltan' : 'Justo en el límite'}${dif ? ` <b>${Math.abs(dif)}</b>` : ''}</span></div></div>`; };
    $$('input[data-i]', h).forEach(i => { i.oninput = () => { sim[i.dataset.i] = +i.value; pinta(); }; }); $$('[data-det]', h).forEach(b => { b.onclick = () => { const k = c.id + P[b.dataset.det].ev; S.det = S.det === k ? null : k; $$('[data-det]', h).forEach(x => { const si = S.det === c.id + P[x.dataset.det].ev; x.setAttribute('aria-expanded', si); $(`[data-dt="${x.dataset.det}"]`, h).hidden = !si; }); }; });
    $('[data-cero]', h).onclick = () => { delete S.simu[c.id]; metas(); plegables(R); }; pinta();
  }

  /* ── 3b. paso a paso: qué marca toca en cada competición, en la piscina en la que se nada ── */
  function escalones(c, el) {
    const s = S.s; let ev, metas = null, val = null;
    if (c.min) { const F = filas(s, c, D.cal), con = consejos(F), r = F.find(x => x.ev === S.ev) || (con[0] && con[0].r) || F.find(x => x.pct !== null); if (!r) { el.hidden = true; return; } ev = r.ev; metas = {}; val = {}; for (const p of ['25m', '50m']) { const m = c.min[ev][p]; metas[p] = Math.max(m[0] || 0, m[1] || 0) || null; val[p] = m[2]; } }
    else ev = c.rk.pruebas.includes(S.ev) ? S.ev : c.rk.pruebas.find(e => s.evs[e]) || c.rk.pruebas[0];
    const lim = c.ins || c.hasta || c.d1, qs = D.prox.filter(p => p[0] <= (lim < c.d1 ? lim : c.d1) && leToca(s, p[2])).map(p => piscinaDe(p[2])), n25 = qs.filter(p => p === '25m').length, n50 = qs.filter(p => p === '50m').length, P = plan(s, ev, n25 > n50 ? '25m' : n50 > n25 ? '50m' : vista().base, metas, lim < c.d1 ? lim : c.d1, D, val), tit = `${para(c)}<h3>Paso a paso en ${ev}</h3>`, no = t => { el.innerHTML = tit + `<p class="p-sub" style="margin:8px 0 0">${t}</p>`; };
    if (!P) return no('Sin una marca de esta temporada o de la pasada no se puede calcular el camino.'); if (!P.pasos.length) return no('No quedan competiciones de su categoría en el calendario antes de que cierre el plazo.'); if (P.meta === null) return no('No hay bastantes nadadores parecidos para calcular su progresión en esta prueba.');
    const nor = P.pasos[0].nor !== null, listo = P.logrado || P.repetir, obj = metas ? 'la mínima' : 'un año muy bueno', nA = metas ? 'Para la mínima' : 'Un año muy bueno', dif = P.act !== null && P.act !== undefined && P.toca !== null ? P.act - P.toca : null, x1p = P.pasos[0];
    const est = P.logrado ? `Ya tiene la mínima en ${pm(P.logrado)}: <b>${fmt(val[P.logrado])}</b>, y se pedía ${fmt(metas[P.logrado])}.` : P.repetir ? `Ya ha hecho <b>${fmt(P.marcas[P.repetir].base)}</b> en ${pm(P.repetir)}, que vale la mínima (${fmt(metas[P.repetir])}), pero la marca es anterior al plazo: tiene que repetirla en una de estas competiciones.`
      : `En la próxima, el ${diaC(x1p.f)}, debería nadar en <b>${fmt(x1p.req)}</b> para ir camino de ${obj}. ${dif === null ? '' : dif <= 0 ? `<b class="p-m">Hoy va por delante:</b> lleva ${fmt(P.act)} y tocaba ${fmt(P.toca)}.` : `Hoy va ${difH(dif)} por detrás: lleva ${fmt(P.act)} y tocaba ${fmt(P.toca)}.`}`;
    const ant = !listo && P.antes && P.prev && P.antes > P.prev ? ` El año pasado, a estas alturas, llevaba <b>${fmt(P.antes)}</b> y acabó en <b>${fmt(P.prev)}</b>.` : '', pr = P.R.propio && P.R.n >= 8 ? P.R.propio[7] : null, cl = PNL.MES_MEJORA[7][1];
    const pat = pr === null || Math.abs(pr - cl) < .12 ? '' : `<b>${esc(nom(s.n))} suele ${pr < cl ? 'encontrar su mejor forma tarde' : 'mejorar pronto'}:</b> a 1 de abril lleva de media el ${Math.round(pr * 100)} % de la mejora del año; la media del club, el ${Math.round(cl * 100)} %. `;
    const eq = P.pasos.some(p => p.eq);
    el.innerHTML = `${tit}<div class="p-gran">${est}${ant}</div><div class="p-g p-g2 p-arr"><div>${leyenda([['var(--p-yo)', 'lo que ha nadado'], !listo && ['var(--p-otro)', nA.toLowerCase()], nor && ['var(--p-claro)', 'progresión normal', 'p-disc p-nor'], !listo && P.ideal && ['var(--p-tx3)', 'ritmo ideal', 'p-disc']])}<p class="p-lee" data-lee></p><div class="p-gr"></div>
      <p class="p-nota">${pat}Los escalones siguen ${P.R.n >= 4 ? 'su propio calendario de mejora, mezclado con el del club' : 'el calendario medio de mejora del club'}. La gráfica está en ${pm(P.pool)}${P.pasos.some(p => p.pool !== P.pool) ? '; los puntos huecos son competiciones en la otra piscina, colocadas en su equivalente' : ''}.</p></div>
      <ol class="p-cam">${P.hechas.slice(-3).map(x => `<li class="ya"><time>${diaC(x.f)}</time><div><b>${esc(corto(x.c))}</b>${pTag(x.pool)}</div><p><b>${fmt(x.cs)}</b><small>${x.toca && !listo ? (x.cs <= x.toca ? 'en ritmo, tocaba ' : 'tocaba ') + fmt(x.toca) : 'hecho'}</small></p></li>`).join('')}
      ${P.pasos.map((p, i) => `<li class="${i ? '' : 'sig'}"><time>${diaC(p.f)}</time><div><b>${esc(corto(p.c))}</b>${p.sabe ? pTag(p.pool) : '<span class="pool-tag">piscina por saber</span>'}${/^(Andalucía|España)$/.test(p.amb) && !/clubes/i.test(p.c) ? '<small>si se clasifica</small>' : ''}</div><p>${listo ? '' : `<b>${p.eq ? '≈ ' : ''}${fmt(p.req)}</b>`}${nor ? (listo ? `<b>${p.eq ? '≈ ' : ''}${fmt(p.nor)}</b>` : `<small>normal ${fmt(p.nor)}</small>`) : ''}</p></li>`).join('')}</ol></div>
      <p class="p-nota">Cada tiempo está en la piscina de esa competición (la liga en 25 m, los campeonatos de Andalucía en 50 m).${eq ? ' «≈»: aún no tiene marca en esa piscina y se calcula desde la otra con la tabla de la RFEN.' : ''} El programa de pruebas de cada jornada todavía no se conoce. Se recalcula con cada marca nueva.</p>`;
    const g = $('.p-gr', el), W = ancho(g), H = mv() ? 270 : 330, x0 = 52, x1 = W - 14, y0 = 20, y1 = H - 30, he = P.hechas.map(x => x.pool === P.pool ? x : {...x, o: x, cs: PNL.pasar(x.cs, x.pool, P.pool, s.g, ev)}).filter(x => x.cs), mt = listo && metas ? metas[P.pool] : null, vs = [P.base, P.prev, P.meta, mt, listo && P.base * .985, ...he.map(x => x.cs), ...P.pasos.flatMap(p => [p.g.nor, listo ? null : p.g.req])].filter(Boolean); let lo = Math.min(...vs), hi = Math.max(...vs); const mg = Math.max(30, (hi - lo) * .12); lo -= mg; hi += mg;
    const X = d => x0 + d / Math.max(P.du, 1) * (x1 - x0), Y = v => y1 - (v - lo) / (hi - lo) * (y1 - y0), esc1 = k => `M${X(P.dh)} ${Y(P.base)}` + P.pasos.map(p => `H${X(p.d)}V${Y(p.g[k])}`).join(''), pts = P.ideal && !listo ? Array.from({length: 41}, (_, i) => P.du * i / 40) : [], pt = (p, k, r, cl2) => `<circle cx="${X(p.d)}" cy="${Y(p.g[k])}" r="${r}" fill="${p.pool === P.pool ? cl2 : 'var(--p-sup)'}" stroke="${p.pool === P.pool ? 'var(--p-sup)' : cl2}" stroke-width="2"/>`;
    let ux = 1e9; const et = listo ? '' : [...P.pasos].reverse().map(p => { const x = X(p.d); const o = p.pool !== P.pool; if (ux - x < 48) return ''; ux = x - (o ? 44 : 0); return `<text class="f" x="${x + 4}" y="${Y(p.g.req) + 19}" text-anchor="end">${fmt(p.req)}${o ? ' en ' + pc(p.pool) : ''}</text>`; }).join('');
    g.innerHTML = svg(W, H, `Marcas que tocan hasta ${dia(P.pasos[P.pasos.length - 1].f)}`, `${ejeY(lo, hi, Y, x0, x1)}${MESES.map((m, i) => i * 30.4 + 15 < P.du && !(mv() && P.du > 200 && i % 2) ? `<text x="${X(i * 30.4 + 15)}" y="${H - 8}" text-anchor="middle">${m}</text>` : '').join('')}
      <line x1="${X(P.dh)}" x2="${X(P.dh)}" y1="${y0 - 8}" y2="${y1}" stroke="var(--p-tx3)" opacity=".6"/><text x="${X(P.dh) + 5}" y="${y0}">hoy</text>${pts.length ? `<path d="M${pts.map(d => X(d) + ' ' + Y(P.ideal(d))).join('L')}" fill="none" stroke="var(--p-tx3)" stroke-width="1.5" stroke-dasharray="6 4"/>` : ''}
      ${mt ? `<line x1="${x0}" x2="${x1}" y1="${Y(mt)}" y2="${Y(mt)}" stroke="var(--p-tx2)" stroke-dasharray="6 4"/><text x="${x0 + 6}" y="${Y(mt) + 15}">mínima ${fmt(mt)}</text>` : ''}${nor ? `<path class="p-ref" d="${esc1('nor')}" fill="none" stroke="var(--p-claro)"/>` : ''}${listo ? '' : `<path d="${esc1('req')}" fill="none" stroke="var(--p-otro)" stroke-width="2.5"/>`}${P.pasos.map(p => `${nor ? pt(p, 'nor', 4.5, 'var(--p-claro)') : ''}${listo ? '' : pt(p, 'req', 5.5, 'var(--p-otro)')}`).join('')}${et}
      ${P.prev ? `<circle cx="${X(0)}" cy="${Y(P.prev)}" r="5" fill="var(--p-sup)" stroke="var(--p-yo)" stroke-width="2.5"/>` : ''}${he.map(x => `<circle class="p-pt" cx="${X(x.d)}" cy="${Y(x.cs)}" r="6.5" ${x.o ? 'style="fill:var(--p-sup);stroke:var(--p-yo);stroke-width:2.5"' : 'fill="var(--p-yo)"'}/>`).join('')}`);
    const pp = [...(P.prev ? [[0, `Empezó la temporada con <b>${fmt(P.prev)}</b>, su mejor marca de la 25-26.`]] : []),
      ...he.map(x => [x.d, `${diaC(x.f)}, ${esc(corto(x.c))}: hizo <b>${fmt(x.o ? x.o.cs : x.cs)}</b> (${pc(x.pool)})${x.toca && !listo ? `; tocaba ${fmt(x.toca)}` : ''}.`]),
      ...P.pasos.map(p => [p.d, `${diaC(p.f)}, ${esc(corto(p.c))}${p.sabe ? ` (${pc(p.pool)})` : ''}: ${listo ? '' : `${nA.toLowerCase()}, <b>${fmt(p.req)}</b>`}${nor ? `${listo ? '' : '; '}progresión normal, <b>${fmt(p.nor)}</b>` : ''}.`])];
    deslizar(g, pp.map(q => X(q[0])), pp.length - P.pasos.length, y0 - 8, y1, i => { $('[data-lee]', el).innerHTML = pp[i][1]; });
  }

  /* ── 4. tiempos a los que apuntar en la próxima ── */
  function chuleta() {
    const h = z('prox'), q = S.px = proxima(S.s, D); if (!q || !q.L.length) { h.innerHTML = ''; return; } const L = q.L.sort((a, b) => ordEv(a.ev, b.ev));
    h.innerHTML = `<h2>Tiempos para la próxima</h2><p class="p-sub">${esc(q.c[2])}, ${dia(q.c[0])}${q.c[3] ? ', ' + esc(q.c[3].split('.')[0]) : ''}. ${q.pool ? `Se nada en ${pm(q.pool)}.` : 'Aún no se sabe en qué piscina se nada.'}</p><div class="p-caja"><div class="p-chu p-chu-h"><span></span><span>Su mejor marca</span><span>Para ir en ritmo</span><span>Un gran día</span></div>
      ${L.map(l => `<button class="p-chu${l.ev === S.ev ? ' on' : ''}" data-ev="${l.ev}"><span class="n">${fr(l.ev)}${l.ev}</span><span>${l.marca ? fmt(l.marca) : `≈ ${fmt(l.hoy)}<small>${fmt(l.de.cs)} en ${pc(l.de.pool)}</small>`}</span><b>${fmt(l.nor)}</b><span>${fmt(l.gran)}</span></button>`).join('')}
      <p class="p-nota">«Para ir en ritmo» es la mejora normal de los nadadores con su marca y edad repartida hasta ese día; «un gran día», la de un año muy bueno. ${L.some(l => l.eq) ? '«≈»: no tiene marca reciente en esa piscina, o la que tiene en la otra es mejor, así que se convierte esa (debajo) con la tabla de la RFEN. En 50 m hay menos giros y los tiempos salen más altos que en 25 m.' : ''} Solo salen las pruebas con bastantes nadadores parecidos.</p></div>`;
  }

  /* ═══ CLUB ═══ */
  /* «El nivel del club»: puesto según cuántos nadadores son más rápidos que lo normal (pipeline/nivel-club.mjs) */
  async function nivelClub(host) {
    host.className = 'pnl p-nvc'; let N; try { N = (await datos('club')).nivel; } catch (e) { /* sin datos no se enseña */ } if (!host.isConnected) return; if (!N) return host.remove();
    const PLU = {'Prebenjamín': 'prebenjamines', 'Benjamín': 'benjamines', 'Alevín': 'alevines', 'Infantil': 'infantiles', 'Júnior': 'júniors'}, mejores = [...N.cats].sort((a, b) => a[1] - b[1]).slice(0, 2), cada = Math.round(N.marcas[1] / N.marcas[0]), dec = v => v.toFixed(1).replace('.', ',');
    const tab = k => N[k].top.map(([n, v, q, yo, pu]) => `<li class="${yo ? 'yo' : ''}"><i>${pu}º</i><span>${yo ? 'C.N. Axarquía' : esc(n)}<small>${q} nadadores</small></span><b>${dec(v)} %</b></li>`).join('');
    const filas = (L, q) => L.map(([l, p, t, m, n]) => `<li><button type="button" data-nid="${q}|${l}"><span>${l}<small>${m} de ${n}</small></span><b>${p}º<small>de ${t} clubes</small></b></button></li>`).join('');
    host.innerHTML = `<div class="p-caja"><h2>El nivel del club</h2><p class="p-sub">Según cuántos nadadores son más rápidos que lo normal para su edad. Temporada ${N.temp}.</p>
      <div class="p-nvc-g">${[['es', 'de España'], ['an', 'de Andalucía']].map(([k, l]) => `<button data-niv="${k}"><b>${N[k].pos}º</b><span>${l}</span><small>de ${N[k].t} clubes</small></button>`).join('')}</div>
      <p class="p-frase"><b>${N.mas} de nuestros ${N.nad} nadadores</b> son más rápidos que lo normal para su edad en España. <button type="button" class="p-ver" data-nid="mas">Ver quiénes son</button></p>
      <ul class="p-nvc-d">${mejores.map(c => `<li><b>${c[1]}º</b><span>de España en ${PLU[c[0]]}</span></li>`).join('')}<li><b>1 de cada ${cada}</b><span>marcas, entre el 10 % más rápido</span></li></ul>
      <details><summary>Ver los clubes y cómo se calcula</summary>
        <div class="p-seg">${[['es', 'España'], ['an', 'Andalucía']].map(([k, l]) => `<button data-niv="${k}">${l}</button>`).join('')}</div><p class="p-nota">Cuántos nadadores de cada club son más rápidos que lo normal.</p><ol class="p-nvc-t"></ol>
        <div class="p-nvc-c"><div><h3>Por categoría</h3><ul>${filas(N.cats, 'mas')}</ul></div><div><h3>Por estilo</h3><ul>${filas(N.ests, 'est')}</ul></div></div><p class="p-nota">A la izquierda, nuestros nadadores más rápidos que lo normal. A la derecha, el puesto en España.</p>
        <h3>Cómo se calcula</h3>${[
          'En cada prueba hay un <b>tiempo normal en España</b> para cada edad y sexo. En cada prueba miramos si el nadador va por delante o por detrás de ese tiempo, y si es por poco o por mucho.',
          'Con todas sus pruebas juntas sale si es más rápido o más lento que lo normal. Una prueba floja no le quita el sitio si en las demás va muy por delante.',
          `En nuestro club son ${N.mas} de ${N.nad}, un ${N.pct} %. Con ese porcentaje se ordenan los clubes.`,
          `Solo entran los clubes con ${N.min.club} nadadores o más. Por categoría hacen falta ${N.min.cat}, y por estilo, ${N.min.est}.`,
          `Es una cuenta nuestra con el ranking de la RFEN de la temporada ${N.temp}, de 8 a 18 años. No es una clasificación oficial.`].map(t => `<p class="p-nota">${t}</p>`).join('')}</details></div>`;
    const pon = k => { $('.p-nvc-t', host).innerHTML = tab(k); $$('.p-seg [data-niv]', host).forEach(b => b.classList.toggle('on', b.dataset.niv === k)); }; pon('es');
    host.onclick = e => { const b = e.target.closest('[data-niv]'); if (!b) return; pon(b.dataset.niv); $('details', host).open = true; };
  }
  /* ventana con una lista de líneas pulsables: G = [{t, F: [{a: título, b: debajo, c: a la derecha, d: debajo de c, go: función}]}] */
  function lista(tit, txt, G, pie) {
    abrirVentana(() => { const box = document.querySelector('#modal .box'), F = G.flatMap(g => g.F); let i = 0;
      box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button><div class="tb-det"><h1>${esc(tit)}</h1><p>${txt}</p>${G.filter(g => g.F.length).map(g => `${g.t ? `<h2>${esc(g.t)}</h2>` : ''}<ul class="tb-mj">${g.F.map(f => { const n = i++, d = `<span><b>${esc(f.a)}</b>${f.b ? `<small>${esc(f.b)}</small>` : ''}</span><span class="der"><b>${esc(f.c || '')}</b>${f.d ? `<small${f.k ? ` class="${f.k}"` : ''}>${esc(f.d)}</small>` : ''}</span>`; return `<li>${f.go ? `<button type="button" data-fila="${n}">${d}</button>` : `<div class="p-fila">${d}</div>`}</li>`; }).join('')}</ul>`).join('')}${pie || ''}</div>`;
      abrirModal(); const V = G.filter(g => g.F.length).flatMap(g => g.F); box.querySelector('.tb-det').onclick = e => { const b = e.target.closest('[data-fila]'); if (b) V[+b.dataset.fila].go(); }; });
  }
  const irFicha = id => { closeEvo(); location.hash = fichaHref(SW[id]); }, mil = n => n.toLocaleString('es', {useGrouping: 'always'}), CATE = {'Prebenjamín': [8, 9], 'Benjamín': [10, 11], 'Alevín': [12, 13], 'Infantil': [14, 15], 'Júnior': [16, 18]};
  /* quién está detrás de cada número de «El nivel del club» y «Nuestros destacados»: '3' (3 % en conjunto), 'una' (3 % en alguna prueba), '10|cat', 'mas|cat', 'est|estilo', 'club|nombre', 'evo' */
  async function detalleNivel(que) {
    const [k, arg] = que.split('|'), N = (await datos('club')).nivel, T = `Temporada ${N.temp}, de 8 a 18 años.`, tt = t => `${t.slice(0, 2)}-${t.slice(2)}`;
    if (k === 'evo') return lista('Nuestro puesto de España, año a año', 'Según cuántos nadadores son más rápidos que lo normal para su edad.', [{F: [...N.hist].reverse().map(h => ({a: tt(h.t), b: `${h.mas} de ${h.nad} nadadores (${h.pct} %)`, c: `${h.es[0]}º`, d: `de ${h.es[1]} clubes`}))}], '<p class="p-nota">La 20-21 fue la de la pandemia: muchos clubes casi no compitieron.</p>');
    if (k === 'club') { const d = N.dest.riv.find(x => x[0] === arg), m = N.riv.find(x => x[0] === arg); return lista(arg, T, [{F: [{a: 'Entre el 3 % más rápido', b: `${d[4]} de ${d[2]} nadadores`, c: `${d[3]}º`, d: `de ${N.dest.t} clubes`}, {a: 'Más rápidos que lo normal', b: `${m[4]} de ${m[2]} nadadores`, c: `${m[3]}º`, d: `de ${N.es.t} clubes`}]}, {t: 'Nosotros', F: [{a: 'Entre el 3 % más rápido', b: `${N.dest.n} de ${N.dest.nad} nadadores`, c: `${N.dest.pos}º`, d: 'Ver quiénes son', go: () => detalleNivel('3')}, {a: 'Más rápidos que lo normal', b: `${N.mas} de ${N.nad} nadadores`, c: `${N.es.pos}º`, d: 'Ver quiénes son', go: () => detalleNivel('mas')}]}], '<p class="p-nota">De los otros clubes solo enseñamos los totales.</p>'); }
    const viejo = {}; DATA.historia.forEach(h => h.det.nad.forEach(x => { viejo[x[0]] = {n: x[1], g: x[3]}; })); const quien = id => SW[id] || viejo[id] || {n: 'Nadador del club', g: ''}, D = await datos('nivel'), en = p => !CATE[arg] || p.e >= CATE[arg][0] && p.e <= CATE[arg][1], med = p => p.s[arg] ?? -1;
    const uno = p => { const s = quien(p.id); lista(nomCorto(s.n), `${p.e} años en 2026. Temporada ${N.temp}.`, [{t: 'Todas sus pruebas juntas', F: [{a: s.g === 'F' ? 'Entre las chicas de su edad' : 'Entre los chicos de su edad', c: `${p.pos}º`, d: `de ${mil(p.tot)} de España`}]}, {t: 'Prueba a prueba, juntando 25 y 50 m', F: p.x.map(x => ({a: x[0], b: `${fmt(x[4])}, piscina de ${x[1].replace('m', ' m')}`, c: `${x[2]}º`, d: `de ${mil(x[3])}`}))}, {t: 'Más', F: SW[p.id] ? [{a: 'Ver su ficha completa', go: () => irFicha(p.id)}] : []}]); };
    const fila = p => ({a: nomCorto(quien(p.id).n), b: `${p.e} años`, c: `${p.pos}º`, d: `de ${mil(p.tot)}`, go: () => uno(p)}), filaUna = p => { const x = p.x[0]; return {a: nomCorto(quien(p.id).n), b: `${p.e} años, ${x[0]} en ${x[1].replace('m', ' m')}`, c: `${x[2]}º`, d: `de ${mil(x[3])}`, go: () => uno(p)}; }, por = (a, b) => a.q - b.q, puesto = ' El puesto es entre todos los de su edad y sexo en España.';
    const cats = (L, f) => Object.entries(CATE).map(([t, [a, z]]) => ({t, F: L.filter(p => p.e >= a && p.e <= z).sort(por).map(f)}));
    if (k === '3') { const L = D.filter(p => p.q <= 3).sort(por); return lista(`${L.length} entre el 3 % más rápido`, `${T} Juntando todas sus pruebas.${puesto}`, [{F: L.map(fila)}]); }
    if (k === 'una') { const L = D.filter(p => p.b <= 3).sort((a, b) => a.x[0][2] - b.x[0][2]); return lista(`${L.length} entre el 3 % en alguna prueba`, `${T} Sale la mejor prueba de cada uno, juntando piscina de 25 y de 50 m.${puesto}`, [{F: L.map(filaUna)}]); }
    if (k === '10') { const L = D.filter(p => en(p) && p.q <= 10).sort(por); return lista(`${arg}: ${L.length} entre el 10 % más rápido`, `Temporada ${N.temp}. Juntando todas sus pruebas.${puesto}`, [{F: L.map(fila)}]); }
    if (k === 'est') { const L = D.filter(p => med(p) > 50).sort((a, b) => med(b) - med(a)); return lista(`${arg}: ${L.length} más rápidos que lo normal`, `${T} Sale su mejor prueba de ese estilo.${puesto}`, [{F: L.map(p => filaUna({...p, x: p.x.filter(x => x[0].endsWith(' ' + arg))})).map((f, i) => ({...f, go: () => uno(L[i])}))}]); }
    const L = D.filter(p => en(p) && p.m > 50); lista(`${arg ? arg + ': ' : ''}${L.length} más rápidos que lo normal`, `Temporada ${N.temp}. Juntando todas sus pruebas.${puesto}`, arg ? [{F: L.sort(por).map(fila)}] : cats(L, fila));
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-nid]'); if (b) detalleNivel(b.dataset.nid).catch(() => {}); });
  /* «Nuestros destacados», «¿Dónde destacamos más?» y «¿Siempre fuimos así?»: tres tarjetas con los datos de pipeline/nivel-club.mjs */
  async function destacados(host) {
    host.className = 'pnl p-des'; let N; try { N = (await datos('club')).nivel; } catch (e) { /* sin datos no se enseña */ } if (!host.isConnected) return; if (!N || !N.dest || !N.dest.n) return host.remove();
    const D = N.dest, pct = 100 * D.n / D.nad, veces = pct / 3, B = [...D.riv.map(r => [r[0], r[1]]), ['C.N. Axarquía', pct, 'yo'], ['Lo normal', 3, 'nor']].sort((a, b) => b[1] - a[1]), mx = B[0][1], L = D.lista.filter(x => SW[x[0]]).sort((a, b) => a[1] - b[1]), PLU = {'Prebenjamín': 'prebenjamines', 'Benjamín': 'benjamines', 'Alevín': 'alevines', 'Infantil': 'infantiles', 'Júnior': 'júniors'}, m = [...D.cats].sort((a, b) => a[1] - b[1])[0], h0 = N.hist && N.hist[0], h1 = N.hist && N.hist[N.hist.length - 1], tt = t => `${t.slice(0, 2)}-${t.slice(2)}`, me = (N.hist || []).slice(1, -1).map(x => x.es[0]).sort((a, b) => a - b), medio = me[Math.floor(me.length / 2)];
    host.innerHTML = `<div class="p-caja"><h2>Nuestros destacados</h2><p class="p-sub">Temporada ${N.temp}, de 8 a 18 años.</p>
        <p class="p-des-g"><b>1 de cada ${Math.round(D.nad / D.n)}</b><span>nadadores nuestros está entre el 3 % más rápido de España de su edad, <u>juntando todas sus pruebas</u>. <button type="button" class="p-ver" data-nid="3">Ver el detalle</button></span></p>
        <h3>De cada 100 nadadores, cuántos destacan así</h3><ul class="p-des-b">${B.map(([n, v, c]) => `<li class="${c || ''}"><button type="button" ${c === 'nor' ? 'disabled' : `data-nid="${c ? '3' : 'club|' + n}"`}><span>${n}</span><span class="v"><i style="width:${v / mx * 100}%"></i></span><b>${Math.round(v)}</b></button></li>`).join('')}</ul>
        ${veces >= 2 ? `<p class="p-frase">Tenemos más del ${veces >= 4 ? 'cuádruple' : veces >= 3 ? 'triple' : 'doble'} de lo normal.</p>` : ''}
        ${D.una > D.n ? `<p class="p-frase">Si miramos solo la mejor prueba de cada uno, son <b>${D.una} de ${D.nad}</b>. <button type="button" class="p-ver" data-nid="una">Ver los ${D.una}</button></p>` : ''}<details class="p-des-q"><summary>Quiénes son los ${D.n}</summary><p class="p-des-n">${L.map(([id, e]) => `<a href="${fichaHref(SW[id])}">${esc(nomCorto(SW[id].n))}<small>${e} años</small></a>`).join('')}</p></details>
        <details><summary>Cómo se calcula</summary><p class="p-nota">En cada prueba vemos a cuántos nadadores de España de su edad y sexo gana cada uno. Con la media de todas sus pruebas los ordenamos, y miramos quién queda entre los 3 primeros de cada 100. No basta con ser muy bueno en una sola prueba.</p><p class="p-nota">Es una cuenta nuestra con el ranking de la RFEN de la temporada ${N.temp}. No es una clasificación oficial. La edad es la que cumplían en 2026.</p></details></div>
      ${m ? `<div class="p-caja"><h2>¿Dónde destacamos más?</h2><p class="p-sub">Temporada ${N.temp}. Entre el 10 % más rápido de su edad.</p>
        <p class="p-des-g"><b>${m[1]}º de España</b><span>en ${PLU[m[0]]}: ${m[3]} de nuestros ${m[4]} están entre el 10 % más rápido, juntando todas sus pruebas.${m[1] === 1 ? ' Ningún club tiene una proporción mayor.' : ''}</span></p>
        <ul class="p-des-c">${D.cats.map(([l, p, t, n, q]) => `<li class="${l === m[0] ? 'yo' : ''}"><button type="button" data-nid="10|${l}"><span>${l}</span><em>${n} de ${q}</em><b>${p}º<small> de ${t}</small></b></button></li>`).join('')}</ul>
        <p class="p-nota">El puesto es entre los clubes con ${N.min.cat} nadadores o más en esa categoría.</p></div>` : ''}
      ${h0 ? `<div class="p-caja"><h2>¿Siempre fuimos así?</h2><p class="p-sub">Nuestro puesto de España en «El nivel del club».</p>
        <button type="button" class="p-des-e" data-nid="evo"><span class="g"><b>${h0.es[0]}º</b><span>en la ${tt(h0.t)}</span></span><i>${ico('flecha-atras')}</i><span class="g yo"><b>${h1.es[0]}º</b><span>en la ${tt(h1.t)}</span></span></button>
        <p class="p-frase">Más rápidos que lo normal para su edad: antes ${h0.mas} de ${h0.nad} nadadores, ahora <b>${h1.mas} de ${h1.nad}</b>.</p><p class="p-frase">Entre medias, lo habitual fue rondar el puesto ${medio}º.</p><a class="p-lb" href="#club/pelicula/esp">Ver la evolución en movimiento</a></div>` : ''}`;

  }
  const MAPA = {sx: '', id: null};
  async function club(host) {
    host.className = 'pnl p-club'; let C; try { C = await datos('club'); } catch (e) { return; } if (!host.isConnected) return;
    const N = DATA.swimmers.filter(s => s.best > 0), nd = Object.fromEntries(C.nad.map(x => [x.id, x])), y = C.nad.filter(x => x.anyo[0]), van = y.filter(x => x.anyo[2] > 0).length, k = kpisClub(DATA.swimmers), px = C.prox[0], f = MAPA;
    const ti = (v, t, p, st) => `<button class="p-ti" ${st}><small>${t}</small><b>${v}</b><span>${p}</span></button>`;
    host.innerHTML = `<div class="p-vis">${ti(DATA.swimmers.length, 'Nadadores', 'con marca esta temporada o la pasada', 'data-stat="sw||"')}${y.length ? ti(`${Math.round(van / y.length * 100)} %`, 'Más rápidos que hace un año', `${van} de los ${y.length} que se pueden comparar`, 'data-ir="p-forma"') : ''}${ti(k.t10, 'Entre los 10 mejores de España', 'pruebas en el ranking de su año', 'data-stat="pos|es10|"')}${px ? ti(diaC(px[0]), 'Próxima cita', esc(corto(px[2])) + (px[5] ? ', ' + pc(px[5]) : ''), 'data-ir="p-cal"') : ''}</div>
      <section id="p-cal"><h2>Lo que viene</h2><div class="p-caja p-agenda">${C.prox.slice(0, mv() ? 3 : 6).map(p => { const n = DATA.swimmers.filter(s => leToca({ck: s.cat}, p[2])).length; return `<div><time><b>${+p[0].slice(8)}</b>${diaC(p[0]).split(' ')[1]}</time><p><b>${esc(p[2])}</b><span>${esc((p[3] || p[4]).split('.')[0])}${p[5] ? ', ' + pm(p[5]) : ''}${n ? `. ${n} nadadores con edad para ir` : ''}</span></p></div>`; }).join('')}<a class="p-lb" href="#directo?v=cal">Ver el calendario completo</a></div></section>
      <section><h2>El mapa del club</h2><p class="p-sub">Cada punto es un nadador, con los puntos World Aquatics de su mejor prueba. La raya marca la mitad de cada categoría.</p><div class="p-g p-g2"><div class="p-caja"><div class="p-seg">${[['', 'Todos'], ['M', 'Chicos'], ['F', 'Chicas']].map(([v, l]) => `<button data-sx="${v}" class="${v === f.sx ? 'on' : ''}">${l}</button>`).join('')}</div><div class="p-gr" data-z="mapa"></div><p class="p-frase p-quien" data-quien>Toca un punto o una categoría.</p></div>
        <div class="p-caja p-pleg" id="p-camino" data-corto="Quién cumple hoy el requisito"><h3>Camino a los campeonatos</h3><p class="p-sub">Quién cumple hoy el requisito, de los que tienen edad para ir. Toca uno para ver los nombres.</p>${C.ctos.map(o => `<details class="p-barra"><summary><span>${esc(abre(o))}${o.id === 'an-alever' ? ' (2014, con mínima)' : o.id === 'rk-ver' ? ' (2015, por puntos)' : ''}</span><b>${o.ok.length} de ${o.t}</b><div><i style="width:${o.ok.length / o.t * 100}%"></i></div></summary><p>${o.ok.length ? o.ok.map(id => SW[id] ? `<a href="${fichaHref(SW[id])}">${esc(nomCorto(SW[id].n))}</a>` : '').join('') : 'Nadie todavía.'}</p>${(o.casi || []).length ? `<p class="p-sub">Tienen puntos para entrar, pero les falta nadar alguna de las cuatro pruebas:</p><p>${o.casi.map(id => SW[id] ? `<a href="${fichaHref(SW[id])}">${esc(nomCorto(SW[id].n))}</a>` : '').join('')}</p>` : ''}</details>`).join('')}</div></div></section>
      <section id="p-fuerte" class="p-pleg" data-corto="Mejor puesto de España por prueba y categoría"><h2>Dónde es fuerte el club</h2><p class="p-sub">El mejor puesto de España que tiene el club en cada prueba y categoría, siempre entre los de su mismo año y sexo. Cuanto más intenso, más arriba. Toca una casilla para ver de quién es.</p><div class="p-caja" data-z="calor"></div></section>
      <section id="p-forma" class="p-pleg" data-corto="Quién más ha bajado sus tiempos"><h2>Quién está progresando</h2><div class="p-g p-g22"><div class="p-caja"><h3>Los que más han bajado en un año</h3><p class="p-sub">Sus marcas de hoy frente a las que tenían hace un año por estas fechas. Dos pruebas como mínimo.</p>${gente(C.nad.filter(x => x.anyo[0] >= 2 && x.anyo[2] > 0).sort((a, b) => b.anyo[2] - a.anyo[2]).slice(0, 8), x => `${x.anyo[2].toFixed(1).replace('.', ',')} % más rápido`, x => x.anyo[2])}</div>
        <div class="p-caja"><h3>Los que más progresaron para su edad</h3><p class="p-sub">Temporada 25-26, comparados con nadadores de su misma edad y nivel. Tres pruebas como mínimo.</p>${gente(C.nad.filter(x => x.dest && x.dest[0] >= 60).sort((a, b) => b.dest[0] - a.dest[0]).slice(0, 8), x => `más que el ${x.dest[0]} %`, x => x.dest[0], 100)}</div></div></section>
      <section id="p-temps" class="p-pleg" data-corto="Nadadores, top-10 y podios desde 2013"><h2>Temporada a temporada</h2><p class="p-sub">La barra más apagada es la temporada en curso, todavía sin terminar.</p><div class="p-mini">${[['Nadadores', h => h.n], ['Entre los 10 mejores de España', h => h.t10], ['Entre los 3 mejores de Andalucía', h => h.an3], ['Podios en campeonatos', h => h.cto.es.pod + h.cto.an.pod]].map(([t, v]) => mini(t, DATA.historia || [], v)).join('')}</div></section>`;
    const M = $('[data-z="mapa"]', host), mapa = () => { M.innerHTML = dibujaMapa(N, f.sx, ancho(M)); };
    const quien = id => { const s = SW[id]; if (!s) return; f.id = id; f.cat = null; $$('.p-mcat', M).forEach(x => x.classList.remove('sel')); $$('.p-nad', M).forEach(x => x.classList.toggle('sel', x.dataset.id === String(id))); const c = catDeMapa(s.y), G = N.filter(x => x.id !== s.id && catDeMapa(x.y) === c && (!f.sx || x.g === f.sx)), g = G.filter(x => x.best < s.best).length, e = [...s.ev].sort((a, b) => b.pts - a.pts)[0];
      $('[data-quien]', host).innerHTML = `<b>${esc(s.n)}</b>, ${c.label.toLowerCase()} de ${s.y}: <b>${s.best} puntos</b>${e ? ` en ${esc(e.e.toLowerCase())}` : ''}.${g ? ` Más que ${g} de los otros ${G.length} de su categoría.` : ''} <a class="p-lb" href="${fichaHref(s)}">Abrir su panel</a>`; };
    const cual = k => { const c = DATA.cats.find(x => x.key === k), G = N.filter(x => catDeMapa(x.y) === c && (!f.sx || x.g === f.sx)).sort((a, b) => b.best - a.best); if (!G.length) return; f.id = null; f.cat = k; $$('.p-nad', M).forEach(x => x.classList.remove('sel')); $$('.p-mcat', M).forEach(x => x.classList.toggle('sel', x.dataset.catm === k));
      $('[data-quien]', host).innerHTML = `<b>${c.label}</b> (${c.yrs.length > 2 && !/ant/.test(c.yt) ? `${Math.min(...c.yrs)} a ${Math.max(...c.yrs)}` : c.yt.replace('-', ' y ').replace('y ant.', 'y antes')}): ${G.length} ${f.sx === 'F' ? 'nadadora' : 'nadador'}${G.length === 1 ? '' : f.sx === 'F' ? 's' : 'es'}${G.length >= 5 ? `, la mitad pasa de <b>${mitad(G)} puntos</b>` : ''}. ${G.length > 1 ? 'La marca más alta' : 'Su marca'} es de <a class="p-lb" href="${fichaHref(G[0])}">${esc(nomCorto(G[0].n))}</a>, ${G[0].best}.`; };
    plegables(document); mapa(); if (mv() && f.id) quien(f.id); calor($('[data-z="calor"]', host)); let w = window.innerWidth; const re = () => { if (!host.isConnected) return window.removeEventListener('resize', re); if (window.innerWidth !== w) { w = window.innerWidth; mapa(); } }; window.addEventListener('resize', re);
    host.onclick = e => {
      const ct = e.target.closest('[data-catm]'); if (ct) return cual(ct.dataset.catm);
      if (mv() && M.contains(e.target)) {   // con el dedo no se acierta un punto pequeño: se coge el más cercano y se enseña quién es
        const q = M.firstElementChild.getBoundingClientRect(), px = e.clientX - q.left, py = e.clientY - q.top, c = $$('.p-nad:not(.off)', M).map(c => [Math.hypot(+c.getAttribute('cx') - px, +c.getAttribute('cy') - py), c]).sort((a, b) => a[0] - b[0])[0];
        if (c && c[0] < 26) quien(c[1].dataset.id); return; }
      const b = e.target.closest('[data-sx],[data-id],[data-ir],[data-cel]'); if (!b) return; const d = b.dataset; if (d.sx !== undefined) { f.sx = d.sx; $$('[data-sx]', host).forEach(x => x.classList.toggle('on', x === b)); mapa(); const s = f.id && SW[f.id]; if (f.cat) cual(f.cat); else if (s && (!f.sx || s.g === f.sx)) quien(f.id); else $('[data-quien]', host).textContent = 'Toca un punto o una categoría.'; } else if (d.id) location.hash = fichaHref(SW[d.id]); else if (d.ir) { const el = document.getElementById(d.ir); abrir(el, true); el.scrollIntoView({behavior: 'smooth', block: 'start'}); }
      else if (d.cel) { const [id, ev, p, t] = d.cel.split('|'), s = SW[id]; $('[data-cel-t]', host).innerHTML = `<b>${esc(s.n)}</b> (${s.y}) es ${p}º de ${t} de España en ${esc(ev)}. <a href="${fichaHref(s)}">Abrir su panel</a>`; $$('[data-cel]', host).forEach(x => x.classList.toggle('on', x === b)); } };
    if (typeof cmpBind === 'function') cmpBind(host);
  }
  const nomCorto = n => { const p = String(n).split(' '); let i = 1; while (i < p.length - 1 && /^(de|del|la|las|los|van|von|der|den|da|di|y|\w\.?)$/i.test(p[i])) i++; return p.slice(0, i + 1).join(' '); };
  const gente = (L, t, v, tope) => { const m = tope || Math.max(...L.map(v)); return L.length ? L.filter(x => SW[x.id]).map(x => `<a class="p-gen" href="${fichaHref(SW[x.id])}"><span>${esc(nomCorto(SW[x.id].n))} <small>${SW[x.id].y}</small></span><b>${t(x)}</b><div><i style="width:${v(x) / m * 100}%"></i></div></a>`).join('') : '<p class="p-sub">Aún no hay datos para comparar.</p>'; };
  const catDeMapa = y => DATA.cats.find(c => c.yrs.includes(y)) || DATA.cats[y > 2012 ? 0 : DATA.cats.length - 1], mitad = G => { const v = G.map(s => s.best).sort((a, b) => a - b), n = v.length; return Math.round((v[Math.floor((n - 1) / 2)] + v[Math.floor(n / 2)]) / 2); };
  function dibujaMapa(N0, sx, W) {
    const H = mv() ? 400 : W > 1000 ? 560 : 640, x0 = 34, x1 = W - 4, y0 = 52, y1 = H - 44, an = s => Math.max(2006, s.y), ys = [...new Set(N0.map(an))].sort((a, b) => b - a), max = Math.ceil(Math.max(...N0.map(s => s.best)) / 100) * 100, r = mv() ? 4 : 6, X = y => x0 + (ys.indexOf(y) + .5) / ys.length * (x1 - x0), Y = p => y1 - p / max * (y1 - y0), pu = [], mio = s => BEN && s.id === BEN.id;
    const P = [...N0].sort((a, b) => a.best - b.best).map(s => { const y = Y(s.best), cx = X(an(s)); const mk = Math.max(3, Math.floor(((x1 - x0) / ys.length - r) / r)); let k = 0, x; do { x = cx + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * r; k++; } while (k < mk && pu.some(p => Math.hypot(p[0] - x, p[1] - y) < r * 1.9)); pu.push([x, y]); return {s, x, y}; }).sort((a, b) => !!mio(a.s) - !!mio(b.s));
    const an1 = (x1 - x0) / ys.length, bandas = DATA.cats.map(c => { const L = ys.filter(y => catDeMapa(y) === c); if (!L.length) return null; const G = N0.filter(s => catDeMapa(s.y) === c && (!sx || s.g === sx)); return {c, a: X(L[0]) - an1 / 2, b: X(L[L.length - 1]) + an1 / 2, m: G.length >= 5 ? mitad(G) : null}; }).filter(Boolean);
    return svg(W, H, 'Nivel de cada nadador por categoría y año de nacimiento', `${bandas.map(({c, a, b, m}, i) => `<g class="p-mcat" data-catm="${c.key}"><rect class="${i % 2 ? '' : 'par'}" x="${a}" y="0" width="${b - a}" height="${y1}"/><text x="${(a + b) / 2}" y="17" text-anchor="middle">${mv() ? c.label.slice(0, b - a < 40 ? 3 : 4) + '.' : c.label}</text>${m === null ? '' : `<text class="n" x="${(a + b) / 2}" y="36" text-anchor="middle">${m}</text>`}</g>`).join('')}${Array.from({length: Math.floor(max / 200) + 1}, (_, i) => i * 200).map(v => `<line class="p-rej" x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${x0 - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${ys.map(y => `<text x="${X(y)}" y="${H - 24}" text-anchor="middle">${mv() ? "'" + String(y).slice(2) : y}</text>`).join('')}<text x="${x0}" y="${H - 5}">más pequeños</text><text x="${x1}" y="${H - 5}" text-anchor="end">mayores (2006 y antes, juntos)</text>
      ${bandas.filter(b => b.m !== null).map(({a, b, m}) => `<line class="p-mitad" x1="${a + 3}" x2="${b - 3}" y1="${Y(m)}" y2="${Y(m)}"/>`).join('')}${P.map(({s, x, y}) => `<circle class="p-pt p-nad${sx && s.g !== sx ? ' off' : ''}" data-id="${s.id}" data-tip="${esc(s.n)}\n${s.y}, ${s.best} puntos" cx="${x}" cy="${y}" r="${mio(s) ? r + 3 : r}" fill="${mio(s) ? 'var(--p-yo)' : 'var(--p-banda)'}"/>`).join('')}`);
  }
  function calor(h) {
    const cats = DATA.cats.map(c => [c.key, c.label]), T0 = {}; DATA.swimmers.forEach(s => s.ev.forEach(e => { const r = e.rk && e.rk.y && e.rk.y.es; if (!r || !r[0] || r[1] < 20 || !s.cat) return; const k = e.e + '|' + s.cat, q = r[0] / r[1]; if (!T0[k] || r[0] < T0[k].r[0] || r[0] === T0[k].r[0] && q < T0[k].q) T0[k] = {q, r, s}; }));
    const evs = [...new Set(Object.keys(T0).map(k => k.split('|')[0]))].sort(ordEv), n = p => p <= 3 ? 5 : p <= 10 ? 4 : p <= 25 ? 3 : p <= 50 ? 2 : 1;
    h.innerHTML = `<div class="p-calor" style="--n:${cats.length}"><span></span>${cats.map(c => `<span class="c">${esc(mv() ? c[1].slice(0, 4) + '.' : c[1])}</span>`).join('')}${evs.map(ev => `<span class="n">${fr(ev)}${ev}</span>${cats.map(([k]) => { const x = T0[ev + '|' + k]; return x ? `<button class="q${n(x.r[0])}" data-cel="${x.s.id}|${ev}|${x.r[0]}|${x.r[1]}" data-tip="${esc(x.s.n)}\n${x.r[0]}º de ${x.r[1]} en ${ev}">${x.r[0]}º</button>` : '<span class="v"></span>'; }).join('')}`).join('')}</div>
      <p class="p-frase" data-cel-t>Toca una casilla para ver de quién es el puesto.</p><div class="p-ley">${[['q5', 'entre los 3 primeros'], ['q4', 'entre los 10'], ['q3', 'entre los 25'], ['q2', 'entre los 50'], ['q1', 'más atrás']].map(([c, t]) => `<span><i class="${c}"></i>${t}</span>`).join('')}</div>`;
  }
  function mini(t, H0, f) {
    const L = H0.filter(h => h && h.t).slice(-13), v = L.map(f), m = Math.max(1, ...v), W = 300, H = 130, p = W / L.length, u = L.filter(h => !h.curso).pop(), mx = v.indexOf(Math.max(...v));
    return `<div class="p-caja"><h3>${t}</h3><p class="p-sub">${u ? `<b>${f(u)}</b> en la ${nomT(u.t)}` : ''}</p>${svg(W, H, t + ' por temporada', L.map((h, i) => { const a = v[i] / m * 86; return `<g data-tip="${nomT(h.t)}${h.curso ? ' (en curso)' : ''}: ${v[i]}"><rect x="${i * p}" y="0" width="${p}" height="${H}" fill="transparent"/><rect x="${i * p + 2}" y="${104 - a}" width="${p - 4}" height="${Math.max(1, a)}" rx="3" fill="var(--p-banda)" opacity="${h.curso ? .4 : 1}" ${h.curso ? 'stroke="var(--p-banda)" stroke-dasharray="3 2"' : ''}/>${i === mx ? `<text class="f" x="${i * p + p / 2}" y="${98 - a}" text-anchor="middle">${v[i]}</text>` : ''}${i % 3 === 0 || i === L.length - 1 && i % 3 === 0 ? `<text x="${i * p + p / 2}" y="122" text-anchor="middle">${nomT(h.t)}</text>` : ''}</g>`; }).join(''), 'style="width:100%;height:auto"')}</div>`;
  }

  /* ═══ Rankings: los nuestros en ese ranking, de primero a último ═══
     Los nombres están siempre a la vista; tocar un punto resalta su línea (no abre la ficha: eso lo hace el nombre). */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-pu]'); if (!b) return; const c = b.closest('.p-nuestros'), f = c.querySelector(`[data-nu="${b.dataset.pu}"]`), d = f && f.closest('details'); if (!f) return;
    if (d) d.open = true; c.querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); f.classList.add('on');
  });
  function tira(filasR, total, donde) {
    const N = filasR.filter(x => x[7] && SW[String(x[10])]); if (!N.length || total < 3) return ''; const u = [], mio = x => BEN && String(x[10]) === String(BEN.id) ? 'yo' : '';
    const fila = x => `<li><a href="${fichaHref(SW[String(x[10])])}" class="${mio(x)}" data-nu="${x[10]}"><b>${x[5]}º</b><span>${esc(x[0])}</span><em>${fmt(x[3])}</em></a></li>`, V = N.slice(0, 10), R = N.slice(10);
    return `<div class="pnl"><div class="p-caja p-nuestros"><h3>${N.length === 1 ? 'El nuestro' : `Los ${N.length} nuestros`} en ${donde}</h3><div class="p-tira"><div class="p-via">${N.map(x => { const q = (x[5] - 1) / (total - 1) * 100; let k = 0; while (u.some(o => o[1] === k && Math.abs(o[0] - q) < 5)) k++; u.push([q, k]); return `<button type="button" class="${mio(x)}" data-pu="${x[10]}" style="left:${q}%;--k:${k}" data-tip="${esc(x[0])}\n${x[5]}º de ${total}: ${fmt(x[3])}" aria-label="${esc(x[0])}, ${x[5]}º"></button>`; }).join('')}</div><div class="p-ejes2" style="--k:${Math.max(...u.map(o => o[1]))}"><span>1º</span><span>${Math.round(total / 2)}º</span><span>${total}º</span></div></div><ul class="p-nu">${V.map(fila).join('')}</ul>${R.length ? `<details class="p-nu-mas"><summary>Ver los otros ${R.length}</summary><ul class="p-nu">${R.map(fila).join('')}</ul></details>` : ''}</div></div>`;
  }

  /* ═══ Competiciones: la temporada en una línea ═══ */
  function carril(comps, hoy) {
    const a = PNL.diaTemp(hoy, T), L = comps.filter(c => c.desde >= '2026-09-01' && c.desde <= '2027-08-15').sort((x, y) => x.desde < y.desde ? -1 : 1); if (L.length < 2) return ''; const W = Math.max(300, Math.min(1296, document.getElementById('app').clientWidth - (mv() ? 28 : 64)) - (mv() ? 28 : 40)), X = d => 8 + d / 345 * (W - 16), h = W < 420 ? 10 : 15, u = [], sig = L.find(c => c.desde >= hoy), hechas = L.filter(c => c.hasta < hoy).length;
    const P = L.map(c => { const x = X(diaTemp(c.desde, T)); let k = 0; while (u.some(o => o[1] === k && Math.abs(o[0] - x) < h)) k++; u.push([x, k]); return {c, x, k}; }), n = Math.max(...P.map(p => p.k)), y = 20 + n * h;
    return `<div class="pnl"><div class="p-caja"><h3>La temporada en una línea</h3><p class="p-sub">${hechas} hechas y ${L.length - hechas} por venir.${sig ? ` La próxima, el ${diaC(sig.desde)}: <b>${esc(corto(sig.titulo))}</b>${piscinaDe(sig.titulo) ? ', ' + pm(piscinaDe(sig.titulo)) : ''}.` : ''}</p>${svg(W, y + 34, 'Competiciones de la temporada', `<line x1="8" x2="${W - 8}" y1="${y}" y2="${y}" stroke="var(--p-via)" stroke-width="3" stroke-linecap="round"/><line x1="8" x2="${X(a)}" y1="${y}" y2="${y}" stroke="var(--p-otro)" stroke-width="3" stroke-linecap="round"/>${MESES.slice(0, 11).map((m, i) => `<text x="${X(i * 30.4 + 15)}" y="${y + 26}" text-anchor="middle">${W < 420 ? m[0].toUpperCase() : m}</text>`).join('')}
      ${P.map(({c, x, k}) => { const f = c.hasta < hoy, s = c === sig; return `<a href="#directo?c=${encodeURIComponent(c.id)}" data-tip="${esc(c.titulo)}\n${diaC(c.desde)}${piscinaDe(c.titulo) ? '\n' + pm(piscinaDe(c.titulo)) : ''}"><circle cx="${x}" cy="${y - k * h}" r="${h * .8}" fill="transparent"/><circle cx="${x}" cy="${y - k * h}" r="${s ? h / 2 : h / 2.7}" fill="${s ? 'var(--p-yo)' : f ? 'var(--p-otro)' : 'var(--p-sup)'}" stroke="${s || f ? 'var(--p-sup)' : 'var(--p-otro)'}" stroke-width="2"/></a>`; }).join('')}`)}</div></div>`;
  }
  return {ficha, club, nivelClub, destacados, datos, lista, irFicha, nomCorto, tira, carril};
})();
