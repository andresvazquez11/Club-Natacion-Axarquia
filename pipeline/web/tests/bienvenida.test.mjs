import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ctx = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/bienvenida.js', 'app.js'], { swimmers: [], cats: [], lists: {} });
const toca = (visto, h = '', q = '') => { ctx.__a = [visto, h, q]; return evalIn(ctx, 'bienvenidaToca(...__a)'); };

test('el vídeo sale una vez al entrar por la portada o por Mi nadador', () => {
  for (const h of ['', '#', '#inicio', '#club', '#mi']) assert.equal(toca(false, h), true, h);
  assert.equal(toca(true, '#club'), false);
});
test('nunca tapa un enlace concreto: aviso, competición, ficha o ayuda', () => {
  for (const h of ['#directo?c=3144', '#nadador/7', '#mi/resultados', '#mi?x=1', '#historia', '#ayuda']) assert.equal(toca(false, h), false, h);
  for (const q of ['?nadador=7', '?no-contar', '?c=3144&n=7']) assert.equal(toca(false, '', q), false, q);
});
test('#ayuda tiene su pantalla y su nombre en el contador', () => {
  assert.equal(evalIn(ctx, "resolverRuta('#ayuda', null, {}).sec"), 'ayuda');
  assert.equal(evalIn(ctx, "seccionVisita('#ayuda', null, {}).title"), 'Ayuda');
});
