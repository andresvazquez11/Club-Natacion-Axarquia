/* Tablero del Resumen (diciembre de 2026): lo primero que ve un padre al entrar. Va encima del panel de detalle (panel.js) y mira la misma prueba:
   al cambiarla cambian la última competición, el tiempo para la próxima y la gráfica; el resto es de todo el nadador.
   Movimientos: la marca vieja se hace polvo y deja la nueva, los números giran, las fechas caen en cascada y la rueda se abre.
   Cada tarjeta se anima una vez, al verse. Con «reducir movimiento» todo aparece ya puesto. Como en toda la web, los tiempos rápidos van ABAJO. */
const TABLERO = (() => {
  const {fmt, seg, dia, diaC, dias, nomT, mejor, ultima, haceUnAnyo, proxima, filas} = PNL;
  const T = '2627', TA = '2526', RUEDA = ['Libre', 'Mariposa', 'Estilos', 'Espalda', 'Braza'], MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], TOPE = 6;
  const pl = (n, uno, varios) => n === 1 ? uno : varios, pc = p => p.replace('m', ' m');

  /* ═══ Cuentas (sin pantalla; se prueban con node) ═══ */
  /* todas sus carreras por fecha, con la mejor marca que tenía antes en esa prueba y piscina */
  function carreras(s) {
    const L = Object.entries(s.evs).flatMap(([ev, l]) => l.map(m => ({ev, f: m[0], t: m[1], p: m[2], pts: m[3] || 0, te: m[4], c: m[5]}))).sort((a, b) => a.f < b.f ? -1 : a.f > b.f ? 1 : b.t - a.t), m = {};
    L.forEach(r => { const k = r.ev + '|' + r.p; r.a = m[k] === undefined ? null : m[k]; r.mm = r.a !== null && r.t < r.a; if (r.a === null || r.t < r.a) m[k] = r.t; });
    return L;
  }
  /* rel: fechas de sus relevos. También son carreras suyas, así que suman en las carreras y en los días.
     Los equipos de relevos están guardados desde julio de 2026 (carreras/): en la 25-26 se dice, porque faltan los de antes */
  const deTemp = f => { const y = +f.slice(2, 4) - (f.slice(5, 7) < '09' ? 1 : 0); return `${String(y).padStart(2, '0')}${String(y + 1).padStart(2, '0')}`; };
  function numeros(s, R, te, hoy, rel = []) {
    const L = R.filter(r => r.te === te), Q = rel.filter(f => deTemp(f) === te), n = L.length + Q.length; if (!n) return null;
    const d = new Set([...L.map(r => r.f), ...Q]).size, mm = new Set(L.filter(r => r.mm).map(r => r.ev + r.p)).size, h = te === T ? haceUnAnyo(s, hoy) : {n: 0}, pt = Math.max(0, ...L.map(r => r.pts));
    return [[d, pl(d, 'día de competición', 'días de competición')], [n, pl(n, 'carrera', 'carreras') + (Q.length ? `, ${Q.length} de ${pl(Q.length, 'relevo', 'relevos')}${te === TA ? ' desde julio' : ''}` : '')], [mm, pl(mm, 'prueba mejorada', 'pruebas mejoradas')],
      h.n ? [`${h.mejor} de ${h.n}`, `${pl(h.n, 'prueba', 'pruebas')} más rápido que hace un año`] : [pt, 'puntos en su mejor carrera']];
  }
  /* marcas nuevas de la temporada (o de la última en la que compitió): la más reciente de cada prueba y piscina */
  function nuevas(R) {
    const te = R.reduce((a, r) => r.te > a ? r.te : a, ''), m = new Map(); R.filter(r => r.te === te && (r.mm || r.a === null)).forEach(r => { const k = r.ev + '|' + r.p, v = m.get(k); m.set(k, v && v.f === r.f ? {...r, a: v.a} : r); });
    const L = [...m.values()].sort((a, b) => a.f < b.f ? 1 : a.f > b.f ? -1 : (b.a ? b.a / b.t : 0) - (a.a ? a.a / a.t : 0)); if (L.length) return {te, L};
    const b = new Map(); R.forEach(r => { const v = b.get(r.ev); if (!v || r.pts > v.pts || (r.pts === v.pts && r.p === v.p && r.t < v.t)) b.set(r.ev, r); });      // sin marcas nuevas: sus mejores pruebas por puntos
    return {te, mejores: true, L: [...b.values()].sort((x, y) => y.pts - x.pts)};
  }
  /* mejor carrera por puntos en cada estilo, de los últimos 14 meses (los que valen para los relevos) */
  function estilos(R, hoy) {
    const d = new Date(Date.parse(hoy) - 425 * 864e5).toISOString().slice(0, 10);
    return RUEDA.map(n => { const q = R.filter(r => r.ev.endsWith(n) && r.f >= d && r.pts > 0); return {n, r: q.length ? q.reduce((a, b) => b.pts > a.pts ? b : a) : null}; });
  }
  const rango = (a, b) => { const [d, m] = [+a.slice(8), MESL[a.slice(5, 7) - 1]], [e, n] = [+b.slice(8), MESL[b.slice(5, 7) - 1]]; return a === b ? `${d} de ${m}` : m === n ? `${d} al ${e} de ${m}` : `${d} de ${m} al ${e} de ${n}`; };
  /* nombre corto y con sus palabras: «XXXV Campeonato Andalucía Alevín invierno» → «Campeonato de Andalucía Alevín de invierno» */
  const nombre = t => String(t).replace(/^(Final )?[XVLI]+ /, '$1').replace(/^Final Jornada Liga.*/, 'Jornada final de Liga').replace(/(Jornada Liga).*/, '$1').replace(/ - (Málaga|Zona oriental)$/i, '').replace(/ y [XVLI]+ /, ' y ')
    .replace(/Campeonato Andalucía/, 'Campeonato de Andalucía').replace(/Andalucía clubes/, 'Andalucía de clubes').replace(/([^e]) (invierno|verano|primavera)\b/, '$1 de $2').trim();
  /* hasta tres campeonatos con lo que le falta: barra llena = ya entra o ya tiene la mínima */
  function metas(s, D, estado, abre) {
    const con = s.ctos.filter(c => c.rk || c.min), L = (con.length ? con : s.ctos).slice(0, 3);
    return L.map(c => { let w = null; const [k, x] = estado(s, c);
      if (c.rk) w = c.rk.me ? Math.min(100, Math.round(100 * c.rk.me.pts / Math.max(1, c.rk.corte))) : 0;
      else if (c.min) { const F = filas(s, c, D.cal), q = F.find(r => r.pct !== null); w = F.some(r => r.ok) ? 100 : q ? Math.max(3, Math.round(100 - Math.min(25, Math.max(0, q.pct)) / 25 * 98)) : 0; }
      return {id: c.id, n: abre(c), f: c.ft || dia(c.d1), lugar: c.ft ? '' : c.lugar, w, ok: k === 'p-m', x}; });
  }

  /* ═══ Movimiento ═══ */
  const quieto = () => !('IntersectionObserver' in window) || !Element.prototype.animate || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const E = 'cubic-bezier(.2,.8,.2,1)', esp = ms => new Promise(r => setTimeout(r, ms));
  const an = (e, k, o) => { if (e && !quieto()) e.animate(k, {fill: 'backwards', easing: E, ...o}); };
  /* POLVO: pinta el texto en un lienzo y lo rompe en granos que se van de izquierda a derecha, subiendo y apagándose */
  function polvo(el, caja, {ms = 900, sube = 26} = {}) {
    const Q = el.getBoundingClientRect(), B = caja.getBoundingClientRect(), M = 60, dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.ceil(Q.width + M * 2), H = Math.ceil(Q.height + M * 2); if (!Q.width || Q.bottom < 0 || Q.top > window.innerHeight) return;
    const o = document.createElement('canvas'); o.width = W * dpr; o.height = H * dpr; const x = o.getContext('2d', {willReadFrequently: true}); if (!x) return; x.scale(dpr, dpr); x.textBaseline = 'alphabetic';
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let nd;
    while ((nd = w.nextNode())) { const cs = getComputedStyle(nd.parentElement), r = document.createRange(), tx = nd.data; x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.fillStyle = cs.color;
      for (let i = 0; i < tx.length; i++) { if (!tx[i].trim()) continue; r.setStart(nd, i); r.setEnd(nd, i + 1); const q = r.getBoundingClientRect(), m = x.measureText(tx[i]), as = m.fontBoundingBoxAscent, de = m.fontBoundingBoxDescent; x.fillText(tx[i], q.left - Q.left + M, q.top - Q.top + M + (q.height - as - de) / 2 + as); } }
    const px = x.getImageData(0, 0, o.width, o.height).data, P = []; let paso = Math.round(1.5 * dpr);
    const contar = p => { let n = 0; for (let j = 0; j < o.height; j += p) for (let i = 0; i < o.width; i += p) if (px[(j * o.width + i) * 4 + 3] > 90) n++; return n; }; while (contar(paso) > 5200) paso++;
    for (let j = 0; j < o.height; j += paso) for (let i = 0; i < o.width; i += paso) { const k = (j * o.width + i) * 4; if (px[k + 3] > 90) P.push({x: i / dpr, y: j / dpr, c: `rgb(${px[k]},${px[k + 1]},${px[k + 2]})`, d: (i / dpr - M) / Q.width * .5 + Math.random() * .1, vx: 14 + Math.random() * 46, vy: -sube * (.3 + Math.random()), r: Math.random() * 6.28, s: paso / dpr}); }
    const c = document.createElement('canvas'); c.className = 'tb-polvo'; c.setAttribute('aria-hidden', 'true'); c.width = o.width; c.height = o.height; c.style.cssText = `width:${W}px;height:${H}px;left:${Q.left - B.left - M - caja.clientLeft}px;top:${Q.top - B.top - M - caja.clientTop}px`; caja.append(c);
    const g = c.getContext('2d'), t0 = performance.now(); g.scale(dpr, dpr);
    const f = t => { const k = Math.max(0, (t - t0) / ms); if (k >= 1 || !c.isConnected) { c.remove(); return; } g.clearRect(0, 0, W, H); g.globalAlpha = 1; const fr = M + k / .5 * Q.width;
      if (fr < W) { g.save(); g.beginPath(); g.rect(fr, 0, W - fr, H); g.clip(); g.drawImage(o, 0, 0, W, H); g.restore(); }
      for (const p of P) { if (p.x > fr) continue; const u = Math.max(0, Math.min(1, (k - p.d) / .4)); if (u >= 1) continue; const e = u * u * (3 - 2 * u), z = p.s * (1 - .45 * e); g.globalAlpha = 1 - e; g.fillStyle = p.c; g.fillRect(p.x + p.vx * e + Math.sin(p.r + u * 5) * 7 * e, p.y + p.vy * e + Math.cos(p.r + u * 4) * 6 * e, z, z); }
      requestAnimationFrame(f); }; requestAnimationFrame(f);
  }
  const forma = (e, t0 = 0) => an(e, [{opacity: 0, filter: 'blur(14px)', transform: 'translateX(-14px) scale(1.04)', clipPath: 'inset(-20% 100% -20% -10%)'}, {opacity: 1, filter: 'blur(0)', transform: 'none', clipPath: 'inset(-20% -20% -20% -10%)'}], {duration: 620, delay: t0});

  /* ═══ Pantalla ═══ */
  let H = null, X = null, V = null, ver = null;       // H: su hueco · X: lo que le pasa panel.js · V: lo que hay pintado
  const $ = q => H.querySelector(q), $$ = q => [...H.querySelectorAll(q)], tag = p => etiquetaPiscina(p);
  const caja = (k, tit, dentro, x = '') => `<section class="tb-c${k === "obj" ? "" : " tb-" + k}" data-tb="${k}"><div class="tb-cab"><h2>${tit}</h2>${x}</div>${dentro}</section>`;

  function montar(host, x) {
    H = host; X = x; const {s, D} = x, R = carreras(s), N = nuevas(R), ES = estilos(R, D.hoy), O = metas(s, D, x.estadoMeta, x.abre), rel = x.rel || [], nT = numeros(s, R, T, D.hoy, rel), nA = numeros(s, R, TA, D.hoy, rel), hoy = new Date(), hd = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    V = {R, N, ES, nums: {[T]: nT, [TA]: nA}, te: nT ? T : TA, hd, PX: D.prox.filter(p => p[1] >= hd), key: null, ult: 0, turno: {}};
    const con = ES.some(e => e.r), hayN = nT || nA;
    host.className = `tb${O.length ? '' : ' sin-obj'}${hayN ? '' : ' sin-num'}${con ? '' : ' sin-rue'}`;
    host.innerHTML = caja('ult', '', '<div class="tb-ultd"></div>') + (hayN ? caja('num', 'En números', `<div class="tb-nums"></div>${x.temporada ? `<button type="button" class="tb-mas" data-temporada="${Number(s.id)}">Ver y compartir su temporada</button>` : ''}`, nT && nA ? `<div class="tb-seg" role="group" aria-label="Temporada">${[TA, T].map(k => `<button type="button" data-te="${k}">${nomT(k)}</button>`).join('')}</div>` : `<span class="tb-suave">Temporada ${nomT(V.te)}</span>`) : '')
      + (con ? caja('rue', 'Sus estilos, por puntos', '<svg class="tb-rueda" viewBox="0 8 340 316" role="group" aria-label="Su mejor puntuación en cada estilo"></svg><p class="tb-pie" aria-live="polite"></p>') : '')
      + caja('mej', '', '') + caja('sem', 'Próxima competición', '<div class="tb-falta"></div><div class="tb-ritmo"></div><button type="button" class="tb-mas" data-cita hidden>Dónde es, horarios y cómo llegar</button><ul class="tb-px"></ul>')
      + (O.length ? caja('obj', 'A qué puede llegar', `<div class="tb-obj">${O.map(o => `<button type="button" class="tb-ob" data-meta="${esc(o.id)}" data-ir="p-objetivos"><b>${esc(o.n)}</b><span>${esc(o.f)}${o.lugar ? ' · ' + esc(o.lugar) : ''}</span>${o.w === null ? '' : `<span class="tb-via${o.w >= 100 ? ' ok' : ''}"><i style="width:${o.w}%"></i></span>`}<span class="${o.ok ? 'tb-ok' : ''}">${esc(o.x)}</span></button>`).join('')}</div>`) : '');
    if (!x.rel && x.relevos) { const v = V; x.rel = []; x.relevos.then(f => { x.rel = f; if (V === v && H.isConnected && f.length) conRelevos(); }); }
    if (hayN) fichas(); if (con) rueda(); cabMej(); semana(); host.onclick = tocar; pintar(false); cita(); entrada();
  }
  function fichas() { $('.tb-nums').innerHTML = V.nums[V.te].map(([v, l]) => `<div class="tb-n"><b>${v}</b><span>${l}</span></div>`).join(''); marcaTe(); }
  /* los relevos llegan un poco después: se cambian solo las cifras, sin repetir la entrada (salvo que falte la tarjeta o el botón de temporada) */
  function conRelevos() {
    const {s, D} = X, N = {[T]: numeros(s, V.R, T, D.hoy, X.rel), [TA]: numeros(s, V.R, TA, D.hoy, X.rel)}; if ([T, TA].some(k => !N[k] !== !V.nums[k])) { montar(H, X); return; }
    V.nums = N; $$('.tb-n').forEach((c, i) => { c.firstElementChild.textContent = N[V.te][i][0]; c.lastElementChild.textContent = N[V.te][i][1]; });
  }
  const marcaTe = () => $$('[data-te]').forEach(b => { b.classList.toggle('on', b.dataset.te === V.te); b.setAttribute('aria-pressed', b.dataset.te === V.te); });

  function rueda() {
    const C = [170, 165], mx = Math.max(...V.ES.map(e => e.r ? e.r.pts : 0)) * 1.02, A = Math.PI * 2 / 5, pt = (a, r) => [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r].map(v => v.toFixed(1)); let q = '', d = '';
    V.ES.forEach((e, i) => { const a0 = -Math.PI / 2 + i * A - A / 2, a1 = a0 + A, r = e.r ? 112 * e.r.pts / mx : 0, [tx, ty] = pt((a0 + a1) / 2, 138), c = `var(--tbe-${e.n.toLowerCase()})`, t = `<text x="${tx}" y="${ty}">${e.r ? e.r.pts : '–'}</text><text class="no" x="${tx}" y="${+ty + 15}">${e.n}</text>`;
      if (!e.r) { q += `<g class="et">${t}</g>`; return; } const p = `M${C}L${pt(a0, r)}A${r} ${r} 0 0 1 ${pt(a1, r)}Z`;
      d += `<radialGradient id="tbg${i}" gradientUnits="userSpaceOnUse" cx="${C[0]}" cy="${C[1]}" r="112"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".45" style="stop-color:${c}" stop-opacity=".9"/><stop offset="1" style="stop-color:${c}"/></radialGradient>`;
      q += `<g class="q" data-q="${i}" role="button" tabindex="0" aria-label="${e.n}: ${e.r.pts} puntos"><path d="${p}" style="fill:${c}" filter="url(#tbbl)" opacity=".7"/><path d="${p}" fill="url(#tbg${i})" class="b"/><path d="M${C}L${pt(a0, 150)}L${pt((a0 + a1) / 2, 165)}L${pt(a1, 150)}Z" fill="transparent"/></g><g class="et" pointer-events="none">${t}</g>`; });
    const sv = $('.tb-rueda'); sv.innerHTML = `<defs><filter id="tbbl" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>${d}</defs>${[37, 75, 112].map(r => `<circle class="aro" cx="${C[0]}" cy="${C[1]}" r="${r}"/>`).join('')}${q}`;
    pie(V.ES.reduce((a, b) => (b.r ? b.r.pts : 0) > (a.r ? a.r.pts : 0) ? b : a));
    sv.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.q')) { e.preventDefault(); tocaRueda(e.target.closest('.q')); } };
  }
  const pie = e => { $('.tb-pie').innerHTML = `<b>${e.n}: ${e.r.pts} puntos</b><br>${e.r.ev}, ${fmt(e.r.t)} ${tag(e.r.p)} ${dia(e.r.f)}`; };
  function tocaRueda(g) { $('.tb-rueda').classList.add('sel'); $$('.tb-rueda .q').forEach(x => x.classList.toggle('on', x === g)); g.style.transformOrigin = '170px 165px'; an(g, [{transform: 'scale(1)'}, {transform: 'scale(1.1)', offset: .4}, {transform: 'none'}], {duration: 450}); pie(V.ES[g.dataset.q]); forma($('.tb-pie')); }

  function cabMej() {
    const {te, L, mejores} = V.N, vis = L.slice(0, TOPE), c = $('.tb-mej');
    c.innerHTML = `<div class="tb-lis"><div class="tb-cab"><h2>${mejores ? 'Sus mejores marcas, por puntos' : te === T ? 'Sus marcas nuevas de esta temporada' : `Sus marcas nuevas de la ${nomT(te)}`}</h2></div><ul class="tb-mj">${vis.map((m, i) => `<li><button type="button" data-ev="${m.ev}" data-pool="${m.p}" data-i="${i}"><span><b>${m.ev}</b><small>${mejores ? dia(m.f) : `${diaC(m.f)}, ${m.a ? `antes ${fmt(m.a)}` : 'primera vez'}`}</small></span><span class="der"><span class="tm">${fmt(m.t)}</span> ${tag(m.p)}<small${mejores ? ' class="pts"' : ''}>${mejores ? `${m.pts} puntos` : m.a ? '−' + seg(m.a - m.t) : 'nueva'}</small></span></button></li>`).join('')}</ul>${L.length > TOPE ? `<a class="tb-mas" href="${fichaHref(X.sw, 'marcas')}">Ver todas sus marcas</a>` : ''}</div>
      <div class="tb-gra"><div class="tb-cab"><h2 class="tb-gt"></h2><span class="tb-gp"></span></div><div class="tb-evo"></div><p class="tb-lee"></p></div>`;
  }
  function semana() {
    const P = V.PX, h = $('.tb-falta'); if (!P.length) { h.innerHTML = '<p class="tb-suave">Todavía no hay más competiciones publicadas para su categoría.</p>'; return; }
    const p = P[0], n = Math.max(0, dias(V.hd, p[0])), q = `<b>${esc(nombre(p[2]))}</b><small>${rango(p[0], p[1])}${p[3] ? ', ' + esc(p[3]) : ''}</small>`;
    h.innerHTML = n ? `<span class="num" aria-hidden="true">${[...String(n)].map(c => `<i>${c}</i>`).join('')}</span><span><small><span class="vh">${n} </span>${pl(n, 'día', 'días')} para</small>${q}</span>` : `<span><small>${p[0] === p[1] ? 'Es hoy' : 'Ya ha empezado'}</small>${q}</span>`;
    $('.tb-px').innerHTML = P.slice(1, 4).map(q => `<li><span class="d">${+q[0].slice(8)}<small>${MES[q[0].slice(5, 7) - 1]}</small></span><span><b>${esc(nombre(q[2]))}</b><small>${esc(q[3] || 'Sede por confirmar')}</small></span></li>`).join('');
  }

  /* lo que depende de la prueba elegida */
  function pintar(mover = true) {
    const {S, s, D} = X, U = S.U, W = ultima(s, S.ev, S.pool === 'todo' ? null : S.pool) || ultima(s, S.ev), r = W && W.carreras[0]; if (!r) return;
    const hay = p => p && (s.evs[S.ev] || []).some(m => m[2] === p), pool = S.pool !== 'todo' && hay(S.pool) ? S.pool : hay(S.rp) ? S.rp : r.pool, key = `${S.ev}|${pool}|${S.pool}`, igual = V.key === key; V.key = key; V.r = r; V.pool = pool;
    if (igual) { grafica(false); return; }
    const esa = U && Math.abs(dias(W.fecha, U.fecha)) < 6 && W.comp === U.comp, d = r.antes ? r.cs - r.antes : null, otras = esa ? U.carreras.filter(x => !(x.ev === r.ev && x.pool === r.pool)) : []; V.d = d;
    $('.tb-ult .tb-cab h2').innerHTML = `${esa ? 'Última competición' : `La última vez que nadó ${S.ev}`}: ${esc(nombre(W.comp))}, <span class="nb">${r.f >= '2026-09-01' ? diaC(r.f) : dia(r.f)}</span>`;
    $('.tb-ultd').innerHTML = `<button type="button" class="tb-gran"${d < 0 ? ' data-otra aria-label="Repetir el cambio de marca"' : ' disabled'}><span class="et"></span><span class="tb-t"></span></button><p class="tb-baja"></p>
      ${otras.length ? `<div class="tb-otras">${otras.map(o => `<button type="button" data-ev="${o.ev}" data-pool="${o.pool}"><b>${fmt(o.cs)} ${tag(o.pool)}</b><span>${o.ev}${o.puesto ? `, ${o.puesto}º` : ''}${o.antes && o.cs < o.antes ? ', <em>mejora</em>' : ''}</span></button>`).join('')}</div>` : ''}
      <div class="tb-leer">${esa ? '<button type="button" data-ir="p-ultima">Ver la carrera</button>' : '<button type="button" data-ir="p-temporada">Ver su temporada</button>'}</div>`;
    ultFin(); ritmo(); eligeMej(); grafica(mover); if (mover) { ult(); an($('.tb-ritmo'), [{opacity: 0, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}], {duration: 400}); }
  }
  const etUlt = que => { $('.tb-gran .et').innerHTML = `${V.r.ev} ${tag(V.r.pool)}${que}`; };
  function ultFin() {
    const {r, d} = V, t = $('.tb-t'), b = $('.tb-baja'); t.className = 'tb-t'; t.style.opacity = ''; t.textContent = fmt(r.cs); etUlt(d < 0 ? ` mejor marca${r.puesto ? `, acabó ${r.puesto}º` : ''}` : r.puesto ? ` acabó ${r.puesto}º` : ''); b.style.visibility = ''; b.className = 'tb-baja' + (d === null || d >= 0 ? ' no' : '');
    b.innerHTML = d === null ? 'Primera vez en esta piscina' : d < 0 ? `${seg(d)} menos que el ${dia(r.antesF)}` : d === 0 ? 'Iguala su mejor marca' : `A ${seg(d)} de su mejor marca, ${fmt(r.antes)}`;
  }
  async function ult() {
    const y = ++V.ult, v = V; $$('.tb-ult .tb-polvo').forEach(c => c.remove()); if (quieto()) return; const vivo = () => V === v && y === v.ult && H.isConnected, t = $('.tb-t');
    if (!(V.d < 0)) { ultFin(); forma(t); return; }
    etUlt(' antes'); t.className = 'tb-t vieja'; t.style.opacity = ''; t.textContent = fmt(V.r.antes); $('.tb-baja').style.visibility = 'hidden';
    await esp(750); if (!vivo()) return; const r = document.createElement('i'); r.className = 'raya'; t.append(r); an(r, [{transform: 'scaleX(0)'}, {transform: 'none'}], {duration: 240});
    await esp(380); if (!vivo()) return; polvo(t, $('.tb-ult'), {ms: 1150, sube: 44}); t.style.opacity = 0;
    await esp(620); if (!vivo()) return; ultFin(); forma(t); an($('.tb-baja'), [{opacity: 0, transform: 'translateY(10px)'}, {opacity: 1, transform: 'none'}], {duration: 450, delay: 380});
  }
  function ritmo() {
    const px = V.pr === undefined ? V.pr = proxima(X.s, X.D) : V.pr, h = $('.tb-ritmo'), q = px && V.PX.length && px.c[0] === V.PX[0][0] && px.L.find(l => l.ev === X.S.ev);
    h.innerHTML = q ? `<button type="button" data-ir="p-proxima"><span>Para ir en ritmo en ${q.ev}${px.pool ? '' : `, si se nada en ${pc(q.pool)}`}</span><b>${fmt(q.nor)} ${tag(q.pool)}</b><small>${X.frenteHoy(q)}</small></button>` : '';
  }
  const eligeMej = () => $$('.tb-mj button').forEach(b => { const on = b.dataset.ev === X.S.ev && b.dataset.pool === V.pool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  async function cambio(b, espera = 0) {
    if (quieto() || !b) return; const i = b.dataset.i, v = V, y = v.turno[i] = (v.turno[i] || 0) + 1, m = v.N.L[i], t = b.querySelector('.tm'), d = b.querySelector('.der small'), vivo = () => V === v && v.turno[i] === y && b.isConnected, fin = () => { t.className = 'tm'; t.textContent = fmt(m.t); t.style.opacity = d.style.opacity = ''; };
    if (!m.a || v.N.mejores) { fin(); forma(t, espera); return; } t.className = 'tm vieja'; t.textContent = fmt(m.a); t.style.opacity = ''; d.style.opacity = 0;
    await esp(espera + 420); if (!vivo()) return; polvo(t, $('.tb-mej'), {ms: 850, sube: 24}); t.style.opacity = 0;
    await esp(430); if (!vivo()) return; fin(); forma(t); an(d, [{opacity: 0, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}], {duration: 350, delay: 260});
  }
  /* su camino en la prueba elegida, solo con las marcas de una piscina */
  function grafica(mover) {
    const ev = X.S.ev, L = V.R.filter(r => r.ev === ev && r.p === V.pool), h = $('.tb-evo'), W = Math.max(250, Math.round(h.clientWidth || 320)), HH = window.innerWidth > 1019 ? 290 : 200, lee = $('.tb-lee');
    $('.tb-gt').textContent = `Su camino en ${ev}`; $('.tb-gp').innerHTML = tag(V.pool);
    if (L.length < 2) { h.innerHTML = `<svg viewBox="0 0 ${W} 120" width="${W}" height="120" role="img" aria-label="Una sola marca: ${fmt(L[0].t)}"><text class="g" x="${W / 2}" y="46" text-anchor="middle">${fmt(L[0].t)}</text><circle class="mej" cx="${W / 2}" cy="70" r="6.5"/></svg>`; lee.textContent = `${dia(L[0].f)}. Es su primera marca en esta piscina: cuando la repita, aquí se verá cómo va bajando.`; return; }
    const t = L.map(r => Date.parse(r.f)), c = L.map(r => r.t), mn = Math.min(...c), mx = Math.max(...c), bi = c.indexOf(mn), x = v => 26 + (v - t[0]) / (t[t.length - 1] - t[0] || 1) * (W - 62), y = v => HH - 56 - (v - mn) / (mx - mn || 1) * (HH - 96), P = L.map((r, i) => [x(t[i]), y(r.t)].map(v => +v.toFixed(1))), d = 'M' + P.map(p => p.join(' ')).join('L'), u = P.length - 1, izq = P[bi][0] < 90;
    h.innerHTML = `<svg viewBox="0 0 ${W} ${HH}" width="${W}" height="${HH}" role="img" aria-label="Sus ${L.length} carreras de ${ev} en ${pc(V.pool)}, los tiempos rápidos abajo"><defs><linearGradient id="tbar" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--p-yo)" stop-opacity=".3"/><stop offset="1" stop-color="var(--p-yo)" stop-opacity="0"/></linearGradient></defs>
      ${[40, (HH - 16) / 2, HH - 56].map(v => `<path class="rej" d="M0 ${v}H${W}"/>`).join('')}<path class="ar" d="${d}L${P[u][0]} ${HH - 32}L${P[0][0]} ${HH - 32}Z" fill="url(#tbar)"/><path class="li" d="${d}"/>${P.map((p, i) => `<circle class="${i === bi ? 'mej' : 'pu'}" cx="${p[0]}" cy="${p[1]}" r="${i === bi ? 6.5 : L.length > 25 ? 3 : 4.5}"/>`).join('')}
      ${bi ? `<text class="g" x="${Math.max(2, P[0][0] - 22)}" y="${P[0][1] - 14}">${fmt(c[0])}</text>` : ''}<text class="g" x="${izq ? Math.max(2, P[bi][0] - 22) : Math.min(W - 2, P[bi][0] + 24)}" y="${P[bi][1] + 25}" text-anchor="${izq ? 'start' : 'end'}">${fmt(mn)}</text><text x="2" y="${HH - 3}">${dia(L[0].f)}</text><text x="${W - 2}" y="${HH - 3}" text-anchor="end">${dia(L[u].f)}</text></svg>`;
    X.deslizar(h, P.map(p => p[0]), bi, 24, HH - 56, i => { const r = L[i]; lee.innerHTML = `<b>${fmt(r.t)}</b>, ${dia(r.f)}. ${esc(nombre(r.c || ''))}${i === bi ? ', su mejor marca' : ''}`; });
    if (mover) linea();
  }
  function linea() {
    if (quieto()) return; const l = $('.tb-evo .li'), ms = 1000; if (l) { const n = l.getTotalLength(); an(l, [{strokeDasharray: `${n} ${n}`, strokeDashoffset: n}, {strokeDasharray: `${n} ${n}`, strokeDashoffset: 0}], {duration: ms, easing: 'linear'}); an($('.tb-evo .ar'), [{opacity: 0}, {opacity: 1}], {duration: 700, delay: 600}); }
    $$('.tb-evo circle').forEach((c, i, A) => an(c, [{opacity: 0}, {opacity: 1}], {duration: 260, delay: ms * i / Math.max(1, A.length - 1)})); $$('.tb-evo .g').forEach((c, i) => an(c, [{opacity: 0}, {opacity: 1}], {duration: 350, delay: i ? ms : 100}));
  }
  /* enlace a los datos prácticos de la próxima (sede, horario, calendario): solo si los hay */
  function cita() { const b = H && H.isConnected && $('[data-cita]'), p = document.querySelector('#res-prox-top'); if (b) b.hidden = !(p && p.childElementCount); }

  function tocar(e) {
    const q = e.target.closest('.q'); if (q) { tocaRueda(q); return; } const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.te) { if (d.te !== V.te) { V.te = d.te; girar(); } }
    else if ('otra' in d) ult();
    else if ('temporada' in d) return;      // lo abre familias.js
    else if ('cita' in d) X.verCita();
    else { if (d.ev && X.S.pool !== 'todo' && d.pool !== X.S.pool) X.S.pool = 'todo'; X.clic(e); if (d.i) { cambio(b); forma($('.tb-gt')); } }
  }
  function girar() {
    marcaTe(); const N = V.nums[V.te], v = V; $$('.tb-n').forEach(async (c, i) => { const pon = () => { c.innerHTML = `<b>${v.nums[v.te][i][0]}</b><span>${v.nums[v.te][i][1]}</span>`; }; if (quieto() || !N) return pon();
      await esp(i * 90); an(c, [{transform: 'none'}, {transform: 'rotateX(90deg)'}], {duration: 190, easing: 'ease-in'}); await esp(185); pon(); an(c, [{transform: 'rotateX(-90deg)'}, {transform: 'rotateX(12deg)', offset: .65}, {transform: 'none'}], {duration: 420}); });
  }
  const cae = (e, t) => an(e, [{transform: 'translateY(-90%) scaleY(1.35)', opacity: 0}, {opacity: 1, offset: .35}, {transform: 'translateY(9%)', filter: 'brightness(1.7)', offset: .72}, {transform: 'none', filter: 'none', opacity: 1}], {duration: 620, delay: t});
  const ENTRA = {ult,
    num: () => $$('.tb-n').forEach((e, i) => an(e, [{transform: 'rotateX(-92deg)', opacity: 0}, {opacity: 1, offset: .2}, {transform: 'rotateX(14deg)', offset: .7}, {transform: 'none'}], {duration: 620, delay: 120 + i * 130})),
    rue: () => { $$('.tb-rueda .q').forEach((g, i) => { g.style.transformOrigin = '170px 165px'; an(g, [{transform: 'rotate(-70deg) scale(0)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 900, delay: i * 110, easing: 'cubic-bezier(.3,1.35,.5,1)'}); }); $$('.tb-rueda .et').forEach((g, i) => an(g, [{opacity: 0}, {opacity: 1}], {duration: 400, delay: 500 + i * 110})); },
    mej: () => { $$('.tb-mj button').forEach((b, i) => { an(b, [{opacity: 0, transform: 'translateX(-16px)'}, {opacity: 1, transform: 'none'}], {duration: 420, delay: i * 80}); cambio(b, 450 + i * 260); }); linea(); },
    sem: () => { $$('.tb-falta i').forEach((e, i) => cae(e, i * 130)); an($('.tb-falta > :last-child'), [{opacity: 0, transform: 'translateX(-14px)'}, {opacity: 1, transform: 'none'}], {duration: 450, delay: 330}); $$('.tb-px li').forEach((e, i) => cae(e, 380 + i * 150)); },
    obj: () => $$('.tb-ob').forEach((e, i) => { an(e, [{clipPath: 'inset(0 100% 0 0)'}, {clipPath: 'inset(0 0 0 0)'}], {duration: 650, delay: 100 + i * 300, easing: 'cubic-bezier(.45,0,.2,1)'}); an(e.querySelector('i'), [{transform: 'scaleX(0)'}, {transform: 'none'}], {duration: 900, delay: 380 + i * 300}); })};
  function entrada() {
    if (ver) ver.disconnect(); if (quieto()) return; let n = 0; const v = V, L = $$('.tb-c'); L.forEach(c => { c.style.opacity = 0; });
    ver = new IntersectionObserver(O => { for (const o of O) if (o.isIntersecting) { ver.unobserve(o.target); const c = o.target, t = (n++ % 7) * 90; setTimeout(() => { c.style.opacity = ''; if (V !== v || !H.isConnected) return; an(c, [{opacity: 0, transform: 'translateY(26px) scale(.97)'}, {opacity: 1, transform: 'none'}], {duration: 600}); ENTRA[c.dataset.tb](); }, t); setTimeout(() => { n = 0; }, 900); } }, {threshold: .12});
    L.forEach(c => ver.observe(c));
  }
  return {montar, pintar, cita, cuentas: {carreras, numeros, nuevas, estilos, nombre, rango, metas}};
})();
