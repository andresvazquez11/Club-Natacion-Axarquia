import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const DATA = { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } };
const ARCH = ['comunes.js', 'relevos-calc.js', 'iconos.js', 'graficos.js', 'minimas_ctos.js', 'vistas/accesos.js', 'vistas/ctos.js', 'vistas/entrenamientos.js'];
const ctx = cargar(ARCH, structuredClone(DATA));
const ev = (expr, ...args) => { ctx.__a = args; return JSON.parse(evalIn(ctx, `JSON.stringify(${expr}(...__a))`)); };

const DIA = Date.UTC(2026, 9, 20, 9);   // 20 oct 2026
const D = {
  sesiones: [
    { id: 's1', fecha: DIA, coach: 'Ana', estilo: 'libre', dist: 50 },
    { id: 's2', fecha: DIA + 7 * 864e5, coach: 'Ana', estilo: 'braza', dist: 100 },
  ],
  resultados: [
    { id: 'r1', sesId: 's1', nId: 'a', ms: 31230, ronda: 1 },                                  // antiguo: estilo de la sesión
    { id: 'r2', sesId: 's1', nId: 'b', ms: 29870, ronda: 1, estilo: 'libre', dist: 50 },
    { id: 'r3', sesId: 's1', nId: 'a', ms: 88000, ronda: 2, estilo: 'espalda', dist: 100 },
    { id: 'r4', sesId: 's2', nId: 'a', ms: 30500, ronda: 1, estilo: 'libre', dist: 50 },
    { id: 'r5', sesId: 'x', nId: 'a', ms: 1000 },                                              // sesión inexistente: se ignora
  ],
  nadadores: [{ id: 'a', n: 'Ana Cron', rfen: '7' }, { id: 'b', n: 'Beto', rfen: '99' }],
};
const SW = { '7': { id: 7, n: 'Ana Web', cat: 'ALE' } };

test('entTiempos: une sesión, prueba y nadador de la web; pasa a centésimas', () => {
  const T = ev('entTiempos', D, SW);
  assert.equal(T.length, 4);
  const r1 = T.find(t => t.id === 'r1');
  assert.equal(r1.ev, '50 Libre'); assert.equal(r1.cs, 3123); assert.equal(r1.n, 'Ana Web'); assert.equal(r1.cat, 'ALE');
  assert.equal(T.find(t => t.id === 'r3').ev, '100 Espalda');
  const b = T.find(t => t.id === 'r2');
  assert.equal(b.rfen, null); assert.equal(b.cat, null); assert.equal(b.n, 'Beto');   // licencia que no está en la web
});

test('entFiltrar: por categoría, estilo y periodo', () => {
  const T = ev('entTiempos', D, SW);
  ctx.__T = T;
  const f = o => ev('entFiltrar', T, o, DIA + 8 * 864e5).map(t => t.id).sort();
  assert.deepEqual(f({ cat: 'ALE' }), ['r1', 'r3', 'r4']);
  assert.deepEqual(f({ estilo: 'libre' }), ['r1', 'r2', 'r4']);
  assert.deepEqual(f({ dias: '7' }), ['r4']);
  assert.deepEqual(f({ cat: 'all', estilo: 'all', dias: 'all' }), ['r1', 'r2', 'r3', 'r4']);
});

test('entResumen: entrenamientos, mejores por prueba y nadadores', () => {
  const R = ev('entResumen', ev('entTiempos', D, SW));
  assert.equal(R.tiempos, 4);
  assert.deepEqual(R.entrenamientos.map(e => [e.sesId, e.series, e.nads]), [['s2', 1, 1], ['s1', 2, 2]]);
  assert.deepEqual(R.pruebas.map(p => p.ev), ['50 Libre', '100 Espalda']);   // orden: libre, espalda, braza, mariposa
  const libre = R.pruebas[0];
  assert.deepEqual(libre.nads.map(m => [m.nId, m.mejor, m.veces, m.ultimo.cs]), [['b', 2987, 1, 2987], ['a', 3050, 2, 3050]]);
  assert.deepEqual(R.nadadores.map(m => [m.nId, m.tiempos, m.sesiones]), [['a', 3, 2], ['b', 1, 1]]);
});

test('entEvolucion: mejor tiempo de cada día de un nadador en una prueba', () => {
  const T = ev('entTiempos', D, SW);
  assert.deepEqual(ev('entEvolucion', T, 'a', '50 Libre').map(t => t.cs), [3123, 3050]);
});

