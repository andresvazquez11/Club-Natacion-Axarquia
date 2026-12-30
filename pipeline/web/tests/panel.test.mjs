// Panel del nadador: piscina de cada competición, tiempos por piscina y que ningún nadador dé cifras rotas.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const RAIZ = path.join(import.meta.dirname, '..', '..', '..'), PAN = path.join(RAIZ, 'panel');
for (const f of ['tiempos.js', 'piscinas.js', 'vistas/panel-calculo.js']) vm.runInThisContext(fs.readFileSync(path.join(RAIZ, 'pipeline/web', f), 'utf8'));
const P = globalThis.PNL, leer = f => JSON.parse(fs.readFileSync(path.join(PAN, f), 'utf8'));

test('la liga se nada en 25 m y los campeonatos de Andalucía en 50 m, con sus excepciones', () => {
  const C = {'5ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga': '25m', '6ª Jornada Liga Alevín – Zona oriental': '25m', 'Final Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga': '25m',
    'XXXV Campeonato Andalucía Alevín invierno': '50m', 'XLI Campeonato Andalucía Alevín verano': '50m', 'XXI Campeonato Andalucía Infantil verano': '50m', 'XLI Campeonato Andalucía Absoluto invierno Open': '50m',
    'XXXVI Campeonato Andalucía Absoluto - Júnior verano Open': '25m', 'II Campeonato FAN primavera P25': '25m', 'II Campeonato FAN invierno P50': '50m', 'XIV Campeonato de España Alevín': '50m',
    'Final Campeonato Andalucía clubes 26-27': null};
  for (const [t, p] of Object.entries(C)) assert.equal(P.piscinaDe(t), p, t);
});

test('todos los nadadores: los escalones son números y van en la piscina de cada competición', () => {
  let n = 0;
  for (const f of fs.readdirSync(PAN).filter(f => /^\d+\.json$/.test(f))) {
    const D = leer(f), s = D.s, casos = [[null, '2027-07-31', null, Object.keys(s.evs)]];
    for (const c of s.ctos) if (c.min) for (const ev in c.min) {
      const m = c.min[ev], x = p => Math.max(m[p][0] || 0, m[p][1] || 0) || null;
      casos.push([{'25m': x('25m'), '50m': x('50m')}, c.ins || c.hasta || c.d1, {'25m': m['25m'][2], '50m': m['50m'][2]}, [ev]]);
    }
    for (const [metas, lim, val, evs] of casos) for (const ev of evs) for (const pool of ['25m', '50m']) {
      const q = P.plan(s, ev, pool, metas, lim, D, val); if (!q) continue; n++;
      for (const x of q.pasos) {
        const suya = P.piscinaDe(x.c);
        if (suya && s.evs[ev].some(m => m[2] === suya && m[4] >= '2526')) assert.equal(x.pool, suya, `${f} ${ev} ${x.c}`);
        for (const k of ['req', 'nor']) if (x[k] !== null) assert.ok(Number.isFinite(x[k]) && x[k] > 1000, `${f} ${ev} ${k}=${x[k]}`);
      }
    }
    const pr = P.proxima(s, D);
    if (pr) for (const l of pr.L) assert.ok(Number.isFinite(l.nor) && Number.isFinite(l.gran), `${f} ${l.ev}`);
    assert.ok(Number.isFinite(P.haceUnAnyo(s, D.hoy).media), f);
  }
  assert.ok(n > 500, `solo ${n} planes`);
});

test('club.json: campeonatos con recuentos posibles y nadadores que existen', () => {
  const c = leer('club.json'); assert.ok(c.ctos.length > 5);
  for (const o of c.ctos) assert.ok(o.ok.length <= o.t && o.ok.every(id => c.nad.some(x => x.id === id)), o.nombre);
});

test('las dos piscinas juntas: solo se convierten las de 50 m, sin cifras rotas y conservando la marca real', () => {
  let n = 0;
  for (const f of fs.readdirSync(PAN).filter(f => /^\d+\.json$/.test(f))) { const D = leer(f), s = D.s;
    for (const ev in s.evs) { const j = P.junta(s, ev), hay25 = s.evs[ev].some(m => m[2] === '25m');
      assert.equal(j.base, hay25 ? '25m' : '50m');
      for (const m of j.evs[ev]) { assert.equal(m[2], j.base); assert.ok(Number.isFinite(m[1])); if (m[7]) { n++; assert.equal(m[7].pool, '50m'); assert.ok(m[1] < m[7].cs, `${f} ${ev}`); } } } }
  assert.ok(n > 100);
});

test('próxima cita: el tiempo a apuntar se compara con uno de la misma piscina y nunca es peor', () => {
  let conv = 0;
  for (const f of fs.readdirSync(PAN).filter(f => /^\d+\.json$/.test(f))) {
    const D = leer(f), q = P.proxima(D.s, D); if (!q) continue;
    for (const l of q.L) {
      assert.ok(l.hoy > 0 && l.nor <= l.hoy, `${f} ${l.ev}`);
      const o = P.mejor(D.s, l.ev, P.otra(l.pool), {desde: '2025-09-01'}), oc = o && P.pasar(o[1], o[2], l.pool, D.s.g, l.ev);
      if (oc) assert.ok(l.hoy <= oc, `${f} ${l.ev}: vale más su marca de la otra piscina`);
      if (l.marca) { assert.equal(l.de, null); assert.equal(l.hoy, l.marca); } else { conv++; assert.notEqual(l.de.pool, l.pool); assert.equal(l.hoy, P.pasar(l.de.cs, l.de.pool, l.pool, D.s.g, l.ev)); }
    }
  }
  assert.ok(conv > 0);
});

