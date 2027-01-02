/* Carrera a carrera: foto finish y repetición animada de una prueba de competición, con calles, series y rivales.
   Datos: carreras/<id>.json (una competición terminada: serie, calle, tiempo y parciales de todos los nadadores; lo escribe
   pipeline/fan_directo.py) e índice carreras/indice.json. La posición entre dos parciales es una estimación (ritmo constante). */

const CAR_SEQ = [4, 5, 3, 6, 2, 7, 1, 8];                       // calle del 1.º, 2.º, 3.º…: el más rápido en el centro, los demás hacia fuera
const CAR_CLUB = {CNA: '#f2c94c', Mijas: '#ff6b6b', Inacua: '#40d39c', Estepona: '#c084fc'}, CAR_OTROS = ['#4aa3ff', '#ff9f43', '#f472b6', '#9ca3af'];
const CAR_ORO = '#f2c94c', CAR_MEDALLA = ['#f2c94c', '#d3dae6', '#d18b4b'];
const carEs = (v, d = 1) => v.toFixed(d).replace('.', ',');
const carClubCorto = c => /axarq/i.test(c || '') ? 'CNA' : String(c || '').replace(/^(C\.D\.N\.|C\.N\.|Club Natacion|Club Natación|C\.D\.)\s*/i, '').replace(/ Malaga$/i, '').trim();
/* Color de un nadador: el suyo propio si lo trae (simulacros del entrenamiento: todos son del club y hay que distinguirlos); si no, el de su club */
const CAR_NAD = ['#4aa3ff', '#ff9f43', '#f472b6', '#40d39c', '#c084fc', '#ffe14a', '#ff6b6b', '#7ee0e0'];
const carCol = n => n.color || (n.club === 'CNA' ? CAR_ORO : '#7da3d4');   // sin colores por club: solo se distingue al CNA (dorado) del resto
const carColor = c => CAR_CLUB[c] || CAR_OTROS[[...c].reduce((a, ch) => a + ch.charCodeAt(0), 0) % CAR_OTROS.length];
/* «Abel Moreno Delgado» → «Abel M.» (sin las partículas de, del, las…) */
function carNombre(n) {
  const w = String(n || '').split(/\s+/).filter(Boolean), ap = w.slice(1).find(t => !/^(de|del|la|las|los)$/i.test(t));
  return w.length ? (w[0] + (ap ? ' ' + ap[0].toUpperCase() + '.' : '')) : '';
}
const carDistPrueba = nombre => parseInt(String(nombre || '').split(' ')[0], 10) || 0;
/* Fila guardada → nadador: [serie, calle, nombre, club, año, tiempo, [acumulados], puesto, estado, rfen] */
function carNad(f, dist) {
  if (!f[5] || f[8]) return null;
  const p = (f[6] || []).filter(x => x), acu = p.length && p[p.length - 1] === f[5] ? p : p.concat([f[5]]);
  if (acu.some((v, i) => i && v <= acu[i - 1])) return null;
  return {serie: f[0], calle: f[1], n: carNombre(f[2]), nombre: f[2], club: carClubCorto(f[3]), t: f[5], acu, dist, rfen: f[9] ? String(f[9]) : '', puesto: f[7], color: f[10] || '', rt: f[12] == null ? null : f[12]};
}
/* Dónde está en el último instante (cuando toca el primero): metros recorridos d, piscina de LP m y prueba de D m.
   La pared de llegada se dibuja a la derecha: x = metros desde la pared de la izquierda; dir = 1 si nada hacia esa pared, -1 si va en sentido contrario
   (queda a más de una piscina de distancia, en un largo anterior que se nada al revés). */
function carPosFinal(d, LP, D) {
  const nl = Math.max(1, Math.round(D / LP)), k = Math.max(0, Math.min(nl - 1, Math.floor(d / LP))), w = Math.max(0, Math.min(LP, d - k * LP));
  return (nl - 1 - k) % 2 === 0 ? {x: w, dir: 1} : {x: LP - w, dir: -1};
}
/* Metros recorridos a los t centésimas: parciales repartidos a partes iguales de la distancia, ritmo constante entre ellos */
function carDist(n, t) {
  if (t <= 0) return 0;
  const k = n.acu.length, paso = n.dist / k;
  let t0 = 0;
  for (let i = 0; i < k; i++) { if (t <= n.acu[i]) return paso * i + paso * (t - t0) / (n.acu[i] - t0); t0 = n.acu[i]; }
  return n.dist;
}
/* Pruebas individuales de la competición con al menos 4 nadadores con tiempo y alguno del club */
function carPruebas(c) {
  return (c.pruebas || []).map((p, i) => {
    const dist = carDistPrueba(p.nombre), todos = p.filas.map(f => carNad(f, dist)).filter(Boolean);
    return {i, p, dist, todos, titulo: `${p.nombre} · ${p.sexo === 'F' ? 'chicas' : p.sexo === 'M' ? 'chicos' : ''}${p.cat ? ' ' + p.cat.toLowerCase() : ''}`.replace(/ +/g, ' ').trim()};
  }).filter(x => x.dist && x.todos.length >= (c.min || 4) && x.todos.every(n => n.serie));
}
/* Los 8 primeros del resultado (o de una serie); si hay un nadador destacado fuera de ellos, ocupa el último puesto con su lugar real */
function carTop8(lista, destacar) {
  const orden = lista.slice().sort((a, b) => a.t - b.t).map((n, i) => ({...n, lugar: i + 1}));
  const top = orden.slice(0, 8), d = destacar && orden.find(n => n.rfen === destacar);
  if (d && !top.includes(d)) top[7] = d;
  return top;
}
const carGap = (n, tw) => n.dist - carDist(n, tw);

