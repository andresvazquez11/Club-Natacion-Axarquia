import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const DATA = { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } };
const ctx = cargar(['comunes.js', 'iconos.js', 'vistas/prueba-historia.js', 'vistas/familias.js', 'vistas/directo.js'], structuredClone(DATA));
const cats = t => { ctx.__t = t; return evalIn(ctx, '[...(dirCatsDe(__t) || [])].sort().join(",")'); };
const corto = t => { ctx.__t = t; return evalIn(ctx, 'dirNombreCorto(__t)'); };

test('categorías: el Campeonato de Andalucía de clubes es de infantil en adelante (los alevines no nadan)', () => {
  assert.equal(cats('2ª Jornada Campeonato Andalucía clubes - Málaga'), 'ABS,INF,JUN');
  assert.equal(cats('Final Campeonato Andalucía clubes 26-27'), 'ABS,INF,JUN');
  assert.equal(cats('3ª Jornada Liga Alevín – Zona oriental'), 'ALE');
  assert.equal(cats('II Campeonato FAN invierno P50'), '');           // sin categoría en el nombre: vale para todas
  for (const [t, esperado] of [['2ª Jornada Campeonato Andalucía clubes - Málaga', false], ['3ª Jornada Liga Alevín – Zona oriental', true], ['II Campeonato FAN invierno P50', true]]) {
    ctx.__c = { titulo: t }; assert.equal(evalIn(ctx, "dirCompDeCat(__c, 'ALE')"), esperado, t);
  }
});

test('nombre corto del calendario: claro y distinto para cada competición', () => {
  assert.equal(corto('2ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga'), 'Liga 2ª');
  assert.equal(corto('3ª Jornada Liga Alevín – Zona oriental'), 'Liga 3ª zonal');
  assert.equal(corto('Final Liga Prebenjamín – Benjamín – Alevín - Málaga'), 'Final Liga');
  assert.equal(corto('2ª Jornada Campeonato Andalucía clubes - Málaga'), 'Cto. clubes 2ª');
  assert.equal(corto('XIV Copa Andalucía Absoluta de clubes'), 'Copa clubes');
  assert.equal(corto('XIII Campeonato Andalucía Larga Distancia'), 'Larga distancia');
  assert.equal(corto('XLII Campeonato Andalucía Infantil - Júnior invierno'), 'Andalucía Inf-Jun invierno');
  assert.equal(corto('XXXV Campeonato Andalucía Alevín invierno'), 'Andalucía Alevín invierno');
  assert.equal(corto('II Campeonato FAN invierno P50'), 'Cto. FAN P50');
});

test('clasificación de clubes: una línea con el puesto del club, que se despliega con todos los clubes (sin repetir)', () => {
  const c = { clubes: { url: 'https://www.fan.es/x', filas: [[1, 'C.N. AXARQUÍA', 961, [336, 625]], [2, 'C.N. MIJAS', 948, []], [3, 'OTRO', 700, []]] } };
  ctx.__c = c; const h = evalIn(ctx, 'dirClubesLinea(__c)');
  assert.match(h, /<details class="dir-clubes-d"><summary>/); assert.match(h, /1º de 3/); assert.match(h, /961 puntos/);
  assert.equal((h.match(/<tr /g) || []).length, 3);                                  // cada club una sola vez
  ctx.__c = { clubes: { url: 'https://www.fan.es/x', filas: [] } }; assert.match(evalIn(ctx, 'dirClubesLinea(__c)'), /ha publicado la clasificación/);
  ctx.__c = {}; assert.equal(evalIn(ctx, 'dirClubesLinea(__c)'), '');
});

test('dónde, cuándo y piscina: todo lo que publica la federación, y avisa de lo que aún no sabe', () => {
  const c = { titulo: 'XLII Campeonato Andalucía Infantil - Júnior invierno', estado: 'proxima', desde: '2026-12-10', hasta: '2026-12-13', lugar: 'Cádiz', instalacion: 'Complejo Deportivo Ciudad de Cádiz', inicio: '2026-12-10T08:00', fin: '2026-12-13T18:00' };
  ctx.__c = c; const h = evalIn(ctx, 'dirDondeCuando(__c)');
  assert.match(h, /Dónde<\/b><span>Complejo Deportivo Ciudad de Cádiz · Cádiz/);
  assert.match(h, /jueves 10 dic · 08:00 → domingo 13 dic · 18:00/);
  assert.match(h, /aún no ha publicado el tamaño de la piscina/);
  ctx.__c = Object.assign({}, c, { lenex: { piscina: '25 m', pruebas: [] } }); assert.match(evalIn(ctx, 'dirDondeCuando(__c)'), /piscina de 25 m/);
  ctx.__c = Object.assign({}, c, { estado: 'terminada' }); assert.ok(!/aún no ha publicado/.test(evalIn(ctx, 'dirDondeCuando(__c)')));   // de las ya terminadas no se dice
  ctx.__c = Object.assign({}, c, { instalacion: 'A designar', lugar: 'A designar' }); assert.equal((evalIn(ctx, 'dirDondeCuando(__c)').match(/A designar/g) || []).length, 1);   // sin repetir
});