test('accesosDe: Entrenamientos solo en móviles donde entró un entrenador', () => {
  const sin = cargar(ARCH, structuredClone(DATA));
  const con = cargar(ARCH, structuredClone(DATA), { ls: new Map([['cna_entrenador', '1']]) });
  const subs = c => JSON.parse(evalIn(c, `JSON.stringify(accesosDe({id: 9, cat: 'BEN'}).map(a => a[0]))`));
  assert.ok(!subs(sin).includes('entrenos'));
  assert.deepEqual(subs(con).slice(-1), ['entrenos']);
  assert.ok(evalIn(con, 'ICONOS').includes('i-pizarra'));
});

test('rutas: #entrenamientos es una sección y entrenos una pantalla de la ficha', () => {
  const c = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js', 'app.js'], structuredClone(DATA));
  c.__s = { '7': { id: 7, cat: 'BEN' } };
  const r = h => { c.__h = h; return evalIn(c, 'resolverRuta(__h, null, __s)'); };
  assert.equal(r('#entrenamientos?cat=ALE').sec, 'entrenamientos');
  assert.equal(r('#entrenamientos?cat=ALE').params.cat, 'ALE');
  assert.equal(r('#nadador/7/entrenos').sub, 'entrenos');
  assert.equal(r('#nadador/7/entrenos').redirigir, undefined);
});

test('entTiempos: la serie siempre es un entero (nunca HTML guardado en la base de datos)', () => {
  const D2 = structuredClone(D);
  D2.resultados[1].ronda = '<img src=x onerror=alert(1)>';
  const T = ev('entTiempos', D2, SW);
  assert.equal(T.find(t => t.id === 'r2').ronda, 1);
});

test('entMejorCompeticion: siempre en equivalente de 25 m; la de 50 m se convierte y gana si es mejor', () => {
  const c = cargar(ARCH, structuredClone(DATA));
  const s = { g: 'M', ev: [{ e: '50 Libre', h: [
    ['2026-01-10', 3200, '25m', 'A', '', 0, 0, 0, 0],
    ['2026-02-10', 3203, '50m', 'B', '', 0, 0, 0, 0],      // 32.03 − 0.60 = 31.43 en 25 m: mejor
    ['2026-03-10', 3000, '25m', 'P', '', 0, 0, 0, 1],      // parcial: no cuenta
  ] }] };
  c.__s = s;
  const m = JSON.parse(evalIn(c, `JSON.stringify(entMejorCompeticion(__s, '50 Libre'))`));
  assert.deepEqual(m, { cs: 3143, fecha: '2026-02-10', pool: '50m', real: 3203 });
  assert.equal(evalIn(c, `entMejorCompeticion(__s, '100 Libre')`), null);
});

test('entMejorEntrenoPrevio: el mejor tiempo anterior de la misma prueba, sin contar el propio', () => {
  const T = ev('entTiempos', D, SW);
  const r4 = T.find(t => t.id === 'r4');
  assert.equal(ev('entMejorEntrenoPrevio', T, r4).id, 'r1');                 // 31.23 del día 20
  assert.equal(ev('entMejorEntrenoPrevio', T, T.find(t => t.id === 'r1')), null);
});

test('entStatsNadador: primero, mejor, media, mejora y tendencia', () => {
  const T = ev('entTiempos', D, SW);
  const st = ev('entStatsNadador', T, 'a', '50 Libre');
  assert.equal(st.veces, 2); assert.equal(st.primero.cs, 3123); assert.equal(st.mejor.cs, 3050); assert.equal(st.media, 3087);
  assert.equal(st.mejora, 73); assert.ok(Math.abs(st.mejoraPct - 2.34) < 0.01);
  assert.ok(st.tendencia < 0);                       // va más rápido
  assert.equal(ev('entStatsNadador', T, 'a', '200 Mariposa'), null);
});

test('entTiempos: descarta tiempos imposibles (menos de 10 s por cada 50 m)', () => {
  const D2 = structuredClone(D);
  D2.resultados.push({ id: 'rx', sesId: 's1', nId: 'a', ms: 1553, ronda: 1, estilo: 'libre', dist: 50 });
  assert.ok(!ev('entTiempos', D2, SW).some(t => t.id === 'rx'));
});

test('entGrupo: sesiones del grupo y, por nadador, asistencia y estilos', () => {
  const G = ev('entGrupo', ev('entTiempos', D, SW));
  assert.equal(G.sesiones, 2);
  assert.deepEqual(G.nadadores.map(m => [m.nId, m.sesiones, Math.round(m.asistencia), m.tiempos, m.estilos]),
    [['a', 2, 100, 3, ['libre', 'espalda']], ['b', 1, 50, 1, ['libre']]]);
});

test('entDispersion: por día, más rápido, mediana y más lento', () => {
  const X = ev('entDispersion', ev('entTiempos', D, SW), '50 Libre');
  assert.equal(X.puntos.length, 3);
  assert.deepEqual(X.dias.map(d => [d.n, d.min, d.mediana, d.max]), [[2, 2987, 3055, 3123], [1, 3050, 3050, 3050]]);
});