/* ── Dibujo ── */
function carAgua(x, X, Y, W, H) { const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, '#12315c'); g.addColorStop(1, '#0d2446'); x.fillStyle = g; x.fillRect(X, Y, W, H); }
function carCorchera(x, X, Y, W) { x.save(); x.strokeStyle = 'rgba(190,210,240,.22)'; x.lineWidth = 1; x.beginPath(); x.moveTo(X, Y + .5); x.lineTo(X + W, Y + .5); x.stroke(); x.restore(); }
/* Nadador como un marcador limpio (cápsula con el color del grupo y una estela fina); anillo dorado si es del CNA */
function carNadador(x, px, py, dir, col, k, ph, cna, quieto) {
  x.save(); x.translate(px, py); x.scale(dir, 1); x.lineCap = 'round';
  if (!quieto) { const g = x.createLinearGradient(-30 * k, 0, 6 * k, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.35)'); x.fillStyle = g; x.fillRect(-30 * k, -1 * k, 36 * k, 2 * k); }
  x.fillStyle = col; x.beginPath(); x.roundRect(-9 * k, -4.2 * k, 22 * k, 8.4 * k, 4.2 * k); x.fill();
  x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(9 * k, 0, 2.3 * k, 0, 7); x.fill();
  if (cna) { x.strokeStyle = CAR_ORO; x.lineWidth = 1.4; x.beginPath(); x.roundRect(-11.5 * k, -6.7 * k, 27 * k, 13.4 * k, 6.7 * k); x.stroke(); }
  x.restore();
}
function carLienzo(c, h, dpr) {
  const w = c.parentElement.clientWidth; c.width = Math.max(1, w * dpr); c.height = h * dpr; c.style.height = h + 'px';
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [x, w];
}
const carPos = (d, LP, D) => { const k = Math.min(D / LP - 1, Math.floor(d / LP)), w = d - k * LP; return {x: k % 2 === 0 ? w : LP - w, dir: k % 2 === 0 ? 1 : -1}; };

/* ── Componente ──
   carPintar(host, c, {num, sesion, destacar}): c = contenido de carreras/<id>.json; num y sesion = la prueba (la de la página de la competición);
   destacar = licencia a resaltar. Pestañas «Resultado final» y «Serie 1…n»; la foto finish y la repetición siguen la pestaña elegida. */
function carPintar(host, c, op = {}) {
  const P = carPruebas(c);
  if (!P.length) { host.innerHTML = '<p class="empty">No hay carreras completas guardadas de esta competición.</p>'; return; }
  const dpr = Math.min(2, window.devicePixelRatio || 1), LP = c.piscina === '50m' ? 50 : 25;
  const E = {pi: -1, tab: 'final', vel: 2, T: 0, play: false, espera: true, last: null, dest: op.destacar ? String(op.destacar) : '', ancho: 0, vivo: 0};
  const pr = () => P[E.pi], serieIds = () => [...new Set(pr().todos.map(n => n.serie))].sort((a, b) => a - b).filter(s => pr().todos.filter(n => n.serie === s).length >= 2);
  /* serie que se anima: la elegida; en «Resultado final», la del nadador destacado o, si no, la del mejor del CNA */
  const serieAnim = () => {
    if (E.tab !== 'final') return E.tab;
    const d = E.dest && pr().todos.find(n => n.rfen === E.dest), cna = pr().todos.filter(n => n.club === 'CNA').sort((a, b) => a.t - b.t)[0];
    const s = (d || cna || pr().todos[0]).serie; return serieIds().includes(s) ? s : serieIds()[0];
  };
  const serie = () => pr().todos.filter(n => n.serie === serieAnim()).sort((a, b) => a.calle - b.calle);
  const T0 = () => Math.max(...serie().map(n => n.t));
  const q = s => host.querySelector(s);

  /* ── Detalle ── */
  function detalle(i) {
    E.pi = i; E.tab = 'final'; E.T = 0; E.play = false; E.espera = true; E.last = null; const my = ++E.vivo;
    host.innerHTML = `<div class="car">
      <div class="car-tit"><b>${esc(pr().titulo)}</b></div>
      <div class="chips sub car-tabs" data-car-tabs></div><div class="car-leg" data-car-leg></div>
      <div class="car-panel"><canvas data-car-ff></canvas><p class="tiny" data-car-nota></p></div>
      <div class="h h-sub" style="margin-top:14px">${ico('crono')}<span data-car-rtit></span></div>
      <div class="chips sub car-tabs" data-car-tabs2></div>
      <div class="car-panel"><div class="car-row"><div class="car-pool"><canvas data-car-an></canvas></div><div class="car-tw" data-car-tw></div></div>
        <div class="car-ctrl"><button class="btn" data-car-play>Empezar</button><button class="btn ghost" data-car-rest>Reiniciar</button><span class="car-clk" data-car-clk>0,00</span>
          <input type="range" min="0" max="1000" value="0" data-car-sl aria-label="Momento de la carrera"><span class="car-vel" data-car-vel></span></div></div></div><details class="dir-mas car-tiempos" data-car-tiempos><summary>Tiempos de toda la prueba · clasificación</summary><div data-car-tcuerpo></div></details></div>`;
    tiempos();
    const d = E.dest && pr().todos.find(n => n.rfen === E.dest); if (d && serieIds().includes(d.serie)) E.tab = 'final';
    pestañas(); foto();
    q('[data-car-sl]').oninput = ev => { E.T = ev.target.value / 1000 * T0(); E.espera = false; E.play = false; q('[data-car-play]').textContent = 'Seguir'; };
    E.ancho = 0; requestAnimationFrame(ts => bucle(ts, my));
  }
  /* Todos los tiempos de la prueba (con los botones de unir años y grupos de la clasificación de la competición) */
  function tiempos() {
    const det = q('[data-car-tiempos]'); if (!det) return;
    if (typeof dirClasifBloque !== 'function' || typeof carFilaObj !== 'function') { det.hidden = true; return; }
    const ps = c.pruebas.map(x => ({...x, categoria: x.categoria || x.cat || '', filas: (x.filas || []).map(carFilaObj)})), p = ps[pr().i];
    if (!p) { det.hidden = true; return; }
    det.dataset.carClave = `${p.sesion || ''}|${p.num}`;      // así pulsar un nadador de la tabla abre su carrera y la comparación (lo recoge directo.js)
    const cuerpo = det.querySelector('[data-car-tcuerpo]');
    cuerpo.innerHTML = dirClasifBloque({lenex: {pruebas: ps}}, p, E.dest, f => !!E.dest && f.rfen === E.dest, null);
  }
  /* espera = aún no ha empezado esta repetición; arranca sola en cuanto la piscina se ve en pantalla (no mientras se mira la foto) */
  const visible = () => { const r = q('.car-pool').getBoundingClientRect(), h = window.innerHeight; return r.height > 0 && Math.min(r.bottom, h) - Math.max(r.top, 0) >= r.height * 0.6; };
  function arrancar() { if (!E.espera || !visible()) return; E.espera = false; E.play = true; E.last = null; q('[data-car-play]').textContent = 'Pausa'; }
  function esperar() { E.T = 0; E.play = false; E.espera = true; q('[data-car-play]').textContent = 'Empezar'; arrancar(); }
  function pestañas() {
    q('[data-car-tabs]').innerHTML = `<button class="chip${E.tab === 'final' ? ' on' : ''}" data-tab="final">Resultado final</button>` + serieIds().map(s => `<button class="chip${E.tab === s ? ' on' : ''}" data-tab="${s}">Serie ${s}</button>`).join('');
    const sa = serieAnim(), ids = serieIds();   // el mismo selector, junto a la repetición: elegir una serie aquí cambia también la foto finish
    q('[data-car-tabs2]').innerHTML = ids.length > 1 ? ids.map(s => `<button class="chip${sa === s ? ' on' : ''}" data-tab="${s}">Serie ${s}</button>`).join('') : '';
    q('[data-car-vel]').innerHTML = [1, 2, 4].map(v => `<button class="chip${v === E.vel ? ' on' : ''}" data-vel="${v}">×${v}</button>`).join('');
    const cl = [...new Set(pr().todos.map(n => n.club))].sort((a, b) => (a === 'CNA' ? -1 : b === 'CNA' ? 1 : a.localeCompare(b)));
    q('[data-car-leg]').innerHTML = pr().todos.some(n => n.color)
      ? pr().todos.slice().sort((a, b) => a.t - b.t).map(n => `<span><i style="background:${carCol(n)}"></i>${esc(n.n)}</span>`).join('')
      : '';
    q('[data-car-rtit]').textContent = `Repetición de la serie ${serieAnim()}${E.tab === 'final' ? ' (la del mejor del CNA)' : ''}`;
  }
  function foto() {
    const ff = q('[data-car-ff]'), base = E.tab === 'final' ? pr().todos : pr().todos.filter(n => n.serie === E.tab), n = carTop8(base, E.dest), tw = n[0].t, PL = LP;
    const slot = n.map((_, k) => CAR_SEQ[k]), orden = slot.slice().sort((a, b) => a - b), nf = n.length;
    const W0 = ff.parentElement.clientWidth, est = W0 < 640;           // móvil: el nombre arriba y la piscina a todo el ancho debajo
    const lh = est ? 70 : 58, top = 44, bot = 50, H = top + lh * nf + bot, [x, W] = carLienzo(ff, H, dpr);
    const L = est ? 12 : 230, DER = est ? 0 : 128, Rr = W - DER - (est ? 22 : 14), pm = (Rr - L) / PL, alto = est ? 36 : lh;
    x.fillStyle = '#0b1a33'; x.fillRect(0, 0, W, H);
    const franja = f => est ? top + f * lh + 32 : top + f * lh;             // arriba de la piscina de esa fila
    if (est) {   // móvil: una sola piscina continua (las calles solo las separan las corcheras); el nombre va sobre el agua
      carAgua(x, L, top, Rr - L, lh * nf); x.fillStyle = '#e9eef5'; x.fillRect(Rr, top - 4, 12, lh * nf + 8);
      for (let i = 0; i <= nf; i++) carCorchera(x, L, top + i * lh, Rr - L);
    }
    n.forEach((_, k) => { const f = orden.indexOf(slot[k]), t0 = franja(f);
      if (!est) { carAgua(x, L, t0, Rr - L, alto); x.fillStyle = '#e9eef5'; x.fillRect(Rr, t0 - 4, 12, alto + 8); carCorchera(x, L, t0, Rr - L); carCorchera(x, L, t0 + alto, Rr - L); }
      x.fillStyle = '#14233f'; x.fillRect(Rr + 2, t0 + alto / 2 - 9, 8, 18);
      x.strokeStyle = 'rgba(20,35,63,.4)'; x.lineWidth = 3; x.beginPath(); x.moveTo(L, t0 + alto / 2); x.lineTo(Rr, t0 + alto / 2); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 1; const paso = PL > 25 ? 10 : 5; for (let m = paso; m < PL; m += paso) { x.beginPath(); x.moveTo(Rr - m * pm, t0); x.lineTo(Rr - m * pm, t0 + alto); x.stroke(); } });
    // regla bajo la última fila
    const ult = franja(nf - 1) + alto; x.font = '11px -apple-system,Arial'; x.fillStyle = '#8ea3c4'; x.textAlign = 'center';
    const paso = PL > 25 ? 10 : 5; for (let m = 0; m <= PL; m += paso) x.fillText(m ? m + ' m' : 'pared', Rr - m * pm, ult + 18);
    x.fillText('metros que le faltaban a cada uno cuando tocó el primero', (L + Rr) / 2, ult + 36);
    x.fillStyle = '#eaf1fb'; x.font = '700 14px -apple-system,Arial'; x.textAlign = 'left';
    x.fillText('Foto finish · ' + (E.tab === 'final' ? 'resultado final (8 mejores)' : 'serie ' + E.tab), 8, 22);
    x.fillStyle = '#8ea3c4'; x.font = '11px -apple-system,Arial';
    x.fillText(est ? 'Más rápido en el centro · ★ CNA' : 'Ordenados como en una serie: el más rápido en el centro · ★ nadador del CNA', 8, 38);
    if (!est) { x.textAlign = 'right'; x.fillText('a qué distancia quedó', W - 8, 38); }
    n.forEach((nn, k) => {
      const f = orden.indexOf(slot[k]), ry = top + f * lh, t0 = franja(f), y = t0 + alto / 2, g = k === 0 ? 0 : carGap(nn, tw), pf = carPosFinal(nn.dist - g, PL, nn.dist), px = L + pf.x * pm - (pf.dir > 0 ? 16 : -16), gan = k === 0, cna = nn.club === 'CNA', col = carCol(nn), mio = nn.rfen && nn.rfen === E.dest;
      if (cna) { x.fillStyle = 'rgba(42,120,214,.30)'; x.fillRect(0, ry, W, lh); x.fillStyle = CAR_ORO; x.fillRect(0, ry, mio ? 9 : 5, lh); }
      if (gan) { x.fillStyle = 'rgba(242,201,76,.16)'; x.fillRect(0, ry, W, lh); }
      if (!gan && pf.dir > 0) { x.fillStyle = col + '66'; x.fillRect(px + 14, t0 + 3, Rr - 1 - (px + 14), alto - 6); x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); x.moveTo(px + 14, t0 + 3); x.lineTo(px + 14, t0 + alto - 3); x.stroke(); }
      else if (!gan) {   // en un largo anterior y nadando al revés: la banda va hasta la pared donde virará
        x.fillStyle = col + '44'; x.fillRect(L, t0 + 3, px - 14 - L, alto - 6); x.strokeStyle = col; x.lineWidth = 2; x.setLineDash([4, 3]); x.beginPath(); x.moveTo(px - 14, t0 + 3); x.lineTo(px - 14, t0 + alto - 3); x.stroke(); x.setLineDash([]);
        x.fillStyle = col; x.font = '700 10px -apple-system,Arial'; x.textAlign = 'left'; x.fillText('viraje', L + 4, t0 + alto / 2 + 4); }
      if (est) {   // móvil: puesto, nombre y distancia sobre el agua (pastillas oscuras), sin cortar la piscina
        const lug = E.tab === 'final' ? nn.lugar : k + 1, ty = ry + 17, pre = cna ? '★ ' : '', anch = Rr - 8 - 88 - 36;
        x.fillStyle = lug <= 3 ? CAR_MEDALLA[lug - 1] : '#34507f'; x.beginPath(); x.arc(18, ty, 11, 0, 7); x.fill(); x.strokeStyle = 'rgba(10,18,38,.6)'; x.lineWidth = 1.5; x.stroke();
        x.fillStyle = lug <= 3 ? '#14233f' : '#eaf1fb'; x.font = `800 ${lug > 9 ? 11 : 13}px -apple-system,Arial`; x.textAlign = 'center'; x.fillText(lug, 18, ty + 4.5);
        x.font = (cna ? '800' : '600') + ' 13px -apple-system,Arial'; let nom = pre + nn.n; while (x.measureText(nom).width > anch - 14 && nom.length > 4) nom = nom.slice(0, -2);
        const nombre = nom === pre + nn.n ? nom : nom.trimEnd() + '…', wn = x.measureText(nombre).width, sub = `Serie ${nn.serie} · calle ${nn.calle} · ${fmt(nn.t)}`;
        x.font = '10.5px -apple-system,Arial'; const pw = Math.min(anch, Math.max(wn, x.measureText(sub).width) + 18);
        x.fillStyle = 'rgba(10,18,38,.8)'; x.beginPath(); x.roundRect(34, ry + 3, pw, 29, 8); x.fill(); x.fillStyle = col; x.beginPath(); x.roundRect(34, ry + 3, 4, 29, 2); x.fill();
        x.textAlign = 'left'; x.fillStyle = cna ? '#fff' : '#c6d3e8'; x.font = (cna ? '800' : '600') + ' 13px -apple-system,Arial'; x.fillText(nombre, 43, ry + 16);
        x.font = '10.5px -apple-system,Arial'; x.fillStyle = '#a9bbd6'; x.fillText(sub, 43, ry + 28);
        const dw = 84, dx = Rr - 6 - dw; x.fillStyle = gan ? 'rgba(70,55,10,.9)' : 'rgba(10,18,38,.8)'; x.beginPath(); x.roundRect(dx, ry + 3, dw, 29, 8); x.fill();
        x.textAlign = 'right'; x.fillStyle = gan ? CAR_ORO : '#fff'; x.font = '800 14px -apple-system,Arial'; x.fillText(gan ? 'GANA' : '-' + carEs(g) + ' m', dx + dw - 8, ry + 16);
        x.fillStyle = gan ? '#ffe98a' : '#9fd0ff'; x.font = '600 10.5px -apple-system,Arial'; x.fillText(gan ? fmt(nn.t) : '+' + carEs((nn.t - tw) / 100, 2) + ' s', dx + dw - 8, ry + 28);
        if (gan) { x.save(); x.shadowColor = '#ffe98a'; x.shadowBlur = 16; }
        carNadador(x, px, y, pf.dir, col, 1.05, 0, cna); if (gan) x.restore();
        return;
      }
      const lug = E.tab === 'final' ? nn.lugar : k + 1, ty = est ? ry + 22 : y, cx0 = est ? 24 : 24;
      x.fillStyle = lug <= 3 ? CAR_MEDALLA[lug - 1] : '#34507f'; x.beginPath(); x.arc(cx0, ty, est ? 14 : 18, 0, 7); x.fill();
      x.fillStyle = lug <= 3 ? '#14233f' : '#eaf1fb'; x.font = `800 ${est ? (lug > 9 ? 13 : 16) : (lug > 9 ? 16 : 20)}px -apple-system,Arial`; x.textAlign = 'center'; x.fillText(lug, cx0, ty + (est ? 6 : 7));
      const nx = est ? 46 : 62, anch = est ? W - 110 - nx : L - 64;
      if (!est) { x.fillStyle = col; x.beginPath(); x.roundRect(50, y - 17, 5, 34, 2); x.fill(); } else { x.fillStyle = col; x.beginPath(); x.roundRect(nx - 8, ty - 13, 4, 26, 2); x.fill(); }
      x.textAlign = 'left'; x.fillStyle = cna ? '#fff' : '#b9c7de'; x.font = (cna ? '800' : '500') + (est ? ' 14px' : ' 15px') + ' -apple-system,Arial';
      const pre = cna ? '★ ' : ''; let nom = pre + nn.n; while (x.measureText(nom).width > anch && nom.length > 4) nom = nom.slice(0, -2);
      x.fillText(nom === pre + nn.n ? nom : nom.trimEnd() + '…', nx, est ? ty - 3 : y - 3);
      x.font = '11px -apple-system,Arial'; x.fillStyle = '#9fb3d1';
      let sub = `${nn.club} · serie ${nn.serie} · calle ${nn.calle} · ${fmt(nn.t)}`; if (x.measureText(sub).width > anch) sub = `Serie ${nn.serie} · calle ${nn.calle} · ${fmt(nn.t)}`;
      x.fillText(sub, nx, est ? ty + 12 : y + 13);
      if (gan) { x.save(); x.shadowColor = '#ffe98a'; x.shadowBlur = 18; }
      carNadador(x, px, y, pf.dir, col, est ? 1.05 : 1.2, 0, cna); if (gan) x.restore();
      const cx = est ? W - 56 : Rr + DER / 2 + 10; x.textAlign = est ? 'right' : 'center'; const cxx = est ? W - 14 : cx, cy = est ? ty : y;
      if (gan) { x.fillStyle = CAR_ORO; x.font = '800 17px -apple-system,Arial'; x.fillText('GANA', cxx, cy - 1); x.font = '700 12px -apple-system,Arial'; x.fillStyle = '#ffe98a'; x.fillText(fmt(nn.t), cxx, cy + 15); }
      else { x.fillStyle = '#fff'; x.font = (est ? '800 17px' : '800 19px') + ' -apple-system,Arial'; x.fillText('-' + carEs(g) + ' m', cxx, cy - 1); x.font = '600 12px -apple-system,Arial'; x.fillStyle = '#9fd0ff'; x.fillText('+' + carEs((nn.t - tw) / 100, 2) + ' s', cxx, cy + 15); }
    });
    q('[data-car-nota]').textContent = 'Distancia estimada a partir de los tiempos por tramo. En el resultado final se compara por tiempo, como si todos hubieran nadado juntos.';
  }
  function repeticion() {
    const an = q('[data-car-an]'); if (!an) return;
    const n = serie(), D = pr().dist, lanes = n.map(z => z.calle), cmin = Math.min(...lanes), nl = Math.max(...lanes) - cmin + 1, avail = an.parentElement.clientWidth;
    const lh = Math.max(40, Math.min(50, avail / (nl + 1.5))), top = 28, H = top + lh * nl + 30, [x, W] = carLienzo(an, H, dpr), L = 40, Rr = W - 18, pm = (Rr - L) / LP;
    x.fillStyle = '#0b1a33'; x.fillRect(0, 0, W, H);
    carAgua(x, L, top, Rr - L, lh * nl); x.fillStyle = '#e9eef5'; x.fillRect(L - 9, top - 4, 9, lh * nl + 8); x.fillRect(Rr, top - 4, 9, lh * nl + 8);
    for (let i = 0; i <= nl; i++) carCorchera(x, L, top + i * lh, Rr - L);
    x.strokeStyle = 'rgba(20,35,63,.4)'; x.lineWidth = 3; for (let i = 0; i < nl; i++) { x.beginPath(); x.moveTo(L, top + i * lh + lh / 2); x.lineTo(Rr, top + i * lh + lh / 2); x.stroke(); }
    x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1; for (const m of [LP * .2, LP * .5, LP * .8]) { x.beginPath(); x.moveTo(L + m * pm, top); x.lineTo(L + m * pm, top + lh * nl); x.stroke(); }
    x.fillStyle = '#8ea3c4'; x.font = '11px -apple-system,Arial'; x.textAlign = 'center'; x.fillText('salida', L, top + lh * nl + 17); x.fillText('viraje', Rr, top + lh * nl + 17);
    const T = E.T, ds = n.map(nn => carDist(nn, T)), lid = Math.max(...ds);
    const orden = n.map((nn, i) => ({nn, i, d: ds[i]})).sort((a, b) => { const fa = T >= a.nn.t, fb = T >= b.nn.t; return fa && fb ? a.nn.t - b.nn.t : fa ? -1 : fb ? 1 : b.d - a.d || a.nn.t - b.nn.t; });
    const pues = new Map(orden.map((o, k) => [o.nn, k + 1]));
    for (let i = 0; i < nl; i++) { x.fillStyle = '#8ea3c4'; x.font = '700 12px -apple-system,Arial'; x.textAlign = 'center'; x.fillText(cmin + i, L - 22, top + i * lh + lh / 2 + 4); }
    n.forEach((nn, i) => {
      const y = top + (nn.calle - cmin) * lh + lh / 2, p = carPos(ds[i], LP, D), fin = T >= nn.t, px = Math.max(L + 20, Math.min(Rr - 20, L + p.x * pm)), cna = nn.club === 'CNA', col = carCol(nn);
      carNadador(x, px, y + 5, fin ? -1 : p.dir, col, lh > 44 ? 1.15 : 1, T * .09 + i * 1.7, cna, fin);   // al llegar, se queda quieto en la pared
      const g = lid - ds[i], gt = fin ? `${pues.get(nn)}º · ${fmt(nn.t)}` : g < .05 ? 'líder' : '-' + carEs(g) + ' m', nm = (cna ? '★ ' : '') + nn.n + '  ';
      x.font = (cna ? '800' : '600') + ' 11px -apple-system,Arial'; const w = x.measureText(nm + gt).width + 12, lx = Math.max(L + w / 2 + 2, Math.min(Rr - w / 2 - 2, px));
      x.fillStyle = 'rgba(10,18,38,.78)'; x.beginPath(); x.roundRect(lx - w / 2, y - lh / 2 + 2, w, 15, 7); x.fill();
      x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText(nm, lx - w / 2 + 6, y - lh / 2 + 13); const nw = x.measureText(nm).width;
      x.fillStyle = fin ? '#7bf0a4' : g < .05 ? '#ffe98a' : '#9bd1ff'; x.fillText(gt, lx - w / 2 + 6 + nw, y - lh / 2 + 13);
    });
    q('[data-car-tw]').innerHTML = orden.map((o, k) => {
      const fin = T >= o.nn.t, g = k === 0 ? (fin ? fmt(o.nn.t) : 'líder') : fin ? '+' + carEs((o.nn.t - orden[0].nn.t) / 100, 2) : (lid - o.d < .05 ? 'líder' : '-' + carEs(lid - o.d) + ' m');
      return `<div class="car-tf${fin ? ' fin' : ''}${o.nn.club === 'CNA' ? ' cna' : ''}"><b>${k + 1}</b><span class="ln">C${o.nn.calle}</span><i style="background:${carCol(o.nn)}"></i><span class="nm">${esc(o.nn.n)}</span><span class="g">${g}</span></div>`;
    }).join('');
    q('[data-car-clk]').textContent = tNum(T / 100); q('[data-car-sl]').value = Math.round(Math.min(T, T0()) / T0() * 1000);
  }
  function bucle(ts, my) {
    if (!host.isConnected || my !== E.vivo) return;
    if (E.last != null && E.play) { E.T += (ts - E.last) / 10 * E.vel; if (E.T >= T0() + 200) { E.T = T0() + 200; E.play = false; q('[data-car-play]').textContent = 'Ver otra vez'; } }
    if (E.espera) arrancar();
    if (host.clientWidth && host.clientWidth !== E.ancho) { E.ancho = host.clientWidth; foto(); }   // al hacerse visible (pestaña oculta) o cambiar el ancho
    E.last = ts;
    const kd = `${E.T}|${E.tab}|${host.clientWidth}`;      // en pausa y sin cambios no se redibuja (el lienzo no trabaja 60 veces por segundo para nada)
    if (E.play || kd !== E.kd) { E.kd = kd; repeticion(); }
    // en marcha, un fotograma tras otro; en pausa o esperando, solo 10 veces por segundo (antes 60 para no hacer nada: gastaba batería y calentaba)
    if (E.play || E.espera) requestAnimationFrame(t => bucle(t, my)); else setTimeout(() => requestAnimationFrame(t => bucle(t, my)), 100);
  }
  host.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.tab != null) { E.tab = b.dataset.tab === 'final' ? 'final' : +b.dataset.tab; pestañas(); foto(); esperar(); }
    else if (b.dataset.vel) { E.vel = +b.dataset.vel; pestañas(); }
    else if (b.hasAttribute('data-car-play')) { E.espera = false; if (E.T >= T0() + 200) E.T = 0; E.play = !E.play; b.textContent = E.play ? 'Pausa' : 'Seguir'; }
    else if (b.hasAttribute('data-car-rest')) { E.T = 0; E.espera = false; E.play = true; q('[data-car-play]').textContent = 'Pausa'; }
  };
  const ini = P.findIndex(x => x.p.num === op.num && (!op.sesion || x.p.sesion === op.sesion));
  if (ini >= 0) detalle(ini); else host.innerHTML = '<p class="empty">No hay foto finish de esta prueba.</p>';
}

