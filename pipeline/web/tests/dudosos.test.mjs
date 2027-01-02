/* Tiempos por confirmar: la etiqueta sale solo junto al tiempo dudoso de ese nadador */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ctx = cargar(['tildes.js', 'comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/familias.js', 'app.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] }, dudosos: [[7, 'David Ruiz Perez', 6381]] });
const duda = (...a) => { ctx.__a = a; return !!evalIn(ctx, 'dudaDe(...__a)'); };

test('en su ficha y en cualquier fila que lo nombre (con o sin tildes)', () => {
  assert.ok(duda('1:03,81', '100 Libre 1:03,81', false, '7'));
  assert.ok(duda('1:03,81', '1º David Ruiz Pérez 1:03,81', false, null));
  assert.ok(duda('de 1:37.09 a 1:03.81', 'Mayor mejora', false, 7));
});
test('no toca a otro nadador con el mismo tiempo, ni otros tiempos', () => {
  assert.ok(!duda('1:03,81', '2º Ana Soler 1:03,81', true, '7'));
  assert.ok(!duda('1:03,81', '100 Libre 1:03,81', false, '8'));
  assert.ok(!duda('11:03,81', '11:03,81', false, '7'));
  assert.ok(!duda('1:03,82', '1:03,82', false, '7'));
});
