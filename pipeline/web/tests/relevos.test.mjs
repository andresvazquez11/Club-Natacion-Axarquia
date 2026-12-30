import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const h = (f, cs, pl = '25m') => [f, cs, pl, 'Liga', 'Torre', 0, 1, 1, 0, []];
const nad = (id, H, g = 'M') => ({ id, n: 'Nad ' + id, y: 2015, g, cat: 'ALE', ev: H.length ? [{ e: '100 Libre', cs: 0, pool: '25m', pts: 0, rk: {}, nb: {}, h: H }] : [] });
const rel = { n: '4x100 Libre', g: 'M', d: 100, tipo: 'L', of: true, min: { '50m': 26730, '25m': 25830 },
  rv: { act: { mix: { t: [27000 * 4 + 3, 1000 * 4 + 1, 5000 * 4], n: [0, 0, 1, 1, 2, 2] } }, '14m': { mix: { t: [], n: [] } } } };
const datos = S => ({ swimmers: S, cats: [], lists: {}, claves_ref: {}, claves_by: { '8': {} }, relevos: { desde: '2025-10-21', temp: '2026-09-01', clubes: ['A', 'B', 'C'], cats: [{ key: 'ALE', yrs: [2014, 2015], rel: [rel] }] } });
const S = [nad(1, [h('2026-05-01', 6500), h('2026-10-24', 7000)]), nad(2, [h('2026-10-24', 6800)]), nad(3, [h('2026-10-24', 6900)]), nad(4, [h('2026-07-19', 7100, '50m')]), nad(5, [h('2026-10-24', 7050)])];
const abrir = () => cargar(['comunes.js', 'relevos-calc.js'], datos(S));
const calc = (c, m, pl = 'mix') => JSON.parse(evalIn(c, `JSON.stringify(relCalc(REL.cats[0], REL.cats[0].rel[0], '${pl}', '${m}'))`));

test('«act» usa la marca de esta temporada aunque la anterior fuera más rápida; «14m», la mejor', () => {
  const c = abrir(), a = calc(c, 'act'), b = calc(c, '14m');
  assert.equal(a.eq.find(x => x[0] === 1)[5], 7000);
  assert.equal(b.eq.find(x => x[0] === 1)[5], 6500);
});
test('quien no ha nadado la prueba esta temporada cuenta con la anterior, señalada', () => {
  const x = calc(abrir(), 'act').eq.find(e => e[0] === 4);
  assert.equal(x[5], 7100); assert.equal(x[8], true);
});
test('un resultado provisional entra al momento y saca al que era más lento', () => {
  const c = abrir();
  evalIn(c, `REL_PROV = relJuntarProv([{titulo: 'Liga', piscina: '25m', fecha: '2027-01-16', pruebas: [{nombre: '100 Libre', filas: [['5', 6600], ['99', 5000], [null, 5000]]}, {nombre: '4x50 Libre', filas: [['5', 12000]]}]}]); REL_MEMO = new Map();`);
  const a = calc(c, 'act'), x = a.eq.find(e => e[0] === 5);
  assert.equal(x[5], 6600); assert.equal(x[9], true); assert.equal(x[8], false);
  assert.ok(!a.eq.some(e => e[0] === 4) || !a.eq.some(e => e[0] === 1));
});
test('una provisional que la RFEN ya publicó no se repite', () => {
  const n = evalIn(abrir(), `relJuntarProv([{piscina: '25m', fecha: '2026-10-24', pruebas: [{nombre: '100 Libre', filas: [['2', 6800]]}]}]).size`);
  assert.equal(n, 0);
});
test('puestos frente a los rivales por nivel', () => {
  const a = calc(abrir(), 'act');      // total ≈ 4:41 → detrás de A y B, delante de C
  assert.deepEqual([a.lv.ma.pos, a.lv.ma.t, a.lv.an.pos, a.lv.es.pos, a.lv.es.t], [2, 2, 3, 3, 4]);
  assert.equal(a.lv.es.rows[2][3], 1); assert.equal(a.lv.es.rows[3][0], 4);
});
test('le falta gente: equipo incompleto y sin total', () => {
  const a = calc(abrir(), 'act', '50m');
  assert.equal(a.tot, null); assert.equal(a.eq.length, 1);
});
test('una persona con dos códigos RFEN cuenta una sola vez, con las marcas de los dos', () => {
  const D = datos([...S, { ...nad(9, [h('2026-11-01', 6700)]), n: '2 Nad', last: '2026-11-01' }]);
  const c = cargar(['comunes.js', 'relevos-calc.js'], D), a = calc(c, 'act');
  assert.ok(a.eq.some(x => x[0] === 9) && !a.eq.some(x => x[0] === 2));
  assert.equal(evalIn(c, "relJuntarProv([{piscina: '25m', fecha: '2026-10-24', pruebas: [{nombre: '100 Libre', filas: [['9', 6800]]}]}]).size"), 0);
});
test('ficha: manda la mejor marca de 14 meses, luego la de ahora, y calla si no está en ninguno', () => {
  // el nadador 6 entra por su 6400 de mayo; con las de ahora no, porque esta temporada ha nadado en 7500: entonces entraría el 5
  const D = datos([...S, nad(6, [h('2026-05-01', 6400), h('2026-10-24', 7500)]), nad(7, [h('2026-10-24', 9000)])].map(s => ({ ...s, catl: 'Alevín' })));
  const c = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'minimas_ctos.js', 'vistas/accesos.js', 'vistas/ctos.js', 'vistas/familias.js', 'vistas/ficha.js'], D);
  const html = id => evalIn(c, `enRelevosHTML(SW['${id}'])`), eq = m => JSON.parse(evalIn(c, `JSON.stringify(relCalc(REL.cats[0], REL.cats[0].rel[0], 'mix'${m}).eq.map(x => x[0]))`));
  assert.deepEqual(eq(''), eq(", '14m'"), 'sin decir nada, la de 14 meses');
  assert.match(html(6), /Entraría en el equipo de un relevo/); assert.match(html(6), /m=14m&r=M-4x100-Libre/); assert.ok(!/marcas de ahora/.test(html(6)));
  const solo = eq(", 'act'").find(id => !eq('').includes(id));
  assert.ok(solo); assert.match(html(solo), /marcas de ahora/); assert.match(html(solo), /m=act/);
  assert.equal(html(7), '');
});
test('estilos: explica por qué el más rápido de un estilo nada otro y cuánto gana el equipo', () => {
  const n = (id, M) => ({ ...nad(id, []), ev: Object.entries(M).map(([e, cs]) => ({ e, cs, pool: '50m', pts: 0, rk: {}, nb: {}, h: [h('2026-10-24', cs, '50m')] })) });
  const D = datos([n(1, { '100 Mariposa': 8000, '100 Libre': 6300 }), n(2, { '100 Mariposa': 8100, '100 Libre': 7400 }), n(3, { '100 Espalda': 7800 }), n(4, { '100 Braza': 9500 }), n(5, { '100 Libre': 7000 })]);
  D.relevos.cats[0].rel = [{ ...rel, n: '4x100 Estilos', tipo: 'E' }];
  const c = cargar(['comunes.js', 'relevos-calc.js'], D);
  const L = JSON.parse(evalIn(c, "JSON.stringify(relPorque(REL.cats[0], REL.cats[0].rel[0]).map(x => [x.s.id, x.ev, x.va, x.mas]))"));
  assert.deepEqual(L, [[1, '100 Mariposa', '100 Libre', 600]]);     // 80,00 + 70,00 frente a 81,00 + 63,00
});
