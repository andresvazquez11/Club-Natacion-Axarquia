/* ── Relevos del club ──
   El equipo se monta aquí, en el navegador, con las marcas de cada ficha y los resultados provisionales de la FAN: cambia en cuanto se
   carga una competición. Python (relevos.py) solo deja los totales de los demás clubes, con estos mismos dos criterios:
     act  la mejor marca de ESTA temporada; si aún no ha nadado esa prueba, la mejor de los últimos 14 meses (sale señalada)
     14m  la mejor marca de los últimos 14 meses (regla «suma de tiempos» para inscribir). Es el modo predeterminado en toda la web */
const REL = DATA.relevos || {cats: []};
const REL_EST = ['Espalda', 'Braza', 'Mariposa', 'Libre'];
let REL_PROV = new Map(), REL_PROV_T = 0, REL_MEMO = new Map();   // provisionales: id → [[prueba, cs, piscina, fecha, competición]]

/* La RFEN a veces da dos códigos a la misma persona (mismo nombre, año y sexo): aquí cuenta una sola vez, con las marcas de los dos y el código más reciente */
const REL_COD = new Map();
{ const G = new Map();
  DATA.swimmers.forEach(s => { const k = sinAc(s.n).split(/\s+/).sort().join(' ') + '|' + s.y + s.g; G.set(k, [...(G.get(k) || []), s]); });
  G.forEach(L => { L.sort((a, b) => (a.last || '') < (b.last || '') ? 1 : -1); L.forEach(s => REL_COD.set(s.id, L)); }); }
const relCodigos = s => REL_COD.get(s.id) || [s], relPrincipal = s => relCodigos(s)[0];

/* Marcas provisionales del club que las fichas aún no tienen. comps = [{titulo, piscina, fecha, pruebas: [{nombre, fecha, filas: [[rfen, cs]]}]}] */
function relJuntarProv(comps) {
  const out = new Map();
  comps.forEach(c => { if (!/^(25|50)m$/.test(c.piscina || '')) return;
    c.pruebas.forEach(p => { if (!/^\d+ [A-Za-zÁÉÍÓÚáéíóú]+$/.test(p.nombre || '')) return;
      const fecha = p.fecha || c.fecha;
      p.filas.forEach(([rf, cs]) => { const s0 = rf && SW[String(rf)]; if (!s0 || !(cs > 0)) return; const s = relPrincipal(s0);
        const h = relCodigos(s).flatMap(x => x.ev.filter(y => y.e === p.nombre).flatMap(y => y.h)).filter(x => !x[11]), ya = L => L.some(x => x[1] === cs && x[2] === c.piscina && Math.abs(Date.parse(x[0]) - Date.parse(fecha)) < 4 * 864e5);
        if (ya(h)) return;                                                   // la RFEN ya la tiene
        const L = out.get(String(s.id)) || []; if (L.some(x => x[0] === p.nombre && x[1] === cs && x[2] === c.piscina)) return;
        L.push([p.nombre, cs, c.piscina, fecha, c.titulo || '']); out.set(String(s.id), L); }); }); });
  return out;
}
/* Lee el directo y las competiciones guardadas de los últimos 60 días. Devuelve true si algo ha cambiado. */
async function relCargarProv() {
  if (Date.now() - REL_PROV_T < 60e3) return false;
  REL_PROV_T = Date.now();
  const comps = [], lim = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  try {
    const d = typeof dirCargar === 'function' ? await dirCargar(false) : null;
    ((d || {}).competiciones || []).forEach(c => { const L = c.lenex; if (!L || !L.pruebas) return;
      comps.push({titulo: c.titulo, piscina: {'25 m': '25m', '50 m': '50m'}[L.piscina] || '', fecha: c.desde,
        pruebas: L.pruebas.map(p => ({nombre: p.nombre, fecha: p.fecha, filas: (p.filas || []).filter(f => f.t && !f.estado).map(f => [f.rfen, f.t])}))}); });
    if (typeof carIndice === 'function') {
      const cs = await Promise.all(carLista(await carIndice()).filter(x => String(x[2]) >= lim).map(x => carCompeticion(x[0])));
      cs.forEach(c => { if (c) comps.push({titulo: c.titulo, piscina: c.piscina, fecha: c.fecha,
        pruebas: c.pruebas.map(p => ({nombre: p.nombre, fecha: p.fecha, filas: p.filas.filter(f => f[5] && !f[8]).map(f => [f[9], f[5]])}))}); });
    }
  } catch (e) { return false; }                                                     // sin conexión: se queda lo que hubiera
  const nuevas = relJuntarProv(comps), firma = m => JSON.stringify([...m].sort());
  if (firma(nuevas) === firma(REL_PROV)) return false;
  REL_PROV = nuevas; REL_MEMO = new Map();
  return true;
}
/* (la suma de tiempos de un relevo se hace con pruebas individuales: las primeras postas, x[11], no cuentan aquí)
   Marca con la que cuenta un nadador en una prueba: {t: total en la piscina del modo, cs, pl, f: fecha, ant: es de antes de esta temporada, prov} */
