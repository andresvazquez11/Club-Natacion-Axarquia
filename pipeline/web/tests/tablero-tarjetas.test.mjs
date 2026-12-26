import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const js = readFileSync(new URL('../vistas/tablero.js', import.meta.url), 'utf8');
test('la explicación de la gráfica solo tiene un sitio donde escribirse', () => assert.equal(js.match(/class="[^"]*\btb-gs\b/g).length, 1));
test('la gráfica dice de qué prueba es en su título', () => assert.match(js, /\.tb-gt'\)\.innerHTML = `<small>Su camino en<\/small> \$\{ev\}`/));
const pn = readFileSync(new URL('../vistas/panel.js', import.meta.url), 'utf8');
test('el camino del referente dice la temporada de cada tiempo', () => { for (const x of ['b && b.t', 'a && a.t', 'Temporada ${nomT(te)}']) assert.ok(pn.includes(x), x); });
