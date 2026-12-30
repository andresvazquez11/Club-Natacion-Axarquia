/* «En qué destaca»: las pruebas de un nadador en una carrera de barras, mes a mes, con el mismo aspecto y mandos que la película del club.
   Cada barra es una prueba; lo que mide es a cuántos de cada 100 de su edad en España gana con su mejor marca de esa temporada, según las franjas por edad
   de panel/<id>.json (todas las edades, temporada 25-26). La temporada en curso no entra: va a medias y parecería que todos empeoran. */
const PELN = (() => {
  const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), suave = x => { x = lim(x); return x * x * (3 - 2 * x); }, Q = [3, 10, 25, 50, 75, 90];
  const temp = f => { const a = +f.slice(0, 4) - (+f.slice(5, 7) >= 9 ? 0 : 1); return String(a).slice(2) + String(a + 1).slice(2); }, tl = t => t.slice(0, 2) + '-' + t.slice(2);
  const corto = s => String(s.n).split(' ')[0], prueba = ev => ev.toLowerCase(), lista = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1];
  const COL = {Libre: ['#1d4fc4', '#60a5fa'], Espalda: ['#0b6f86', '#22d3ee'], Braza: ['#a8326f', '#fb7fb8'], Mariposa: ['#5b3bc4', '#a78bfa'], Estilos: ['#3f5a78', '#9fb9d6']}, estilo = ev => ev.split(' ').pop();
  /* a cuántos de cada 100 gana: entre franja y franja, en proporción. Los datos no afinan más allá del 3 % más rápido (97) ni del 10 % más lento (10); «or» desempata a los que están en el tope */
  function gana(C, cs) {
    if (!C) return null; if (cs <= C[0]) return {v: 97, or: 97 + (C[0] - cs) / C[0]}; if (cs >= C[5]) return {v: 10, or: 10 - (cs - C[5]) / C[5]};
    const i = C.findIndex((c, k) => k < 6 && cs <= c), v = 100 - (Q[i - 1] + (Q[i] - Q[i - 1]) * (cs - C[i - 1]) / (C[i] - C[i - 1])); return {v: Math.round(v), or: v};
  }
  /* 25 y 50 m juntas, con la tabla de piscinas de toda la web: si no, su mejor marca podía no ser la que cuenta (en 50 m nadan menos y mejores) */
  function de(D, ev, m) { for (const b of ['25m', '50m']) { const C = (D.franjas[`${D.s.g}|${ev}|${b}`] || {})[2000 + +temp(m[0]).slice(2) - D.s.y], cs = C && pasarPiscina(m[1], m[2], b, D.s.g, ev); if (cs) return gana(C, cs); } return null; }
  /* temporadas terminadas: [{t, e: edad, p: {prueba: {v, or, m: marca}}}] */
  function temporadas(D) {
    const ya = temp(D.hoy), T = {}; for (const [ev, L] of Object.entries(D.s.evs)) for (const m of L) { const t = temp(m[0]); if (t >= ya) continue; const x = de(D, ev, m); if (!x) continue; const p = (T[t] ||= {}); if (!p[ev] || x.or > p[ev].or) p[ev] = {...x, m}; }
    return Object.keys(T).sort().map(t => ({t, e: 2000 + +t.slice(2) - D.s.y, p: T[t]}));
  }
  const orden = p => Object.keys(p).sort((a, b) => p[b].or - p[a].or), vale = S => S.length > 0 && Object.keys(S[S.length - 1].p).length > 2;
  /* la que más ha subido entre su primera temporada y la última; al menos 5 */
  function subida(S) { const z = S[S.length - 1].p; return Object.keys(z).map(ev => { const a = S.find(x => x.p[ev]); return {ev, a: a.p[ev].v, t: a.t, d: z[ev].v - a.p[ev].v}; }).filter(x => x.d >= 5).sort((a, b) => b.d - a.d)[0] || null; }
  function frases(S) {
    return S.map((s, i) => { const O = orden(s.p), a = i && S[i - 1].p; if (!i) return `Con ${s.e} años, su mejor prueba es ${prueba(O[0])}`;
      const sube = O.filter(e => a[e]).map(e => [e, s.p[e].v - a[e].v]).sort((x, y) => y[1] - x[1])[0], era = orden(a)[0]; if (sube && sube[1] >= 10) return `Gran salto en ${prueba(sube[0])}: de ${a[sube[0]].v} a ${s.p[sube[0]].v}`;
      return O[0] === era ? `${prueba(O[0]).replace(/^./, c => c.toUpperCase())} sigue siendo su mejor prueba` : `Su mejor prueba pasa a ser ${prueba(O[0])}`; });
  }
  const final = S => { const u = subida(S); return {txt: `Sus mejores pruebas: ${lista(orden(S[S.length - 1].p).slice(0, 3).map(prueba))}`, u}; };
  /* mes a mes. El eje x cuenta temporadas con datos: 1,5 es la mitad de la segunda. Cada prueba tiene un valor el día de cada competición (su mejor marca de los últimos 12 meses)
     y otro al acabar la temporada, que es el definitivo; entre medias la barra avanza seguida. La edad con la que se compara también crece poco a poco durante el año */
  const dia = f => Date.parse(f + 'T12:00:00Z') / 864e5, ini = t => dia(`20${t.slice(0, 2)}-09-01`), ENTRA = .13, SALE = .42;
  function claves(D, S) {
    const K = {}, g = D.s.g; for (const [ev, L] of Object.entries(D.s.evs)) { const k = [];
      S.forEach((q, i) => { if (!q.p[ev]) return; const b = ['25m', '50m'].find(b => (D.franjas[`${g}|${ev}|${b}`] || {})[q.e]), Fr = D.franjas[`${g}|${ev}|${b}`], A = Fr[q.e - 1] || Fr[q.e], Z = Fr[q.e];
        for (const f of [...new Set(L.filter(m => temp(m[0]) === q.t).map(m => m[0]))].sort()) { const x = lim((dia(f) - ini(q.t)) / 365, 0, .985), cs = Math.min(...L.filter(m => m[0] <= f && dia(f) - dia(m[0]) <= 365).map(m => pasarPiscina(m[1], m[2], b, g, ev)).filter(Boolean)), v = gana(A.map((a, j) => a + (Z[j] - a) * x), cs); if (v) k.push([i + x, v.or]); }
        k.push([i + 1, q.p[ev].or]); });
      if (k.length) K[ev] = k; } return K;
  }
  function valorEn(k, x) { let j = -1; while (j + 1 < k.length && k[j + 1][0] <= x + 1e-9) j++; const a = k[j], b = k[j + 1];
    if (a && b && b[0] - a[0] <= 1) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); if (b && b[0] - x < ENTRA) return b[1] * suave(1 - (b[0] - x) / ENTRA); return a && x - a[0] < SALE ? a[1] : null; }
  /* la prueba que no nada en toda la temporada siguiente no desaparece de golpe: se apaga, baja al final y lo dice durante unos meses. 0 = sigue; de 0 a 1, yéndose */
  function yendose(k, x) { const a = k.filter(q => q[0] <= x + 1e-9).pop(), b = k.find(q => q[0] > x + 1e-9); return !a || x - a[0] < 1e-6 || (b && (b[0] - a[0] <= 1 || b[0] - x < ENTRA)) ? 0 : lim((x - a[0]) / SALE); }
  /* el orden de las barras, mes a mes: una prueba solo adelanta a otra si se nota (3 puntos). Con el tope en 97, si no, se cruzarían sin parar pruebas empatadas y marea. Al final, el orden exacto */
  const MESES = 12;
  function ordenes(S, K) {
    const n = S.length, E = Object.keys(K), O = []; let L = []; for (let q = 0; q <= n * MESES; q++) { const x = q / MESES, V = {}; for (const e of E) { const v = valorEn(K[e], x); if (v !== null) { const w = valorEn(K[e], Math.min(n, x + 2 / MESES)); V[e] = {v: Math.min(97, v), va: yendose(K[e], x) > 0, fin: Math.min(97, w === null ? v : w)}; } }
      L = L.filter(e => V[e]); for (const e of E.filter(e => V[e] && !L.includes(e)).sort((a, b) => V[b].fin - V[a].fin)) { let k = L.findIndex(z => V[z].va || V[z].v < V[e].v); L.splice(k < 0 ? L.length : k, 0, e); }   // la que entra va ya a su sitio, no trepa desde abajo
      /* adelanta si gana por 3 y dentro de dos meses sigue por delante; con 8 o más, siempre: el orden nunca contradice a los números */
      const pasa = (a, b) => { if (V[a].va !== V[b].va) return V[a].va; const d = V[b].v - V[a].v; return d >= 8 || (d >= 3 && V[b].fin > V[a].fin); }; for (let c = true, t = 0; c && t < 60; t++) { c = false; for (let k = 0; k + 1 < L.length; k++) if (pasa(L[k], L[k + 1])) { [L[k], L[k + 1]] = [L[k + 1], L[k]]; c = true; } }
      if (q === n * MESES) L = [...orden(S[n - 1].p)]; O.push([...L]); } return O;
  }
  /* cuánto se mueve la gráfica en cada tramo de 1/24 de temporada: lo que cambian las barras que se ven, las que entran o se apagan y los cambios de puesto */
  const FINO = 24;
  function movimiento(S, K, x0, O, cada, vis = 9) { const n = S.length, q = Math.round((n - x0) * FINO), A = []; let V0 = null; for (let i = 0; i <= q; i++) { const x = x0 + (n - x0) * i / q, V = (O[Math.min(n * MESES, Math.floor(x * MESES + 1e-6))] || []).slice(0, vis).map(e => [e, Math.min(97, valorEn(K[e], x) || 0), yendose(K[e], x) > 0]);
      if (V0) { const d = new Map(V0.map(v => [v[0], v])); A.push(V.some((v, j) => !V0[j] || V0[j][0] !== v[0] || V0[j][2] !== v[2]) ? 1 : V.reduce((s, v) => s + Math.abs(v[1] - d.get(v[0])[1]), 0) / (cada * (n - x0) / q) / 20); } V0 = V; } return A; }
  const compas = (S, K, x0, O, RE, vis) => { const n = S.length, cada = lim(66 / n, 6.5, 10); return PELI.ritmo(x0, n, movimiento(S, K, x0, O, cada, vis), RE, (n - x0) * cada); };
  const catDe = s => PELI.catEdad(s.e);
  /* lo que se cuenta y cuándo: el cambio de categoría, quién va primera (si dura más de dos meses) y, al final de cada temporada, el gran salto */
  function relato(S, K, x0, O = ordenes(S, K)) {
    const n = S.length, prim = q => (O[q] || [])[0], R = [[x0, `${catDe(S[0])} con ${S[0].e} años: sus primeras carreras`]]; let l = null;
    for (let q = Math.ceil((x0 + .1) * MESES); q < n * MESES - 2; q++) { const p = prim(q), x = q / MESES; if (p && p !== l && [1, 2].every(d => prim(q + d) === p)) { if (!l || x % 1 > .3) R.push([x, l ? `${prueba(p).replace(/^./, c => c.toUpperCase())} pasa a ser su mejor prueba` : `Su mejor prueba es ${prueba(p)}`]); l = p; } }
    frases(S).forEach((t, i) => { if (t.startsWith('Gran salto')) R.push([i + .8, t]); if (!i) return; if (catDe(S[i]) !== catDe(S[i - 1])) R.push([i, `Cambia de categoría: ya es ${catDe(S[i]).toLowerCase()}`]); const p = prim(i * MESES + 4); if (p) R.push([i + 4 / MESES, `Su mejor prueba es ${prueba(p)}`]); });
    /* «su mejor prueba» solo si de verdad es la que más gana ese día; si no, están igualadas. Y ninguna frase dura menos de un cuarto de temporada */
    const arriba = (x, t) => { if (!/mejor prueba/.test(t)) return t; const L = Object.keys(K).filter(e => !yendose(K[e], x)).map(e => Math.min(97, valorEn(K[e], x) || 0)).sort((a, b) => b - a), v = Math.round(Math.min(97, valorEn(K[prim(Math.round(x * MESES))], x) || 0)); return v < Math.round(L[0]) || Math.round(L[1] || 0) >= v ? 'Varias pruebas igualadas arriba' : t; };
    const T = R.map(([x, t]) => [x, arriba(x, t)]).sort((a, b) => a[0] - b[0]); return T.filter(([x, t], i) => i === 0 || /categoría/.test(t) || !(T[i + 1] && T[i + 1][0] - x < .25)).filter(([, t], i, A) => !i || t !== A[i - 1][1]);
  }
  /* entrada en el resumen, solo si la temporada pasada nadó tres pruebas (sale de los datos de la página, para que nada se mueva después) */
  const hay = (s, hoy) => { const ya = temp(hoy || new Date().toISOString().slice(0, 10)), an = String(+ya.slice(0, 2) - 1).padStart(2, '0') + ya.slice(0, 2); return (s.ev || []).filter(e => (e.h || []).some(h => temp(h[0]) === an)).length > 2; };
  const DIB = '<svg viewBox="0 0 46 34" aria-hidden="true"><rect class="b" y="2" width="42" height="8" rx="3" fill="#a78bfa"/><rect class="b" style="animation-delay:.12s" y="13" width="34" height="8" rx="3" fill="#60a5fa"/><rect class="b" style="animation-delay:.24s" y="24" width="22" height="8" rx="3" fill="#22d3ee"/></svg>';
  const portada = s => hay(s) ? `<section class="p-caja peli-por peln-por"><a href="${fichaHref(s, 'pelicula')}">${DIB}<span><b>En qué destaca ${esc(corto(s))}</b><small>Sus pruebas, mes a mes</small></span><i aria-hidden="true">›</i></a></section>` : '';

  async function vista(app, s0) {
    const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, movil = window.innerWidth < 900, TOPE = 34, ENT = .3, MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    app.innerHTML = `<div class="peli-top"><a class="volver" href="${fichaHref(s0)}">${ico('flecha-atras')}${esc(corto(s0))}</a><h1>En qué destaca</h1></div>
      <div class="pnl peli peln"><div class="p-caja"><p class="peli-q"></p><div class="peli-cab"><div><b class="peli-t"></b><small class="peli-me"></small><small class="peln-mes"></small></div><p class="peli-f"></p></div><div class="peli-c"></div>
      <div class="peli-m"><button type="button" class="peli-p"></button><button type="button" class="peli-an"></button><button type="button" class="peli-si"></button><input type="range" min="0" max="1000" step="1" aria-label="Temporada"><button type="button" class="peli-modo">Paso a paso</button></div></div></div>`;
    const $ = q => app.querySelector(q), raiz = $('.peli'), cj = $('.peli-c'), sl = $('input'), bt = $('.peli-p'), aviso = t => { $('.p-caja').innerHTML = `<p>${t}</p>`; };
    let D; try { D = await PANEL.datos(s0.id); } catch (e) { if (raiz.isConnected) aviso('No se han podido cargar sus datos. Prueba otra vez con conexión.'); return; } if (!raiz.isConnected) return;
    const S = temporadas(D), n = S.length; if (!vale(S)) return aviso('Todavía no tiene bastantes pruebas en una temporada completa para compararlas.');
    $('.peli-q').textContent = `De cada 100 ${D.s.g === 'F' ? 'chicas' : 'chicos'} de su edad en España, a ${D.s.g === 'F' ? 'cuántas' : 'cuántos'} gana en cada prueba.`;
    const K = claves(D, S), x0 = Math.max(0, Math.min(...Object.values(K).map(k => k[0][0])) - ENTRA), OR = ordenes(S, K), RE = relato(S, K, x0, OR), RI = compas(S, K, x0, OR, RE, movil ? 9 : 11), FI = final(S), DUR = ENT + RI.total + 1.6, TOP = orden(S[n - 1].p).slice(0, 3), fin_ = i => i === n - 1 ? DUR : ENT + RI.seg(i + 1) - .01;
    let T = 0, va = false, pasos = false, meta = null, ult = 0, raf = 0, W = 0, dpr = 1, cv, g, tinta, tema, VIS, FILA, ALTO, F = new Map(), P = [], fr = '', te = -1, lider = null;
    const enX = () => (T <= ENT ? x0 : RI.en(T - ENT)), donde = () => Math.min(n - 1, Math.floor(enX()));
    const valor = ev => { const or = valorEn(K[ev], enX()); return or === null ? null : {or, v: Math.min(97, or), va: yendose(K[ev], enX())}; };
    const TODAS = Object.keys(K);
    const colores = () => { const c = getComputedStyle(raiz), v = q => c.getPropertyValue(q).trim(); tema = document.documentElement.className; tinta = {tx: v('--p-tx'), tx2: v('--p-tx2'), via: v('--p-via'), yo: v('--p-yo'), fam: c.fontFamily}; };
    function monta() {
      colores(); F = new Map(); P = []; fr = ''; te = -1; lider = null; cj.innerHTML = '<canvas role="img"></canvas>'; cj.style.minHeight = 0; cv = cj.firstChild; g = cv.getContext('2d'); W = cj.clientWidth; dpr = Math.min(2.5, window.devicePixelRatio || 1); cv.style.height = '0px'; cv.setAttribute('aria-label', `${FI.txt}.`);
      const m = $('.peli-m').getBoundingClientRect(), nav = document.querySelector('.nav'), q = nav && nav.getBoundingClientRect(), AL = window.innerHeight - (m.bottom + window.scrollY) - (q && q.top > window.innerHeight / 2 ? q.height : 0) - (movil ? 14 : 26), mx = Math.max(...Array.from({length: n * 20 + 1}, (_, q) => TODAS.filter(e => valorEn(K[e], q / 20) !== null).length));
      VIS = Math.max(3, Math.min(mx, movil ? 9 : 11, Math.floor((AL - TOPE - 4) / 34))); FILA = lim(Math.floor((AL - TOPE - 4) / VIS), 34, 50); ALTO = Math.min(38, FILA - 7); const H = TOPE + VIS * FILA + 4; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    }
    const mandos = () => { const i = donde(), acabada = T >= fin_(i) - .01, sig = acabada ? i + 1 : i; raiz.classList.toggle('pasos', pasos); sl.value = Math.round(T / DUR * 1000); $('.peli-modo').textContent = pasos ? 'Vídeo' : 'Paso a paso';
      bt.innerHTML = va ? '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'; bt.setAttribute('aria-label', va ? 'Parar' : T >= DUR ? 'Ver otra vez' : 'Seguir');
      const a = $('.peli-an'), z = $('.peli-si'); a.disabled = !i; a.textContent = i ? `‹ ${tl(S[i - 1].t)}` : '‹'; z.disabled = sig >= n; z.textContent = sig < n ? `${tl(S[sig].t)} ›` : 'Fin'; };
    function cabecera() {
      const x = enX(), i = donde(), fin = T >= DUR - 1.4, t = fin ? FI.txt : RE.filter(q => q[0] <= x + 1e-6).pop()[1], d = new Date((ini(S[i].t) + Math.min(364, (x - i) * 365)) * 864e5), m = `${catDe(S[i])}, ${S[i].e} años`, mm = `${MES[d.getUTCMonth()]} ${d.getUTCFullYear()}`, em = $('.peli-me'); if (em.textContent !== m) { em.textContent = m; sl.setAttribute('aria-valuetext', `${m}, ${mm}`); } if ($('.peln-mes').textContent !== mm) $('.peln-mes').textContent = mm;
      if (te !== i) { te = i; $('.peli-t').textContent = tl(S[i].t); if (va) $('.peli-t').animate([{transform: 'translateY(9px)', opacity: .2}, {transform: 'none', opacity: 1}], {duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)'}); }
      if (t !== fr) { fr = t; const e = $('.peli-f'); e.textContent = t; e.classList.toggle('lid', fin); if (va) e.animate([{transform: 'translateX(18px)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 420, easing: 'cubic-bezier(.2,.9,.3,1)'}); }
    }
    const chispa = (x, y, c, k) => { for (let i = 0; i < k; i++) { const a = Math.random() * 6.28, v = 30 + Math.random() * 130; P.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, l: 1, c, r: .8 + Math.random() * 1.8}); } };
    const sitio = ev => { const x = enX(), L = OR[x >= n - .02 ? n * MESES : Math.floor(x * MESES)], k = L.indexOf(ev); return k < 0 ? 99 : k; };
    function pinta(dt) {
      if (tema !== document.documentElement.className) colores(); cabecera(); const salta = !dt || quieto, fin = suave((T - DUR + 1.1) / .6), hueco = 86, x0 = 0, ancho = v => ALTO + (W - hueco - ALTO) * v / 100; let vivo = false;
      const V = TODAS.map(ev => [ev, valor(ev)]).filter(x => x[1]).sort((a, b) => sitio(a[0]) - sitio(b[0])).slice(0, VIS), dentro = new Set(V.map(x => x[0]));
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, TOPE + VIS * FILA + 4); g.textBaseline = 'middle'; g.textAlign = 'center';
      const xn = ancho(50), al = V.length * FILA; g.font = `700 12.5px ${tinta.fam}`; g.fillStyle = tinta.tx2; g.fillText('Lo normal', xn, 11); g.strokeStyle = tinta.tx2; g.globalAlpha = .7; g.lineWidth = 1.5; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(xn, 22); g.lineTo(xn, TOPE + al); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      V.forEach(([ev, v], k) => { let f = F.get(ev); if (!f) F.set(ev, f = {ev, y: salta ? k : Math.min(VIS, k + 1.2), vy: 0, o: salta ? 1 : 0}); f.v = v.v; f.va = v.va; f.k = k; if (salta) { f.y = k; f.vy = 0; f.o = 1; } else { for (let q = Math.ceil(dt / .012), h = dt / q; q--;) { f.vy += ((k - f.y) * 22 - f.vy * 9.4) * h; f.y += f.vy * h; } f.o = Math.min(1, f.o + dt * 1.6); if (Math.abs(k - f.y) + Math.abs(f.vy) > .004 || f.o < 1) vivo = true; } });
      F.forEach((f, ev) => { if (dentro.has(ev)) return; f.o -= salta ? 1 : dt * 1.6; f.k = 99; if (f.o <= 0) F.delete(ev); else vivo = true; });
      [...F.values()].sort((a, b) => b.k - a.k).forEach(f => { const [o, c] = COL[estilo(f.ev)], y = TOPE + f.y * FILA + (FILA - ALTO) / 2, w = ancho(f.v), my = y + ALTO / 2, mejor = TOP.includes(f.ev), u = FI.u && FI.u.ev === f.ev ? FI.u : null, ap = f.o * (mejor || u ? 1 : 1 - fin * .45) * lim((1 - f.va) * 5), gris = lim(f.va * 9); g.globalAlpha = ap;
        const gr = g.createLinearGradient(x0, 0, w, 0); gr.addColorStop(0, o); gr.addColorStop(1, c); g.fillStyle = gr; g.beginPath(); g.roundRect(x0, y, w, ALTO, 9); g.fill(); if (gris) { g.globalAlpha = ap * gris; g.fillStyle = '#4a5d75'; g.beginPath(); g.roundRect(x0, y, w, ALTO, 9); g.fill(); g.globalAlpha = ap; } g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.roundRect(x0, y, w, ALTO / 2, [9, 9, 0, 0]); g.fill();
        if (mejor && fin > 0) { g.globalAlpha = ap * fin; g.strokeStyle = tinta.yo; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x0 + 1.25, y + 1.25, w - 2.5, ALTO - 2.5, 8); g.stroke(); g.globalAlpha = ap; }
        g.textAlign = 'left'; g.font = `700 14.5px ${tinta.fam}`; const an = g.measureText(f.ev).width, cabe = an + 20 < w; g.fillStyle = cabe ? '#fff' : tinta.tx; if (cabe) { g.shadowColor = 'rgba(0,15,40,.65)'; g.shadowBlur = 4; } if (gris) { const t2 = 'Esta temporada no la nada', den = w > 168; g.fillStyle = den ? '#fff' : tinta.tx; g.shadowBlur = 0; g.font = `700 13.5px ${tinta.fam}`; g.fillText(f.ev, den ? 11 : w + 42, my - 6); g.font = `600 11.5px ${tinta.fam}`; g.fillText(t2, den ? 11 : w + 42, my + 8); } else g.fillText(f.ev, cabe ? 11 : w + 42, my + 1); g.shadowBlur = 0;
        g.fillStyle = tinta.tx; g.font = `800 18px ${tinta.fam}`; g.fillText(Math.round(f.v), w + 9, my + 1); if (u && fin > 0 && w > an + 170) { g.globalAlpha = ap * fin; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,15,40,.8)'; g.shadowBlur = 5; g.textAlign = 'right'; g.font = `700 13px ${tinta.fam}`; g.fillText(`+${u.d} desde la ${tl(u.t)}`, w - 10, my + 1); g.shadowBlur = 0; } g.globalAlpha = 1; });
      if (V.length) { const l = V[0][0]; if (lider && l !== lider && dt && va) { const w = ancho(V[0][1].v); chispa(w - 8, TOPE + FILA / 2, COL[estilo(l)][1], 22); } lider = l; }
      P = P.filter(q => (q.l -= dt * 1.2) > 0); P.forEach(q => { q.vy += 95 * dt; q.x += q.vx * dt; q.y += q.vy * dt; g.globalAlpha = q.l; g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.29); g.fill(); }); g.globalAlpha = 1; return vivo || P.length > 0;
    }
    function marco(ahora) { raf = 0; if (!raiz.isConnected) return; const dt = ult ? Math.min(.1, (ahora - ult) / 1000) : .016; ult = ahora; if (va) { T = Math.min(DUR, T + dt); if (meta !== null && T >= meta) { T = meta; meta = null; va = false; } if (T >= DUR) { va = false; meta = null; } sl.value = Math.round(T / DUR * 1000); if (!va) mandos(); } if (pinta(dt) || va) pide(); else ult = 0; }
    const pide = () => { if (!raf) raf = requestAnimationFrame(marco); }, para = () => { va = false; meta = null; if (pasos) T = fin_(donde()); mandos(); pide(); };
    function avanza(d) { if (meta !== null) T = meta; const i = donde(), j = d < 0 ? Math.max(0, i - 1) : T >= fin_(i) - .01 ? i + 1 : i; if (j >= n) return; if (d < 0 || quieto) { T = fin_(j); va = false; meta = null; } else { meta = fin_(j); va = true; } mandos(); pide(); }
    $('.peli-modo').onclick = () => { pasos = !pasos; meta = null; va = false; T = 0; monta(); if (pasos) avanza(1); else { if (quieto) T = DUR; else va = true; mandos(); pide(); } };
    $('.peli-an').onclick = () => avanza(-1); $('.peli-si').onclick = () => avanza(1);
    bt.onclick = () => { if (va) va = false; else { if (T >= DUR) { T = 0; monta(); } va = true; } meta = null; mandos(); pide(); };
    sl.oninput = () => { T = sl.value / 1000 * DUR; para(); };
    /* tocar una barra: todas sus carreras en esa prueba */
    cj.onclick = e => { const y = (e.clientY - cv.getBoundingClientRect().top - TOPE) / FILA, f = [...F.values()].filter(q => q.o > .5).sort((a, b) => Math.abs(a.y + .5 - y) - Math.abs(b.y + .5 - y))[0]; if (!f || Math.abs(f.y + .5 - y) > .7) return; para(); const G = {}; [...D.s.evs[f.ev]].sort((a, b) => a[0] < b[0] ? 1 : -1).forEach(m => (G[temp(m[0])] ||= []).push(m));
      PANEL.lista(f.ev, 'Todas sus carreras, de la más nueva a la más antigua. En verde, la mejor de cada temporada.', Object.keys(G).sort().reverse().map(t => { const x = S.find(q => q.t === t), z = x && x.p[f.ev]; return {t: `${tl(t)}${z ? `: gana a ${z.v} de cada 100` : ''}`, F: G[t].map(m => ({a: m[5] ? tildar(m[5]) : dfmt(m[0]), b: `${dfmt(m[0])}, piscina de ${m[2].replace('m', ' m')}`, c: tFmt(m[1]), d: z && z.m === m ? 'La mejor' : ''}))}; })); };
    const gira = () => { if (!raiz.isConnected) return window.removeEventListener('resize', gira); if (cj.clientWidth !== W) { monta(); pinta(0); } }; window.addEventListener('resize', gira);
    monta(); T = quieto ? DUR : 0; va = !quieto; mandos(); pinta(0); if (va) pide();
  }
  return {vista, portada, hay, gana, temporadas, orden, vale, subida, frases, final, claves, valorEn, yendose, ordenes, relato, compas, movimiento, temp};
})();
