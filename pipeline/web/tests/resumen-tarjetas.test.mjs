/* Resumen del nadador: tarjetas sin repetir, puesto con su explicación y filas de mínimas que caben en el móvil. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const W = path.join(import.meta.dirname, '..'), css = fs.readFileSync(path.join(W, 'nuevo.css'), 'utf8'), js = fs.readFileSync(path.join(W, 'vistas/panel.js'), 'utf8');

test('la fila de las ventanas de «Destacados» no cambia las filas de mínimas (se salían de la pantalla)', () => {
  assert.doesNotMatch(css, /(^|[},]|\*\/)\s*\.p-fila\{display:flex/m); assert.match(css, /\.tb-det \.p-fila\{display:flex/);
});
test('si la mejor y la que más progresa son la misma prueba y piscina, sale una sola tarjeta', () => {
  assert.match(js, /junta = a && b && a\.ev === b\.ev && a\.pool === b\.pool/); assert.match(js, /junta \? t\('La que mejor se le da para su edad y la que más progresa'/);
});
test('el puesto dice entre quiénes es, y el «1 de cada 7» dice que es de toda España', () => {
  assert.match(js, /Su puesto esta temporada<\/h3><p class="p-sub">Solo entre/); assert.match(js, /es de toda España, no del club/);
});