function relMarca(s, ev, pl, modo) {
  const H = [...relCodigos(s).flatMap(x => x.ev.filter(e => e.e === ev).flatMap(e => e.h)).filter(x => !x[8] && !x[11]).map(x => [x[1], x[2], x[0], false]), ...(REL_PROV.get(String(s.id)) || []).filter(x => x[0] === ev).map(x => [x[1], x[2], x[3], true])];
  let b = null;
  H.forEach(([cs, p, f, prov]) => { if (f < REL.desde || !/^(25|50)m$/.test(p) || (pl !== 'mix' && p !== pl)) return;
    const t = pl === 'mix' ? pasarPiscina(cs, p, '50m', s.g, ev) : cs; if (t === null) return;
    const ant = f < REL.temp, x = {t, cs, pl: p, f, ant, prov};
    if (!b || (modo === 'act' && ant !== b.ant ? !ant : t < b.t || (t === b.t && f < b.f))) b = x; });
  return b;
}
/* Postas [[prueba, sexo]…] y, en los mixtos de estilos, todos los repartos de 2 chicos y 2 chicas */
function relPatas(r) {
  const evs = r.tipo === 'L' ? Array(4).fill(`${r.d} Libre`) : REL_EST.map(e => `${r.d} ${e}`);
  if (r.g !== 'X') return [evs.map(e => [e, r.g])];
  if (r.tipo === 'L') return [evs.map((e, k) => [e, k < 2 ? 'M' : 'F'])];
  const out = []; for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) out.push(evs.map((e, k) => [e, k === a || k === b ? 'M' : 'F']));
  return out;
}
/* Mejor equipo con las postas «pos» sin los nadadores usados: con los 4 mejores de cada posta basta */
function relResolver(pata, cand, pos, usados) {
  let mejor = null;
  const rec = (j, tot, eq) => { if (mejor && tot >= mejor.tot) return;
    if (j === pos.length) { mejor = {tot, eq: [...eq]}; return; }
    const L = (cand[pata[pos[j]].join('|')] || []).filter(x => !usados.has(x.s.id)).slice(0, 4);
    for (const x of L) { usados.add(x.s.id); eq.push(x); rec(j + 1, tot + x.m.t, eq); eq.pop(); usados.delete(x.s.id); } };
  rec(0, 0, []);
  return mejor;
}
/* Rivales de un relevo por nivel: {ma, an, es: [[total, club o '']…]} */
function relRivales(rv) {
  const out = {ma: [], an: [], es: []}, nom = new Map(); let tot = 0;
  for (let i = 0; i < ((rv || {}).n || []).length; i += 2) nom.set(rv.n[i], REL.clubes[rv.n[i + 1]]);
  ((rv || {}).t || []).forEach((v, k) => { tot += v >> 2; const x = [tot, nom.get(k) || '']; out.es.push(x); if (v & 1) out.an.push(x); if (v & 2) out.ma.push(x); });
  return out;
}
/* Nadadores de la categoría que pueden ir en el relevo y, por posta («100 Libre|M»), los que tienen marca, del más rápido al más lento */
function relCand(c, r, pl, modo) {
  const patas = relPatas(r), cand = {}, S = DATA.swimmers.filter(s => relPrincipal(s) === s && c.yrs.includes(s.y) && (r.g === 'X' || s.g === r.g));
  new Set(patas.flat().map(x => x.join('|'))).forEach(q => { const [ev, g] = q.split('|');
    cand[q] = S.filter(s => s.g === g).map(s => ({s, m: relMarca(s, ev, pl, modo)})).filter(x => x.m).sort((a, b) => a.m.t - b.m.t || a.s.id - b.s.id); });
  return {patas, cand, S};
}
/* Por qué el más rápido en un estilo nada otro (solo relevos de estilos con equipo completo):
   [{s, t: su total en ese estilo, ev, va: el estilo que nada, mas: centésimas que perdería el equipo si nadara ev; null = no habría equipo}] */
