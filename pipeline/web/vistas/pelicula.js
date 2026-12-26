/* ═══ Club → «La película del club» (#club/pelicula) ═══
   Carreras que se acumulan (podios, top 10 y podios por categoría) y el club por dentro, de la primera temporada a la última cerrada.
   Todo sale de DATA.historia. La temporada en curso no entra: a medias parecería que el club se hunde.
   El reloj corre en días: cada podio entra alrededor de su fecha real y por eso las barras no van a saltos. Se dibuja en un lienzo, a la velocidad de la pantalla. */
const PELI = (() => {
  const CATS = [['PRE', 'Prebenjamín'], ['BEN', 'Benjamín'], ['ALE', 'Alevín'], ['INF', 'Infantil'], ['JUN', 'Júnior'], ['ABS', 'Absoluto']];
  const quien = x => String(x[1]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s+/).filter(Boolean).sort().join(' ') + '|' + x[2];   // hay quien ha tenido dos fichas en la RFEN
  const cerradas = H => H.filter(h => !h.curso), pod = h => h.cto.es.pod + h.cto.an.pod, tl = t => `${t.slice(0, 2)}-${t.slice(2)}`;
  const dia = f => Math.round(Date.parse(f + 'T00:00:00Z') / 864e5), abre = h => dia(`20${h.t.slice(0, 2)}-09-01`), cierra = h => dia(`20${h.t.slice(2)}-08-31`), COLA = 30;
  const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), suave = x => x * x * (3 - 2 * x), lista = L => L.length > 1 ? `${L.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(L[L.length - 1]) ? 'e' : 'y'} ${L[L.length - 1]}` : L[0];
  /* corredores [{k, n, ids, te: [ganado cada temporada], L: [[a, b, recto]]}]: cada logro sube la barra poco a poco entre los días a y b */
  function corredores(H, que) {
    const M = new Map(), N = H.length, mete = (k, n) => { if (!M.has(k)) M.set(k, {k, n, ids: new Set(), te: Array(N).fill(0), L: []}); return M.get(k); };
    if (que === 'cat') CATS.forEach(([k, n]) => mete(k, n));
    H.forEach((h, i) => { const de = new Map(h.det.nad.map(x => [x[0], x])), suma = (p, a, b, r) => { const x = de.get(p); if (!x) return; const c = que === 'cat' ? M.get(x[4]) : mete(quien(x), x[1]); if (!c) return; c.ids.add(p); c.te[i]++; c.L.push([a, b, r]); };
      if (que === 'top') h.det.t10.forEach(x => suma(x[0], abre(h), cierra(h), 1)); else h.det.cto.forEach(x => { if (x[3] <= 3) { const d = dia(x[0]); suma(x[1], d - 60, d + COLA, 0); } }); });
    return [...M.values()].filter(c => c.L.length);
  }
  /* cuándo dejó el club cada uno y por qué: se retiró o siguió nadando en otro (FUERA, de pipeline/nivel_historia.json) */
  function despide(C, H, hoy, fuera) { const ult = {}; H.forEach(h => h.det.nad.forEach(x => { ult[x[0]] = h; })); const F = new Set((fuera || []).map(String));
    C.forEach(c => { const ids = [...c.ids]; c.hoy = ids.some(hoy); c.fin = null; if (c.hoy) return; const h = ids.map(i => ult[i]).filter(Boolean).sort((a, b) => a.t < b.t ? 1 : -1)[0]; if (h) c.fin = {d: cierra(h), otro: ids.some(i => F.has(String(i))), t: !fuera ? 'Ya no está' : ids.some(i => F.has(String(i))) ? 'Cambió de club' : 'Se retiró'}; }); return C; }
  const valor = (c, T) => { let s = 0; for (const [a, b, r] of c.L) { if (T >= b) s++; else if (T > a) { const f = (T - a) / (b - a); s += r ? f : suave(f); } } return s; };
  /* lo que se va contando: [[día, frase, es cambio de líder]] */
  function hitos(H, C, que, nom, vis = 10) {
    const R = [], D0 = abre(H[0]), D1 = cierra(H[H.length - 1]) + COLA, cosa = n => que === 'top' ? `${n} top 10` : `${n} ${n === 1 ? 'podio' : 'podios'}`; let lid = null;
    for (let T = D0; T <= D1; T += 5) { const V = C.map(c => [c, valor(c, T)]).sort((a, b) => b[1] - a[1]), [c, v] = V[0]; if (v < 1) continue;
      if (!lid) R.push([T, `${nom(c)} sale en cabeza`, 1]); else if (c === lid || v < valor(lid, T) + .5) continue; else R.push([T, `${nom(c)} adelanta a ${nom(lid)} y se pone en cabeza`, 1]); lid = c; }
    H.forEach((h, i) => { const T = cierra(h) - 150, mx = Math.max(...C.map(c => c.te[i])), G = C.filter(c => c.te[i] === mx); if (mx && G.length < 3 && !R.some(r => r[2] && Math.abs(r[0] - T) < 130)) R.push([T, `${lista(G.map(nom))} ${G.length > 1 ? 'suman' : 'suma'} ${cosa(mx)}${G.length > 1 ? ' cada uno' : ''} en la ${tl(h.t)}`, 0]); });
    H.slice(0, -1).forEach(h => { const T = cierra(h), V = C.map(c => [c, valor(c, T + COLA)]).filter(x => x[1] >= 1).sort((a, b) => b[1] - a[1]).slice(0, vis).filter(x => x[0].fin && x[0].fin.d === T); if (!V.length) return;
      R.push([T + 4, V.length > 1 ? `Se despiden del club ${lista(V.map(x => nom(x[0])))}` : `${nom(V[0][0])} ${V[0][0].fin.otro ? 'cambia de club' : V[0][0].fin.t === 'Se retiró' ? 'se retira' : 'deja el club'}, con ${cosa(Math.round(V[0][1]))}`, 0]); });
    const F = C.map(c => [c, c.L.length]).sort((a, b) => b[1] - a[1]), G = F.filter(x => x[1] === F[0][1]).map(x => nom(x[0])); R.push([D1 - 1, `${lista(G)}, en lo más alto con ${cosa(F[0][1])}`, 0]);
    return R.sort((a, b) => a[0] - b[0]);
  }
  function hitosClub(H, niv) {
    return H.map((h, i) => { const ant = H.slice(0, i), max = f => ant.length && f(h) > Math.max(...ant.map(f)), L = [];
      if (max(pod)) L.push(`más podios que nunca (${pod(h)})`); if (niv && i && niv[i].es[0] < Math.min(...niv.slice(0, i).map(x => x.es[0]))) L.push(`el mejor puesto de España hasta entonces (${niv[i].es[0]}º)`); if (max(x => x.n)) L.push(`más nadadores que nunca (${h.n})`);
      const t = L.length ? L.slice(0, 2).join(' y ') : i ? `llegan ${h.altas} nadadores y se van ${h.bajas}` : `${h.n} nadadores y ${pod(h)} podios`; return t[0].toUpperCase() + t.slice(1); });
  }
  const VISTAS = [['pod', 'Podios', '¿Quién ha ganado más podios con el club? Campeonatos de Andalucía y de España, sin relevos.'], ['top', 'Top 10', '¿Quién ha estado más veces entre los 10 mejores de España de su año? Cuenta una vez por prueba y temporada.'],
    ['cat', 'Categorías', '¿Qué categoría ha traído más podios? Campeonatos de Andalucía y de España, sin relevos.'], ['club', 'El club', 'Cómo ha crecido el club, temporada a temporada.'], ['esp', 'España', '¿Siempre fuimos así de buenos? De cada 100 nadadores, cuántos son más rápidos que lo normal para su edad.']];
  const hitosEsp = L => L.map((n, i) => { const p = n.es[0], a = i && L[i - 1].es[0]; return !i ? `Empezamos ${p}º de ${n.es[1]} clubes` : p < a ? `Subimos del ${a}º al ${p}º de España` : p > a ? `Bajamos del ${a}º al ${p}º de España` : `Seguimos ${p}º de España`; });
  // [de oscuro a vivo]: el nombre va sobre lo oscuro y se lee siempre en blanco
  const COL = [['#0b6f86', '#22d3ee'], ['#5b3bc4', '#a78bfa'], ['#a8326f', '#fb7fb8'], ['#15803d', '#4ade80'], ['#b0461a', '#ff9d5c'], ['#1d4fc4', '#60a5fa'], ['#0f766e', '#3fe0c5'], ['#9b2c2c', '#fb8080'], ['#7a5a00', '#e5b93c'], ['#6d3a9c', '#d48cf5'], ['#3f5a78', '#9fb9d6']];
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const nombre = n => { const p = String(n).split(' '); return p.length > 2 ? p.slice(0, -1).join(' ') : p.join(' '); };   // sin el segundo apellido; vale para «Juan Claudio Anselmo»
  /* un color por corredor, distinto de los que están en pantalla cuando entra */
  function colorea(C, D0, D1, n) { const uso = COL.map(() => 0); for (let T = D0; T <= D1; T += 20) { const V = C.map(c => [c, valor(c, T)]).filter(x => x[1] > .3).sort((a, b) => b[1] - a[1]).slice(0, n + 1).map(x => x[0]);
    V.forEach(c => { if (c.col !== undefined) return; const oc = new Set(V.map(x => x.col)); let m = -1; uso.forEach((u, j) => { if (!oc.has(j) && (m < 0 || u < uso[m])) m = j; }); if (m < 0) m = 0; c.col = m; uso[m]++; }); } }

  async function vista(app) {
    const H = cerradas(DATA.historia || []), N = H.length, D0 = abre(H[0]), D1 = cierra(H[N - 1]) + COLA, quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
    app.innerHTML = `<a class="volver" href="#club">${ico('flecha-atras')}Club</a><div class="hd" style="margin-top:10px"><div><h1>La película del club</h1><p>De la ${tl(H[0].t)} a la ${tl(H[N - 1].t)}, en movimiento.</p></div></div>
      <div class="pnl peli"><div class="p-seg peli-v" role="group" aria-label="Qué ver">${VISTAS.map(([k, n]) => `<button type="button" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="p-caja"><p class="peli-q"></p><div class="peli-cab"><div><b class="peli-t"></b><small class="peli-me"></small></div><p class="peli-f"></p></div><div class="peli-c"></div>
      <div class="peli-m"><button type="button" class="peli-p"></button><input type="range" min="${D0}" max="${D1}" step="1" aria-label="Fecha"></div><p class="p-nota peli-n"></p></div></div>`;
    const $ = s => app.querySelector(s), raiz = $('.peli'), cj = $('.peli-c'), sl = $('input'), bt = $('.peli-p'), movil = window.innerWidth < 700, VIS = movil ? 8 : 10, FILA = movil ? 43 : 46, ALTO = 34, TOPE = 30;
    let tipo, C = [], hit = [], T = D0, va = false, ult = 0, raf = 0, W = 0, dpr = 1, cv, g, F = new Map(), P = [], ondas = [], esc_ = 6, lider = null, cor = null, frase = -1, te = -1, me = '', tinta = {}, tema = '', fin = false, mosaico = [], NV = null, fuera = null;
    const nom = c => tipo === 'cat' ? c.n : nombre(c.n), limpio = c => tildar(nom(c));
    const boton = () => { bt.innerHTML = va ? '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'; bt.setAttribute('aria-label', va ? 'Parar' : T >= D1 ? 'Ver otra vez' : 'Seguir'); };
    const colores = () => { const s = getComputedStyle(raiz), v = n => s.getPropertyValue(n).trim(); tema = document.documentElement.className; tinta = {tx: v('--p-tx'), tx2: v('--p-tx2'), via: v('--p-via'), yo: v('--p-yo'), otro: v('--p-otro'), good: v('--good'), bad: v('--bad'), fam: s.fontFamily}; };
    const lienzo = (c, w, h) => { c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px'; };
    function monta() {
      const v = VISTAS.find(x => x[0] === tipo); app.querySelectorAll('[data-v]').forEach(b => { const on = b.dataset.v === tipo; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('.peli-q').textContent = v[2]; dpr = Math.min(2.5, window.devicePixelRatio || 1); W = cj.clientWidth; colores(); F = new Map(); P = []; ondas = []; esc_ = 6; lider = cor = null; frase = te = -1; me = ''; fin = false; mosaico = [];
      $('.peli-n').innerHTML = tipo === 'esp' ? 'Es la misma cuenta que «El nivel del club», hecha con el ranking completo de la RFEN de cada temporada, de 8 a 18 años. La 20-21 fue la de la pandemia: muchos clubes casi no compitieron.' : (tipo === 'cat' ? 'Prebenjamines y benjamines tienen menos campeonatos: no hay Campeonato de España para ellos y de Andalucía solo tienen uno. ' : '') + (tipo === 'pod' || tipo === 'top' ? '<span class="peli-am"><i></i>Aro amarillo: sigue en el club. Barra apagada: ya no está.</span>' : '') + (tipo === 'top' ? '' : `${tipo === 'club' ? '' : 'En los primeros años la RFEN tiene menos competiciones registradas. '}La 19-20 fue la de la pandemia y tuvo muchas menos competiciones.`);
      if (tipo === 'club') { hit = hitosClub(H, NV).map((t, i) => [abre(H[i]), t, 0]);
        const DATOS = [['Nadadores', h => h.n, x => x, 'Máximo'], ['Podios', pod, x => x, 'Máximo'], ['Top 10 de España', h => h.t10, x => x, 'Máximo'], NV ? ['Puesto de España', (h, i) => -NV[i].es[0], x => -x + 'º', 'Mejor'] : ['Puntos World Aquatics', h => h.niv, x => x, 'Máximo']];
        cj.innerHTML = `<div class="peli-d">${DATOS.map(d => `<div><small>${d[0]}</small><b></b><span></span><canvas aria-hidden="true"></canvas></div>`).join('')}<div class="peli-gen"><small>Quién llega y quién se va. Cada punto es un nadador.</small>${[['good', 'Llegan'], ['bad', 'Se van']].map(([k, t]) => `<div class="${k}"><p>${t} <b></b></p><i>${'<u></u>'.repeat(Math.max(...H.map(h => (k === 'good' ? h.altas : h.bajas) || 0)))}</i></div>`).join('')}<p class="peli-bal"></p></div></div>`;
        mosaico = [...cj.querySelectorAll('.peli-d>div:not(.peli-gen)')].map((e, i) => { const [, f, txt, rec, f2] = DATOS[i], c = e.querySelector('canvas'), w = e.clientWidth - 24, h = 76; lienzo(c, w, h); return {e, c, w, h, txt, rec, v: H.map((h, q) => f(h, q)), v2: f2 && H.map(f2), g: c.getContext('2d'), pul: 0, mejor: -1}; }); return; }
      if (tipo === 'esp') { hit = hitosEsp(NV).map((t, i) => [abre(H[i]), t, 0]); cj.innerHTML = '<div class="peli-pu"><b></b><span>de España</span></div><canvas role="img"></canvas>'; cv = cj.lastChild; g = cv.getContext('2d'); lienzo(cv, W, movil ? 330 : 380); cv.setAttribute('aria-label', `Del puesto ${NV[0].es[0]} de España en la ${tl(NV[0].t)} al ${NV[N - 1].es[0]} en la ${tl(NV[N - 1].t)}.`); return; }
      C = corredores(H, tipo); if (tipo !== 'cat') despide(C, DATA.historia, id => !!SW[String(id)], fuera); colorea(C, D0, D1, VIS); hit = hitos(H, C, tipo, limpio, VIS);
      const n = Math.min(VIS, C.length); cj.innerHTML = '<canvas role="img"></canvas>'; cv = cj.firstChild; g = cv.getContext('2d'); lienzo(cv, W, TOPE + n * FILA + 4); cv.setAttribute('aria-label', `Carrera de barras. ${hit[hit.length - 1][1]}.`);
    }
    /* chispas: pocas y breves; se apagan solas */
    const chispa = (x, y, c, n, f = 1) => { for (let i = 0; i < n && P.length < 170; i++) { const a = Math.random() * 6.28, v = (30 + Math.random() * 130) * f; P.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30 * f, l: 1, d: .7 + Math.random() * .8, c, r: .8 + Math.random() * 1.8}); } };
    const caja = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
    function cabecera() {
      const i = lim(H.findIndex(h => T <= cierra(h)) < 0 ? N - 1 : H.findIndex(h => T <= cierra(h)), 0, N - 1), f = new Date(Math.min(T, cierra(H[N - 1])) * 864e5), m = `${MES[f.getUTCMonth()]} ${f.getUTCFullYear()}`;
      if (i !== te) { te = i; const e = $('.peli-t'); e.textContent = tl(H[i].t); if (va && !quieto) e.animate([{transform: 'translateY(9px)', opacity: .2}, {transform: 'none', opacity: 1}], {duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)'}); }
      if (m !== me) { me = m; $('.peli-me').textContent = m; sl.setAttribute('aria-valuetext', m); }
      let k = -1; hit.forEach((x, j) => { if (T >= x[0]) k = j; }); if (k !== frase) { frase = k; const e = $('.peli-f'); e.textContent = k < 0 ? 'Empieza la carrera' : hit[k][1]; e.classList.toggle('lid', k >= 0 && !!hit[k][2]); if (va && !quieto) e.animate([{transform: 'translateX(18px)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 420, easing: 'cubic-bezier(.2,.9,.3,1)'}); }
      sl.value = T;
    }
    function carrera(s) {
      const salta = !s || quieto, n = Math.min(VIS, C.length), hueco = 58, V = C.map(c => [c, valor(c, T)]).filter(x => x[1] > .3).sort((a, b) => b[1] - a[1] || (F.has(a[0].k) ? F.get(a[0].k).y : 99) - (F.has(b[0].k) ? F.get(b[0].k).y : 99)).slice(0, n), top = V.length ? V[0][1] : 0, dentro = new Set(V.map(x => x[0]));
      let vivo = false; esc_ = salta ? Math.max(6, top) : esc_ + (Math.max(6, top) - esc_) * (1 - Math.exp(-s * 7)); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, cv.height); g.textBaseline = 'middle';
      const ancho = v => ALTO + (W - hueco - ALTO) * v / Math.max(esc_, top);
      // rayas de la escala: se van corriendo a la izquierda según crecen las barras
      const p = [1, 2, 5, 10, 20, 25, 50, 100, 200].find(k => esc_ / k <= 5) || 500; g.font = `600 12px ${tinta.fam}`; g.textAlign = 'center'; for (let v = p; v < esc_ * 1.02; v += p) { const x = ancho(v); g.globalAlpha = lim((esc_ * 1.06 - v) / (esc_ * .1)) * .75; g.fillStyle = tinta.via; g.fillRect(x - .5, 22, 1, n * FILA + 8); g.fillStyle = tinta.tx2; g.fillText(v, x, 11); } g.globalAlpha = 1;
      V.forEach(([c, v], k) => { let f = F.get(c.k); if (!f) F.set(c.k, f = {c, y: salta ? k : n + .3, vy: 0, o: salta ? 1 : 0, v, al: 0, ri: 0}); f.k = k;
        if (salta) { f.y = k; f.vy = 0; f.o = 1; f.al = 0; } else { for (let q = Math.ceil(s / .012), h = s / q; q--;) { f.vy += ((k - f.y) * 105 - f.vy * 17) * h; f.y += f.vy * h; } f.o = Math.min(1, f.o + s * 4); const sube = lim(-f.vy / 2.2); f.al += (sube - f.al) * (1 - Math.exp(-s * 9)); f.ri += (lim((v - f.v) / s / 9) - f.ri) * (1 - Math.exp(-s * 6)); if (Math.abs(k - f.y) + Math.abs(f.vy) > .004 || f.al > .01 || f.ri > .01 || f.o < 1) vivo = true; }
        f.v = v; });
      F.forEach((f, k) => { if (dentro.has(f.c)) return; f.o -= salta ? 1 : s * 4; f.y += (n + .6 - f.y) * (salta ? 1 : 1 - Math.exp(-s * 6)); f.v = valor(f.c, T); f.al = f.ri = 0; f.k = 99; if (f.o <= 0) F.delete(k); else vivo = true; });
      const L = [...F.values()].sort((a, b) => a.al - b.al || b.k - a.k); let pr = null;
      L.forEach(f => { const ido = f.c.fin && T > f.c.fin.d + 3; f.di = salta || f.di === undefined ? +!!ido : lim(f.di + (ido ? 1 : -1) * s * 1.4); if (f.di > 0 && f.di < 1) vivo = true; const di = f.di, luz = 1 - di; f.ri *= luz; f.al *= luz; const [osc, viv] = COL[f.c.col || 0], w = ancho(f.v), z = 1 + f.al * .045, y = TOPE + f.y * FILA + (FILA - ALTO) / 2 - 2, my = y + ALTO / 2, x = w; f.x = x; f.my = my; if (f.k === 0) pr = f;
        g.save(); g.globalAlpha = lim(f.o); g.translate(0, my); g.scale(z, z); g.translate(0, -my);
        if (f.al > .03 || f.ri > .05) { g.save(); g.globalAlpha *= Math.max(f.al, f.ri * .7) * .55; const r = g.createRadialGradient(x - 17, my, 4, x - 17, my, 62); r.addColorStop(0, viv); r.addColorStop(1, viv + '00'); g.fillStyle = r; g.fillRect(x - 80, my - 62, 126, 124); g.restore(); }
        const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, osc); gr.addColorStop(.45, osc); gr.addColorStop(1, viv); caja(0, y, w, ALTO, 10); g.fillStyle = gr; if (di) { g.fillStyle = tema === 'clara' ? '#7b8da3' : '#33475f'; g.fill(); g.fillStyle = gr; g.globalAlpha *= luz; } g.fill(); g.globalAlpha = lim(f.o);
        g.save(); g.clip(); g.fillStyle = `rgba(255,255,255,${.13 * luz})`; g.fillRect(0, y, w, ALTO * .42);
        if (f.ri > .04) { const bx = ((T * 9 + f.c.col * 60) % (w + 120)) - 60, b = g.createLinearGradient(bx - 46, 0, bx + 46, 0); b.addColorStop(0, 'rgba(255,255,255,0)'); b.addColorStop(.5, `rgba(255,255,255,${.38 * f.ri})`); b.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = b; g.fillRect(0, y, w, ALTO); } g.restore();
        // el nombre: oscuro o claro fuera de la barra según el modo, y siempre blanco dentro
        const tn = limpio(f.c), corta = w - ALTO - 14; g.font = `700 14.5px ${tinta.fam}`; g.textAlign = 'left'; f.tw ||= g.measureText(tn).width; const yn = my + 1 - 7 * di, pie = x0 => { if (!di) return; const a = g.globalAlpha; g.globalAlpha = a * di * .9; g.font = `600 12px ${tinta.fam}`; g.fillText(f.c.fin.t, x0, my + 9); g.globalAlpha = a; g.font = `700 14.5px ${tinta.fam}`; }, cabe = Math.max(f.tw, di ? 88 : 0) < corta; f.fu = f.fu === undefined ? (cabe ? 0 : 1) : salta ? (cabe ? 0 : 1) : lim(f.fu + (cabe ? -1 : 1) * s * 5); if (f.fu > 0 && f.fu < 1) vivo = true;
        const gv = Math.round(f.v); g.font = `800 ${(17 + f.ri * 2.5).toFixed(1)}px ${tinta.fam}`; g.fillStyle = tinta.tx; g.fillText(gv, x + 8, my + 1); const vw = g.measureText(gv).width; g.font = `700 14.5px ${tinta.fam}`;
        if (f.fu < 1) { g.globalAlpha = lim(f.o) * (1 - f.fu); g.fillStyle = '#fff'; g.fillText(tn, 11, yn); pie(11); } if (f.fu > 0) { g.globalAlpha = lim(f.o) * f.fu; g.fillStyle = tinta.tx; g.fillText(tn, x + 16 + vw, yn); pie(x + 16 + vw); } g.globalAlpha = lim(f.o);
        // la cabeza de la barra: iniciales, con aro amarillo si sigue en el club
        g.beginPath(); g.arc(x - 17, my, 14, 0, 6.29); g.fillStyle = '#06213c'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = f.c.hoy ? '#ffd400' : `rgba(255,255,255,${.75 - .4 * di})`; g.stroke(); g.fillStyle = `rgba(255,255,255,${1 - .35 * di})`; g.font = `800 11.5px ${tinta.fam}`; g.textAlign = 'center'; const q = tn.split(' '); g.fillText(tipo === 'cat' ? tn.slice(0, 2).toUpperCase() : q[0][0] + (q[1] || ' ')[0].toUpperCase(), x - 17, my + 1);
        g.restore(); if (s && va && f.ri > .3 && Math.random() < f.ri * .5) chispa(x - 4, my, viv, 1, .5); });
      // cambio de líder: la corona vuela a la barra nueva, con una onda y un estallido
      if (pr) { if (lider !== pr.c) { if (lider && va && s) { ondas.push({f: pr, l: 1, c: '#ffd400'}); chispa(pr.x - 17, pr.my, '#ffd400', 34, 1.3); chispa(pr.x - 17, pr.my, COL[pr.c.col][1], 18, 1.2); } lider = pr.c; }
        const cx = pr.x - 17, cy = pr.my - 20; if (!cor || salta) cor = {x: cx, y: cy}; else { const q = 1 - Math.exp(-s * 10); cor.x += (cx - cor.x) * q; cor.y += (cy - cor.y) * q; if (Math.abs(cx - cor.x) + Math.abs(cy - cor.y) > .3) vivo = true; }
        g.save(); g.translate(cor.x, cor.y); g.beginPath(); g.moveTo(-9, 5); g.lineTo(-10, -5); g.lineTo(-4.5, -.5); g.lineTo(0, -8); g.lineTo(4.5, -.5); g.lineTo(10, -5); g.lineTo(9, 5); g.closePath(); g.fillStyle = '#ffd400'; g.strokeStyle = '#06213c'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); }
      if (T >= D1 && !fin && s) { fin = true; V.slice(0, 3).forEach(([c], j) => { const f = F.get(c.k); setTimeout(() => { if (raiz.isConnected && T >= D1 && F.get(c.k) === f) { ondas.push({f, l: 1, c: COL[c.col][1]}); chispa(f.x - 17, f.my, '#ffd400', j ? 24 : 50, j ? 1.2 : 1.9); chispa(f.x - 17, f.my, COL[c.col][1], 20, 1.4); pide(); } }, (2 - j) * 380); }); }
      ondas = ondas.filter(o => (o.l -= s * 1.3) > 0); ondas.forEach(o => { g.globalAlpha = o.l * .9; g.lineWidth = 3 * o.l; g.strokeStyle = o.c; g.beginPath(); g.arc(o.f.x - 17, o.f.my, 14 + (1 - o.l) * 58, 0, 6.29); g.stroke(); });
      P = P.filter(q => (q.l -= s / q.d) > 0); P.forEach(q => { q.vy += 95 * s; q.vx *= 1 - 1.5 * s; q.x += q.vx * s; q.y += q.vy * s; g.globalAlpha = q.l; g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.29); g.fill(); }); g.globalAlpha = 1; return vivo || P.length > 0 || ondas.length > 0;
    }
    /* el club por dentro: el número rueda hasta el de su temporada y ahí se queda; parado, siempre el exacto */
    function club(s) {
      const j0 = H.findIndex(h => T <= cierra(h)), i = j0 < 0 ? N - 1 : j0, u = !i ? 0 : va && s ? i - 1 + suave(lim((T - abre(H[i])) / 230)) : i, en = (v, x) => { const a = lim(Math.floor(x), 0, N - 2), q = suave(x - a); return v[a] + (v[a + 1] - v[a]) * q; }; let vivo = false; const hecho = u > i - .04 ? i : i - 1;
      mosaico.forEach(m => { const c = m.g, X = x => 5 + x / (N - 1) * (m.w - 12), mx = Math.max(...m.v, ...(m.v2 || [])), mn = m.v2 ? 0 : Math.min(...m.v), alto = m.v2 ? m.h / 2 - 3 : m.h - 12, Y = v => (m.v2 ? m.h / 2 : m.h - 3) - (v - mn) / (mx - mn || 1) * alto * (m.v2 ? 1 : .94), Y2 = v => m.h / 2 + v / mx * alto;
        c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, m.w, m.h); c.lineJoin = c.lineCap = 'round';
        const traza = (v, y, base, col) => { const L = []; for (let x = 0; x <= u; x += .06) L.push([X(x), y(en(v, x))]); L.push([X(u), y(en(v, u))]); const gr = c.createLinearGradient(0, y(mx), 0, base); gr.addColorStop(0, col); gr.addColorStop(1, 'transparent'); c.beginPath(); c.moveTo(L[0][0], base); L.forEach(q => c.lineTo(...q)); c.lineTo(L[L.length - 1][0], base); c.closePath(); c.globalAlpha = .42; c.fillStyle = gr; c.fill(); c.globalAlpha = 1; c.beginPath(); L.forEach((q, j) => j ? c.lineTo(...q) : c.moveTo(...q)); c.strokeStyle = col; c.lineWidth = 2.8; c.stroke(); return L[L.length - 1]; };
        const punto = ([x, y], col) => { c.globalAlpha = .28; c.fillStyle = col; c.beginPath(); c.arc(x, y, 9, 0, 6.29); c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(x, y, 4, 0, 6.29); c.fill(); };
        if (m.v2) { punto(traza(m.v, Y, m.h / 2, tinta.good), tinta.good); punto(traza(m.v2, Y2, m.h / 2, tinta.bad), tinta.bad); } else { const p = traza(m.v, Y, m.h, tinta.otro);
          let r = 0; for (let j = 1; j <= hecho; j++) if (m.v[j] > m.v[r]) r = j; if (r !== m.mejor) { if (m.mejor >= 0 && r > m.mejor && va && s) { m.pul = 1; const b = m.e.children[1]; b.animate([{transform: 'scale(1)', color: tinta.yo}, {transform: 'scale(1.14)', color: tinta.yo, offset: .35}, {transform: 'scale(1)'}], {duration: 900, easing: 'ease-out'}); } m.mejor = r; m.e.children[2].textContent = `${m.rec}: ${m.txt(m.v[r])}, ${tl(H[r].t)}`; }
          if (r <= u) { const x = X(r), y = Y(m.v[r]); if (m.pul > 0) { m.pul = Math.max(0, m.pul - s * 1.2); vivo = true; c.globalAlpha = m.pul; c.strokeStyle = tinta.yo; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 5 + (1 - m.pul) * 24, 0, 6.29); c.stroke(); } punto(p, tinta.tx); c.globalAlpha = 1; c.fillStyle = tinta.yo; c.beginPath(); c.arc(x, y, 5, 0, 6.29); c.fill(); } }
        const b = m.e.children[1], t = m.v2 ? (u < .5 ? '–' : `<em class="good">+${Math.round(en(m.v, u))}</em> <em class="bad">−${Math.round(en(m.v2, u))}</em>`) : m.txt(Math.round(en(m.v, u))); if (b.dataset.t !== String(t)) { b.dataset.t = t; b.innerHTML = t; } if (m.v2 && !m.e.children[2].textContent) m.e.children[2].textContent = 'De un año a otro'; });
      return vivo;
    }
    /* llegan y se van: un punto por nadador, que se encienden uno a uno al empezar la temporada */
    let genT = -1; function gente(s) { const e = cj.querySelector('.peli-gen'), j = H.findIndex(h => T <= cierra(h)), i = j < 0 ? N - 1 : j, h = H[i], q = va && s ? lim((T - abre(h)) / 190) : 1; [h.altas, h.bajas].forEach((n, k) => { const d = e.children[k + 1], v = Math.round((n || 0) * q); if (d.dataset.v !== i + '|' + v) { d.dataset.v = i + '|' + v; d.querySelector('b').textContent = n === null ? '' : v; [...d.querySelectorAll('u')].forEach((u, z) => u.classList.toggle('on', z < v)); } });
      if (genT !== i + '|' + (q === 1)) { genT = i + '|' + (q === 1); e.lastChild.textContent = !i ? 'La primera temporada no se puede comparar con la anterior.' : q < 1 ? '\u00a0' : `De ${H[i - 1].n} a ${h.n} nadadores: ${h.n === H[i - 1].n ? 'los mismos' : `${Math.abs(h.n - H[i - 1].n)} ${h.n > H[i - 1].n ? 'más' : 'menos'}`} que el año anterior.`; } }
    /* frente a los demás: el tanto por ciento de cada club y nuestro puesto */
    function espana(s) {
      const j = H.findIndex(h => T <= cierra(h)), i = j < 0 ? N - 1 : j, u = !i ? 0 : va && s ? i - 1 + suave(lim((T - abre(H[i])) / 230)) : i, en = (v, x) => { const a = lim(Math.floor(x), 0, N - 2); return v[a] + (v[a + 1] - v[a]) * suave(x - a); }, wh = cv.height / dpr, dcha = movil ? 104 : 150, X = x => 30 + x / (N - 1) * (W - 30 - dcha), Y = v => 14 + (100 - v) / 70 * (wh - 44);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, wh); g.textBaseline = 'middle'; g.lineJoin = g.lineCap = 'round'; g.font = `600 12px ${tinta.fam}`;
      [40, 60, 80, 100].forEach(v => { g.fillStyle = tinta.via; g.fillRect(30, Y(v), X(N - 1) - 30, 1); g.fillStyle = tinta.tx2; g.textAlign = 'right'; g.fillText(v, 23, Y(v)); });
      g.textAlign = 'center'; H.forEach((h, k) => { if (k % 3 === 0) g.fillText(tl(h.t), X(k), wh - 10); });
      const claro = tema === 'clara', SER = [['Lo normal', NV.map(n => n.esp), tinta.tx2], ...Object.keys(NV[N - 1].riv).map((k, q) => [k.replace('Real ', ''), NV.map(n => n.riv[k] ? n.riv[k][0] : NaN), claro ? ['#b0317a', '#0b7285', '#6d3ac9'][q] : ['#fb7fb8', '#3fe0c5', '#b9a1ff'][q]]), ['CNA', NV.map(n => n.pct), claro ? '#1550c8' : '#ffd400']];
      const pu = SER.map(([n, v, col], q) => { const yo = q === SER.length - 1, base = !q; g.beginPath(); for (let x = 0; x < u; x += .05) { const y = Y(en(v, x)); x ? g.lineTo(X(x), y) : g.moveTo(X(x), y); } const y = Y(en(v, u)); g.lineTo(X(u), y); g.strokeStyle = col; g.setLineDash(base ? [3, 6] : []); g.lineWidth = yo ? 4.5 : 2.2; g.globalAlpha = yo || base ? 1 : .8; if (yo && !claro) { g.shadowColor = col; g.shadowBlur = 14; } g.stroke(); g.shadowBlur = 0; g.setLineDash([]); g.globalAlpha = 1;
        if (yo) { g.globalAlpha = .28; g.fillStyle = col; g.beginPath(); g.arc(X(u), y, 12, 0, 6.29); g.fill(); g.globalAlpha = 1; } g.fillStyle = col; g.beginPath(); g.arc(X(u), y, yo ? 6 : 3.5, 0, 6.29); g.fill(); return {n, y, ly: y, col, yo, v: Math.round(en(v, u))}; });
      const O = [...pu].sort((a, b) => a.y - b.y || b.yo - a.yo); O.forEach((p, k) => { if (k) p.ly = Math.max(p.ly, O[k - 1].ly + 18); }); const sobra = Math.max(0, O[O.length - 1].ly - (wh - 34)); O.forEach(p => { p.ly -= sobra; });
      g.textAlign = 'left'; O.forEach(p => { g.font = `${p.yo ? 800 : 600} ${p.yo ? 15 : 13}px ${tinta.fam}`; g.fillStyle = p.yo ? p.col : tinta.tx; g.fillText(`${p.v} ${p.n}`, X(u) + 19, p.ly); g.fillStyle = p.col; g.fillRect(X(u) + 13, p.ly - 5, 2.5, 10); });
      const b = cj.querySelector('.peli-pu b'), t = Math.round(en(NV.map(n => n.es[0]), u)) + 'º'; if (b.textContent !== t) b.textContent = t; return false;
    }
    const pinta = s => { if (tema !== document.documentElement.className) colores(); cabecera(); if (tipo === 'club') gente(s); return tipo === 'club' ? club(s) : tipo === 'esp' ? espana(s) : carrera(s); };
    function paso(ahora) { raf = 0; if (!raiz.isConnected) return; const s = ult ? Math.min(.1, (ahora - ult) / 1000) : .016; ult = ahora; if (va) { T = Math.min(D1, T + s * (D1 - D0) / (tipo === 'club' || tipo === 'esp' ? 30 : 50)); if (T >= D1) { va = false; boton(); } } if (pinta(s) || va) pide(); else ult = 0; }
    const pide = () => { if (!raf) raf = requestAnimationFrame(paso); };
    function elige(k) { tipo = k; T = quieto ? D1 : D0; monta(); va = !quieto; boton(); pinta(0); if (va) pide(); }
    $('.peli-v').onclick = e => { const b = e.target.closest('[data-v]'); if (b) elige(b.dataset.v); };
    bt.onclick = () => { if (!tipo) return; if (va) va = false; else { if (T >= D1) { T = D0; monta(); } va = true; } boton(); pide(); };
    sl.oninput = () => { if (!tipo) return; va = false; T = +sl.value; fin = T >= D1; boton(); pide(); };
    const gira = () => { if (!raiz.isConnected) { window.removeEventListener('resize', gira); return; } if (tipo && cj.clientWidth !== W) { monta(); pinta(0); } }; window.addEventListener('resize', gira);
    colores(); try { const n = (await PANEL.datos('club')).nivel; if (n.hist.length === N && n.hist.every((x, i) => x.t === H[i].t)) NV = n.hist; fuera = n.fuera || null; } catch (e) { /* sin esos datos van las demás vistas */ } if (!raiz.isConnected) return; if (!NV) $('[data-v="esp"]').remove();
    const ini = NV && PELI.ini === 'esp' ? 'esp' : 'pod'; PELI.ini = null; elige(tipo || ini);
  }
  return {vista, ini: null, despide, hitosEsp, corredores, valor, hitos, hitosClub, cerradas, abre, cierra, COLA};
})();
