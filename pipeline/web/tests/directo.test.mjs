import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const DATA = { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } };
const ctx = cargar(['tildes.js', 'comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/prueba-historia.js', 'vistas/familias.js', 'vistas/tarjeta.js', 'vistas/directo.js'], structuredClone(DATA));
evalIn(ctx, "Object.assign(SW, { '6313922': { id: 6313922, n: 'Lucía Romero' } })");

const C = {
  id: 3220, titulo: 'Jornada <b>', ambito: 'Málaga', desde: '2026-10-24', hasta: '2026-10-24', estado: 'en_curso',
  web: 'https://fanatacion.es/resultados/x/', docs: [{ t: 'Series', url: 'https://www.fan.es/index.php/x' }, { t: 'Malo', url: 'javascript:alert(1)' }],
  lenex: { lugar: 'MALAGA', piscina: '25 m', pruebas: [{ num: 1, nombre: '50 Libre', sexo: 'F', hora: '10:00', nadadas: 1, filas: [
    { serie: 1, calle: 4, n: 'Lucía Romero', club: 'C.N. Axarquia', t: 3520, puesto: 1, cat: '10-11 años', rfen: '6313922' },
    { serie: 1, calle: 5, n: 'Eva Sol', club: 'Mijas', t: null, rfen: null }] }] },
};

test('dirNuestras: solo las filas de nadadores del club, con su prueba', () => {
  ctx.__c = C;
  const n = JSON.parse(evalIn(ctx, 'JSON.stringify(dirNuestras(__c).map(f => [f.n, f.p.nombre]))'));
  assert.deepEqual(n, [['Lucía Romero', '50 Libre']]);
});

