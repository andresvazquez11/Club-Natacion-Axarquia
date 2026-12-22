import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ctx = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'graficos.js', 'vistas/carrera.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } });
const ev = (expr, ...args) => { ctx.__a = args; return JSON.parse(evalIn(ctx, `JSON.stringify(${expr}(...__a))`)); };

test('carNombre: nombre y la inicial del primer apellido, sin partículas', () => {
  assert.equal(ev('carNombre', 'Abel Moreno Delgado'), 'Abel M.');
  assert.equal(ev('carNombre', 'Martin De Las Nieves Trujillo'), 'Martin N.');
  assert.equal(ev('carNombre', 'Eva'), 'Eva');
});

test('carNad: acumulados con el final; descarta sin tiempo, descalificados y parciales que no crecen', () => {
  const n = ev('carNad', [4, 2, 'Abel Moreno Delgado', 'C.N. Axarquia', 2014, 6818, [3297, 6818], 1, '', '6200172'], 100);
  assert.deepEqual([n.acu, n.club, n.rfen, n.calle], [[3297, 6818], 'CNA', '6200172', 2]);
  assert.deepEqual(ev('carNad', [1, 1, 'A B', 'X', 2014, 9000, null, 3, '', null], 100).acu, [9000]);    // sin parciales: solo el final
  assert.equal(ev('carNad', [1, 1, 'A B', 'X', 2014, null, null, null, '', null], 100), null);
  assert.equal(ev('carNad', [1, 1, 'A B', 'X', 2014, 9000, [4000, 3000], 3, '', null], 100), null);
  assert.equal(ev('carNad', [1, 1, 'A B', 'X', 2014, 9000, [4000], 3, 'DSQ', null], 100), null);
});

test('carDist: ritmo constante entre parciales, repartidos a partes iguales de la distancia', () => {
  const n = { acu: [3000, 7000], dist: 100 };
  assert.deepEqual([0, 1500, 3000, 5000, 7000, 9000].map(t => ev('carDist', n, t)), [0, 25, 50, 75, 100, 100]);
  assert.equal(ev('carDist', { acu: [5000], dist: 50 }, 2500), 25);
});

test('carTop8: ordena por tiempo, máximo 8, y mete al destacado con su lugar real', () => {
  const L = Array.from({ length: 12 }, (_, i) => ({ t: 9000 + i * 10, rfen: String(i) }));
  const top = ev('carTop8', L.slice().reverse(), '');
  assert.deepEqual([top.length, top[0].t, top[7].lugar], [8, 9000, 8]);
  const con = ev('carTop8', L, '10');
  assert.deepEqual([con.length, con[7].rfen, con[7].lugar], [8, '10', 11]);
});

test('carPruebas: pruebas con 4 o más nadadores y todas con serie (con o sin nadadores del CNA)', () => {
  const f = (club, serie, t) => [serie, 1, 'Nom Ape', club, 2014, t, null, null, '', null];
  const c = { pruebas: [
    { num: 1, nombre: '100 Libre', sexo: 'M', cat: 'Alevín', filas: [f('C.N. Axarquia', 1, 7000), f('X', 1, 7100), f('Y', 1, 7200), f('Z', 1, 7300)] },
    { num: 2, nombre: '100 Libre', sexo: 'F', filas: [f('X', 1, 7000), f('Y', 1, 7100), f('Z', 1, 7200), f('W', 1, 7300)] },
    { num: 3, nombre: '50 Libre', sexo: 'M', filas: [f('C.N. Axarquia', 0, 3000), f('X', 0, 3100), f('Y', 0, 3200), f('Z', 0, 3300)] }] };
  assert.deepEqual(ev('carPruebas', c).map(x => x.p.num), [1, 2]);
  assert.equal(ev('carPruebas', c)[0].titulo, '100 Libre · chicos alevín');
});

test('carPosFinal: a más de una piscina el nadador va en sentido contrario al ganador', () => {
  assert.deepEqual(ev('carPosFinal', 100, 25, 100), { x: 25, dir: 1 });      // el ganador, en la pared de llegada
  assert.deepEqual(ev('carPosFinal', 90, 25, 100), { x: 15, dir: 1 });       // a 10 m: mismo largo
  assert.deepEqual(ev('carPosFinal', 67, 25, 100), { x: 8, dir: -1 });       // a 33 m: largo anterior, al revés (queda 8 m para su pared)
  assert.deepEqual(ev('carPosFinal', 40, 25, 100), { x: 15, dir: 1 });       // a 60 m: dos largos antes, otra vez en el mismo sentido
  assert.deepEqual(ev('carPosFinal', 0, 25, 100), { x: 25, dir: -1 });       // recién salido: junto a la pared de salida (la de enfrente en el dibujo)
});

