/* Reglas de los tiempos (DESIGN.md §3): baja = verde con «−», sube = naranja con «+», coma siempre, previsión y «lo normal» con su propio color. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lee = f => fs.readFileSync(path.join(WEB, f), 'utf8');
const ctx = vm.createContext({});
vm.runInContext(lee('tiempos.js'), ctx);
const ev = (f, ...a) => { ctx.__a = a; return vm.runInContext(`${f}(...__a)`, ctx).replace(/\u00a0/g, ' '); };
const VERDE = t => `<b class="good d-mj">${t}</b>`, NARANJA = t => `<b class="bad d-pe">${t}</b>`;

test('formato con coma, signo y color', () => {
  assert.equal(ev('tFmt', 13296), '2:12,96'); assert.equal(ev('tFmt', 2805), '28,05');
  assert.equal(ev('difH', -412), VERDE('−4,12 s')); assert.equal(ev('difH', 23), NARANJA('+0,23 s'));
  assert.equal(ev('faltaH', 241), NARANJA('2,41 s')); assert.equal(ev('sobraH', 40), VERDE('0,40 s'));
  assert.equal(ev('tColorear', 'Termina a +1,20 s de Ana'), `Termina a ${NARANJA('+1,20 s')} de Ana`);
});

test('textos escritos: mejora, empeora, distancia a otros, prueba y tiempo', () => {
  const p = t => ev('tPintarTexto', t);
  assert.equal(p('Bajó su mejor marca en el 200 libre (2:12,96 en la final, 4,12 s menos, 4.ª).'),
    `Bajó su mejor marca en el <span class="prb e-libre">200 libre</span> (<b class="ana-t">2:12,96</b> en la final, ${VERDE('−4,12 s')}, 4.ª).`);
  assert.ok(p('Lo mejor: 400 Libre, 4:46,62, −9,87\u00a0s respecto a su mejor marca anterior.').includes(VERDE('−9,87 s')));   // con signo ya puesto
  assert.ok(p('Quedó a 1,17 s de su mejor marca.').includes(NARANJA('+1,17 s')));
  assert.ok(p('Fue 3.º, a solo 0,9 s del podio.').includes('<b class="ana-n">0,9 s</b>'));
  assert.ok(p('Ganó con 5,02 s menos que su mejor marca.').includes(`${VERDE('−5,02 s')} respecto a su mejor marca`));
  assert.ok(p('Hoy nada casi 44 s más rápido.').includes(VERDE('−44 s')));
  const L = p('Las mayores mejoras fueron las de María C., que bajó 16,92 s en el 50 libre; Valeria, 15,37 s en el 100 espalda.');
  assert.ok(L.includes(VERDE('−16,92 s')) && L.includes(VERDE('−15,37 s')), L);
  assert.ok(p('8.ª en el 50 mariposa, a 1 s del podio, y 12.ª en el 50 libre (a 1,1 s).').includes('<b class="ana-n">1,1 s</b>'));
  assert.ok(p('Su primer 100 libre fue de 1:52,39, casi 47 s más.').includes('<b class="ana-n">47 s</b> más'));
});

test('los colores no se repiten: peor ≠ previsión, y lo normal ≠ peor', () => {
  const css = lee('estilos.css') + lee('nuevo.css');
  for (const m of ['html.acuatico', 'html.clara']) {
    const v = n => { const b = [...css.matchAll(new RegExp(`${m.replace('.', '\\.')}\\{([^}]*)\\}`, 'g'))].map(x => x[1]).join(';'), h = [...b.matchAll(new RegExp(`${n}:([^;]+)`, 'g'))].pop(); return (h || [...css.matchAll(new RegExp(`${n}:([^;}]+)`, 'g'))][0])[1].trim(); };
    const c = ['--good', '--bad', '--p-yo', '--p-claro', '--p-otro'].map(v);
    assert.equal(new Set(c).size, c.length, `${m}: ${c}`);
  }
  assert.ok(!css.includes('--p-req'));
});

/* Nadie escribe segundos a mano: ni «secs(x) s» ni «toFixed(2) s». Las que hay sin color son distancias a otros o textos sin formato. */
test('todas las diferencias pasan por tiempos.js', () => {
  const fs_ = ['comunes.js', 'graficos.js', ...fs.readdirSync(path.join(WEB, 'vistas')).map(f => 'vistas/' + f)], mal = [];
  for (const f of fs_) lee(f).split('\n').forEach((l, i) => {
    if (/secs\([^`]{1,40}?\)\}? ?(\+ ?')? ?s\b/.test(l) || /\/ 100\)?\.toFixed\(2\)\}? s\b/.test(l) || /fmt\([^)]*\)\.replace\('\.'/.test(l) || /class="sun">\$\{fmt\(/.test(l)) mal.push(`${f}:${i + 1}`);
  });
  assert.deepEqual(mal, [], 'usa difH / faltaH / sobraH / tDif / tSeg de tiempos.js');
});