test('entTiempos: marca los tiempos de simulación (campo sim o id sim_) y entResumen lo pasa al entrenamiento', () => {
  const D2 = structuredClone(D);
  D2.sesiones[0].sim = true;
  D2.sesiones.push({ id: 'sim_s9', fecha: DIA + 9 * 864e5, coach: 'Sim', estilo: 'libre', dist: 50 });
  D2.resultados.push({ id: 'sim_r9', sesId: 'sim_s9', nId: 'a', ms: 30000, ronda: 1 });
  const T = ev('entTiempos', D2, SW);
  assert.deepEqual(T.map(t => [t.id, t.sim]), [['r1', true], ['r2', true], ['r3', true], ['r4', false], ['sim_r9', true]]);
  assert.deepEqual(ev('entResumen', T).entrenamientos.map(e => [e.sesId, e.sim]), [['sim_s9', true], ['s2', false], ['s1', true]]);
});

test('entTiempos: pasa la nota del tiempo, recortada a 200 (el escape se hace al pintar)', () => {
  const D2 = structuredClone(D);
  D2.resultados[1].nota = '<b>viraje</b>';
  D2.resultados[3].nota = 'x'.repeat(300);
  const T = ev('entTiempos', D2, SW);
  assert.equal(T.find(t => t.id === 'r2').nota, '<b>viraje</b>');
  assert.equal(T.find(t => t.id === 'r4').nota.length, 200);
  assert.equal(T.find(t => t.id === 'r1').nota, null);
});

test('entGrupo: cuenta como asistencia estar en «presentes» aunque no haya tiempos', () => {
  const T = ev('entTiempos', D, SW);
  const sin = ev('entGrupo', T, D.sesiones);
  assert.deepEqual(sin.nadadores.find(m => m.nId === 'b').sesiones, 1);
  const ses = structuredClone(D.sesiones); ses[1].presentes = ['a', 'b'];
  const con = ev('entGrupo', T, ses);
  const b = con.nadadores.find(m => m.nId === 'b');
  assert.equal(b.sesiones, 2); assert.equal(Math.round(b.asistencia), 100);
});

test('entTiempos: estilos propios del club («piernas») con su nombre; nunca HTML como estilo', () => {
  const D2 = structuredClone(D);
  D2.estilos = [{ id: 'piernas', nombre: 'Piernas con tabla' }];
  D2.resultados.push({ id: 'rp', sesId: 's1', nId: 'a', ms: 45000, ronda: 3, estilo: 'piernas', dist: 50 });
  D2.resultados.push({ id: 'rx', sesId: 's1', nId: 'b', ms: 45000, ronda: 3, estilo: '<b>x</b>', dist: 50 });
  const T = ev('entTiempos', D2, SW);
  const p = T.find(t => t.id === 'rp');
  assert.equal(p.estilo, 'piernas'); assert.equal(p.ev, '50 Piernas con tabla');
  assert.equal(T.find(t => t.id === 'rx').estilo, 'libre');          // estilo inválido: el de la sesión
  const R = ev('entResumen', T);
  assert.equal(R.pruebas[R.pruebas.length - 1].ev, '50 Piernas con tabla');   // los propios, después de los 4
  assert.deepEqual(ev('entEstilosDe', T), ['libre', 'espalda', 'piernas']);
});

test('entFiltrar: por semana (lunes) y por día', () => {
  const T = ev('entTiempos', D, SW);
  const lunes = ev('entLunes', DIA);
  assert.deepEqual(ev('entFiltrar', T, { sem: lunes }).map(t => t.id).sort(), ['r1', 'r2', 'r3']);
  assert.deepEqual(ev('entFiltrar', T, { dia: T.find(t => t.id === 'r4').dia }).map(t => t.id), ['r4']);
});

test('entTabla y entCompararSeries: nadadores × series de un entrenamiento', () => {
  const T = ev('entTiempos', D, SW).filter(t => t.sesId === 's1');
  const tb = ev('entTabla', T);
  assert.deepEqual(tb.series.map(s => [s.ronda, s.ev]), [[1, '50 Libre'], [2, '100 Espalda']]);
  assert.deepEqual(tb.filas.map(f => [f.n, Object.keys(f.t)]), [['Ana Web', ['1', '2']], ['Beto', ['1']]]);
  assert.deepEqual(ev('entCompararSeries', tb, 1, 2).map(x => [x.n, x.a, x.b, x.dif]), [['Ana Web', 3123, 8800, 5677]]);
});

