// Datos del panel del nadador y del club: panel/<id>.json (uno por nadador, se carga solo el que se mira) y panel/club.json.
// Se ejecuta DESPUÉS de generar.py y de prevision.py (lee prevision.json, referentes.json, club.html, historial.json, comparar.json, parciales.json, analisis.json y directo.json). Uso: node pipeline/panel.mjs
import fs from 'fs'; import zlib from 'zlib'; import vm from 'vm'; import path from 'path';
import {nivelClub, resumen} from './nivel-club.mjs';
const AQUI = import.meta.dirname, W = process.argv[2] || path.join(AQUI, '..'), SAL = path.join(W, 'panel'), rd = f => fs.readFileSync(path.join(W, f), 'utf8'), js = f => JSON.parse(rd(f));
const html = rd('club.html'), ini = html.match(/(?:const|let|var)\s+DATA\s*=\s*/);
const DATA = (() => { let i = ini.index + ini[0].length, d = 0, q = false, j = i; for (;; j++) { const c = html[j]; if (q) { if (c === '\\') j++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{' || c === '[') d++; else if ((c === '}' || c === ']') && --d === 0) break; } return JSON.parse(html.slice(i, j + 1)); })();
const H = js('historial.json'), C = js('comparar.json'), PAR = js('parciales.json'), AN = js('analisis.json'), DIR = js('directo.json'), MOD = JSON.parse(fs.readFileSync(path.join(AQUI, 'prevision.json'))), REF = JSON.parse(fs.readFileSync(path.join(AQUI, 'referentes.json'))), CAL = [[0, 0], [1, 1]];   // el modelo ya da probabilidades examinadas con temporadas pasadas
// las mismas reglas de campeonatos que usa la web
const com = rd('pipeline/web/comunes.js'), minAle = com.slice(com.indexOf('const MIN_FUENTE'), com.indexOf('const LV'));
const ctx = vm.createContext({}); vm.runInContext(minAle + rd('pipeline/web/minimas_ctos.js') + rd('pipeline/web/vistas/ctos.js') + ';this.R={MINIMAS,MIN_DESDE,MIN_HASTA,ctosDe,minimasCto,mejorEnPeriodo}', ctx);
vm.runInThisContext(rd('pipeline/web/tiempos.js')); vm.runInThisContext(rd('pipeline/web/piscinas.js')); vm.runInThisContext(rd('pipeline/web/vistas/panel-calculo.js')); const PNL = globalThis.PNL;
const R = ctx.R, HOY = DATA.fecha.split('/').reverse().join('-'), T = '2627', TA = '2526';
const TEMPS = ['1314','1415','1516','1617','1718','1819','1920','2021','2122','2223','2324','2425','2526','2627'];

// parejas «marca de una temporada → marca de la siguiente» de todos los nadadores
const PAREJAS = new Map();
for (const [id, t] of Object.entries(C.t)) { const [, , g, y] = C.d[id];
  for (let i = 0; i < TEMPS.length - 2; i++) { const a = t[TEMPS[i]], b = t[TEMPS[i + 1]]; if (!a || !b) continue;
    for (const ev in a) if (b[ev]) [0, 1].forEach(k => { if (!a[ev][k] || !b[ev][k]) return;
      const key = [g, ev, k ? '50m' : '25m', 2000 + +TEMPS[i + 1].slice(2) - y].join('|'); if (!PAREJAS.has(key)) PAREJAS.set(key, []); PAREJAS.get(key).push([a[ev][k], b[ev][k]]); }); } }
// nadadores de su edad que venían de una marca parecida: lo que bajaron en un año (en % de su marca)
function parecidos(g, ev, pool, edad, prev) { const base = PAREJAS.get([g, ev, pool, edad].join('|')) || []; let n = []; for (const w of [.015, .025, .04, .06]) { n = base.filter(x => Math.abs(x[0] / prev - 1) <= w); if (n.length >= 40) break; } return n.length < 40 ? null : n.map(x => 1 - x[1] / x[0]).sort((a, b) => a - b); }
const cu = (v, p) => v[Math.round(p * (v.length - 1))];
// franjas por edad: qué tiempo hace el 3, 10, 25, 50 (lo normal), 75 y 90 % más rápido, con TODOS los nadadores del ranking de la 25-26.
// No usar comparar.json para esto: solo tiene a los de «Comparar» (los mejores de cada año más los de Málaga) y lo normal salía demasiado rápido
const EDAD = {}, FRJ = {};   // EDAD: todas las mejores marcas de cada edad, ordenadas
let NIVEL = null, DETN = null;
{ const mej = {}, BASE = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(AQUI, 'base_2526.json.gz')))); NIVEL = nivelClub(BASE); { const h = JSON.parse(fs.readFileSync(path.join(AQUI, 'nivel_historia.json'))); NIVEL.hist = [...h.temps, resumen(NIVEL, '2526')]; NIVEL.fuera = h.fuera; DETN = NIVEL.det; delete NIVEL.det; } for (const m of BASE) { const e = 2026 - m.fecha_nacimiento, v = +m.valor_original; if (!v || e < 8 || e > 18) continue; const d = ((mej[`${m.genero}|${m.estilo}|${m.id_tipo_piscina}`] ||= {})[e] ||= {}); if (!(d[m.profile_id] <= v)) d[m.profile_id] = v; }
  for (const k in mej) { const f = {}; EDAD[k] = {}; for (const e in mej[k]) { const v = EDAD[k][e] = Object.values(mej[k][e]).sort((a, b) => a - b); if (v.length >= 100) f[e] = [.03, .1, .25, .5, .75, .9].map(p => cu(v, p)).concat(v.length); } if (Object.keys(f).length >= 3) FRJ[k] = f; } }
// a cuántos de su edad dejaría atrás con ese tiempo, en %
const porDelante = (k, e, cs) => { const v = (EDAD[k] || {})[e] || []; return v.length >= 60 ? Math.round(100 * (1 - v.filter(x => x < cs).length / v.length)) : null; };
const out = {nPar: [...PAREJAS.values()].reduce((a, l) => a + l.length, 0), nNad: Object.keys(C.d).length, hoy: HOY, cal: CAL, wr: DATA.wr, nad: [], temps: TEMPS};
out.prox = DIR.competiciones.filter(c => c.desde > HOY).sort((a, b) => a.desde < b.desde ? -1 : 1).map(c => [c.desde, c.hasta, c.titulo, c.lugar || '', c.ambito]);

for (const s of DATA.swimmers) {
  const id = String(s.id), ht = (H.temps[id] || {}), evs = {};
  for (const [t, d] of Object.entries(ht)) for (const m of d.m) (evs[m[1]] = evs[m[1]] || []).push([m[0], m[2], m[3], m[6], t, m[4], m[5]]);
  s.ev.forEach(e => e.h.forEach(h => { const l = evs[e.e] = evs[e.e] || []; if (!l.some(x => x[0] === h[0] && x[1] === h[1])) l.push([h[0], h[1], h[2], h[5], h[0] >= '2026-09-01' ? T : TA, h[3], h[4]]); }));
  Object.values(evs).forEach(l => l.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : b[1] - a[1]));
  const mejor = (ev, pool, t) => { const v = (evs[ev] || []).filter(m => m[2] === pool && m[4] === t).map(m => m[1]); return v.length ? Math.min(...v) : null; };
  const fan = {};
  const mod = {}; for (const [k, m] of Object.entries(MOD.n[id] || {})) if (evs[k.split('|')[0]]) { fan[k] = {n: MOD.nNad, q: m.q}; mod[k] = {pre: m.pre, fin: m.fin, b: m.b || null, pct: porDelante(`${s.g}|${k}`, 2027 - s.y, m.fin), pas: m.pas || null}; }
  // referentes del club en cada prueba: al menos dos años mayores que él y que ya nadaban a su edad o antes
  const ref = {}; for (const ev in evs) { const l = (REF[`${s.g}|${ev}`] || []).filter(r => r.y <= s.y - 2 && !r.ids.includes(id)); if (!l.length) continue;
    // a quien va por detrás de lo normal se le enseñan primero los que a su edad estaban más cerca de él: un ejemplo alcanzable
    const k = ['25m', '50m'].map(p => [p, Math.min(mejor(ev, p, T) || Infinity, mejor(ev, p, TA) || Infinity)]).find(x => x[1] < Infinity), c = k && (FRJ[`${s.g}|${ev}|${k[0]}`] || {})[2027 - s.y];
    if (c && k[1] > c[3]) { const j = k[0] === '25m' ? 1 : 3, dif = r => Math.min(...r.h.filter(x => x[j] && Math.abs(2000 + +x[0].slice(2) - r.y - (2027 - s.y)) <= 1).map(x => Math.abs(x[j] / k[1] - 1)), 9); l.sort((a, b) => dif(a) - dif(b)); }
    ref[ev] = l.slice(0, 3).map(({n, y, act, h}) => ({n, y, act, h})); }
  // sus saltos de una temporada a la siguiente, comparados con los de su edad y nivel; y lo normal para esta temporada
  const saltos = {}, tipico = {};
  for (const ev in evs) for (const pool of ['25m', '50m']) { const k = ev + '|' + pool, l = [];
    for (let i = 0; i < TEMPS.length - 2; i++) { const a = mejor(ev, pool, TEMPS[i]), b = mejor(ev, pool, TEMPS[i + 1]), e = 2000 + +TEMPS[i + 1].slice(2) - s.y; if (!a || !b) continue; const v = parecidos(s.g, ev, pool, e, a); if (!v) continue; const m = 1 - b / a; l.push([TEMPS[i + 1], e, a, b, Math.round(100 * v.filter(x => x < m).length / v.length), v.length, +cu(v, .5).toFixed(4)]); }
    if (l.length) saltos[k] = l; const p = mejor(ev, pool, TA), v = p && parecidos(s.g, ev, pool, 2027 - s.y, p); if (v) tipico[k] = [p, v.length, ...[.25, .5, .75, .9].map(q => +cu(v, q).toFixed(4))]; }
  const u25 = Object.values(saltos).flat().filter(x => x[0] === TA), dest = u25.length >= 3 ? [Math.round(u25.reduce((a, x) => a + x[4], 0) / u25.length), u25.length] : null;
  // campeonatos con mínima
  const lista = [];
  let cs = [...R.ctosDe(s, 'an'), ...R.ctosDe(s, 'es')];
  if (s.cat === 'ALE') cs.push({id: 'es-ale', amb: 'es', nombre: 'XIV Campeonato de España Alevín', d1: '2027-07-08', d2: '2027-07-11', desde: R.MIN_DESDE, hasta: R.MIN_HASTA, circ: 'RFEN 27-406', ale: 1});
  for (const c of cs) { if (c.d2 < HOY || c.id === 'liga') continue;
    let mins = null;
    if (c.ale) { mins = {}; for (const ev in R.MINIMAS['50m'][s.g]) { const e = s.cy === 1 ? 12 : 13; mins[ev] = {'50m': {A: R.MINIMAS['50m'][s.g][ev][e]}, '25m': {A: R.MINIMAS['25m'][s.g][ev][e]}}; } }
    else mins = R.minimasCto(s, c);
    const o = {id: c.id, amb: c.amb, nombre: c.nombre, d1: c.d1, d2: c.d2, ft: c.fechaTxt || null, ins: c.ins || null, lugar: c.lugar || '', circ: c.circ, desde: c.desde || null, hasta: c.hasta || null};
    if (mins) { o.min = {}; for (const ev in mins) { const e = s.ev.find(x => x.e === ev), bm = e ? R.mejorEnPeriodo(e, c) : {o: {}}; o.min[ev] = {}; for (const pl of ['50m', '25m']) { const m = mins[ev][pl]; o.min[ev][pl] = [m.A ?? null, m.B ?? null, bm.o[pl] ? bm.o[pl][1] : null, bm.o[pl] ? bm.o[pl][0] : null]; } } }
    else if (c.reglas) o.regla = c.reglas[0].replace(/<[^>]+>/g, '');
    lista.push(o); }
  // campeonatos por ranking de puntos (Alevín)
  for (const [k, c] of Object.entries(H.clasif)) { const a = c.amb[`${s.g}|${s.y}`]; if (!a) continue; const me = a.club[id];
    lista.push({id: 'rk-' + k, amb: 'an', nombre: c.nombre, d1: k === 'inv' ? '2027-01-29' : '2027-06-18', d2: k === 'inv' ? '2027-01-31' : '2027-06-20', lugar: k === 'inv' ? 'Cádiz' : 'Dos Hermanas', circ: c.circular, desde: c.desde, hasta: c.hasta || null, rk: {pruebas: c.pruebas, plazas: c.corte, corte: a.corte, n: a.n, me: me || null, primero: a.top[0][3]}}); }
  lista.sort((a, b) => a.d1 < b.d1 ? -1 : 1);
  // última competición con parciales
  const pr = (PAR.n[id] || []), ult = pr.length ? pr.reduce((a, b) => b[1] > a[1] ? b : a)[0] : null;
  const ulti = ult ? {c: PAR.c[ult], r: pr.filter(x => x[0] === ult), txt: ((AN[ult] || {}).nadadores || {})[id] || null} : null;
  // reparto de marcas de la temporada: todos los de su año y sexo que hay en los datos
  const rk = {}; for (const t of Object.keys(ht)) { rk[t] = {}; for (const [ev, e] of Object.entries(ht[t].ev)) rk[t][ev] = [e.rk.es, e.rk.an, e.rk.ma, e.cs, e.pool, e.pts]; }
  out.nad.push({id, n: s.n, y: s.y, g: s.g, cat: s.catl, ck: s.cat, cy: s.cy, evs, fan, mod, ref, saltos, tipico, dest, ctos: lista, ult: ulti, rk, top3: s.top3, best: s.best});
}

