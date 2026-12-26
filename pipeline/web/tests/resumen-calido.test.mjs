import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ctx = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/familias.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } });
// h: [fecha, cs, piscina, competición, lugar, pts, puesto, de, parcial]
const nadador = ev => ({ n: 'Benicio Vazquez Altamirano', g: 'M', ev });
const calido = (s, c) => { ctx.__s = s; ctx.__c = c; return evalIn(ctx, 'famResumenCalido(__s, __c)'); };
const fila = (e, t, o = {}) => Object.assign({ e, t, pool: '25m', fecha: '2026-11-28', comp: 'Liga', puesto: null, de: null, ant: null, primera: false, dif: null, pb: false }, o);

test('mejora en todas las pruebas: titular, lo mejor y la temporada frente a la pasada', () => {
  const s = nadador([{ e: '50 Libre', h: [['2026-03-01', 3400, '25m'], ['2026-10-24', 3350, '25m'], ['2026-11-28', 3327, '25m', 'Liga', '', 0, 1, 7]] }]);
  const c = { fecha: '2026-11-28', filas: [fila('50 Libre', 3327, { ant: 3350, dif: -23, pb: true, puesto: 1, de: 7 })] };
  const L = calido(s, c);
  assert.match(L[0], /Gran jornada de Benicio/);
  assert.ok(L.some(x => /Lo mejor: 50 Libre/.test(x) && /−0,23\ss respecto a/.test(x)));
  assert.ok(L.some(x => /Primer puesto/.test(x) && /1º de 7/.test(x)));
  assert.ok(L.some(x => /En lo que va de temporada suma 2 mejores marcas/.test(x)));
  assert.ok(L.some(x => /Frente a la temporada pasada: 50 Libre \(25 m\) 33,27 en vez de 34,00, −0,73\ss\./.test(x)), L.join(' | '));
});

test('estreno de verdad solo sin marcas anteriores; si la nadó en la otra piscina no es un estreno', () => {
  const nueva = nadador([{ e: '100 Braza', h: [['2026-11-28', 10814, '25m']] }]);
  assert.match(calido(nueva, { fecha: '2026-11-28', filas: [fila('100 Braza', 10814, { primera: true })] })[0], /estrenó 100 Braza en competición/);
  const conHistoria = nadador([{ e: '100 Braza', h: [['2026-07-18', 11000, '50m'], ['2026-11-28', 10814, '25m']] }]);
  const L = calido(conHistoria, { fecha: '2026-11-28', filas: [fila('100 Braza', 10814, { primera: true })] });
  assert.ok(!/estrenó/.test(L[0]) && /piscina de 25 m/.test(L[0]));
});

test('sin mejoras: jornada de rodaje, cercanía a su mejor marca y ánimo; sin pronombres de género', () => {
  const s = nadador([{ e: '50 Espalda', h: [['2026-11-01', 4100, '25m'], ['2026-11-28', 4152, '25m']] }]);
  const L = calido(s, { fecha: '2026-11-28', filas: [fila('50 Espalda', 4152, { ant: 4100, dif: 52 })] });
  assert.match(L[0], /Jornada de rodaje para Benicio/);
  assert.match(L[0], /a solo \+0,52\ss de su mejor marca/);
  assert.ok(!L.join(' ').match(/\b(él|ella)\b/i));
});

test('una competición de la temporada pasada no habla de «lo que va de temporada»', () => {
  const s = nadador([{ e: '50 Libre', h: [['2026-05-01', 3300, '25m']] }]);
  const L = calido(s, { fecha: '2026-05-01', filas: [fila('50 Libre', 3300, { fecha: '2026-05-01', primera: true })] });
  assert.ok(!L.some(x => /temporada/.test(x)));
});
