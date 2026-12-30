/* ── Tiempos, diferencias y previsiones: ÚNICO sitio que decide cómo se escriben y de qué color van (DESIGN.md §3, «Reglas de los tiempos») ──
   · tFmt(cs)     tiempo nadado, con coma: «2:12,96»
   · tSeg(cs)     segundos sin signo ni color: SOLO para distancias a otros («a 1,20 s del podio») o textos sin formato
   · tDif(d)      diferencia con signo, en texto: baja «−4,12 s», sube «+0,23 s»
   · difH(d)      lo mismo en HTML: baja (mejora) en verde, sube (empeora) en naranja
   · faltaH(cs)   lo que falta para una mínima o un objetivo: naranja y sin signo, detrás de «faltan»
   · sobraH(cs)   lo que le sobra: verde y sin signo, detrás de «sobran»
   d y cs van en centésimas. La previsión no pasa por aquí: siempre con .p-pv (amarillo, cursiva y otra letra). */
const tFmt = cs => { cs = Math.round(cs); const m = Math.floor(cs / 6000), s = Math.floor(cs % 6000 / 100), c = cs % 100, dos = x => String(x).padStart(2, '0'); return (m ? m + ':' + dos(s) : s) + ',' + dos(c); };
const tNum = (n, dec = 2) => Number(n).toFixed(dec).replace('.', ',');
const tSeg = cs => Math.abs(Math.round(cs)) >= 6000 ? tFmt(Math.abs(cs)) : tNum(Math.abs(cs) / 100) + '\u00a0s';      // desde un minuto, «1:18,90» y no «78,90 s»
const tSg = d => d < 0 ? '−' : d > 0 ? '+' : '';
const tDif = d => tSg(d) + tSeg(d);
const difCls = d => d < 0 ? 'good d-mj' : d > 0 ? 'bad d-pe' : '';
const difH = (d, txt) => `<b class="${difCls(d)}">${txt === undefined ? tDif(d) : txt}</b>`;
const faltaH = cs => `<b class="bad d-pe">${tSeg(cs)}</b>`;
const sobraH = cs => `<b class="good d-mj">${tSeg(cs)}</b>`;

/* Pinta las diferencias con signo de un texto suelto YA escapado («Termina −1,20 s por delante») */
const tColorear = h => String(h).replace(/([−+])(\d+(?:,\d+)?[ \u00a0]s)\b/g, (m, g, n) => `<b class="${difCls(g === '−' ? -1 : 1)}">${g}${n}</b>`);

/* Textos ya escritos (analisis.json): el texto guardado no se toca; al enseñarlo se le da el mismo criterio que al resto de la página.
   Recibe el texto YA escapado. Prueba → etiqueta con el color de su estilo; tiempo → destacado; diferencia con SU marca → verde «−» / naranja «+»;
   distancia a otros (podio, ganador…) → destacada sin color. */
const T_PRUEBA = /(?<![\d,:.])(\d{2,4}(?: m)?) (libre|espalda|braza|mariposa|estilos)\b/gi;
const T_SEG = /(?<![\d:,])([−+]?)(\d+(?:,\d+)?)[ \u00a0]s\b(?! ?\/)/g;   // con signo ya puesto, manda el signo
const T_MEJORA = /\b(baj(?:ó|a|ado|ando|ar|aron)|mejor(?:ó|a|ado|ando|ar|aron|as)|bajad[ao]|recort\w+|rebaj\w+|quit(?:ó|ado))(?![\wáéíóúñ])/i;
const T_SUYA = /de (?:su|sus|la|lo) (?:propi[ao] )?(?:mejor|mejores|marcas?|récord|tiempos?|suy[ao])|del suyo|de la suya|de lo suyo/g, T_OTROS = /podio|ganador|victoria|primer[ao]?\b|segundo puesto|tercer puesto/g;
const tUltimo = (r, t) => Math.max(-1, ...[...t.matchAll(r)].map(m => m.index));
/* −1 = mejora suya, 1 = más lento que lo suyo, 0 = distancia a otros o dato suelto */
function tTipoSeg(antes, desp, frase, previa = '') {
  if (/^ (?:menos|más rápid|por debajo|por delante)/.test(desp) || /^ y (?:casi )?[\d,]+ s más rápid/.test(desp)) return -1;
  if (/^ (?:más lent\w+ que|por encima de) (?:su|la suya|lo suyo)/.test(desp)) return 1;
  if (/^ (?:más\b|por encima|por detrás)/.test(desp)) return 0;      // «su primera marca, casi 47 s más»: habla de la marca antigua, no de un empeoramiento
  if (/\ba (?:(?:solo|unos|casi|apenas|poco más de|más de|menos de|tan solo) )*$/.test(antes) || /\ba [^.;]{0,24}\by (?:a )?$/.test(antes) || /\bentre [\d,]+ y $/.test(antes)) {
    if (/^(?: y (?:a )?[\d,]+ s)? de(?:l suyo| (?:su|sus|la suya|lo suyo|la marca|lo que (?:ya )?h))/.test(desp)) return 1;
    if (/^ del? /.test(desp)) return 0;
    if (/\(a $/.test(antes)) return tUltimo(T_SUYA, antes) > tUltimo(T_OTROS, antes) ? 1 : 0;
    return tUltimo(T_SUYA, frase) >= 0 ? 1 : 0;
  }
  if (/a (?:menos de )?(?:un|medio) segundo de sus? mejor/.test(frase)) return 1;
  if (/\bde [\d:,]+ a [\d:,]+: /.test(antes)) return -1;
  return T_MEJORA.test(frase) || / s menos|marcas? personal/.test(frase) || (/^En el /.test(frase) && T_MEJORA.test(previa)) ? -1 : 0;
}
function tPintarTexto(html) {
  return String(html).split(/(?<=[.!?]) (?=[A-ZÁÉÍÓÚÑ¡¿])/).map((f, i, L) => {
    const trozo = f.replace(T_SEG, (m, sg, n, pos) => {
      const antes = f.slice(0, pos), desp = f.slice(pos + m.length), k = sg ? (sg === '−' ? -1 : 1) : tTipoSeg(antes, desp, f, L[i - 1]);
      return `\u0001${k}|${n}\u0002`;
    });
    // «4,12 s menos en…» → «−4,12 s en…»; «con 4,12 s menos que su marca» → «con −4,12 s respecto a su marca»
    return trozo.replace(/\u0002 menos que en /g, '\u0002 frente a ').replace(/\u0002 menos que el /g, '\u0002 respecto al ').replace(/\u0002 menos que\b/g, '\u0002 respecto a').replace(/\u0002 menos\b/g, '\u0002');
  }).join(' ')
    .replace(T_PRUEBA, (m, d, e) => `<span class="prb e-${e.toLowerCase()}">${d} ${e}</span>`)
    .replace(/(?<![\d:,\u0001|]|entre )(\d+:\d\d,\d\d|\d+,\d\d)(?![\d%\u0002]| ?%)/g, '<b class="ana-t">$1</b>')
    .replace(/(?<![\d,])(\d+(?:,\d+)? ?%)/g, '<b class="ana-n">$1</b>')
    .replace(/\u0001(-?\d)\|([\d,]+)\u0002/g, (m, k, n) => k === '0' ? `<b class="ana-n">${n}\u00a0s</b>` : `<b class="${difCls(+k)}">${tSg(+k)}${n}\u00a0s</b>`);
}