/* ── Datos: índice y competiciones guardadas ── */
let CAR_IDX = null; const CAR_ARCH = new Map();
function carIndice() {
  if (!CAR_IDX) CAR_IDX = fetch('carreras/indice.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => ({}));
  return CAR_IDX;
}
function carCompeticion(id) {
  if (!CAR_ARCH.has(id)) CAR_ARCH.set(id, fetch(`carreras/${id}.json`, {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => null));
  return CAR_ARCH.get(id);
}
/* Competiciones guardadas, de la más reciente a la más antigua: [[id, título, fecha, lugar, piscina, pruebas]] */
const carLista = idx => Object.entries(idx || {}).map(([id, v]) => [id, ...v]).sort((a, b) => String(b[2]).localeCompare(String(a[2])));

/* Competición del directo (c.lenex, al momento) → mismo formato que carreras/<id>.json, solo con las pruebas ya terminadas
   (todas sus series con resultados) y con serie y calle. Así la foto finish sale en cuanto acaban todas las series de una prueba. */
function carDeLenex(c) {
  const L = c.lenex; if (!L || !L.pruebas) return null;
  const pruebas = L.pruebas.filter(p => /^\d+ [A-Za-zÁÉÍÓÚáéíóú]+$/.test(p.nombre || '') && p.filas.length && p.filas.filter(f => f.t).every(f => f.serie) && [...new Set(p.filas.map(f => f.serie))].every(n => p.filas.some(f => f.serie === n && (f.t || f.estado))) && new Set(p.filas.map(f => f.serie)).size >= (p.hn || 0))
    .map(p => ({num: p.num, nombre: p.nombre, sexo: p.sexo || '', cat: p.categoria || '', fecha: p.fecha || '', sesion: p.sesion || '',
      filas: p.filas.filter(f => f.n && (f.t || f.estado)).map(f => [f.serie || 0, f.calle || 0, f.n, f.club || '', f.nac, f.t, f.parc, f.puesto, f.estado || '', f.rfen, '', '', f.rt == null ? null : f.rt])}));
  return pruebas.length ? {id: c.id, titulo: c.titulo, fecha: c.desde, lugar: L.lugar || '', piscina: {'25 m': '25m', '50 m': '50m'}[L.piscina] || '', pruebas} : null;
}
/* Relevos del directo (c.lenex) → mismo formato que `relevos` de carreras/<id>.json */
function carRelevosDeLenex(c) {
  return ((c.lenex || {}).pruebas || []).filter(p => /^\d+x\d+ /.test(p.nombre || '')).map(p => ({num: p.num, nombre: p.nombre, sexo: p.sexo || '', cat: p.categoria || '', fecha: p.fecha || '', sesion: p.sesion || '',
    equipos: p.filas.filter(f => f.t).map(f => [f.club || '', f.t, f.puesto, f.parc || null, (f.rel || []).map(r => [r.n, r.nac, r.rfen, r.t, r.sp || null]), f.estado || '', f.cat || '', f.serie || 0])})).filter(r => r.equipos.length >= 2);
}
/* Página de la competición (#directo?c=ID): en cada prueba terminada con carrera guardada, un botón que abre su foto finish y su repetición */
const carDisponibles = c => new Set(carPruebas(c).map(x => `${x.p.sesion}|${x.p.num}`));
function carAbrirPrueba(c, num, sesion, destacar) {
  abrirVentana(() => {
    const box = document.querySelector('#modal .box'), x = carPruebas(c).find(q => q.p.num === num && q.p.sesion === sesion);
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.2rem;font-weight:900">${esc(x ? x.titulo : 'Carrera')}</h1><p class="muted small" style="margin:2px 0 10px">${esc(c.titulo)} · ${esc(dfmt(c.fecha))}</p><div data-car-host></div>`;
    abrirModal(); carPintar(box.querySelector('[data-car-host]'), c, {num, sesion, destacar});
  });
}
/* La competición con lo del momento y lo guardado juntos (null si no hay carreras de ninguno de los dos) */
async function carCompletaComp(host, comp) {
  const vivo = carDeLenex(comp), guardada = await carCompeticion(String(comp.id)); if (!host.isConnected) return null;
  if (!vivo && !guardada) return null;
  const c = Object.assign({}, guardada || vivo, vivo || {});      // lo del momento manda; lo guardado completa lo que ya no esté en el directo
  const clave = p => `${p.sesion}|${p.num}`, en = new Set(((vivo || {}).pruebas || []).map(clave));
  c.pruebas = [...((vivo || {}).pruebas || []), ...((guardada || {}).pruebas || []).filter(p => !en.has(clave(p)))];
  const rv = carRelevosDeLenex(comp), er = new Set(rv.map(clave));
  c.relevos = [...rv, ...(((guardada || {}).relevos) || []).filter(p => !er.has(clave(p)))];
  if (!c.piscina) c.piscina = {'25 m': '25m', '50 m': '50m'}[(comp.lenex || {}).piscina] || '';
  return c;
}
/* Vista «Seguir a un nadador» y ventana «Última competición» (rfen vacío): en cada tarjeta de prueba ya nadada (data-car-clave = «sesión|nº»), el botón de foto finish con ese nadador destacado */
/* Un solo acceso a la foto finish y la repetición: la pastillita «Foto finish» (en la cabecera de la prueba si la hay; si no, suelta en la tarjeta) */
function carPildora(card, abrir) {
  const pill = document.createElement('button'); pill.type = 'button'; pill.className = 'car-pill'; pill.setAttribute('data-car-abrir', ''); pill.innerHTML = `${ico('crono')}Foto finish`; pill.onclick = abrir;
  const t = card.querySelector('summary .dir-p-txt');
  if (t) { t.appendChild(pill); return; }
  const pos = card.querySelector('details.dir-mas'), sum = card.matches('details') && card.querySelector('summary');
  if (pos) pos.insertAdjacentElement('beforebegin', pill); else if (sum) sum.insertAdjacentElement('afterend', pill); else card.appendChild(pill);
}
async function carBotonesSeguir(host, comp, rfen) {
  const c = await carCompletaComp(host, comp); if (!c) return;
  const ok = carDisponibles(c);
  host.querySelectorAll('[data-car-clave]').forEach(card => {
    if (card.querySelector('[data-car-abrir]')) return;
    const m = /^(.*)\|(\d+)$/.exec(card.dataset.carClave || ''); if (!m || !ok.has(card.dataset.carClave)) return;
    carPildora(card, ev => { ev.preventDefault(); ev.stopPropagation(); carAbrirPrueba(c, Number(m[2]), m[1], rfen ? String(rfen) : undefined); });
  });
  if (rfen) host.querySelectorAll('[data-car-clave]').forEach(card => carBloqueCarrera(card, c, String(rfen)));   // con nadador: resumen, gráficas y comparación
}
/* En la tarjeta de una prueba ya nadada por el nadador designado: su resumen, sus gráficas y la comparación con otros nadadores
   (carreras individuales con parciales y relevos). Es lo mismo que se ve en su ficha. */
function carBloqueCarrera(card, c, rfen) {
  if (!card.classList.contains('dir-seg-hecha') || card.querySelector('[data-car-bloque]')) return;
  const m = /^(.*)\|(\d+)$/.exec(card.dataset.carClave || ''); if (!m || typeof fmt !== 'function') return;
  const s = typeof SW !== 'undefined' && SW[rfen] ? SW[rfen] : {id: rfen, n: ''};
  const q = carPruebas(c).find(x => x.p.sesion === m[1] && String(x.p.num) === m[2] && x.todos.some(n => n.rfen === rfen));
  const rel = !q && (c.relevos || []).find(r => r.sesion === m[1] && String(r.num) === m[2] && r.equipos.some(e => (e[4] || []).some(x => String(x[2]) === rfen)));
  if (!q && !rel) return;
  const det = document.createElement('details'); det.className = 'dir-mas car-bloque'; det.open = true; det.setAttribute('data-car-bloque', '');
  det.innerHTML = '<summary>Su carrera: resumen, gráficas y comparación</summary><div data-cb></div>';
  const cuerpo = det.querySelector('[data-cb]'); let ri = null;
  if (q) {
    const yo = q.todos.find(n => n.rfen === rfen), sp = gParcCarrera(yo.acu, q.dist);
    const pinta = () => {
      cuerpo.innerHTML = `${sp ? '<div data-cb-panel></div>' : '<p class="tiny muted">Esta carrera no tiene parciales publicados.</p>'}${sp ? carCompararHTML({todos: q.todos, ev: q.p.nombre}, rfen, ri, {attr: 'data-cb-sel'}) : ''}`;
      if (sp && typeof gParcPanel === 'function') {
        const ganador = q.todos.filter(n => n.serie === yo.serie && n !== yo).sort((a, b) => a.t - b.t)[0], gr = ganador && gParcCarrera(ganador.acu, q.dist);
        gParcPanel(cuerpo.querySelector('[data-cb-panel]'), [{ev: q.p.nombre, nom: q.titulo, corto: dfmt(c.fecha).slice(0, 5), sp: sp.sp, paso: sp.paso, t: yo.t, pool: c.piscina,
          kpis: [yo.puesto ? ['Puesto', `${yo.puesto}º`, yo.serie ? `serie ${yo.serie}` : ''] : null, yo.rt != null && typeof dirReaccion === 'function' ? ['Reacción', dirReaccion(yo.rt), 'en la salida'] : null].filter(Boolean),
          alt: gr && gr.sp.length === sp.sp.length ? {nom: `Ganador de su serie (${ganador.n}, ${fmt(ganador.t)})`, sp: gr.sp} : null}], {resumido: true});
      }
    };
    cuerpo.onchange = e => { if (e.target.matches('[data-cb-sel]')) { ri = Number(e.target.value); pinta(); } };
    pinta();
  } else {
    let rn = null, re = 0;
    const R = {c, rel}, pinta = () => { cuerpo.innerHTML = relHTML(R, s, 0, re, rn) || '<p class="tiny muted">Este relevo no tiene postas publicadas para comparar.</p>'; };
    cuerpo.onchange = e => { if (e.target.matches('[data-rel-eq]')) { re = Number(e.target.value); rn = null; pinta(); } else if (e.target.matches('[data-rel-nad]')) { rn = Number(e.target.value); pinta(); } };
    pinta();
  }
  const pos = card.querySelector('details.dir-mas'); if (pos) pos.insertAdjacentElement('beforebegin', det); else card.appendChild(det);
}
async function carBotonesDetalle(host, comp) {
  const c = await carCompletaComp(host, comp); if (!c) return;
  const ok = carDisponibles(c);
  host.querySelectorAll('details[data-pid]').forEach(det => {
    if (det.querySelector('[data-car-abrir]')) return;
    const m = /^(.*)\|(\d+)$/.exec(det.dataset.carClave || ''); if (!m || !ok.has(det.dataset.carClave)) return;   // «sesión|nº» (data-pid es el id de la prueba en la federación, no sirve)
    const abrir = ev => { ev.preventDefault(); ev.stopPropagation(); carAbrirPrueba(c, Number(m[2]), m[1]); };
    carPildora(det, abrir);
  });
}

/* Ficha del nadador: botones «Ver la carrera completa» de las competiciones guardadas en que nadó esa prueba (ev vacío = cualquiera, la última) */
async function carPintarFicha(host, s, ev) {
  const lista = carLista(await carIndice()); if (!lista.length || !host.isConnected) return;
  const out = [];
  for (const x of lista) {
    const c = await carCompeticion(x[0]); if (!c) continue;
    carPruebas(c).filter(q => (!ev || q.p.nombre === ev) && q.todos.some(n => n.rfen === String(s.id))).forEach(q => out.push({c, q}));
  }
  if (!host.isConnected || !out.length) return;
  const mostrar = ev ? out : out.slice(0, 1);
  host.insertAdjacentHTML('beforeend', `<div class="car-acc">${mostrar.map((o, i) => `<button class="btn ghost" data-car-ver="${i}">Ver la carrera completa: ${esc(o.q.p.nombre)} · ${esc(dfmt(o.c.fecha))}</button>`).join('')}</div>`);
  host.querySelectorAll('[data-car-ver]').forEach(b => b.onclick = () => carAbrirCarrera(mostrar[+b.dataset.carVer], s));
}
/* Ventana con la carrera completa (foto finish, repetición, series) de {c, q} con el nadador s destacado */
function carAbrirCarrera(o, s) {
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.2rem;font-weight:900">${esc(o.q.titulo)}</h1><p class="muted small" style="margin:2px 0 10px">${esc(o.c.titulo)} · ${esc(dfmt(o.c.fecha))}</p><div data-car-host></div>`;
    abrirModal(); carPintar(box.querySelector('[data-car-host]'), o.c, {num: o.q.p.num, sesion: o.q.p.sesion, destacar: String(s.id)});
  });
}
/* Todas las carreras individuales del nadador en las competiciones guardadas, la más reciente primero: [{c, q, yo}] */
async function carListaCarreras(s) {
  const out = [];
  for (const x of carLista(await carIndice())) { const c = await carCompeticion(x[0]); if (!c) continue;
    carPruebas(c).forEach(q => { const yo = q.todos.find(n => n.rfen === String(s.id)); if (yo) out.push({c, q, yo}); }); }
  return out.sort((a, b) => String(b.c.fecha).localeCompare(String(a.c.fecha)) || (b.q.p.num - a.q.p.num));
}

