import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ARCH = ['tildes.js', 'comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/prueba-historia.js', 'vistas/familias.js', 'vistas/tarjeta.js', 'vistas/directo.js', 'vistas/grupo.js'];
const nuevo = ls => { const x = cargar(ARCH, { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } }, { ls });
  evalIn(x, "Object.assign(SW, {'1001': {id: 1001, n: 'Ana Sol', ev: []}, '1002': {id: 1002, n: 'Leo Mar', ev: []}, '1003': {id: 1003, n: 'Eva <b>', ev: []}})"); return x; };
const ctx = nuevo(new Map());
const hoy = evalIn(ctx, 'dirHoy()');
const f = (serie, rfen, t = null, extra = {}) => ({ serie, calle: 4, n: 'X', club: '', nac: 2014, t, estado: '', rfen, puesto: t ? 1 : null, ...extra });
const comp = (pruebas, fecha = hoy) => ({ id: 9, titulo: 'Jornada', desde: fecha, hasta: fecha, estado: 'en_curso', lenex: { pruebas: pruebas.map((p, i) => ({ num: i + 1, id: String(i + 1), sexo: 'F', sesion: '1', fecha, ...p })) } });
const lista = (c, ids = ['1001', '1002', '1003'], x = ctx) => { x.__c = c; x.__i = ids; return JSON.parse(evalIn(x, 'JSON.stringify(dirGrupoCarreras(__c, __i).map(x => ({ids: x.ids, p: x.p.nombre, s: x.f.serie, e: x.fase, n: x.faltan})))')); };

test('orden de salida y series que faltan, contando las pruebas anteriores', () => {
  const L = lista(comp([
    { nombre: '100 Libre', hora: '10:20', filas: [f(1, null), f(2, '1002')] },
    { nombre: '50 Braza', hora: '10:00', filas: [f(1, null, 4000), f(2, null), f(3, '1001')] }]));
  assert.deepEqual(L, [{ ids: ['1001'], p: '50 Braza', s: 3, e: 'pend', n: 1 }, { ids: ['1002'], p: '100 Libre', s: 2, e: 'pend', n: 3 }]);
});

test('dos del grupo en la misma prueba: antes el de la serie anterior', () => {
  assert.deepEqual(lista(comp([{ nombre: '50 Libre', hora: '10:00', filas: [f(5, '1001'), f(2, '1002')] }])).map(x => x.ids[0]), ['1002', '1001']);
});

test('dos del grupo en el mismo relevo: una sola carrera con los dos', () => {
  const L = lista(comp([{ nombre: '4x50 Libre', hora: '10:00', filas: [f(1, 'club', null, { rel: [{ n: 'A', rfen: '1001' }, { n: 'L', rfen: '1002' }] })] }]));
  assert.equal(L.length, 1); assert.deepEqual(L[0].ids, ['1001', '1002']);
});

test('serie ya pasada sin resultado publicado: no es «la próxima»', () => {
  const L = lista(comp([{ nombre: '50 Braza', hora: '10:00', filas: [f(1, '1001')] }, { nombre: '100 Libre', hora: '10:20', filas: [f(1, null, 7000), f(2, '1002')] }]));
  assert.deepEqual(L.map(x => [x.ids[0], x.e, x.n]), [['1001', 'sinres', 0], ['1002', 'pend', 0]]);
  assert.equal(lista(comp([{ nombre: '50 Braza', hora: '10:00', filas: [f(1, '1001')] }], '2020-01-01'))[0].e, 'sinres');   // de otro día ya pasado
});

test('una baja publicada antes de tiempo no da por nadadas las pruebas anteriores', () => {
  const L = lista(comp([{ nombre: '50 Braza', hora: '10:00', filas: [f(1, '1001')] }, { nombre: '100 Libre', hora: '10:20', filas: [f(1, '1002', null, { estado: 'DNS' }), f(1, null)] }]));
  assert.deepEqual(L.map(x => x.e), ['pend', 'hecha']);
});

test('sesiones en paralelo: cada una cuenta sus series', () => {
  const L = lista(comp([{ nombre: '50 Braza', hora: '10:00', sesion: 'FAN 1', filas: [f(1, null), f(2, null)] }, { nombre: '50 Braza', hora: '10:05', sesion: 'FAN 2', filas: [f(1, '1001')] }]));
  assert.equal(L[0].n, 0);
});

test('la vista: próximo, tiempos ya nadados, quien no nada y nombres escapados; sin campanas de aviso', () => {
  ctx.__c = comp([{ nombre: '50 Braza', hora: '10:00', filas: [f(1, '1001', 3520)] }, { nombre: '100 Libre', hora: '10:20', filas: [f(1, null), f(2, '1001')] }]);
  const h = evalIn(ctx, "dirGrupoHTML(__c, {nombre: 'Los <i>', ids: ['1001', '1003']})");
  assert.match(h, /Los &lt;i&gt;/); assert.match(h, /35\.20/); assert.match(h, /Falta 1 serie/); assert.match(h, /No nada[^<]*Eva &lt;b&gt;/);
  assert.match(h, /#directo\?c=9&n=1001/); assert.doesNotMatch(h, /data-av=|<i>|<b>'/);
});

test('vista recordada; con el grupo vacío siempre «mi nadador» y sin nadador, el grupo', () => {
  const ls = new Map(), x = nuevo(ls);
  assert.equal(evalIn(x, 'dirVista(true)'), 'mio');
  ls.set('cna_dir_vista', 'grupo'); assert.equal(evalIn(x, 'dirVista(true)'), 'mio');
  ls.set('cna_grupo', JSON.stringify({ nombre: 'Los Panas', ids: ['1001'] })); assert.equal(evalIn(x, 'dirVista(true)'), 'grupo');
  ls.delete('cna_dir_vista'); assert.equal(evalIn(x, 'dirVista(true)'), 'mio'); assert.equal(evalIn(x, 'dirVista(false)'), 'grupo');
  assert.equal(evalIn(cargar(ARCH, { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } }, { ls: null }), 'dirVista(true)'), 'mio');
});

test('mañana y tarde: la tarde suma lo que queda de la mañana; al empezar la tarde, la mañana se da por acabada', () => {
  const c = t => comp([{ nombre: '50 Braza', hora: '10:00', filas: [f(1, null, 4000), f(2, '1001')] }, { nombre: '100 Libre', hora: '16:00', sesion: '2', filas: [f(1, null, t), f(2, '1002')] }]);
  assert.deepEqual(lista(c(null)).map(x => [x.e, x.n]), [['pend', 0], ['pend', 2]]);
  assert.deepEqual(lista(c(7000)).map(x => [x.e, x.n]), [['sinres', 0], ['pend', 0]]);
});
