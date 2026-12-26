/* Las páginas montadas deben ser JavaScript válido: con un solo nombre repetido no arranca nada y las demás pruebas (que cargan trozos sueltos) no lo ven. */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
const W = path.join(import.meta.dirname, '../../..');
for (const f of ['club.html', 'temporada.html']) test(`${f} compila`, () => {
  const L = [...fs.readFileSync(path.join(W, f), 'utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => !/\bsrc=|type="(?!text\/javascript|module)/.test(m[1]) && m[2].trim());
  assert.ok(L.length); for (const m of L) assert.doesNotThrow(() => new vm.Script(m[2], {filename: f})); });
