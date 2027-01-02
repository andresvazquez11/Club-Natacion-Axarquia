/* Pantalla del nadador («Mi nadador» y la de cualquier otro): resumen y sub-pantallas de sus accesos */

/* ── cálculos de la ficha ── */
function minimasDe(s) {
  const age = s.cy === 1 ? 12 : 13;   // 1er año alevín ↔ columna «12 años»
  const evMap = Object.fromEntries(s.ev.map(e => [e.e, e]));
  const rows = Object.keys(MINIMAS['50m'][s.g]).map(ev => {
    // solo marcas válidas para la RFEN: del 08/05/2026 en adelante y con crono electrónico/semiautomático
    const e = evMap[ev], bm = e ? bestMinimas(e) : {o: {}, man: {}}, bp = bm.o, r = {ev, e, pools: {}};
    ['50m', '25m'].forEach(pl => { const m = MINIMAS[pl][s.g][ev][age], x = bp[pl], mx = bm.man[pl];
      r.pools[pl] = {min: m, min13: MINIMAS[pl][s.g][ev][13], x, d: x ? x[1] - m : null, p: x ? (x[1] - m) / m * 100 : null,
        man: mx && (!x || mx[1] < x[1]) ? mx : null}; });
    const ps = ['50m', '25m'].filter(pl => r.pools[pl].p !== null).map(pl => [r.pools[pl].p, pl]);
    const b = ps.length ? ps.reduce((a, c) => c[0] < a[0] ? c : a) : null;
    r.bestp = b ? b[0] : null; r.bestpl = b ? b[1] : null; r.bestd = b ? r.pools[b[1]].d : null; return r; });
  return {age, rows, ok: rows.filter(r => r.bestp !== null && r.bestp <= 0).length};
}

/* «a 2.31 s (7.2%) en 25 m» o «✓ conseguida (−0.40 s)» */
const faltaTxt = r => r.bestd <= 0 ? `✓ conseguida (${difH(r.bestd)})` : `faltan ${faltaH(r.bestd)} (${r.bestp.toFixed(1).replace('.', ',')}%, ${r.bestpl})`;

function analisis(s) {
  const F = [], M = [];
  const evY = s.ev.map(e => ({e, r: e.rk.y || {}}));
  const byPts = [...s.ev].sort((a, b) => b.pts - a.pts);
  if (byPts.length) F.push(['medalla', `Más nivel: ${byPts.slice(0, 3).map(e => `<b>${e.e}</b> (${e.pts} pts)`).join(', ')}.`]);
  const t10 = evY.filter(x => x.r.es && x.r.es[0] <= 10);
  if (t10.length) F.push([FLAG_ES, `Top-10 de España entre los nacidos en ${s.y}: ${t10.map(x => `<b>${x.e.e}</b> (${x.r.es[0]}º de ${x.r.es[1]})`).join(', ')}.`]);
  const mo = evY.filter(x => x.r.ma && x.r.ma[0] == 1);
  if (mo.length) F.push(['medalla', `Nº 1 de Málaga: ${mo.map(x => `<b>${x.e.e}</b>`).join(', ')}.`]);
  const cto = (DATA.destacados || []).filter(x => x.id === s.id && x.pos <= 3);
  if (cto.length) F.push(['copa', `Podios en campeonatos: ${cto.map(x => `<b>${x.pos}º ${x.ev}</b> (${x.lv === 'es' ? 'Cto. España' : 'Cto. Andalucía'}, de ${x.of} ${puestoGrupo(x.g, x.y, x.cat, x.date)})`).join(', ')}.`]);
  const prog = s.ev.map(e => { const h = e.h.filter(x => x[2] === e.pool).sort((a, b) => a[0] < b[0] ? -1 : 1);
    return {e, n: h.length, imp: h.length > 1 ? (h[0][1] - e.cs) / h[0][1] * 100 : 0, seg: h.length > 1 ? h[0][1] - e.cs : 0}; });
  const bestProg = prog.filter(p => p.n > 2 && p.imp > 0).sort((a, b) => b.imp - a.imp).slice(0, 3);
  if (bestProg.length) F.push(['tendencia', `Mayor progresión: ${bestProg.map(p => `<b>${p.e.e}</b> (${difH(-p.seg)}, ${p.imp.toFixed(1).replace('.', ',')}%)`).join(', ')}.`]);
  if (s.cat === 'ALE') {
    const mn = minimasDe(s), close = mn.rows.filter(r => r.bestp !== null).sort((a, b) => a.bestp - b.bestp);
    if (close.length) F.push(['diana', `Cerca de la mínima de España (${mn.age} años): ${close.slice(0, 3).map(r => `<b>${r.ev}</b> (${faltaTxt(r)})`).join(', ')}.`]);
    const pend = mn.rows.filter(r => !r.e).map(r => r.ev);
    if (pend.length) M.push(['diana', `Aún sin nadar del Cto. de España: ${pend.join(', ')}.`]);
    const far = mn.rows.filter(r => r.bestp !== null && r.bestp > 10).sort((a, b) => b.bestp - a.bestp).slice(0, 3);
    if (far.length) M.push(['diana', `Más lejos de la mínima: ${far.map(r => `<b>${r.ev}</b> (${faltaTxt(r)})`).join(', ')}.`]);
  }
  if ((DATA.claves_by || {})[String(s.id)]) {
    const sin = DATA.claves_ev.filter(ev => !s.ev.find(e => e.e === ev));
    if (sin.length) M.unshift(['diana', `<b>${sin.join(', ')}</b>: sin marca y es clave para el Cto. de Andalucía.`]);
  }
  if (byPts.length > 3) M.push(['diana', `Menos puntos: ${byPts.slice(-3).reverse().map(e => `<b>${e.e}</b> (${e.pts} pts)`).join(', ')}.`]);
  const threat = [];
  s.ev.forEach(e => { const nb = (e.nb.y || {}).ma; if (!nb) return; const i = nb.findIndex(x => x[0] === s.n && x[6] === s.y), b = nb[i + 1];
    if (b && b[3] - marcaRk(e).cs < 100) threat.push(`<b>${e.e}</b>: ${esc(b[0])} a ${tSeg(b[3] - marcaRk(e).cs)}`); });
  if (threat.length) M.push(['lupa', `Rivales de Málaga a menos de 1 s: ${threat.join('; ')}.`]);
  /* hito redondo: a menos de 1 s de bajar de una cifra de las que se celebran (un múltiplo de 5 s: 35.00, 1:15.00…) */
  const redondos = s.ev.map(e => { const b = Math.floor((e.cs - 1) / 500) * 500; return {e, b, gap: e.cs - b}; })
    .filter(x => x.b >= 2000 && x.gap > 0 && x.gap <= 100).sort((a, b) => a.gap - b.gap).slice(0, 3);
  if (redondos.length) M.unshift(['diana', `Muy cerca de un hito: ${redondos.map(x => `<b>${x.e.e}</b> a ${tSeg(x.gap)} de bajar de ${fmt(x.b).replace(/^0:/, '')}`).join('; ')}.`]);
  const stale = s.ev.filter(e => e.date && s.last && (Date.parse(s.last) - Date.parse(e.date)) / 864e5 > 120 && e.h.length > 1);
  if (stale.length) M.push(['historia', `Sin mejorar en más de 4 meses: ${stale.map(e => `<b>${e.e}</b> (desde ${dfmt(e.date)})`).join(', ')}.`]);
  return {F, M};
}

/* ── Próximos objetivos: lo más cercano que puede conseguir (con enlace a donde se explica).
   Cada uno: [icono o bandera, frase, % de la barra, pantalla del nadador (con ?parámetros)] ── */
function objetivos(s) {
  const O = [];
  if (s.cat === 'ALE') {
    const mn = minimasDe(s), pend = mn.rows.filter(r => r.bestp !== null && r.bestp > 0).sort((a, b) => a.bestp - b.bestp);
    if (pend[0]) O.push([FLAG_ES, `Mínima del Cto. de España en <b>${pend[0].ev}</b>: le faltan ${faltaH(pend[0].bestd)} (${pend[0].bestpl})`, Math.max(4, 100 - pend[0].bestp * 5), 'espana?ev=' + encodeURIComponent(pend[0].ev)]);
    if (mn.ok) O.push(['meta', `Ya tiene <b>${mn.ok}</b> mínima${mn.ok > 1 ? 's' : ''} del Cto. de España`, 100, 'espana']);
  }
  // mínimas del próximo Campeonato de Andalucía con tabla (circular FAN): la más cercana y las que ya tiene
  if (s.cat === 'ALE' && s.ev.length) { const hoyA = new Date().toISOString().slice(0, 10), cA = ctosDe(s, 'an').find(x => x.tabla === 'fan' && x.d2 >= hoyA), FA = cA && filasCto(s, cA);
    if (FA) { const pa = FA.rows.filter(r => r.nivel === null && r.pct !== null).sort((a, b) => a.pct - b.pct)[0];
      if (pa) O.push([FLAG_AN, `Mínima del Cto. de Andalucía en <b>${pa.ev}</b>: le faltan ${faltaH(pa.gap)} (${pa.pool.replace('m', ' m')}, mínima ${pa.objN})`, Math.max(4, 100 - pa.pct * 5), 'andalucia?ev=' + encodeURIComponent(pa.ev)]);
      if (FA.ok) O.push(['meta', `Ya tiene <b>${FA.ok}</b> mínima${FA.ok > 1 ? 's' : ''} del Cto. de Andalucía${FA.okA ? ` (${FA.okA} con la A)` : ''}`, 100, 'andalucia']); } }
  // rival a superar: el que va justo delante en Málaga (o en Andalucía si ya es el primero de Málaga) con menor diferencia
  let riv = null;
  ['ma', 'an'].some(lv => {
    s.ev.forEach(e => { const r = (e.rk.y || {})[lv], nb = ((e.nb.y || {})[lv]) || []; if (!r || r[0] === 1) return;
      const i = nb.findIndex(x => x[0] === s.n && x[6] === s.y), a = nb[i - 1]; if (!a) return;
      const d = marcaRk(e).cs - a[3]; if (!riv || d < riv.d) riv = {e, a, d, lv, pos: r[0]}; });
    return riv;
  });
  if (riv) O.push(['barras', `Mejorar en <b>${riv.e.e}</b> y ser ${riv.pos - 1}º de ${riv.lv === 'ma' ? 'Málaga' : 'Andalucía'}: ${faltaH(riv.d)}`, Math.max(4, 100 - riv.d / 10), 'ranking?rev=' + encodeURIComponent(riv.e.e)]);
  objetivosCtos(s).forEach(o => O.push(o));
  // mínimas de España que la familia ha fijado como objetivo en una prueba (se sigue durante la temporada)
  const op = objPriv(s.id);
  Object.keys(op).forEach(k => { const [ev, pl] = k.split('|'), me = minEspana(s, ev, pl), e = s.ev.find(x => x.e === ev); if (!me || me.cs !== op[k] || !e) return;
    const b = Math.min(...e.h.filter(x => !x[8] && x[2] === pl).map(x => x[1])); if (!isFinite(b)) return;
    O.push([FLAG_ES, b <= me.cs ? `Mínima de España fijada en <b>${ev}</b>: ¡conseguida con ${fmt(b)}!` : `Su mínima de España fijada en <b>${ev}</b> (${fmt(me.cs)}): le faltan ${faltaH(b - me.cs)}`, b <= me.cs ? 100 : Math.max(4, 100 - (b - me.cs) / me.cs * 500), 'objetivos']); });
  Object.keys(op).forEach(k => { const [ev, pl] = k.split('|'), ma = minAndalucia(s, ev, pl), e = s.ev.find(x => x.e === ev); if (!ma || ma.cs !== op[k] || !e) return;
    if (minEspana(s, ev, pl) && minEspana(s, ev, pl).cs === op[k]) return;
    const b = Math.min(...e.h.filter(x => !x[8] && x[2] === pl).map(x => x[1])); if (!isFinite(b)) return;
    O.push([FLAG_AN, b <= ma.cs ? `Mínima de Andalucía fijada en <b>${ev}</b>: ¡conseguida con ${fmt(b)}!` : `Su mínima de Andalucía fijada en <b>${ev}</b> (${fmt(ma.cs)}): le faltan ${faltaH(b - ma.cs)}`, b <= ma.cs ? 100 : Math.max(4, 100 - (b - ma.cs) / ma.cs * 500), 'objetivos']); });
  // top-10 de España más cercano
  let t10 = null;
  s.ev.forEach(e => { const r = (e.rk.y || {}).es; if (!r || r[0] <= 10) return;
    const L = DATA.lists[`${s.g}|${s.y}|${e.e}`]; const c = marcaRk(e).cs, d10 = L && L.es[9] ? c - L.es[9][3] : null;
    if (d10 !== null && (!t10 || d10 / c < t10.d / t10.cs)) t10 = {e, cs: c, d: d10, pos: r[0]}; });
  if (t10) O.push([FLAG_ES, `Entrar en el top-10 de España en <b>${t10.e.e}</b> (ahora ${t10.pos}º): ${faltaH(t10.d)}`, Math.max(4, 100 - t10.d / t10.cs * 1000), 'ranking?rev=' + encodeURIComponent(t10.e.e)]);
  // relevos
  const rd = relevosDe(s), tit = rd.filter(x => x.rol === 'T'), cerca = rd.filter(x => x.rol === 'F' && x.gap !== null && x.gap > 0).sort((a, b) => a.gap - b.gap);
  if (tit.length) O.push(['relevo', `Titular en ${[...new Set(tit.map(x => x.r.n))].map(n => `<b>${n}</b>`).join(', ')}`, 100, 'relevos']);
  if (cerca[0]) O.push(['relevo', `Entrar en el <b>${cerca[0].r.n}</b>: le faltan ${faltaH(cerca[0].gap)} en ${cerca[0].leg} (≈ 50 m)`, Math.max(4, 100 - cerca[0].gap / 10), 'relevos']);
  return O;
}
/* icono de línea por nombre, o la bandera tal cual (las banderas ya son <svg>) */
const icoDe = i => String(i).startsWith('<svg') ? i : ico(i);
const objHref = (s, dest) => { const [sub, q] = dest.split('?'); return fichaHref(s, sub) + (q ? '?' + q : ''); };

/* ── Insignias: logros conseguidos (en color) y los que le quedan (en gris). Cada una: [icono o bandera, nombre, cómo se consigue, conseguida] ── */
function insignias(s) {
  const pbs = s.ev.flatMap(e => { let b = {}; const n = []; [...e.h].filter(x => !x[8]).sort((a, c) => a[0] < c[0] ? -1 : 1)
    .forEach(x => { if (b[x[2]] !== undefined && x[1] < b[x[2]]) n.push(x[0]); if (b[x[2]] === undefined || x[1] < b[x[2]]) b[x[2]] = x[1]; }); return n; });
  const hace1 = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const est = new Set(s.ev.map(e => strokeOf(e.e)));
  const bajo = (d, cs) => s.ev.some(e => distOf(e.e) === d && e.cs < cs);
  const cto = (DATA.destacados || []).filter(x => x.id === s.id);
  const mn = s.cat === 'ALE' ? minimasDe(s).ok : 0;
  const rd = relevosDe(s);
  const ult = s.ev.flatMap(e => e.h).map(x => x[0]).sort().pop();
  const B = [
    ['copa', 'Podio en campeonato', 'Quedar entre los 3 primeros de su año en un Campeonato de Andalucía o de España', cto.some(x => x.pos <= 3)],
    ['meta', 'Top-10 en campeonato', 'Quedar entre los 10 primeros de su año en un Campeonato de Andalucía o de España', cto.length > 0],
    [FLAG_ES, 'Top-10 de España', 'Estar entre los 10 mejores de España de su año en el ranking de una prueba', s.ev.some(e => e.rk.y && e.rk.y.es && e.rk.y.es[0] <= 10)],
    ['medalla', 'Nº 1 de Málaga', 'Tener la mejor marca de Málaga de su año en una prueba', s.ev.some(e => e.rk.y && e.rk.y.ma && e.rk.y.ma[0] == 1)],
    ['diana', 'Mínima de España', 'Conseguir una mínima del Campeonato de España Alevín', mn > 0],
    ['relevo', 'Relevista', 'Ser titular en un relevo del club', rd.some(x => x.rol === 'T')],
    ['crono', 'Bajo 30 segundos', 'Nadar un 50 en menos de 30 segundos', bajo(50, 3000)],
    ['crono', 'Bajo el minuto', 'Nadar un 100 en menos de 1:00', bajo(100, 6000)],
    ['crono', 'Bajo 2:30', 'Nadar un 200 en menos de 2:30', bajo(200, 15000)],
    ['nadador', 'Los 4 estilos', 'Tener marca en libre, espalda, braza y mariposa', ['Libre', 'Espalda', 'Braza', 'Mariposa'].every(x => est.has(x))],
    ['tendencia', '10 mejoras en un año', 'Mejorar su marca personal 10 veces en los últimos 12 meses', pbs.filter(d => d >= hace1).length >= 10],
    ['carriles', 'Piscina olímpica', 'Nadar en piscina de 50 m', s.ev.some(e => e.h.some(x => x[2] === '50m'))],
    ['historia', 'En racha', 'Mejorar una marca personal en su última competición', !!ult && pbs.includes(ult)],
  ];
  return B;
}
function insigniasCard(s) {
  const B = insignias(s), ok = B.filter(b => b[3]), faltan = B.filter(b => !b[3]);
  const chip = ([i, t, d, on]) => `<button class="badge ${on ? 'on' : ''}" title="${esc(d)}" aria-haspopup="dialog"><span>${icoDe(i)}</span><small>${t}</small></button>`;
  return `<div class="card"><div class="h">${ico('medalla')}Insignias <span class="h-n">· ${ok.length} de ${B.length}</span></div>
    ${ok.length ? `<div class="badges">${ok.map(chip).join('')}</div>` : '<p class="small muted" style="margin:0">Todavía no tiene ninguna: aquí irán apareciendo.</p>'}
    ${faltan.length ? `<details class="dir-mas insig-faltan"><summary>Las ${faltan.length} que le faltan por conseguir</summary><div class="badges" style="margin-top:8px">${faltan.map(chip).join('')}</div></details>` : ''}
    <p class="tiny muted" style="margin-top:8px">Toca una insignia para ver qué es y cómo se consigue.</p></div>`;
}