test('entUltimoEntrenoPrevio: el más reciente de otro entrenamiento, no el mejor', () => {
  const T = ev('entTiempos', { ...D, sesiones: [...D.sesiones, { id: 's3', fecha: DIA + 14 * 864e5 }],
    resultados: [...D.resultados, { id: 'r6', sesId: 's3', nId: 'a', ms: 32000, ronda: 1, estilo: 'libre', dist: 50 }] }, SW);
  ctx.__T = T;
  const ult = JSON.parse(evalIn(ctx, 'JSON.stringify(entUltimoEntrenoPrevio(__T, __T.find(t => t.id === "r6")))'));
  assert.equal(ult.id, 'r4');
});

test('entGraficoSeries: una línea por nadador que nadó las series elegidas; aviso si no hay series', () => {
  const T = ev('entTiempos', D, SW).filter(t => t.sesId === 's1');
  ctx.__tb = evalIn(ctx, 'entTabla')(T);
  const svg = evalIn(ctx, 'entGraficoSeries(__tb, [1, 2], null)');
  assert.equal((svg.match(/<polyline/g) || []).length, 1);     // solo Ana nadó las dos series
  assert.equal((svg.match(/class="ent-dot/g) || []).length, 3);
  assert.match(svg, /data-tip="/);                                // el valor de cada punto, al tocarlo
  assert.match(evalIn(ctx, 'entGraficoSeries(__tb, [], null)'), /Elige al menos una serie/);
});

test('entComparativaRango: todas las series de los elegidos entre dos fechas, en orden', () => {
  const T = ev('entTiempos', D, SW);
  const d1 = T.find(t => t.id === 'r1').dia, d2 = T.find(t => t.id === 'r4').dia;
  const CR = ev('entComparativaRango', T, '50 Libre', ['a', 'b'], '', '');
  assert.deepEqual(CR.slots.map(s => [s.sesId, s.ronda]), [['s1', 1], ['s2', 1]]);
  assert.deepEqual(CR.lineas.map(l => [l.nId, Object.keys(l.t).length]), [['a', 2], ['b', 1]]);
  assert.deepEqual(ev('entComparativaRango', T, '50 Libre', ['a'], d2, d2).slots.map(s => s.sesId), ['s2']);
  assert.deepEqual(ev('entComparativaRango', T, '50 Libre', ['a'], d1, d1).slots.map(s => s.sesId), ['s1']);
});

test('entGraficoSeries: con nadadores elegidos solo dibuja los suyos', () => {
  const T = ev('entTiempos', D, SW).filter(t => t.sesId === 's1');
  ctx.__tb = evalIn(ctx, 'entTabla')(T);
  assert.equal((evalIn(ctx, 'entGraficoSeries(__tb, [1], ["b"])').match(/class="ent-dot/g) || []).length, 1);
  assert.equal((evalIn(ctx, 'entGraficoSeries(__tb, [1], [])').match(/class="ent-dot/g) || []).length, 2);
});

test('entTiempos: una rota es su propia prueba (sale en gráficas y solo se compara con la misma rota)', () => {
  const D2 = structuredClone(D);
  D2.resultados.push({ id: 'r6', sesId: 's2', nId: 'a', ms: 150000, ronda: 2, estilo: 'libre', dist: 200, parciales: [30000, 115000, 150000], rota: { tramos: [50, 100, 50], desc: [10, 20] } },
    { id: 'r7', sesId: 's2', nId: 'a', ms: 170000, ronda: 3, estilo: 'libre', dist: 200, rota: { tramos: [100, 100], desc: [15] } },
    { id: 'r8', sesId: 's2', nId: 'b', ms: 140000, ronda: 2, estilo: 'libre', dist: 200, rota: '<b>' });
  const T = ev('entTiempos', D2, SW);
  assert.equal(T.find(t => t.id === 'r6').ev, '200 Libre · rota 50·100·50 (10·20 s)');
  assert.equal(T.find(t => t.id === 'r7').ev, '200 Libre · rota 100·100 (15 s)');
  assert.equal(T.find(t => t.id === 'r8').ev, '200 Libre');   // rota mal guardada: cuenta como serie normal
  const R = ev('entResumen', T);
  const evs = R.pruebas.map(p => p.ev);
  assert.ok(evs.indexOf('200 Libre') < evs.indexOf('200 Libre · rota 100·100 (15 s)'));
  ctx.__T = T;
  assert.equal(evalIn(ctx, `entComparar(__T, __T.find(t => t.id === 'r6')).ent`), null);   // no se compara con el 200 normal
});

test('ritmo: objetivo de su marca de 200 o 400, 400 estimado del 200, ritmo a mano y media del grupo', () => {
  const c = cargar(ARCH, structuredClone(DATA));
  c.SW = { '7': { id: 7, n: 'Ana', g: 'F', ev: [{ e: '200 Libre', h: [['2026-03-01', 15560, '25m', 'x', 'y', 0, 0, 0, 0]] }, { e: '100 Libre', h: [['2026-03-01', 7000, '25m', 'x', 'y', 0, 0, 0, 0]] }] } };
  evalIn(c, 'Object.assign(SW, globalThis.SW)');
  const t = (o) => Object.assign({ estilo: 'libre', dist: 100, rfen: '7', ritmo: null }, o);
  c.__t = [t({ cs: 7600 }), t({ cs: 8200, rfen: null }), t({ cs: 9000, rfen: null, ritmo: { ref: '200', mano: 8000 } })];
  const r = (expr) => JSON.parse(evalIn(c, `JSON.stringify(${expr})`));
  assert.deepEqual(r('entObjetivoPropio(__t[0], "200")'), { cs: 7780, base: 'marca' });              // 2:35.60 / 2
  assert.deepEqual(r('entObjetivoPropio(__t[0], "400")'), { cs: Math.round(15560 * 2 ** 1.06 / 4), base: 'est' });
  assert.deepEqual(r('entObjetivoPropio(__t[0], "mejor")'), { cs: 7000, base: 'marca' });
  assert.deepEqual(r('entObjetivoPropio(__t[2], "200")'), { cs: 8000, base: 'mano' });
  assert.equal(r('entObjetivoPropio(__t[1], "200")'), null);
  assert.deepEqual(r('[...entObjetivos(__t, "200").values()].map(o => o.base)'), ['marca', 'media', 'mano']);
  assert.equal(r('entObjetivos(__t, "200").get(__t[1]).cs'), Math.round((7780 / 100 + 8000 / 100) / 2 * 100));
});

test('ritmo: cada nadador en su zona (dentro, cerca, fuera) y ordenados del más rápido al más lento', () => {
  const c = cargar(ARCH, structuredClone(DATA));
  evalIn(c, `Object.assign(SW, {'1': {id: 1, n: 'A', ev: [{e: '200 Libre', h: [['2026-03-01', 16000, '25m', 'x', 'y', 0, 0, 0, 0]]}]},
    '2': {id: 2, n: 'B', ev: [{e: '200 Libre', h: [['2026-03-01', 16000, '25m', 'x', 'y', 0, 0, 0, 0]]}]},
    '3': {id: 3, n: 'C', ev: [{e: '200 Libre', h: [['2026-03-01', 16000, '25m', 'x', 'y', 0, 0, 0, 0]]}]}})`);
  const T = (nId, rfen, cs) => ({ nId, n: nId, rfen, cs, estilo: 'libre', dist: 100, ritmo: null });
  c.__tb = { filas: [{ nId: 'b', n: 'B', rfen: '2', t: { 1: T('b', '2', 8200) } }, { nId: 'a', n: 'A', rfen: '1', t: { 1: T('a', '1', 7900) } },
    { nId: 'c', n: 'C', rfen: '3', t: { 1: T('c', '3', 9000) } }] };
  const D = JSON.parse(evalIn(c, `JSON.stringify(entDatosRitmo(__tb, [1], new Set(['a', 'b', 'c']), '200'))`));
  // objetivo 1:20.00; el de 400 estimado: 1:20.00 × 2^1.06 / 2 ≈ 1:23.40
  assert.deepEqual(D.filas.map(f => [f.nId, f.zona]), [['a', 'dentro'], ['b', 'cerca'], ['c', 'fuera']]);
  const h = evalIn(c, `entGraficoRitmo(entDatosRitmo(__tb, [1], new Set(['a', 'b', 'c']), '200'), '200', n => 'Serie ' + n)`);
  assert.match(h, /su ritmo de 200/);
  assert.match(h, /ent-zp-dentro/); assert.match(h, /ent-zp-cerca/); assert.match(h, /ent-zp-fuera/);
  assert.match(h, /● 1<\/b><span>A su ritmo de 200 o mejor/);
});

test('entRitmoGuardado: solo acepta lo que guarda el cronómetro', () => {
  assert.deepEqual(ev('entRitmoGuardado', { ref: '400', mano: '8000', cs: 7700.4, base: 'est' }), { ref: '400', mano: 8000, cs: 7700, base: 'est', mas: null, tol: null });
  assert.equal(ev('entRitmoGuardado', { ref: '<b>' }), null);
});

test('ritmo pedido: objetivo = su ritmo + los segundos de la serie; casillas en el ritmo / más rápido / más lento', () => {
  const c = cargar(ARCH, structuredClone(DATA));
  evalIn(c, `Object.assign(SW, {'1': {id: 1, n: 'A', ev: [{e: '200 Libre', h: [['2026-03-01', 14400, '25m', 'x', 'y', 0, 0, 0, 0]]}]}})`);
  const T = (r, cs, mas) => ({ cs, estilo: 'libre', dist: 100, rfen: '1', ritmo: { ref: '200', mano: null, cs: null, base: null, mas, tol: 100 } });
  // ritmo de 200 = 1:12.00 cada 100; series a +10 (1:22.00) y a +4 (1:16.00)
  c.__tb = { filas: [{ nId: 'a', n: 'A', rfen: '1', t: { 1: T(1, 8150, 1000), 2: T(2, 7950, 1000), 3: T(3, 8350, 1000), 4: T(4, 7640, 400) } }] };
  const P = JSON.parse(evalIn(c, `JSON.stringify(entDatosPedido(__tb, [1, 2, 3, 4], new Set(['a']), '200', 0))`));
  const f = P.filas[0];
  assert.deepEqual([1, 2, 3, 4].map(r => [f.c[r].o.cs, f.c[r].zona]), [[8200, 'ritmo'], [8200, 'rapido'], [8200, 'lento'], [7600, 'ritmo']]);
  assert.equal(f.ok, 2);
  assert.equal(evalIn(c, `entEsPedido(__tb, [1], '200')`), true);
  assert.equal(evalIn(c, `entEsPedido(__tb, [1], '400')`), false);
  // con margen de ±2 s, la del 2 (−2.5 s) sigue fuera y la del 1 (−0.5) dentro
  const P2 = JSON.parse(evalIn(c, `JSON.stringify(entDatosPedido(__tb, [1, 2, 3, 4], new Set(['a']), '200', 200))`));
  assert.equal(P2.filas[0].c[2].zona, 'rapido');
  const h = evalIn(c, `entGraficoPedido(entDatosPedido(__tb, [1, 2, 3, 4], new Set(['a']), '200', 0), '200', (r, t) => t)`);
  assert.match(h, /\+10″/); assert.match(h, /\+4″/); assert.match(h, /2\/4/);
});

test('parciales: de acumulados en milésimas a cada 50 en centésimas; incompletos, rota y 50 m no valen', () => {
  const t = o => Object.assign({ dist: 200, rota: null, parciales: [31000, 65500, 100200, 135000] }, o);
  assert.deepEqual(ev('entParciales', t({})), [3100, 3450, 3470, 3480]);
  assert.equal(ev('entParciales', t({ parciales: [31000, null, 100200, 135000] })), null);   // un parcial sin tomar
  assert.equal(ev('entParciales', t({ parciales: [31000, 65500, 135000] })), null);          // faltan
  assert.equal(ev('entParciales', t({ parciales: [31000, 30000, 100200, 135000] })), null);  // no crecen
  assert.equal(ev('entParciales', t({ rota: { tramos: [100, 100], desc: [10] } })), null);
  assert.equal(ev('entParciales', t({ dist: 50, parciales: [31000] })), null);
});

test('parciales: series con parciales del entreno y sus tres gráficas', () => {
  const T = (nId, n, r, p) => ({ nId, n, ronda: r, dist: 100, cs: Math.round(p[1] / 10), parciales: p });
  ctx.__tb = { series: [{ ronda: 1, ev: '100 Libre' }, { ronda: 2, ev: '100 Libre' }, { ronda: 3, ev: '50 Libre' }],
    filas: [{ nId: 'a', n: 'Ana', t: { 1: T('a', 'Ana', 1, [33000, 70000]), 2: T('a', 'Ana', 2, [34000, 68000]), 3: { dist: 50, cs: 3000 } } },
      { nId: 'b', n: 'Bea', t: { 1: T('b', 'Bea', 1, [32000, 66000]), 2: { dist: 100, cs: 6900, parciales: [null, 69000] } } }] };
  const D = JSON.parse(evalIn(ctx, 'JSON.stringify(entDatosParciales(__tb))'));
  assert.deepEqual(D.map(s => [s.ronda, s.filas.map(x => x.nId)]), [[1, ['a', 'b']], [2, ['a']]]);
  ctx.__D = D;
  const barras = evalIn(ctx, 'entGraficoBarrasParc(__D[1], __D[1].filas[0], {ronda: 1, sp: __D[0].filas[0].sp})');
  assert.equal((barras.match(/class="ent-pb"/g) || []).length, 2);
  assert.equal((barras.match(/ent-pb-ant/g) || []).length, 2);
  assert.match(barras, /Serie 1: 33,00 \(\+1,00\ss\)/);   // 34.00 frente a 33.00 de su serie 1
  const mit = evalIn(ctx, 'entGraficoMitades(__D[0], "a")');
  assert.ok(mit.indexOf('Bea') < mit.indexOf('Ana'));        // Bea +2.00 s, Ana +4.00 s: primero la que menos cae
  assert.match(mit, /1ª mitad 33,00 · 2ª mitad 37,00/);
  const cons = evalIn(ctx, 'entGraficoConstancia([{k: "r1", nombre: "Serie 1", sp: [3300, 3700], col: "red", on: true}, {k: "r2", nombre: "Serie 2", sp: [3400, 3400], col: "blue", on: false}], "Ana")');
  assert.equal((cons.match(/<polyline/g) || []).length, 2);
});

// ── Copia en el navegador + solo lo que cambió ──
function bdFalsa(datos) {   // datos: {col: {id: {...campos, mod: ms}}}
  const TS = { fromMillis: ms => ({ toMillis: () => ms }) };
  const db = { lecturas: 0, datos, fallan: new Set(),
    collection(c) {
      const docs = f => { if (db.fallan.has(c)) throw new Error('permission-denied'); const l = Object.entries(db.datos[c] || {}).filter(([, d]) => f(d)); db.lecturas += l.length;
        return { docs: l.map(([id, d]) => ({ id, data: () => ({ ...d }) })) }; };
      return { get: async () => docs(() => true), where: (campo, op, ts) => ({ get: async () => docs(d => Number(d.mod) > ts.toMillis()) }) };
    } };
  return { db, TS };
}
const sync = async (db, TS, previa, ahora) => { ctx.__db = db; ctx.__TS = TS; ctx.__p = previa; ctx.__t = ahora; const r = await evalIn(ctx, 'entSincronizar(__db, __TS, __p, __t)'); return JSON.parse(JSON.stringify(r)); };
const T0 = 1e12;

test('entSincronizar: la primera vez lee todo y las siguientes casi nada', async () => {
  const { db, TS } = bdFalsa({ sesiones: { s1: { fecha: 1 }, s2: { fecha: 2, mod: T0 } }, resultados: { r1: { ms: 1 }, r2: { ms: 2 }, r3: { ms: 3, mod: T0 + 5 } }, nadadores: { a: { n: 'A' } }, grupos: {}, borrados: {} });
  let r = await sync(db, TS, null, T0 + 1000);
  assert.equal(r.leidos, 2 + 3 + 1);                                    // sesiones + resultados + nadadores (grupos vacío, sin borrados)
  assert.equal(r.cache.cols.resultados.desde, T0 + 5);
  db.lecturas = 0;
  r = await sync(db, TS, r.cache, T0 + 60e3);                           // nada ha cambiado desde hace 1 minuto
  assert.equal(db.lecturas, 2);                                         // solo los 2 sellados dentro de los 10 min de solape (s2 y r3), no los 6 documentos
  assert.equal(Object.keys(r.cache.cols.resultados.docs).length, 3);    // la copia sigue entera
});

test('entSincronizar: trae lo nuevo y lo modificado, y quita lo borrado por marca', async () => {
  const { db, TS } = bdFalsa({ sesiones: { s1: { fecha: 1, mod: T0 } }, resultados: { r1: { ms: 1, mod: T0 }, r2: { ms: 2, mod: T0 } }, nadadores: {}, grupos: {}, borrados: {} });
  let r = await sync(db, TS, null, T0 + 1000);
  const hace = 40 * 60e3;                                               // 40 min después (fuera del solape de 10 min)
  db.datos.resultados.r3 = { ms: 3, mod: T0 + hace };                   // nuevo
  db.datos.resultados.r1 = { ms: 99, mod: T0 + hace + 1 };              // corregido
  delete db.datos.resultados.r2; db.datos.borrados.resultados__r2 = { col: 'resultados', id: 'r2', mod: T0 + hace + 2 };
  db.lecturas = 0;
  r = await sync(db, TS, r.cache, T0 + hace + 5000);
  const ids = Object.keys(r.cache.cols.resultados.docs).sort();
  assert.deepEqual(ids, ['r1', 'r3']);                                  // r2 quitado, r3 añadido
  assert.equal(r.cache.cols.resultados.docs.r1.ms, 99);                 // r1 con su corrección
  assert.equal(db.lecturas, 4);                                         // r3 + r1 + la marca de borrado + s1 (dentro del solape); no r2 ni nadie más
});

test('entSincronizar: con la copia de más de un día vuelve a leer todo; una copia rota también', async () => {
  const { db, TS } = bdFalsa({ sesiones: { s1: { mod: T0 } }, resultados: { r1: { mod: T0 }, r2: { mod: T0 } }, nadadores: {}, grupos: {}, borrados: {} });
  const r1 = await sync(db, TS, null, T0 + 1000);
  db.lecturas = 0;
  await sync(db, TS, r1.cache, T0 + 2 * 86400e3);
  assert.equal(db.lecturas, 3);                                         // sesiones + resultados otra vez enteras
  db.lecturas = 0;
  await sync(db, TS, { v: 0, cols: {} }, T0 + 1000);                    // copia de otra versión: se ignora
  assert.equal(db.lecturas, 3);
});

test('entSincronizar: si fallan las calles (grupos) se sigue; si falla otra colección, se avisa', async () => {
  const { db, TS } = bdFalsa({ sesiones: { s1: {} }, resultados: {}, nadadores: {}, grupos: {}, borrados: {} });
  db.fallan.add('grupos');
  const r = await sync(db, TS, null, T0);
  assert.deepEqual(Object.keys(r.cache.cols.grupos.docs), []);
  db.fallan.add('resultados');
  await assert.rejects(() => sync(db, TS, null, T0), /permission-denied/);
});

test('entSincronizar: con edadMax de 6 horas (botón Actualizar) relee todo una copia de más de 6 horas', async () => {
  const { db, TS } = bdFalsa({ sesiones: { s1: { mod: T0 } }, resultados: { r1: { mod: T0 - 3600e3 }, r2: { mod: T0 - 7200e3 } }, nadadores: {}, grupos: {}, borrados: {} });
  const r1 = await sync(db, TS, null, T0 + 1000);
  db.lecturas = 0; await sync(db, TS, r1.cache, T0 + 8 * 3600e3);                         // sin edadMax: pasaron 8 h, menos de un día → solo cambios
  assert.equal(db.lecturas, 2);                                                          // solo el último de cada colección (s1 y r1), dentro del solape
  db.lecturas = 0;
  ctx.__db = db; ctx.__TS = TS; ctx.__p = r1.cache;
  await evalIn(ctx, `entSincronizar(__db, __TS, __p, ${T0 + 8 * 3600e3}, 6 * 3600e3)`);   // con el botón: más de 6 h → entero
  assert.equal(db.lecturas, 3);
});

test('entJornadaHTML: cada prueba de la jornada en su bloque, en orden, con su clasificación y solo sus nadadores', () => {
  const DIA = Date.UTC(2026, 9, 31, 11, 0), M = 60e3;
  const t = (id, sesId, ronda, n, cs, ev, min, extra) => ({ id, sesId, ronda, n, cs, ev, fecha: DIA + min * M, hora: '11:0' + min, horaSerie: '', comp: true, nId: n, rfen: null, y: null, calle: '', ...extra });
  ctx.__td = [
    t('1', 's2', 1, 'Beto', 14000, '50 Braza', 12), t('2', 's2', 1, 'Cris', 13500, '50 Braza', 12),                                 // 2ª prueba
    t('3', 's1', 1, 'Ana', 15500, '100 Libre', 0), t('4', 's1', 1, 'Beto', 15000, '100 Libre', 0, { calle: 'Calle 2' }),            // 1ª prueba
    t('5', 's3', 1, 'Ana', 9000, '50 Libre', 20), t('6', 's3', 1, 'Dani', 9100, '50 Espalda', 20),                                    // 3ª: calles con pruebas distintas
  ];
  const h = evalIn(ctx, 'entJornadaHTML(__td, (rfen, txt) => txt)');
  const bloques = h.split('<section').slice(1);
  assert.equal(bloques.length, 3);
  assert.match(bloques[0], /Serie 1[\s\S]*100 Libre[\s\S]*2 nadadores/);
  assert.match(bloques[1], /Serie 2[\s\S]*50 Braza/);
  assert.match(bloques[2], /Serie 3[\s\S]*Varias pruebas/);                          // dos pruebas en la misma serie: se separan dentro del bloque
  // cada bloque solo lleva a sus nadadores, ordenados por tiempo, con la diferencia respecto al primero
  assert.ok(bloques[0].indexOf('Beto') < bloques[0].indexOf('Ana'));                // Beto (más rápido) antes que Ana
  assert.match(bloques[0], /\+5,00/);                                               // Ana, 5,00 s por detrás
  assert.ok(!bloques[0].includes('Cris') && !bloques[1].includes('Ana'));
  assert.match(bloques[0], /Calle 2/);
});

test('el filtro por prueba separa las series de un día con varios estilos y distancias', () => {
  const tiempos = ev('entTiempos', D, SW);
  const dia = tiempos.find(t => t.sesId === 's1').dia;
  const libre = tiempos.find(t => t.id === 'r1').ev;
  const espalda = tiempos.find(t => t.id === 'r3').ev;
  const marcasLibre = ev('entFiltrar', tiempos, {dia, prueba: libre});
  assert.deepEqual(marcasLibre.map(t => t.id).sort(), ['r1', 'r2']);
  const marcasEspalda = ev('entFiltrar', tiempos, {dia, prueba: espalda});
  assert.deepEqual(marcasEspalda.map(t => t.id), ['r3']);
  assert.deepEqual(ev('entTabla', marcasEspalda).series.map(s => s.ronda), [2]);
  assert.equal(ev('entFiltrar', tiempos, {prueba: libre}).length, 3);
});
