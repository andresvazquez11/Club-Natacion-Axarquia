/* Franjas por edad: salen de TODO el ranking de la 25-26. Antes salían de los nadadores de «Comparar» (los mejores) y lo normal era demasiado rápido. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path';
const W = path.join(import.meta.dirname, '../../..'), lee = f => JSON.parse(fs.readFileSync(path.join(W, f), 'utf8'));
const fichas = fs.readdirSync(path.join(W, 'panel')).filter(f => /^\d+\.json$/.test(f)).map(f => lee('panel/' + f));
const F = Object.assign({}, ...fichas.map(d => d.franjas));

test('la mitad de los nadadores de su edad queda a cada lado de lo normal, y 8 de cada 10 dentro del 10 % rápido y el 10 % lento', () => {
  const m = {}; for (const x of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(W, 'pipeline/base_2526.json.gz'))))) { const k = `${x.genero}|${x.estilo}|${x.id_tipo_piscina}|${2026 - x.fecha_nacimiento}`, d = m[k] ||= new Map(); d.set(x.profile_id, Math.min(d.get(x.profile_id) ?? Infinity, x.valor_original)); }
  let n = 0; for (const k in F) for (const e in F[k]) { const v = [...m[`${k}|${e}`].values()], c = F[k][e], p = t => v.filter(x => x <= t).length / v.length;
    assert.ok(Math.abs(p(c[3]) - .5) < .03, `${k} ${e}: normal ${p(c[3])}`); assert.ok(Math.abs(p(c[5]) - p(c[1]) - .8) < .04, `${k} ${e}`); assert.equal(c[6], v.length); n++; }
  assert.ok(n > 300);
});
test('las franjas van en orden y con al menos 100 nadadores', () => { for (const k in F) for (const e in F[k]) { const c = F[k][e]; for (let i = 1; i < 6; i++) assert.ok(c[i - 1] <= c[i]); assert.ok(c[6] >= 100); } });
test('ninguna pantalla usa ya las curvas antiguas ni la leyenda «8 de cada 10»', () => {
  for (const f of ['panel.js', 'tablero.js']) { const t = fs.readFileSync(path.join(W, 'pipeline/web/vistas', f), 'utf8'); assert.doesNotMatch(t, /D\.curvas|'8 de cada 10'|la mitad central/); }
  for (const d of fichas) assert.deepEqual(d.curvas, {});
});