test('ccFalta: cuánto falta para una competición', () => {
  const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const c = ctxD => ctxD;
  const ctx2 = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'graficos.js', 'vistas/prueba-historia.js', 'vistas/familias.js', 'vistas/directo.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } });
  const f = (desde, estado = 'proxima') => { ctx2.__c = { desde, estado }; return evalIn(ctx2, 'ccFalta(__c)'); };
  assert.deepEqual([f(dia(0)), f(dia(1)), f(dia(31)), f(dia(120)), f(dia(0), 'en_curso')], ['Hoy', 'Mañana', 'En 31 días', 'En 4 meses', 'En directo ahora']);
  void c;
});

test('carDeLenex: solo pruebas terminadas, con serie y calle, en el formato guardado', () => {
  const f = (serie, t, estado = '') => ({serie, calle: 3, n: 'Eva Sol', club: 'C.N. Axarquia', nac: 2014, t, parc: [t / 2, t], puesto: 1, estado, rfen: '1'});
  const c = { id: 7, titulo: 'Jornada', desde: '2026-10-24', lenex: { lugar: 'Torre', piscina: '25 m', pruebas: [
    { num: 1, nombre: '100 Libre', sexo: 'M', sesion: 'FAN 1', filas: [f(1, 7000), f(1, null, 'DSQ')] },                 // terminada
    { num: 2, nombre: '100 Libre', sexo: 'F', sesion: 'FAN 1', filas: [f(1, 7000), f(2, null)] },                        // falta una serie
    { num: 3, nombre: '50 Libre', sexo: 'M', sesion: 'FAN 1', filas: [f(0, 3000)] },                                      // sin serie
    { num: 4, nombre: '4x50 Libre', sexo: 'M', sesion: 'FAN 1', filas: [f(1, 7000)] }] } };
  ctx.__c = c; const r = JSON.parse(evalIn(ctx, 'JSON.stringify(carDeLenex(__c))'));
  assert.deepEqual(r.pruebas.map(p => p.num), [1]);
  assert.deepEqual([r.piscina, r.fecha, r.pruebas[0].filas[0].slice(0, 3)], ['25m', '2026-10-24', [1, 3, 'Eva Sol']]);
});

test('dirColores: morado el mejor de la prueba (y su mejor tramo), verde marca personal, amarillo sin mejora', () => {
  const ctx3 = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/prueba-historia.js', 'vistas/familias.js', 'vistas/directo.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } });
  evalIn(ctx3, `Object.assign(SW, {
    '1': { id: 1, n: 'Eva', ev: [{ e: '100 Libre', h: [['2026-09-01', 7200, '25m', 'x']] }] },
    '2': { id: 2, n: 'Ana', ev: [{ e: '100 Libre', h: [['2026-09-01', 7100, '25m', 'x']] }] } })`);
  const f = (rfen, t, parc) => ({ rfen, n: 'X', t, parc, estado: '' });
  const c = { desde: '2026-10-24', lenex: { piscina: '25 m', pruebas: [{ nombre: '100 Libre', fecha: '2026-10-24', filas: [
    f(null, 6800, [3300, 6800]), f('1', 7000, [3450, 7000]), f('2', 7300, [3400, 7300]), f(null, 7500, [3600, 7500])] }] } };
  ctx3.__c = c; evalIn(ctx3, 'dirColores(__c)');
  const r = JSON.parse(evalIn(ctx3, 'JSON.stringify(__c.lenex.pruebas[0].filas.map(f => [f.tt, f.tm]))'));
  assert.deepEqual(JSON.parse(evalIn(ctx3, 'JSON.stringify(__c.lenex.pruebas[0].filas.map(f => f.pb))')), [false, true, false, false]);
  assert.deepEqual(r.map(x => x[0]), ['mor', 'ver', 'ama', '']);     // Eva baja su marca (7200 → 7000); Ana no (7100 → 7300)
  assert.deepEqual([r[0][1], r[1][1], r[2][1], r[3][1]], [[true, true], [false, false], [false, false], [false, false]]);   // el ganador hizo los dos mejores tramos
});

