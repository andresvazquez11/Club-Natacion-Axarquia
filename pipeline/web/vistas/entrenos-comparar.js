/* Comparar entrenos: cada nadador consigo mismo. Siempre la misma prueba y la misma salida (desde el agua con desde el agua, plataforma con plataforma).
   Dif en centésimas: − = más rápido. La competición va en equivalente de piscina de 25 m, que es donde se entrena. */
const ENTC = (() => {
  const media = L => L.reduce((a, x) => a + x, 0) / L.length, por = (L, f) => { const M = new Map(); L.forEach(x => { const k = f(x); if (!M.has(k)) M.set(k, []); M.get(k).push(x); }); return M; };
  const plat = t => t.inicio === 'plataforma', clave = t => `${t.nId}|${t.ev}|${plat(t) ? 1 : 0}`;
  const dif = (d, u = ' s') => `${d < 0 ? '−' : d > 0 ? '+' : ''}${(Math.abs(d) / 100).toFixed(Math.abs(d) < 1000 ? 2 : 1).replace('.', ',')}${u}`, dc = d => d < -.5 ? 'good' : d > .5 ? 'bad' : '';
  const corto = d => `${+d.slice(8)} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][+d.slice(5, 7) - 1]}`, prueba = ev => ev.replace(/ (\S)/, (_, c) => ' ' + c.toLowerCase());
  const marca = (t, sw) => { const s = t.rfen && sw && Object.hasOwn(sw, t.rfen) ? sw[t.rfen] : null; return s && !t.rota ? entMejorCompeticion(s, t.ev) : null; };

  /* L = lo que nadó uno en una prueba en un entreno. Con qué se compara: su entreno anterior (media con media y mejor con mejor), su mejor entreno de antes y su marca */
  function refs(T, L, sw) {
    const P = [...por(L, plat)].sort((a, b) => b[1].length - a[1].length)[0][1], t = P[0], k = clave(t), A = T.filter(x => clave(x) === k && x.sesId !== t.sesId && x.fecha < t.fecha), res = X => ({media: Math.round(media(X.map(x => x.cs))), mejor: Math.min(...X.map(x => x.cs)), n: X.length, dia: X[0].dia});
    const uf = A.length ? Math.max(...A.map(x => x.fecha)) : 0, ult = A.length ? res(A.filter(x => x.fecha === uf)) : null, b = A.length ? A.reduce((a, x) => x.cs < a.cs ? x : a) : null;
    return {hoy: res(P), plat: plat(t), ult, ent: b && {cs: b.cs, dia: b.dia}, comp: marca(t, sw)};
  }
  const MODOS = [['media', 'Su media'], ['ult', 'Su entreno anterior'], ['ent', 'Su mejor entreno'], ['comp', 'Competición']];
  /* una fila de la comparación: valor de hoy, referencia y diferencia */
  function lado(r, modo) { if (modo === 'ult') return r.ult ? {v: r.hoy.media, ref: r.ult.media, d: r.hoy.media - r.ult.media} : null; const c = modo === 'ent' ? r.ent : r.comp; return c ? {v: r.hoy.mejor, ref: c.cs, d: r.hoy.mejor - c.cs} : null; }

  /* ── la cuadrícula del día ── */
  let modo = 'media', ancha = false;
  const verde = (p, a = 15) => Math.abs(p) < .4 ? '' : `background:color-mix(in srgb,var(--${p > 0 ? 'good' : 'bad'}) ${Math.min(62, 14 + Math.abs(p) * a).toFixed(0)}%,var(--inset))`;
  /* frente a algo casi inalcanzable (su mejor entreno, su marca) no hay naranja: cuanto más cerca, más vivo; verde si lo mejora */
  const cerca = p => p >= 0 ? 'background:color-mix(in srgb,var(--good) 55%,var(--inset))' : `background:color-mix(in srgb,var(--p-otro) ${Math.max(4, 62 + p * 7).toFixed(0)}%,var(--inset))`;
  const celda = cs => cs >= 6000 ? fmt(cs).slice(0, -1) : fmt(cs);

  function frase(F, m, ev) { const C = F.filter(x => x.l), n = C.length, e = esc(prueba(ev)); if (!n) return `<p class="p-frase">${m === 'comp' ? `Nadie tiene marca de competición en ${e}.` : `Es la primera vez que hacen ${e}: la próxima ya se podrá comparar.`}</p>`;
    const b = C.filter(x => x.l.d < 0).length, k = m === 'comp' && !b ? C.filter(x => x.l.d <= x.l.ref * .05).length : b, g = (a, t) => `<p class="p-des-g"><b>${a} de ${n}</b><span>${t}</span></p>`;
    if (m === 'ult') return g(b, `${b === 1 ? 'nada' : 'nadan'} de media más rápido que en su anterior entreno de ${e}.`);
    if (k) return m === 'ent' ? g(k, `${k === 1 ? 'ha' : 'han'} hecho su mejor tiempo entrenando.`) : b ? g(k, 'han nadado más rápido que en competición.') : g(k, 'se han quedado a menos de un 5 % de su marca de competición.');
    const c = C.reduce((a, x) => x.l.d < a.l.d ? x : a); return `<p class="p-frase">Quien más se acerca: <b>${esc(PANEL.nomCorto(c.f.n))}</b>, a ${dif(c.l.d).slice(1)}.</p>`; }

  function cuadricula(T, tabla, ev) {
    const todas = tabla.series, S = modo === 'media' ? todas : todas.filter(s => tabla.filas.some(f => f.t[s.ronda] && f.t[s.ronda].ev === ev)), pc = window.innerWidth >= 900, caben = S.length <= (pc ? 20 : 6), ver = ancha || caben && modo === 'media' || pc && caben, tp = ancha && !caben || ver && modo !== 'media' && !pc;
    const de = f => S.map(s => { const t = f.t[s.ronda]; return t && (modo === 'media' || t.ev === ev) ? t : null; });
    let F = tabla.filas.map((f, i) => { const c = de(f), L = c.filter(t => t && t.ev), md = new Map([...por(L, t => t.ev)].map(([e, X]) => [e, X.length > 1 ? media(X.map(t => t.cs)) : 0])); let r = null, l = null; if (modo !== 'media' && L.length) { r = refs(T, L, SW); l = lado(r, modo); } return {f, i, c, L, md, r, l}; }).filter(x => x.L.length || modo === 'media');
    if (modo !== 'media') F.sort((a, b) => !a.l - !b.l || (a.l && b.l ? a.l.d - b.l.d : 0));
    const p = (x, t) => modo === 'media' ? (x.md.get(t.ev) ? (x.md.get(t.ev) - t.cs) / x.md.get(t.ev) * 100 : 0) : x.l ? (x.l.ref - t.cs) / x.l.ref * 100 : null, col = v => v == null ? '' : modo === 'media' || modo === 'ult' ? verde(v) : cerca(v);
    const E = []; S.forEach(s => { const u = E[E.length - 1]; if (u && u[0] === s.ev) u[1]++; else E.push([s.ev, 1]); });
    const cols = modo === 'media' ? (caben && !ancha ? [] : ['Mejor']) : [modo === 'ult' ? 'Media' : 'Mejor', 'Dif.'], fin = x => modo === 'media' ? (cols.length ? `<strong>${x.L.length ? fmt(Math.min(...x.L.filter(t => t.ev === (x.L.some(q => q.ev === ev) ? ev : x.L[0].ev)).map(t => t.cs))) : ''}</strong>` : '') : `<strong>${fmt(modo === 'ult' ? x.r.hoy.media : x.r.hoy.mejor)}</strong><strong class="${x.l ? modo === 'ult' || x.l.d < 0 ? dc(x.l.d) : '' : 'nada'}">${x.l ? dif(x.l.d, '') : modo === 'comp' ? 'sin marca' : 'primera'}</strong>`;
    // cómo se movió el grupo a lo largo de la tanda: la media de lo que hizo cada uno frente a su propia media
    const G = modo === 'media' && S.length > 1 && F.length > 2 ? S.map((s, j) => { const V = F.map(x => x.c[j] && x.md.get(x.c[j].ev) ? p(x, x.c[j]) : null).filter(v => v != null); return V.length ? media(V) : null; }) : null;
    const html = `${modo === 'media' ? '' : frase(F, modo, ev)}<div class="en-rol${tp ? ' tp' : ''}"><div class="en-map${ver ? ' ver' : ''} c${cols.length}" style="--n:${S.length}"><span class="nm"></span>${E.map(([e, n]) => `<span class="e" style="grid-column:span ${n}"><em>${n > 1 ? n + ' × ' : ''}${esc(prueba(e || 'Sin prueba'))}</em></span>`).join('')}${cols.map(c => `<span class="e z">${c}</span>`).join('')}
      ${F.map(x => `<button type="button" class="fila" data-fila="${x.i}"><b class="nm">${esc(PANEL.nomCorto(x.f.n))}</b>${x.c.map(t => t ? `<i style="${col(p(x, t))}">${ver ? celda(t.cs) : ''}${t.nota ? '<u></u>' : ''}</i>` : '<i class="no"></i>').join('')}${fin(x)}</button>`).join('')}
      ${G ? `<button type="button" class="fila grupo" data-grupo><b class="nm">Todo el grupo</b>${G.map(v => v == null ? '<i class="no"></i>' : `<i style="${verde(v, 30)}">${ver ? `${v > 0 ? '−' : v < 0 ? '+' : ''}${Math.abs(v).toFixed(1).replace('.', ',')}%` : ''}</i>`).join('')}${cols.length ? '<strong></strong>' : ''}</button>` : ''}</div></div>`;
    return {html, G, S, F, caben: caben && (modo === 'media' || pc)};
  }
  const PIE = {media: 'Verde: más rápida que su propia media de ese día. Naranja: más lenta.', ult: 'Media de hoy frente a la media de su entreno anterior de esta prueba.', ent: 'Su mejor serie de hoy frente a la mejor de sus entrenos de antes. Cuanto más vivo, más cerca; en verde, la mejora.', comp: 'Su mejor serie de hoy frente a su marca, en piscina de 25 m. Cuanto más vivo, más cerca; en verde, la mejora.'};
  const contar = t => { const c = {}; t.series.forEach(s => { if (s.ev) c[s.ev] = (c[s.ev] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a]); };
  function montaDia(host, T, tabla, abre) {
    const box = host.querySelector('[data-comp-dia]'); if (!box) return; const E = contar(tabla); let ev = E[0];
    const pinta = () => { const R = cuadricula(T, tabla, ev); box.innerHTML = `<h3>Cómo les fue a todos</h3><p class="p-nota">Compara cada serie con:</p>${chipsHTML('cmodo', MODOS, modo)}${modo !== 'media' && E.length > 1 ? chipsHTML('cevd', E.map(e => [e, esc(e)]), ev) : ''}${R.html}<p class="p-nota">${PIE[modo]} Pulsa una fila para verlo todo${ENTE.puede((tabla.filas[0] && Object.values(tabla.filas[0].t)[0] || {}).sesId) ? ', corregir o anotar algo' : ''}.</p>${R.caben ? '' : `<button type="button" class="p-ver" data-ancha>${ancha ? 'Ver solo los colores' : 'Ver el tiempo de cada serie'}</button>`}`;
      onChips(box, 'cmodo', v => { modo = v; pinta(); }); onChips(box, 'cevd', v => { ev = v; pinta(); }); const a = box.querySelector('[data-ancha]'); if (a) a.onclick = () => { ancha = !ancha; pinta(); };
      box.querySelectorAll('[data-fila]').forEach(b => { b.onclick = () => { const f = tabla.filas[+b.dataset.fila]; abre(Object.values(f.t), f.n, true); }; });
      const g = box.querySelector('[data-grupo]'); if (g) g.onclick = () => PANEL.lista('Todo el grupo, serie a serie', 'Cuánto más rápido o más lento fue el grupo en cada serie, frente a la media de cada uno.', [{F: R.S.map((s, j) => { const V = tabla.filas.map(f => f.t[s.ronda]).filter(Boolean).sort((x, y) => x.cs - y.cs); return {a: `Serie ${s.ronda}`, b: `${prueba(s.ev || '')}, ${V.length} nadadores. Primero: ${PANEL.nomCorto(V[0].n)}, ${fmt(V[0].cs)}`, c: R.G[j] == null ? '' : `${R.G[j] > 0 ? '−' : R.G[j] < 0 ? '+' : ''}${Math.abs(R.G[j]).toFixed(1).replace('.', ',')} %`}; })}]);
    }; pinta();
  }

  /* líneas para la ventana de detalle: su media y su mejor de ese día frente a todo lo demás */
  function lineas(T, L, sw) { const r = refs(T, L, sw), o = (a, b, c, d) => ({a, b, c: fmt(c), d: d == null ? '' : dif(d), k: d == null ? '' : dc(d) || 'igual'}), H = r.hoy;
    return [...(H.n > 1 ? [o('Su media de ese día', `${H.n} series`, H.media)] : []), ...(r.ult ? [o('Entreno anterior', `${corto(r.ult.dia)}, ${r.ult.n > 1 ? `media de ${r.ult.n} series` : '1 serie'}`, r.ult.media, H.media - r.ult.media)] : []), ...(r.ent ? [o('Su mejor entreno de antes', corto(r.ent.dia), r.ent.cs, H.mejor - r.ent.cs)] : []), ...(r.comp ? [o('Su marca de competición', `${dfmt(r.comp.fecha)}${r.comp.pool === '50m' ? `, ${fmt(r.comp.real)} en 50 m pasado a 25` : ''}`, r.comp.cs, H.mejor - r.comp.cs)] : [])]; }

  /* ── de un entreno a otro, todo el grupo: una columna por día ── */
  function matriz(T, ev, que) { const P = T.filter(t => t.ev === ev), g = [...por(P, plat)].sort((a, b) => b[1].length - a[1].length), L = g.length ? g[0][1] : [], D = [...new Set(L.map(t => t.dia))].sort();
    const F = [...por(L, t => t.nId).values()].map(X => { const c = D.map(d => { const Y = X.filter(t => t.dia === d).map(t => t.cs); return Y.length ? que === 'media' ? Math.round(media(Y)) : Math.min(...Y) : null; }), v = c.filter(x => x != null); return {nId: X[0].nId, n: X[0].n, rfen: X[0].rfen, X, c, d: v.length > 1 ? v[v.length - 1] - v[0] : null}; }).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9) || a.n.localeCompare(b.n));
    return {D, F, plat: L.length ? plat(L[0]) : false, mezcla: g.length > 1}; }
  let que = 'mejor';
  function montaGrupo(host, T, ev) { const box = host.querySelector('[data-comp-grupo]'); if (!box || !ev) return;
    const pinta = () => { const M = matriz(T, ev, que), C = M.F.filter(x => x.d != null), n = C.filter(x => x.d < 0).length;
      box.innerHTML = `${C.length ? `<p class="p-des-g"><b>${n} de ${C.length}</b><span>${n === 1 ? 'nada' : 'nadan'} ahora el ${esc(prueba(ev))} más rápido que en su primer entreno.</span></p>` : '<p class="p-frase">Con un segundo día de esta prueba se verá la progresión.</p>'}${chipsHTML('cque', [['mejor', 'Mejor del día'], ['media', 'Media del día']], que)}
        <div class="en-rol tp"><div class="en-map ver c1" style="--n:${M.D.length}"><span class="nm"></span>${M.D.map(d => `<span class="e">${corto(d)}</span>`).join('')}<span class="e z">Cambio</span>${M.F.map((x, i) => { let a = null; return `<button type="button" class="fila" data-m="${i}"><b class="nm">${esc(PANEL.nomCorto(x.n))}</b>${x.c.map(v => { if (v == null) return '<i class="no"></i>'; const h = `<i style="${a ? verde((a - v) / a * 100, 18) : ''}">${celda(v)}</i>`; a = v; return h; }).join('')}<strong class="${x.d == null ? 'nada' : dc(x.d)}">${x.d == null ? '1 día' : dif(x.d, '')}</strong></button>`; }).join('')}</div></div>
        <p class="p-nota">Verde: más rápido que en su entreno anterior. «Cambio» es del primer día al último, en segundos.${M.mezcla ? ` Solo cuentan las salidas ${M.plat ? 'desde plataforma' : 'desde el agua'}.` : ''} Pulsa un nombre para ver el detalle.</p>`;
      const r = box.querySelector('.en-rol'); r.scrollLeft = r.scrollWidth; onChips(box, 'cque', v => { que = v; pinta(); });
      box.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { const x = M.F[+b.dataset.m]; historia(x.n, x.X, ev, x.rfen); }; }); }; pinta(); }

  /* todos los tiempos de uno en una prueba, día a día, con lo que cambió de un día al siguiente */
  function historia(nom, X, ev, rfen) { const D = [...por(X, t => t.dia)].sort((a, b) => a[0] < b[0] ? -1 : 1), c = marca(X[0], SW), mj = Math.min(...X.map(t => t.cs)), V = D.map(([d, L]) => ({d, L: [...L].sort((a, b) => a.fecha - b.fecha || a.ronda - b.ronda), m: Math.min(...L.map(t => t.cs)), md: Math.round(media(L.map(t => t.cs)))})), k = Math.min(3, V.length >> 1), te = k ? media(V.slice(-k).map(x => x.md)) - media(V.slice(0, k).map(x => x.md)) : null;
    PANEL.lista(nom, `${esc(ev)}, ${X.length} tiempos en ${D.length} ${D.length === 1 ? 'día' : 'días'}.`, [{F: [{a: 'Su mejor entreno', b: corto(V.find(x => x.m === mj).d), c: fmt(mj)}, {a: 'Su media', b: 'Todas sus series', c: fmt(Math.round(media(X.map(t => t.cs))))}, ...(te != null ? [{a: 'Tendencia', b: k > 1 ? `La media de sus ${k} últimos días frente a los ${k} primeros` : 'El último día frente al primero, en media', c: dif(te)}] : []), ...(c ? [{a: 'Su marca de competición', b: `${dfmt(c.fecha)}${c.pool === '50m' ? `, ${fmt(c.real)} en 50 m pasado a 25` : ''}`, c: fmt(c.cs), d: dif(mj - c.cs), k: dc(mj - c.cs) || 'igual'}] : []), ...(rfen ? [{a: 'Ver todos sus entrenos', go: () => { closeEvo(); location.hash = `#nadador/${rfen}/entrenos?ev=${encodeURIComponent(ev)}`; }}] : [])]}, {t: 'Día a día', F: V.map((x, i) => ({a: corto(x.d), b: `${x.L.length > 1 ? `Media ${fmt(x.md)}. ` : ''}${x.L.map(t => fmt(t.cs)).join(' · ')}`, c: fmt(x.m), d: i ? dif(x.m - V[i - 1].m) : 'primer día', k: i ? dc(x.m - V[i - 1].m) || 'igual' : 'igual', go: () => ENTP.abreDia(x.L, nom, false)})).reverse()}]); }

  /* sus competiciones en esa prueba, en piscina de 25 m, desde un día dado: para ponerlas en la misma gráfica que los entrenos */
  function carreras(s, ev, desde) { const e = (s && s.ev || []).find(x => x.e === ev); return (e && e.h || []).filter(x => !x[8] && x[0] >= desde).map(x => ({d: x[0], real: x[1], pool: x[2], cs: x[2] === '25m' ? x[1] : x[2] === '50m' ? conv(x[1], '50m', '25m', s.g, ev) : null})).filter(x => x.cs != null).sort((a, b) => a.d < b.d ? -1 : 1); }
  /* todas sus pruebas en una lista: mejor entreno, cuánto ha cambiado y a cuánto está de competición */
  function pruebas(s, T) { return [...por(T.filter(t => t.ev && !t.rota), t => t.ev)].map(([ev, X]) => { const f = matriz(X, ev, 'mejor').F[0], m = Math.min(...X.map(t => t.cs)), c = entMejorCompeticion(s, ev); return {ev, m, d: f.d, n: new Set(X.map(t => t.dia)).size, c: c ? m - c.cs : null}; }).sort((a, b) => b.n - a.n); }
  return {refs, lado, matriz, lineas, montaDia, montaGrupo, historia, carreras, pruebas, plat, dif, dc, corto};
})();
