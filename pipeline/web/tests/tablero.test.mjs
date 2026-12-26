/* Tablero del Resumen: sus cuentas tienen que salir de las marcas de cada nadador, sin inventar nada. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const RAIZ = path.join(import.meta.dirname, '..', '..', '..');
for (const f of ['tiempos.js', 'piscinas.js', 'vistas/panel-calculo.js', 'vistas/tablero.js']) vm.runInThisContext(fs.readFileSync(path.join(RAIZ, 'pipeline/web', f), 'utf8'));
const C = vm.runInThisContext('TABLERO.cuentas');
const m = (f, t, p, pts, te) => [f, t, p, pts, te, 'Liga', 'Vélez'];
const s = { g: 'M', ctos: [], evs: { '50 Libre': [m('2026-05-01', 3400, '25m', 200, '2526'), m('2026-10-01', 3300, '25m', 210, '2627'), m('2026-11-01', 3350, '25m', 205, '2627'), m('2026-12-01', 3250, '25m', 220, '2627')], '100 Braza': [m('2026-11-01', 9000, '25m', 150, '2627'), m('2026-12-01', 9100, '50m', 160, '2627')] } };

test('una marca de 50 m no se compara con la de 25 m', () => {
  const b = C.carreras(s).filter(r => r.ev === '100 Braza'); assert.deepEqual([...b.map(r => r.a)], [null, null]);
});
test('números de la temporada', () => {
  const n = C.numeros(s, C.carreras(s), '2627', '2026-12-20'); assert.deepEqual([...n.map(x => x[0])].slice(0, 3), [3, 5, 1]); assert.equal(C.numeros(s, C.carreras(s), '2425', '2026-12-20'), null);
});
test('los relevos también son carreras: suman en las carreras y en los días, cada uno en su temporada', () => {
  const n = C.numeros(s, C.carreras(s), '2627', '2026-12-20', ['2026-12-01', '2026-12-06', '2026-06-01']); assert.deepEqual([...n[0]], [4, 'días de competición']); assert.deepEqual([...n[1]], [7, 'carreras, 2 de relevos']);
  assert.equal(C.numeros({...s, evs: {}}, [], '2627', '2026-12-20', ['2026-12-06'])[1][0], 1);
});
test('marcas nuevas: la última de cada prueba, con la que tenía justo antes', () => {
  const L = C.nuevas(C.carreras(s)).L, l = L.find(r => r.ev === '50 Libre'); assert.equal(l.t, 3250); assert.equal(l.a, 3300); assert.equal(L.length, 3);
});
test('sin marcas nuevas en su última temporada salen sus mejores pruebas, no un «no ha mejorado»', () => {
  const N = C.nuevas(C.carreras({ evs: { '50 Libre': [m('2025-05-01', 3000, '25m', 300, '2425'), m('2026-05-01', 3100, '25m', 280, '2526')] } })); assert.equal(N.mejores, true); assert.equal(N.L[0].t, 3000);
});
test('nombres y fechas de competición', () => {
  assert.equal(C.nombre('XXXV Campeonato Andalucía Alevín invierno'), 'Campeonato de Andalucía Alevín de invierno'); assert.equal(C.nombre('4ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga'), '4ª Jornada Liga');
  assert.equal(C.nombre('Final Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga'), 'Jornada final de Liga'); assert.equal(C.nombre('XLVIII Campeonato de España Júnior de verano'), 'Campeonato de España Júnior de verano');
  assert.equal(C.rango('2027-01-29', '2027-01-31'), '29 al 31 de enero'); assert.equal(C.rango('2027-01-30', '2027-02-01'), '30 de enero al 1 de febrero');
});
test('todos los nadadores: cada marca nueva es de verdad la mejor hasta ese día y la rueda usa carreras suyas', () => {
  for (const f of fs.readdirSync(path.join(RAIZ, 'panel')).filter(x => /^\d+\.json$/.test(x))) {
    const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'panel', f))), R = C.carreras(D.s), N = C.nuevas(R); assert.ok(N.L.length, f);
    if (!N.mejores) for (const r of N.L) { const antes = D.s.evs[r.ev].filter(x => x[2] === r.p && x[0] < r.f).map(x => x[1]); assert.ok(antes.every(t => t > r.t), `${f} ${r.ev}`); assert.equal(r.a, antes.length ? Math.min(...antes) : null, `${f} ${r.ev} ${r.p}`); }
    for (const e of C.estilos(R, D.hoy)) if (e.r) assert.ok(D.s.evs[e.r.ev].some(x => x[1] === e.r.t && x[3] === e.r.pts), f);
  }
});
test('la rueda compara con su temporada pasada y con lo normal a su edad en esa misma prueba y piscina', () => {
  const R = C.carreras(s), ES = C.comparar(C.estilos(R, '2026-12-20'), R, { ...s, y: 2015 }, { 'M|50 Libre|25m': { 12: [0, 0, 0, 3400] }, 'M|100 Braza|25m': { 12: [0, 0, 0, 8000] } }), de = n => ES.find(e => e.n === n);
  assert.equal(de('Libre').r.pts, 220); assert.equal(de('Libre').pas.pts, 200); assert.equal(de('Libre').nor.pts, Math.round(220 * (3250 / 3400) ** 3));
  assert.equal(de('Braza').pas, null); assert.equal(de('Braza').nor, null, 'su mejor braza es de 50 m: no vale la referencia de 25 m'); assert.equal(de('Espalda').r, null);
});
test('el detalle de cada tarjeta cuadra con su número, en todos los nadadores y en las dos temporadas', () => {
  for (const f of fs.readdirSync(path.join(RAIZ, 'panel')).filter(x => /^\d+\.json$/.test(x))) {
    const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'panel', f))), R = C.carreras(D.s), RL = [{ c: { titulo: 'Liga', piscina: '25m' }, rel: { nombre: '4x50 Libre', fecha: '2026-11-28' } }];
    for (const te of ['2526', '2627']) { const n = C.numeros(D.s, R, te, D.hoy, RL.map(o => o.rel.fecha)); if (!n) continue; const d = [0, 1, 2, 3].map(k => C.detalle(k, D.s, R, te, D.hoy, RL)), filas = x => x.G.flatMap(g => g.F);
      assert.equal(d[0].G.length, n[0][0], f + te); assert.equal(filas(d[0]).length, n[1][0], f + te); assert.equal(filas(d[1]).length, n[1][0], f + te); assert.equal(filas(d[2]).length, n[2][0], f + te);
      const c = String(n[3][0]).split(' de '); if (c.length === 2) { assert.equal(filas(d[3]).length, +c[1], f); assert.equal(filas(d[3]).filter(x => x.x[1] === 'ok').length, +c[0], f); }
      for (const x of d) for (const y of filas(x)) assert.ok(y.r || y.rel, f + te); }
  }
});
test('el camino se adapta a lo que hay: caben todos los puntos, no se pierde ninguna carrera y la mejor sigue estando', () => {
  for (const f of fs.readdirSync(path.join(RAIZ, 'panel')).filter(x => /^\d+\.json$/.test(x))) {
    const R = C.carreras(JSON.parse(fs.readFileSync(path.join(RAIZ, 'panel', f))).s);
    for (const k of new Set(R.map(r => r.ev + '|' + r.p))) for (const W of [250, 336, 520]) {
      const L = R.filter(r => r.ev + '|' + r.p === k), {G} = C.agrupar(L, Math.floor((W - 62) / 19) + 1), X = C.repartir(G.map(g => Date.parse(g.r.f)), 26, W - 36, 19);
      assert.equal(G.reduce((a, g) => a + g.L.length, 0), L.length, f + k); assert.equal(Math.min(...G.map(g => g.r.t)), Math.min(...L.map(r => r.t)), f + k);
      for (const g of G) assert.equal(g.r.t, Math.min(...g.L.map(r => r.t)), f + k);
      for (let i = 1; i < X.length; i++) assert.ok(X[i] - X[i - 1] > 15, `${f} ${k} ${W}: puntos a ${X[i] - X[i - 1]}`); assert.ok(X[X.length - 1] <= W - 35.9, `${f} ${k} se sale`);
    }
  }
});
test('las series y la final de una competición son un solo punto, con el mejor de los dos tiempos', () => {
  const r = (f, t, c) => ({ f, t, c, te: '2526' }), g = C.agrupar([r('2026-01-10', 9100, 'A'), r('2026-01-11', 9000, 'A'), r('2026-01-18', 9200, 'B')], 9); assert.equal(g.por, 'comp'); assert.deepEqual([...g.G.map(x => x.r.t)], [9000, 9200]);
});
