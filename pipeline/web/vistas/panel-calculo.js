/* Cálculos del panel del nadador (sin pantalla). Los usan la web y pipeline/panel.mjs; se prueban con node (tests/panel.test.mjs). */
(function (G) {
  const dos = n => String(n).padStart(2, '0');
  const fmt = cs => { cs = Math.round(cs); const m = Math.floor(cs / 6000), s = Math.floor(cs % 6000 / 100), c = cs % 100; return (m ? m + ':' + dos(s) : s) + '.' + dos(c); };
  const seg = cs => (Math.abs(cs) / 100).toFixed(2) + '\u00a0s';
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const dia = f => `${+f.slice(8)} ${MES[+f.slice(5, 7) - 1]} ${f.slice(0, 4)}`, diaC = f => `${+f.slice(8)} ${MES[+f.slice(5, 7) - 1]}`;
  const nomT = t => t.slice(0, 2) + '-' + t.slice(2);
  const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  /* día dentro de la temporada: 0 = 1 de septiembre */
  const diaTemp = (f, t) => dias('20' + t.slice(0, 2) + '-09-01', f);
  const fechaTemp = (d, t) => new Date(Date.parse('20' + t.slice(0, 2) + '-09-01') + d * 864e5).toISOString().slice(0, 10);

  /* mejor marca de una prueba con condiciones */
  const mejor = (s, ev, pool, {t, desde, hasta, antes} = {}) => (s.evs[ev] || []).reduce((b, m) =>
    m[2] === pool && (!t || m[4] === t) && (!desde || m[0] >= desde) && (!hasta || m[0] <= hasta) && (!antes || m[0] < antes) && (!b || m[1] < b[1]) ? m : b, null);

  const interp = (x, P) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [a, u] = P[i - 1], [b, v] = P[i]; return b > a ? u + (v - u) * (x - a) / (b - a) : v; } return P[P.length - 1][1]; };
  /* parte de los nadadores parecidos que bajó de «meta» al año siguiente, ya corregida con el historial del club */
  function prob(s, ev, pool, meta, cal) {
    const f = s.fan[ev + '|' + pool]; if (!f) return null;
    const q = f.q; let r;
    if (meta < q[0]) r = 0; else if (meta >= q[20]) r = 1; else { let i = 0; while (q[i + 1] <= meta) i++; r = (i + (q[i + 1] > q[i] ? (meta - q[i]) / (q[i + 1] - q[i]) : 0)) / 20; }
    return {p: interp(r, cal), n: f.n};
  }
  /* marca que se alcanza con una probabilidad dada (inversa de lo anterior) */
  function marcaProb(s, ev, pool, p, cal) {
    const f = s.fan[ev + '|' + pool]; if (!f) return null;
    const inv = cal.map(([a, b]) => [b, a]), r = Math.min(1, interp(p, inv)) * 20, i = Math.min(19, Math.floor(r));
    return Math.round(f.q[i] + (f.q[i + 1] - f.q[i]) * (r - i));
  }
  /* qué parte de la mejora del año se ha conseguido a cada fecha (mes a mes desde el 1 de septiembre): 2.577 mejoras reales de nadadores del club, 2013-2026 */
  const MES_MEJORA = [0, 0, .1, .3, .38, .5, .57, .7, .77, .89, .97, 1, 1].map((v, i) => [i * 30.4, v]);
  /* ritmo propio: en qué momento del año suele mejorar cada nadador. Se mezcla con el del club (peso 12) porque así acierta más
     que con cualquiera de los dos por separado (comprobado con la 25-26, ver ritmo.cjs) */
  function ritmo(s) {
    if (s._r) return s._r; const suma = Array(13).fill(0); let g = 0, n = 0; const ts = [...new Set(Object.values(s.evs).flat().map(m => m[4]))].filter(t => t < '2627').sort();
    for (const ev in s.evs) for (const pool of ['25m', '50m']) for (const t of ts) { const ta = String(+t.slice(0, 2) - 1).padStart(2, '0') + t.slice(0, 2), a = mejor(s, ev, pool, {t: ta}), b = mejor(s, ev, pool, {t}); if (!a || !b || b[1] >= a[1]) continue;
      g += 1 - b[1] / a[1]; n++; for (let m = 0; m < 13; m++) { const c = mejor(s, ev, pool, {t, hasta: fechaTemp(Math.round(m * 30.4), t)}); if (c) suma[m] += Math.max(0, 1 - c[1] / a[1]); } }
    const w = n / (n + 12), P = MES_MEJORA.map(([d, v], m) => [d, n ? w * suma[m] / g + (1 - w) * v : v]);
    return s._r = {n, propio: n ? suma.map(v => v / g) : null, avance: d => interp(d, P)};
  }
  /* competiciones que quedan para su categoría */
  const CATS = {prebenjamin: 'PRE', benjamin: 'BEN', alevin: 'ALE', infantil: 'INF', junior: 'JUN', absoluto: 'ABS', absoluta: 'ABS'};
  function leToca(s, titulo) { const t = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); if (/occidental/.test(t)) return false; const c = (t.match(/[a-z]+/g) || []).map(w => CATS[w]).filter(Boolean); return c.length ? c.includes(s.ck) || (s.ck === 'JUN' && c.includes('ABS')) : ['INF', 'JUN', 'ABS'].includes(s.ck); }
  /* piscina de cada competición: la liga es siempre de 25 m y los campeonatos de Andalucía de 50 m. Si el título lo dice (P25, P50), manda el título.
     Excepciones comprobadas con las marcas de las dos últimas temporadas: Absoluto de verano y 5ª jornada de clubes, 25 m; 3ª y 4ª de clubes, 50 m. */
  function piscinaDe(titulo) {
    const t = String(titulo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), x = t.match(/\bp ?(25|50)\b|\b(25|50) ?m\b/); if (x) return (x[1] || x[2]) + 'm';
    if (/\bliga\b|desafio/.test(t)) return '25m';
    if (/clubes/.test(t)) return /\b[34]ª/.test(titulo) ? '50m' : /\b5ª/.test(titulo) ? '25m' : null;
    if (/larga distancia/.test(t)) return '25m';
    if (/andalucia/.test(t)) return /absoluto/.test(t) && /verano/.test(t) ? '25m' : '50m';
    return /campeonato de espana|cto\.? de espana/.test(t) ? '50m' : null;
  }
  /* equivalencia entre piscinas: tabla de la RFEN (piscinas.js) */
  const pasar = pasarPiscina;
  const otra = p => p === '25m' ? '50m' : '25m';
  /* Hay una previsión para cada piscina y cada una solo cuenta con lo nadado en ella. Mirando las dos juntas vale la de la piscina en la que ha hecho su mejor marca del año:
     con la otra, lo previsto podía salir más lento que lo que ya ha nadado */
  function piscinaPrev(s, ev, pools, base, t) {
    const v = p => { const m = mejor(s, ev, p, {t}); return m ? (p === base ? m[1] : pasar(m[1], p, base, s.g, ev)) || Infinity : Infinity; };
    return pools.reduce((a, p) => !a || v(p) < v(a) ? p : a, null);
  }
  /* las dos piscinas juntas: todas las marcas de una prueba en 25 m (o en 50 m si solo ha nadado en esa). Las pasadas de una a otra llevan la real en m[7] = {cs, pool} */
  function junta(s, ev) {
    const M = s.evs[ev] || [], base = M.some(m => m[2] === '25m') || !M.length ? '25m' : '50m';
    return {base, evs: {[ev]: M.map(m => { if (m[2] === base) return m; const c = pasar(m[1], m[2], base, s.g, ev); return c === null ? null : [m[0], c, base, m[3], m[4], m[5], m[6], {cs: m[1], pool: m[2]}]; }).filter(Boolean)}};
  }

  /* escalones: la marca que tocaría en cada competición hasta la última que sirve, en la piscina en la que se nada.
     metas: {'25m': cs, '50m': cs} o null (sin mínima); validas: su marca válida por piscina; pool: piscina en la que se dibuja la gráfica */
  function plan(s, ev, pool, metas, limite, D, validas) {
    const T = '2627', R = ritmo(s), avance = R.avance, dh = diaTemp(D.hoy, T), hasta = fechaTemp(dh, '2526'), v = o => o ? o[1] : null;
    const C = D.prox.filter(p => p[0] <= limite && leToca(s, p[2])), du = C.length ? diaTemp(C[C.length - 1][0], T) : dh, X = {};
    for (const p of ['25m', '50m']) { const pr = v(mejor(s, ev, p, {t: '2526'})), ac = v(mejor(s, ev, p, {t: T})), n = marcaProb(s, ev, p, .5, D.cal), b = marcaProb(s, ev, p, .2, D.cal);
      X[p] = {prev: pr, act: ac, base: pr || ac ? Math.min(pr || Infinity, ac || Infinity) : null, n, b, meta: (metas && metas[p]) || null, real: !!(pr || ac), antes: v(mejor(s, ev, p, {t: '2526', hasta}))}; }
    if (!X['25m'].real && !X['50m'].real) return null;
    /* Si su marca de la otra piscina, convertida, es mejor que la que tiene en esta, vale más esa: con 2.975 carreras reales de nadadores del club falla de media
       un 2,5 % frente al 3,8 % de partir de la floja. Para una mínima (metas) cuenta la marca real, y la convertida solo mueve la progresión normal. */
    const menor = (x, y) => x && y ? Math.min(x, y) : x || y || null;
    const delante = (a, de, r) => { const cb = de('base'); if (!cb || cb >= a.base) return r; const n = menor(r.n, de('n')); if (metas) return {...r, baseN: cb, nN: n};
      return {...r, real: false, base: cb, n, b: menor(r.b, de('b')), prev: menor(a.prev, de('prev')), act: menor(a.act, de('act'))}; };
    const lleno = {}; for (const p of ['25m', '50m']) { const a = X[p], o = X[otra(p)], q = k => a[k] ?? pasar(o[k], otra(p), p, s.g, ev); lleno[p] = a.real ? delante(a, k => pasar(o[k], otra(p), p, s.g, ev), {...a, n: a.n ?? q('n'), b: a.b ?? q('b'), meta: q('meta')}) : {...a, prev: q('prev'), base: q('base'), n: q('n'), b: q('b'), meta: q('meta')}; }
    const F = {}; for (const p of ['25m', '50m']) { const a = lleno[p]; if (!a.base) continue; const bN = a.baseN || a.base, nN = a.nN || a.n, med = nN === null ? null : Math.min(nN, bN), bue = a.b === null ? null : Math.min(a.b, a.base), fin = metas ? a.meta : bue;
      const frac = (d, z0) => { const x = avance(dh), z = avance(z0); return z > x ? Math.max(0, avance(d) - x) / (z - x) : 1; };
      F[p] = {...a, fin, req: d => fin === null ? null : Math.round(a.base - (a.base - fin) * frac(d, du)), nor: d => med === null ? null : Math.round(bN - (bN - med) * frac(d, 330)),
        ideal: a.prev && fin !== null ? d => Math.round(a.prev - (a.prev - fin) * Math.min(1, avance(d) / avance(du))) : null}; }
    const G0 = F[pool] ? pool : otra(pool), Q = F[G0]; if (!Q) return null;
    const pasos = C.map(c => { const d = diaTemp(c[0], T), p = piscinaDe(c[2]), u = F[p] ? p : G0; return {d, f: c[0], c: c[2], lugar: c[3], amb: c[4], pool: u, sabe: !!p, eq: !F[u].real, req: F[u].req(d), nor: F[u].nor(d), g: {req: Q.req(d), nor: Q.nor(d)}}; });
    const hechas = (s.evs[ev] || []).filter(m => m[4] === T).map(m => ({d: diaTemp(m[0], T), f: m[0], cs: m[1], pool: m[2], c: m[5], toca: F[m[2]] && F[m[2]].ideal ? F[m[2]].ideal(diaTemp(m[0], T)) : null}));
    const ps = ['25m', '50m'], ok = metas && ps.find(p => X[p].meta && validas && validas[p] && validas[p] <= X[p].meta), rep = metas && !ok && ps.find(p => X[p].meta && X[p].base && X[p].base <= X[p].meta);
    return {pool: G0, base: Q.base, prev: Q.prev, act: Q.act, real: Q.real, meta: Q.fin, toca: Q.ideal ? Q.ideal(dh) : null, antes: Q.antes, ideal: Q.ideal, pasos, hechas, dh, du, R, C, logrado: ok || null, repetir: rep || null, marcas: X};
  }
  /* tiempos a los que apuntar en su próxima competición, prueba a prueba. marca: la suya en esa piscina (esta temporada o la pasada); si no tiene, o es peor que la de la otra, de = su marca
     en la otra piscina y hoy = esa marca convertida, para que el tiempo a apuntar se compare siempre con uno de la misma piscina */
  function proxima(s, D) {
    const c = D.prox.find(p => leToca(s, p[2])); if (!c) return null; const p = piscinaDe(c[2]);
    const L = Object.keys(s.evs).map(ev => { const q = plan(s, ev, p || '25m', null, '2027-07-31', D, null); if (!q || !q.pasos.length) return null; const x = q.pasos[0], b = q.marcas[x.pool]; const de = !x.eq ? null : {cs: q.marcas[otra(x.pool)].base, pool: otra(x.pool)};
      return x.nor === null ? null : {ev, pool: x.pool, marca: de ? null : b.base, de, hoy: !de ? b.base : pasar(de.cs, de.pool, x.pool, s.g, ev), eq: x.eq, nor: x.nor, gran: x.req}; }).filter(Boolean);
    return {c, pool: p, L};
  }
  /* respecto a hace un año, a estas mismas alturas: [pruebas comparables, en cuántas va más rápido, cambio medio en %] */
  function haceUnAnyo(s, hoy) {
    const h = fechaTemp(diaTemp(hoy, '2627'), '2526'), L = []; for (const ev in s.evs) for (const p of ['25m', '50m']) { const a = mejor(s, ev, p, {t: '2627'}), b = mejor(s, ev, p, {t: '2526', hasta: h}); if (a && b) L.push({ev, pool: p, a: a[1], b: b[1], pct: (b[1] - a[1]) / b[1] * 100}); }
    return {L, n: L.length, mejor: L.filter(x => x.pct > 0).length, media: L.length ? L.reduce((t, x) => t + x.pct, 0) / L.length : 0};
  }
  const uno = p => p < .03 ? 'Casi nadie' : p >= .7 ? '3 de cada 4' : p >= .58 ? '2 de cada 3' : p >= .42 ? '1 de cada 2' : '1 de cada ' + Math.round(1 / p);
  const nivel = p => p === null ? ['nd', 'Sin datos'] : p >= .5 ? ['p4', 'A tiro'] : p >= .25 ? ['p3', 'Posible'] : p >= .08 ? ['p2', 'Difícil'] : ['p1', 'Lejos'];
  const deCada = p => { if (p < .03) return 'casi ninguno'; if (p >= .7) return `unos 3 de cada 4`; if (p >= .58) return 'unos 2 de cada 3'; if (p >= .42) return 'más o menos la mitad'; return `alrededor de 1 de cada ${Math.round(1 / p)}`; };

  /* filas de un campeonato con mínima, de la más cercana a la más lejana */
  function filas(s, c, cal) {
    return Object.entries(c.min).map(([ev, pools]) => {
      const pp = [], r = {ev, ok: null, gap: null, pct: null, p: null, vieja: null, marca: null};
      for (const pool of ['50m', '25m']) {
        const [A, B, cs, f] = pools[pool], meta = Math.max(A || 0, B || 0) || null; if (!meta) continue;
        if (cs) { if (cs <= meta) { const n = A && cs <= A ? 'A' : 'B', sobra = meta - cs; if (!r.ok || (n === 'A' && r.ok !== 'A') || (n === r.ok && sobra > r.sobra)) Object.assign(r, {ok: n, marca: cs, pool, meta, sobra, fecha: f}); }
          else if (!r.ok) { const pct = (cs / meta - 1) * 100; if (r.pct === null || pct < r.pct) Object.assign(r, {pct, gap: cs - meta, marca: cs, pool, meta, fecha: f}); } }
        const pr = prob(s, ev, pool, meta, cal); if (pr) pp.push(pr);
        const v = mejor(s, ev, pool); if (v && (!cs || v[1] < cs)) { const pc = (v[1] / meta - 1) * 100; if (!r.vieja || pc < r.vieja.pct) r.vieja = {pct: pc, cs: v[1], f: v[0], pool, meta}; }
        if (!r.meta) Object.assign(r, {pool, meta});
      }
      /* las dos piscinas pesan según cuántos casos hay: quedarse con la mejor sería demasiado optimista */
      if (pp.length) { r.n = pp.reduce((a, x) => a + x.n, 0); r.p = pp.reduce((a, x) => a + x.p * x.n, 0) / r.n; }
      return r;
    }).sort((a, b) => orden(a) - orden(b));
  }
  const orden = r => r.ok ? -1000 - r.sobra / r.meta : r.pct !== null ? r.pct : r.vieja ? 200 + r.vieja.pct : 1000;

  /* qué le conviene nadar para un campeonato con mínima */
  function consejos(F) {
    const out = [];
    F.filter(r => !r.ok && r.pct === null && r.vieja && r.vieja.pct <= 0).forEach(r => out.push({ev: r.ev, tipo: 'ya', r}));
    F.filter(r => !r.ok && r.p !== null && r.p >= .08 && !out.some(o => o.ev === r.ev)).sort((a, b) => b.p - a.p).forEach(r => out.push({ev: r.ev, tipo: 'prev', r}));
    return out.slice(0, 3);
  }
  /* puntos AQUA */
  const puntos = (wr, g, ev, pool, cs) => { const w = ((wr[g] || {})[ev] || {})[pool]; return w && cs ? Math.round(1000 * Math.pow(w / cs, 3)) : 0; };

  /* carrera de la que salen los puntos en un campeonato por ranking: vale la que más puntos da, sea de 25 o de 50 m. pts = los del ranking (si se saben, manda la carrera que los da) */
  function carreraPts(wr, s, ev, desde, pts) {
    const w = (wr[s.g] || {})[ev] || {}, val = m => (w[m[2]] || 0) / m[1], L = (s.evs[ev] || []).filter(m => !desde || m[0] >= desde).sort((a, b) => val(b) - val(a) || (a[0] < b[0] ? 1 : -1));
    // a iguales puntos (se redondean), la más rápida
    return (pts && L.find(m => Math.min(Math.abs(puntos(wr, s.g, ev, m[2], m[1]) - pts), Math.abs((m[3] || 0) - pts)) <= 1)) || L[0] || null;
  }
  /* última competición del nadador, con la marca que tenía antes en cada prueba. Con prueba (y piscina), la última en la que nadó esa prueba */
  function ultima(s, prueba, pool) {
    const todas = Object.entries(s.evs).filter(([ev]) => !prueba || ev === prueba).flatMap(([ev, l]) => l.filter(m => !pool || m[2] === pool).map(m => ({ev, f: m[0], cs: m[1], pool: m[2], pts: m[3], comp: m[5], lugar: m[6]}))); if (!todas.length) return null;
    const u = todas.reduce((a, b) => b.f > a.f || (prueba && b.f === a.f && b.cs < a.cs) ? b : a), R = todas.filter(x => x.comp === u.comp && dias(x.f, u.f) < 6), ini = R.reduce((a, b) => b.f < a ? b.f : a, u.f), par = (s.ult && Math.abs(dias(s.ult.c[1], ini)) < 6) ? s.ult : null;
    const vis = new Map(); R.forEach(r => { const k = r.ev + r.pool; if (!vis.has(k) || r.cs < vis.get(k).cs) vis.set(k, r); });
    const carreras = [...vis.values()].map(r => { const a = mejor(s, r.ev, r.pool, {antes: ini}), p = par && par.r.find(x => x[2] === r.ev && x[4] === r.cs);
      return {...r, antes: a ? a[1] : null, antesF: a ? a[0] : null, par: p ? p[5] : null, puesto: p ? p[6] : null, gan: p && p[9] ? p[9][1] : null}; });
    return {comp: u.comp, fecha: ini, lugar: u.lugar, pool: u.pool, carreras, txt: par ? par.txt : null};
  }
  G.PNL = {junta, piscinaPrev, piscinaDe, pasar, otra, proxima, haceUnAnyo, plan, ritmo, MES_MEJORA, leToca, uno, fmt, seg, dia, diaC, nomT, dias, diaTemp, fechaTemp, mejor, prob, marcaProb, nivel, deCada, filas, consejos, puntos, carreraPts, ultima, interp};
})(typeof window === 'undefined' ? globalThis : window);