/* ── Comparar los parciales de un nadador con los de otro de la misma prueba ──
   Solo lo positivo: se destaca lo que hace bien, y lo que no se dice como «tramo en el que ganar tiempo». */
const carSg = d => `${d < 0 ? '−' : d > 0 ? '+' : ''}${secs(d)}`;
function carSp(n) { return n.acu.map((v, i) => v - (i ? n.acu[i - 1] : 0)); }
/* Análisis de «yo» frente a «rival»: frases positivas y neutras (cs). ya = nombre corto del rival */
function carAnalisis(yo, rv, nombreRv, ev = '') {
  const a = carSp(yo), b = carSp(rv), d = a.map((v, i) => v - b[i]), paso = yo.dist / a.length, L = [];
  const tr = i => `${i * paso}–${(i + 1) * paso} m${typeof gEstiloTramo === 'function' && gEstiloTramo(ev, i, paso) ? ', ' + gEstiloTramo(ev, i, paso).toLowerCase() : ''}`;
  const T = yo.t - rv.t;
  L.push(T <= 0 ? `Termina ${tDif(T)} por delante de ${nombreRv}.` : `Termina a ${tDif(T)} de ${nombreRv}.`);
  const mejor = d.indexOf(Math.min(...d));
  L.push(d[mejor] <= 0 ? `Su mejor tramo frente a ${nombreRv}: de ${tr(mejor)} (${carSg(d[mejor])} s).` : `Su tramo más cercano a ${nombreRv}: de ${tr(mejor)} (${carSg(d[mejor])} s).`);
  const n = d.length, peor = d.indexOf(Math.max(...d));
  if (n > 2 && peor !== mejor && d[peor] > 0) L.push(`Donde más tiempo se fue: de ${tr(peor)} (${carSg(d[peor])} s).`);
  if (n > 2 && d[n - 1] < d[n - 2]) L.push(`Recorta ${((d[n - 2] - d[n - 1]) / 100).toFixed(2).replace('.', ',')} s en el último tramo: buen final.`);
  else if (n > 2 && d[n - 1] <= d[n - 2] + 30) L.push('Mantiene el ritmo hasta el final.');
  if (d[0] <= 0 && n > 1) L.push(`Sale más rápido que ${nombreRv} (${carSg(d[0])} s en los primeros ${paso} m).`);
  else if (d[0] > 0 && n > 1 && d.slice(1).some(x => x < d[0])) L.push(`Sale con calma y se va acercando: el primer tramo es donde más margen tiene.`);
  return L;
}
/* Destacados entre todos los nadadores con los mismos parciales: [{titulo, det, n}] */
function carDestacados(todos) {
  const g = todos.filter(x => x.acu.length === todos[0].acu.length && x.acu.length > 1); if (g.length < 3) return [];
  const mn = (f, tit, det) => { let b = g[0], v = f(g[0]); g.forEach(x => { const q = f(x); if (q < v) { v = q; b = x; } }); return {titulo: tit, det: det(v), n: b}; };
  const sp = x => carSp(x), paso = g[0].dist / g[0].acu.length;
  return [mn(x => sp(x)[0], 'Mejor salida', v => `${fmt(v)} en los primeros ${paso} m`),
    mn(x => sp(x)[sp(x).length - 1], 'Mejor final', v => `${fmt(v)} en el último tramo`),
    mn(x => Math.max(...sp(x)) - Math.min(...sp(x)), 'Más regular', v => `solo ${(v / 100).toFixed(1).replace('.', ',')} s entre su mejor y su peor tramo`)];
}
function carCompararHTML(q, yoRf, rivalIdx, op = {}) {
  const yo = q.todos.find(n => n.rfen === String(yoRf)); if (!yo) return '';
  const riv = q.todos.filter(n => n !== yo && n.acu.length === yo.acu.length).sort((a, b) => a.t - b.t); if (!riv.length) return '';
  const R = rivalIdx == null && op.def && riv.includes(op.def) ? op.def : riv[Math.min(rivalIdx || 0, riv.length - 1)], nom = n => n.n.split(' ')[0] || n.n, a = carSp(yo), b = carSp(R), paso = yo.dist / a.length;
  const ev = q.ev || (q.p && q.p.nombre) || '', mx = Math.max(60, ...a.map((v, i) => Math.abs(v - b[i])));
  const filas = a.map((v, i) => { const d = v - b[i], w = Math.abs(d) / mx * 50, est = typeof gEstiloTramo === 'function' ? gEstiloTramo(ev, i, paso) : null;
    return `<div class="cc-f"><span class="cc-m">${(i + 1) * paso} m${est ? `<small class="cc-est">${esc(est)}</small>` : ''}</span><span>${fmt(v)}</span><span>${fmt(b[i])}</span>
      <span class="cc-d"><span class="cc-bar"><span class="cc-i ${d <= 0 ? 'ok' : 'lento'}" style="width:${w}%;${d <= 0 ? 'right' : 'left'}:50%"></span></span><b class="${d <= 0 ? 'ok' : 'lento'}">${carSg(d)}</b></span></div>`; }).join('');
  const dest = op.sinDest ? [] : carDestacados(q.todos);
  const todos = typeof gConstancia === 'function' && riv.length > 1 ? gConstancia([yo, R, ...riv.filter(n => n !== R).slice(0, 8)].map((n, j) => ({k: j, nombre: n.n, sp: carSp(n), col: n === yo ? 'var(--p-yo)' : n === R ? 'var(--p-otro)' : 'var(--s' + (j % 8 + 3) + ')', on: n === yo || n === R, etq: n === yo || n === R})), '', paso, null, ev)
    + '<p class="tiny muted" style="margin:4px 0 0">Destacados, los dos que se comparan; el resto, los más rápidos de la prueba. Más bajo = tramo más rápido. Toca un punto para ver su tiempo.</p>' : '';
  /* Orden pensado para no perderse: primero la frase de la carrera y el gráfico de los dos; la tabla y lo demás, plegado */
  return `<div class="cc"><label class="tiny muted" for="cc-sel">Comparar con</label>
${ccSelectHTML(riv, R, op.attr || 'data-cc-sel', yo)}
    <h4 class="cc-t">Análisis de la carrera</h4>${carAnalisis(yo, R, nom(R), ev).map(t => `<p class="cc-p">${tColorear(esc(t))}</p>`).join('')}
    ${carTresGraficas(yo, R, a, b, paso, nom, ev)}
    <details class="dir-mas cc-mas"><summary>Tabla tramo a tramo</summary><div class="cc-datos">
      <div class="cc-f cc-h"><span>Parcial</span><span>${esc(nom(yo))}</span><span>${esc(nom(R))}</span><span>Diferencia</span></div>${filas}</div></details>
    ${todos ? `<details class="dir-mas cc-mas" open><summary>Todos los nadadores, tramo a tramo</summary>${todos}</details>` : ''}
    ${dest.length ? `<details class="dir-mas cc-mas"><summary>Destacados de la prueba</summary>${dest.map(d => `<div class="cc-dest${d.n === yo ? ' yo' : ''}"><span><b>${esc(d.titulo)}</b><small>${esc(d.det)}</small></span><b>${esc(d.n.n)}</b></div>`).join('')}</details>` : ''}</div>`;
}
/* Comparación por TIEMPO FINAL (pruebas sin parciales publicados, como las de 50 m): con quién nada, diferencia, puestos y barras de todos */
function carCompararFinalHTML(q, yoRf, rivalIdx) {
  const yo = q.todos.find(n => n.rfen === String(yoRf)); if (!yo) return '';
  const riv = q.todos.filter(n => n !== yo).sort((a, b) => a.t - b.t); if (!riv.length) return '';
  // por defecto, el rival que llegó justo por delante (o, si fue el primero, el que le siguió)
  const delante = riv.filter(n => n.t <= yo.t), def = rivalIdx == null ? (delante.length ? delante[delante.length - 1] : riv[0]) : riv[Math.min(rivalIdx, riv.length - 1)];
  const R = def, nom = n => (n.n || '').split(' ')[0] || n.n, T = yo.t - R.t, orden = q.todos.slice().sort((a, b) => a.t - b.t), pos = n => orden.indexOf(n) + 1;
  const frase = T < 0 ? `${nom(yo)} termina ${difH(T)} por delante de ${esc(nom(R))}.` : T > 0 ? `${nom(yo)} termina a ${difH(T)} de ${esc(nom(R))}.` : `${nom(yo)} y ${esc(nom(R))} empatan.`;
  const mismaSerie = yo.serie && R.serie === yo.serie;
  const donde = mismaSerie ? `Nadaron en la misma serie (${yo.serie}), calles ${yo.calle} y ${R.calle}.` : `${nom(yo)} nadó en la serie ${yo.serie || '?'} (calle ${yo.calle || '?'}) y ${esc(nom(R))} en la serie ${R.serie || '?'} (calle ${R.calle || '?'}).`;
  const top = orden.slice(0, 8), lista = [...top, ...[yo, R].filter(n => !top.includes(n))], mn = orden[0].t, mx = Math.max(...lista.map(n => n.t));
  const barras = lista.map(n => `<div class="cf-f${n === yo ? ' yo' : n === R ? ' rv' : ''}"><span class="cf-p">${pos(n)}º</span><span class="cf-n">${esc(n.n)}<small>${esc(n.club)}</small></span>
      <span class="cf-b"><i style="width:${Math.max(8, 100 - (n.t - mn) / Math.max(1, mx - mn) * 60)}%"></i></span><b>${fmt(n.t)}</b></div>`).join('');
  return `<div class="cc"><label class="tiny muted" for="cc-sel">Comparar con</label>${ccSelectHTML(riv, R, 'data-cc-sel', yo)}
    <div class="cc-datos cc-final"><div class="cc-f cc-h"><span>Tiempo final</span><span>${esc(nom(yo))}</span><span>${esc(nom(R))}</span><span>Diferencia</span></div>
    <div class="cc-f"><span class="cc-m">Final</span><span>${fmt(yo.t)}</span><span>${fmt(R.t)}</span><span class="cc-d"><b class="${T <= 0 ? 'ok' : 'lento'}">${carSg(T)}</b></span></div>
    <div class="cc-f"><span class="cc-m">Puesto</span><span>${pos(yo)}º de ${orden.length}</span><span>${pos(R)}º de ${orden.length}</span><span></span></div></div>
    <p class="cc-p cc-frase">${frase}</p><p class="cc-p">${donde}</p>
    <h4 class="cc-t">Todos los nadadores, por tiempo</h4><div class="cf">${barras}</div>
    <p class="tiny muted" style="margin:6px 0 0">En esta prueba la federación no publica tiempos por tramo, así que se compara el tiempo final. En amarillo, él o ella; en azul, con quien se compara.</p></div>`;
}
/* Ficha del nadador: tarjeta «Comparar sus parciales con otros nadadores» de las competiciones guardadas (ev = prueba) */
async function carCompararFicha(host, s, ev, comp, dentro, t) {      // t: el tiempo de la carrera por la que empezar (eliminatoria o final)
  if (typeof fmt !== 'function') return;
  const lista = carLista(await carIndice()), vivas = (typeof DIR !== 'undefined' && DIR && DIR.competiciones) || [];
  vivas.forEach(v => { if (!lista.some(x => String(x[0]) === String(v.id))) lista.push([String(v.id), v.titulo || '', v.desde || '']); });   // la del directo (hoy) aún no está guardada
  lista.sort((a, b) => String(b[2]).localeCompare(String(a[2])));
  if (!lista.length || !host.isConnected) return;
  const out = [];
  for (const x of lista) { const v = vivas.find(y => String(y.id) === String(x[0])), c = v ? await carCompletaComp(host, v) : await carCompeticion(x[0]); if (!c) continue;
    carPruebas(c).filter(q => q.p.nombre === ev && q.todos.some(n => n.rfen === String(s.id))).forEach(q => out.push({c, q, fin: !q.todos.some(n => n.rfen === String(s.id) && n.acu.length > 1)})); }
  if (dentro && comp) { const q = out.filter(x => String(x.c.id) === String(comp)); out.length = 0; out.push(...q); }   // en «Su última carrera»: solo la carrera elegida
  if (!host.isConnected || !out.length) return;
  let ci = Math.max(0, comp ? out.findIndex(x => String(x.c.id) === String(comp)) : 0), ri = null; const suyo = o => (o.q.todos.find(n => n.rfen === String(s.id)) || {}).t;
  if (t) ci = Math.max(0, out.findIndex(o => suyo(o) === t));
  const caja = document.createElement('details'); caja.className = dentro ? 'dir-mas cc-det' : 'card cc-det'; caja.setAttribute('data-cc-card', ''); if (!dentro) caja.style.margin = '0 0 12px';
  caja.open = true;   // siempre abierto: lo primero que se ve es la frase de la carrera y el gráfico; el resto va plegado dentro
  caja.innerHTML = '<summary>Comparar con otros nadadores ›</summary><div data-cc-in></div>';
  const pinta = () => { const o = out[ci];
    caja.querySelector('[data-cc-in]').innerHTML = `${out.length > 1 ? `<div class="chips sub">${out.map((x, i) => `<button type="button" class="chip${i === ci ? ' on' : ''}" data-cc-c="${i}">${esc(dfmt(x.c.fecha).slice(0, 5))}</button>`).join('')}</div>` : ''}
      <p class="tiny muted" style="margin:4px 0 8px">${esc(o.c.titulo)} · ${esc(o.q.titulo)}</p>${o.fin ? carCompararFinalHTML(o.q, s.id, ri) : carCompararHTML(o.q, s.id, ri)}`; };
  caja.onchange = e => { if (e.target.matches('[data-cc-sel]')) { ri = Number(e.target.value); pinta(); } };
  caja.onclick = e => { const b = e.target.closest('[data-cc-c]'); if (b) { ci = Number(b.dataset.ccC); ri = null; pinta(); } };
  pinta();
  const previa = dentro ? host.querySelector('[data-cc-card]') : (host.nextElementSibling && host.nextElementSibling.matches('[data-cc-card]') ? host.nextElementSibling : null); if (previa) previa.remove();
  if (dentro) host.appendChild(caja); else host.insertAdjacentElement('afterend', caja);
}

