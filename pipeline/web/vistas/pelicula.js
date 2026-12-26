/* ═══ Club → «La película del club» (#club/pelicula) ═══
   Las temporadas cerradas, una detrás de otra: carrera de podios o de top 10 (se acumulan), carrera de categorías y el club por dentro.
   Todo sale de DATA.historia. La temporada en curso no entra: a medias parecería que el club se hunde.
   El tiempo t va de 0 (antes de empezar) a N; en t = i + 1 ha terminado la temporada i. */
const PELI = (() => {
  const CATS = [['PRE', 'Prebenjamín'], ['BEN', 'Benjamín'], ['ALE', 'Alevín'], ['INF', 'Infantil'], ['JUN', 'Júnior'], ['ABS', 'Absoluto']];
  const quien = x => String(x[1]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s+/).filter(Boolean).sort().join(' ') + '|' + x[2];   // hay quien ha tenido dos fichas en la RFEN
  const cerradas = H => H.filter(h => !h.curso);
  const pod = h => h.cto.es.pod + h.cto.an.pod;
  /* corredores: [{k, n, v: [valor al acabar cada temporada], hoy}] */
  function acumulada(H, que) {
    const M = new Map(), N = H.length, de = new Map();
    H.forEach(h => h.det.nad.forEach(x => { const k = quien(x); de.set(x[0], k); if (!M.has(k)) M.set(k, {k, n: x[1], ids: new Set(), v: Array(N).fill(0)}); M.get(k).ids.add(x[0]); }));
    H.forEach((h, i) => (que === 'top' ? h.det.t10.map(x => x[0]) : h.det.cto.filter(c => c[3] <= 3).map(c => c[1])).forEach(p => { const c = M.get(de.get(p)); if (c) c.v[i]++; }));
    return [...M.values()].filter(c => c.v.some(Boolean)).map(c => { let a = 0; c.v = c.v.map(x => a += x); return c; });
  }
  const categorias = H => CATS.map(([k, n]) => ({k, n, v: H.map(h => (h.cats[k] || {n: 0}).n)}));
  const orden = (C, i) => C.filter(c => i >= 0 && c.v[i] > 0).sort((a, b) => b.v[i] - a.v[i] || (i ? b.v[i - 1] - a.v[i - 1] : 0) || (a.n < b.n ? -1 : 1));
  /* cada temporada se cuenta en los primeros 3/4 y luego se queda quieta un momento, para que dé tiempo a leer */
  function en(v, t) { const i = Math.min(v.length - 1, Math.floor(t)), f = Math.min(1, (t - i) / .75), s = f * f * (3 - 2 * f), a = i ? v[i - 1] : 0; return t <= 0 ? 0 : t >= v.length ? v[v.length - 1] : a + (v[i] - a) * s; }
  const lista = L => L.length > 1 ? `${L.slice(0, -1).join(', ')} y ${L[L.length - 1]}` : L[0];
  /* lo que ha pasado en la temporada i, en una frase */
  function titular(C, i, tipo, nom) {
    const O = orden(C, i), P = orden(C, i - 1), a = O[0], pl = (n, u, v) => `${n} ${n === 1 ? u : v}`; if (!a) return '';
    const emp = O.filter(c => c.v[i] === a.v[i]);
    if (tipo === 'cat') return emp.length > 1 ? `${lista(emp.map(nom))}, empatadas con ${a.v[i]} nadadores.` : `${nom(a)} ${P[0] && P[0] !== a ? 'pasa a ser' : i ? 'sigue siendo' : 'es'} la categoría más numerosa, con ${a.v[i]}.`;
    const cosa = tipo === 'top' ? ['top 10', 'top 10'] : ['podio', 'podios'];
    if (emp.length > 1) return `Empate en cabeza: ${lista(emp.map(nom))}, con ${a.v[i]}.`;
    if (!i) return `${nom(a)} empieza en cabeza, con ${pl(a.v[i], ...cosa)}.`;
    if (P[0] !== a) return `${nom(a)} se pone en cabeza, con ${pl(a.v[i], ...cosa)}.`;
    const g = O.slice(0, 8).map(c => [c, c.v[i] - c.v[i - 1]]).sort((x, y) => y[1] - x[1])[0];
    return g[1] ? `${nom(g[0])} suma ${pl(g[1], ...cosa)} esta temporada${g[0] === a ? ' y sigue en cabeza' : ''}.` : `${nom(a)} sigue en cabeza.`;
  }
  function titularClub(H, i) {
    const h = H[i], ant = H.slice(0, i), max = f => ant.length && f(h) > Math.max(...ant.map(f)), L = [];
    if (max(pod)) L.push(`más podios que nunca (${pod(h)})`); if (max(x => -x.pos.an[0])) L.push(`el mejor puesto en Andalucía hasta entonces (${h.pos.an[0]}º)`); if (max(x => x.n)) L.push(`más nadadores que nunca (${h.n})`);
    const t = L.length ? L.slice(0, 2).join(' y ') : i ? `llegan ${h.altas} nadadores y se van ${h.bajas}` : `${h.n} nadadores y ${pod(h)} podios`;
    return t[0].toUpperCase() + t.slice(1) + '.';
  }
  const VISTAS = [['pod', 'Podios', 'Podios sumados en campeonatos de Andalucía y de España, sin relevos.'], ['top', 'Top 10', 'Veces que cada uno ha acabado una temporada entre los 10 mejores de España de su año en una prueba. Se van sumando.'],
    ['cat', 'Categorías', 'Cuántos nadadores tiene cada categoría en cada temporada.'], ['club', 'El club', 'Los números del club en cada temporada.']];
  const DATOS = [['Nadadores', h => h.n, h => h.n, () => ''], ['Llegan y se van', h => h.altas || 0, h => h.altas === null ? '–' : `<em class="good">+${h.altas}</em> <em class="bad">−${h.bajas}</em>`, () => 'De un año a otro', h => h.bajas || 0], ['Podios', pod, pod, () => 'Andalucía y España'],
    ['Puesto en Andalucía', (h, H) => Math.max(...H.map(x => x.pos.an[0])) + 1 - h.pos.an[0], h => h.pos.an[0] + 'º', h => `de ${h.pos.an[1]} clubes`]];

  const nombre = n => { const p = String(n).split(' '); return esc(p.length > 2 ? p.slice(0, -1).join(' ') : p.join(' ')); };   // sin el segundo apellido; vale para «Juan Claudio Anselmo»
  function vista(app) {
    const H = cerradas(DATA.historia || []), N = H.length, tl = t => `${t.slice(0, 2)}-${t.slice(2)}`, quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
    app.innerHTML = `<a class="volver" href="#club">${ico('flecha-atras')}Club</a><div class="hd" style="margin-top:10px"><div><h1>La película del club</h1><p>De la ${tl(H[0].t)} a la ${tl(H[N - 1].t)}, temporada a temporada.</p></div></div>
      <div class="pnl peli"><div class="p-seg peli-v" role="group" aria-label="Qué ver">${VISTAS.map(([k, n]) => `<button type="button" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="p-caja"><p class="peli-q"></p><div class="peli-cab"><b class="peli-t"></b><p class="peli-f" aria-live="off"></p></div><div class="peli-c"></div>
      <div class="peli-m"><button type="button" class="peli-p"></button><input type="range" min="0" max="${N}" step="0.01" aria-label="Temporada"></div><p class="p-nota peli-n"></p></div></div>`;
    const $ = s => app.querySelector(s), raiz = $('.peli'), cj = $('.peli-c'), sl = $('input'), bt = $('.peli-p'), MS = 1700;
    let tipo, C, F, filas, t = 0, va = false, ult = 0, raf = 0, fijo = -1;
    const nom = c => tipo === 'cat' ? c.n : nombre(c.n), vis = () => window.innerWidth < 700 ? 7 : 10, ALTO = 46;
    const boton = () => { bt.innerHTML = va ? '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'; bt.setAttribute('aria-label', va ? 'Parar' : t >= N ? 'Ver otra vez' : 'Seguir'); };
    function monta() {
      const v = VISTAS.find(x => x[0] === tipo); app.querySelectorAll('[data-v]').forEach(b => { const on = b.dataset.v === tipo; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('.peli-q').textContent = v[2]; fijo = -1; filas = new Map();
      const poca = 'La 19-20 fue la de la pandemia y tuvo muchas menos competiciones.';
      $('.peli-n').innerHTML = tipo === 'pod' || tipo === 'top' ? `<span class="peli-am"><i></i>Siguen en el club.</span> En los primeros años la RFEN tiene menos competiciones registradas. ${poca}` : tipo === 'cat' ? '<span class="peli-am"><i></i>La más numerosa.</span>' : `En la barra del puesto, más alta es mejor. ${poca}`;
      if (tipo === 'club') { cj.style.height = ''; F = H.map((h, i) => titularClub(H, i));
        cj.innerHTML = `<div class="peli-d">${DATOS.map(([n, f, , , g]) => { const mx = Math.max(...H.map(h => Math.max(f(h, H), g ? g(h) : 0))), tira = (q, cl) => `<i class="peli-b${cl}">${H.map(h => `<u style="--h:${(100 * q(h, H) / mx).toFixed(1)}%"></u>`).join('')}</i>`; return `<div><small>${n}</small><b></b><span></span>${g ? tira(f, ' m') + tira(g, ' m ab') : tira(f, '')}</div>`; }).join('')}</div>`; return; }
      C = tipo === 'cat' ? categorias(H) : acumulada(H, tipo); if (tipo !== 'cat') C.forEach(c => { c.hoy = [...c.ids].some(id => SW[String(id)]); });
      F = H.map((h, i) => titular(C, i, tipo, nom)); cj.innerHTML = ''; cj.style.height = Math.min(vis(), C.length) * ALTO + 'px';
    }
    function pinta(dt) {
      const i = Math.max(0, Math.min(N - 1, Math.ceil(t - 1e-6) - 1)); sl.value = t; sl.style.setProperty('--x', t / N); sl.setAttribute('aria-valuetext', `Temporada ${tl(H[i].t)}`); let vivo = false;
      if (i !== fijo) { fijo = i; $('.peli-t').textContent = tl(H[i].t); $('.peli-f').innerHTML = F[i];
        if (tipo === 'club') cj.querySelectorAll('.peli-d>div').forEach((d, k) => { d.children[1].innerHTML = DATOS[k][2](H[i]); d.children[2].textContent = DATOS[k][3](H[i]); d.querySelectorAll('u').forEach((u, q) => { const j = q % N; u.className = j < i ? 'ya' : j === i ? 'ya on' : ''; }); }); }
      if (tipo === 'club') return false;
      const sitio = c => filas.has(c.k) ? filas.get(c.k).y : 99, paso1 = !dt || quieto ? 1 : 1 - Math.exp(-dt / 100);   // con el mismo número, delante el que ya lo estaba
      const V = C.map(c => [c, en(c.v, t)]).filter(x => x[1] > .01).sort((a, b) => b[1] - a[1] || sitio(a[0]) - sitio(b[0]) || (a[0].n < b[0].n ? -1 : 1)).slice(0, vis()), mx = Math.max(1, V.length ? V[0][1] : 1), dentro = new Set(V.map(x => x[0].k));
      V.forEach(([c, v], k) => { let f = filas.get(c.k);
        if (!f) { const e = document.createElement('div'); e.className = 'peli-x'; e.innerHTML = `<span>${nom(c)}</span><i></i><b></b>`; cj.append(e); filas.set(c.k, f = {e, y: quieto || !dt ? k : vis(), o: 0}); }
        const d = k - f.y; f.y = !dt || quieto || Math.abs(d) < .004 ? k : f.y + d * paso1; f.o = f.o > .99 ? 1 : f.o + (1 - f.o) * paso1; if (f.y !== k || f.o < 1) vivo = true;
        f.e.style.transform = `translateY(${(f.y * ALTO).toFixed(1)}px)`; f.e.style.opacity = f.o.toFixed(2); f.e.style.zIndex = 20 - k; f.e.classList.toggle('am', tipo === 'cat' ? k === 0 : c.hoy); f.e.style.setProperty('--w', (v / mx).toFixed(4)); f.e.lastChild.textContent = Math.round(v); });
      filas.forEach((f, k) => { if (!dentro.has(k) && f.o > 0) { f.o = f.o < .02 ? 0 : f.o * (1 - paso1); f.y += (vis() - f.y) * paso1; if (!f.o) f.y = vis(); else vivo = true; f.e.style.opacity = f.o.toFixed(2); f.e.style.transform = `translateY(${f.y * ALTO}px)`; } }); return vivo;
    }
    function paso(ahora) { raf = 0; if (!raiz.isConnected) return; const dt = ult ? Math.min(400, ahora - ult) : 16; ult = ahora; if (va) { t = Math.min(N, t + dt / MS); if (t >= N) { va = false; boton(); } } if (pinta(dt) || va) pide(); else ult = 0; }
    const pide = () => { if (!raf) raf = requestAnimationFrame(paso); };
    function elige(k) { tipo = k; t = quieto ? N : 0; monta(); va = !quieto; boton(); pinta(0); if (va) pide(); }
    app.querySelector('.peli-v').onclick = e => { const b = e.target.closest('[data-v]'); if (b) elige(b.dataset.v); };
    bt.onclick = () => { if (va) va = false; else { if (t >= N) t = 0; va = true; } boton(); pide(); };
    sl.oninput = () => { va = false; t = +sl.value; boton(); pide(); };
    elige('pod');
  }
  return {vista, acumulada, categorias, cerradas, en, orden, titular, titularClub};
})();
