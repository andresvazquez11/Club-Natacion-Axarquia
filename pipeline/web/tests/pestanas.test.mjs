import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ctx = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'minimas_ctos.js', 'vistas/accesos.js', 'vistas/ctos.js', 'vistas/familias.js', 'vistas/ficha.js'], { swimmers: [], cats: [{ key: 'ALE', label: 'Alevín' }], lists: {}, relevos: { cats: [{ key: 'ALE' }] }, claves_by: { '7': 1 } });
const tabs = (sub, s) => { ctx.__s = s; ctx.__sub = sub; return evalIn(ctx, 'fichaTabsHTML(__s, __sub)'); };

test('ficha: 6 pestañas principales y pastillas debajo en Rankings y Objetivos', () => {
  const s = { id: 7, n: 'Ana Pérez', cat: 'ALE', ev: [] };
  const h = tabs('resumen', s);
  assert.equal((h.match(/<nav class="tabs ficha-tabs"[\s\S]*?<\/nav>/)[0].match(/<a /g) || []).length, 6);
  assert.ok(!h.includes('ficha-sub'), 'en Resumen no hay segundo nivel');
  const r = tabs('club', s);
  assert.ok(r.includes('ficha-sub') && r.includes('Su puesto') && r.includes('En el club') && r.includes('Comparar'));
  const o = tabs('andalucia', s);
  assert.ok(o.includes('>España<') && o.includes('>Andalucía<') && o.includes('Relevos'));
});

test('rankingsNavHTML: Rankings, Campeonatos y Comparar nadadores juntos', () => {
  const h = evalIn(ctx, "rankingsNavHTML('campeonatos')");
  assert.ok(h.includes('#rankings') && h.includes('#campeonatos') && h.includes('#comparar') && /aria-current="page"><svg[^>]*><use[^>]*\/><\/svg><span>Campeonatos<\/span>/.test(h));
});

test('calendario: enlace al archivo .ics de la competición y resumen de la temporada', () => {
  const ctx2 = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'minimas_ctos.js', 'vistas/accesos.js', 'vistas/ctos.js', 'vistas/familias.js', 'vistas/ficha.js', 'vistas/directo.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] }, fecha: '29/11/2026' });
  ctx2.__c = { id: 3186 };
  assert.equal(evalIn(ctx2, 'dirIcsHref(__c)'), 'ics/3186.ics');
  ctx2.__s2 = { id: 5, n: 'Ana Pérez', ev: [{ e: '50 Libre', rk: { y: {} }, h: [['2026-05-01', 3400, '25m', 'Liga', 'X', 0, 1, 5, null], ['2026-10-10', 3300, '25m', 'Liga', 'X', 0, 2, 5, null], ['2026-11-10', 3250, '25m', 'Liga', 'X', 0, 1, 5, null]] }] };
  const t = JSON.parse(evalIn(ctx2, 'JSON.stringify(famTemporadaDatos(__s2))'));
  assert.equal(t.ini, '2026-09-01'); assert.equal(t.comps, 2); assert.equal(t.carreras, 2); assert.equal(t.mejoras[0].antes, 3400); assert.equal(t.mejoras[0].ahora, 3250);
  const h = evalIn(ctx2, 'temporadaCardHTML(__s2)'); assert.ok(h.includes('data-temporada="5"'));
});
