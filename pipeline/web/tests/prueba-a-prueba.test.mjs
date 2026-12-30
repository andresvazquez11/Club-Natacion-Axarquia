/* Resumen del nadador: lo que depende de la prueba elegida va junto y con la barra fija; lo general va después y sin ella. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const W = path.join(import.meta.dirname, '..'), lee = f => fs.readFileSync(path.join(W, f), 'utf8'), js = lee('vistas/panel.js'), ficha = lee('vistas/ficha.js'), css = lee('nuevo.css');
const i = js.indexOf('<div class="p-uno" id="p-prueba">'), f = js.indexOf('id="p-todas"'), uno = js.slice(i, f), resto = js.slice(f, js.indexOf('id="p-proxima"') + 200);

test('los bloques de una prueba van dentro de su parte, y los de todas las pruebas fuera', () => {
  assert.ok(i > 0 && f > i);
  for (const z of ['elg', 'pru', 's1', 'cmp', 'fra', 'evo', 'edad', 'ref']) assert.match(uno, new RegExp(`data-z="${z}"`), z);
  for (const z of ['mej', 'pos', 'metas', 'obj', 'esc', 'prox']) { assert.match(resto, new RegExp(`data-z="${z}"`), z); assert.doesNotMatch(uno, new RegExp(`data-z="${z}"`), z); }
});
test('la barra dice qué prueba se está viendo y deja cambiarla', () => { assert.match(js, /Estás viendo/); assert.match(js, /Prueba anterior/); assert.match(js, /Prueba siguiente/); });
test('la comparación con otros nadadores está siempre abierta: no se puede plegar', () => {
  assert.match(js, /<h2>Comparar con otros nadadores<\/h2>/); assert.match(css, /\.p-cmp \.cc-det > summary\{display:none\}/); assert.match(lee('vistas/carrera.js'), /caja\.open = true/);
});
test('se sigue pudiendo elegir cualquier carrera de la temporada, relevos incluidos', () => { assert.match(ficha, /id="res-ult"/); assert.match(ficha, /pintarUltimaCarrera\(app, s\)/); assert.match(ficha, /Todas sus carreras y relevos/); });
test('comparar tramo a tramo: barras en las cortas; líneas, ritmo medio y ampliar en las largas', async () => {
  const { cargar, evalIn } = await import('./cargar.mjs'), ctx = cargar(['comunes.js', 'iconos.js', 'graficos.js', 'vistas/carrera.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } });
  const g = (n, ev, paso = 50) => { ctx.__a = Array.from({length: n}, (_, i) => 3300 + i * 10); ctx.__b = ctx.__a.map(x => x - 150); ctx.__e = ev; ctx.__p = paso; return evalIn(ctx, "carTresGraficas({n: 'Ana P.'}, {n: 'Eva M.'}, __a, __b, __p, n => n.n.split(' ')[0], __e)"); };
  const c = g(4, '200 Estilos'); assert.match(c, /Ritmo medio cada 50 m/); assert.match(c, /Braza/); assert.doesNotMatch(c, /Ampliar por tramos|cct-m/);
  const l = g(30, '1500 Libre'); assert.match(l, /Ampliar por tramos/); assert.equal((l.match(/class="cct-m"/g) || []).length, 4, 'ritmo medio de los dos, en las dos vistas'); assert.doesNotMatch(l, /NaN|undefined/);
  assert.doesNotMatch(g(8, '400 Estilos'), /class="cct-m"/, 'en estilos el ritmo medio solo va escrito');
});