test('dirColores: el más rápido del club que además mejora su marca es morado con aro verde (pb)', () => {
  const ctx3 = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/prueba-historia.js', 'vistas/familias.js', 'vistas/directo.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } });
  evalIn(ctx3, `Object.assign(SW, { '1': { id: 1, n: 'Eva', ev: [{ e: '100 Libre', h: [['2026-09-01', 7200, '25m', 'x']] }] } })`);
  const f = (rfen, t) => ({ rfen, n: 'X', t, estado: '' });
  ctx3.__c = { desde: '2026-10-24', lenex: { piscina: '25 m', pruebas: [{ nombre: '100 Libre', fecha: '2026-10-24', filas: [f('1', 6800), f(null, 7000), f(null, 7500)] }] } };
  evalIn(ctx3, 'dirColores(__c)');
  assert.deepEqual(JSON.parse(evalIn(ctx3, 'JSON.stringify(__c.lenex.pruebas[0].filas.map(f => [f.tt, f.pb]))')), [['mor', true], ['', false], ['', false]]);
});

test('comparar parciales: análisis en positivo y destacados', () => {
  const mk = (nombre, rfen, acu, puesto) => ({ n: nombre, club: 'X', t: acu[acu.length - 1], acu, dist: 200, rfen, puesto });
  const yo = mk('Benicio', '1', [3210, 6670, 10230, 13720], 3), a = mk('Hugo', '2', [3120, 6520, 10000, 13390], 1), b = mk('Marco', '3', [3300, 6720, 10210, 13550], 2), c = mk('Lucas', '4', [3180, 6730, 10420, 14060], 4);
  ctx.__q = { todos: [yo, a, b, c] };
  const html = evalIn(ctx, "carCompararHTML(__q, '1', 0)");
  assert.ok(html.includes('Análisis de la carrera') && html.includes('Destacados de la prueba') && html.includes('Hugo'));
  assert.ok(!/se hundi|se cans|\bfall[oó]|\bmal\b/i.test(html), 'lenguaje positivo');
  ctx.__a = [yo, b];
  const t = evalIn(ctx, "carAnalisis(__q.todos[0], __q.todos[2], 'Marco').join(' ')");
  assert.ok(t.includes('Su mejor tramo') && t.includes('Sale más rápido'), t);
  assert.equal(evalIn(ctx, "carDestacados(__q.todos).map(d => d.titulo).join(',')"), 'Mejor salida,Mejor final,Más regular');
});

test('relevos: comparar posta con otro equipo, solo equipos con postas válidas', () => {
  const eq = (club, t, p, legs, rf) => [club, t, p, null, legs.map((x, i) => [`Nad${i} ${club}`, 2015, rf && i === 2 ? '99' : '?', x]), '', '', 1];
  const R = { c: { titulo: 'Liga' }, rel: { nombre: '4x50 Libre', sexo: 'M', cat: '', equipos: [
    eq('C.N. Mijas', 12000, 1, [2900, 3000, 3050, 3050]), eq('C.N. Axarquia', 12400, 2, [3000, 3100, 3150, 3150], true),
    eq('C.N. Roto', 12500, 3, [3000, 3100, -5, 3150]), eq('C.N. Otro', 13000, 4, [3200, 3200, 3300, 3300]) ] } };
  ctx.__R = R; ctx.__s = { id: '99' };
  assert.equal(evalIn(ctx, 'relOk(__R.rel.equipos[2])'), false);
  const h = evalIn(ctx, 'relHTML(__R, __s, 0, 0)');
  assert.ok(h.includes('Mijas') && h.includes('Análisis del relevo') && h.includes('3ª'));
  assert.ok(!h.includes('Roto'), 'el equipo con postas mal no se compara');
});

