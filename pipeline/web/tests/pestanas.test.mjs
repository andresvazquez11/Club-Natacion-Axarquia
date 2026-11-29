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

test('calendario (.ics) de la próxima competición y resumen de la temporada', () => {
  const ctx2 = cargar(['comunes.js', 'iconos.js', 'vistas/accesos.js', 'vistas/familias.js', 'vistas/ficha.js', 'vistas/directo.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] }, fecha: '29/11/2026' });
  ctx2.__c = { id: 3186, titulo: 'XLII Campeonato, Cádiz', desde: '2026-12-10', hasta: '2026-12-13', instalacion: 'Complejo Ciudad de Cádiz', lugar: 'Cádiz', inicio: '2026-12-10T08:00', fin: '2026-12-13T18:00' };
  ctx2.__s = { id: 5, n: 'Ana Pérez' };
  const uri = decodeURIComponent(evalIn(ctx2, 'dirIcsUri(__c, __s, [])').replace('data:text/calendar;charset=utf-8,', ''));
  assert.ok(uri.includes('BEGIN:VEVENT') && uri.includes('DTSTART:20261210T080000') && uri.includes('DTEND:20261213T180000'));
  assert.ok(uri.includes('SUMMARY:XLII Campeonato\\, Cádiz') && uri.includes('LOCATION:Complejo Ciudad de Cádiz\\, Cádiz'));
  ctx2.__s2 = { id: 5, n: 'Ana Pérez', ev: [{ e: '50 Libre', rk: { y: {} }, h: [['2026-05-01', 3400, '25m', 'Liga', 'X', 0, 1, 5, null], ['2026-10-10', 3300, '25m', 'Liga', 'X', 0, 2, 5, null], ['2026-11-10', 3250, '25m', 'Liga', 'X', 0, 1, 5, null]] }] };
  const T = evalIn(ctx2, 'JSON.stringify(famTemporadaDatos(__s2))');
  const t = JSON.parse(T);
  assert.equal(t.ini, '2026-09-01'); assert.equal(t.comps, 2); assert.equal(t.carreras, 2); assert.equal(t.mejoras[0].antes, 3400); assert.equal(t.mejoras[0].ahora, 3250);
  const h = evalIn(ctx2, 'temporadaCardHTML(__s2)'); assert.ok(h.includes('data-temporada="5"'));
  const ics = decodeURIComponent(evalIn(ctx2, 'dirIcsUri(__c, null, [])'));
  assert.ok(ics.includes('UID:cna-3186-club@cna-axarquia') && !ics.includes('DESCRIPTION'), 'sin nadador también funciona');
});
