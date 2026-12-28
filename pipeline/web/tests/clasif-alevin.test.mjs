import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ctx = cargar(['comunes.js', 'iconos.js', 'graficos.js', 'vistas/ficha.js'], { swimmers: [], cats: [], wr: {}, lists: {} });
const C = { pruebas: ['100 Mariposa', '100 Espalda', '100 Braza', '200 Libre'], desde: '2026-09-01', hasta: '2027-06-01', corte: 120 }, s = { id: 1 };
const est = (me, corte = 193, FAN = [null, null, null, null]) => { ctx.__x = [C, { corte, club: me ? { 1: me } : {} }, FAN, s]; return JSON.parse(evalIn(ctx, 'JSON.stringify(clasifMe(...__x))')); };

test('Andalucía Alevín: con puntos pero sin una de las cuatro pruebas no sale como dentro', () => {
  const r = est({ pos: 38, pts: 468, ev: [166, 169, 133, 0] });
  assert.deepEqual([r.dentro, r.casi, r.sin], [false, true, ['200 Libre']]);
});
test('Andalucía Alevín: con las cuatro y dentro del corte, sí; fuera del corte, no', () => {
  const a = est({ pos: 16, pts: 809, ev: [126, 210, 190, 283] }); assert.deepEqual([a.dentro, a.casi, a.sin], [true, false, []]);
  const b = est({ pos: 127, pts: 179, ev: [31, 77, 71, 0] }); assert.deepEqual([b.dentro, b.casi, b.falta], [false, false, 14]);
  assert.equal(est(null).dentro, false);
});
test('Andalucía Alevín: una marca provisional de la FAN completa la prueba que faltaba', () => {
  const r = est({ pos: 38, pts: 468, ev: [166, 169, 133, 0] }, 193, [null, null, null, { cs: 15555, pts: 240 }]); assert.deepEqual([r.dentro, r.casi, r.me.pts], [true, false, 708]);
});