test('relevos: nadador a nadador, contra cualquier nadador y contra su marca individual', () => {
  const eq = (club, t, p, legs, ids) => [club, t, p, null, legs.map((x, i) => [`Nad${i} ${club}`, 2015, ids ? ids[i] : '?', x]), '', '', 1];
  const R = { c: { titulo: 'Liga', piscina: '25m', fecha: '2026-11-28' }, rel: { nombre: '4x50 Libre', sexo: 'M', cat: '', equipos: [
    eq('C.N. Mijas', 12000, 1, [2900, 3000, 3050, 3050]), eq('C.N. Axarquia', 12400, 2, [3000, 3100, 3150, 3150], ['7', '99', '8', '9']), eq('C.N. Otro', 13000, 3, [3200, 3200, 3300, 3300]) ] } };
  ctx.__R = R; ctx.__s = { id: '99' };
  evalIn(ctx, "SW['99'] = {id: 99, ev: [{e: '50 Libre', h: [['2026-10-01', 3400, '25m', '', '', 0, 0, 0, null], ['2026-12-01', 3000, '25m', '', '', 0, 0, 0, null]]}]}");
  assert.equal(evalIn(ctx, "relMarcaIndiv('99', '50 Libre', '25m', '2026-11-28')"), 3400, 'solo hasta la fecha del relevo');
  assert.equal(evalIn(ctx, "relPruebaIndiv('4x50 Estilos', 1)"), '50 Braza');
  const h = evalIn(ctx, 'relHTML(__R, __s, 0, 0, null)');
  assert.ok(h.includes('Su equipo, nadador a nadador') && h.includes('Su posta frente a cualquier nadador'));
  assert.ok(h.includes('50 Libre: 34.00') && h.includes('más rápido que su marca'), 'posta de 31.00 frente a marca de 34.00');
  const h2 = evalIn(ctx, 'relHTML(__R, __s, 0, 0, 5)');
  assert.ok(h2.includes('cualquier nadador') && h2.includes('Ojo:'), 'otro nadador de otra posta: comparación orientativa');
});

test('relevos con parciales: su posta tramo a tramo frente a cualquier nadador y equipos tramo a tramo', () => {
  const leg = (n, rf, sp) => [n, 2015, rf, sp.reduce((a, b) => a + b, 0), sp];
  const eq = (club, p, legs, ids) => { const L = legs.map((sp, i) => leg(`Nad${i} ${club}`, ids ? ids[i] : '?', sp)); return [club, L.reduce((a, l) => a + l[3], 0), p, null, L, '', '', 1]; };
  const R = { c: { titulo: 'Liga', piscina: '25m', fecha: '2026-11-28' }, rel: { nombre: '4x100 Libre', sexo: 'M', cat: '', equipos: [
    eq('C.N. Mijas', 1, [[2800, 3100], [2900, 3100], [2900, 3200], [2900, 3100]]), eq('C.N. Axarquia', 2, [[2900, 3200], [3000, 3200], [3000, 3300], [3000, 3200]], ['7', '99', '8', '9']), eq('C.N. Otro', 3, [[3200, 3300], [3200, 3300], [3300, 3300], [3300, 3300]]) ] } };
  ctx.__R = R; ctx.__s = { id: '99' };
  const h = evalIn(ctx, 'relHTML(__R, __s, 0, 0, null)');
  assert.ok(h.includes('tramo a tramo, frente a cualquier nadador'), 'sección de parciales');
  assert.ok(h.includes('50 m') && h.includes('100 m') && h.includes('data-rel-nad'));
  assert.ok(h.includes('Todos los equipos, tramo a tramo'));
  const h2 = evalIn(ctx, 'relHTML(__R, __s, 0, 0, 3)');
  assert.equal((h2.match(/Análisis del relevo/g) || []).length, 1, 'un solo análisis');
  assert.ok(h2.includes('2ª posta termina') && h2.includes('Su equipo termina'));
  assert.ok(!h2.includes('Análisis de la carrera'));
});

test('comparar: el rival elegido sale siempre en la gráfica de líneas (aunque sea el 15º) y el selector tiene grupos y buscador', () => {
  const mk = (n, rf, t, club = 'X') => ({ n, club, t, acu: [t / 2, t], dist: 100, rfen: rf, puesto: null });
  const todos = [mk('Benicio', '1', 6000, 'CNA'), ...Array.from({ length: 14 }, (_, i) => mk('Rival' + i, 'r' + i, 5000 + i * 50, i === 12 ? 'CNA' : 'Club'))];
  ctx.__q = { todos };
  const h = evalIn(ctx, "carCompararHTML(__q, '1', 13)");   // el 14º más rápido
  assert.ok(h.includes('Rival13'), 'aparece el rival elegido');
  assert.equal((h.match(/class="ent-cl on"/g) || []).length, 2, 'dos líneas destacadas: el nadador y su rival');
  assert.ok(h.includes('data-cc-q') && h.includes('Los 5 primeros') && h.includes('Compañeros del CNA') && h.includes('Todos los demás'));
});
