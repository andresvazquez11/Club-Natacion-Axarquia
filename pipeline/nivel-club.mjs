// «El nivel del club»: puesto del CNA según cuántos de sus nadadores son más rápidos que lo normal para su edad (ranking RFEN completo de la 25-26, de 8 a 18 años).
// Cada marca vale el % de nadadores de su edad, sexo y piscina a los que gana; un nadador es «más rápido que lo normal» si la media de sus pruebas pasa del 50 %.
// Solo cuentan los grupos con 100 nadadores o más, y los clubes con un mínimo (MIN) para que uno con cuatro buenos no salga primero.
export const MIN = {club: 40, cat: 15, est: 30};
const AND = /^(almer[ií]a|c[aá]diz|c[oó]rdoba|granada|huelva|ja[eé]n|m[aá]laga|sevilla)$/i, CNA = c => /AXARQ/.test(c), media = v => v.reduce((a, b) => a + b, 0) / v.length;
export const CATS = [['Prebenjamín', 8, 9], ['Benjamín', 10, 11], ['Alevín', 12, 13], ['Infantil', 14, 15], ['Júnior', 16, 18]], ESTS = ['Libre', 'Espalda', 'Braza', 'Mariposa', 'Estilos'];
const bonito = c => c.replace(/\.(?=[A-ZÑÁÉÍÓÚ]{3})/g, '. ').replace(/\p{Lu}{2,}/gu, w => /^(DE|DEL|Y)$/.test(w) ? w.toLowerCase() : /^(CN|CD|NC|UCAM|EMT)$/.test(w) ? w : w[0] + w.slice(1).toLowerCase()).replace(/^\p{Ll}/u, x => x.toUpperCase());
// Clubes conocidos con los que nos comparamos en «Nuestros destacados» y en la película
export const RIV = [['Real Canoe', /^REAL CANOE/], ['Navial', /^NAVIAL/], ['Sabadell', /^C\.N\. SABADELL/]];
export function nivelClub(base, fin = 2026, temp = '25-26') {
  const G = new Map(), P = new Map();
  for (const m of base) { const e = fin - m.fecha_nacimiento, v = +m.valor_original; if (!v || e < 8 || e > 18 || !m.club) continue;
    const k = `${m.genero}|${m.estilo}|${m.id_tipo_piscina}|${e}`; if (!G.has(k)) G.set(k, new Map()); const d = G.get(k); d.set(m.profile_id, Math.min(d.get(m.profile_id) ?? Infinity, v)); P.set(m.profile_id, {id: m.profile_id, n: m.nombre, g: m.genero, club: m.club, prov: m.provincia || '', e, x: []}); }
  let marcas = 0, rapidas = 0;
  for (const [k, d] of G) { if (d.size < 100) continue; const v = [...d.values()].sort((a, b) => a - b), n = v.length, ini = new Map(), fin = new Map(); v.forEach((t, i) => { if (!ini.has(t)) ini.set(t, i); fin.set(t, i + 1); });
    const est = k.split('|')[1].split(' ').pop(); for (const [p, t] of d) { const q = P.get(p); q.x.push([100 * (1 - (ini.get(t) + fin.get(t)) / 2 / n), est]); if (CNA(q.club)) { marcas++; if (ini.get(t) < n * .1) rapidas++; } } }
  // puesto en cada prueba, como en las fichas: la mejor marca de cada uno, sea en 25 o en 50 m
  const J = new Map(); for (const [k, d] of G) { const [g, s, pi, e] = k.split('|'), z = `${g}|${s}|${e}`; if (!J.has(z)) J.set(z, new Map()); const j = J.get(z); for (const [p, t] of d) if (!j.has(p) || t < j.get(p)[0]) j.set(p, [t, pi]); }
  for (const [k, j] of J) { if (j.size < 100) continue; const v = [...j.values()].map(x => x[0]).sort((a, b) => a - b), pu = new Map(); v.forEach((t, i) => { if (!pu.has(t)) pu.set(t, i + 1); }); for (const [p, [t, pi]] of j) { const q = P.get(p); (q.r ||= []).push([k.split('|')[1], pi, pu.get(t), v.length, t]); q.b = Math.min(q.b ?? 1, pu.get(t) / v.length); } }
  const N = [...P.values()].filter(p => p.x.length); N.forEach(p => { p.m = media(p.x.map(x => x[0])); });
  const pr = {}; N.forEach(p => { const c = pr[p.club] ||= [0, 0]; c[0]++; if (AND.test(p.prov)) c[1]++; }); const esAnd = c => pr[c][1] > pr[c][0] / 2;
  const tabla = (L, val, min) => { const C = {}; for (const p of L) { const v = val(p); if (v !== null) (C[p.club] ||= []).push(v > 50 ? 1 : 0); }
    const T = Object.entries(C).filter(([, v]) => v.length >= min).map(([c, v]) => [c, 100 * media(v), v.length]).sort((a, b) => b[1] - a[1] || b[2] - a[2]), puesto = v => 1 + T.filter(x => x[1] > v + 1e-9).length, yo = T.find(x => CNA(x[0]));
    return {T: T.map(x => [...x, puesto(x[1])]), mas: yo ? Math.round(yo[1] * yo[2] / 100) : 0, nad: yo ? yo[2] : 0, pos: yo ? puesto(yo[1]) : 0, t: T.length}; };      // los empatados comparten puesto
  const corta = r => ({pos: r.pos, t: r.t, top: r.T.slice(0, Math.max(8, Math.min(r.pos, 12))).map(([c, v, n, q]) => [bonito(c), +v.toFixed(1), n, +CNA(c), q])}), m = p => p.m, fila = (l, r) => r.pos ? [l, r.pos, r.t, r.mas, r.nad] : null;
  const es = tabla(N, m, MIN.club), yo = es.T.find(x => CNA(x[0])); if (!yo) return null;
  const nuestros = N.filter(p => CNA(p.club));
  // destacados: el sitio de cada uno entre todos los de su edad y sexo, con todas sus pruebas juntas. q = .03 → entre el 3 % más rápido
  const ES = {}; N.forEach(p => (ES[p.g + p.e] ||= []).push(p)); Object.values(ES).forEach(L => L.sort((a, b) => b.m - a.m).forEach((p, i) => { p.q = (i + 1) / L.length; p.pos = i + 1; p.tot = L.length; }));
  const en = c => p => p.q <= c ? 100 : 0, d3 = tabla(N, en(.03), MIN.club), d10 = tabla(N, en(.1), MIN.club), de = (T, re) => T.find(x => re.test(x[0])), rival = T => RIV.map(([n, re]) => { const x = de(T, re); return x ? [n, +x[1].toFixed(1), x[2], x[3], Math.round(x[1] * x[2] / 100)] : null; }).filter(Boolean);
  const dest = {n: d3.mas, nad: d3.nad, pos: d3.pos, t: d3.t, una: nuestros.filter(p => p.b <= .03).length, n10: d10.mas, pos10: d10.pos, riv: rival(d3.T), lista: nuestros.filter(p => p.q <= .03).sort((a, b) => a.q - b.q).map(p => [p.id, p.e]),
    cats: CATS.map(([l, a, z]) => fila(l, tabla(N.filter(p => p.e >= a && p.e <= z), en(.1), MIN.cat))).filter(Boolean)};
  // el detalle de cada nadador nuestro va aparte (panel/nivel.json) y solo se carga al pulsar
  const det = nuestros.map(p => ({id: p.id, e: p.e, m: +p.m.toFixed(4), q: +(100 * p.q).toFixed(4), b: +(100 * p.b).toFixed(4), pos: p.pos, tot: p.tot, s: Object.fromEntries(ESTS.map(s => [s, p.x.filter(x => x[1] === s).map(x => x[0])]).filter(x => x[1].length).map(([s, v]) => [s, +media(v).toFixed(4)])), x: p.r.sort((a, b) => a[2] / a[3] - b[2] / b[3])}));
  return {temp, det, dest, riv: rival(es.T), min: MIN, pct: Math.round(yo[1]), nad: yo[2], mas: nuestros.filter(p => p.m > 50).length, esp: Math.round(100 * N.filter(p => p.m > 50).length / N.length), es: corta(es), an: corta(tabla(N.filter(p => esAnd(p.club)), m, MIN.club)), marcas: [rapidas, marcas],
    cats: CATS.map(([l, a, z]) => fila(l, tabla(N.filter(p => p.e >= a && p.e <= z), m, MIN.cat))).filter(Boolean),
    ests: ESTS.map(s => fila(s, tabla(N, p => { const v = p.x.filter(x => x[1] === s); return v.length ? media(v.map(x => x[0])) : null; }, MIN.est))).filter(Boolean)};
}
// una temporada en corto, para la evolución: [% y cuántos, puesto en España y Andalucía, destacados, los otros clubes]
export const resumen = (n, t) => ({t, pct: n.pct, mas: n.mas, nad: n.nad, esp: n.esp, es: [n.es.pos, n.es.t], an: [n.an.pos, n.an.t], d3: n.dest.n, riv: Object.fromEntries(n.riv.map(x => [x[0], [Math.round(x[1]), x[3], x[4], x[2]]]))});