/* ── contenido de las sub-pantallas (cada bloque va sobre una tarjeta: nunca texto suelto sobre el agua) ── */
const bloque = (icono, titulo, cuerpo, intro) => `<div class="card"><div class="h">${icoDe(icono)}${titulo}</div>${intro ? `<p class="small muted" style="margin-bottom:10px">${intro}</p>` : ''}${cuerpo}</div>`;
const notaConv = () => convNota();

/* Marcas (además de las pruebas): Perfil por estilo y distancia, Actividad por mes y todas sus competiciones */
function perfilActividadHTML(s) {
  const swims = []; s.ev.forEach(e => e.h.forEach(x => swims.push([x, e.e])));
  const comps = {}; swims.forEach(([x, ev]) => { const k = x[0] + '|' + x[3];
    (comps[k] = comps[k] || {d: x[0], c: x[3], l: x[4], n: 0, pb: 0, pod: 0, sw: []}); comps[k].n++; comps[k].sw.push([ev, x]); if (x[6] && x[6] <= 3) comps[k].pod++; });
  const esPb = new Set();     // marcas que fueron mejor marca personal (en su piscina) el día que se nadaron
  s.ev.forEach(e => { const bp = {}; [...e.h].sort((a, b) => a[0] < b[0] ? -1 : 1).forEach(x => {
    if (bp[x[2]] === undefined || x[1] < bp[x[2]]) { if (bp[x[2]] !== undefined) { comps[x[0] + '|' + x[3]].pb++; esPb.add(x); } bp[x[2]] = x[1]; } }); });
  const cl = Object.values(comps).sort((a, b) => a.d < b.d ? 1 : -1);
  const perfil = (fn, keys) => keys.map(k => { const es = s.ev.filter(e => fn(e.e) === k); return [k, es.length ? Math.round(es.reduce((a, e) => a + e.pts, 0) / es.length) : 0, es.length]; });
  const pSt = perfil(strokeOf, STROKES), pDi = perfil(ev => { const d = distOf(ev); return d <= 50 ? '50 m' : d <= 100 ? '100 m' : d <= 200 ? '200 m' : '400 m o más'; }, ['50 m', '100 m', '200 m', '400 m o más']);
  const mx = Math.max(...pSt.map(x => x[1]), ...pDi.map(x => x[1]), 1);
  const toBars = arr => barsHTML(arr.map(([k, v, n]) => [`${k} <span class="of">${n} pr.</span>`, v, n ? v : '—']), mx);
  const months = {}; swims.forEach(([x]) => { const m = x[0].slice(0, 7); months[m] = (months[m] || 0) + 1; });
  const mBars = Object.keys(months).sort().map(m => [`${MES[+m.slice(5, 7) - 1]} ${m.slice(2, 4)}`, months[m]]);
  const lista = cl.map(c => `<details class="comp"><summary><span class="comp-d">${dtag(c.d)}<div>${edadTag(c.d, s.y)}</div></span><span class="comp-n"><b>${esc(c.c)}</b><span class="tiny muted">${esc(c.l)}</span>
            <span class="tiny">${c.n} prueba${c.n > 1 ? 's' : ''}${c.pb ? ` · <span class="good">${c.pb} mejora${c.pb > 1 ? 's' : ''}</span>` : ''}${c.pod ? ` · ${ico('medalla')} ${c.pod} podio${c.pod > 1 ? 's' : ''}` : ''}</span></span></summary>
          <table class="rt">${c.sw.map(([ev, x]) => `<tr class="click" data-goto="${fichaHref(s, 'marcas')}?ev=${encodeURIComponent(ev)}">
            <td><b>${ev}</b> <span class="of">${x[2]}</span>${x[9] && x[9].length ? `<div class="tiny muted">también ${x[9].map(o => fmt(o[0])).join(', ')}</div>` : ''}${postaTag(x[11])}</td>
            <td class="num"><b>${esPb.has(x) ? '<span class="sun">★ </span>' : ''}${fmt(x[1])}</b></td>
            <td>${x[6] ? posB(x[6]) + `<span class="of">de ${x[7]}</span><div class="tiny muted">${puestoGrupo(s.g, s.y, s.cat, x[0])}</div>` : '<span class="muted">—</span>'}</td>
            <td class="num">${x[5] || '—'} <span class="of">pts</span></td></tr>`).join('')}</table>
          <p class="tiny muted" style="margin-top:4px">★ = mejor marca personal ese día · puesto entre los nacidos en ${s.y} · pulsa una prueba para ver su evolución.</p></details>`).join('');
  return bloque('barras', 'Perfil', `<div class="grid g2"><div><h3>Por estilo</h3>${toBars(pSt)}</div><div><h3>Por distancia</h3>${toBars(pDi)}</div></div>`,
      'Media de puntos World Aquatics de sus mejores marcas.') +
    bloque('historia', 'Actividad', `<h3>Pruebas nadadas por mes</h3>${barsHTML(mBars)}`) +
    bloque('carriles', `Competiciones <span class="h-n">· ${cl.length}</span>`, `<div style="max-height:520px;overflow-y:auto">${lista}</div>`, 'Pulsa una para ver sus pruebas.');
}

/* Evolución (además del historial): el análisis completo (sin el tope de 3 del resumen) */
const liAnalisis = arr => frasesCortas(arr, arr.length).map(([i, t]) => `<li><i class="ins-i">${icoDe(i)}</i>${t}</li>`).join('');
function analisisCompletoHTML(s) {
  const {F, M} = analisis(s);
  return '';   // «Puntos fuertes» y «A mejorar» son los de «Dónde destaca» y «Para seguir mejorando» del Resumen: una sola versión
}

/* y el análisis de varias temporadas, de historial.json */
function pintarAnalisis(s) {
  cargarHistorial().then(H => {
    const A = H.an[String(s.id)], host = document.getElementById('an-host'); if (!A || !host) return;
    const li = liAnalisis;
    const comp = A.comp || [];
    host.insertAdjacentHTML('beforeend', (comp.length ? bloque('balanza', 'Comparado con los demás', `<ul class="ins">${li(comp)}</ul>
        <p class="tiny muted" style="margin-top:8px">«Los demás» = todos los nadadores de España de su sexo y año con marca esa temporada, y sus compañeros del club de su sexo y año.</p>`) : ''));
  }).catch(() => {});
}

/* Pruebas: una fila por prueba; al pulsarla se despliega su evolución (todas sus marcas) ahí mismo */
/* Vista Completa: una fila por prueba con la marca, dónde y cuándo se hizo y sus tres puestos */
function marcasTablaCompleta(s, sk) {
  const fila = e => { const r = e.rk[sk] || {}, p = lv => r[lv] ? `${posB(r[lv][0])}<span class="of"> /${r[lv][1]}</span>` : '—';
    return `<tr class="click" data-fila="${esc(e.e)}" tabindex="0" role="button"><td>${franja(e.e)}<b>${esc(e.e)}</b>${e.posta ? `<div class="tiny muted">${postaRk(e)}</div>` : ''}</td><td class="num"><b>${fmt(e.cs)}</b>${e.posta ? `<div>${postaTag(e.posta)}</div>` : ''}</td><td>${esc(piscinaTxt(e.pool))}</td><td>${dfmt(e.date)}</td>
      <td class="num">${p('ma')}</td><td class="num">${p('an')}</td><td class="num">${p('es')}</td><td class="num">${e.pts}</td></tr>`; };
  return `<div class="card" style="margin-top:10px"><div class="tw"><table class="rt marcas-t"><tr><th>Prueba</th><th class="num">Marca</th><th>Piscina</th><th>Fecha</th><th class="num">Málaga</th><th class="num">Andalucía</th><th class="num">España</th><th class="num">Puntos${glos('pts')}</th></tr>
    ${[...s.ev].sort((a, b) => b.pts - a.pts).map(fila).join('')}</table></div>
    <p class="tiny muted" style="margin-top:6px">Su mejor marca real en cada prueba. Toca una fila para ver todas sus marcas, su evolución y sus tiempos por tramo.</p></div>`;
}
function tabPruebas(s, sk, p) {
  return `<div class="card"><p class="small muted">De su mejor a su peor prueba (puesto en España entre ${esc(scopeLbl(s, sk))}). <b>Pulsa una prueba</b> para ver su evolución, sus marcas y sus parciales.</p>
    <details class="ent-ajustes"><summary>Ajustes de comparación${glos('puesto')}</summary>
      <div class="bar-row">${segScope(s, sk)}</div><div class="bar-row" style="margin-bottom:0">${piscSeg()}</div></details></div>
    ${marcasTablaCompleta(s, sk)}<div data-otras></div>${notaConv()}${perfilActividadHTML(s)}`;
}

/* Sus carreras de competición con parciales en una prueba (parciales.json, desde la 26-27), en la piscina de la última:
   25 y 50 m no se mezclan. [{nom, corto, sp, paso, t, pool, kpis, alt}] en orden de fecha */
function parcCarreras(P, s, ev) {
  const dist = parseInt(ev, 10);
  let C = ((P.n || {})[String(s.id)] || []).filter(x => x[2] === ev).map(x => {
    const c = (P.c || {})[String(x[0])] || [], r = gParcCarrera(x[5], dist), gr = x[9] && gParcCarrera(x[9][1], dist);
    return r && {ev, comp: String(x[0]), nom: `${dfmt(x[1])} · ${c[0] || 'Competición'}`, corto: `${x[1].slice(8)}/${x[1].slice(5, 7)}`, sp: r.sp, paso: r.paso, t: x[4], pool: c[3],
      kpis: [x[8] ? ['Frente a su inscripción', gDif(x[4] - x[8]), `inscrito con ${fmt(x[8])}`, x[4] <= x[8] ? 'good' : 'bad'] : null,
        x[6] ? ['Puesto', `${x[6]}º`, x[7] ? `serie ${x[7]}` : ''] : null],
      alt: gr && gr.sp.length === r.sp.length ? {nom: `${x[9][2] === 'p' ? 'Ganador de la prueba' : 'Ganador de su serie'} (${x[9][0]}, ${fmt(x[9][1][x[9][1].length - 1])})`, sp: gr.sp} : null};
  }).filter(Boolean);
  if (C.length) C = C.filter(x => x.pool === C[C.length - 1].pool);
  return C;
}
function pintarParcFicha(app, s, ev, comp) {
  const host = app.querySelector('[data-parc-host]'); if (!host) return;
  cargarParciales().then(P => {
    if (!host.isConnected) return;
    const C = parcCarreras(P, s, ev);
    host.className = 'card'; host.style.margin = '0 0 12px';
    if (!C.length) {      // 50 m (o sin tiempos por tramo): no hay parciales, pero su carrera de la competición y la comparación con los demás sí se ven
      host.innerHTML = `<h3>${ico('crono')}Sus carreras en ${esc(ev)}</h3><p class="tiny muted" style="margin:2px 0 6px">${parseInt(ev, 10) <= 50 ? 'En 50 m no hay tiempos por tramo: se compara el tiempo final.' : 'Sin tiempos por tramo guardados.'}</p>`;
      carPintarFicha(host, s, ev);
      if (typeof carCompararFicha === 'function') carCompararFicha(host, s, ev, comp);
      if (comp) setTimeout(() => host.scrollIntoView({block: 'start'}), 600);
      return;
    }
    host.innerHTML = `<h3>${ico('crono')}Parciales de sus carreras <span class="muted small">· piscina de ${esc(C[0].pool || '')} · ${C.length} carrera${C.length > 1 ? 's' : ''}</span>${glos('parcial')}</h3>
      <div data-parc-panel></div><p class="tiny muted" style="margin-top:6px">Parciales publicados por la Federación Andaluza en sus competiciones (se guardan desde la temporada 26-27).</p>`;
    gParcPanel(host.querySelector('[data-parc-panel]'), C, {i0: comp ? C.findIndex(x => x.comp === String(comp)) : -1});
    carPintarFicha(host, s, ev);
    if (typeof carCompararFicha === 'function') carCompararFicha(host, s, ev, comp);
    if (comp) setTimeout(() => host.scrollIntoView({block: 'start'}), 200);      // llega desde una competición: directo a esa carrera
  });
}
/* Lleva la pantalla al principio de un bloque dejando libre lo que queda fijo arriba (cabecera y pestañas), una vez cerrada la ventana */
function alturaFija(el) {
  if (typeof soltarVuelta === 'function') soltarVuelta();
  const ir = () => {
    let off = 0; document.querySelectorAll('header, nav, div, section').forEach(e => { const st = getComputedStyle(e); if (st.position !== 'fixed' && st.position !== 'sticky') return;
      const r = e.getBoundingClientRect(); if (r.top <= 200 && r.bottom > 0 && r.bottom < window.innerHeight * 0.5 && r.width > window.innerWidth * 0.5) off = Math.max(off, r.bottom); });
    window.scrollTo({top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - off - 8), behavior: 'auto'});
  };
  requestAnimationFrame(() => requestAnimationFrame(() => { ir(); setTimeout(ir, 300); }));   // otra vez tras cerrarse la ventana (que devuelve el scroll de antes)
}