test('dirTarjeta: escapa el título y descarta enlaces que no son de la federación', () => {
  const h = evalIn(ctx, 'dirTarjeta(__c)');
  assert.match(h, /Jornada &lt;b&gt;/);
  assert.match(h, /EN DIRECTO/);
  assert.match(h, /href="https:\/\/www\.fan\.es\/index\.php\/x"/);
  assert.doesNotMatch(h, /javascript:/);
  assert.match(h, /#directo\?c=3220/);
});

test('dirDetalle: cronograma con cada prueba (hora, quién del club nada) y su ficha enlazada', () => {
  // el contenido de cada prueba (tablas) se monta al abrirla: se junta aquí para comprobarlo
  const h = evalIn(ctx, "dirDetalle(__c, {solo: true}) + [...DIR_CUERPOS.values()].map(f => f()).join('')");
  assert.match(h, /href="#nadador\/6313922"/);
  assert.match(h, /35\.20/);
  assert.match(h, /1 nadadores del club · 1 participaciones/);
  assert.match(h, /<b>10:00<\/b>/);
  assert.match(h, /<span>Lucía R\.<\/span>/);
  assert.match(h, /data-chips="dsx"/);
  assert.match(h, /Terminada/);
});

test('dirFiltrar: del club, por sexo y por categoría (año de nacimiento)', () => {
  evalIn(ctx, "DATA.cats.push({key: 'BEN', label: 'Benjamín', yrs: [2016, 2017]}, {key: 'ALE', label: 'Alevín', yrs: [2014, 2015]})");
  ctx.__c2 = { lenex: { pruebas: [
    { num: 1, sexo: 'F', filas: [{ nac: 2016, rfen: '1' }] },
    { num: 2, sexo: 'M', filas: [{ nac: 2015, rfen: null }] },
    { num: 3, sexo: 'M', filas: [{ nac: 2019, rfen: '2' }] },
    { num: 4, sexo: 'X', filas: [{ nac: 2017, rfen: '3' }] }] } };
  const nums = f => JSON.parse(evalIn(ctx, `JSON.stringify(dirFiltrar(__c2, ${JSON.stringify(f)}).map(p => p.num))`));
  assert.deepEqual(nums({ solo: true }), [1, 3, 4]);
  assert.deepEqual(nums({ solo: false, sx: 'M' }), [2, 3, 4]);   // las mixtas salen en masculino y en femenino
  assert.deepEqual(nums({ solo: false, sx: 'F' }), [1, 4]);
  assert.deepEqual(nums({ solo: false, ano: '2015' }), [2]);
  assert.deepEqual(nums({ solo: true, ano: '2015' }), []);       // con «del club», el de ese año tiene que ser del club
  assert.deepEqual(nums({ solo: false, cat: 'ALE' }), [2]);
  assert.deepEqual(nums({ solo: false, cat: 'PRE' }), [3]);   // más pequeños que benjamín
  assert.equal(evalIn(ctx, 'dirCatLabel("PRE")'), 'Prebenjamín');
});

test('dirEstadoHoy: el estado sale de la fecha de hoy, no de cuándo pasó GitHub', () => {
  const r = JSON.parse(evalIn(ctx, `JSON.stringify(['2026-10-24', '2026-10-23', '2026-10-25'].map(h => dirEstadoHoy({desde: '2026-10-24', hasta: '2026-10-24'}, 'proxima', new Date(h + 'T10:00:00'))))`));
  assert.deepEqual(r, ['en_curso', 'proxima', 'terminada']);
});

test('dirUnzip: descomprime el results.lxf (zip con deflate) como hace el navegador', async () => {
  const { execFileSync } = await import('node:child_process');
  const b64 = execFileSync('python3', ['-c', `
import io, zipfile, base64, sys
b = io.BytesIO()
with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z: z.writestr('results.lef', '<LENEX>' + 'x' * 500 + '</LENEX>')
sys.stdout.write(base64.b64encode(b.getvalue()).decode())`]).toString();
  Object.assign(ctx, { Blob, Response, DecompressionStream, TextDecoder, DataView, Uint8Array });
  ctx.__buf = Uint8Array.from(Buffer.from(b64, 'base64')).buffer;
  const txt = await evalIn(ctx, 'dirUnzip(__buf)');
  assert.equal(txt, '<LENEX>' + 'x'.repeat(500) + '</LENEX>');
});

test('dirCs y dirNorm: tiempos en centésimas y nombres sin acentos', () => {
  assert.equal(evalIn(ctx, 'dirCs("00:01:05.32")'), 6532);
  assert.equal(evalIn(ctx, 'dirCs("00:00:00.00")'), null);
  assert.equal(evalIn(ctx, 'dirNorm("Lucía  Romero-Gil")'), 'lucia romero gil');
});

test('dirSusPruebas: sus pruebas por hora, serie «x de n», cuántas van y con quién nada', () => {
  ctx.__c2 = { id: 1, titulo: 'T', ambito: 'Málaga', desde: '2026-10-24', hasta: '2026-10-24', estado: 'en_curso', lenex: { lugar: 'X', pruebas: [
    { num: 5, nombre: '100 Libre', sexo: 'F', hora: '11:30', fecha: '2026-10-24', filas: [
      { serie: 1, calle: 2, n: 'A', t: null, rfen: null }, { serie: 2, calle: 4, n: 'Lucía Romero', t: null, rfen: '6313922' }, { serie: 2, calle: 5, n: 'B', t: null, rfen: null }] },
    { num: 2, nombre: '50 Libre', sexo: 'F', hora: '10:00', fecha: '2026-10-24', filas: [
      { serie: 1, calle: 3, n: 'C', t: 3600, rfen: null }, { serie: 2, calle: 4, n: 'Lucía Romero', t: null, rfen: '6313922' }, { serie: 3, calle: 1, n: 'D', t: null, rfen: null }] }] } };
  const L = JSON.parse(evalIn(ctx, 'JSON.stringify(dirSusPruebas(__c2, "6313922").map(x => [x.p.nombre, x.posSerie, x.series, x.hechas, x.estado, x.rivales.length]))'));
  assert.deepEqual(L, [['50 Libre', 2, 3, 1, 'en_marcha', 1], ['100 Libre', 2, 2, 0, 'pendiente', 2]]);
  assert.deepEqual(JSON.parse(evalIn(ctx, 'JSON.stringify(dirSusPruebas(__c2, "1"))')), []);
});

test('dirSeguirHTML: su nombre, la hora de cada prueba y su fila marcada', () => {
  const h = evalIn(ctx, 'dirSeguirHTML(__c2, "6313922")');
  assert.match(h, /<h1>Lucía Romero<\/h1>/);
  assert.match(h, /<b>10:00<\/b>/);
  assert.match(h, /Se está nadando: van 1 de 3 series/);
  assert.match(h, /class="dir-yo"/);
  assert.match(h, /#directo\?c=1&solo=0/);
});

test('relevos: el relevista lo ve como prueba suya, con su posta y los cuatro relevistas', () => {
  ctx.__c4 = { id: 2, titulo: 'Clubes', ambito: 'Málaga', desde: '2026-10-18', hasta: '2026-10-18', estado: 'terminada', lenex: { lugar: 'MALAGA', pruebas: [
    { num: 17, nombre: '4x50 Libre', sexo: 'M', hora: '13:36', fecha: '2026-10-18', filas: [
      { serie: 1, calle: 6, n: 'C.N. Axarquia (relevo)', club: 'C.N. Axarquia', t: 10160, puesto: 3, rfen: 'club', parc: [2635, 5188, 7675], rel: [
        { n: 'Miguel Chica', nac: 2009, rfen: '?', t: 2635 }, { n: 'Lucía Romero', nac: 2009, rfen: '6313922', t: 2553 },
        { n: 'Luis Anaya', nac: 2010, rfen: '?', t: 2487 }, { n: 'Iván Barranquero', nac: 2009, rfen: '?', t: 2485 }] },
      { serie: 1, calle: 4, n: 'C.N. Mijas (relevo)', club: 'C.N. Mijas', t: 9830, puesto: 2, rfen: null }] }] } };
  const L = JSON.parse(evalIn(ctx, 'JSON.stringify(dirSusPruebas(__c4, "6313922").map(x => [x.p.nombre, x.estado]))'));
  assert.deepEqual(L, [['4x50 Libre', 'hecha']]);
  assert.equal(evalIn(ctx, 'dirSuPosta(__c4.lenex.pruebas[0].filas[0], "6313922")'), '2.ª posta: <b>25.53</b>');
  const h = evalIn(ctx, 'dirSeguirHTML(__c4, "6313922")');
  assert.match(h, /Relevo · 2\.ª posta: <b>25\.53<\/b> · equipo <b>1:41\.60<\/b>/);
  assert.match(h, /Relevistas: 1\. Miguel Chica <b>26\.35<\/b> · <span class="dir-rel-yo">2\. <a href="#nadador\/6313922">Lucía Romero<\/a> <b>25\.53<\/b><\/span>/);
  assert.match(h, /class="dir-yo"/);                    // la fila de su equipo, marcada
  assert.match(h, /rowspan="3"/);                      // puesto + relevistas + parciales
  // los demás equipos no llevan línea de relevistas si la federación no los da
  assert.equal(evalIn(ctx, 'dirRelevistas(__c4.lenex.pruebas[0].filas[1])'), '');
  assert.match(evalIn(ctx, 'dirClasificacion(__c4.lenex.pruebas[0], () => false)'), /Relevistas: 1\. Miguel Chica/);
});

test('dirCatsDe y dirEsDeSuCat: un alevín solo ve las competiciones de alevines (o sin categoría en el nombre)', () => {
  const cats = t => JSON.parse(evalIn(ctx, `JSON.stringify(dirCatsDe(${JSON.stringify(t)}) && [...dirCatsDe(${JSON.stringify(t)})].sort())`));
  assert.deepEqual(cats('1ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga'), ['ALE', 'BEN', 'PRE']);
  assert.deepEqual(cats('VII Desafío Prebenjamín - Zona Oriental'), ['PRE']);   // «Prebenjamín» ya no cuenta como Benjamín
  assert.deepEqual(cats('XIV Copa Andalucía Absoluta de clubes'), ['ABS', 'INF', 'JUN']);
  assert.deepEqual(cats('XLII Campeonato Andalucía Infantil - Júnior invierno'), ['INF', 'JUN']);
  assert.deepEqual(cats('XIII Campeonato Andalucía Larga Distancia'), []);
  assert.deepEqual(cats('Campeonato Máster'), []);
  const de = (t, cat) => evalIn(ctx, `dirEsDeSuCat({titulo: ${JSON.stringify(t)}}, {cat: '${cat}'})`);
  assert.equal(de('XIV Copa Andalucía Absoluta de clubes', 'ALE'), false);
  assert.equal(de('1ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga', 'ALE'), true);
  assert.equal(de('XIII Campeonato Andalucía Larga Distancia', 'ALE'), false);
  assert.equal(de('Trofeo de otoño', 'ALE'), true);   // sin categoría en el nombre: se muestra
});

test('series en PDF: se avisa de que aún no hay resultados y la tarjeta ofrece «Ver las series»', () => {
  ctx.__c3 = Object.assign({}, ctx.__c2, { estado: 'proxima', lenex: Object.assign({}, ctx.__c2.lenex, { origen: 'pdf' }) });
  assert.match(evalIn(ctx, 'dirSeguirHTML(__c3, "6313922")'), /Series publicadas por la federación/);
  assert.match(evalIn(ctx, 'dirTarjeta(__c3)'), /Ver las series/);
});

test('dirCuentaHTML: cuenta atrás solo el día de la competición y en pruebas por nadar', () => {
  const h = evalIn(ctx, `(() => {
    const c = {desde: dirHoy(), hasta: dirHoy()}, p = {hora: '23:59'};
    const otro = {desde: '2020-01-01', hasta: '2020-01-01'};
    return JSON.stringify([dirCuentaHTML(c, {p, estado: 'pendiente', posSerie: 3, series: 8}),
      dirCuentaHTML(c, {p, estado: 'hecha', posSerie: 3, series: 8}),
      dirCuentaHTML(otro, {p, estado: 'pendiente', posSerie: 3, series: 8})]);
  })()`);
  const [hoy, hecha, otroDia] = JSON.parse(h);
  assert.match(hoy, /data-cuenta="\d+"/);
  assert.match(hoy, /serie 3 de 8/);
  assert.equal(hecha, '');
  assert.equal(otroDia, '');
});

test('dirCuentaTexto: pasada la hora avisa de que ya ha empezado', () => {
  assert.match(evalIn(ctx, 'dirCuentaTexto(Date.now() - 1000, 2, 5)'), /ya ha empezado.*serie <b>2<\/b> de 5/);
  assert.match(evalIn(ctx, 'dirCuentaTexto(Date.now() + 3725e3, 2, 5)'), /1 h 0[12] min/);
});

test('dirBuscable: solo competiciones de esta semana sin web y con página de evento de la FAN', () => {
  const r = JSON.parse(evalIn(ctx, `(() => {
    const hoy = new Date(2026, 9, 23), url = 'https://www.fan.es/index.php/natacion/ctos-andalucia/eventodetalle/3113/66/xiv-copa';
    return JSON.stringify([
      dirBuscable({estado: 'proxima', desde: '2026-10-24', url}, hoy),
      dirBuscable({estado: 'proxima', desde: '2026-11-20', url}, hoy),
      dirBuscable({estado: 'proxima', desde: '2026-10-24', url, web: 'https://fanatacion.es/resultados/x/'}, hoy),
      dirBuscable({estado: 'terminada', desde: '2026-10-20', url}, hoy),
      dirBuscable({estado: 'proxima', desde: '2026-10-24', url: 'https://evil.com/eventodetalle/1/2/x'}, hoy)]);
  })()`));
  assert.deepEqual(r, [true, false, false, false, false]);
});

test('dirBuscarWebs: enlaza la web que devuelve el intermediario (y descarta enlaces que no son de la FAN)', async () => {
  const pedidas = [];
  ctx.fetch = async u => { pedidas.push(u); const id = /eventodetalle%2F(\d+)/.exec(u)[1];
    return { ok: true, json: async () => ({ web: id === '1' ? 'https://fanatacion.es/resultados/malaga/2627/X/' : 'https://evil.com/resultados/x/' }) }; };
  const hoy = new Date(); const iso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  ctx.__d = { competiciones: [1, 2].map(id => ({ id, estado: 'proxima', desde: iso, url: `https://www.fan.es/index.php/natacion/x/eventodetalle/${id}/66/y` })) };
  await evalIn(ctx, 'dirBuscarWebs(__d)');
  const [a, b] = JSON.parse(evalIn(ctx, 'JSON.stringify(__d.competiciones.map(c => [c.web || null, !!c.webAlMomento]))'));
  assert.deepEqual(a, ['https://fanatacion.es/resultados/malaga/2627/X/', true]);
  assert.deepEqual(b, [null, false]);
  assert.match(pedidas[0], /\?evento=%2Findex\.php%2Fnatacion%2Fx%2Feventodetalle%2F1%2F66%2Fy$/);
  // la segunda vez no se vuelve a preguntar (ya se sabe la web, o se miró hace menos de 2 minutos)
  await evalIn(ctx, 'dirBuscarWebs(__d)');
  assert.equal(pedidas.length, 2);
});

test('dirPuestoOficial y dirClasificacion: clasificación oficial por tramo de edad de la federación («14-90 años»), no por año de nacimiento', () => {
  const p = { nombre: '100 Braza', filas: [
    { n: 'A', nac: 2011, t: 7000, puesto: 1, cat: '14-90 años' }, { n: 'B', nac: 2005, t: 7100, puesto: 2, cat: '14-90 años' },
    { n: 'C', nac: 2011, t: 7200, puesto: 1, cat: '16-90 años' }, { n: 'D', nac: 2013, t: 7300, puesto: 1, cat: '14-15 años' }, { n: 'E', nac: 2011, t: null, estado: 'DNS', cat: '14-90 años' }] };
  ctx.__p = p;
  const o = JSON.parse(evalIn(ctx, 'JSON.stringify(dirPuestoOficial(__p, __p.filas[1]))'));
  assert.deepEqual([o.puesto, o.de, o.cat, o.txt], [2, 2, '14-90 años', '2º de 2 · 14-90 años']);     // «de» = los que tienen tiempo en ese tramo
  assert.equal(evalIn(ctx, 'dirPuestoOficial(__p, __p.filas[4])'), null);                            // sin puesto: nada
  const h = evalIn(ctx, 'dirClasificacion(__p, () => false, "", "")');
  assert.deepEqual([...h.matchAll(/Clasificación ([^<]+?) <span/g)].map(m => m[1]), ['14-15 años', '14-90 años', '16-90 años']);   // de menor a mayor edad
  assert.doesNotMatch(h, /Nacidos en/);                                                               // el año ya no agrupa
  // si la federación no da tramos (PDF antiguo), se sigue agrupando por año
  ctx.__q = { nombre: '50 Libre', filas: [{ n: 'A', nac: 2011, t: 3000, puesto: 1 }] };
  assert.match(evalIn(ctx, 'dirClasificacion(__q, () => false, "", "")'), /Nacidos en 2011/);
});

test('dirCatDeNac: los nacidos antes de los años del club también son Absoluto; catAnyo marca Sub20 (2007-2008)', () => {
  evalIn(ctx, "DATA.cats.push({key: 'ALE', yrs: [2014, 2015]}, {key: 'ABS', yrs: [2008, 2007, 2006, 2005]})");
  assert.equal(evalIn(ctx, 'dirCatDeNac(2003)'), 'ABS');
  assert.equal(evalIn(ctx, 'dirCatDeNac(2008)'), 'ABS');
  assert.equal(evalIn(ctx, 'dirCatDeNac(2014)'), 'ALE');
  assert.equal(evalIn(ctx, "catAnyo({catl: 'Absoluto', y: 2008})"), 'Absoluto · Sub20');
  assert.equal(evalIn(ctx, "catAnyo({catl: 'Absoluto', y: 2003})"), 'Absoluto');
});

test('dirDetalle con varios días: botones de día arriba y, dentro del día, sesiones de mañana y tarde plegables', () => {
  const fila = { serie: 1, calle: 1, n: 'Lucía Romero', club: 'C.N. Axarquia', nac: 2012, t: 3000, puesto: 1, rfen: '6313922' };
  const pr = (id, fecha, hora, sesion) => ({ id, num: Number(id), nombre: '50 Libre', sexo: 'F', fecha, hora, sesion, nadadas: 1, filas: [{ ...fila }] });
  ctx.__v = { id: 9, titulo: 'Cto', ambito: 'Cádiz', desde: '2026-12-10', hasta: '2026-12-11', estado: 'terminada', web: 'https://fanatacion.es/resultados/x/', docs: [],
    lenex: { lugar: 'X', piscina: '50 m', origen: 'web-pdf', pruebas: [pr('1', '2026-12-10', '10:00', 'Jueves · 1ª sesión'), pr('2', '2026-12-10', '17:00', 'Jueves · 2ª sesión'), pr('3', '2026-12-11', '10:00', 'Viernes · 3ª sesión')] } };
  const dia = (d) => evalIn(ctx, `dirDetalle(__v, {solo: true, dia: '${d}'})`);
  const j = dia('2026-12-10'), v = dia('2026-12-11');
  assert.match(j, /data-chips="ddia"/); assert.match(j, /jue 10/); assert.match(j, /vie 11/);
  assert.match(j, /<summary><b>Mañana<\/b> · 1ª sesión/); assert.match(j, /<summary><b>Tarde<\/b> · 2ª sesión/);
  assert.equal((j.match(/class="card dir-p /g) || []).length, 2);           // solo las del jueves
  assert.equal((v.match(/class="card dir-p /g) || []).length, 1);           // solo las del viernes
  assert.doesNotMatch(v, /<details class="dir-mas dir-sesion"/);            // una sola sesión: sin plegar
});

test('dirDetalle: botón del resumen de la jornada (imagen) por cada día con carreras del club', () => {
  const h = evalIn(ctx, "dirDetalle(__v, {solo: true, dia: '2026-12-10'})");
  assert.match(h, /data-tj="j:2026-12-10"/); assert.doesNotMatch(h, /data-tj="j:2026-12-11"/);      // solo el del día elegido
  assert.match(h, /dir-resumen-b/);
  const v = evalIn(ctx, "dirDetalle(__v, {solo: true, dia: '2026-12-11'})");
  assert.match(v, /data-tj="j:2026-12-11"/);
});

test('resumen de la jornada: incluye los relevos del club y avisa de quién nadó más de una vez', () => {
  const rel = { id: 'r', num: 21, nombre: '4x100 Libre', sexo: 'M', fecha: '2026-12-10', hora: '19:00', categoria: 'Junior Masc.', nadadas: 1,
    filas: [{ serie: 1, calle: 3, n: 'C.N. Axarquia (relevo)', club: 'C.N. Axarquia', t: 21761, puesto: 2, rfen: 'club', rel: [{ n: 'Oscar Lowe Lea', t: 5261 }, { n: 'Luis Anaya', t: 5494 }] }] };
  ctx.__w = { ...evalIn(ctx, '__v'), lenex: { ...evalIn(ctx, '__v.lenex'), pruebas: [...evalIn(ctx, '__v.lenex.pruebas'), rel] } };
  const R = JSON.parse(evalIn(ctx, "JSON.stringify(tjRelevosDia(__w, '2026-12-10').map(x => [x.p.nombre, x.puesto, x.rel.length]))"));
  assert.deepEqual(R, [['4x100 Libre', 2, 2]]);
  const d = evalIn(ctx, "tjDestacados(tjCarrerasDia(__w, '2026-12-10'), tjRelevosDia(__w, '2026-12-10')).join(' | ')");
  assert.match(d, /podios?: .*relevo 4x100 Libre Junior Masc\. \(2º\)/); assert.match(d, /1 relevo: 4x100 Libre Junior Masc\. 2º/);
});

test('con un nadador seguido se ve toda la competición (botones de día y todas las pruebas), con las suyas destacadas y sin «Toda la sesión»', () => {
  const rf = evalIn(ctx, "String(__v.lenex.pruebas.flatMap(p => p.filas).find(x => /^\\d+$/.test(String(x.rfen))).rfen)");
  ctx.__rf = rf;
  const h = evalIn(ctx, "dirDetalle(__v, {solo: true, miosIds: [__rf], miosHTML: '<div>MIOS</div>', dia: '2026-12-10'})");
  assert.match(h, /data-chips="ddia"/); assert.match(h, /dir-p-mia/); assert.match(h, /Toda la competición<\/div>/);
  assert.doesNotMatch(h, /<b>Toda /); assert.doesNotMatch(h, /dir-todas/);
});

test('barra compacta bajo los días: recuento, «Filtrar» y «Colores» como paneles (no desplegables sueltos)', () => {
  const h = evalIn(ctx, "dirDetalle(__v, {solo: false, dia: '2026-12-10'})");
  assert.match(h, /class="dir-barra"/); assert.match(h, /data-panel="dir-p-filtros"/); assert.match(h, /data-panel="dir-p-colores"/);
  assert.match(h, /id="dir-p-filtros" hidden/);                      // sin filtros activos (por defecto se ve TODA la competición), el panel está cerrado
  assert.doesNotMatch(h, /Filtrar las pruebas \(categoría/); assert.doesNotMatch(h, /¿Qué significan los colores\?/);
  const f = evalIn(ctx, "dirDetalle(__v, {solo: true, dia: '2026-12-10'})");
  assert.match(f, /id="dir-p-filtros">/);                            // con un filtro activo («solo el club») se ve abierto
});

test('finales A y B: la última serie de cada categoría es la A; destino de la eliminatoria (A, B o sin plaza)', () => {
  const fila = (n, nac, serie, cat = '', t = 15000) => ({ n, nac, serie, cat, t, estado: '' });
  const elim = { id: 'e', num: 1, nombre: '200 Estilos', sexo: 'F', categoria: 'Infantil-Junior Fem.', fecha: '2026-12-11', filas: [fila('Ana Ruiz', 2012, 1), fila('Bea Soto', 2012, 2), fila('Cris Paz', 2012, 3)] };
  const fin = { id: 'f', num: 1, nombre: '200 Estilos', sexo: 'F', categoria: 'Infantil-Junior Fem. · Final', fecha: '2026-12-11', filas: [fila('Ana Ruiz', 2012, 1, 'Infantil Fem.'), fila('Bea Soto', 2012, 2, 'Infantil Fem.'), fila('Otra Chica', 2012, 2, 'Infantil Fem.')] };
  ctx.__fc = { lenex: { pruebas: [elim, fin] } };
  const r = JSON.parse(evalIn(ctx, "JSON.stringify([dirLetraFinal(__fc.lenex.pruebas[1], __fc.lenex.pruebas[1].filas[0]), dirLetraFinal(__fc.lenex.pruebas[1], __fc.lenex.pruebas[1].filas[1]), ...__fc.lenex.pruebas[0].filas.map(f => dirDestinoTxt(dirDestino(__fc, __fc.lenex.pruebas[0], f)))])"));
  assert.deepEqual(r, ['B', 'A', 'Final B', 'Final A', 'No se clasifica']);
});

test('resumen de la jornada para compartir y su detalle se dibujan con datos de la competición (sin errores)', () => {
  evalIn(ctx, `document.createElement = tag => tag === 'canvas' ? {width: 0, height: 0, getContext: () => new Proxy({}, {get: (t, k) => k === 'measureText' ? s => ({width: String(s).length * 12}) : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => ({addColorStop() {}}) : () => {}, set: () => true}), toDataURL: () => 'x'} : {}`);
  const cv = evalIn(ctx, "tjJornada(__v, '2026-12-10')"), cd = evalIn(ctx, "tjJornadaDetalle(__v, '2026-12-10')");
  assert.ok(cv.height > 400 && cd.height > 400);
});

test('las finales de la tarde sin lista (huecos del horario) salen con su hora; con «solo club» solo si en su eliminatoria nada alguien del club', () => {
  const fila = (n, rfen) => ({ n, nac: 2012, serie: 1, calle: 1, t: 15000, estado: '', rfen });
  const elim = { id: 'Series-25', num: 25, nombre: '400 Libre', sexo: 'F', categoria: 'Infantil-Junior Fem.', fecha: '2026-12-12', hora: '10:15', filas: [fila('Ana Ruiz', '1')] };
  const fin = { id: 'X-25-F', num: 25, nombre: '400 Libre', sexo: 'F', categoria: 'Infantil-Junior Fem. · Final', fecha: '2026-12-12', hora: '17:15', src: 'horario', filas: [] };
  const otra = { id: 'X-26-F', num: 26, nombre: '400 Libre', sexo: 'M', categoria: 'Infantil-Junior Masc. · Final', fecha: '2026-12-12', hora: '17:28', src: 'horario', filas: [] };
  ctx.__fh = { id: 9, titulo: 't', desde: '2026-12-12', hasta: '2026-12-12', estado: 'en_curso', lenex: { pruebas: [elim, fin, otra], sesiones: [] } };
  const ids = f => JSON.parse(evalIn(ctx, `JSON.stringify(dirFiltrar(__fh, ${f}).map(p => p.id))`));
  assert.deepEqual(ids("{solo: true, cat: '', sx: '', ano: ''}"), ['Series-25', 'X-25-F']);
  assert.deepEqual(ids("{solo: false, cat: '', sx: '', ano: ''}"), ['Series-25', 'X-25-F', 'X-26-F']);
  const html = evalIn(ctx, "dirDetalle(__fh, {solo: false})");
  assert.match(html.replace(/<[^>]+>/g, ' '), /17:15[\s\S]*se nada cuando acaben|17:15[\s\S]*publicará la lista/);
});

test('sin lista de la final, el destino provisional sale del puesto en su categoría y la lista oficial manda cuando llega', () => {
  const fila = (n, cat, i) => ({ n, nac: 2012, serie: 1, cat, puesto: i, t: 15000 + i, estado: '' });
  const filas = [fila('Rapida Junior', 'Junior Fem.', 1), ...Array.from({ length: 21 }, (_, k) => fila('Inf ' + String.fromCharCode(97 + k), 'Infantil Fem.', k + 2))];
  const elim = { id: 'e', num: 27, nombre: '50 Espalda', sexo: 'F', categoria: 'Infantil-Junior Fem.', fecha: '2026-12-12', filas };
  const hueco = { id: 'X-27-F', num: 27, nombre: '50 Espalda', sexo: 'F', categoria: 'Infantil-Junior Fem. · Final', fecha: '2026-12-12', src: 'horario', hn: 4, filas: [] };
  ctx.__fp = { lenex: { pruebas: [elim, hueco] } };
  const t = i => evalIn(ctx, `dirDestinoTxt(dirDestino(__fp, __fp.lenex.pruebas[0], __fp.lenex.pruebas[0].filas[${i}]))`);
  assert.equal(t(1), 'Final A (prov.)');        // 1ª de su categoría aunque su puesto general sea el 2
  assert.equal(t(10), 'Final A (prov.)');       // 10ª de su categoría
  assert.equal(t(11), 'Final B (prov.)');
  assert.equal(t(21), 'No se clasifica (prov.)');
  hueco.filas = [{ n: 'Inf a', nac: 2012, serie: 2, cat: 'Infantil Fem.', puesto: 1 }, { n: 'Inf k', nac: 2012, serie: 1, cat: 'Infantil Fem.', puesto: 11 }];
  assert.equal(t(1), 'Final A');
  assert.equal(t(11), 'Final B');
  assert.equal(t(21), 'No se clasifica');
});

test('al momento (API de la FAN): pone tiempo, estado y puesto buscando por nombre y año, y los relevos por serie y calle', () => {
  const p = { id: 'a', num: 25, filas: [
    { serie: 1, calle: 3, n: 'Julia De Las Nieves Trujillo', nac: 2012, t: null, estado: '', puesto: null },
    { serie: 1, calle: 4, n: 'Sara España Escobar', nac: 2012, t: null, estado: '', puesto: null },
    { serie: 1, calle: 5, n: 'Otra Nadadora', nac: 2013, t: null, estado: '', puesto: null },
    { serie: 2, calle: 4, n: 'Club Axarquia (relevo)', nac: null, t: null, estado: '', puesto: null }] };
  ctx.__vp = p;
  const n = evalIn(ctx, `dirVivoAplicar(__vp, [
    {heat: '9', lane: '9', t: '4:45.36', place: '1', n: 'España Escobar, Sara', y: '2012'},      // el número de serie de la FAN no cuenta: manda el nombre
    {heat: '1', lane: '3', t: '', st: 'DSQ', place: '', n: 'De Las Nieves Trujillo, Julia', y: '2012'},
    {heat: '1', lane: '5', t: '', st: '', place: '', n: 'Otra Nadadora', y: '2013'},      // sin tiempo ni estado: no cambia nada
    {heat: '1', lane: '8', t: '4:50.00', place: '2', n: 'Desconocida, Ana', y: '2012'},      // no es de nuestra lista: se ignora
    {heat: '2', lane: '4', t: '8:01.10', place: '3', c: 'Club Axarquia'}])`);
  assert.equal(n, 3);
  assert.deepEqual(p.filas.map(f => [f.t, f.estado, f.puesto]), [[null, 'DSQ', null], [28536, '', 1], [null, '', null], [48110, '', 3]]);
  assert.equal(evalIn(ctx, `dirVivoAplicar(__vp, [{heat: '1', lane: '3', t: '', st: 'dsq', n: 'De Las Nieves Trujillo, Julia', y: '2012'}])`), 0);      // repetir no cambia
});

test('al momento: solo dentro de la ventana de una sesión de hoy (15 min antes de la primera prueba, 60 después de la última)', () => {
  const hoy = '2026-12-12';
  ctx.__vc = { lenex: { pruebas: [
    { fecha: hoy, hora: '10:15', sesion: 'M' }, { fecha: hoy, hora: '12:27', sesion: 'M' },
    { fecha: hoy, hora: '17:15', sesion: 'T' }, { fecha: hoy, hora: '19:54', sesion: 'T' },
    { fecha: '2026-12-13', hora: '10:00', sesion: 'D' }] } };
  const en = (h, m) => evalIn(ctx, `dirVivoEnVentana(__vc, new Date(2026, 11, 12, ${h}, ${m}))`);
  assert.equal(en(9, 59), false); assert.equal(en(10, 0), true); assert.equal(en(13, 27), true); assert.equal(en(13, 28), false);
  assert.equal(en(15, 0), false);      // hueco entre sesiones: no se lee
  assert.equal(en(17, 0), true); assert.equal(en(20, 54), true); assert.equal(en(20, 55), false);
  assert.equal(evalIn(ctx, `dirVivoEnVentana(__vc, new Date(2026, 11, 14, 10, 30))`), false);      // un día sin pruebas
});

test('una prueba con series sin publicar NO sigue «nadándose» si ya se nada una posterior (800 chicas sin su serie 5, chicos en marcha)', () => {
  const fila = (serie, t) => ({ n: 'X' + serie + t, nac: 2010, serie, t, estado: '' });
  ctx.__cc = { lenex: { pruebas: [
    { id: 'f', num: 45, hora: '11:56', fecha: '2026-12-13', hn: 5, filas: [fila(1, 100), fila(2, 100), fila(3, 100), fila(4, 100), fila(5, null)] },
    { id: 'm', num: 46, hora: '12:40', fecha: '2026-12-13', hn: 5, filas: [fila(1, 100), fila(2, 100), fila(3, 100), fila(4, null), fila(5, null)] },
    { id: 'tarde', num: 45, hora: '18:20', fecha: '2026-12-13', filas: [fila(1, null)] }] } };
  const r = JSON.parse(evalIn(ctx, "(dirConjunta(__cc), JSON.stringify(__cc.lenex.pruebas.map(p => { const m = dirMarcha(p); return [m.estado, m.porPublicar]; })))"));
  assert.deepEqual(r, [['hecha', true], ['en_marcha', false], ['pendiente', false]]);
});
