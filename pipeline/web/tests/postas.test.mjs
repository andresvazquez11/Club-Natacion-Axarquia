/* Primeras postas de relevo: marca oficial en la ficha y en las mínimas, pero fuera de rankings y de la suma de tiempos de los relevos */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ind = (f, cs, pl = '25m') => [f, cs, pl, 'Liga', 'Torre', 300, 2, 9, 0, [], 'E'];
const posta = (f, cs, pl = '25m') => [f, cs, pl, 'Liga', 'Torre', 400, null, null, 0, [], 'E', '4x100 Libre'];
const ri = { cs: 6800, pool: '25m', pts: 300, comp: 'Liga', date: '2026-10-24', ss: '26-27' };
const E1 = { e: '100 Libre', cs: 6400, pool: '25m', pts: 400, date: '2026-11-28', comp: 'Liga', posta: '4x100 Libre', ri, rk: { y: { es: [50, 900, 800] } }, nb: {}, h: [ind('2026-10-24', 6800), posta('2026-11-28', 6400)] };
const E2 = { e: '100 Espalda', cs: 7000, pool: '25m', pts: 900, date: '2026-11-28', comp: 'Liga', posta: '4x100 Estilos', ri: null, rk: { y: {} }, nb: { y: {} }, h: [posta('2026-11-28', 7000)] };
const s = { id: 1, n: 'Ana Ruiz', y: 2013, g: 'M', cat: 'INF', catl: 'Infantil', ev: [E1, E2] };
const ctx = cargar(['comunes.js', 'relevos-calc.js', 'minimas_ctos.js', 'iconos.js', 'graficos.js', 'vistas/accesos.js', 'vistas/ctos.js', 'vistas/ficha.js'],
  { swimmers: [s], cats: [], lists: {}, destacados: [], relevos: { cats: [], desde: '2025-10-21', temp: '2026-09-01' } });
const ev = (expr, ...args) => { ctx.__a = args; return JSON.parse(evalIn(ctx, `JSON.stringify(${expr}(...__a) ?? null)`)); };

test('cuenta para las mínimas de España y de Andalucía', () => {
  assert.equal(ev('bestMinimas', E1).o['25m'][1], 6400);
  for (const amb of ['es', 'an']) { const m = ev('mejorEnPeriodo', E1, { amb, desde: '2026-09-01', hasta: '2027-06-01' }).o['25m']; assert.equal(m[1], 6400); assert.equal(m[4], '4x100 Libre'); }
});
test('no cuenta para la suma de tiempos de los relevos ni para «En el club»', () => {
  assert.equal(ev('relMarca', s, '100 Libre', 'mix', 'act').cs, 6800);
  assert.equal(ev('relMarca', s, '100 Espalda', 'mix', 'act'), null);
  assert.equal(ev('mejorClub', s, E1).cs, 6800);
  assert.equal(ev('mejorClub', s, E2), null);
});
test('puestos y puntos van con la marca individual', () => {
  const x = ev('nadImp', s);
  assert.deepEqual([x.evEs.e, x.evEs.cs, x.evPts.e, x.evPts.pts], ['100 Libre', 6800, '100 Libre', 300]);
  assert.equal(ev('mejorMomento', s).cs, 6800);
});
test('un nadador que solo tiene primeras postas no rompe nada', () => {
  const t = { ...s, ev: [E2] };
  assert.equal(ev('nadImp', t).evEs, null);
  assert.equal(ev('mejorMomento', t).cs, 7000);
});
test('la etiqueta sale en la tabla de marcas, en la competición y en las mínimas', () => {
  for (const html of [ev('marcasTablaCompleta', s, 'y'), ev('famFilaMarca', s, E1), ev('tablaMarcas', E1.h, E1, '25m', s)]) assert.match(html, /1\.ª posta de relevo/);
  assert.match(ev('marcasTablaCompleta', s, 'y'), /Puestos con 1:08,00 individual/);
  assert.match(ev('marcasTablaCompleta', s, 'y'), /Sin puesto: aún sin marca individual/);
  const c = ev('competicionesDe', s)[0].filas.find(f => f.e === '100 Libre'); assert.equal(c.posta, '4x100 Libre'); assert.equal(c.pb, true);
  assert.match(ev('famFilaResultado', c, s), /1\.ª posta de relevo/);
  assert.equal(ev('marcasActuales', s).filter(x => x[9]).length, 2);
});
test('en el detalle de un relevo, quien abre no se compara con su propia posta', () => {
  const c = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/carrera.js'], { swimmers: [s], cats: [], lists: {}, relevos: { cats: [] } });
  assert.equal(evalIn(c, `relMarcaIndiv(1, '100 Libre', '25m', '2026-11-28')`), 6800);
  assert.equal(evalIn(c, `relMarcaIndiv(1, '100 Espalda', '25m', '2026-11-28')`), null);
});