function relPorque(c, r, pl = 'mix', modo = '14m') {
  const P = relCalc(c, r, pl, modo); if (r.tipo !== 'E' || !P.tot) return [];
  const {patas, cand} = relCand(c, r, pl, modo), out = [];
  P.eq.forEach((x, i) => { const g = SW[String(x[0])].g, a = cand[x[2] + '|' + g][0], va = a && P.eq.find(y => y[0] === a.s.id);
    if (!va || a.s.id === x[0] || a.m.t >= x[3]) return;
    const T = patas.filter(p => p[i][1] === g).map(p => relResolver(p, cand, [0, 1, 2, 3].filter(j => j !== i), new Set([a.s.id]))).filter(Boolean).map(y => y.tot + a.m.t);
    out.push({s: a.s, t: a.m.t, ev: x[2], va: va[2], mas: T.length ? Math.min(...T) - P.tot : null}); });
  return out;
}
/* Un relevo de una categoría: {tot, tot25, eq, falta, lv, min}. eq = [id, nombre, prueba, total, fecha, marca, piscina, equivalente en 25 m, ¿de antes?, ¿provisional?] */
function relCalc(c, r, pl = 'mix', modo = '14m') {
  const k = [c.key, relId(r), pl, modo].join('|'); if (REL_MEMO.has(k)) return REL_MEMO.get(k);
  const {patas, cand, S} = relCand(c, r, pl, modo);
  let mejor = null; patas.forEach(pata => { const x = relResolver(pata, cand, [0, 1, 2, 3], new Set()); if (x && (!mejor || x.tot < mejor.tot)) mejor = Object.assign(x, {pata}); });
  const fila = (x, ev) => [x.s.id, x.s.n, ev, x.m.t, x.m.f, x.m.cs, x.m.pl, pl === 'mix' ? pasarPiscina(x.m.t, '50m', '25m', x.s.g, ev) : null, x.m.ant, x.m.prov];
  let eq = [];
  if (mejor) eq = mejor.eq.map((x, i) => fila(x, mejor.pata[i][0]));
  else { const us = new Set(); patas[0].forEach(q => { const x = (cand[q.join('|')] || []).find(y => !us.has(y.s.id)); if (x) { us.add(x.s.id); eq.push(fila(x, q[0])); } }); }
  // qué le falta a cada uno para entrar
  const dentro = new Set(eq.map(x => x[0])), falta = [];
  S.filter(s => !dentro.has(s.id)).forEach(s => { let b = null;
    patas.forEach(pata => pata.forEach(([ev, g], i) => { if (g !== s.g) return;
      const m = (cand[ev + '|' + g].find(x => x.s.id === s.id) || {}).m || null; let need = null;
      if (mejor) { const resto = relResolver(pata, cand, [0, 1, 2, 3].filter(j => j !== i), new Set([s.id])); if (!resto) return; need = mejor.tot - resto.tot; }
      const gap = m && need !== null ? m.t - need : null, o = gap !== null ? gap : need === null && m ? 0 : 1e7;
      if (!b || o < b.o) b = {o, f: [s.id, ev, m ? m.t : null, need, gap, m && pl === 'mix' ? m.cs : undefined, m && pl === 'mix' ? m.pl : undefined]}; }));
    if (b) falta.push(b.f); });
  falta.sort((a, b) => (a[4] === null) - (b[4] === null) || (a[4] ?? 0) - (b[4] ?? 0) || (a[2] === null) - (b[2] === null));
  const riv = relRivales(((r.rv || {})[modo] || {})[pl]), lv = {};
  for (const n of ['ma', 'an', 'es']) { const L = riv[n], pos = mejor ? 1 + L.filter(x => x[0] < mejor.tot).length : null;
    const F = L.slice(0, 10).map(x => [0, x[1], x[0], 0]); if (mejor) F.splice(Math.min(pos - 1, F.length), 0, [pos, 'C.N. AXARQUIA', mejor.tot, 1]);
    F.forEach((x, i) => { if (!x[0]) x[0] = i + 1; });
    lv[n] = {pos, t: L.length + (mejor ? 1 : 0), rows: F.filter(x => x[3] || x[0] <= 10)}; }
  const t25 = eq.map(x => x[7]);
  const P = {tot: mejor ? mejor.tot : null, tot25: pl === 'mix' && mejor && !t25.includes(null) ? t25.reduce((a, b) => a + b, 0) : null, eq, falta: falta.slice(0, 12), lv,
    min: r.min ? (pl === 'mix' ? r.min : r.min[pl]) : null};
  REL_MEMO.set(k, P); return P;
}
