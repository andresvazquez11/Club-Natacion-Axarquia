/* Capturas del manual (móvil de 390 px) y PDF final.
   Uso: node docs/manual/capturas.mjs <carpeta de trabajo> [URL base]
   Por defecto usa la página publicada; para usar la copia local: arrancar «python3 -m http.server 8800» en la carpeta de la web y pasar http://localhost:8800/
   Necesita playwright (en Node; con PLAYWRIGHT_DIR se indica la carpeta de node_modules si no está instalado en el proyecto).
   Deja z/*.jpg y manual.pdf en la carpeta de trabajo. Las capturas usan a Benicio (temporada.html lo tiene fijo; en club.html se elige con localStorage). */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(process.env.PLAYWRIGHT_DIR || import.meta.url);
const { chromium } = require('playwright');

const OUT = path.resolve(process.argv[2] || 'manual_out');
const SITIO = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'sitio.json'), 'utf8')).url;      // dirección de la web: sitio.json
const BASE = process.argv[3] || SITIO;
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const BEN = '6200218';
fs.mkdirSync(path.join(OUT, 'z'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'manual.html'), fs.readFileSync(path.join(AQUI, 'manual.html'), 'utf8').replaceAll('{{SITIO}}', SITIO.replace(/^https?:\/\//, '').replace(/\/$/, '')));      // {{SITIO}} = dirección sin https://

const br = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const MOV = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

/* Abre una pantalla y guarda lo que se ve en el móvil.
   sel: elemento que se lleva arriba (bajo la cabecera) · antes: acciones previas · alto: altura de la captura · ben: elegir a Benicio en club.html
   simular: devuelve la competición del 28/11 como si estuviera en directo (para el ejemplo de «se está nadando») */
const SOLO = (process.env.SOLO || '').split(',').filter(Boolean);
async function shot(nombre, url, { sel, modo, antes, espera = 2500, clip, alto, ben, avisos, simular } = {}) {
  if (SOLO.length && !SOLO.includes(nombre)) return;      // SOLO=comp_lista,comp_cal repite solo esas capturas
  const ctx = await br.newContext(MOV);
  await ctx.addInitScript(([m, b, a]) => { try { if (m) localStorage.setItem('cna_modo', m); localStorage.setItem('cna_primera', '1');
    if (b) { localStorage.setItem('cna_estrella', b); localStorage.setItem('cna_familia', JSON.stringify([b])); }
    if (a) localStorage.setItem('cna_avisos', JSON.stringify({ ids: [b] })); } catch (e) {} }, [modo, ben, avisos]);
  if (simular) await ctx.route('**/directo.json*', async route => {
    const r = await route.fetch(), d = await r.json(), hoy = new Date().toISOString().slice(0, 10), c = d.competiciones.find(x => x.id === 3229);
    c.desde = hoy; c.hasta = hoy; c.estado = 'en_curso';
    c.lenex.pruebas.forEach(p => { if (p.sesion !== 'FAN 1') return;
      const limpia = f => { f.t = null; f.puesto = null; f.estado = ''; f.parc = null; if (f.rel) f.rel.forEach(q => { q.t = null; q.sp = null; }); };
      if (p.num >= 36) p.filas.forEach(limpia);
      else if (p.num === 35) { const u = Math.max(...p.filas.map(f => f.serie)); p.filas.filter(f => f.serie === u).forEach(limpia); } });
    await route.fulfill({ response: r, json: d }); });
  const p = await ctx.newPage();
  await p.goto(BASE + url, { waitUntil: 'networkidle', timeout: 120000 }); await p.waitForTimeout(espera);
  if (antes) { await antes(p); await p.waitForTimeout(900); }
  if (sel) await p.evaluate(s => { const el = document.querySelector(s); if (el) window.scrollTo(0, scrollY + el.getBoundingClientRect().top - 66); }, sel);
  await p.waitForTimeout(600);
  const opts = { path: path.join(OUT, 'z', nombre + '.jpg'), type: 'jpeg', quality: 72 };
  if (clip) opts.clip = clip;
  if (alto) { await p.setViewportSize({ width: 390, height: alto }); await p.waitForTimeout(400); }
  await p.screenshot(opts); console.log('ok', nombre);
  await ctx.close();
}

const T = 'temporada.html', C = 'club.html';
/* Primeros pasos */
await shot('portada', `${T}#mi`, { alto: 844 });
await shot('cab', `${T}#club`, { clip: { x: 0, y: 0, width: 390, height: 60 } });
await shot('nav', `${T}#mi`, { clip: { x: 0, y: 774, width: 390, height: 70 } });
await shot('acuatico', `${C}#club`, { modo: 'acuatico', alto: 844 });
await shot('claro', `${C}#club`, { modo: 'clara', alto: 844 });
await shot('elegir', `${C}#club`, { antes: p => p.fill('#q-cab', 'Benicio'), alto: 844 });
await shot('glosario', `${T}#mi`, { antes: p => p.click('.glos-h'), alto: 844 });
/* Mi nadador */
await shot('mi_top', `${T}#mi`, { alto: 1250, espera: 4500 });
await shot('mi_proxima', `${T}#mi`, { sel: '#res-prox-top', alto: 1000, espera: 4500 });
await shot('mi_temporada', `${T}#mi`, { antes: p => p.evaluate(() => document.querySelector('[data-temporada]').closest('.card').scrollIntoView()), alto: 900, espera: 4500 });
await shot('mi_temporada_modal', `${T}#mi`, { antes: async p => { await p.evaluate(() => document.querySelector('[data-temporada]').scrollIntoView()); await p.click('[data-temporada]'); }, alto: 1000, espera: 4500 });
await shot('mi_insignias', `${T}#mi`, { antes: p => p.evaluate(() => [...document.querySelectorAll('.card .h')].find(x => x.textContent.includes('Insignias')).scrollIntoView()), alto: 900, espera: 4500 });
await shot('avisos_activar', `avisos.html?n=${BEN}:Benicio:ALE`, { alto: 1000 });
/* Las pestañas */
await shot('resultados', `${T}#mi/resultados`, { alto: 1300, espera: 4500 });
await shot('resultados_rel', `${T}#mi/resultados`, { sel: '[data-rel-card]', alto: 1250, espera: 5000 });
await shot('marcas', `${T}#mi/marcas`, { alto: 1000 });
await shot('marcas_prueba', `${T}#mi/marcas?ev=100%20Braza`, { alto: 1250, espera: 4500 });
await shot('comparar_ficha', `${T}#mi/marcas?ev=100%20Braza`, { sel: '.cc', alto: 1400, espera: 5000 });
await shot('evolucion', `${T}#mi/evolucion`, { espera: 4000, alto: 1100 });
await shot('progreso', `${T}#mi/progreso`, { alto: 1000 });
await shot('ranking', `${T}#mi/ranking`, { espera: 4000, alto: 1100 });
await shot('club_lista', `${T}#mi/club`, { alto: 900 });
await shot('club_det', `${T}#mi/club`, { antes: p => p.click('a.club-e >> nth=0'), alto: 1500 });
await shot('espana', `${T}#mi/espana`, { alto: 1100 });
await shot('andalucia', `${T}#mi/andalucia`, { alto: 1100 });
await shot('relevos', `${T}#mi/relevos`, { alto: 1000 });
await shot('comparar', `${T}#comparar?ids=${BEN}`, { espera: 9000, alto: 1100 });
/* Competiciones */
await shot('comp_lista', `${T}#directo`, { alto: 1200, espera: 4500 });
await shot('comp_cal', `${T}#directo?v=cal&m=2026-12&cat=todas`, { sel: '.cal', alto: 1100, espera: 4500 });
await shot('comp_pag', `${T}#directo?c=3229`, { sel: '.dir-mi', alto: 1100, espera: 5000 });
await shot('comp_prueba', `${T}#directo?c=3229`, { antes: p => p.evaluate(() => { document.querySelector('.dir-mi details.dir-seg').open = true; document.querySelector('.dir-mi').scrollIntoView(); }), alto: 1300, espera: 5000 });
await shot('comp_sesion', `${T}#directo?c=3229`, { sel: '.dir-sesion', alto: 1000, espera: 5000 });
await shot('comp_vivo', `${T}#directo?c=3229`, { simular: true, alto: 1200, espera: 6000 });
await shot('comp_comparar', `${T}#directo?c=3229`, { antes: p => p.evaluate(() => { const d = document.querySelector('.dir-mi details.dir-seg'); d.open = true; d.querySelector('.cc').scrollIntoView(); }), alto: 1500, espera: 5500 });
await shot('comp_unir', `${T}#directo?c=3229`, { antes: p => p.evaluate(() => { document.querySelector('.dir-mi details.dir-seg').open = true; const d = [...document.querySelectorAll('.dir-mi summary')].find(x => x.textContent.includes('Toda la prueba')); d.parentElement.open = true; d.scrollIntoView(); }), alto: 1000, espera: 5500 });
await shot('comp_completa', `${T}#mi/resultados`, { antes: async p => { await p.evaluate(() => document.querySelector('details.fam-comp .fam-botones a.mas').scrollIntoView()); await p.click('details.fam-comp .fam-botones a.mas'); }, alto: 1000, espera: 5000 });
/* Club, Rankings, Campeonatos */
await shot('club', `${C}#club`, { alto: 1100 });
await shot('club_nad', `${T}#club/ALE/nadadores`, { alto: 1000 });
await shot('club_rel', `${T}#club/ALE/relevos`, { sel: '.card.rel', alto: 1100 });
await shot('historia', `${T}#club/ALE/historia`, { sel: 'h2.st', alto: 1000 });
await shot('rankings', `${T}#rankings`, { alto: 1000 });
await shot('cptos', `${T}#campeonatos`, { alto: 1100 });

/* Imagen para WhatsApp: el resumen de la temporada, tal como se envía */
if (!SOLO.length || SOLO.includes('whatsapp')) {
  const ctx = await br.newContext(MOV); await ctx.addInitScript(() => { try { localStorage.setItem('cna_primera', '1'); } catch (e) {} });
  const p = await ctx.newPage(); await p.goto(BASE + `${T}#mi`, { waitUntil: 'networkidle' }); await p.waitForTimeout(3500);
  const data = await p.evaluate(async id => { const b = await compartirImagen(famTemporadaObj(SW[id])); return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }, BEN);
  fs.writeFileSync(path.join(OUT, 'z', 'whatsapp.png'), Buffer.from(data.split(',')[1], 'base64')); console.log('ok whatsapp'); await ctx.close();
}

/* PDF A4 con pie de página */
const p = await (await br.newContext()).newPage();
await p.goto('file://' + path.join(OUT, 'manual.html')); await p.waitForTimeout(1500);
await p.pdf({ path: path.join(OUT, 'manual.pdf'), format: 'A4', printBackground: true,
  margin: { top: '13mm', bottom: '15mm', left: '14mm', right: '14mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: '<div style="font-size:8px;color:#888;width:100%;text-align:center">Manual de uso · Estadísticas C.N. Axarquía · <span class="pageNumber"></span>/<span class="totalPages"></span></div>' });
console.log('PDF', path.join(OUT, 'manual.pdf'));
await br.close();
