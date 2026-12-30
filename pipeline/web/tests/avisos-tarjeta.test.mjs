import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ana = { id: 7, n: 'Ana Prueba', cat: 'ALE', ev: [], y: 2015, g: 'F' };
const mira = (guardado, permiso) => {
  const ls = new Map([['cna_estrella', '7'], ['cna_familia', '["7"]']]); if (guardado) ls.set('cna_avisos', JSON.stringify(guardado));
  const ctx = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/familias.js'], { swimmers: [structuredClone(ana)], cats: [], lists: {} }, { ls });
  ctx.__p = permiso; evalIn(ctx, permiso === undefined ? 'delete globalThis.Notification' : 'globalThis.Notification = {permission: __p}');
  return evalIn(ctx, "avisosEstado(SW['7']).on");
};
test('los avisos solo se dan por activados si el nadador está apuntado y el móvil da permiso', () => {
  assert.equal(mira({ ids: ['7'] }, 'granted'), true);
  assert.equal(mira({ ids: ['7'] }, 'default'), false);      // abrió la página de avisos y salió sin activarlos
  assert.equal(mira({ ids: ['7'] }, undefined), false);      // iPhone sin la web instalada
  assert.equal(mira({ ids: [] }, 'granted'), false);
  assert.equal(mira(null, 'granted'), false);
});
