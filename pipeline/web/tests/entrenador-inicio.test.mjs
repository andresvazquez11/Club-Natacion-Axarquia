import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const h = (d, cs, pool = '25m', comp = 'Jornada', mala = 0) => [d, cs, pool, comp, 'Málaga', 0, 0, 0, mala, [], 'E'];
const nad = (id, evs, mas = {}) => ({ id, n: `Nadador ${id}`, y: 2014, g: 'M', cat: 'ALE', catl: 'Alevín', cy: 2, best: 1, ev: Object.entries(evs).map(([e, H]) => ({ e, h: H, pts: 1, rk: {} })), ...mas });
const A = nad(1, { '50 Libre': [h('2026-03-01', 3300), h('2026-05-01', 3000, '25m', 'x', 1), h('2026-12-19', 3200)] });
const B = nad(2, { '50 Libre': [h('2026-03-01', 3100), h('2026-12-19', 3250)], '100 Braza': [h('2026-12-19', 9000)] });
const ctx = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'graficos.js', 'minimas_ctos.js', 'vistas/accesos.js', 'vistas/ctos.js', 'vistas/ficha.js', 'vistas/historial.js', 'vistas/entrenamientos.js', 'vistas/entrenos-editar.js', 'vistas/entrenos-comparar.js', 'vistas/entrenos-panel.js', 'vistas/entrenador-objetivos.js', 'vistas/entrenador-grupo.js', 'vistas/entrenador-inicio.js'], { swimmers: [A, B], cats: [{ key: 'ALE', label: 'Alevín', yrs: [2014] }], lists: {}, relevos: { clubes: [] }, wr: {}, fecha: '24/12/2026' });
const ev = (expr, ...args) => { ctx.__a = args; const r = evalIn(ctx, `JSON.stringify(${expr}(...__a))`); return r === undefined ? undefined : JSON.parse(r); };

test('calendario: semanas de lunes a domingo con el número de cada día', () => {
  const D = ev('EIN.semanas', '2026-12'); assert.equal(D.length, 5); assert.deepEqual(D[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.equal(ev('EIN.semanas', '2028-02').flat().filter(Boolean).length, 29); assert.equal(ev('EIN.semanas', '2027-02').length, 4);
  for (const m of ['2026-11', '2027-08']) ev('EIN.semanas', m).forEach(s => assert.equal(s.length, 7));
});

test('un entrenador, un nombre: los entrenos antiguos sin cuenta se unen solo si no hay duda', () => {
  const uno = [{ coach: 'Rubén', coachEmail: 'R@x.es' }, { coach: 'ruben ' }], dos = [...uno, { coach: 'Rubén', coachEmail: 'otro@x.es' }];
  assert.equal(ev('entCoachId', uno[1], uno), 'r@x.es'); assert.equal(ev('entCoachId', uno[0], uno), 'r@x.es');
  assert.equal(ev('entCoachId', dos[1], dos), 'ruben');
  assert.equal(ev('entCoachId', {}, uno), ''); assert.equal(ev('entCoachId', { coach: 'Javier' }, uno), 'javier');
});
