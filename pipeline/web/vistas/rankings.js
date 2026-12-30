/* Rankings: cualquier prueba, por año o categoría, sexo y nivel */
const RK_KEYS = Object.keys(DATA.lists).map(k => k.split('|'));   // [sexo, ámbito, prueba]

/* Piscina: las dos juntas (DATA.lists: el tiempo más rápido de cada nadador, sin convertir, como la RFEN) o solo una (rankings_<piscina>.json, se carga al elegirla) */
const RK_PISCINAS = [['all', '25 y 50 m juntas'], ['25m', 'Solo 25 m'], ['50m', 'Solo 50 m']];
const RK_PL_TXT = {all: 'piscinas de 25 y 50 m', '25m': 'piscina de 25 m', '50m': 'piscina de 50 m'};
const RK_PL = {all: DATA.lists};      // piscina → listas; null = no se pudo cargar
function rkDesempaquetar(d) {      // mismo formato compacto que DATA (ver plantilla.html); cada lista se abre al pedirla
  const abre = x => Number.isInteger(x) && x < 0 ? (([mask, ...f]) => f.map((v, j) => mask & (1 << j) ? d._texto[v] : v))(d._filas[-x - 1]) : x;
  return Object.fromEntries(Object.entries(d.lists).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([n, v]) => [n, Array.isArray(v) ? v.map(abre) : v]))]));
}
const rkCargarPiscina = pl => fetch(`rankings_${pl}.json`, {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(d => (RK_PL[pl] = rkDesempaquetar(d))).catch(() => (RK_PL[pl] = null));

/* Una línea de ranking: x = [nombre, club, ?, cs, pts, pos, año, es_del_club, fecha, piscina, id]. */
function rkFilaRanking(x) {
  const s = x[7] ? SW[String(x[10])] : null;
  return rkFila({
    pos: posB(x[5]), nom: esc(x[0]), sub: club(x[1]), marca: fmt(x[3]), pool: x[9] || '',
    cls: (s && s.benicio ? 'me yo mio' : x[7] ? 'me' : '') + (s ? ` sid-${s.id}` : ''),
    det: [['Año', x[6]], ['Fecha', dtag(x[8])], ['Pts', x[4]]],
    acc: s ? [['Ver ficha', `href="${fichaHref(s)}"`]] : [],
  });
}

function vistaRankings(app, p) {
  const g = p.g || (BEN ? BEN.g : 'M');
  const ambitos = [...new Set(RK_KEYS.filter(k => k[0] === g).map(k => k[1]))]
    .sort((a, b) => (isNaN(a) - isNaN(b)) || (isNaN(a) ? 0 : b - a));
  const nuestros = y => DATA.swimmers.filter(s => s.g === g && String(s.y) === y).length;
  const cats = ambitos.filter(a => isNaN(a)), years = ambitos.filter(a => !isNaN(a)).sort();
  const sc = ambitos.includes(p.sc) ? p.sc : (BEN && BEN.g === g ? String(BEN.y) : [...years].sort((a, b) => nuestros(b) - nuestros(a))[0]);
  const pruebas = RK_KEYS.filter(k => k[0] === g && k[1] === sc).map(k => k[2]);
  const ev = pruebas.includes(p.ev) ? p.ev : pruebas[0];
  const lv = p.lv || 'an';
  const pl = RK_PL_TXT[p.pl] ? p.pl : 'all', listas = RK_PL[pl];
  if (listas === undefined) { const h = location.hash; rkCargarPiscina(pl).then(() => { if (location.hash === h) vistaRankings(app, p); }); }
  const L = (listas || {})[`${g}|${sc}|${ev}`];
  const go = o => { const q = new URLSearchParams(Object.assign({g, sc, ev, lv, pl}, o)); if (o.pl && RK_PL[o.pl] === null) delete RK_PL[o.pl];      // si falló la carga, se vuelve a intentar
    location.hash = '#rankings?' + q; };
  const scTxt = a => isNaN(a) ? (a === 'ABS' ? 'Absoluto' : catOf(a) ? catOf(a).label : a) : String(a);
  const scLbl = a => isNaN(a) ? (a === 'ABS' ? 'Absoluto (todas las edades)' : catOf(a) ? `${catOf(a).label} (${catYrs(catOf(a))})` : a) : `Nacidos en ${a}`;

  let tabla = listas === undefined ? '<p class="cargando" role="status">Cargando el ranking…</p>'
    : listas === null ? '<p class="empty">No se ha podido cargar el ranking de esta piscina. Prueba otra vez en unos minutos.</p>'
    : pl === '50m' && ev === '100 Estilos' ? '<p class="empty">El 100 Estilos solo se nada en piscina de 25 m.</p>'
    : `<p class="empty">Nadie tiene marca en esta prueba en ${RK_PL_TXT[pl]}.</p>`;
  const nota = pl === 'all' ? 'De cada nadador cuenta su tiempo más rápido, lo haya hecho en 25 o en 50 m, sin convertir (así lo hace la RFEN). Como en 25 m se nada más rápido, para comparar en igualdad elige una sola piscina.'
    : `Solo cuentan los tiempos hechos en ${RK_PL_TXT[pl]}. El puesto puede ser distinto del que sale en la ficha del nadador, que junta las dos piscinas.`;
  if (L) {
    const rows = L[lv];
    tabla = `<p class="small muted" style="margin-bottom:8px">${L['t' + lv].toLocaleString('es')} nadadores con marca · se muestran los 20 primeros y los del club.</p>
      <p class="tiny muted" style="margin-bottom:8px">${nota}</p>
      ${rkLista(rows.map((x, k) => (k > 0 && x[5] - rows[k - 1][5] > 1 ? rkSep() : '') + rkFilaRanking(x)), 'ancha')}`;
  }

  app.innerHTML = `
    <div class="portada" style="--foto:url(img/rankings.jpg)">
      <div class="portada-tit"><div class="portada-txt"><small>Club Natación Axarquía</small><h1>Rankings</h1><p>Nuestros nadadores frente a los de Málaga, Andalucía y España. Temporadas 25-26 y 26-27</p></div></div>
    </div>
    ${rankingsNavHTML('rankings')}
    <details class="note note-corta"><summary><b>Cómo funciona:</b> ranking por año o categoría, como en la RFEN. Toca «Cambiar» para elegir ›</summary>
      <p>El ranking es por año de nacimiento o por categoría (Prebenjamín 2018-19 · Benjamín 2016-17 · Alevín 2014-15 · Infantil 2012-13 · Júnior 2009-11) y <b>Absoluto = todas las edades</b>. Los nadadores del club salen resaltados en amarillo (el tuyo, con una barra). Pulsa una línea para ver el resto de sus datos y, si es del club, su ficha.</p></details>
    <div class="flt">${filtrosBarra(`<b>${g === 'M' ? 'Masculino' : 'Femenino'}</b> · ${scTxt(sc)} · <b>${esc(ev)}</b> · ${NIVEL_NOM[lv]} · <b>${RK_PISCINAS.find(x => x[0] === pl)[1]}</b>`,
      `<p class="fbar-ayuda">Elige sexo, año o categoría, prueba, piscina y nivel. Cuando termines, toca «Ver ranking».</p><div class="fgrid">${chipsSel('g', 'Sexo', [['M', 'Masculino'], ['F', 'Femenino']], g)}${selHTML('sc', 'Año o categoría', [...years.map(a => [a, a]), ...cats.map(a => [a, scTxt(a)])], sc)}</div>
      ${pruebaSel('ev', pruebas, ev, Object.fromEntries(pruebas.map(x => [x, ((((listas || {})[`${g}|${sc}|${x}`]) || {})['t' + lv] || 0) + ' nad.'])), 'Prueba', true)}
      <div class="fgrid">${chipsSel('pl', 'Piscina', RK_PISCINAS, pl)}</div>
      <div class="fgrid">${chipsSel('lv', 'Nivel', LV.map(([k, l]) => [k, l]), lv)}</div>`, 'rk', true, 'Ver ranking')}</div>
    ${L ? rkTuNadadorHTML(L[lv], lv, ev, sc) : ''}
    ${L ? PANEL.tira(L[lv], L['t' + lv], `${esc(ev)}, ${scTxt(sc)}, ${NIVEL_NOM[lv]}, ${RK_PL_TXT[pl]}`) : ''}
    <div class="card">${tabla}</div>
    <p class="tiny muted" style="margin-top:10px">¿Buscas a los más rápidos de la historia del club? Están en <a href="#club/${BEN ? BEN.cat : 'ALE'}/records">Ranking histórico del club</a>.</p>`;
  app.querySelectorAll('[data-rk-ir]').forEach(b => b.onclick = () => { const el = app.querySelector('.rk-r.sid-' + b.dataset.rkIr); if (!el) return;
    irAElemento(el); el.classList.add('rk-flash'); setTimeout(() => el.classList.remove('rk-flash'), 2200); });

  rkBind(app);
  onChips(app, 'g', v => go({g: v, sc: '', ev: ''}));
  onChips(app, 'sc', v => go({sc: v}));
  onChips(app, 'ev', v => go({ev: v}));
  onChips(app, 'lv', v => go({lv: v}));
  onChips(app, 'pl', v => go({pl: v}));
}
