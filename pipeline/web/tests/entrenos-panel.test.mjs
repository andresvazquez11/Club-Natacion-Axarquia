import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ctx = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'graficos.js', 'minimas_ctos.js', 'vistas/accesos.js', 'vistas/ctos.js', 'vistas/entrenamientos.js', 'vistas/entrenos-editar.js', 'vistas/entrenos-comparar.js', 'vistas/entrenos-panel.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } });
const ev = (expr, ...args) => { ctx.__a = args; const r = evalIn(ctx, `JSON.stringify(${expr}(...__a))`); return r === undefined ? undefined : JSON.parse(r); };
const t = (nId, dia, ronda, cs, mas = {}) => ({ id: nId + dia + ronda, nId, n: nId, rfen: null, dia, fecha: Date.parse(dia + 'T17:00:00Z'), sesId: 's' + dia, ronda, ev: '100 Libre', cs, ...mas });

test('leer un tiempo escrito a mano', () => {
  for (const [a, b] of [['1:05,32', 65320], ['1.05,32', 65320], ['32,45', 32450], ['1,05,32', 65320], ['32.45', 32450], ['1:05', 65000], ['32.4', 32400], ['65', 65000], [' 0:59,99 ', 59990]]) assert.equal(ev('ENTE.lee', a), b, a);
  for (const a of ['', 'hola', '1:75,00', '-3', '1:05,321', '0', '6532']) assert.equal(ev('ENTE.lee', a), null, a);
});

test('al corregir un tiempo, los parciales siguen cuadrando o se quitan', () => {
  assert.deepEqual(ev('ENTE.parciales', [40000, 82000], 81000), [40000, 81000]);
  assert.equal(ev('ENTE.parciales', [40000, 82000], 39000), null);
  assert.equal(ev('ENTE.parciales', null, 39000), null);
});

test('destacados: mejor de siempre solo si ya la había nadado; acaba más rápido; regular', () => {
  const A = [t('a', '2026-10-05', 1, 8000)], H = [1, 2, 3, 4].map(r => t('a', '2026-10-12', r, 8000 - r * 50)), N = [t('b', '2026-10-12', 1, 7000)];
  const R = ev('ENTP.destacados', [...A, ...H, ...N], [...H, ...N], {});
  assert.deepEqual(R.mejor.map(x => [x.nId, x.dif]), [['a', 200]]);
  assert.deepEqual(R.final.map(x => x.nId), ['a']);
  assert.deepEqual(R.regular.map(x => [x.nId, x.dif]), [['a', 150]]);
  assert.deepEqual(ev('ENTP.destacados', [], [], {}), { mejor: [], regular: [], final: [], cerca: [] });
});

test('quién va a más: cada prueba consigo misma y con dos días a cada lado', () => {
  const T = [['2026-10-20', 8000], ['2026-10-27', 8000], ['2026-11-20', 7920], ['2026-11-27', 7920]].map(([d, c]) => t('a', d, 1, c));
  const F = ev('ENTP.forma', T, '2026-11-30');
  assert.equal(F.length, 1); assert.ok(Math.abs(F[0].pct - 1) < 1e-9);
  assert.equal(ev('ENTP.forma', T.slice(1), '2026-11-30').length, 0);
});

test('la tarea del día se lee como la diría un entrenador', () => {
  assert.deepEqual(ev('ENTP.tarea', [1, 2, 3].flatMap(r => ['a', 'b'].map(n => t(n, '2026-10-12', r, 8000))).concat(t('a', '2026-10-12', 4, 4000, { ev: '50 Braza' }))), ['3 × 100 libre', '50 braza']);
});

test('cada entrenador, lo suyo: filtro por entrenador y permiso para corregir', () => {
  const T = [{ ...t('a', '2026-10-12', 1, 8000), coachId: 'x@c' }, { ...t('b', '2026-10-12', 1, 8000), coachId: 'y@c' }];
  assert.deepEqual(ev('entFiltrar', T, { co: 'x@c' }, 0).map(x => x.nId), ['a']);
  assert.equal(ev('entFiltrar', T, { co: 'todos' }, 0).length, 2);
  evalIn(ctx, `ENT.user = {email: 'X@c'}; ENT.nombre = 'Xana'; ENT.admin = false; ENT.datos = {sesiones: [{id: '1', coachEmail: 'x@c'}, {id: '2', coachEmail: 'y@c', coach: 'Xana'}, {id: '3', coach: 'Xana'}], nadadores: [], resultados: []}`);
  assert.deepEqual(['1', '2', '3', 'no'].map(i => ev('ENTE.puede', i)), [true, false, true, false]);
  evalIn(ctx, 'ENT.admin = true'); assert.equal(ev('ENTE.puede', '2'), true);
});

test('comparar: con el entreno anterior de la misma prueba y la misma salida, y con su mejor de antes', () => {
  const T = [t('a', '2026-10-01', 1, 7800), t('a', '2026-10-05', 1, 8100), t('a', '2026-10-05', 2, 8300), t('a', '2026-10-08', 1, 7000, { inicio: 'plataforma' }), t('a', '2026-10-09', 1, 5000, { ev: '50 Libre' })];
  const H = [t('a', '2026-10-12', 1, 8000), t('a', '2026-10-12', 2, 8100)], R = ev('ENTC.refs', [...T, ...H], H, {});
  assert.deepEqual([R.hoy.media, R.hoy.mejor, R.ult.media, R.ult.dia, R.ent.cs], [8050, 8000, 8200, '2026-10-05', 7800]);
  assert.equal(ev('ENTC.lado', R, 'ult').d, -150); assert.equal(ev('ENTC.lado', R, 'ent').d, 200); assert.equal(ev('ENTC.lado', R, 'comp'), null);
  assert.equal(ev('ENTC.refs', H, H, {}).ult, null);
  assert.deepEqual(ev('ENTP.destacados', [...T, ...H], H, {}).mejor, []);   // el 1:10 fue desde plataforma y el 1:18 sigue siendo su mejor desde el agua
});

test('de un entreno a otro: una columna por día y el cambio del primero al último', () => {
  const T = [t('a', '2026-10-01', 1, 8000), t('a', '2026-10-01', 2, 8200), t('b', '2026-10-05', 1, 9000), t('a', '2026-10-08', 1, 7900)], M = ev('ENTC.matriz', T, '100 Libre', 'mejor');
  assert.deepEqual(M.D, ['2026-10-01', '2026-10-05', '2026-10-08']);
  assert.deepEqual(M.F.map(x => [x.nId, x.c, x.d]), [['a', [8000, null, 7900], -100], ['b', [null, 9000, null], null]]);
  assert.equal(ev('ENTC.matriz', T, '100 Libre', 'media').F[0].d, -200);
});
