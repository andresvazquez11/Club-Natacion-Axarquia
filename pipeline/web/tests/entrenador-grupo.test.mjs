import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const h = (d, cs, pool = '25m', comp = 'Jornada', mala = 0) => [d, cs, pool, comp, 'Málaga', 0, 0, 0, mala, [], 'E'];
const nad = (id, evs, mas = {}) => ({ id, n: `Nadador ${id}`, y: 2014, g: 'M', cat: 'ALE', catl: 'Alevín', cy: 2, best: 1, ev: Object.entries(evs).map(([e, H]) => ({ e, h: H, pts: 1, rk: {} })), ...mas });
const A = nad(1, { '50 Libre': [h('2026-03-01', 3300), h('2026-05-01', 3000, '25m', 'x', 1), h('2026-12-19', 3200)] });
const B = nad(2, { '50 Libre': [h('2026-03-01', 3100), h('2026-12-19', 3250)], '100 Braza': [h('2026-12-19', 9000)] });
const ctx = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'graficos.js', 'minimas_ctos.js', 'vistas/accesos.js', 'vistas/ctos.js', 'vistas/ficha.js', 'vistas/historial.js', 'vistas/entrenamientos.js', 'vistas/entrenos-editar.js', 'vistas/entrenos-comparar.js', 'vistas/entrenos-panel.js', 'vistas/entrenador-objetivos.js', 'vistas/entrenador-grupo.js'], { swimmers: [A, B], cats: [{ key: 'ALE', label: 'Alevín', yrs: [2014] }], lists: {}, relevos: { clubes: [] }, wr: {}, fecha: '24/12/2026' });
const ev = (expr, ...args) => { ctx.__a = args; const r = evalIn(ctx, `JSON.stringify(${expr}(...__a))`); return r === undefined ? undefined : JSON.parse(r); };
const HOY = '2026-12-27', ts = d => Date.parse(d + 'T12:00:00');

test('una prueba: mejor marca, cuándo y cambio frente a otras temporadas (sin las marcas anuladas)', () => {
  const a = ev('EGR.filaPrueba', A, '50 Libre', [], [], HOY, 'jun'), b = ev('EGR.filaPrueba', B, '50 Libre', [], [], HOY, 'jun');
  assert.deepEqual([a.m.cs, a.m.d, a.dif], [3200, '2026-12-19', -100]);
  assert.deepEqual([b.m.cs, b.m.d, b.dif], [3100, '2026-03-01', 150]);
  const s = ev('EGR.filaPrueba', B, '100 Braza', [], [], HOY, 'jun'); assert.equal(s.dif, null); assert.ok(s.esta);
  assert.equal(ev('EGR.filaPrueba', A, '100 Braza', [], [], HOY, 'jun').m, null);
  assert.equal(ev('EGR.filaPrueba', A, '50 Libre', [], [], HOY, '50m').m, null);
});

test('entreno: solo las últimas 6 semanas, sin simulacros', () => {
  const t = (dia, cs, mas = {}) => ({ rfen: '1', ev: '50 Libre', dia, cs, ...mas });
  assert.equal(ev('EGR.filaPrueba', A, '50 Libre', [t('2026-12-20', 3400), t('2026-12-21', 3350), t('2026-12-22', 3100, { comp: true }), t('2026-09-20', 3000)], [], HOY, 'jun').ent.cs, 3350);
});

test('una competición: cuántas mejoras, cuántas nuevas y no se mezclan temporadas con el mismo nombre', () => {
  const C = ev('EGR.competiciones', [A, B], HOY); assert.deepEqual(C.map(c => [c.d1, c.nads]), [['2026-12-19', 2], ['2026-03-01', 2]]);
  const R = ev('EGR.resumenComp', C[0]); assert.deepEqual([R.n, R.mj, R.nuevas, R.lejos.length], [2, 1, 1, 1]);
});

test('objetivo de tiempo: se consigue solo con una marca real, en su piscina y después de ponerlo', () => {
  const o = { id: 'a', ev: '50 Libre', pool: '25m', cs: 3200, ini: 3300, ts: ts('2026-10-01'), hasta: '2026-12-31' };
  assert.deepEqual(ev('EOB.estado', A, o, HOY).hecho, { fecha: '2026-12-19', cs: 3200 });
  assert.equal(ev('EOB.estado', A, { ...o, ts: ts('2026-12-20') }, HOY).hecho, null);
  assert.equal(ev('EOB.estado', A, { ...o, pool: '50m' }, HOY).hecho, null);
  const e = ev('EOB.estado', A, { ...o, cs: 3100, ini: 3300, hasta: '2026-12-01' }, HOY); assert.deepEqual([e.hecho, e.falta, e.pct, e.vencido], [null, 100, 50, true]);
  assert.equal(ev('EOB.estado', A, { ...o, ev: '200 Braza' }, HOY).falta, null);
});

test('objetivo escrito: lo marca el entrenador', () => {
  assert.equal(ev('EOB.estado', A, { id: 'a', txt: 'Virajes', ts: 1 }, HOY).hecho, null);
  assert.equal(ev('EOB.estado', A, { id: 'a', txt: 'Virajes', ts: 1, hecho: ts('2026-12-20') }, HOY).hecho.fecha, '2026-12-20');
});

test('ideas de tiempo: siempre más rápidas que su marca', () => {
  const I = ev('EOB.ideas', A, '50 Libre', '25m'); assert.ok(I.length >= 3); I.forEach(x => assert.ok(x.cs < 3200)); assert.deepEqual(ev('EOB.ideas', A, '200 Braza', '25m'), []);
  assert.equal(ev('EOB.finTemporada', '2026-12-27'), '2027-07-31'); assert.equal(ev('EOB.finTemporada', '2027-03-01'), '2027-07-31');
});

test('sin bajar marcas: cuenta desde la última mejora, no desde la primera vez que nada una prueba', () => {
  assert.equal(ev('EGR.sinMejorar', A).d, '2026-12-19'); const b = ev('EGR.sinMejorar', B); assert.deepEqual([b.d, b.nunca, b.n], ['2026-03-01', true, 2]);
});

test('llevan sin venir: solo si el grupo sí entrenaba', () => {
  const t = (rfen, dia) => ({ rfen, dia, nId: rfen, n: rfen, ev: null, cs: 1 }), d1 = ['2026-11-01', '2026-11-03', '2026-11-05'].map(d => t('1', d)), d2 = ['2026-11-01', '2026-11-03', '2026-11-05', '2026-12-01'].map(d => t('2', d));
  assert.deepEqual(ev('EGR.atencion', [A, B], [...d1, ...d2], [], HOY, [], null).filter(x => x.k === 'faltan').map(x => x.L.map(q => q.s.id)), [[1]]);
  assert.equal(ev('EGR.atencion', [A, B], [...d1, ...d2.slice(0, 3)], [], HOY, [], null).filter(x => x.k === 'faltan').length, 0);
});