/* Resumen del nadador: la comparación en una prueba (todas sus carreras guardadas de esa prueba) y el paso a la carrera completa. Devuelve si hay algo que enseñar */
async function carCompararPrueba(host, s, ev, t) {
  await carCompararFicha(host, s, ev, null, true, t);
  if (!host.querySelector('[data-cc-card]')) return false;
  const L = (await carListaCarreras(s)).filter(x => x.q.p.nombre === ev), o = L.find(x => x.yo.t === t) || L[0];
  if (o) host.dataset.t = o.yo.t;      // de qué carrera es: si es la misma que ya se enseña arriba, su gráfica no se repite
  if (o) { host.insertAdjacentHTML('beforeend', `<div class="car-acc"><button type="button" class="btn ghost" data-ult-ver>Ver la carrera completa: ${esc(dfmt(o.c.fecha))}</button></div>`); host.querySelector('[data-ult-ver]').onclick = () => carAbrirCarrera(o, s); }
  return true;
}

/* ── Relevos: comparar la posta de un nadador con la de otros equipos ──
   carreras/<id>.json guarda `relevos`: [{num, nombre, sexo, cat, fecha, sesion, equipos: [[club, t, puesto, acumulados, [[nombre, año, licencia, tiempo de su posta]], estado, categoría, serie]]}] */
const relOk = e => { const r = e[4] || []; return r.length === 4 && r.every(x => x[3] > 0) && e[1] > 0 && Math.abs(r.reduce((a, x) => a + x[3], 0) - e[1]) <= 30; };
const relPaso = nombre => parseInt(String(nombre).replace(/^\d+x/, ''), 10) || 0;
/* Análisis positivo de su posta frente a la del rival (a, b: equipos válidos; k: posición 0-3 del nadador) */
function relAnalisis(a, b, k, nom) {
  const ya = a[4][k], yb = b[4][k], d = ya[3] - yb[3], L = [], mejorEq = a[4].reduce((m, x, i) => x[3] < a[4][m][3] ? i : m, 0);
  const nm = x => (x || '').split(' ')[0];
  L.push(d <= 0 ? `Su ${k + 1}ª posta es ${tDif(d)} más rápida que la de ${nm(yb[0])}.` : `Su ${k + 1}ª posta queda a ${tDif(d)} de la de ${nm(yb[0])}.`);
  if (mejorEq === k) L.push('Es la posta más rápida de su equipo.');
  else if (k > 0 && a[4][k][3] <= a[4][0][3]) L.push('Nada su posta más rápido que la salida de su equipo.');
  const T = a[1] - b[1];
  L.push(T <= 0 ? 'Su equipo termina por delante.' : `Su equipo termina a ${tDif(T)} del equipo con el que se compara.`);
  return L;
}
function relDestacados(eqs) {
  const v = eqs.filter(relOk); if (v.length < 3) return [];
  const mejor = (f, tit, det) => { let b = null, x0 = Infinity; v.forEach(e => e[4].forEach((r, i) => { const q = f(r, i, e); if (q !== null && q < x0) { x0 = q; b = [r, e]; } })); return b && {titulo: tit, det: det(x0), n: carNombre(b[0][0]), club: carClubCorto(b[1][0])}; };
  const out = [mejor((r, i) => i === 0 ? r[3] : null, 'Mejor salida (1ª posta)', x => fmt(x)), mejor((r, i) => i > 0 ? r[3] : null, 'Posta lanzada más rápida', x => fmt(x))];
  let reg = null, rv = Infinity; v.forEach(e => { const t = e[4].map(r => r[3]), q = Math.max(...t) - Math.min(...t); if (q < rv) { rv = q; reg = e; } });
  if (reg) out.push({titulo: 'Equipo más regular', det: `solo ${tNum(rv / 100, 1)} s entre su mejor y su peor posta`, n: carClubCorto(reg[0]), club: ''});
  return out.filter(Boolean);
}

/* Prueba individual de una posta: «4x50 Libre» → «50 Libre»; en estilos, la posta k nada espalda, braza, mariposa y libre */
function relPruebaIndiv(nombre, k) {
  const m = /^\d+x(\d+) (\S+)/.exec(nombre || ''); if (!m) return '';
  const est = m[2] === 'Estilos' ? ['Espalda', 'Braza', 'Mariposa', 'Libre'][k] : m[2];
  return est ? `${m[1]} ${est}` : '';
}
/* Mejor marca individual (cs) de un nadador del club en esa prueba y piscina, hasta la fecha del relevo (si no hay, la mejor de todas).
   Sin primeras postas (x[11]): quien abre se compararía consigo mismo */
