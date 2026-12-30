import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ctx = cargar(['comunes.js', 'relevos-calc.js', 'minimas_ctos.js', 'vistas/accesos.js', 'vistas/ctos.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [], desde: '2025-01-01' } });
const ev = (expr, ...args) => { ctx.__a = args; return JSON.parse(evalIn(ctx, `JSON.stringify(${expr}(...__a))`)); };
const nad = (cat, y, g = 'M', evs = []) => ({ id: 1, cat, catl: cat, y, g, ev: evs });

test('cada categoría tiene sus campeonatos y los Benjamines/Prebenjamines no tienen España', () => {
  assert.equal(ev('ctosDe', nad('BEN', 2016), 'es').length, 0);
  assert.deepEqual(ev('ctosDe', nad('BEN', 2016), 'an').map(c => c.id), ['liga', 'an-ben']);
  assert.deepEqual(ev('ctosDe', nad('PRE', 2018), 'an').map(c => c.id), ['liga', 'an-pre']);
  assert.ok(ev('ctosDe', nad('INF', 2013), 'es').some(c => c.id === 'es-infinv'));
  assert.ok(ev('ctosDe', nad('JUN', 2010), 'es').some(c => c.id === 'es-junio'));
  assert.ok(ev('ctosDe', nad('ABS', 1999), 'es').some(c => c.id === 'es-open'));
});

test('mínimas de la FAN (NAT.22/26): Infantil 2013 masculino 100 libre y Júnior sin B en el Absoluto', () => {
  const inf = ev('minimasCto', nad('INF', 2013), ev('ctosDe', nad('INF', 2013), 'an')[0]);
  assert.deepEqual(inf['100 Libre']['50m'], { A: 6344, B: 6662 }); assert.deepEqual(inf['100 Libre']['25m'], { A: 6132, B: 6443 });
  const absinv = ev('CTOS.filter', c => c.id === 'an-absinv')[0] || null;
  const jun = ev('minimasCto', nad('JUN', 2010, 'F'), { tabla: 'fan', soloA: ['JUN'] });
  assert.equal(jun['100 Libre']['50m'].B, null); assert.equal(jun['100 Libre']['50m'].A, 6493);
});

test('mínimas de la RFEN: Infantil 2012 (A 50 m, B 25 m), Júnior 2009 y Open', () => {
  const i = ev('minimasCto', nad('INF', 2012), { tabla: 'inf' });
  assert.equal(i['50 Libre']['50m'].A, 2600); assert.equal(i['50 Libre']['25m'].B, 2475);
  const j = ev('minimasCto', nad('JUN', 2009, 'F'), { tabla: 'jun' });
  assert.equal(j['400 Estilos']['25m'].B, 29845);
  const o = ev('minimasCto', nad('ABS', 1999), { tabla: 'open' });
  assert.equal(o['1500 Libre']['50m'].A, 97900);
  assert.equal(ev('minimasCto', nad('INF', 2013), { tabla: 'inf', sin: ['1500 Libre'] })['1500 Libre'], undefined);
});

test('filasCto: 64,19 en 25 m con crono manual vale la B de la FAN', () => {
  const e = { e: '100 Libre', h: [['2026-11-01', 6400, '25m', 'x', 0, 0, 0, 0, 0, 0, 'M']] };
  const fan = { tabla: 'fan', amb: 'an', desde: '2025-10-10', hasta: '2026-12-10', d1: '2026-12-10' };
  assert.equal(ev('filasCto', nad('INF', 2013, 'M', [e]), fan).rows.find(r => r.ev === '100 Libre').nivel, 'B');
  const rf = { tabla: 'inf', amb: 'es', desde: '2026-01-12', hasta: '2027-02-21', d1: '2027-03-12' };
  const e2 = { e: '100 Libre', h: [['2026-11-01', 5600, '25m', 'x', 0, 0, 0, 0, 0, 0, 'M']] };
  const r = ev('filasCto', nad('INF', 2012, 'M', [e2]), rf).rows.find(r => r.ev === '100 Libre');
  assert.equal(r.nivel, null); assert.equal(r.best['25m'], undefined); assert.ok(r.man['25m']);
});

test('estadoCto: celebrado, cerrado, abierto y por confirmar', () => {
  assert.equal(ev('estadoCto', { d2: '2026-12-13', ins: '2026-11-24' }, '2026-12-14').txt, 'Ya celebrado');
  assert.equal(ev('estadoCto', { d2: '2026-12-13', ins: '2026-11-24' }, '2026-12-01').txt, 'Inscripción cerrada');
  assert.match(ev('estadoCto', { d2: '2027-03-14', ins: '2027-02-24' }, '2026-12-04').txt, /^Inscripción hasta/);
  assert.equal(ev('estadoCto', { d2: '2027-07-18', ins: null }, '2026-12-04').txt, 'Fechas por confirmar');
});

test('Alevín de verano: los 2014 entran por mínimas A/B (NAT.13 y NAT.22), los 2015 no tienen esa tabla', () => {
  assert.deepEqual(ev('ctosDe', nad('ALE', 2014), 'an').map(c => c.id), ['liga', 'an-alever']);
  assert.deepEqual(ev('ctosDe', nad('ALE', 2015), 'an').map(c => c.id), ['liga']);
  const c = ev('ctosDe', nad('ALE', 2014), 'an')[1];
  const m = ev('minimasCto', nad('ALE', 2014, 'F'), c);
  assert.deepEqual(m['100 Libre']['50m'], { A: 7028, B: 7380 }); assert.deepEqual(m['100 Libre']['25m'], { A: 6787, B: 7132 });
});
