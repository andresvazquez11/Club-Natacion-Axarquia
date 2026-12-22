import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, evalIn } from './cargar.mjs';

const ctx = cargar(['tildes.js', 'comunes.js', 'relevos-calc.js', 'iconos.js', 'vistas/familias.js', 'app.js'], { swimmers: [], cats: [], lists: {}, relevos: { cats: [] } });
const t = s => { ctx.__s = s; return evalIn(ctx, 'lenguajeTexto(__s)'); };

test('lenguajeTexto: siglas de la federación en palabras normales (vista Familias)', () => {
  assert.equal(t('7º Cto. Andalucía · 50 Braza'), '7º Campeonato de Andalucía · 50 Braza');
  assert.equal(t('Mínima del Cto. de España'), 'Mínima del Campeonato de España');
  assert.equal(t('499 pts · 10 pruebas en el top-10'), '499 puntos · 10 pruebas entre los 10 primeros');
  assert.equal(t('Frente a su inscripción'), 'Respecto a su inscripción');
  assert.equal(t('Ver todas sus marcas'), 'Ver todas sus marcas');   // lo demás no se toca
});

test('GLOSARIO: incluye los términos nuevos y la vista es siempre la completa (sin interruptor)', () => {
  assert.deepEqual(['cto', 'top', 'presencias', 'inscripcion', 'serie', 'piscina', 'pb'].filter(k => !evalIn(ctx, `GLOSARIO.${k}`)), []);
  assert.equal(evalIn(ctx, "typeof vistaFamilias"), 'undefined');   // el interruptor de vista y su código ya no existen
});

test('nombres antiguos de competiciones: números romanos en mayúscula y tildes, sin tocar nombres de nadadores', () => {
  assert.equal(t('Xxxvi Campeonato Andalucia Benjamin Zona Oriental'), 'XXXVI Campeonato Andalucía Benjamín Zona Oriental');
  assert.equal(t('Lxix Campeonato de España Absoluto'), 'LXIX Campeonato de España Absoluto');
  assert.equal(t('Xv Trofeo Ciudad De Cordoba'), 'XV Trofeo Ciudad De Córdoba');
  assert.equal(t('Final Liga Provincial Prebenjamin-Benjamin-Alevin Malaga'), 'Final Liga Provincial Prebenjamín-Benjamín-Alevín Málaga');
  assert.equal(t('Benjamin Lehrner-Cacciamani'), 'Benjamin Lehrner-Cacciamani');
  assert.equal(t('Mix Open Cup'), 'Mix Open Cup');
});

test('compartirTexto: solo el enlace a la web (todos los datos van dentro de las imágenes)', () => {
  ctx.__o = {titulo: 'Alexis González', comp: 'Jornada', filas: [{l: '200 Libre', t: '2:10.85'}]};
  assert.equal(evalIn(ctx, 'compartirTexto(__o)'), 'https://andresvazquez11.github.io/Club-Natacion-Axarquia/club.html');
  ctx.__o2 = {titulo: 'A', enlace: 'https://andresvazquez11.github.io/Club-Natacion-Axarquia/club.html#nadador/5/resultados'};
  assert.match(evalIn(ctx, 'compartirTexto(__o2)'), /#nadador\/5\/resultados$/);
});

test('lugarDe: el lugar sale de la federación y no se confunde con otra competición de fechas cercanas', () => {
  evalIn(ctx, "LUG_LISTA = [{d1: '2026-10-24', d2: '2026-10-24', t: '1ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga', lugar: 'Torre Del Mar'}, {d1: '2026-11-29', d2: '2026-11-29', t: 'XIII Campeonato Andalucía Larga Distancia', lugar: 'LOS BARRIOS'}]");
  const l = (t, a, b) => evalIn(ctx, `lugarDe(${JSON.stringify(t)}, ${JSON.stringify(a)}, ${JSON.stringify(b || a)})`);
  assert.equal(l('1ª Jornada Liga Prebenjamin-Benjamin-Alevin - Malaga', '2026-10-24'), 'Torre Del Mar');
  assert.equal(l('Otro nombre', '2026-10-24'), 'Torre Del Mar');                    // sin nombre que coincida pero fecha exacta y única
  assert.equal(l('2ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga', '2026-11-28'), '');   // un día antes de otra competición: no se confunde
  assert.equal(l('XIII Campeonato Andalucía Larga Distancia', '2026-11-29'), 'Los Barrios');
});

test('lugTexto: lo que escribe lugaresRellenar ya está en lenguaje sencillo (si no, «MALAGA» colgaba la página en un bucle)', () => {
  for (const lugar of ['MALAGA', 'Malaga', 'CORDOBA', 'Torre Del Mar', 'Natacion']) {
    ctx.__l = evalIn(ctx, `lugTitulo(${JSON.stringify(lugar)})`);
    const w = evalIn(ctx, "lugTexto('', __l)");
    ctx.__w = w;
    assert.equal(evalIn(ctx, 'lenguajeTexto(__w)'), w, `«${lugar}» no es estable: ${w}`);   // punto fijo: aplicar el lenguaje de nuevo no cambia nada
  }
  ctx.__l = evalIn(ctx, "lugTitulo('MALAGA')");
  assert.equal(evalIn(ctx, "lugTexto('Lugar: ', __l)"), 'Lugar: Málaga');
});

test('tildes en los nombres: palabra a palabra, sin tocar los dudosos, los extranjeros ni lo ya bien escrito', () => {
  assert.equal(t('Hector Andres Vazquez Garcia'), 'Héctor Andrés Vázquez García');
  assert.equal(t('Angel Lupiañez Alcoba · Benicio Diz Leguizamon'), 'Ángel Lupiáñez Alcoba · Benicio Diz Leguizamón');
  for (const x of ['Oscar Lowe Lea', 'Maia Lucia Balint', 'Martina Joseba Mariano', 'García Ocón', 'Diez pruebas', 'duran tres días']) assert.equal(t(x), x);
  assert.equal(t(t('Jose Maria Perez')), 'José María Pérez');
});
