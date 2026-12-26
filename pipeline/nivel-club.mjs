// «El nivel del club»: puesto del CNA entre los clubes por nivel medio de sus nadadores (ranking RFEN completo de la 25-26, de 8 a 18 años).
// Cada marca vale el % de nadadores de su edad, sexo y piscina a los que gana; cada nadador, la media de sus pruebas; cada club, la media de sus nadadores.
// Solo cuentan los grupos con 100 nadadores o más, y los clubes con un mínimo (MIN) para que uno con cuatro buenos no salga primero.
export const MIN = {club: 40, cat: 15, est: 30};
const AND = /^(almer[ií]a|c[aá]diz|c[oó]rdoba|granada|huelva|ja[eé]n|m[aá]laga|sevilla)$/i, CNA = c => /AXARQ/.test(c), media = v => v.reduce((a, b) => a + b, 0) / v.length;
export const CATS = [['Prebenjamín', 8, 9], ['Benjamín', 10, 11], ['Alevín', 12, 13], ['Infantil', 14, 15], ['Júnior', 16, 18]], ESTS = ['Libre', 'Espalda', 'Braza', 'Mariposa', 'Estilos'];
const bonito = c => c.replace(/\.(?=[A-ZÑÁÉÍÓÚ]{3})/g, '. ').replace(/\p{Lu}{2,}/gu, w => /^(DE|DEL|Y)$/.test(w) ? w.toLowerCase() : /^(CN|CD|NC|UCAM|EMT)$/.test(w) ? w : w[0] + w.slice(1).toLowerCase()).replace(/^\p{Ll}/u, x => x.toUpperCase());
export function nivelClub(base) {
  const G = new Map(), P = new Map();
  for (const m of base) { const e = 2026 - m.fecha_nacimiento, v = +m.valor_original; if (!v || e < 8 || e > 18 || !m.club) continue;
    const k = `${m.genero}|${m.estilo}|${m.id_tipo_piscina}|${e}`; if (!G.has(k)) G.set(k, new Map()); const d = G.get(k); d.set(m.profile_id, Math.min(d.get(m.profile_id) ?? Infinity, v)); P.set(m.profile_id, {club: m.club, prov: m.provincia || '', e, x: []}); }
  let marcas = 0, rapidas = 0; const conRapida = new Set();
  for (const [k, d] of G) { if (d.size < 100) continue; const v = [...d.values()].sort((a, b) => a - b), n = v.length, ini = new Map(), fin = new Map(); v.forEach((t, i) => { if (!ini.has(t)) ini.set(t, i); fin.set(t, i + 1); });
    const est = k.split('|')[1].split(' ').pop(); for (const [p, t] of d) { const q = P.get(p); q.x.push([100 * (1 - (ini.get(t) + fin.get(t)) / 2 / n), est]); if (CNA(q.club)) { marcas++; if (ini.get(t) < n * .1) { rapidas++; conRapida.add(p); } } } }
  const N = [...P.values()].filter(p => p.x.length); N.forEach(p => { p.m = media(p.x.map(x => x[0])); });
  const pr = {}; N.forEach(p => { const c = pr[p.club] ||= [0, 0]; c[0]++; if (AND.test(p.prov)) c[1]++; }); const esAnd = c => pr[c][1] > pr[c][0] / 2;
  const tabla = (L, val, min) => { const C = {}; for (const p of L) { const v = val(p); if (v !== null) (C[p.club] ||= []).push(v); } const T = Object.entries(C).filter(([, v]) => v.length >= min).map(([c, v]) => [c, media(v), v.length]).sort((a, b) => b[1] - a[1]), i = T.findIndex(x => CNA(x[0])); return {T, pos: i + 1, t: T.length}; };
  const corta = r => ({pos: r.pos, t: r.t, top: r.T.slice(0, Math.max(8, Math.min(r.pos, 12))).map(([c, v, n]) => [bonito(c), +v.toFixed(1), n, +CNA(c)])}), m = p => p.m, fila = (l, r) => r.pos ? [l, r.pos, r.t] : null;
  const es = tabla(N, m, MIN.club), yo = es.T[es.pos - 1]; if (!yo) return null;
  return {temp: '25-26', min: MIN, media: Math.round(yo[1]), nad: yo[2], es: corta(es), an: corta(tabla(N.filter(p => esAnd(p.club)), m, MIN.club)), marcas: [rapidas, marcas], conRapida: conRapida.size,
    cats: CATS.map(([l, a, z]) => fila(l, tabla(N.filter(p => p.e >= a && p.e <= z), m, MIN.cat))).filter(Boolean),
    ests: ESTS.map(s => fila(s, tabla(N, p => { const v = p.x.filter(x => x[1] === s); return v.length ? media(v.map(x => x[0])) : null; }, MIN.est))).filter(Boolean)};
}