test('última vez de cada prueba: es la carrera más reciente de esa prueba y se compara con lo que tenía antes', () => {
  for (const f of fs.readdirSync(PAN).filter(f => /^\d+\.json$/.test(f))) {
    const s = leer(f).s, U = P.ultima(s);
    for (const ev in s.evs) for (const pool of [undefined, '25m', '50m']) {
      const L = s.evs[ev].filter(m => !pool || m[2] === pool), V = P.ultima(s, ev, pool);
      if (!L.length) { assert.equal(V, null); continue; }
      const r = V.carreras[0], fin = L.reduce((a, m) => m[0] > a ? m[0] : a, '');
      assert.ok(V.carreras.every(x => x.ev === ev && (!pool || x.pool === pool)), `${f} ${ev}`);
      assert.ok(Math.abs(P.dias(r.f, fin)) < 6, `${f} ${ev}`);
      if (r.antes) assert.ok(L.concat(s.evs[ev]).some(m => m[1] === r.antes && m[2] === r.pool && m[0] < r.f));
      if (!pool && U.carreras.some(x => x.ev === ev)) assert.ok(Math.abs(P.dias(V.fecha, U.fecha)) < 6, `${f} ${ev}: la nadó en la última competición`);
    }
  }
});

test('campeonatos por puntos: la carrera que se enseña en cada prueba es la que da esos puntos, sea de 25 o de 50 m', () => {
  let n = 0; for (const f of fs.readdirSync(PAN).filter(f => /^\d+\.json$/.test(f))) { const D = leer(f), s = D.s;
    for (const c of s.ctos) if (c.rk && c.rk.me) c.rk.pruebas.forEach((ev, i) => { const x = c.rk.me.ev[i]; if (!x) return; n++;
      const m = P.carreraPts(D.wr, s, ev, c.desde, x); assert.ok(m && m[0] >= c.desde, `${f} ${ev}`);
      assert.ok(Math.min(Math.abs(P.puntos(D.wr, s.g, ev, m[2], m[1]) - x), Math.abs(m[3] - x)) <= 1, `${f} ${c.id} ${ev}: ${m[1]} no da ${x} puntos`);
      const v = k => D.wr[s.g][ev][k[2]] / k[1], igual = s.evs[ev].filter(k => k[0] >= c.desde && P.puntos(D.wr, s.g, ev, k[2], k[1]) === x); assert.ok(igual.every(k => v(k) <= v(m) + 1e-9), `${f} ${ev}: hay otra más rápida con esos puntos`); }); }
  assert.ok(n > 50);
});

test('modelo de predicción y referentes: franjas ordenadas, previsión nunca peor que lo ya nadado y referentes mayores que el nadador', () => {
  let fr = 0, rf = 0; const orden = a => a.every((x, i) => Number.isFinite(x) && x > 0 && (!i || x >= a[i - 1]));
  for (const f of fs.readdirSync(PAN).filter(f => /^\d+\.json$/.test(f))) { const D = leer(f), s = D.s;
    for (const [k, m] of Object.entries(s.mod)) { const [ev, pool] = k.split('|'), act = P.mejor(s, ev, pool, {t: '2627'});
      assert.ok(orden(s.fan[k].q), `${s.n} ${k}: probabilidades`); if (act && act[0] <= D.modFecha) assert.ok(m.fin <= act[1], `${s.n} ${k}: ${m.fin} peor que ${act[1]}`);
      if (m.b) { fr++; assert.equal(m.b.length, D.modDias.length); m.b.forEach((x, i) => { assert.ok(orden(x), `${s.n} ${k}: franja`); if (i) x.forEach((v, j) => assert.ok(v <= m.b[i - 1][j], `${s.n} ${k}: la franja no puede ir a más lento`)); }); } }
    for (const [ev, l] of Object.entries(s.ref)) for (const r of l) { rf++; assert.ok(r.y <= s.y - 2, `${s.n} ${ev}: ${r.n}`); assert.ok(r.h.length >= 4); } }
  assert.ok(fr > 500 && rf > 500, `${fr} franjas y ${rf} referentes`);
});

test('con las dos piscinas juntas, la previsión nunca sale más lenta que lo que ya ha nadado este año', () => {
  let n = 0, cambian = 0;
  for (const f of fs.readdirSync(PAN).filter(f => /^\d+\.json$/.test(f))) { const D = leer(f), s = D.s;
    for (const ev in s.evs) for (const base of ['25m', '50m']) { const ps = [base, base === '25m' ? '50m' : '25m'].filter(p => s.mod[ev + '|' + p]); if (!ps.length) continue;
      const a = p => (x => x == null ? null : p === base ? x : P.pasar(x, p, base, s.g, ev)), p = P.piscinaPrev(s, ev, ps, base, '2627'), fin = a(p)(s.mod[ev + '|' + p].fin);
      if (p !== ps[0]) cambian++;
      for (const q of ps) { const m = P.mejor(s, ev, q, {t: '2627'}); if (!m || m[0] > D.modFecha) continue; n++; assert.ok(fin <= a(q)(m[1]) + 1, `${s.n} ${ev} en ${base}: prevé ${fin} y ya ha hecho ${a(q)(m[1])}`); } } }
  assert.ok(n > 100 && cambian > 0, `${n} comprobadas, ${cambian} cambian de piscina`);
});
