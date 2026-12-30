/* «El nivel del club»: se recalcula aparte (contando a cuántos gana cada uno) y debe salir lo mismo que enseña la página. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path';
import {nivelClub} from '../../nivel-club.mjs';
const W = path.join(import.meta.dirname, '../../..'), N = JSON.parse(fs.readFileSync(path.join(W, 'panel/club.json'), 'utf8')).nivel;
const base = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(W, 'pipeline/base_2526.json.gz'))));

test('el puesto de España sale igual contando de otra manera', () => {
  const g = {}, club = {}; for (const m of base) { const e = 2026 - m.fecha_nacimiento; if (e < 8 || e > 18 || !m.club) continue; const d = g[[m.genero, m.estilo, m.id_tipo_piscina, e]] ||= {}; d[m.profile_id] = Math.min(d[m.profile_id] ?? 1e9, +m.valor_original); club[m.profile_id] = m.club; }
  const p = {}; for (const d of Object.values(g)) { const v = Object.values(d); if (v.length < 100) continue; const c = new Map(); v.forEach(t => c.set(t, (c.get(t) || 0) + 1)); const o = [...c.keys()].sort((a, b) => b - a), mas = new Map(); let s = 0; o.forEach(t => { mas.set(t, s + c.get(t) / 2); s += c.get(t); }); for (const id in d) (p[id] ||= []).push(mas.get(d[id]) / v.length * 100); }
  const k = {}; for (const id in p) (k[club[id]] ||= []).push(p[id].reduce((a, b) => a + b) / p[id].length);
  const T = Object.entries(k).filter(x => x[1].length >= 40).map(([c, v]) => [c, v.filter(x => x > 50).length / v.length, v]).sort((a, b) => b[1] - a[1]), i = T.findIndex(x => /AXARQ/.test(x[0]));
  assert.equal(N.es.pos, i + 1); assert.equal(N.es.t, T.length); assert.equal(N.pct, Math.round(100 * T[i][1])); assert.equal(N.mas, T[i][2].filter(x => x > 50).length); assert.equal(N.nad, T[i][2].length); });
test('la lista incluye al club en su puesto y va de mejor a peor', () => { for (const k of ['es', 'an']) { const L = N[k].top; assert.ok(L.every((x, i) => !i || L[i - 1][1] >= x[1])); if (N[k].pos <= L.length) assert.equal(L.find(x => x[3])[4], N[k].pos); assert.ok(L.every(x => x[2] >= N.min.club)); } });
test('sin nadadores del club no se inventa nada', () => assert.equal(nivelClub(base.filter(m => !/AXARQ/.test(m.club)).slice(0, 5000)), null));
test('las categorías suman todos los nadadores del club y los que van por encima de lo normal', () => { const t = i => N.cats.reduce((a, c) => a + c[i], 0); if (N.cats.length === 5) { assert.equal(t(3), N.mas); assert.equal(t(4), N.nad); } for (const x of [...N.cats, ...N.ests]) assert.ok(x[3] <= x[4]); });