/* Resumen: elegir CUALQUIER carrera de la temporada (individual o relevo) y ver sus datos, gráfica y comparación. La última de cada prueba ya está arriba, en «Prueba a prueba» (panel.js): aquí se empieza por elegir */
function pintarUltimaCarrera(app, s) {
  const host = app.querySelector('#res-ult'); if (!host) return;
  Promise.all([cargarParciales(), typeof carListaCarreras === 'function' ? carListaCarreras(s) : Promise.resolve([]), typeof famCargarRelevos === 'function' ? famCargarRelevos(s) : Promise.resolve([])]).then(([P, R, REL]) => {
    const L = ((P.n || {})[String(s.id)] || []).filter(x => gParcCarrera(x[5], parseInt(x[2], 10)));
    const [dd, mm, yy] = String(DATA.fecha || '').split('/'), ini = `${Number(mm) >= 9 ? Number(yy) : Number(yy) - 1}-09-01`;
    // sin carreras guardadas (solo parciales antiguos): como antes, la última con parciales
    if (!R.length) {
      if (!host.isConnected || !L.length) return;
      const u = L.reduce((a, b) => b[1] >= a[1] ? b : a), C = parcCarreras(P, s, u[2]); if (!C.length) return;
      host.className = 'card';
      host.innerHTML = `<div class="h">${ico('crono')}Su última carrera <span class="h-n">· ${esc(u[2])} · ${dfmt(u[1])}</span>${glos('parcial')}</div><div data-parc-panel></div>`;
      gParcPanel(host.querySelector('[data-parc-panel]'), C); return;
    }
    // todas las carreras (individuales y relevos) del curso, la competición más reciente primero
    let items = [...R.map(o => ({t: 'i', c: o.c, q: o.q, yo: o.yo, num: o.q.p.num})), ...REL.map(o => ({t: 'r', c: o.c, rel: o.rel, num: o.rel.num}))];
    const deTemp = items.filter(o => o.c.fecha >= ini); if (deTemp.length) items = deTemp;
    items.sort((a, b) => String(b.c.fecha).localeCompare(String(a.c.fecha)) || b.num - a.num);
    if (!host.isConnected || !items.length) return;
    const lugarDeC = c => lugarDe(c.titulo, c.fecha, c.fecha) || (lugGenerico(c.lugar) ? '' : lugTitulo(c.lugar));
    const etq = o => o.t === 'i' ? `${o.q.p.nombre}${o.q.p.sexo === 'F' ? ' fem.' : o.q.p.sexo === 'M' ? ' masc.' : ''}` : `${o.rel.nombre} · relevo`;
    /* Pantalla para elegir: una tarjeta grande con las pruebas de la temporada agrupadas por competición (nombre, fecha y lugar) */
    const elegir = k => abrirVentana(() => {
      const box = document.querySelector('#modal .box'), grupos = [];
      items.forEach((o, j) => { let g = grupos.find(x => x.c.id === o.c.id); if (!g) grupos.push(g = {c: o.c, L: []}); g.L.push([o, j]); });
      box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
        <h1 style="font-size:1.2rem;font-weight:900">Sus carreras de la temporada</h1><p class="small muted" style="margin:2px 0 10px">Toca una carrera para ver sus datos, su gráfica y compararla.</p>
        ${grupos.map(g => `<div class="pk-comp"><b>${esc(String(g.c.titulo || 'Competición').replace(/\s*\(provisional\)/i, ''))}</b><small>${esc(dfmt(g.c.fecha))}${lugarDeC(g.c) ? ' · ' + esc(lugarDeC(g.c)) : ''}${g.c.piscina ? ' · piscina de ' + esc(piscinaTxt(g.c.piscina)) : ''}</small></div>
          <table class="rt">${g.L.slice().reverse().map(([o, j]) => {
            const eq = o.t === 'r' ? o.rel.equipos.find(e => (e[4] || []).some(r => String(r[2]) === String(s.id))) : null, t = o.t === 'i' ? o.yo.t : (eq ? eq[1] : 0), pu = o.t === 'i' ? o.yo.puesto : (eq ? eq[2] : 0);
            return `<tr class="click${j === k ? ' pk-on' : ''}" data-ult-k="${j}"><td><b>${esc(etq(o))}</b>${o.t === 'i' ? ` <span class="of">${esc(piscinaTxt(o.c.piscina || ''))}</span>` : ''}<div class="tiny muted">Prueba ${o.num}${o.t === 'r' ? ' · tu equipo' : ''}</div></td>
              <td class="num"><b class="t-nad">${fmt(t)}</b><div class="tiny muted">${pu ? pu + 'º' : ''}</div></td></tr>`; }).join('')}</table>`).join('')}`;
      box.querySelectorAll('[data-ult-k]').forEach(tr => tr.onclick = () => { closeEvo(); pinta(Number(tr.dataset.ultK)); alturaFija(host); });
      abrirModal();
    });
    const pinta = k => {
      const o = items[k], cab = `<div class="h">${ico('crono')}Carrera elegida <span class="h-n">· ${esc(o.t === 'i' ? o.q.p.nombre : o.rel.nombre + ' relevo')} · ${dfmt(o.c.fecha)}</span>${glos('parcial')}</div>
        <button type="button" class="btn ult-elegir" data-ult-elegir>Elegir otra carrera de la temporada (${items.length}) ›</button>
        <p class="tiny muted" style="margin:6px 0">${esc(o.c.titulo)}${lugarDeC(o.c) ? ' · ' + esc(lugarDeC(o.c)) : ''}</p>`;
      host.className = 'card'; host.onchange = null;
      if (o.t === 'r') {
        const r = famRelevoCarrera({c: o.c, rel: o.rel}, s), R2 = {c: o.c, rel: o.rel}; let ri = 0, rn = null;
        host.innerHTML = cab + (r ? `<div class="kpis" style="margin:8px 0">${[['Tiempo del equipo', r.t], ['Puesto', `${r.posClas}º de ${r.de}`], ['Su posta', (r.fila.c || '').replace('Su posta: ', '') || '—'], ['Su tramo', r.fila.a.replace('Relevo · tramo ', '')]].map(([l, v]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`).join('')}</div>` : '')
          + '<details class="dir-mas cc-det" data-rel-det><summary>Comparar con otros equipos ›</summary><div data-rel-in></div></details>';
        const rp = () => { host.querySelector('[data-rel-in]').innerHTML = relHTML(R2, s, 0, ri, rn); };
        rp();
        host.onchange = e => { if (e.target.matches('[data-rel-eq]')) { ri = Number(e.target.value); rn = null; rp(); } else if (e.target.matches('[data-rel-nad]')) { rn = Number(e.target.value); rp(); } };
      } else {
        const ev = o.q.p.nombre, C = parcCarreras(P, s, ev), i0 = C.findIndex(x => x.comp === String(o.c.id));
        host.innerHTML = cab + (i0 >= 0 ? '<div data-parc-panel></div>' : `<div class="kpis" style="margin:8px 0">${[['Tiempo', fmt(o.yo.t)], ['Puesto', o.yo.puesto ? o.yo.puesto + 'º' : '—'], ['Serie', o.yo.serie || '—'], ['Calle', o.yo.calle || '—']].map(([l, v]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`).join('')}</div><p class="tiny muted">Esta carrera no tiene parciales publicados (la federación solo los da en algunas pruebas).</p>`)
          + `<div class="car-acc"><button type="button" class="btn ghost" data-ult-ver>Ver la carrera completa: ${esc(ev)} · ${esc(dfmt(o.c.fecha))}</button></div>`;
        if (i0 >= 0) gParcPanel(host.querySelector('[data-parc-panel]'), C, {i0});
        host.querySelector('[data-ult-ver]').onclick = () => carAbrirCarrera(o, s);
        if (typeof carCompararFicha === 'function') carCompararFicha(host, s, ev, String(o.c.id), true);   // plegado: se abre al pulsarlo
      }
      host.querySelector('[data-ult-elegir]').onclick = () => elegir(k);
    };
    host.className = 'card';
    host.innerHTML = `<div class="h">${ico('crono')}Todas sus carreras y relevos</div><p class="tiny muted" style="margin:0 0 6px">Elige una para ver sus parciales y compararla.</p><button type="button" class="btn ult-elegir" data-ult-elegir>Elegir una carrera de la temporada (${items.length}) ›</button>`;
    host.querySelector('[data-ult-elegir]').onclick = () => elegir(-1);
  });
}

/* Resumen: su evolución en una prueba (cambia con las pastillas) y su objetivo privado en ella */
/* Mínima del Cto. de España (próximo con tabla) para una prueba y piscina; si solo hay en la otra piscina, se convierte */
function minEspana(s, ev, pool) {
  if (s.cat === 'ALE') {   // Alevín: tabla propia de la RFEN por edad
    const age = s.cy === 1 ? 12 : 13, g = MINIMAS[pool] && MINIMAS[pool][s.g], v = g && g[ev] && g[ev][age];
    if (v) return {cs: v, c: {nombre: 'Campeonato de España Alevín'}};
    const otra = pool === '25m' ? '50m' : '25m', y = MINIMAS[otra] && MINIMAS[otra][s.g] && (MINIMAS[otra][s.g][ev] || {})[age];
    const z = y ? conv(y, otra, pool, s.g, ev) : null; return z === null || !y ? null : {cs: Math.round(z), c: {nombre: 'Campeonato de España Alevín'}};
  }
  const hoy = new Date().toISOString().slice(0, 10), c = ctosDe(s, 'es').find(x => x.tabla && x.d2 >= hoy); if (!c) return null;
  const m = (minimasCto(s, c) || {})[ev]; if (!m) return null;
  const v = pl => m[pl] ? (m[pl].A != null ? m[pl].A : m[pl].B) : null;
  let x = v(pool); if (x != null) return {cs: x, c};
  const otra = pool === '25m' ? '50m' : '25m', y = v(otra); if (y == null) return null;
  const z = conv(y, otra, pool, s.g, ev); return z === null ? null : {cs: Math.round(z), c};
}
/* Mínima del próximo Campeonato de Andalucía con tabla (circular FAN): la más fácil (B; la A si no hay B, p. ej. Júnior). null si no usa mínimas (por ranking) */
function minAndalucia(s, ev, pool) {
  const hoy = new Date().toISOString().slice(0, 10), c = ctosDe(s, 'an').find(x => x.tabla === 'fan' && x.d2 >= hoy); if (!c) return null;
  const m = (minimasCto(s, c) || {})[ev]; if (!m) return null;
  const nv = pl => m[pl] ? (m[pl].B != null ? 'B' : m[pl].A != null ? 'A' : null) : null, v = pl => nv(pl) ? m[pl][nv(pl)] : null;
  const x = v(pool); if (x != null) return {cs: x, c, nivel: nv(pool)};
  const otra = pool === '25m' ? '50m' : '25m', y = v(otra); if (y == null) return null;
  const z = conv(y, otra, pool, s.g, ev); return z === null ? null : {cs: Math.round(z), c, nivel: nv(otra)};
}
function resEvoHTML(s, evName) {
  const e = s.ev.find(x => x.e === evName) || s.ev[0], to = piscDestino(), solo = piscSolo(), pool = to || solo;
  const rows = (to ? e.h.filter(x => !x[8]).map(x => { const c = conv(x[1], x[2], to, s.g, e.e); return c === null ? null :
      [x[0], c, to, x[3], x[4] + (x[2] !== to ? ` · original ${fmt(x[1])} en ${x[2]}` : ''), x[5], x[6], x[7], x[8], x[9], x[2] !== to ? [x[1], x[2]] : null, x[11]]; }).filter(Boolean)
    : e.h.filter(x => x[2] === solo && !x[8])).sort((a, b) => a[0] < b[0] ? -1 : 1);
  const obj = objPriv(s.id)[e.e + '|' + pool] || null, best = rows.length ? Math.min(...rows.map(x => x[1])) : null;
  const me = minEspana(s, e.e, pool), esMin = me && obj === me.cs, ma = minAndalucia(s, e.e, pool), esAn = !esMin && ma && obj === ma.cs, nom = esMin ? 'la mínima de España' : esAn ? 'la mínima de Andalucía' : 'su objetivo';
  // una mínima solo está conseguida con una marca real en su piscina, nunca con un tiempo calculado
  const min = esMin ? minEspana : esAn ? minAndalucia : null, hecha = min && rows.map(x => Array.isArray(x[10]) ? x[10] : [x[1], x[2]]).filter(([c, p]) => { const m = min(s, e.e, p); return m && c <= m.cs; }).sort((a, b) => a[0] - b[0])[0];
  const calc = best !== null && Array.isArray(rows.find(x => x[1] === best)[10]) ? '≈ ' : '';
  const est = !obj ? '' : hecha ? `<b class="good">${esMin ? 'Mínima de España conseguida' : 'Mínima de Andalucía conseguida'}</b> con ${fmt(hecha[0])} en ${hecha[1].replace('m', ' m')}.` : min && best !== null && best <= obj ? `Su mejor tiempo calculado (≈ ${fmt(best)}) ya baja de ${nom}, pero solo cuenta la marca real y todavía no la tiene.` : best === null ? 'Aún sin marcas en esta piscina para comparar con su objetivo.' : best <= obj ? `<b class="good">Objetivo conseguido</b> con ${calc}${fmt(best)}.` : `Le faltan ${faltaH(best - obj)} para ${nom} de ${fmt(obj)}.`;
  return `<p class="tiny muted" style="margin:0 0 4px">${esc(e.e)} · ${to ? `todas las marcas, convertidas a 25 m` : `solo piscina de ${solo.replace('m', ' m')}`}</p>${rows.length ? evoKpis(rows) : `<p class="empty">Sin marcas en piscina de ${(solo || '').replace('m', ' m')} en esta prueba.</p>`}
    ${rows.length > 1 ? evoChart(rows, s, pool === '25m' ? entrenosDe(s, e.e) : null, obj) : rows.length ? '<p class="empty">Con dos marcas en esta prueba se verá su evolución.</p>' : ''}
    <div class="obj-est" aria-live="polite">${est}</div>
    <div class="obj-f"><label class="tiny muted" for="res-obj">${ico('diana')} Mi objetivo</label><input id="res-obj" inputmode="text" enterkeyhint="done" autocomplete="off" placeholder="${best ? fmt(Math.max(1, best - 100)) : '1:05.00'}" value="${obj ? fmt(obj) : ''}">
      <button type="button" class="chip" data-obj-set>${obj ? 'Cambiar' : 'Fijar'}</button>${obj ? '<button type="button" class="chip" data-obj-del>Quitar</button>' : ''}${me && !esMin ? `<button type="button" class="chip" data-obj-min="${me.cs}" title="Mínima del ${esc(me.c.nombre)}">Fijar mínima de España (${fmt(me.cs)}${minEspana(s, e.e, '25m') && minEspana(s, e.e, '50m') ? ' · 25 y 50 m' : ''})</button>` : ''}${ma && !esAn ? `<button type="button" class="chip" data-obj-minan title="Mínima ${ma.nivel} del ${esc(ma.c.nombre)}">Fijar mínima de Andalucía ${ma.nivel} (${fmt(ma.cs)}${minAndalucia(s, e.e, '25m') && minAndalucia(s, e.e, '50m') ? ' · 25 y 50 m' : ''})</button>` : ''}</div>
    <p class="tiny muted" style="margin-top:4px">El objetivo es privado: se guarda solo en este dispositivo${to ? ' (en su equivalente en 25 m)' : ''}.</p>`;
}
function bindResEvo(app, s) {
  const card = app.querySelector('#res-evo'), c = app.querySelector('#res-evo-c'); if (!card || !c) return;
  let ev = (card.querySelector('.chip.on') || {dataset: {}}).dataset.v || s.ev[0].e;
  const pinta = () => { c.innerHTML = resEvoHTML(s, ev); };
  c.addEventListener('click', e => {
    const b = e.target.closest('[data-obj-set],[data-obj-del],[data-obj-min],[data-obj-minan]'); if (!b) return;
    const x = s.ev.find(y => y.e === ev) || s.ev[0], pl = piscDestino() || piscSolo();
    if (b.hasAttribute('data-obj-minan')) { ['25m', '50m'].forEach(p2 => { const m2 = minAndalucia(s, x.e, p2); if (m2) objFijar(s.id, x.e, p2, m2.cs); }); pinta(); return; }
    if (b.hasAttribute('data-obj-min')) { ['25m', '50m'].forEach(p2 => { const m2 = minEspana(s, x.e, p2); if (m2) objFijar(s.id, x.e, p2, m2.cs); }); pinta(); return; }   // vale para las dos piscinas, cada una con su mínima
    if (b.hasAttribute('data-obj-del')) { objFijar(s.id, x.e, pl, 0); pinta(); return; }
    const v = parseCs(c.querySelector('#res-obj').value);
    if (v == null || v < 1000) { c.querySelector('.obj-est').textContent = 'Escribe un tiempo como 2:50.00 o 38.50'; return; }
    objFijar(s.id, x.e, pl, v); pinta();
  });
  onChips(card.querySelector('[data-chips="evr"]') ? card : c, 'evr', v => { ev = v; card.querySelectorAll('[data-chips="evr"] .chip').forEach(b => b.classList.toggle('on', b.dataset.v === v)); pinta(); });
}
/* Familia: un botón por cada hijo que se sigue en este dispositivo, con su última marca; cambiar de hijo recarga su pantalla */
function familiaHTML(s) {
  if (!ESTRELLA_ELEGIBLE || !s.benicio) return '';
  const ids = familiaIds();
  const chip = id => { const x = SW[id]; if (!x) return ''; const on = String(x.id) === String(s.id);
    return `<button type="button" class="${on ? 'on' : ''}" data-fam="${esc(id)}"${on ? ' aria-current="true"' : ''}><b>${esc(String(x.n).split(' ')[0])}</b><small>${x.last ? 'última marca ' + dfmt(x.last).slice(0, 5) : 'sin marcas'}</small><span class="fam-x" role="button" tabindex="0" data-fam-x="${esc(id)}" aria-label="Quitar a ${esc(String(x.n).split(' ')[0])}" title="Quitar de Mi nadador">✕</span></button>`; };
  return `<div class="fam" aria-label="Mi familia">${ids.map(chip).join('')}<a class="mas-hijo" href="#elegir">+ Añadir otro hijo o hija</a></div>`;
}
/* y el análisis de varias temporadas de «Para seguir mejorando» (historial.json) */
/* Resumen: «Campeonato de Andalucía»: su puesto y si entra (por ranking, Alevín) o cuántas mínimas tiene (campeonatos con mínimas) */
function pintarAndaluciaResumen(app, s) {
  const host = app.querySelector('#res-an'); if (!host || !s.ev.length) return;
  const hoy = new Date().toISOString().slice(0, 10), cMin = ctosDe(s, 'an').find(x => x.tabla === 'fan' && x.d2 >= hoy), enlace = fichaHref(s, 'andalucia');
  const filaMin = () => { const F = cMin && filasCto(s, cMin); if (!F) return '';
    const con = F.rows.filter(r => r.nivel !== null).sort((a, b) => a.nivel < b.nivel ? -1 : 1), cerca = F.rows.filter(r => r.nivel === null && r.pct !== null).sort((a, b) => a.pct - b.pct)[0];
    const lk = (r, x) => `<a href="${fichaHref(s, 'andalucia')}?ev=${encodeURIComponent(r.ev)}">${esc(r.ev)}${x}</a>`;
    return `<a class="fila" href="${enlace}">${ico('diana')}<span><b>${F.ok}/${F.rows.length}</b> mínimas para el ${esc(cMin.nombre)}${F.okA ? ` · ${F.okA} con la A` : ''}<span class="tiny muted" style="display:block">Marcas válidas desde el ${dfmt(cMin.desde)}${F.ok ? '' : ' · todavía ninguna'}</span></span><span class="dcha">›</span></a>`
      + (con.length ? `<p class="an-linea"><b>Con mínima:</b> ${con.map(r => lk(r, ' (' + r.nivel + ')')).join(', ')}</p>` : '')
      + (cerca ? `<p class="an-linea"><b>Más cerca:</b> ${lk(cerca, ' (le faltan ' + tSeg(cerca.gap) + ')')}</p>` : ''); };
  const pinta = filas => { const h = filas.filter(Boolean).join(''); if (h && host.isConnected) host.innerHTML = `<div class="card"><div class="h">${FLAG_AN}Campeonato de Andalucía</div><div class="lista">${h}</div></div>`; };
  const soloMin = filaMin();
  if (s.cat !== 'ALE') { pinta([soloMin]); return; }
  cargarHistorial().then(async H => {
    const filas = [];
    for (const C of Object.values(H.clasif || {})) { const A = C.amb[`${s.g}|${s.y}`]; if (!A) continue;
      const FAN = await marcasFanClasif(s, C.pruebas, C.desde, C.hasta), {me, prov, falta, dentro, casi} = clasifMe(C, A, FAN, s);
      const sinM = me ? C.pruebas.filter((e, i) => !me.ev[i]) : [], provP = C.pruebas.filter((e, i) => prov[i]);
      filas.push(!me ? `<a class="fila" href="${enlace}">${ico('diana')}<span><b>${esc(C.nombre)}</b><span class="tiny muted" style="display:block">Todavía sin marcas válidas en estas pruebas (${clasifPlazo(C)})</span></span><span class="dcha">›</span></a>`
        : `<a class="fila" href="${enlace}">${ico('diana')}<span><b>${esc(C.nombre)}</b>: ${me.prov ? 'puesto por recalcular (sus marcas nuevas de la FAN aún no están en la RFEN)' : `<b>${me.pos}º de ${A.n}</b> andaluces nacidos en ${s.y}`} · <b class="${dentro ? 'good' : casi ? 'sun' : 'bad'}">${dentro ? '✓ Dentro' : casi ? 'Le falta nadar ' + sinM.map(esc).join(', ') : 'Fuera'}</b>
          <span class="tiny muted" style="display:block">Corte: ${C.corte}º${A.corte !== null ? ` (${A.corte} pts)` : ''} · ${dentro || casi ? (A.corte !== null && !me.prov ? `margen ${me.pts - A.corte} pts` : 'entra por puntos') : `le faltan ${falta} pts`} · ${me.pts} pts</span></span><span class="dcha">›</span></a>`
        + (provP.length ? `<p class="an-linea"><b>Marca provisional de la FAN:</b> ${provP.map(esc).join(', ')}</p>` : '')
        + (sinM.length ? `<p class="an-linea"><b>Sin marca válida (suma 0 puntos):</b> ${sinM.map(esc).join(', ')}</p>` : '')); }
    filas.push(soloMin); pinta(filas);
  }).catch(() => pinta([soloMin]));
}
function pintarAnalisisResumen(app, s) {
  if (!app.querySelector('#res-malo')) return;
  cargarHistorial().then(H => { const A = H.an[String(s.id)], l = app.querySelector('#res-malo');
    if (A && l && (A.malo || []).length) l.insertAdjacentHTML('beforeend', filasFrase(frasesCortas(A.malo, 2))); }).catch(() => {});
}

/* Ranking: dónde está hoy (rivales por delante y por detrás) y, debajo, su puesto semana a semana */
function tabRankingFicha(s, sk, ev) {
  const e = s.ev.find(x => x.e === ev) || s.ev[0];
  if (!e) return '<p class="empty">Sin marcas.</p>';
  const txt = LV.map(([lv, lbl]) => { const r = e.rk[sk] && e.rk[sk][lv]; if (!r) return '';
    const nb = e.nb[sk][lv], i = nb.findIndex(x => x[0] === s.n && x[6] === s.y), a = nb[i - 1], b = nb[i + 1];
    return `<li class="click" ${rkfAttr(s, e.e, lv, sk)}><i class="ins-i">${nivelHTML(lv)}</i><b class="lv-${lv}">${lbl}</b>: <b class="sun">${r[0]}º de ${r[1]} ›</b>${r[0] == 1
      ? (b ? ` · le sigue ${esc(b[0])} (${club(b[1])}) a ${tSeg(b[3] - marcaRk(e).cs)}` : '')
      : ` · a ${tSeg(r[2])} del líder · delante: ${esc(a[0])} (${club(a[1])}) a ${tSeg(marcaRk(e).cs - a[3])}`}</li>`; }).join('');
  return `<div class="card"><div class="bar-row"><p class="small muted">Comparando con: <b>${scopeLbl(s, sk)}</b></p>${segScope(s, sk)}</div>
    ${pruebaSel('rev', s.ev.map(x => x.e), e.e, Object.fromEntries(s.ev.map(x => [x.e, x.rk[sk] && x.rk[sk].es ? x.rk[sk].es[0] + 'º' : ''])))}</div>
    ${bloque('diana', `Su puesto en ${e.e} <span class="h-n">${(marcaRk(e) || e).pool} · ${fmt((marcaRk(e) || e).cs)}</span>`, `<ul class="ins">${txt}</ul>${e.posta ? `<p class="small" style="margin-top:8px">${postaTag(e.posta)} Su mejor marca es ${fmt(e.cs)} (${e.pool.replace('m', ' m')}), abriendo un relevo. ${e.ri ? 'Es oficial, pero los rankings solo cuentan marcas individuales.' : 'Es oficial, pero sin una marca individual no sale en los rankings.'}</p>` : ''}<p class="tiny muted" style="margin-top:8px">Cuenta la mejor marca de cada nadador entre la temporada pasada y esta. El puesto <b>solo de esta temporada</b> está más abajo, semana a semana, y en su resumen.</p>`)}
    <details class="card rel-det"><summary>${ico('meta')}Ver los 10 primeros de Málaga, Andalucía y España</summary>
      <div class="grid g3" style="margin-top:10px">${LV.map(([lv, l]) => rivalLista(s, e, sk, lv, l)).join('')}</div></details>
    ${bloque('tendencia', `Su puesto semana a semana <span class="h-n">entre ${sk === 'c' && s.cat ? esc(s.catl) + ' completa' : 'los nacidos en ' + s.y}</span>`, '<div id="hist-host"><p class="empty">Cargando el ranking semanal…</p></div>')}`;
}

/* Sus relevos: los de su categoría en los que es titular (primero, destacados) y, en el resto, lo que le falta para entrar */
/* Aviso en el resumen: los equipos de relevos en los que entraría, con los mismos equipos que la página de relevos.
   insc = con su mejor marca de 14 meses (la que vale para inscribir) · hoy = solo con las marcas de esta temporada. Si no está en ninguno, nada. */
function enRelevos(s) {
  const c = REL.cats.find(x => x.key === s.cat), yo = relPrincipal(s).id, hoy = [], insc = []; if (!c) return {hoy, insc};
  c.rel.filter(r => r.of && (r.g === 'X' || r.g === s.g)).forEach(r => {
    const en = m => { const P = relCalc(c, r, 'mix', m); return P.tot ? P.eq.find(x => x[0] === yo) : null; }, a = en('14m'), b = a || en('act');
    if (a) insc.push({r, x: a}); else if (b) hoy.push({r, x: b}); });
  return {hoy, insc};
}
function enRelevosHTML(s) {
  const {hoy, insc} = enRelevos(s); if (!hoy.length && !insc.length) return '';
  const cuantos = L => L.length === 1 ? 'el equipo de un relevo' : `los equipos de ${L.length} relevos`;
  const chips = (L, m) => `<div>${L.map(({r, x}) => `<a href="#club/${s.cat}/relevos?pl=mix&lv=an&m=${m}&r=${relId(r)}"><b>${esc(r.n)}</b><small>nadaría ${r.tipo === 'E' ? strokeOf(x[2]).toLowerCase() : esc(x[2].split(' ')[0]) + ' m'}</small></a>`).join('')}</div>`;
  return `<div class="en-rel">${insc.length ? `<p>${ico('relevo')}<span><b>Entraría en ${cuantos(insc)}</b> de ${esc(s.catl)}<small>Con su mejor marca de los últimos 14 meses, la que vale para inscribir el relevo.</small></span></p>${chips(insc, '14m')}` : ''}
    ${hoy.length ? `<p>${insc.length ? '' : ico('relevo')}<span><b>${insc.length ? 'Y en' : 'Entraría en'} ${cuantos(hoy)}</b>${insc.length ? '' : ' de ' + esc(s.catl)} si contaran solo las marcas de ahora<small>Con la mejor marca de 14 meses, la que vale para inscribir, iría ${s.g === 'F' ? 'otra compañera' : 'otro compañero'}.</small></span></p>${chips(hoy, 'act')}` : ''}</div>`;
}
function subRelevos(s) {
  const c = REL.cats.find(x => x.key === s.cat);
  if (!c) return '';
  const orden = {T: 0, I: 1, F: 2};
  const rd = relevosDe(s).sort((a, b) => orden[a.rol] - orden[b.rol] || (a.gap ?? 0) - (b.gap ?? 0));
  const fila = x => {
    const o = relOrig(x), marca = `<b>${fmt(o.cs)}</b> <span class="of">${o.pl}</span>`;
    const estado = x.rol === 'T' ? `<span class="good"><b>Titular</b></span> · ${x.r.tipo === 'E' ? 'posta de ' + strokeOf(x.leg).toLowerCase() : x.leg} · ${marca}`
      : x.rol === 'I' ? `En el equipo (${x.leg} · ${marca}), pero <span class="bad">faltan relevistas</span>`
      : x.need === null ? `Sin marca en ${x.leg}: <span class="good">con cualquier marca entraría</span> (al equipo le faltan relevistas)`
      : x.gap !== null && x.gap <= 0 ? `<span class="good">Entraría</span> (${x.leg})`
      : `${x.cs ? `Su ${x.leg}: ${marca} · ` : `Sin marca en ${x.leg} · `}necesita <b>≈ ${fmt(x.need)}</b> <span class="of">en 50 m</span>${x.gap !== null ? ` · le faltan ${faltaH(x.gap)}` : ''}`;
    return `<a class="fila ${x.rol === 'T' ? 'tit' : ''}" href="#club/${s.cat}/relevos?pl=mix&lv=an&r=${relId(x.r)}">${ico('relevo')}
      <span><b>${x.r.n}</b><span class="rel-e">${estado}</span></span>
      <span class="dcha">${x.P.tot ? `≈ ${fmt(x.P.tot)}<small class="of">${x.P.lv.an.pos ? x.P.lv.an.pos + 'º de Andalucía' : '50 m'}</small>` : '<small class="of">incompleto</small>'}</span></a>`;
  };
  const intro = `Quién nadaría cada relevo, con la mejor marca de cada uno en los últimos 14 meses (la que vale para inscribir) y las piscinas de 25 y 50 m juntas. <a class="sun" href="#club/${s.cat}/relevos">Ver todos los relevos de ${esc(s.catl)} ›</a>`;
  return bloque('relevo', `Relevos de ${esc(s.catl)}`,
    rd.length ? `<div class="lista">${rd.map(fila).join('')}</div><p class="tiny muted" style="margin-top:8px">Pulsa un relevo para ver el equipo completo, sus marcas y quién más puede entrar.</p>`
      : `<p class="vacio">Ahora mismo ${nombreCorto(s)} no está entre los candidatos de los relevos de ${esc(s.catl)} (le falta marca en las pruebas de relevos o hay compañeros más rápidos).</p>`, intro) + notaConv();
}

/* En el club: por prueba, su puesto hoy entre los del CNA de su sexo y año y dónde quedaría su mejor marca a la misma edad.
   25 y 50 m juntas, como en Relevos: se compara el equivalente en 50 m y se enseña la marca real con su piscina. */
const enOtra = (m, g, ev) => { const o = m.pool === '50m' ? '25m' : '50m', c = conv(m.cs, m.pool, o, g, ev);
  return c === null ? '' : `≈ ${fmt(c)} en ${o.replace('m', ' m')}`; };
function subClub(s) {
  const filas = s.ev.map(e => { const t = textoClub(e, s), m = mejorClub(s, e) || {cs: e.cs, pool: e.pool};
    return `<a class="fila club-e" href="${clubHref(s, e)}">${franja(e.e)}<span><b>${e.e}</b><b class="club-t">${fmt(m.cs)}</b> <span class="of">${m.pool}</span>
      ${t.hoy || t.hi ? `${t.hoy ? `<span class="rel-e">${t.hoy}</span>` : ''}${t.hi ? `<span class="rel-e">${t.hi}</span>` : ''}` : '<span class="rel-e muted">Sin datos del club para esta prueba</span>'}</span><span class="dcha">›</span></a>`; }).join('');
  return bloque('grupo', 'Su puesto entre los del CNA', `<div class="lista">${filas}</div>
    <p class="tiny muted" style="margin-top:8px">Pulsa una prueba para ver el ranking del club completo · histórico desde la temporada 13-14 · piscinas de 25 y 50 m juntas</p>`,
    `Cómo está ${nombreCorto(s)} entre los nadadores del CNA de su mismo sexo.`) + convNota();
}

const clubHref = (s, e) => `${fichaHref(s, 'club')}?ev=${encodeURIComponent(e.e)}`;

/* Detalle de una fila de «En el club»: el ranking interno del CNA en esa prueba, hoy (su año) e histórico (su edad) */
function subClubDetalle(s, p) {
  const e = s.ev.find(x => x.e === p.ev);
  if (!e) return subClub(s);
  const nac = s.g === 'F' ? 'nacidas' : 'nacidos', t = textoClub(e, s), yo = mejorClub(s, e) || {c50: e.cs, cs: e.cs, pool: e.pool};
  const fila = (x, sub) => rkFila({
    pos: posB(x.pos), nom: esc(x.n), sub, marca: fmt(x.cs), pool: x.pool,
    cls: x.yo ? 'me yo' + (s.benicio ? ' mio' : '') : '',
    det: [['Equivale', enOtra(x, s.g, e.e) || '—'],
      ...(x.yo ? [] : [[`${nombreCorto(s)}, frente a él o ella`, `${difH(yo.c50 - x.c50)} <span class="of">en 50 m</span>`]])],
    acc: !x.yo && SW[x.pid] ? [['Ver ficha', `href="${fichaHref(SW[x.pid])}"`]] : [],
  });
  const hoy = rankingClubHoy(s, e.e), hi = rankingClubHist(s, e);
  const actual = s.g === 'F' ? 'Nadadora actual' : 'Nadador actual';
  // listas largas: los 10 primeros y los que tiene alrededor; el resto, con «Ver los N»
  const listaCorta = (filas, f) => {
    const i = filas.findIndex(x => x.yo);
    if (filas.length <= 15) return rkLista(filas.map(f));
    const corta = filas.slice(0, 10).map(f);
    if (i >= 10) corta.push(rkSep(), ...filas.slice(Math.max(10, i - 2), i + 3).map(f));
    return `<div data-rk-corto>${rkLista(corta)}</div><div data-rk-todo hidden>${rkLista(filas.map(f))}</div>
      <button type="button" class="btn ghost" style="margin-top:8px" data-ver-todo>Ver los ${filas.length}</button>`;
  };
  return `<div class="card"><div class="h">${franja(e.e)}${e.e} <span class="h-n">· 25 y 50 m juntas</span></div>
      <p class="small muted" style="margin:0">Su mejor marca: <b class="club-t" style="margin:0">${fmt(yo.cs)}</b> en ${yo.pool.replace('m', ' m')} <span class="of">${enOtra(yo, s.g, e.e)}</span></p></div>
    ${bloque('grupo', `Hoy · CNA ${nac} en ${s.y}`, rkLista(hoy.map(x => fila(x, ''))), t.hoy ? `${nombreCorto(s)} es ${t.hoy}.` : '')}
    ${hi ? bloque('historia', `Histórico · CNA a los ${hi.edad} años`, listaCorta(hi.filas, x => fila(x, x.actual ? actual : '')),
      `La mejor marca de cada ${s.g === 'F' ? 'nadadora' : 'nadador'} del club a los ${hi.edad} años, desde la temporada 13-14. ${t.hi ? `La de ${nombreCorto(s)} es la ${t.hi}.` : ''}`)
      : '<div class="card vacio">Todavía no hay histórico del club para esta prueba a su edad.</div>'}
    ${convNota(s.g, e.e, yo.pool === '50m' ? yo.cs : null)}`;
}

function segScope(s, sk) {
  if (!s.cat) return '';
  return `<div class="seg" data-sk><button data-v="y" class="${sk === 'y' ? 'on' : ''}">Nacidos en ${s.y}</button><button data-v="c" class="${sk === 'c' ? 'on' : ''}">${esc(s.catl)} completa</button></div>`;
}

/* competición de una marca de un nadador del club (para abrirla desde una línea de ranking) */
const compDe = (o, ev, cs, pool) => { const e = o.ev.find(y => y.e === ev), x = e && e.h.find(y => y[1] === cs && (!pool || y[2] === pool)); return x ? x[3] : ''; };

/* Ventana con el ranking de una prueba en un nivel (lo que resume la ficha: «8º de España»): los 10 primeros y los que tiene
   alrededor. Cada línea se despliega; en la suya y en las de sus compañeros, «Ver competición» abre esa competición. */
function abrirRankingFicha(s, evName, lv, sk = 'y') {
  const e = s.ev.find(x => x.e === evName); if (!e) return;
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.2rem;font-weight:900">Ranking de ${NIVEL_NOM[lv]}</h1>
      <p class="muted small" style="margin:2px 0 10px">${franja(e.e)}<b>${e.e}</b> · ${scopeLbl(s, sk)} · ${esc(s.n)}: <b>${fmt((marcaRk(e) || e).cs)}</b> <span class="of">${(marcaRk(e) || e).pool}</span></p>
      ${rivalLista(s, e, sk, lv, `${nivelHTML(lv)} ${NIVEL_NOM[lv]}`)}
      <p class="tiny muted" style="margin-top:8px">Pulsa una línea para ver la fecha y la diferencia (verde y con −, va más rápido; naranja y con +, más lento). En la de ${nombreCorto(s)} y en las de sus compañeros del club, «Ver competición» abre la competición en la que se hizo esa marca.</p>
      <p style="margin-top:10px"><a class="btn ghost" href="#rankings?g=${s.g}&sc=${sk === 'y' ? s.y : s.cat}&ev=${encodeURIComponent(e.e)}&lv=${lv}">Ver el ranking completo ›</a></p>`;
    abrirModal(); rkBind(box);
  });
}

function rivalLista(s, e, sk, lv, lbl) {
  const L = DATA.lists[scopeKey(s, sk) + '|' + e.e], r = e.rk[sk] && e.rk[sk][lv];
  if (!L || !r) return `<div class="card"><h3 class="lv-${lv}">${lbl}</h3><p class="muted small">No aplica.</p></div>`;
  const isMe = x => x[0] === s.n && x[6] === s.y;
  const mr = marcaRk(e), row = x => { const d = x[3] - mr.cs, me = isMe(x), cs = SW[String(x[10])];
    return rkFila({
      pos: posB(x[5]), nom: esc(x[0]), sub: `${club(x[1])} · ${x[6]}`, marca: fmt(x[3]),
      cls: me ? 'me yo' + (s.benicio ? ' mio' : '') : x[7] ? 'me' : '',
      det: [['Fecha', dtag(x[8])], ...(me ? [] : [[`${nombreCorto(s)}, frente a él o ella`, difH(-d)]])],
      acc: me ? [['Ver competición', cmpAttr(s, mr.date, mr.comp, e.e)]]
        : x[7] && cs ? [['Ver competición', cmpAttr(cs, x[8], compDe(cs, e.e, x[3], x[9]), e.e)], ['Ver ficha', `href="${fichaHref(cs)}"`]] : [],
    }); };
  let h = L[lv].filter(x => x[5] <= 10).map(row);
  if (r[0] > 10) h.push(rkSep(), ...e.nb[sk][lv].filter(x => x[5] > 10).map(row));
  return `<div class="card"><div class="bar-row" style="margin-bottom:6px"><h3 class="lv-${lv}" style="margin:0">${lbl}</h3><span>${posB(r[0], r[1])}</span></div>
    ${rkLista(h)}</div>`;
}

function tabMinimas(s) {
  const mn = minimasDe(s);
  const celda = (P, cls, ev) => !P.x ? `<td class="num muted" data-l="Su mejor ${cls}">—${P.man ? `<div class="tiny">${fmt(P.man[1])} con crono manual (${dfmt(P.man[0])}): no acredita</div>` : ''}</td>` :
    `<td class="num click" data-l="Su mejor ${cls}" ${cmpAttr(s, P.x[0], P.x[3], ev)} title="Pulsa para ver la competición">${P.man ? `<div class="tiny muted">mejor con crono manual: ${fmt(P.man[1])} (${dfmt(P.man[0])}), no acredita</div>` : ''}<b>${fmt(P.x[1])}</b> ${dtag(P.x[0])}${P.x[11] ? `<div>${postaTag(P.x[11])}</div>` : ''}<div class="tiny ${P.d <= 0 ? 'good' : 'bad'}">${P.d <= 0 ? '✓ ' + tDif(P.d) : tDif(P.d)} (${pctTxt(P.p)})</div></td>`;
  return bloque(FLAG_ES, 'Mínimas del Campeonato de España', `<div class="note" style="margin-top:0"><b>XIV Campeonato de España Alevín</b> (8-11 de julio de 2027) · normativa RFEN 27-406 del 12/10/2026. Al ser ${esc(s.catl).toLowerCase()} de ${s.cy}º año le corresponde la columna de <b>${mn.age} años</b>. Tabla A = piscina de 50 m · Tabla B = piscina de 25 m.
      <ul style="margin:6px 0 0 18px"><li>Solo valen marcas <b>desde el 08/05/2026</b> hasta el 20/06/2027 y con <b>cronometraje electrónico o semiautomático</b> (las de crono manual se muestran aparte y no acreditan).</li>
        <li>Máximo <b>4 pruebas individuales</b>.</li>
        <li>Sin mínima se puede entrar por <b>acceso por ranking</b> (cupo total de 650 nadadores), según el porcentaje respecto a la mínima de 25 m en las distancias no oficiales de la Liga Alevín (75, 150, 300 y 600 m, desde el 01/10/2026). La RFEN no publica esas distancias en su ranking, así que aquí no se puede calcular.</li></ul></div>
    <div class="kpis" style="margin-bottom:12px"><div class="kpi hl"><b>${mn.ok}/${mn.rows.length}</b><span>mínimas conseguidas</span></div>
      ${mn.rows.filter(r => r.bestp !== null).sort((a, b) => a.bestp - b.bestp).slice(0, 3).map(r => `<div class="kpi"><b>${r.bestd <= 0 ? '✓' : faltaH(r.bestd)}</b><span>${r.ev} · ${r.bestd <= 0 ? 'conseguida' : `le faltan (${r.bestp.toFixed(1).replace('.', ',')}%, ${r.bestpl})`}</span></div>`).join('')}</div>
    <table class="rt cards min-t"><tr><th>Prueba</th><th class="num">Mínima 50 m (${mn.age} años)</th><th class="num">Su mejor 50 m</th><th class="num">Mínima 25 m (${mn.age} años)</th><th class="num">Su mejor 25 m</th><th>Estado</th></tr>
    ${[...mn.rows].sort((a, b) => (a.bestp === null) - (b.bestp === null) || (a.bestp - b.bestp)).map(r => `<tr data-prueba="${esc(r.ev)}">
      <td class="t" data-l=""><b>${r.ev}</b></td>
      <td class="num" data-l="Mínima 50 m (${mn.age} años)"><b>${fmt(r.pools['50m'].min)}</b>${s.cy === 1 ? `<div class="tiny muted">el año que viene (13 años): ${fmt(r.pools['50m'].min13)}</div>` : ''}</td>${celda(r.pools['50m'], '50 m', r.ev)}
      <td class="num" data-l="Mínima 25 m (${mn.age} años)"><b>${fmt(r.pools['25m'].min)}</b>${s.cy === 1 ? `<div class="tiny muted">el año que viene (13 años): ${fmt(r.pools['25m'].min13)}</div>` : ''}</td>${celda(r.pools['25m'], '25 m', r.ev)}
      <td data-l="Estado">${r.bestp === null ? '<span class="muted">Sin marca</span>' : r.bestp <= 0 ? '<span class="good"><b>✓ Conseguida</b></span>'
        : `faltan ${faltaH(r.bestd)} <span class="of">(${r.bestp.toFixed(1).replace('.', ',')}%, ${r.bestpl})</span><div class="meter"><i style="width:${Math.max(4, 100 - r.bestp * 5)}%"></i></div>`}</td></tr>`).join('')}</table>`);
}

/* Clasificación real para el Campeonato de Andalucía Alevín (circulares FAN): suma de puntos AQUA de 4 pruebas,
   ranking territorial por año de nacimiento, entran los 120 primeros. Datos en historial.json. */
/* Marcas de la FAN (resultados provisionales de las competiciones ya nadadas) que la RFEN aún no tiene: las competiciones guardadas (carreras/<id>.json)
   y el directo. Devuelve, por cada prueba de la clasificación, su mejor marca desde «desde»: {cs, pool, fecha, comp, pts} (puntos AQUA) o null. */
async function marcasFanClasif(s, pruebas, desde, hasta = '9999') {
  const mejor = pruebas.map(() => null), g = s.g, id = String(s.id);
  const puntos = (ev, pool, cs) => { const w = (((DATA.wr || {})[g] || {})[ev] || {})[pool]; return w && cs > 0 ? Math.round(1000 * Math.pow(w / cs, 3)) : 0; };
  const mira = (ev, pool, cs, fecha, comp) => { const i = pruebas.indexOf(ev); if (i < 0 || !pool || !cs || fecha < desde || fecha > hasta) return;
    const p = puntos(ev, pool, cs); if (p && (!mejor[i] || p > mejor[i].pts)) mejor[i] = {cs, pool, fecha, comp, pts: p}; };
  try {
    if (typeof carIndice === 'function') for (const x of carLista(await carIndice())) { if (String(x[2]) < desde) continue;
      const c = await carCompeticion(x[0]); if (!c) continue;
      c.pruebas.forEach(p => p.filas.forEach(f => { if (String(f[9]) === id && f[5] && !f[8]) mira(p.nombre, c.piscina, f[5], c.fecha, c.titulo); })); }
    if (typeof dirCargar === 'function') { const d = await dirCargar(false);
      ((d || {}).competiciones || []).forEach(c => { const L = c.lenex; if (!L || !L.pruebas) return; const pool = {'25 m': '25m', '50 m': '50m'}[L.piscina];
        L.pruebas.forEach(p => p.filas.forEach(f => { if (f.rfen && String(f.rfen) === id && f.t && !f.estado && /^\d+ /.test(p.nombre)) mira(p.nombre, pool, f.t, c.desde, c.titulo); })); }); }
  } catch (e) { /* sin marcas de la FAN: se queda la clasificación de la RFEN */ }
  return mejor;
}
/* Su situación en una clasificación por ranking (suma de puntos AQUA): {me, prov, falta, dentro}; las marcas provisionales de la FAN suman si valen más */
const clasifPlazo = C => C.hasta ? `del ${dfmt(C.desde)} al ${dfmt(C.hasta)}` : `desde el ${dfmt(C.desde)}`;
function clasifMe(C, A, FAN, s) {
  const ev = C.pruebas; let me = A.club[String(s.id)];
  const prov = ev.map((e, i) => FAN[i] && FAN[i].pts > (me && me.ev[i] || 0) ? FAN[i] : null);
  if (prov.some(Boolean)) { const evP = ev.map((e, i) => prov[i] ? prov[i].pts : (me && me.ev[i]) || 0); me = Object.assign({}, me || {pos: null}, {ev: evP, pts: evP.reduce((a, b) => a + b, 0), prov: true}); }
  const falta = me && A.corte !== null && me.pts < A.corte ? A.corte - me.pts : 0;
  const dentro = !me ? false : me.prov ? (A.corte === null || me.pts >= A.corte) : me.pos <= C.corte;
  // sin las cuatro pruebas nadadas en plazo no se da por dentro, aunque le lleguen los puntos (la circular no lo aclara)
  const sin = me ? ev.filter((e, i) => !me.ev[i]) : [];
  return {me, prov, falta, dentro: dentro && !sin.length, casi: dentro && sin.length > 0, sin};
}
function pintarClasif(s) {
  const host = document.getElementById('clasif-host'); if (!host) return;
  cargarHistorial().then(async H => {
    if (!document.body.contains(host)) return;
    const fan = {}; for (const [k, C] of Object.entries(H.clasif || {})) fan[k] = await marcasFanClasif(s, C.pruebas, C.desde, C.hasta);
    if (!document.body.contains(host)) return;
    const amb = `${s.g}|${s.y}`;
    host.innerHTML = Object.entries(H.clasif || {}).map(([clave, C]) => {
      const A = C.amb[amb], ev = C.pruebas, FAN = fan[clave] || [];
      if (!C.amb[amb] && s.y === 2014 && C.pruebas.includes('200 Libre')) return `<div class="card" style="margin-bottom:12px"><h3>${C.nombre} <span class="muted small">· circular FAN ${C.circular}</span></h3>
        <p class="small" style="margin:0">Los nacidos en <b>2014</b> (segundo año) <b>no entran por ranking</b> en este campeonato, sino por <b>mínimas A y B</b>: sus mínimas, prueba a prueba, están justo debajo. El ranking de los 120 mejores es solo para los nacidos en 2015.</p></div>`;
      const cab = `<h3>${C.nombre} <span class="muted small">· circular FAN ${C.circular}</span></h3>
        <p class="small muted" style="margin-bottom:10px">Entran los <b>${C.corte} mejores de Andalucía nacidos en ${s.y}</b> en la <b>suma de puntos AQUA</b> de ${ev.join(', ')} (marcas ${clasifPlazo(C)}).</p>`;
      if (!A) return `<div class="card" style="margin-bottom:12px">${cab}<p class="empty">${s.y === 2014 && C.pruebas.includes('200 Libre') ? 'Los nacidos en 2014 entran por mínimas en este campeonato.' : 'Todavía no hay marcas válidas de su año para este campeonato.'}</p></div>`;
      const {me, prov, falta, dentro, casi, sin} = clasifMe(C, A, FAN, s);   // con las marcas provisionales de la FAN que la RFEN aún no publica
      const estado = !me ? `<div class="note">${nombreCorto(s)} todavía <b>no tiene ninguna marca válida</b> en estas pruebas desde el ${dfmt(C.desde)}.</div>`
        : `<div class="kpis" style="margin-bottom:10px">
            <div class="kpi hl"><b>${me.prov ? '—' : me.pos + 'º'}</b><span>${me.prov ? 'puesto: lo recalcula la RFEN con su marca nueva' : `de ${A.n} andaluces nacidos en ${s.y}`}</span></div>
            <div class="kpi"><b>${me.pts}</b><span>puntos AQUA (suma)${me.prov ? ', con marcas provisionales' : ''}</span></div>
            <div class="kpi"><b class="${dentro ? 'good' : casi ? 'sun' : 'bad'}">${dentro ? '✓ Dentro' : casi ? `${ev.length - sin.length} de ${ev.length}` : 'Fuera'}</b><span>${casi ? 'pruebas nadadas en plazo' : A.corte !== null ? `corte (${C.corte}º): ${A.corte} pts` : `hay menos de ${C.corte} nadadores: entran todos`}</span></div>
            <div class="kpi"><b>${falta ? '+' + falta : A.corte !== null && me.pts >= A.corte ? me.pts - A.corte : '—'}</b><span>${falta ? 'puntos que le faltan' : A.corte !== null ? 'puntos por encima del corte' : 'todavía no hay corte'}</span></div></div>
          ${casi ? `<div class="note">Por puntos entraría, pero <b>le falta nadar ${sin.join(' y ')}</b> antes del ${dfmt(C.hasta || '')}. La circular no aclara si se puede entrar sin las ${ev.length} pruebas; por eso no lo damos por dentro.</div>` : ''}
          <table class="rt cards pts-t"><tr><th>Prueba</th><th class="num">Sus puntos</th><th></th></tr>
          ${ev.map((e, i) => `<tr><td class="t" data-l=""><b>${e}</b></td><td class="num" data-l="Puntos">${me.ev[i] || '<span class="bad">0</span>'}</td>
            <td data-l="" style="white-space:normal">${prov[i] ? `<span class="good">Marca provisional de la FAN: ${fmt(prov[i].cs)} (${prov[i].pool.replace('m', ' m')}, ${dfmt(prov[i].fecha)}). La RFEN la publicará en su actualización semanal.</span>` : me.ev[i] ? '' : `<span class="bad">Sin marca válida: suma 0. Nadarla le daría puntos.</span>`}</td></tr>`).join('')}</table>`;
      return `<div class="card" style="margin-bottom:12px">${cab}${estado}
        <details style="margin-top:10px"><summary class="small sun" style="cursor:pointer">Ver los 10 primeros de Andalucía</summary>
        <table class="rt" style="margin-top:8px">${A.top.map(r => `<tr><td>${posB(r[0])}</td><td><b>${esc(r[1])}</b><div class="tiny muted">${club(r[2])}</div></td><td class="num"><b>${r[3]}</b> pts</td></tr>`).join('')}</table></details></div>`;
    }).join('');
    if (RESTORE_Y !== null) window.scrollTo(0, RESTORE_Y);
  }).catch(() => { host.innerHTML = '<p class="empty">No se ha podido cargar la clasificación (ábrelo desde la web).</p>'; });
}

/* botón «Volver»: a la pantalla de la que se vino; si se entró directo, a la categoría del nadador */
function volverHTML(s, cat) {
  const NOM = {inicio: 'Inicio', mi: 'Mi nadador', club: 'Club', campeonatos: 'Campeonatos', rankings: 'Rankings', comparar: 'Comparar', benicio: 'Mi nadador', nadador: 'la ficha anterior'};
  if (volverA) {
    const sec = volverA.slice(1).split(/[/?]/)[0] || 'inicio';
    return `<a class="volver" href="${esc(volverA)}">${ico('flecha-atras')}Volver a ${NOM[sec] || 'la pantalla anterior'}</a>`;
  }
  if (!s.benicio && cat) return `<a class="volver" href="#club/${cat.key}">${ico('flecha-atras')}Volver a ${cat.label}</a>`;
  return '';
}

/* ── Pantalla del nadador: resumen («Mi nadador» y la de cualquier otro nadador) ── */
const iniciales = n => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const piscinaTxt = pl => String(pl || '').replace(/m$/, ' m');

/* Nivel de una competición: el de su campeonato si dio un logro; si no, por el nombre (España, Andalucía o Málaga) */
function nivelComp(s, d, c) {
  const x = (DATA.destacados || []).find(x => x.id === s.id && x.date === d && x.comp === c);
  if (x) return x.lv;
  return /espa[ñn]a/i.test(c) ? 'es' : /andaluc/i.test(c) ? 'an' : /m[aá]laga/i.test(c) ? 'ma' : null;
}

/* Sus últimas competiciones: fecha, nombre, nivel y su mejor puesto (o cuántas pruebas nadó) */
function ultimasComps(s, n = 3) {
  const C = {};
  s.ev.forEach(e => e.h.forEach(x => { const k = x[0] + '|' + x[3];
    const c = C[k] = C[k] || {d: x[0], c: x[3], n: 0, mejor: null};
    c.n++; if (x[6] && (!c.mejor || x[6] < c.mejor[0])) c.mejor = [x[6], e.e]; }));
  return Object.values(C).sort((a, b) => a.d < b.d ? 1 : -1).slice(0, n);
}

/* Logros: podios y top-10 de campeonatos (relleno) y top-10 de España / top-8 de Andalucía / nº 1 de Málaga en el ranking (borde fino).
   Al tocarlos se abre su ventana de detalle; un top-10 de campeonato sin podio abre esa competición. */
function logrosHTML(s) {
  const L = (DATA.destacados || []).filter(x => x.id === s.id).sort((a, b) => a.pos - b.pos).map(x =>
    `<button class="bdg-b" ${x.pos <= 3 ? 'data-kd="cto"' : cmpAttr(s, x.date, x.comp, x.ev)} title="${esc(x.comp)} · ${dfmt(x.date)}">${badgeCto(x.lv, x.pos, x.ev)}</button>`);
  s.ev.forEach(e => { const r = e.rk.y || {};
    if (r.es && r.es[0] <= 10) L.push(`<button class="bdg-b" ${rkfAttr(s, e.e, 'es')}>${badgeRanking('es', r.es[0], e.e)}</button>`);
    else if (r.ma && r.ma[0] == 1) L.push(`<button class="bdg-b" ${rkfAttr(s, e.e, 'ma')}>${badgeRanking('ma', 1, e.e)}</button>`);
    if (r.an && r.an[0] <= 8) L.push(`<button class="bdg-b" ${rkfAttr(s, e.e, 'an')}>${badgeRanking('an', r.an[0], e.e)}</button>`); });
  return L.length ? `<div class="logros">${L.join('')}</div>` : '';
}

/* Su mejor momento: la marca, cuánto mejoró, la prueba (franja de estilo), piscina, fecha y sus puestos */
function mejorMomentoHTML(s) {
  const m = mejorMomento(s);
  if (!m) return '';
  const rk = m.rk || {}, TOP = {es: 10, an: 8, ma: 1};
  const niv = ['es', 'an', 'ma'].filter(lv => rk[lv]).map(lv =>
    `<span class="${rk[lv][0] <= TOP[lv] ? 'top' : ''}" ${rkfAttr(s, m.e, lv)}>${nivelHTML(lv)}${rk[lv][0]}º ${NIVEL_NOM[lv]} ›</span>`).join('');
  return `<button class="card mm" data-kd="pts">
    <span class="h">${ico('crono')}Mejor puesto nacional por año (o puntos si no hay puesto)<span class="mm-ver">Sus pruebas ›</span></span>
    <span class="mm-t"><span class="num-xl">${fmt(m.cs)}</span>${m.mejora > 0 ? `<span class="mejora" title="mejor que su marca anterior">${ico('tendencia')}${tDif(-m.mejora)}</span>` : ''}</span>
    <span class="mm-sub">${franja(m.e)}<b>${esc(m.e)}</b> · piscina ${piscinaTxt(m.pool)}${m.fecha ? ' · ' + dfmt(m.fecha) : ''}</span>
    ${niv ? `<span class="niveles">${niv}</span>` : ''}</button>`;
}

const filasFrase = L => L.map(([i, t]) => `<div class="fila">${icoDe(i)}<span>${t}</span></div>`).join('');

/* ── Vista Familias: lo esencial, con frases y sin siglas. Cada bloque enlaza a la vista Completa para ver todo el detalle. ── */
const famRango = c => c.desde === c.fecha ? dfmt(c.fecha) : `${dfmt(c.desde)} – ${dfmt(c.fecha)}`;
function famFilaResultado(f, s) {
  const v = f.primera ? '<span class="chip-f">primera registrada</span>' : f.pb ? `<span class="chip-f g">★ mejor marca · ${tDif(-Math.abs(f.dif))}</span>`
    : f.dif === 0 ? '<span class="chip-f g">igual que su mejor</span>' : `<span class="chip-f w">a ${tDif(f.dif)} de su mejor</span>`;
  const anio = f.puesto ? `${f.puesto}º${f.de ? ' de ' + f.de : ''}` : '';
  const nom = s ? `<a class="fam-ver" href="${fichaHref(s, 'marcas')}?ev=${encodeURIComponent(f.e)}&pl=${f.pool}">${esc(f.e)} ›</a>` : esc(f.e);
  return `<div class="fam-fila" data-of="${esc(f.e)}|${esc(f.fecha)}|${f.t}"><div class="fam-l"><b>${nom}</b><small>piscina de ${esc(piscinaTxt(f.pool))}${anio ? `<span class="fam-pu" data-anio="${esc(anio)}">${esc(anio)} en su año</span>` : ''}</small>${postaTag(f.posta)}<span class="fam-acc"></span></div>
    <div class="fam-r"><b>${fmt(f.t)}</b>${v}</div></div>`;
}
/* Detalle de cada carrera que llega de las carreras guardadas (carreras/<id>.json): serie, calle, puesto oficial… Lo rellena pintarOficial. */
const FAM_DET = new Map();   // «prueba|fecha|tiempo» → {puesto, de, cat, serie, series, calle, enSerie, sexo, lugar}
const famVsMejor = f => f.primera ? 'primera marca registrada en esta piscina' : f.pb ? `★ mejor marca personal (${tDif(-Math.abs(f.dif))})` : f.dif === 0 ? 'igual que su mejor marca' : `a ${tDif(f.dif)} de su mejor marca`;
/* Mensaje para compartir una competición por WhatsApp: se arma al pulsar, con lo que ya se haya cargado */
const famCompartir = (s, c) => ({preparar: () => Promise.all([famCargarDetalles(s), famCargarRelevos(s)]), armar: () => {
  const filas = c.filas.map(f => { const d = FAM_DET.get(`${f.e}|${f.fecha}|${f.t}`) || {};
    const oficial = d.puesto ? `${d.puesto}º de ${d.de} en la clasificación${d.cat ? ' (' + d.cat + ')' : ''}` : (f.puesto ? `${f.puesto}º${f.de ? ' de ' + f.de : ''} entre los de su año` : '');
    return {l: d.sexo ? `${f.e} ${d.sexo === 'F' ? 'fem.' : d.sexo === 'M' ? 'masc.' : ''}`.trim() : f.e, t: fmt(f.t),
      a: d.serie ? `Serie ${d.serie}${d.series ? ' de ' + d.series : ''}${d.calle ? ' · calle ' + d.calle : ''}` : `Piscina de ${piscinaTxt(f.pool)}`,
      b: [oficial, d.serie && d.enSerie ? `${d.enSerie}º en su serie` : ''].filter(Boolean).join(' · '), c: famVsMejor(f), ok: !!f.pb}; });
  const lugar = lugarDe(c.comp, c.desde, c.fecha) || (c.filas.map(f => FAM_DET.get(`${f.e}|${f.fecha}|${f.t}`)).find(d => d && d.lugar) || {}).lugar || (lugGenerico(c.lugar) ? '' : c.lugar) || '';
  const O = {enlace: `${COMPARTIR_WEB}#nadador/${s.id}/resultados`, titulo: s.n, comp: String(c.comp || 'Competición').replace(/\s*\(provisional\)/i, ''), donde: [lugar, famRango(c)].filter(Boolean).join(' · '), piscina: c.filas[0] ? piscinaTxt(c.filas[0].pool) : '',
    resumen: famResumenCalido(s, c).join(' ') || famFraseJornada(c), resumenP: famResumenCalido(s, c, true), comparacion: famComparacionDatos(s, c), filas,
    carreras: c.filas.map((f, i) => { const d = FAM_DET.get(`${f.e}|${f.fecha}|${f.t}`); return d && d.raw ? Object.assign(compartirCarreraDe(d.raw.p, d.raw.f, {txt: famVsMejor(f), ok: !!f.pb}), {i}) : null; }).filter(Boolean)};
  // los relevos que nadó en esta competición: una fila más en el resumen y su propia imagen
  famRelevosEn(s, c).forEach(R => { const r = famRelevoCarrera(R, s); if (!r) return; O.filas.push(r.fila); O.carreras.push(Object.assign(r, {i: O.filas.length - 1})); });
  return O;
}});
function famCompHTML(s, c, abierta) {
  return `<details class="card fam-comp" data-desde="${esc(c.desde || '')}" data-fecha="${esc(c.fecha || '')}" data-nomcomp="${esc(c.comp || '')}"${abierta ? ' open' : ''}><summary><div class="dir-c-top">${dirFechaTile({desde: c.desde, hasta: c.fecha})}<div class="dir-c-tit"><b>${esc(c.comp || 'Competición')}</b>
      ${lugarSpan(c.comp, c.desde, c.fecha, lugGenerico(c.lugar) ? '' : lugTitulo(c.lugar), 'Lugar: ')}<span class="fam-frase">${tColorear(esc(famFraseJornada(c)))}</span></div></div></summary>
    ${famCalidoHTML(s, c)}
    ${c.filas.map(f => famFilaResultado(f, s)).join('')}
    <div class="fam-botones">${compartirBtn(famCompartir(s, c))}<button type="button" class="mas" ${cmpAttr(s, c.fecha, c.comp, '')}>Ver la competición completa ›</button></div></details>`;
}
/* Puesto OFICIAL de la federación (clasificación por tramos de edad: «14-90 años»…) en las carreras guardadas (carreras/<id>.json).
   Sustituye al «en su año» (solo entre los nacidos en su mismo año) cuando la competición está guardada; si no, se queda «en su año».
   Si la carrera está guardada, añade también el botón de foto finish de esa prueba. */
const FAM_CARGA = new Map();   // nadador → promesa con el detalle de sus carreras guardadas
function famCargarDetalles(s) {
  const k = String(s.id); if (FAM_CARGA.has(k)) return FAM_CARGA.get(k);
  const pr = (async () => {
    const info = new Map();
    if (typeof carIndice !== 'function') return info;
    try {
      for (const x of carLista(await carIndice())) {
        const c = await carCompeticion(x[0]); if (!c) continue;
        c.pruebas.forEach(p => { if (!/^\d+ /.test(p.nombre)) return;
          p.filas.forEach(f => { if (String(f[9]) !== String(s.id) || !f[5] || f[8]) return;
            const cat = f[11] || '', de = p.filas.filter(y => y[5] && !y[8] && (!cat || y[11] === cat)).length;
            const serie = f[0], vistos = p.filas.filter(y => y[5] && !y[8] && serie && y[0] === serie).sort((u, v) => u[5] - v[5]);
            const det = {puesto: f[7], de, cat, c, p, serie, calle: f[1], series: new Set(p.filas.filter(y => y[5] && y[0]).map(y => y[0])).size, enSerie: serie ? vistos.indexOf(f) + 1 : 0, sexo: p.sexo, lugar: c.lugar || '', raw: {p, f}};
            info.set(`${p.nombre}|${p.fecha}|${f[5]}`, det); FAM_DET.set(`${p.nombre}|${p.fecha}|${f[5]}`, det); }); });
      }
    } catch (e) { /* sin carreras guardadas: se queda lo básico */ }
    return info;
  })();
  FAM_CARGA.set(k, pr); return pr;
}
async function pintarOficial(app, s) {
  if (!app.querySelector('.fam-fila[data-of]')) return;
  const info = await famCargarDetalles(s);
  app.querySelectorAll('.fam-fila[data-of]').forEach(el => {
    const o = info.get(el.dataset.of); if (!o || !el.isConnected) return;
    const sp = el.querySelector('.fam-pu');
    if (o.puesto) {
      const oficial = `<b>${o.puesto}º${o.de >= o.puesto ? ' de ' + o.de : ''}</b> en la clasificación oficial${o.cat ? ` (${esc(o.cat)})` : ''}`;
      if (sp) sp.innerHTML = `${oficial} · ${esc(sp.dataset.anio)} en su año`;
      else el.querySelector('.fam-l small').insertAdjacentHTML('beforeend', ` · ${oficial}`);
    }
    const acc = el.querySelector('.fam-acc');
    if (acc && o.c && carPruebas(o.c).some(q => q.p === o.p)) {
      acc.innerHTML = `<button type="button" class="chip-btn">${ico('crono')}Foto finish</button>`;
      acc.firstChild.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); carAbrirPrueba(o.c, o.p.num, o.p.sesion, String(s.id)); };
    }
  });
}
const resultadosHTML = s => { const C = competicionesDe(s);
  return C.length ? C.map((c, i) => famCompHTML(s, c, i === 0)).join('') + '<p class="tiny muted" style="margin-top:8px">★ = mejor marca personal en esa piscina. «Puesto» = entre los nacidos en su mismo año en esa competición.</p>'
    : '<div class="vacio">Todavía no hay resultados de competiciones.</div>'; };
/* Una línea por prueba: marca real, piscina y su puesto en Málaga entre los de su año */
function famFilaMarca(s, e) {
  const m = ((e.rk || {}).y || {}).ma;
  return `<a class="fam-fila" data-fila="${esc(e.e)}" href="${fichaHref(s, 'marcas')}?ev=${encodeURIComponent(e.e)}"><div class="fam-l"><b>${esc(e.e)}</b><small>piscina de ${esc(piscinaTxt(e.pool))}${e.date ? ' · ' + dfmt(e.date) : ''}</small>${postaTag(e.posta)}</div>
    <div class="fam-r"><b class="t-nad">${fmt(e.cs)}</b><small>${m ? `${m[0]}º de ${m[1]} en Málaga${e.posta ? ` con ${fmt(e.ri.cs)}` : ''}` : ''}</small></div></a>`;
}
const marcasFamiliasHTML = s => `<div class="card"><p class="small muted" style="margin:0 0 6px">Su mejor marca real en cada prueba. <b>Toca una prueba</b> para ver todas sus marcas, su evolución y sus parciales.</p>
  ${[...s.ev].sort((a, b) => b.pts - a.pts).map(e => famFilaMarca(s, e)).join('')}</div>`;
/* Progreso: la frase del año y, por prueba, de dónde viene y dónde está */
function progresoHTML(s) {
  const filas = s.ev.map(e => { const h = (e.h || []).filter(x => !x[8] && x[2] === e.pool).sort((a, b) => a[0] < b[0] ? -1 : 1), p = h[0], bajo = p ? p[1] - e.cs : 0;
    return `<a class="fam-fila" href="${fichaHref(s, 'evolucion')}?hev=${encodeURIComponent(e.e)}"><div class="fam-l"><b>${esc(e.e)}</b><small>${bajo > 0 ? `${difH(-bajo)} desde ${dfmt(p[0])}` : `${h.length} marca${h.length === 1 ? '' : 's'}`} · piscina de ${esc(piscinaTxt(e.pool))}</small></div>
      <div class="fam-r">${spark(h, 90, 26)}<b>${fmt(e.cs)}</b></div></a>`; }).join('');
  const M = mejorasDe(s), mx = M.length ? Math.max(...M.map(m => m.bajada)) : 0;
  const barras = M.length ? `<div class="card"><div class="h">${ico('tendencia')}¿En qué ha mejorado más este último año?</div>${M.map(m => `<a class="fam-barra" href="${fichaHref(s, 'marcas')}?ev=${encodeURIComponent(m.e)}&pl=${m.pool}"><span class="fam-barra-n"><b>${esc(m.e)}</b><small>${fmt(m.desde)} → ${fmt(m.mejor)} · ${esc(piscinaTxt(m.pool))}</small></span>
      <span class="fam-barra-t"><i style="width:${Math.max(6, Math.round(m.bajada / mx * 100))}%"></i></span>${difH(-m.bajada)}</a>`).join('')}
    <p class="tiny muted" style="margin-top:6px">Compara su primera marca de los últimos 12 meses con su mejor marca de ese periodo, en la misma piscina.</p></div>` : '<div class="card"><p class="small muted" style="margin:0">Aún no hay suficientes marcas en el último año para calcular su mejora.</p></div>';
  return `${barras}
    <div class="card"><div class="h">${ico('tendencia')}Su evolución por prueba</div>${filas}
    <p class="tiny muted" style="margin-top:6px">Toca una prueba para ver sus marcas temporada a temporada.</p></div>`;
}
/* «Su última competición»: fecha, frase de la jornada, cada carrera y compartir (Resumen de Familias y de Completa) */
/* Resumen (Familias): la última competición en pequeño; cada carrera con su detalle está en la pestaña Resultados */
function famUltimaResumen(s) {
  const u = competicionesDe(s)[0]; if (!u) return '';
  return `<div class="card" id="res-ultima" data-ult-fecha="${esc(u.fecha || u.desde || '')}"><div class="h">${ico('carriles')}Su última competición</div>
      <div class="dir-c-top">${dirFechaTile({desde: u.desde, hasta: u.fecha})}<div class="dir-c-tit"><b>${esc(u.comp || 'Competición')}</b>${lugarSpan(u.comp, u.desde, u.fecha, lugGenerico(u.lugar) ? '' : lugTitulo(u.lugar), 'Lugar: ')}</div></div><p class="small" style="margin:8px 2px" data-ult-frase>${tColorear(esc(famFraseJornada(u)))}</p>
      <div class="fam-minis" data-ult-minis>${u.filas.map(f => `<span class="fam-mini"><b>${esc(f.e)}</b> ${fmt(f.t)}${f.pb ? ' <i class="good">★</i>' : ''}</span>`).join('')}</div>
      <div class="fam-botones"><a class="btn" href="${fichaHref(s, 'resultados')}">Ver los resultados de la competición ›</a></div>
      ${extrasFicha("ultima")}</div>`;
}
/* Pestañas de la ficha, siempre arriba: Resumen + los accesos de este nadador (antes eran botones pequeños a mitad de página) */
/* Pestañas de la ficha: 6 principales; las que son «variantes» de una van como pastillas debajo:
   Rankings → su puesto · en el club · comparar; Objetivos → Cto. de España · Cto. de Andalucía · relevos */
const FICHA_GRUPOS = [['resumen', 'Resumen', ['resumen']], ['resultados', 'Resultados', ['resultados']], ['marcas', 'Marcas', ['marcas']], ['evolucion', 'Temporadas', ['evolucion', 'progreso']],
  ['ranking', 'Rankings', ['ranking', 'club', 'comparar']], ['objetivos', 'Objetivos', ['espana', 'andalucia', 'relevos']], ['entrenos', 'Entrenamientos', ['entrenos']]];
const FICHA_SUBNOM = {evolucion: 'Por temporadas', progreso: 'Cuánto ha mejorado', ranking: 'Su puesto', club: 'En el club', comparar: 'Comparar', espana: 'España', andalucia: 'Andalucía', relevos: 'Relevos'};
function fichaTabsHTML(s, sub) {
  const hay = new Set(['resumen', 'resultados', 'progreso'].concat(accesosDe(s).map(a => a[0])));
  const href = k => k === 'comparar' ? '#comparar?ids=' + s.id : fichaHref(s, k);
  const G = FICHA_GRUPOS.map(([k, l, subs]) => [k, l, subs.filter(x => hay.has(x))]).filter(g => g[2].length);
  const act = G.find(g => g[2].includes(sub)) || G[0];
  const IC = {resumen: 'meta', resultados: 'copa', marcas: 'crono', evolucion: 'tendencia', ranking: 'barras', objetivos: 'diana', entrenos: 'pizarra'};
  const tabs = G.map(([k, l, subs]) => `<a href="${href(subs[0])}" class="t-${k}${k === act[0] ? ' on' : ''}"${k === act[0] ? ' aria-current="page"' : ''}>${ico(IC[k] || 'meta')}<span>${esc(l)}</span></a>`).join('');
  const ICS = {evolucion: 'tendencia', progreso: 'barras', ranking: 'nadador', club: 'grupo', comparar: 'balanza', espana: 'copa', andalucia: 'copa', relevos: 'relevo'};
  const pastillas = act[2].length > 1 ? `<nav class="tabs ficha-sub" aria-label="${esc(act[1])}">${act[2].map(x => `<a href="${href(x)}" class="s-${x}${x === sub ? ' on' : ''}"${x === sub ? ' aria-current="page"' : ''}>${ico(ICS[x] || 'meta')}<span>${esc(FICHA_SUBNOM[x] || x)}</span></a>`).join('')}</nav>` : '';
  return `<nav class="tabs ficha-tabs" aria-label="Secciones de ${esc(String(s.n).split(' ')[0])}">${tabs}</nav>${pastillas}`;
}
/* «Cómo va»: una frase con su mayor mejora del último año */
function comoVaHTML(s) {
  const f = fraseProgreso(s); if (!f) return '';
  return `<div class="card como-va"><div class="h">${ico('tendencia')}Cómo va</div>
    <p class="como-va-t">En <b>${esc(f.e)}</b> ha bajado ${difH(-f.bajada)} en el último año <span class="muted">(de ${fmt(f.desde)} a ${fmt(f.mejor)}, piscina de ${esc(piscinaTxt(f.pool))})</span>.${f.n > 1 ? ` Ha mejorado en <b>${f.n}</b> pruebas.` : ''}</p>
    <a class="mas" href="${fichaHref(s, 'evolucion')}?hev=${encodeURIComponent(f.e)}">Ver su evolución ›</a></div>`;
}
function portadaHTML(s, cat) {
  const elegido = s.benicio, F_ = s.g === 'F';
  const ante = elegido ? (F_ ? 'Mi nadadora' : 'Mi nadador') : (F_ ? 'Nadadora del club' : 'Nadador del club');
  const boton = !ESTRELLA_ELEGIBLE ? '' : elegido ? '<button class="chg" data-cambiar>Cambiar</button>'
    : `<button class="chg" data-mi-estrella>Marcar como mi ${F_ ? 'nadadora' : 'nadador'}</button>`;
  const portada = `<div class="portada" style="--foto:url(img/mi-nadador.jpg)">
      <div class="portada-vol">${volverHTML(s, cat)}</div>
      <div class="portada-tit"><div class="av" aria-hidden="true">${esc(iniciales(s.n))}</div>
        <div class="portada-txt"><small>${ante}</small><h1>${esc(s.n)}</h1><p>${catAnyo(s)} · ${s.np} prueba${s.np === 1 ? '' : 's'}</p></div>${boton}</div>
    </div>`;
  return portada;
}
/* Resumen: el panel (panel.js) responde por orden a lo que pregunta un padre: última competición, temporada, objetivos y qué toca ahora.
   Debajo quedan las herramientas de siempre: comparar con un rival, compartir la temporada, insignias y avisos. */
function resumenHTML(s, cat) {
  const portada = portadaHTML(s, cat);
  if (!s.ev.length) return portada + '<div class="vacio" style="margin-top:12px">Todavía no tiene marcas esta temporada</div>';
  const pd = podiosDe(s);
  const filaPod = pd.comps ? `<div class="card"><div class="lista"><button class="fila" data-kd="pod">${ico('medalla')}<span><b>${pd.victorias}</b> victoria${pd.victorias === 1 ? '' : 's'} · <b>${pd.podios}</b> podio${pd.podios === 1 ? '' : 's'} en ${pd.comps} competicion${pd.comps === 1 ? '' : 'es'}</span><span class="dcha">›</span></button></div></div>` : '';
  return `${portada}
    ${fichaTabsHTML(s, 'resumen')}
    ${familiaHTML(s)}
    ${PELN.portada(s)}
    ${avisosCardHTML(s)}
    <div id="res-hoy"></div>
    <div data-tablero></div>
    <div id="res-rel">${enRelevosHTML(s)}</div>
    <div data-panel></div>
    <div class="mas-ficha p-pleg" id="mas-ficha" data-corto="Próxima cita, todas sus carreras y relevos, podios e insignias"><h2 class="mas-ficha-t">Más de su temporada</h2>
    <div id="res-prox-top"></div>
    <div id="res-ult"></div>
    <div class="resumen">
    ${filaPod}
    ${insigniasCard(s)}
    </div>
    ${s.benicio && ESTRELLA_ELEGIBLE ? `<p class="tiny muted" style="text-align:center;margin-top:10px"><button type="button" class="ent-x-link" data-quitar>Dejar de seguir a ${esc(String(s.n).split(' ')[0])} en este dispositivo</button></p>` : ''}
    </div>
    ${avisosPieHTML(s)}`;
}

/* ── vista ── */
/* enlaces con ?ev= de otras pantallas: cada sub-pantalla lo llama de una forma */
function paramsSub(sub, p) {
  const q = Object.assign({}, p);
  if (sub === 'evolucion' && q.ev && !q.hev) q.hev = q.ev;
  if (sub === 'ranking' && q.ev && !q.rev) q.rev = q.ev;
  return q;
}

/* «Su última jornada, contada»: el análisis hecho por Claude (analisis.json) de la competición más reciente en la que nadó.
   Mientras es nuevo para este móvil sale ARRIBA del todo y abierto; cuando ya se ha leído sigue ARRIBA, plegado en una línea. */
function pintarAnalisisJornada(app, s) {
  if (typeof analisisCargar !== 'function') return;
  analisisCargar().then(A => {
    const L = Object.entries(A || {}).filter(([, a]) => a && a.nadadores && a.nadadores[String(s.id)]).sort((x, y) => String(y[1].fecha || '').localeCompare(String(x[1].fecha || '')));
    const arriba = app.querySelector('#res-hoy');
    if (!L.length || !arriba || !arriba.isConnected || app.querySelector('[data-ana-nad]')) return;
    const [cid, a0] = L[0], clave = `${cid}|${s.id}`, nuevo = anaReciente(a0) && !anaVistos().has(clave);
    const parr = t => anaCronicaHTML(t);
    const bloque = ([id, a]) => `<div class="tiny muted">${esc(a.titulo || 'Competición')}${a.fecha ? ' · ' + dfmt(a.fecha) : ''}</div>${parr(a.nadadores[String(s.id)])}`;
    const cuerpo = `${bloque(L[0])}${L.length > 1 ? `<details class="dir-mas"><summary>Jornadas anteriores (${L.length - 1})</summary>${L.slice(1).map(bloque).join('<hr style="border:0;border-top:1px solid var(--ln);margin:8px 0">')}</details>` : ''}
      ${a0.club ? `<details class="dir-mas ana-club-en" data-ana-club-k="club|${esc(cid)}"><summary>Cómo fue la jornada del club</summary>${anaCronicaHTML(a0.club, {club: true})}</details>` : ''}
      <div style="display:flex;align-items:center;gap:10px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn ghost comp-b" data-ana-comp="${esc(cid)}" data-ana-fecha="${esc(a0.fecha || '')}">${ico('enviar')}Compartir por WhatsApp</button>
      <span class="tiny muted">Escrito por Claude con los resultados y el historial; solo cifras reales.</span></div>`;
    let div;
    if (nuevo) {
      div = document.createElement('div'); div.className = 'card ana-nad ana-nueva'; div.dataset.anaNad = '1';
      div.innerHTML = `<div class="h"><span class="ana-pill">Nuevo</span>${ico('crono')}Cómo le fue en su última jornada</div>${cuerpo}`;
      anaAlVer(div, clave);
    } else {
      div = document.createElement('details'); div.className = 'card ana-nad ana-leida ana-arriba'; div.dataset.anaNad = '1';
      div.innerHTML = `<summary>${ico('crono')}Su última jornada, contada · ${a0.fecha ? dfmt(a0.fecha).slice(0, 5) : ''}</summary><div class="ana-mini-c">${cuerpo}</div>`;
    }
    arriba.before(div);
    const dc = div.querySelector('[data-ana-club-k]'); if (dc) dc.addEventListener('toggle', () => { if (dc.open) anaMarcar(dc.dataset.anaClubK); });      // al abrir la crónica del club desde aquí, ya no sale como «nueva» en el Club
    const bc = div.querySelector('[data-ana-comp]');
    if (bc) bc.onclick = async () => { const d = typeof dirCargar === 'function' ? await dirCargar(false) : null, c = d && (d.competiciones || []).find(x => String(x.id) === bc.dataset.anaComp);
      if (c && typeof tarjetaAbrir === 'function') tarjetaAbrir(c, 'n:' + bc.dataset.anaFecha + ':' + s.id); };
  });
}
function vistaFicha(app, s, sub, params) {
  if (sub === 'pelicula') return PELN.vista(app, s, params);
  if(sub==='marcas'&&(params.analisis||params.ev))PISC=({'25m':'25','50m':'50'})[params.pl]||'jun';
  const cat = s.cat ? catOf(s.cat) : null;
  if (sub !== 'resumen' && !['resultados', 'progreso'].includes(sub) && !accesosDe(s).some(a => a[0] === sub)) {   // no aplica a este nadador: a su pantalla principal
    history.replaceState(null, '', fichaHref(s)); sub = 'resumen'; params = {};
  }
  if (sub === 'resumen') {
    app.innerHTML = resumenHTML(s, cat);

    app.querySelectorAll('[data-kd]').forEach(b => b.onclick = () => abrirKpiFicha(s, b.dataset.kd));
    const camb = app.querySelector('[data-cambiar]');
    if (camb) camb.onclick = () => { location.hash = '#elegir?cambiar=1'; };      // abre el buscador SIN borrar nada: si no se elige a nadie, se vuelve y todo sigue igual
    bindResEvo(app, s); bindPisc(app);
    const pn = app.querySelector('[data-panel]'); if (pn) PANEL.ficha(pn, s);
    app.querySelectorAll('[data-fam]').forEach(b => b.onclick = ev => {
      const x = ev.target.closest && ev.target.closest('[data-fam-x]');      // la ✕ de la tarjeta: dejar de seguir a ese hijo o hija
      if (x) { ev.stopPropagation(); const o = SW[x.dataset.famX]; if (o && confirm(`¿Quitar a ${o.n} de «Mi nadador» en este dispositivo?`)) quitarDeFamilia(o.id); return; }
      if (b.dataset.fam !== String(s.id)) elegirEstrella(b.dataset.fam); });
    const q = app.querySelector('[data-quitar]'); if (q) q.onclick = () => { if (confirm(`¿Dejar de seguir a ${s.n} en este dispositivo?`)) quitarDeFamilia(s.id); };
    pintarUltimaCarrera(app, s);
    pintarDirectoNadador(app, s);   // próximas competiciones y últimos resultados (directo de la FAN)
    pintarOficial(app, s); famAsociarCompeticiones(app, s);
    pintarAnalisisJornada(app, s);
    pintarAnalisisResumen(app, s);
    pintarAndaluciaResumen(app, s);
    relCargarProv().then(si => { const h = app.querySelector('#res-rel'); if (si && h && location.hash.includes(String(s.id))) h.innerHTML = enRelevosHTML(s); });   // con un resultado provisional puede entrar o salir de un equipo
  } else vistaSub(app, s, sub, paramsSub(sub, params));
  app.querySelectorAll('.badge').forEach(b => b.onclick = () => abrirInsignia(b));   // ventanita centrada: explica qué es y cómo se consigue
  if(s.ev.length && typeof lecturaFicha==='function') lecturaFicha(s,app,params);
  if(s.ev.length && app.querySelector("[data-extra]")) espacioCNA(s,app,params);
  const est = app.querySelector('[data-mi-estrella]');
  if (est) est.onclick = () => elegirEstrella(s.id);
}

/* «Volver» de las sub-pantallas: a la pantalla de la que se llegó (Marcas, Rankings, otra ficha…), no siempre al resumen.
   Sin camino anterior (enlace directo): al resumen del nadador, o a «En el club» desde el detalle de una prueba. */
function volverSubHTML(s, sub, p) {
  const ant = anteriorNav(pilaNav);
  if (ant && rutaSinFiltros(ant) !== rutaSinFiltros(location.hash))
    return `<a class="volver" href="${esc(ant)}">${ico('flecha-atras')}Volver a ${nombrePantalla(ant, BEN, SW)}</a>`;
  return sub === 'club' && p.ev ? `<a class="volver" href="${fichaHref(s, 'club')}">${ico('flecha-atras')}En el club</a>`
    : `<a class="volver" href="${fichaHref(s)}">${ico('flecha-atras')}${esc(s.n)}</a>`;
}

/* Sub-pantallas de los accesos: «‹ Volver», título y el contenido de cada una */
/* Al llegar desde un objetivo o la tarjeta del resumen: abre la tabla y marca la fila de esa prueba */
function resaltarPrueba(app, ev) {
  const fila = [...app.querySelectorAll('[data-prueba]')].find(x => x.dataset.prueba === ev); if (!fila) return;
  for (let d = fila.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
  fila.classList.add('resalta'); setTimeout(() => fila.scrollIntoView({block: 'center', behavior: 'smooth'}), 150);
}
function vistaSub(app, s, sub, p) {
  const sk = s.cat ? (p.sk || 'y') : 'y';
  const href = q => fichaHref(s, sub) + (q ? '?' + q : '');
  const rev = (s.ev.find(x => x.e === p.rev) || s.ev[0] || {}).e;
  const tit = (accesosDe(s).concat([['resumen', 'Resumen'], ['resultados', 'Resultados'], ['progreso', 'Cuánto ha mejorado']]).find(a => a[0] === sub) || [])[1] || '';

  const body = sub === 'entrenos' ? subEntrenos()
    : !s.ev.length && sub !== 'espana' && sub !== 'andalucia' ? '<div class="vacio">Todavía no tiene marcas esta temporada</div>'
    : sub === 'resultados' ? resultadosHTML(s)
    : sub === 'progreso' ? progresoHTML(s)
    : sub === 'marcas' ? (window.innerWidth < 700 ? marcasFamiliasHTML(s)+'<div data-otras></div>' : tabPruebas(s, sk, p))   // en el móvil, la lista sencilla; la tabla ancha, en pantallas grandes
    : sub === 'ranking' ? tabRankingFicha(s, sk, rev)
    : sub === 'espana' ? (s.cat === 'ALE' ? tabMinimas(s) : tabCtos(s, 'es'))
    : sub === 'andalucia' && s.cat !== 'ALE' ? tabCtos(s, 'an')
    : sub === 'andalucia' ? bloque(FLAG_AN, '¿Entra en el Campeonato de Andalucía?', '<div id="clasif-host"><p class="empty">Cargando la clasificación…</p></div>') + (s.y === 2014 ? tabCtos(s, 'an', ['an-alever']) : '')
    : sub === 'relevos' ? subRelevos(s)
    : sub === 'club' ? (p.ev ? subClubDetalle(s, p) : subClub(s))
    : `<div class="card"><div id="hist-host"><p class="empty">Cargando el historial…</p></div></div><div id="an-host">${analisisCompletoHTML(s)}</div>`;   // evolucion

  app.innerHTML = `
    ${volverSubHTML(s, sub, p)}
    <div class="card sub-cab"><span class="ante">${esc(s.n)}</span><h1>${tit}</h1></div>
    ${fichaTabsHTML(s, sub)}

    ${s.ev.length ? extrasFicha(sub) : ""}
    <section style="margin-top:12px">${body}</section>`;

  const keep = o => { const q = new URLSearchParams(Object.assign({}, p, o)); location.hash = href(q.toString()); };
  app.querySelectorAll('[data-sk] button').forEach(b => b.onclick = () => keep({sk: b.dataset.v}));
  onChips(app, 'rev', v => keep({rev: v}));
  app.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => keep({ev: p.ev === b.dataset.pr ? '' : b.dataset.pr}));
  if (sub === 'relevos') relAlDia(app);
  if (sub === 'entrenos') pintarEntrenosNadador(app, s, p);
  if (sub === 'marcas') prepararFilas(app,s,p);
  if (sub === 'resultados') { pintarOficial(app, s); famAsociarCompeticiones(app, s); }
  if (sub === 'resultados' && typeof carRelevosFicha === 'function') carRelevosFicha(app, s);
  if (s.ev.length) {
    if (sub === 'evolucion') { pintarHistorial(s, 'historial', p, keep); pintarAnalisis(s); }
    if (sub === 'ranking') pintarHistorial(s, 'ranking', Object.assign({}, p, {rev}), keep);
    if (sub === 'andalucia' && s.cat === 'ALE') pintarClasif(s);
    if ((sub === 'andalucia' || sub === 'espana') && p.ev) resaltarPrueba(app, p.ev);
  }
  app.querySelectorAll('[data-goto]').forEach(el => el.onclick = () => { location.hash = el.dataset.goto; });
  app.querySelectorAll('[data-ver-todo]').forEach(b => b.onclick = () => { const c = b.parentElement;
    c.querySelector('[data-rk-corto]').remove(); c.querySelector('[data-rk-todo]').hidden = false; b.remove(); });
  rkBind(app);
  bindPisc(app);

}

/* Ventana con el detalle de cada dato del Resumen: qué pruebas, cuándo, dónde y con qué marca */
function abrirKpiFicha(s, k) {
  const ir = ev => `${fichaHref(s, 'marcas')}?ev=${encodeURIComponent(ev)}`;
  const filaEv = (e, extra) => `<tr class="click" ${cmpAttr(s, e.date, e.comp, e.e)}><td><b>${e.e}</b> <span class="of">${e.pool}</span><div>${dtag(e.date)} ${edadTag(e.date, s.y)} <span class="tiny muted">${esc(e.comp || '')}</span></div>${postaTag(e.posta)}</td>
      <td class="num"><b class="t-nad">${fmt(e.cs)}</b><div class="tiny muted">${e.pts} pts</div></td><td class="num">${extra || ''}</td></tr>`;
  const pos = (e, lv) => { const r = (e.rk.y || {})[lv]; return r ? `<button type="button" class="cmp-l" ${rkfAttr(s, e.e, lv)}>${posB(r[0], r[1])} <span class="sun">›</span></button>` : '—'; };
  const nadadas = []; s.ev.forEach(e => e.h.forEach(x => nadadas.push([e, x])));
  const filaNado = ([e, x]) => `<tr class="click" ${cmpAttr(s, x[0], x[3], e.e)}><td>${dtag(x[0])} ${edadTag(x[0], s.y)} <b>${e.e}</b> <span class="of">${x[2]}</span><div class="tiny muted">${esc(x[3] || '')} · ${esc(x[4] || '')}</div>${postaTag(x[11])}</td>
      <td class="num"><b>${fmt(x[1])}</b></td><td class="num">${x[6] ? `${posB(x[6])}<span class="of">de ${x[7]}</span>` : '<span class="muted">—</span>'}</td></tr>`;
  let tit = '', cuerpo = '';
  if (k === 'np' || k === 'pts') {
    const L = [...s.ev].sort((a, b) => k === 'pts' ? b.pts - a.pts : 0);
    tit = k === 'pts' ? 'Sus pruebas por puntos World Aquatics' : `Sus ${s.np} pruebas con marca`;
    cuerpo = `<table class="rt">${L.map(e => filaEv(e, pos(e, 'es') + '<div class="tiny muted">España</div>')).join('')}</table>`;
  } else if (['es10', 'an8', 'ma1'].includes(k)) {
    const lv = k.slice(0, 2), lim = k === 'es10' ? 10 : k === 'an8' ? 8 : 1;
    const L = s.ev.filter(e => e.rk.y && e.rk.y[lv] && e.rk.y[lv][0] <= lim);
    tit = {es10: `Top-10 del ranking de España (nacidos en ${s.y})`, an8: 'Top-8 del ranking de Andalucía', ma1: 'Número 1 del ranking de Málaga'}[k];
    cuerpo = L.length ? `<table class="rt">${L.map(e => filaEv(e, pos(e, lv))).join('')}</table>` : '<p class="empty">Ninguna prueba por ahora.</p>';
  } else if (k === 'cto') {
    const L = (DATA.destacados || []).filter(x => x.id === s.id && x.pos <= 3).sort((a, b) => a.date < b.date ? 1 : -1);
    tit = 'Podios en Campeonatos de Andalucía y España';
    cuerpo = L.length ? `<table class="rt">${L.map(x => `<tr class="click" ${cmpAttr(s, x.date, x.comp, x.ev)}><td>${dtag(x.date)} <b>${x.ev}</b> <span class="of">${x.pool}</span><div class="tiny muted">${x.lv === 'es' ? FLAG_ES : FLAG_AN} ${esc(x.comp)}</div></td>
        <td class="num"><b>${fmt(x.cs)}</b></td><td class="num">${posB(x.pos)}<span class="of">de ${x.of}</span></td></tr>`).join('')}</table>` : '<p class="empty">Todavía ningún podio en campeonatos.</p>';
  } else if (k === 'pod') {
    const L = nadadas.filter(([, x]) => x[6] && x[6] <= 3).sort((a, b) => a[1][0] < b[1][0] ? 1 : -1);
    tit = 'Victorias y podios en sus competiciones';
    cuerpo = L.length ? `<p class="small muted" style="margin-bottom:8px">Puesto entre los nacidos en ${s.y} en cada competición.</p><table class="rt">${L.map(filaNado).join('')}</table>` : '<p class="empty">Todavía ningún podio.</p>';
  } else if (k === 'min') {
    const mn = minimasDe(s);
    tit = `Mínimas del Campeonato de España (${mn.age} años)`;
    cuerpo = `<table class="rt">${[...mn.rows].sort((a, b) => (a.bestp === null) - (b.bestp === null) || a.bestp - b.bestp).map(r => `<tr><td><b>${r.ev}</b></td>
        <td class="num">${r.bestp === null ? '<span class="muted">sin marca</span>' : r.bestp <= 0 ? '<span class="good">✓ conseguida</span>' : `faltan ${faltaH(r.bestd)} <span class="of">${r.bestpl}</span>`}</td></tr>`).join('')}</table>
      <p style="margin-top:10px"><a class="btn ghost" href="${fichaHref(s, 'espana')}">Ver en Cto. España →</a></p>`;
  } else {
    const L = [...s.ev].sort((a, b) => b.pts - a.pts).slice(0, 3);
    tit = 'Mejores pruebas por puntos'; cuerpo = `<table class="rt">${L.map(e => filaEv(e)).join('')}</table>`;
  }
  const conRanking = /data-rkf/.test(cuerpo);
  abrirVentana(() => {
    document.querySelector('#modal .box').innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.25rem;font-weight:900">${esc(s.n)}</h1><p class="sun" style="font-weight:800;margin:2px 0 12px">${tit}</p>${cuerpo}
      <p class="tiny muted" style="margin-top:10px">Pulsa una fila para ver toda esa competición: todas las pruebas que nadó, con tiempos y puestos.${conRanking ? ' Pulsa el puesto para ver ese ranking.' : ''}</p>`;
    const m = abrirModal();
    m.querySelectorAll('[data-goto]').forEach(el => el.onclick = () => { closeEvo(); location.hash = el.dataset.goto; });
  });
}

/* Cada competición de «Resultados» se enlaza con la de la federación (mismas fechas y nombre parecido): el botón pasa a llevar a la competición completa (todas sus
   pruebas y series) y se añaden los relevos que nadó, que no están en las marcas de la RFEN. */
async function famAsociarCompeticiones(app, s) {
  const cards = [...app.querySelectorAll('details.fam-comp[data-desde]')]; if (!cards.length || typeof carIndice !== 'function') return;
  const id = String(s.id);
  const [idx, d] = await Promise.all([carIndice().catch(() => ({})), typeof dirCargar === 'function' ? dirCargar(false) : null]);
  const fan = [];
  ((d || {}).competiciones || []).forEach(c => fan.push({id: String(c.id), titulo: c.titulo, desde: c.desde, hasta: c.hasta || c.desde, c}));
  Object.entries(idx || {}).forEach(([k, v]) => { if (!fan.some(x => x.id === k)) fan.push({id: k, titulo: v[0], desde: v[1], hasta: v[1]}); });
  const norm = t => String(t || '').replace(/\(provisional\)/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const dias = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  for (const card of cards) {
    const d0 = card.dataset.desde, d1 = card.dataset.fecha || d0, palabras = norm(card.dataset.nomcomp).split(' ').filter(t => t.length > 2);
    const cand = fan.filter(x => dias(x.desde, d0) <= 3 || (x.desde <= d1 && x.hasta >= d0)); if (!cand.length) continue;
    const punt = x => { const t = norm(x.titulo); return palabras.filter(k => t.includes(k)).length; };
    const m = cand.sort((a, b) => punt(b) - punt(a))[0]; if (!palabras.length || punt(m) < Math.min(2, palabras.length)) continue;
    const btn = card.querySelector('button.mas[data-cmp]');
    if (btn) { const a = document.createElement('a'); a.className = 'mas'; a.href = `#directo?c=${m.id}`; a.textContent = 'Ver todas las pruebas de la competición ›'; btn.replaceWith(a); }
    // relevos de este nadador en esa competición: del directo (si aún está) o de lo guardado
    let R = [];
    const L = m.c && m.c.lenex;
    if (L) L.pruebas.filter(p => /^\d+x\d+ /.test(p.nombre || '')).forEach(p => p.filas.forEach(f => { const i = (f.rel || []).findIndex(r => String(r.rfen) === id); if (i >= 0 && f.t) R.push({n: p.nombre, club: f.club, t: f.t, puesto: f.puesto, posta: i + 1, tp: f.rel[i].t}); }));
    if (!R.length && typeof carCompeticion === 'function') { const a = await carCompeticion(m.id).catch(() => null);
      ((a || {}).relevos || []).forEach(r => r.equipos.forEach(e => { const i = (e[4] || []).findIndex(x => String(x[2]) === id); if (i >= 0 && e[1]) R.push({n: r.nombre, club: e[0], t: e[1], puesto: e[2], posta: i + 1, tp: e[4][i][3]}); })); }
    if (!R.length || !card.isConnected || card.querySelector('.fam-fila[data-rel]')) continue;
    const filas = R.map(r => `<div class="fam-fila" data-rel><div class="fam-l"><b><a class="fam-ver" href="#directo?c=${m.id}&n=${Number(s.id)}">${esc(r.n)} (relevo) ›</a></b><small>equipo ${esc(carClubCorto ? carClubCorto(r.club) : r.club)}${r.puesto ? ` · ${r.puesto}º` : ''} · su ${r.posta}ª posta${r.tp ? `: ${fmt(r.tp)}` : ''}</small></div><div class="fam-r"><b>${fmt(r.t)}</b></div></div>`).join('');
    const bot = card.querySelector('.fam-botones'); if (bot) bot.insertAdjacentHTML('beforebegin', filas); else card.insertAdjacentHTML('beforeend', filas);
    const fr = card.querySelector('.fam-frase'); if (fr) fr.innerHTML = tColorear(esc(fr.textContent.replace(/[. ]+$/, ''))) + ` y ${R.length} relevo${R.length === 1 ? '' : 's'}`;
  }
}
