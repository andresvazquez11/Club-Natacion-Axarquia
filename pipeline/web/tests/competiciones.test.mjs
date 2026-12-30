import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const DATA = { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } };
const ctx = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/prueba-historia.js', 'vistas/familias.js', 'vistas/directo.js'], structuredClone(DATA));
const cats = t => { ctx.__t = t; return evalIn(ctx, '[...(dirCatsDe(__t) || [])].sort().join(",")'); };
const corto = t => { ctx.__t = t; return evalIn(ctx, 'dirNombreCorto(__t)'); };

test('categorías: el Campeonato de Andalucía de clubes es de infantil en adelante (los alevines no nadan)', () => {
  assert.equal(cats('2ª Jornada Campeonato Andalucía clubes - Málaga'), 'ABS,INF,JUN');
  assert.equal(cats('Final Campeonato Andalucía clubes 26-27'), 'ABS,INF,JUN');
  assert.equal(cats('3ª Jornada Liga Alevín – Zona oriental'), 'ALE');
  assert.equal(cats('II Campeonato FAN invierno P50'), 'ABS,INF,JUN');   // los Campeonatos FAN (P50/P25) son de infantil en adelante
  assert.equal(cats('Trofeo Ciudad de Málaga'), '');                    // sin categoría en el nombre: vale para todas
  for (const [t, esperado] of [['2ª Jornada Campeonato Andalucía clubes - Málaga', false], ['3ª Jornada Liga Alevín – Zona oriental', true], ['Trofeo Ciudad de Málaga', true], ['II Campeonato FAN invierno P50', false]]) {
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

test('dónde y cuándo: todo lo que publica la federación (sin hablar de la piscina)', () => {
  const c = { titulo: 'XLII Campeonato Andalucía Infantil - Júnior invierno', estado: 'proxima', desde: '2026-12-10', hasta: '2026-12-13', lugar: 'Cádiz', instalacion: 'Complejo Deportivo Ciudad de Cádiz', inicio: '2026-12-10T08:00', fin: '2026-12-13T18:00' };
  ctx.__c = c; const h = evalIn(ctx, 'dirDondeCuando(__c)');
  assert.match(h, /Dónde<\/b><span>Complejo Deportivo Ciudad de Cádiz · Cádiz/);
  assert.match(h, /jueves 10 dic · 08:00 → domingo 13 dic · 18:00/);
  assert.ok(!/piscina/i.test(h));
  ctx.__c = Object.assign({}, c, { lenex: { piscina: '25 m', pruebas: [] } }); assert.ok(!/piscina/i.test(evalIn(ctx, 'dirDondeCuando(__c)')));
  ctx.__c = Object.assign({}, c, { instalacion: 'A designar', lugar: 'A designar' }); assert.equal((evalIn(ctx, 'dirDondeCuando(__c)').match(/A designar/g) || []).length, 1);   // sin repetir
  ctx.__c = Object.assign({}, c, { inicio: '', fin: '' }); assert.ok(!/Cuándo/.test(evalIn(ctx, 'dirDondeCuando(__c)')));   // sin horas publicadas, no se inventa el «cuándo»
});

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

test('Alevín (calendario del entrenador): las próximas son exactamente las que le tocan', () => {
  const d = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../directo.json'), 'utf8'));
  const prox = d.competiciones.filter(c => c.desde >= '2027-01-01' && (ctx.__c = c) && evalIn(ctx, "dirCompDeCat(__c, 'ALE')"));
  assert.deepEqual(prox.map(c => c.desde), ['2027-01-29', '2027-02-27', '2027-04-10', '2027-05-15', '2027-05-29', '2027-06-18', '2027-07-08'],
    prox.map(c => c.desde + ' ' + c.titulo).join(' | '));
  // desde enero: las ya nadadas salen del calendario · 29-31/1 Andalucía Alevín invierno (Cádiz) · 27/2, 10/4 y 29/5 Liga y Final (Torre del Mar) · 15/5 6ª Liga zonal (Granada) · 18-20/6 Andalucía Alevín verano (Sevilla) · 8-11/7 España
});

test('clasificación: por defecto como siempre; se pueden unir años y grupos (tiempos de FAN 1 y FAN 2 juntos)', () => {
  const f = (n, club, nac, t, puesto) => ({ n, club, nac, t, puesto, estado: '', rfen: '' });
  const mk = (sesion, filas) => ({ nombre: '100 Libre', sexo: 'M', categoria: 'Alevín', sesion, filas });
  const A = mk('FAN 1', [f('Ana', 'CNA', 2015, 7000, 1), f('Beto', 'XYZ', 2014, 7300, 2)]);
  const B = mk('FAN 2', [f('Cris', 'ABC', 2015, 7100, 1), f('Dani', 'CNA', 2014, 7500, 2)]);
  ctx.__c = { lenex: { pruebas: [A, B] } }; ctx.__p = A;
  assert.equal(evalIn(ctx, 'dirPares(__c, __p).length'), 1);
  evalIn(ctx, 'DIR_UNIF = {anos: false, grupos: false}');
  const base = evalIn(ctx, "dirClasifBloque(__c, __p, '', () => false, null)");
  assert.ok(!base.includes('Cris'), 'por defecto solo su grupo');
  assert.ok(base.includes('data-unif="grupos:1"') && base.includes('data-unif="anos:1"'));
  evalIn(ctx, 'DIR_UNIF = {anos: false, grupos: true}');
  const g = evalIn(ctx, "dirClasifBloque(__c, __p, '', () => false, null)");
  assert.ok(g.includes('Cris') && g.includes('Dani') && g.includes('FAN 2'));
  evalIn(ctx, 'DIR_UNIF = {anos: true, grupos: true}');
  const t = evalIn(ctx, "dirClasifBloque(__c, __p, '', () => false, null)");
  assert.ok(t.indexOf('Ana') < t.indexOf('Cris') && t.indexOf('Cris') < t.indexOf('Beto') && t.indexOf('Beto') < t.indexOf('Dani'), 'ordenados por tiempo');
  evalIn(ctx, 'DIR_UNIF = {anos: false, grupos: false}');
});