function relMarcaIndiv(rfen, prueba, piscina, fecha) {
  const sw = typeof SW !== 'undefined' && SW[String(rfen)], e = sw && (sw.ev || []).find(x => x.e === prueba); if (!e) return null;
  const f = (e.h || []).filter(x => !x[8] && !x[11] && x[1] > 0 && (!piscina || x[2] === piscina)), antes = f.filter(x => !fecha || x[0] <= fecha), L = antes.length ? antes : f;
  return L.length ? Math.min(...L.map(x => x[1])) : null;
}
/* Posición (1 = la mejor) de cada posta entre los equipos válidos de la prueba, y la mejor de cada posición */
function relRankings(eqs, k) {
  const v = eqs.filter(relOk).map(e => e[4][k][3]).sort((a, b) => a - b);
  return {v, mejor: v[0], n: v.length, pos: t => v.filter(x => x < t).length + 1};
}
const relSg = d => `${d < 0 ? '−' : d > 0 ? '+' : ''}${secs(d)}`;
const relEtqPosta = (R, i) => /estilos/i.test(R.rel.nombre || '') && i < 4 ? ['Espalda', 'Braza', 'Mariposa', 'Libre'][i] : `${i + 1}ª`;
function relHTML(R, s, ei, rival, rn) {
  const eqs = R.rel.equipos, paso = relPaso(R.rel.nombre), mio = eqs.find(e => relOk(e) && e[4].some(r => String(r[2]) === String(s.id))) || eqs.find(e => (e[4] || []).some(r => String(r[2]) === String(s.id)));
  if (!mio) return '';
  const k0 = Math.max(0, mio[4].findIndex(r => String(r[2]) === String(s.id)));
  const k = Number.isInteger(R.kSel) && R.kSel >= 0 && R.kSel < mio[4].length ? R.kSel : k0, sK = k === k0 ? s : {id: '@yo'};   // k: qué posta de su equipo se compara (se elige abajo)
  const otros = eqs.filter(e => e !== mio && relOk(e)).sort((a, b) => a[1] - b[1]);
  const cab = `<p class="tiny muted" style="margin:4px 0 8px">${esc(R.c.titulo)} · ${esc(R.rel.nombre)} ${R.rel.sexo === 'F' ? 'chicas' : R.rel.sexo === 'M' ? 'chicos' : 'mixto'}${R.rel.cat ? ' ' + esc(R.rel.cat.toLowerCase()) : ''}</p>
    <div class="cc-f cc-h" style="grid-template-columns:1fr auto"><span>Su equipo · ${esc(carClubCorto(mio[0]))}</span><span>${mio[2] ? mio[2] + 'º · ' : ''}${fmt(mio[1])}</span></div>`;
  if (!relOk(mio) || !otros.length) return cab + `<p class="tiny muted" style="margin-top:8px">${relOk(mio) ? 'No hay otros equipos con las postas publicadas para comparar.' : 'La federación no publica bien las postas de este equipo.'}</p>`;
  const T = otros[Math.min(rival, otros.length - 1)], nom = r => carNombre(r[0]);
  const mx = Math.max(60, ...mio[4].map((r, i) => Math.abs(r[3] - T[4][i][3])));
  const filas = mio[4].map((r, i) => { const d = r[3] - T[4][i][3], w = Math.abs(d) / mx * 50, yo = i === k;
    return `<div class="cc-f${yo ? ' cc-yo' : ''}"><span class="cc-m">${relEtqPosta(R, i)}</span><span>${esc(nom(r))}<br><b>${fmt(r[3])}</b></span><span>${esc(nom(T[4][i]))}<br><b>${fmt(T[4][i][3])}</b></span>
      <span class="cc-d"><span class="cc-bar"><span class="cc-i ${d <= 0 ? 'ok' : 'lento'}" style="width:${w}%;${d <= 0 ? 'right' : 'left'}:50%"></span></span><b class="${d < 0 ? 'ok' : d > 0 ? 'lento' : ''}">${carSg(d)}</b></span></div>`; }).join('');
  const lineas = typeof gConstancia === 'function' ? [mio, T, ...otros.filter(e => e !== T).slice(0, 7)].map((e, j) => ({k: j, nombre: carClubCorto(e[0]), sp: e[4].map(r => r[3]), nads: e[4].map(r => carNombre(r[0])), col: e === mio ? 'var(--hl)' : e === T ? 'var(--s2)' : 'var(--s' + (j % 8 + 3) + ')', on: e === mio || e === T, etq: e === mio || e === T})) : [];
  const dest = relDestacados(eqs);
  return cab + `<label class="tiny muted" for="cc-rel-eq" style="display:block;margin-top:8px">Comparar con</label>
    <select id="cc-rel-eq" data-rel-eq>${otros.map((e, i) => `<option value="${i}"${e === T ? ' selected' : ''}>${e[2] ? e[2] + 'º · ' : ''}${esc(carClubCorto(e[0]))} · ${fmt(e[1])}</option>`).join('')}</select>
    <div class="cc-f cc-h"><span>Posta</span><span>${esc(carClubCorto(mio[0]))}</span><span>${esc(carClubCorto(T[0]))}</span><span>Diferencia</span></div>${filas}
    ${lineas.length > 1 ? `<h4 class="cc-t">Todos los equipos, posta a posta</h4>${gConstancia(lineas, '', paso || 50).replace(/(\d+) m<\/text>/g, (m, x) => `${Math.round(x / (paso || 50))}ª</text>`)}<p class="tiny muted" style="margin:4px 0 0">En amarillo, su equipo; destacado, el equipo con el que se compara. Más bajo = posta más rápida. Toca un punto para ver su tiempo.</p>` : ''}
    ${relGraficaTramos(R, mio, T)}
    ${relNadadores(R, mio, s, k)}
    ${relPorEstilo(R, mio, T)}
    ${relSelPosta(R, mio, k)}
    ${relParciales(R, mio, k, sK, T, rn) || `${relContraNadador(R, mio, k, sK, T, rn)}
    <h4 class="cc-t">Análisis del relevo</h4>${relAnalisis(mio, T, k, '').map(t => `<p class="cc-p">${tColorear(esc(t))}</p>`).join('')}`}
    ${dest.length ? `<h4 class="cc-t">Destacados de la prueba</h4>${dest.map(d => `<div class="cc-dest"><span><b>${esc(d.titulo)}</b><small>${esc(d.det)}</small></span><b>${esc(d.n)}${d.club ? ' · ' + esc(d.club) : ''}</b></div>`).join('')}` : ''}`;
}
/* Ficha del nadador (pestaña Resultados): tarjeta con los relevos que ha nadado */
async function carRelevosFicha(app, s) {
  if (typeof fmt !== 'function' || app.querySelector('[data-rel-card]')) return;
  const lista = carLista(await carIndice()), out = [];
  for (const x of lista) { const c = await carCompeticion(x[0]); if (!c || !c.relevos) continue;
    c.relevos.forEach(rel => { if (rel.equipos.some(e => (e[4] || []).some(r => String(r[2]) === String(s.id)))) out.push({c, rel}); }); }
  const sec = app.querySelector('section'); if (!out.length || !sec || !sec.isConnected || sec.querySelector('[data-rel-card]')) return;
  let ci = 0, ri = 0, rn = null;
  const caja = document.createElement('div'); caja.className = 'card'; caja.setAttribute('data-rel-card', ''); caja.style.marginTop = '12px';
  const pinta = () => { caja.innerHTML = `<h3>${ico('balanza')}Sus relevos</h3>${out.length > 1 ? `<div class="chips sub">${out.map((x, i) => `<button type="button" class="chip${i === ci ? ' on' : ''}" data-rel-c="${i}">${esc(x.rel.nombre)} · ${esc(dfmt(x.c.fecha).slice(0, 5))}</button>`).join('')}</div>` : ''}${relHTML(out[ci], s, ci, ri, rn)}`; };
  caja.onchange = e => { if (e.target.matches('[data-rel-eq]')) { ri = Number(e.target.value); rn = null; pinta(); } else if (e.target.matches('[data-rel-nad]')) { rn = Number(e.target.value); pinta(); } };
  caja.onclick = e => { const b = e.target.closest('[data-rel-c]'); if (b) { ci = Number(b.dataset.relC); ri = 0; rn = null; pinta(); } };
  pinta(); sec.appendChild(caja);
}