// ── salida ──
fs.mkdirSync(SAL, {recursive: true});
const comun = {hoy: out.hoy, modDias: MOD.dias, modFecha: MOD.fecha, cal: out.cal, temps: TEMPS, nPar: out.nPar, nNad: out.nNad}; let kb = 0;
for (const s of out.nad) {
  const evs = Object.keys(s.evs), franjas = {}, w = {}; for (const ev of evs) { w[ev] = (DATA.wr[s.g] || {})[ev]; for (const p of ['25m', '50m']) { const k = `${s.g}|${ev}|${p}`; if (FRJ[k]) franjas[k] = FRJ[k]; } }
  for (const c of s.ctos) for (const ev of (c.rk ? c.rk.pruebas : [])) w[ev] = (DATA.wr[s.g] || {})[ev];
  const t = JSON.stringify({...comun, wr: {[s.g]: w}, curvas: {}, franjas, prox: out.prox.filter(p => PNL.leToca(s, p[2])), s}); kb += t.length; fs.writeFileSync(path.join(SAL, s.id + '.json'), t);
}
const CT = new Map(); for (const s of out.nad) for (const c of s.ctos) { if (!c.rk && !c.min) continue; const o = CT.get(c.id) || {id: c.id, nombre: c.nombre, d1: c.d1, amb: c.amb, rk: !!c.rk, t: 0, ok: [], casi: []}; o.t++; if (c.rk && c.rk.me && c.rk.me.pts >= c.rk.corte && c.rk.me.ev.includes(0)) o.casi.push(s.id); else if (c.rk ? c.rk.me && c.rk.me.pts >= c.rk.corte : PNL.filas(s, c, CAL).some(r => r.ok)) o.ok.push(s.id); CT.set(c.id, o); }
fs.writeFileSync(path.join(SAL, 'nivel.json'), JSON.stringify(DETN));
fs.writeFileSync(path.join(SAL, 'club.json'), JSON.stringify({hoy: HOY, nivel: NIVEL, nPar: out.nPar, nNad: out.nNad, prox: out.prox.map(p => [...p, PNL.piscinaDe(p[2])]), ctos: [...CT.values()].sort((a, b) => a.d1 < b.d1 ? -1 : 1),
  nad: out.nad.map(s => { const h = PNL.haceUnAnyo(s, HOY); return {id: s.id, dest: s.dest, anyo: [h.n, h.mejor, +h.media.toFixed(2)]}; })}));
console.log(`panel: ${out.nad.length} nadadores, ${Math.round(kb / 1024)} KB en total, ${Math.round(kb / 1024 / out.nad.length)} KB de media; ${CT.size} campeonatos`);
if (out.nad.length < 50) { console.error('ERROR: muy pocos nadadores en el panel'); process.exit(1); }
