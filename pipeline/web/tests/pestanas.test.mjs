import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ctx = cargar(['comunes.js', 'iconos.js', 'vistas/accesos.js', 'vistas/familias.js', 'vistas/ficha.js'], { swimmers: [], cats: [{ key: 'ALE', label: 'Alevín' }], lists: {}, relevos: { cats: [{ key: 'ALE' }] }, claves_by: { '7': 1 } });
const tabs = (sub, s) => { ctx.__s = s; ctx.__sub = sub; return evalIn(ctx, 'fichaTabsHTML(__s, __sub)'); };

test('ficha: 6 pestañas principales y pastillas debajo en Rankings y Objetivos', () => {
  const s = { id: 7, n: 'Ana Pérez', cat: 'ALE', ev: [] };
  const h = tabs('resumen', s);
  assert.equal((h.match(/<nav class="tabs ficha-tabs"[\s\S]*?<\/nav>/)[0].match(/<a /g) || []).length, 6);
  assert.ok(!h.includes('ficha-sub'), 'en Resumen no hay segundo nivel');
  const r = tabs('club', s);
  assert.ok(r.includes('ficha-sub') && r.includes('Su puesto') && r.includes('En el club') && r.includes('Comparar'));
  const o = tabs('andalucia', s);
  assert.ok(o.includes('Cto. de España') && o.includes('Cto. de Andalucía') && o.includes('Relevos'));
});

test('rankingsNavHTML: Rankings, Campeonatos y Comparar nadadores juntos', () => {
  const h = evalIn(ctx, "rankingsNavHTML('campeonatos')");
  assert.ok(h.includes('#rankings') && h.includes('#campeonatos') && h.includes('#comparar') && h.includes('aria-current="page">Campeonatos'));
});