/* Su equipo, nadador a nadador: su posta, su puesto entre todas las de esa posición y su marca individual en esa distancia y estilo */
function relNadadores(R, mio, s, kSel) {
  const eqs = R.rel.equipos, pool = R.c.piscina || '', fila = (r, i) => {
    const rk = relRankings(eqs, i), pu = rk.pos(r[3]), pr = relPruebaIndiv(R.rel.nombre, i), mi = r[2] && r[2] !== '?' ? relMarcaIndiv(r[2], pr, pool, R.c.fecha) : null;
    const lanz = i > 0, dif = mi ? r[3] - mi : null;
    const ind = mi ? `<small>${esc(pr)}: ${fmt(mi)} · ${dif <= 0 ? `${difH(dif)}: más rápido que su marca` : `${difH(dif)} de su marca${lanz ? ' (sale lanzado)' : ''}`}</small>` : '';
    return `<div class="cc-f cc-n${i === kSel ? ' cc-yo' : ''}"><span class="cc-m">${i + 1}ª</span><span>${esc(carNombre(r[0]))}${ind}</span><b>${fmt(r[3])}</b>
      <span class="cc-pu">${pu}º de ${rk.n}<small>${pu === 1 ? 'la mejor' : `mejor: ${fmt(rk.mejor)}`}</small></span></div>`; };
  return `<h4 class="cc-t">Su equipo, nadador a nadador</h4><div class="cc-f cc-h cc-n"><span>Posta</span><span>Nadador</span><span>Tiempo</span><span>Entre todos</span></div>${mio[4].map(fila).join('')}
    <p class="tiny muted" style="margin:4px 0 0">«Entre todos» = su puesto entre las postas de esa misma posición de todos los equipos de la prueba. La marca individual es su mejor en esa distancia y estilo hasta ese día.</p>`;
}
/* Qué nadador de su equipo se compara con los de otros equipos (en estilos, solo con los de su mismo estilo) */
const REL_REG = [];
function relSelPosta(R, mio, k) {
  let id = REL_REG.indexOf(R); if (id < 0) id = REL_REG.push(R) - 1;
  const est = /estilos/i.test(R.rel.nombre || '');
  return `<h4 class="cc-t">Compara a cada nadador del relevo</h4><label class="tiny muted" for="cc-rel-pos" style="display:block">${est ? 'Elige la posta: se compara con los nadadores de todos los equipos que nadaron ese mismo estilo' : 'Elige la posta que quieres comparar'}</label>
    <select id="cc-rel-pos" data-rel-pos="${id}">${mio[4].map((r, i) => `<option value="${i}"${i === k ? ' selected' : ''}>${relEtqPosta(R, i)} · ${esc(carNombre(r[0]))} · ${fmt(r[3])}</option>`).join('')}</select>`;
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('change', e => {
  const sel = e.target.closest && e.target.closest('[data-rel-pos]'); if (!sel) return;
  const R = REL_REG[Number(sel.dataset.relPos)]; if (!R) return;
  R.kSel = Number(sel.value);
  const eq = (sel.closest('[data-rel-host], [data-rel-in], [data-rel-card], .box, body') || document).querySelector('[data-rel-eq]');
  if (eq) eq.dispatchEvent(new Event('change', {bubbles: true}));      // vuelve a pintar con la misma lógica de cada pantalla
});
/* Relevo de estilos: quién fue más rápido en cada estilo (espalda, braza, mariposa, libre) entre todos los equipos de la prueba, y dónde queda la posta de su equipo */
function relPorEstilo(R, mio, T) {
  if (!/estilos/i.test(R.rel.nombre || '')) return '';
  const eqs = R.rel.equipos.filter(relOk); if (eqs.length < 2 || !eqs.includes(mio)) return '';
  const est = ['Espalda', 'Braza', 'Mariposa', 'Libre'], dist = relPaso(R.rel.nombre);
  const bloques = est.map((nom, i) => {
    const top = eqs.map(e => ({r: e[4][i], e})).filter(x => x.r).sort((a, b) => a.r[3] - b.r[3]), mi = top.findIndex(x => x.e === mio), mostrar = top.slice(0, 3);
    if (mi > 2) mostrar.push(top[mi]);
    const ti = T && T !== mio ? top.findIndex(x => x.e === T) : -1; if (ti > 2) mostrar.push(top[ti]);
    const fila = x => { const k = top.indexOf(x), yo = x.e === mio, rv = x.e === T && !yo;
      return `<div class="cc-f cc-n${yo ? ' cc-yo' : rv ? ' cc-rv' : ''}"><span class="cc-m">${k + 1}º</span><span>${esc(carNombre(x.r[0]))}<small>${esc(carClubCorto(x.e[0]))}</small></span><b>${fmt(x.r[3])}</b><span class="cc-pu">${k === 0 ? 'el más rápido' : difH(x.r[3] - top[0].r[3])}</span></div>`; };
    return `<h5 class="tiny" style="margin:8px 0 2px"><b>${nom}</b> · ${dist} m${i === 0 ? ' (sale desde el poyete)' : ' (sale lanzado)'}</h5>${mostrar.map(fila).join('')}`;
  }).join('');
  return `<h4 class="cc-t">Los más rápidos en cada estilo</h4><p class="tiny muted" style="margin:0 0 4px">Cada estilo, de todos los equipos: los tres más rápidos, su equipo y el equipo con el que se compara.</p>${bloques}`;
}
/* Su posta contra cualquier nadador de cualquier equipo de la prueba: fortalezas y qué mejorar */
function relContraNadador(R, mio, k, s, T, rn) {
  const eqs = R.rel.equipos.filter(e => e !== mio && relOk(e)), todos = [];
  const est = /estilos/i.test(R.rel.nombre || '');
  eqs.forEach(e => e[4].forEach((r, i) => { if (!est || i === k) todos.push({r, i, e}); }));
  todos.sort((a, b) => a.i - b.i || a.r[3] - b.r[3]);
  if (!todos.length) return '';
  const def = todos.findIndex(x => x.e === T && x.i === k), idx = rn == null || rn < 0 || rn >= todos.length ? Math.max(0, def) : rn, X = todos[idx], yo = mio[4][k], d = yo[3] - X.r[3];
  const nm = x => carNombre(x[0]), mismaPos = X.i === k;
  const frases = [d <= 0 ? `Su posta (${fmt(yo[3])}) es ${tDif(d)} más rápida que la de ${nm(X.r)}.` : `Su posta (${fmt(yo[3])}) queda a ${tDif(d)} de la de ${nm(X.r)} (${fmt(X.r[3])}).`];
  if (!mismaPos) frases.push(`Ojo: ${nm(X.r)} nada la ${X.i + 1}ª posta${X.i === 0 || k === 0 ? ' y la 1ª sale desde el poyete, no lanzada' : ''}; la comparación es orientativa.`);
  return `<h4 class="cc-t">Su posta frente a cualquier nadador</h4>
    <select data-rel-nad aria-label="Comparar su posta con este nadador">${todos.map((x, i) => `<option value="${i}"${i === idx ? ' selected' : ''}>${x.i + 1}ª · ${esc(carNombre(x.r[0]))} · ${esc(carClubCorto(x.e[0]))} · ${fmt(x.r[3])}</option>`).join('')}</select>
    <div class="cc-f cc-h cc-n"><span></span><span>${esc(carNombre(yo[0]))}</span><span>${esc(nm(X.r))}</span><span>Diferencia</span></div>
    <div class="cc-f cc-n cc-yo"><span class="cc-m">${k + 1}ª / ${X.i + 1}ª</span><b>${fmt(yo[3])}</b><b>${fmt(X.r[3])}</b><b class="${d < 0 ? 'ok' : d > 0 ? 'lento' : ''}">${relSg(d)}</b></div>
    ${frases.map(t => `<p class="cc-p">${tColorear(esc(t))}</p>`).join('')}`;
}

/* Parciales de las postas: cada posta de 100 m o más trae su tiempo cada 50 m (o 25). Devuelve '' si no hay para su posta.
   Compara a su nadador con otro cualquiera de la prueba, tramo a tramo, igual que en las carreras individuales. */
function relPostasConTramos(R) {
  const dist = relPaso(R.rel.nombre), out = [];
  R.rel.equipos.filter(relOk).forEach(e => e[4].forEach((r, i) => { if (Array.isArray(r[4]) && r[4].length > 1 && r[4].every(x => x > 0))
    out.push({n: r[0], club: carClubCorto(e[0]), t: r[3], acu: r[4].reduce((a, x) => a.concat([(a.length ? a[a.length - 1] : 0) + x]), []), dist, rfen: String(r[2] || ''), puesto: null, etq: `${relEtqPosta(R, i)} · `, i, e}); }));
  return out;
}
function relParciales(R, mio, k, s, T, rn) {
  const est = /estilos/i.test(R.rel.nombre || ''), todos = relPostasConTramos(R).filter(x => !est || x.i === k), yo = todos.find(x => x.e === mio && x.i === k); if (!yo) return '';
  yo.rfen = String(s.id);
  const def = todos.find(x => x.e === T && x.i === k);
  const html = carCompararHTML({todos}, s.id, rn, {attr: 'data-rel-nad', def, sinDest: true});
  const dT = mio[1] - T[1], eq = dT <= 0 ? 'Su equipo termina por delante.' : `Su equipo termina a ${tDif(dT)} del equipo con el que se compara.`;
  const g = html.replace('Todos los nadadores, tramo a tramo', 'Todos los nadadores de la prueba, tramo a tramo')
    .replace('<h4 class="cc-t">Análisis de la carrera</h4>', '<h4 class="cc-t">Análisis del relevo</h4>')
    .replace('<p class="cc-p">Termina ', `<p class="cc-p">Su ${k + 1}ª posta termina `)
    .replace(/<\/div>\s*$/, `<p class="cc-p">${tColorear(esc(eq))}</p></div>`);   // un solo análisis: su posta, sus tramos y su equipo
  return `<h4 class="cc-t">Su posta, tramo a tramo, frente a cualquier nadador</h4>${g}`;
}
/* Los equipos tramo a tramo: los tramos de las 4 postas seguidos (800 m en un 4x200) */
function relGraficaTramos(R, mio, T) {
  if (typeof gConstancia !== 'function') return '';
  const eqs = R.rel.equipos.filter(e => relOk(e) && e[4].every(r => Array.isArray(r[4]) && r[4].length > 1)); if (!eqs.includes(mio)) return '';
  const lap = relPaso(R.rel.nombre) / mio[4][0][4].length;
  const L = eqs.filter(e => e[4].every(r => r[4].length === mio[4][0][4].length));
  const orden = [mio, ...(T && L.includes(T) && T !== mio ? [T] : []), ...L.filter(e => e !== mio && e !== T).sort((a, b) => a[1] - b[1]).slice(0, 7)];
  return `<h4 class="cc-t">Todos los equipos, tramo a tramo</h4>${gConstancia(orden.map((e, j) => ({k: j, nombre: carClubCorto(e[0]), sp: e[4].flatMap(r => r[4]), nads: e[4].flatMap(r => r[4].map(() => carNombre(r[0]))), col: e === mio ? 'var(--hl)' : e === T ? 'var(--s2)' : 'var(--s' + (j % 8 + 3) + ')', on: e === mio || e === T, etq: e === mio || e === T})), '', lap, {n: mio[4][0][4].length, tit: [mio, ...(T && L.includes(T) && T !== mio ? [T] : [])].map(e => ({col: e === mio ? 'var(--hl)' : 'var(--s2)', nom: e[4].map(r => carNombre(r[0]))}))})}
    <p class="tiny muted" style="margin:4px 0 0">Cada punto es un tramo de ${lap} m; se ven las ${mio[4].length} postas seguidas, separadas por rayas y con el nadador de cada una arriba. Más bajo = tramo más rápido. Toca un punto para ver su tiempo.</p>`;
}

/* La gráfica de la comparación: los dos nadadores juntos, tramo a tramo (la del nadador solo ya está en su resumen) */
let CCT_AMPLIADA = false;      // «Ampliar por tramos»: se recuerda al cambiar de rival o de prueba
function carTresGraficas(yo, R, a, b, paso, nom, ev = '') {
  const n = a.length, larga = n >= 8, igual = nom(yo) === nom(R), A = esc(igual ? yo.n : nom(yo)), B = esc(igual ? R.n : nom(R)), W = Math.max(270, Math.min(larga ? 1100 : 720, (typeof innerWidth === 'number' ? innerWidth : 390) - 66));
  const est = i => typeof gEstiloTramo === 'function' ? gEstiloTramo(ev, i, paso) : null, d = a.map((v, i) => v - b[i]), cl = x => x <= 0 ? 'ok' : 'lento', ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
  const T = (x, y, t, c = '', an = 'middle') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${an}" class="${c}">${t}</text>`, tip = i => `data-tip="${esc(`${i * paso}–${(i + 1) * paso} m${est(i) ? ', ' + est(i).toLowerCase() : ''}\n${igual ? yo.n : nom(yo)}: ${fmt(a[i])}\n${igual ? R.n : nom(R)}: ${fmt(b[i])}\nDiferencia: ${tDif(d[i])}`)}"`;
  const cab = `<h4 class="cc-t">${A} y ${B}, tramo a tramo</h4><div class="cct${larga ? ' larga' : ''}${larga && CCT_AMPLIADA ? ' amp' : ''}"><div class="p-ley"><span><i style="--c:var(--p-yo)"></i>${A}</span><span><i style="--c:var(--p-otro)"></i>${B}</span></div>
    ${n > 1 ? `<p class="cct-r">Ritmo medio cada ${paso} m: <b class="yo">${fmt(Math.round(ma))}</b> y <b class="ot">${fmt(Math.round(mb))}</b></p>` : ''}`;
  const pinta = (w, H, c, x = '') => `<svg viewBox="0 0 ${w} ${H}" role="img" aria-label="Tiempo de cada ${paso} m de ${A} y de ${B}" ${x}>${c}</svg>`;
  if (!larga) {
    const s = W / n, y1 = 182, mx = Math.max(...a, ...b), Y = v => y1 - v / mx * 146, bw = Math.min(26, s / 3), junto = s < (mx >= 6000 ? 94 : 70);      // si no caben los dos tiempos uno al lado del otro, uno encima del otro
    const barra = (x, v, c) => `<path d="M${x} ${y1}V${Y(v) + 4}q0 -4 4 -4h${bw - 8}q4 0 4 4V${y1}Z" fill="var(--p-${c})"/>`;
    return `${cab}${pinta(W, 238, `<line x1="0" x2="${W}" y1="${y1}" y2="${y1}" class="eje"/>${a.map((v, i) => { const cx = s * (i + .5), y = Math.min(Y(v), Y(b[i]));
      return `<g ${tip(i)}><rect x="${cx - s / 2}" y="0" width="${s}" height="238" fill="transparent"/>${barra(cx - bw - 1, v, 'yo')}${barra(cx + 1, b[i], 'otro')}
        ${junto ? T(cx, y - 21, fmt(v), 'yo') + T(cx, y - 7, fmt(b[i]), 'ot') : T(cx - 3, Y(v) - 7, fmt(v), 'yo', 'end') + T(cx + 3, Y(b[i]) - 7, fmt(b[i]), 'ot', 'start')}${T(cx, y1 + 17, est(i) && !/\+/.test(est(i)) ? est(i) : (i + 1) * paso + ' m')}${T(cx, y1 + 35, tDif(d[i]), 'dif ' + cl(d[i]))}</g>`; }).join('')}${T(W / 2, 233, 'la diferencia en cada tramo')}`, `style="max-width:${W}px"`)}</div>`;
  }
  /* 8 tramos o más: una línea por nadador. Entera (cabe en la pantalla, con su ritmo medio) o ampliada (se desliza y lleva escritos todos los tiempos) */
  const vs = [...a, ...b], mn = Math.min(...vs), mx = Math.max(...vs), pad = Math.max(40, (mx - mn) * .1), lo = mn - pad, hi = mx + pad, estilos = /Estilos/.test(ev);
  const dib = amp => { const w = amp ? Math.max(W, 58 * n + 20) : W, H = amp ? 262 : 226, x0 = amp ? 32 : 50, x1 = w - (amp ? 32 : 14), y0 = amp ? 30 : 10, y1 = H - (amp ? 66 : 30), X = i => x0 + (amp ? 0 : 6) + i / (n - 1) * (x1 - x0 - (amp ? 0 : 6)), Y = v => y1 - (v - lo) / (hi - lo) * (y1 - y0), s = (x1 - x0) / (n - 1);
    const lin = (v, c, g) => `<path d="M${v.map((q, i) => X(i).toFixed(1) + ' ' + Y(q).toFixed(1)).join('L')}" fill="none" stroke="var(--p-${c})" stroke-width="${g}" stroke-linejoin="round"/>${v.map((q, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(q).toFixed(1)}" r="${amp ? 4 : n > 16 ? 2.5 : 3.5}" fill="var(--p-${c})"/>`).join('')}`;
    const p = [20, 50, 100, 200, 500, 1000, 2000].find(q => (hi - lo) / q <= 6) || 5000, cada = [100, 200, 300, 500].find(q => q % paso === 0 && q / (paso * n) * (x1 - x0) >= 46) || 500; let f = '';
    if (!amp) for (let v = Math.ceil(lo / p) * p; v < hi; v += p) f += `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" class="rej"/>${T(0, Y(v) + 4, fmt(v), '', 'start')}`;
    if (!estilos) f += [[ma, 'yo'], [mb, 'otro']].map(([v, c]) => `<line class="cct-m" x1="${amp ? 0 : x0}" x2="${amp ? w : x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--p-${c})"/>`).join('');
    const pie = a.map((v, i) => { const m = (i + 1) * paso; if (!amp) return m % cada || (m !== n * paso && (n * paso - m) / (paso * n) * (x1 - x0) < 66) ? '' : T(X(i) + (i === n - 1 ? 10 : 0), H - 8, m + (i === n - 1 ? ' m' : ''), '', i === n - 1 ? 'end' : 'middle');
      const ya = Y(v), yb = Y(b[i]), arr = ya <= yb; return `${T(X(i), ya + (arr ? -11 : 21), fmt(v), 'yo')}${T(X(i), yb + (arr ? 21 : -11), fmt(b[i]), 'ot')}${T(X(i), H - (est(i) ? 42 : 28), m + ' m')}${est(i) ? T(X(i), H - 26, est(i).replace('Mariposa', 'Marip.'), 'peq') : ''}${T(X(i), H - 8, tDif(d[i]).replace(/\s*s$/, ''), 'dif ' + cl(d[i]))}`; }).join('');
    return pinta(w, H, f + lin(b, 'otro', 2.5) + lin(a, 'yo', 3) + pie + a.map((_, i) => `<rect ${tip(i)} x="${(X(i) - s / 2).toFixed(1)}" y="0" width="${s.toFixed(1)}" height="${H}" fill="transparent"/>`).join(''), amp ? `data-viv="0" style="width:${w}px;max-width:none"` : `style="max-width:${W}px"`); };
  return `${cab}<div class="p-pis cct-v" role="group" aria-label="Cómo ver la gráfica">${[['', 'Ver todo'], ['1', 'Ampliar por tramos']].map(([v, l]) => `<button type="button" data-cct="${v}" aria-pressed="${!!v === CCT_AMPLIADA}" class="${!!v === CCT_AMPLIADA ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="cct-todo">${dib(false)}<p class="tiny muted">Más abajo, más rápido.${estilos ? '' : ' La línea fina es el ritmo medio de cada uno.'} Toca un punto para ver su tiempo.</p></div>
    <div class="cct-amp"><div class="cct-des" tabindex="0">${dib(true)}</div>${58 * n + 20 <= W ? '<p class="tiny muted">Debajo, la diferencia en cada tramo.</p>' : `<div class="cct-nav"><button type="button" data-cct-ir="-1" aria-label="Tramos anteriores">‹</button><span>Desliza para ver los demás tramos. Debajo, la diferencia en cada uno.</span><button type="button" data-cct-ir="1" aria-label="Tramos siguientes">›</button></div>`}</div></div>`;
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-cct],[data-cct-ir]'); if (!b) return; const c = b.closest('.cct');
  if (b.dataset.cctIr) { const L = c.querySelector('.cct-des'); L.scrollBy({left: b.dataset.cctIr * L.clientWidth * .8, behavior: 'smooth'}); return; }
  CCT_AMPLIADA = !!b.dataset.cct; c.classList.toggle('amp', CCT_AMPLIADA); c.querySelectorAll('[data-cct]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); });

/* Selector de con quién comparar: buscador (por nombre o club) y grupos: los 5 primeros de la prueba, los compañeros del club y el resto */
const ccNorm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* Una fila de nadador: puesto, nombre y club, tiempo y diferencia con el nadador que se mira (+ = va por detrás de él). */
function ccFila(n, yo, extra = '') {
  const d = n.t - yo.t, gap = d === 0 ? 'mismo tiempo' : `${tSeg(d)} ${d < 0 ? 'por delante' : 'por detrás'}`;      // de quien se mira: «por delante» = llegó antes que él o ella
  return `<span class="cc-pos">${esc(n.etq || (n.puesto ? n.puesto + 'º' : '·'))}</span><span class="cc-nom">${esc(n.n)}<small>${esc(n.club)}</small></span><span class="cc-t">${fmt(n.t)}<small>${gap}</small></span>${extra}`;
}
function ccSelectHTML(riv, R, attr, yo) {
  const idx = n => riv.indexOf(n), mas = riv.length > 8, top = riv.slice(0, 5), cna = riv.filter(n => n.club === 'CNA' && !top.includes(n)), resto = riv.filter(n => !top.includes(n) && !cna.includes(n));
  const grupos = [['Los 5 primeros', top], ['Compañeros del CNA', cna], ['Todos los demás', resto]].filter(g => g[1].length);
  // atajos de un toque: el ganador de la prueba, el que llegó justo por delante y el que llegó justo por detrás
  const delante = riv.filter(n => n.t <= yo.t).pop(), detras = riv.find(n => n.t > yo.t);
  const atajos = [['Ganador', riv[0] && riv[0].t < yo.t ? riv[0] : null], ['El de delante', delante && delante !== riv[0] ? delante : null], ['El de detrás', detras]].filter(a => a[1]);
  return `<div class="cc-pick">
    <select hidden ${attr} data-cc-n="${riv.length}" aria-hidden="true">${riv.map((n, i) => `<option value="${i}"${n === R ? ' selected' : ''}></option>`).join('')}</select>
    ${atajos.length ? `<div class="cc-atajos">${atajos.map(([t, n]) => `<button type="button" class="chip peq${n === R ? ' on' : ''}" data-cc-v="${idx(n)}">${t}</button>`).join('')}</div>` : ''}
    <button type="button" class="cc-actual" data-cc-abrir aria-expanded="false">${ccFila(R, yo, '<span class="cc-fl" aria-hidden="true">▾</span>')}</button>
    <div class="cc-panel" hidden>${mas ? '<input type="search" class="cc-q search" data-cc-q placeholder="Buscar nadador o club…" aria-label="Buscar nadador o club" autocomplete="off">' : ''}
      <div class="cc-lista">${grupos.map(([t, L]) => `<div class="cc-gt">${esc(t)}</div>${L.map(n => `<button type="button" class="cc-fila${n === R ? ' on' : ''}" data-cc-v="${idx(n)}" data-cc-b="${esc(ccNorm(n.n + ' ' + n.club))}">${ccFila(n, yo)}</button>`).join('')}`).join('')}</div>
      <small class="tiny muted" data-cc-cuenta>${riv.length} nadadores</small></div></div>`;
}
if (typeof document !== 'undefined' && document.addEventListener) {
  // Abrir/cerrar la lista, elegir un nadador (fila o atajo): se apunta en el <select> oculto y se avisa con «change», que es lo que ya escuchan las pantallas
  document.addEventListener('click', e => {
    const ab = e.target.closest && e.target.closest('[data-cc-abrir]');
    if (ab) { const p = ab.parentElement.querySelector('.cc-panel'); p.hidden = !p.hidden; ab.setAttribute('aria-expanded', String(!p.hidden)); return; }
    const v = e.target.closest && e.target.closest('[data-cc-v]'); if (!v) return;
    const sel = v.closest('.cc-pick').querySelector('select'); sel.value = v.dataset.ccV; sel.dispatchEvent(new Event('change', {bubbles: true}));
  });
  // Buscador: oculta las filas que no coinciden (nombre o club) y cuenta las que quedan
  document.addEventListener('input', e => {
    const q = e.target.closest && e.target.closest('[data-cc-q]'); if (!q) return;
    const t = ccNorm(q.value).trim(), pan = q.closest('.cc-panel'); let n = 0;
    pan.querySelectorAll('.cc-fila').forEach(f => { const ok = !t || f.dataset.ccB.includes(t); f.hidden = !ok; if (ok) n++; });
    pan.querySelectorAll('.cc-gt').forEach(g => { let x = g.nextElementSibling, hay = false; while (x && x.classList.contains('cc-fila')) { if (!x.hidden) hay = true; x = x.nextElementSibling; } g.hidden = !hay; });
    const c = pan.querySelector('[data-cc-cuenta]'); if (c) c.textContent = n ? `${n} nadador${n === 1 ? '' : 'es'}` : 'Ningún nadador con ese nombre o club';
  });
}

/* Ventana con la carrera de un nadador de otro club (o sin ficha): su tiempo, sus tramos y la comparación con otros nadadores de la prueba */
async function carAbrirCarreraDe(comp, prueba, quien) {
  const c = await carCompletaComp(document.body, comp); if (!c) return;
  const q = carPruebas(c).find(x => (x.p.sesion || '') === (prueba.sesion || '') && x.p.num === prueba.num); if (!q) return;
  const yo = q.todos.find(n => n.nombre === quien.nombre && n.club === carClubCorto(quien.club || '')) || q.todos.find(n => n.nombre === quien.nombre);
  if (!yo) return;
  yo.rfen = '@yo';
  const sp = gParcCarrera(yo.acu, q.dist);
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.2rem;font-weight:900">${esc(yo.nombre)}</h1><p class="muted small" style="margin:2px 0 10px">${esc(quien.club || '')} · ${esc(q.titulo)} · ${esc(c.titulo)} · ${esc(dfmt(c.fecha))}</p>
      <div data-cb></div>`;
    const cuerpo = box.querySelector('[data-cb]'); let ri = null;
    const pinta = () => {
      cuerpo.innerHTML = `${sp ? '<div data-cb-panel></div>' : '<p class="tiny muted">Esta carrera no tiene tiempos por tramo publicados.</p>'}${sp ? carCompararHTML({todos: q.todos, ev: q.p.nombre}, '@yo', ri, {attr: 'data-cb-sel'}) : ''}`;
      if (sp && typeof gParcPanel === 'function') {
        const ganador = q.todos.filter(n => n.serie === yo.serie && n !== yo).sort((a, b) => a.t - b.t)[0], gr = ganador && gParcCarrera(ganador.acu, q.dist);
        gParcPanel(cuerpo.querySelector('[data-cb-panel]'), [{ev: q.p.nombre, nom: q.titulo, corto: dfmt(c.fecha).slice(0, 5), sp: sp.sp, paso: sp.paso, t: yo.t, pool: c.piscina,
          kpis: [yo.puesto ? ['Puesto', `${yo.puesto}º`, yo.serie ? `serie ${yo.serie}` : ''] : null].filter(Boolean),
          alt: gr && gr.sp.length === sp.sp.length ? {nom: `Ganador de su serie (${ganador.n}, ${fmt(ganador.t)})`, sp: gr.sp} : null}], {resumido: true});
      }
    };
    cuerpo.onchange = e => { if (e.target.matches('[data-cb-sel]')) { ri = Number(e.target.value); pinta(); } };
    pinta(); abrirModal();
  });
}

