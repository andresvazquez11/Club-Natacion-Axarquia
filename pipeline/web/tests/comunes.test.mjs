import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const DATA = { swimmers: [], cats: [], lists: {} };
const nuevo = opts => cargar(['comunes.js', 'relevos-calc.js', 'iconos.js'], structuredClone(DATA), opts);

test('estiloDe distingue el estilo por el nombre de la prueba', () => {
  const c = nuevo();
  assert.equal(evalIn(c, "estiloDe('200 Estilos')"), 'estilos');
  assert.equal(evalIn(c, "estiloDe('50 Braza')"), 'braza');
  assert.equal(evalIn(c, "estiloDe('100 Mariposa')"), 'mariposa');
  assert.equal(evalIn(c, "franja('100 Espalda')"), '<i class="franja e-espalda"></i>');
});

test('ico y sprite', () => {
  const c = nuevo();
  assert.equal(evalIn(c, "ico('barras', 'x')"), '<svg class="ico x"><use href="#i-barras"/></svg>');
  for (const n of ['nadador','crono','tendencia','barras','meta','carriles','relevo','grupo','balanza','medalla','copa','diana','lupa','gota','historia','flecha-atras'])
    assert.ok(evalIn(c, 'ICONOS').includes(`id="i-${n}"`), n);
});

test('badgeRanking', () => {
  const h = evalIn(nuevo(), "badgeRanking('es', 8, '50 Braza')");
  assert.ok(h.includes('bdg rk'));
  assert.ok(h.includes('#i-barras'));
  assert.ok(h.includes('8º ranking España · 50 Braza'));
});

test('badgeCto', () => {
  const c = nuevo();
  const h = evalIn(c, "badgeCto('an', 2, '100 Braza')");
  assert.ok(h.includes('bdg ch p2'));
  assert.ok(h.includes('#i-copa'));
  assert.ok(h.includes('2º Cto. Andalucía'));
  assert.ok(evalIn(c, "badgeCto('es', 7, 'x')").includes('px'));
});

test('nivelHTML', () => {
  const c = nuevo();
  const ma = evalIn(c, "nivelHTML('ma')");
  assert.ok(ma.includes('Málaga'));
  assert.ok(!ma.includes('<svg class="flag"'));
  assert.ok(evalIn(c, "nivelHTML('es')").includes('<svg class="flag"'));
});

test('leerModo migra valores antiguos y tolera errores', () => {
  assert.equal(evalIn(nuevo({ ls: new Map([['cna_modo', 'agua']]) }), 'leerModo()'), 'acuatico');
  assert.equal(evalIn(nuevo({ ls: new Map([['cna_modo', 'normal']]) }), 'leerModo()'), 'acuatico');   // «normal» era el predeterminado antiguo: no es una elección
  assert.equal(evalIn(nuevo({ ls: new Map([['cna_modo', 'acuatico']]) }), 'leerModo()'), 'acuatico');
  assert.equal(evalIn(nuevo({ ls: new Map() }), 'leerModo()'), 'acuatico');      // sin elegir: acuático
  assert.equal(evalIn(nuevo({ ls: null }), 'leerModo()'), 'acuatico');
  assert.equal(evalIn(nuevo({ ls: new Map([['cna_modo', 'clara']]) }), 'leerModo()'), 'clara');
});

test('guardarModo guarda y no revienta sin localStorage', () => {
  const ls = new Map();
  evalIn(nuevo({ ls }), "guardarModo('acuatico')");
  assert.equal(ls.get('cna_modo'), 'acuatico');
  assert.doesNotThrow(() => evalIn(nuevo({ ls: null }), "guardarModo('clara')"));
});

test('fichaHref: #mi/<sub> para el elegido y #nadador/<id>/<sub> para el resto; resumen sin barra', () => {
  const c = nuevo();
  c.__a = { id: 5, benicio: true }; c.__b = { id: 7, benicio: false };
  assert.equal(evalIn(c, 'fichaHref(__a)'), '#mi');
  assert.equal(evalIn(c, "fichaHref(__a, 'resumen')"), '#mi');
  assert.equal(evalIn(c, "fichaHref(__a, 'marcas')"), '#mi/marcas');
  assert.equal(evalIn(c, 'fichaHref(__b)'), '#nadador/7');
  assert.equal(evalIn(c, "fichaHref(__b, '')"), '#nadador/7');
  assert.equal(evalIn(c, "fichaHref(__b, 'resumen')"), '#nadador/7');
  assert.equal(evalIn(c, "fichaHref(__b, 'ranking')"), '#nadador/7/ranking');
});

test('SW no tiene prototipo y idEstrella ignora ids que no son nadadores', () => {
  const D = { swimmers: [{ id: 5, n: 'Ana', cat: 'ALE', ev: [] }], cats: [], lists: {} };
  const ls = new Map([['cna_estrella', 'constructor']]);
  const c = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js'], structuredClone(D), { ls });
  assert.equal(evalIn(c, 'Object.getPrototypeOf(SW)'), null);
  assert.equal(evalIn(c, "'constructor' in SW"), false);
  assert.equal(evalIn(c, 'BEN_ID'), null);
  assert.equal(ls.has('cna_estrella'), false);              // el valor guardado malo se descarta
  const ls2 = new Map([['cna_estrella', '5']]);
  assert.equal(evalIn(cargar(['comunes.js', 'relevos-calc.js', 'iconos.js'], structuredClone(D), { ls: ls2 }), 'BEN_ID'), '5');
  const c3 = cargar(['comunes.js', 'relevos-calc.js', 'iconos.js'], structuredClone(D));
  c3.location.search = '?nadador=__proto__';
  assert.equal(evalIn(c3, 'idEstrella()'), null);
});

test('la marca más rápida queda abajo en las gráficas de tiempos', () => {
  const c=nuevo();
  assert.equal(evalIn(c,'alturaTiempo(2900,2900,3600,25,90)'),90);
  assert.equal(evalIn(c,'alturaTiempo(3600,2900,3600,25,90)'),25);
  assert.equal(evalIn(c,'alturaTiempo(2900,2900,2900,25,90)'),57.5);
});
test('las dos longitudes de piscina usan la etiqueta común',()=>{
  const c=nuevo();
  for(const n of [25,50]) assert.match(evalIn(c,`etiquetaPiscina('${n}m')`),new RegExp('class="pool-tag".*>'+n+' m</span>'));
  assert.equal(evalIn(c,"etiquetaPiscina('')"),'');
});

test('conversión entre piscinas: resta la tabla de la RFEN y la nota enseña la cuenta con la marca del nadador', () => {
  const c = nuevo();
  assert.equal(evalIn(c, `conv(7381, '50m', '25m', 'M', '100 Libre')`), 7221);
  assert.equal(evalIn(c, `conv(7381, '50m', null, 'M', '100 Libre')`), 7381);
  assert.equal(evalIn(c, `conv(8000, '25m', '50m', 'M', '100 Estilos')`), null);
  const n = evalIn(c, `convNota('M', '100 Libre', 7381)`);
  assert.match(n, /1:13\.81<\/b> en 50 m − 1\.60 s = <b>1:12\.21<\/b> en 25 m/);
  assert.doesNotMatch(n, /World Aquatics|récord del mundo|undefined|NaN/);
});