/* Una competición guardada (carreras/<id>.json) en el mismo formato que usa la página de la competición (c.lenex): todas sus pruebas (individuales y relevos)
   con serie, calle, tiempo, parciales y puesto. Así se puede ver completa aunque ya no esté en el directo de los últimos días. */
function carComoLenex(a) {
  const fi = f => ({serie: f[0] || 0, calle: f[1] || 0, n: f[2], club: f[3] || '', nac: f[4], t: f[5], ins: null, puesto: f[7], cat: f[11] || '', estado: f[8] || '', rfen: f[9] ? String(f[9]) : null, parc: f[6] || null, rt: f[12] == null ? null : f[12]});
  const ind = (a.pruebas || []).map(p => ({id: `${p.sesion || ''}|${p.num}`, num: p.num, nombre: p.nombre, sexo: p.sexo, categoria: p.cat || '', fecha: p.fecha || a.fecha, hora: '', sesion: p.sesion || '', filas: p.filas.map(fi)}));
  const rel = (a.relevos || []).map(r => ({id: `${r.sesion || ''}|${r.num}`, num: r.num, nombre: r.nombre, sexo: r.sexo, categoria: r.cat || '', fecha: r.fecha || a.fecha, hora: '', sesion: r.sesion || '',
    filas: r.equipos.map(e => ({serie: e[7] || 0, calle: 0, n: `${e[0]} (relevo)`, club: e[0], nac: null, t: e[1], ins: null, puesto: e[2], cat: e[6] || '', estado: e[5] || '', rfen: /axarq/i.test(e[0]) ? 'club' : null, parc: e[3] || null, rt: e[8] == null ? null : e[8],
      rel: (e[4] || []).map(x => ({n: x[0], nac: x[1], rfen: x[2] ? String(x[2]) : null, t: x[3], sp: x[4] || null}))}))}));
  const todas = [...ind, ...rel].sort((x, y) => String(x.sesion).localeCompare(String(y.sesion)) || x.num - y.num);
  todas.forEach(p => { p.nadadas = p.filas.filter(f => f.t || f.estado).length; });
  return {pruebas: todas, piscina: {'25m': '25 m', '50m': '50 m'}[a.piscina] || '', lugar: a.lugar || ''};
}

/* Ventana con un relevo {c, rel} completo y el nadador s destacado */
function carVentanaRelevo(R, s, tit = `Relevo ${R.rel.nombre}`) {
  abrirVentana(() => {
    const box = document.querySelector('#modal .box'); let ri = 0, rn = null;
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button><h1 style="font-size:1.2rem;font-weight:900">${esc(tit)}</h1><div data-rel-host></div>`;
    const h = box.querySelector('[data-rel-host]'), pinta = () => { h.innerHTML = relHTML(R, s, 0, ri, rn) || '<p class="empty">Este equipo aún no tiene las postas publicadas.</p>'; };
    h.onchange = e => { if (e.target.matches('[data-rel-eq]')) { ri = Number(e.target.value); rn = null; pinta(); } else if (e.target.matches('[data-rel-nad]')) { rn = Number(e.target.value); pinta(); } };
    pinta(); abrirModal();
  });
}
/* Relevo del directo: el equipo pulsado (serie|calle) contra todos los de la prueba, con la misma comparación que las carreras guardadas */
function carAbrirRelevoDirecto(comp, p, clave) {
  const [serie, calle] = clave.split('|').map(Number), mias = p.filas.filter(f => Array.isArray(f.rel) && f.rel.length >= 2 && f.t && !f.estado);
  const sel = mias.find(f => f.serie === serie && f.calle === calle); if (!sel) return;
  const equipos = mias.map(f => [f.club || f.n, f.t, f.puesto || 0, [], f.rel.map((r, k) => [r.n, r.nac, f === sel ? (r.rfen && r.rfen !== '?' ? String(r.rfen) : '@eq' + k) : (r.rfen && r.rfen !== '?' ? String(r.rfen) : '?'), r.t || 0, r.sp || []]), f.estado || '', p.categoria || '', f.serie]);
  const id0 = equipos[mias.indexOf(sel)][4][0][2];
  const R = {c: {titulo: comp.titulo || '', piscina: typeof DIR_PISC === 'number' && DIR_PISC ? DIR_PISC + 'm' : '', fecha: p.fecha || comp.desde}, rel: {nombre: p.nombre, sexo: p.sexo, cat: p.categoria || '', fecha: p.fecha, equipos}};
  carVentanaRelevo(R, {id: id0}, `${p.nombre} · ${carClubCorto(sel.club || sel.n)}`);
}
