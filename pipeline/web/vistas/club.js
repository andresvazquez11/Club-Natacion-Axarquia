/* Club: categorías con los dos sexos juntos + filtros de sexo, año y nombre */
function swCard(s, k) {
  const e = s.evEs, r = (e && e.rk.y) || {};
  const logros = [];
  const t10 = s.ev.filter(x => x.rk.y && x.rk.y.es && x.rk.y.es[0] <= 10).length;
  const ma1 = s.ev.filter(x => x.rk.y && x.rk.y.ma && x.rk.y.ma[0] == 1).length;
  // top-10 en campeonatos (entre los de su año), separados por campeonato
  const cto = lv => (DATA.destacados || []).filter(x => x.id === s.id && x.lv === lv).length;
  const ctoEs = cto('es'), ctoAn = cto('an');
  const veces = n => n === 1 ? '1 vez' : `${n} veces`;
  if (ctoEs) logros.push(`<span class="tag gold" title="Veces que ha quedado entre los 10 primeros de su año en un Campeonato de España">${FLAG_ES} ${ico('copa')}Top-10 en Cto. España: ${veces(ctoEs)}</span>`);
  if (ctoAn) logros.push(`<span class="tag" title="Veces que ha quedado entre los 10 primeros de su año en un Campeonato de Andalucía">${FLAG_AN} ${ico('copa')}Top-10 en Cto. Andalucía: ${veces(ctoAn)}</span>`);
  if (t10) logros.push(`<span class="tag" title="Pruebas en las que está entre los 10 mejores de España de su año, con su mejor marca">${FLAG_ES} ${ico('barras')}Top-10 ranking España: ${t10} ${t10 === 1 ? 'prueba' : 'pruebas'}</span>`);
  if (ma1) logros.push(`<span class="tag" title="Pruebas en las que tiene la mejor marca de Málaga de su año">${MA_DOT} ${ico('barras')}Nº1 ranking Málaga: ${ma1} ${ma1 === 1 ? 'prueba' : 'pruebas'}</span>`);
  return `<a class="card link sw ${s.benicio ? 'ben' : ''}" href="${fichaHref(s)}" style="text-decoration:none">
    <div class="sw-top"><div><div class="sw-n"><span class="of">${k + 1}.</span> ${esc(s.n)}${s.benicio ? ' ★ ' : ''}${ctoTag(s)}</div>
      <div class="sw-m">${s.y}${s.cy ? ` · ${s.cy}º año` : ''} · ${s.np} pruebas · ${s.best} pts</div></div><span class="sw-g" title="${SEXO_TXT[s.g]}">${SEXO[s.g]}</span></div>
    ${e ? `<div class="sw-best">Mejor puesto en España: <b>${e.e}</b> · <b class="t-nad">${fmt(e.cs)}</b> ${dtag(e.date)}</div>
    <div class="sw-lv">${LV.map(([lv, l]) => `<div><small class="lv-${lv}">${l}</small>${r[lv] ? posB(r[lv][0], r[lv][1]) : '—'}</div>`).join('')}</div>` : ''}
    ${logros.length ? `<div class="tags">${logros.join('')}</div>` : ''}</a>`;
}

/* Club → tres pestañas: Nadadores · Relevos · Récords (#club/ALE, #club/ALE/relevos, #club/ALE/records) */
const CLUB_TABS = [['nadadores', 'Nadadores'], ['relevos', 'Relevos'], ['records', 'Histórico'], ['historia', 'Temporadas']];
function vistaClub(app, p) {
  if (!p.cat && !p.tab) return clubInicio(app);
  if (p.cat === 'pelicula') return PELI.vista(app);
  const tab = CLUB_TABS.find(t => t[0] === p.tab) ? p.tab : 'nadadores';
  const cats = tab === 'relevos' ? DATA.cats.filter(c => REL.cats.find(r => r.key === c.key)) : DATA.cats;
  const c = cats.find(x => x.key === p.cat) || cats.find(x => x.key === (BEN && BEN.cat)) || cats.find(x => x.key === 'ALE') || cats[0];
  const tabsHTML = `<nav class="tabs ctabs">${CLUB_TABS.map(([k, l]) => `<a href="#club/${c.key}${k === 'nadadores' ? '' : '/' + k}" class="${k === tab ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
  const cabe = {nadadores: ['Nadadores', 'Todos los nadadores del club por categoría. Los puestos son siempre <b>entre los de su mismo sexo y año</b>.'],
    relevos: ['Relevos', 'Los mejores relevos que podría formar el club en cada categoría y en qué puesto quedarían frente a los demás clubes.'],
    records: ['Ranking histórico del club', 'Solo nadadores del club, desde 2013: los más rápidos de cada prueba con la edad que tenían entonces. Para verlos frente a los de Málaga, Andalucía y España, ve a <a href="#rankings">Rankings</a>.'],
    historia: ['El club, temporada a temporada', 'Cómo le ha ido desde la 13-14: nadadores, resultados, categorías y nadadores destacados.']}[tab];
  // al llegar desde «Sus relevos» de una ficha, un único «Volver» a esa ficha; si no, a Club
  const desdeFicha = tab === 'relevos' && p.r && /^#(mi|nadador)\b/.test(hashAnterior || '');
  const atras = desdeFicha ? `<a class="volver" href="${esc(hashAnterior)}">${ico('flecha-atras')}Volver a su ficha</a>`
    : `<a class="volver" href="#club">${ico('flecha-atras')}Club</a>`;
  const head = `${atras}<div class="hd" style="margin-top:10px"><div><h1>${cabe[0]}</h1><p>${cabe[1]}</p></div></div>${tabsHTML}`;
  if (tab === 'relevos') return clubRelevos(app, p, c, cats, head);
  if (tab === 'records') return clubRecords(app, p, c, head);
  if (tab === 'historia') return clubHistoria(app, p, head);
  clubNadadores(app, p, c, head);
}

function clubNadadores(app, p, c, head) {
  const g = p.g || 'all', y = p.y || 'all', o = ORDEN_NAD[p.o] ? p.o : 'imp';
  const base = c.ids.map(id => SW[String(id)]);
  const list = base.filter(s => (g === 'all' || s.g === g) && (y === 'all' || String(s.y) === String(y)))
                   .sort(ORDEN_NAD[o]);
  const go = (x) => { const q = Object.assign({g, y, o}, x); location.hash = `#club/${x.cat || c.key}?g=${q.g}&y=${q.y}&o=${q.o}`; };
  const k = kpisClub(list), sc = cmpScope(c.key, g);
  // el detalle de cada cifra es por categoría y sexo: con un año filtrado las cifras no se abren
  const ds = st => y === 'all' ? `data-stat="${st}|${sc}"` : '';
  const VER = 20;

  app.innerHTML = `${head}
    <div class="flt"><span class="flt-l">Categoría</span>${chipsHTML('cat', DATA.cats.map(x => [x.key, `${x.label} <span class="n">${catYrs(x)}</span>`, x.ids.filter(id => g === 'all' || SW[String(id)].g === g).length]), c.key)}</div>
    <div class="grid g2" style="gap:6px 12px">
    <div class="flt"><span class="flt-l">Sexo</span>${chipsHTML('g', [['all', 'Todos', base.filter(s => y === 'all' || String(s.y) === String(y)).length], ...['M', 'F'].map(x => [x, x === 'M' ? 'Chicos' : 'Chicas', base.filter(s => s.g === x && (y === 'all' || String(s.y) === String(y))).length])], g)}</div>
      <div class="flt"><span class="flt-l">Año</span>${chipsHTML('y', [['all', 'Todos', base.filter(s => g === 'all' || s.g === g).length], ...c.yrs.map(yr => [yr, c.key === 'ABS' ? String(yr) : `${yr} <span class="n">${Math.max(...c.yrs) - yr + 1}º año</span>`, base.filter(s => s.y === yr && (g === 'all' || s.g === g)).length])], y)}</div>
    </div>
    <div class="kpis k5" style="margin:4px 0 14px">
      <button class="kpi hl" ${ds('sw|')}><b>${list.length}</b><span>nadadores</span>${y === 'all' ? '<span class="vd">Ver detalle ›</span>' : ''}</button>
      <button class="kpi" ${ds('pos|es10')}><b>${k.t10}</b><span>top-10 ranking España</span>${y === 'all' ? '<span class="vd">Ver detalle ›</span>' : ''}</button>
      <button class="kpi" ${ds('pos|an3')}><b>${k.podAn}</b><span>top-3 ranking Andalucía</span>${y === 'all' ? '<span class="vd">Ver detalle ›</span>' : ''}</button>
      <button class="kpi" ${ds('pos|ma1')}><b>${k.oroMa}</b><span>nº1 ranking Málaga</span>${y === 'all' ? '<span class="vd">Ver detalle ›</span>' : ''}</button>
      <button class="kpi cto" ${ds('cto|3')}><b>${k.ctoPod}</b><span>podios en campeonatos</span>${y === 'all' ? '<span class="vd">Ver detalle ›</span>' : ''}</button>
    </div>
    <div class="flt"><span class="flt-l">Ordenar por</span>${chipsHTML('o', ORDEN_NAD_TXT, o)}</div>
    ${o === 'imp' ? `<p class="tiny muted" style="margin:-4px 0 10px">Importancia: primero quien ha nadado un Campeonato de España ${FLAG_ES}, después su mejor puesto en el ranking de España y, a igualdad, los puntos.</p>` : ''}
    <input class="search" id="q" type="search" placeholder="Buscar nadador por nombre…" autocomplete="off">
    <div class="swl" id="swl" style="margin-top:12px"></div>
    <div id="swl-mas"></div>

    <h2 class="st">${ico('barras')}Cómo está el club en ${c.label}${g === 'all' ? '' : ' ' + SEXO_TXT[g].toLowerCase()}</h2>
    ${cmpCard(sc, ` en ${c.label}${g === 'all' ? '' : ' ' + SEXO_TXT[g].toLowerCase()}`, 'Puesto frente al resto de clubes', `Nacidos en ${c.key === 'ABS' ? '2008 y antes' : c.yrs.join(', ')}${g === 'all' ? ', chicos y chicas' : ''}: cuántas veces mete cada club a un nadador entre los 8 mejores de su año en cada prueba.`)}`;

  let todos = false;
  const pinta = (q) => {
    const qq = sinAc((q || '').trim());
    const L = list.filter(s => !qq || sinAc(s.n).includes(qq));
    const ver = todos || qq ? L : L.slice(0, VER);
    document.getElementById('swl').innerHTML = L.length ? ver.map((s, k) => swCard(s, k)).join('') : '<p class="empty">Ningún nadador con esos filtros.</p>';
    document.getElementById('swl-mas').innerHTML = ver.length < L.length ? `<p style="margin-top:12px;text-align:center"><button class="btn ghost" id="ver-mas">Ver los ${L.length} nadadores</button></p>` : '';
    const b = document.getElementById('ver-mas'); if (b) b.onclick = () => { todos = true; pinta(document.getElementById('q').value); };
  };
  pinta(''); cmpBind(app);
  document.getElementById('q').oninput = ev => pinta(ev.target.value);
  onChips(app, 'cat', v => go({cat: v, y: 'all'}));
  onChips(app, 'g', v => go({g: v}));
  onChips(app, 'y', v => go({y: v}));
  onChips(app, 'o', v => go({o: v}));
}

/* ── Relevos ──
   pl = 'mix' (25 y 50 m juntas, predeterminado: todo convertido a 50 m con la tabla de la RFEN),
   '50m' o '25m' (solo marcas de esa piscina). En 'mix' cada relevista lleva [.., marca original, su piscina, equivalente en 25 m]. */
/* Debajo del equipo de estilos: por qué cada uno va donde va (el más rápido de un estilo puede hacer más falta en otro) */
function relPorqueHTML(c, r, pl, modo) {
  const e = ev => strokeOf(ev).toLowerCase(), L = relPorque(c, r, pl, modo);
  return `<div class="rel-pq"><b>Por qué este reparto</b>${L.length ? L.map(x => `<p>En ${e(x.ev)}, ${x.s.g === 'F' ? 'la más rápida' : 'el más rápido'} es ${corto(x.s.n)} (${pl === 'mix' ? '≈ ' : ''}${fmt(x.t)}), pero va a ${e(x.va)}: ${x.mas === null ? 'si no, no habría equipo completo' : x.mas > 0 ? `así el equipo gana ${difH(-x.mas)}` : 'el tiempo del equipo sería el mismo'}.</p>`).join('')
    : `<p>Cada estilo lo nada ${r.g === 'F' ? 'la más rápida' : r.g === 'M' ? 'el más rápido' : 'el chico o la chica más rápidos'} de la categoría.</p>`}</div>`;
}
function relCard(c, r, pl, lv, modo) {
  const P = relCalc(c, r, pl, modo), L = P.lv[lv], completo = !!P.tot, mix = pl === 'mix';
  const nadLink = (pid, n) => SW[String(pid)] ? `<a class="sw-l ${SW[String(pid)].benicio ? 'sun' : ''}" href="${fichaHref(SW[String(pid)])}">${SW[String(pid)].benicio ? '★ ' : ''}${esc(n)}</a>` : esc(n);
  const posTxt = LV.map(([k, l]) => P.lv[k].pos ? `<span class="rel-pos"><small class="lv-${k}">${l}</small>${posB(P.lv[k].pos, P.lv[k].t)}</span>` : '').join('');
  const minUna = (m, t, lbl) => t <= m ? `<span class="good"><b>✓</b> ${lbl}: ${fmt(m)}</span>` : `${lbl}: <b>${fmt(m)}</b> · le faltan ${faltaH(t - m)}`;
  const minTxt = !P.min ? '' : !completo ? `Mínima Cto. de España (suma): ${mix ? `<b>${fmt(P.min['50m'])}</b> (50 m) · <b>${fmt(P.min['25m'])}</b> (25 m)` : `<b>${fmt(P.min)}</b>`}`
    : mix ? `Mínima Cto. de España (suma) · ${minUna(P.min['50m'], P.tot, '50 m')}${P.tot25 ? ' · ' + minUna(P.min['25m'], P.tot25, '25 m') : ''}`
    : `Mínima Cto. de España (suma) · ${minUna(P.min, P.tot, pl.replace('m', ' m'))}`;
  const eq = P.eq.map((x, k) => `<tr><td class="small muted rel-po">${r.tipo === 'E' ? strokeOf(x[2]) : 'Posta ' + (k + 1)}</td>
      <td>${nadLink(x[0], x[1])}<div class="${SW[String(x[0])] && !x[9] ? 'cmp-l' : ''}" ${SW[String(x[0])] && !x[9] ? cmpAttr(SW[String(x[0])], x[4], '', x[2]) : ''}>${dtag(x[4])}${SW[String(x[0])] && !x[9] ? ' <span class="tiny sun">ver competición ›</span>' : ''}</div>${x[9] ? '<span class="rel-m">provisional</span>' : x[8] && modo === 'act' ? '<span class="rel-m">sin nadarla esta temporada</span>' : ''}</td>
      ${mix ? `<td class="num"><b>${fmt(x[5])}</b> <span class="of">${x[6]}</span><div class="tiny muted">${x[6] === '50m' ? (x[7] ? `≈ ${fmt(x[7])} en 25 m` : '') : `≈ ${fmt(x[3])} en 50 m`}</div></td>`
            : `<td class="num"><b>${fmt(x[3])}</b></td>`}</tr>`).join('');
  const falta = P.falta.length ? `<details class="rel-det"><summary>Quién puede entrar <span class="of">(${P.falta.length})</span></summary>
      <table class="rt" style="margin-top:6px">${P.falta.map(f => { const s = SW[String(f[0])];
        return `<tr class="${s && s.benicio ? 'me' : ''}"><td>${s ? nadLink(f[0], s.n) : ''}<div class="tiny muted">${r.tipo === 'E' ? 'posta de ' + strokeOf(f[1]).toLowerCase() : f[1]}</div></td>
          <td class="num">${f[2] ? (mix && f[5] ? `${fmt(f[5])} <span class="of">${f[6]}</span><div class="tiny muted">≈ ${fmt(f[2])} en 50</div>` : fmt(f[2])) : '<span class="muted">sin marca</span>'}</td>
          <td class="num small">${f[3] === null ? '<span class="good">con cualquier marca entraría</span>' : f[4] !== null && f[4] <= 0 ? '<span class="good">entra ya</span>' : `necesita <b>${mix ? '≈ ' : ''}${fmt(f[3])}</b>${mix ? ' <span class="of">en 50</span>' : ''}${f[4] !== null ? `<div class="tiny">le faltan ${faltaH(f[4])}</div>` : ''}`}</td></tr>`; }).join('')}</table>
      <p class="tiny muted" style="margin-top:6px">«Necesita»: con ese tiempo o mejor, el relevo del club sería más rápido con él o ella dentro.</p></details>` : '';
  const clubes = L.rows.length ? `<details class="rel-det"><summary>Mejores clubes · ${LV.find(x => x[0] === lv)[1]}</summary>
      <table class="rt" style="margin-top:6px">${L.rows.map((x, k) => (k && x[0] - L.rows[k - 1][0] > 1 ? '<tr class="sep"><td colspan="3">· · ·</td></tr>' : '') +
        `<tr class="${x[3] ? 'me' : ''}"><td style="width:44px">${posB(x[0])}</td><td>${club(x[1])}</td><td class="num"><b>${mix ? '≈ ' : ''}${fmt(x[2])}</b></td></tr>`).join('')}</table>
      ${mix ? '<p class="tiny muted" style="margin-top:4px">Tiempos equivalentes en piscina de 50 m.</p>' : ''}</details>` : '';
  return `<div class="card rel ${eq && P.eq.some(x => SW[String(x[0])] && SW[String(x[0])].benicio) ? 'ben' : ''}" id="rel-${relId(r)}">
    <div class="bar-row" style="margin:0 0 6px"><h3 style="margin:0">${r.n}${r.cto ? `<div class="tiny muted" style="font-weight:600">${esc(r.cto)}</div>` : ''}</h3>
      ${completo ? (mix ? `<span class="rel-tot2"><b class="t-nad rel-tot">≈ ${fmt(P.tot)}</b><small>en 50 m${P.tot25 ? ` · ≈ ${fmt(P.tot25)} en 25 m` : ''}</small></span>` : `<b class="t-nad rel-tot">${fmt(P.tot)}</b>`)
        : `<span class="small bad">Faltan ${4 - P.eq.length} relevista${4 - P.eq.length > 1 ? 's' : ''}</span>`}</div>
    ${completo ? `<div class="rel-poss">${posTxt}</div>` : `<p class="small muted">El club no tiene ${r.g === 'X' ? '2 chicos y 2 chicas' : '4 nadadores'} con marca en estas pruebas${mix ? '' : ` en piscina de ${pl.replace('m', ' m')}`} en los últimos 14 meses.</p>`}
    ${minTxt ? `<p class="small" style="margin:6px 0">${minTxt}</p>` : ''}
    ${eq ? `<table class="rt">${eq}</table>` : ''}
    ${completo && r.tipo === 'E' ? relPorqueHTML(c, r, pl, modo) : ''}
    ${completo ? clubes : ''}${falta}</div>`;
}

/* Lee los resultados provisionales y, si cambia algo, rehace la página sin moverla */
function relAlDia(app) {
  const h = location.hash, marca = app.firstElementChild;
  relCargarProv().then(si => { if (!si || location.hash !== h || app.firstElementChild !== marca) return; const y = window.scrollY; route(); window.scrollTo(0, y); });
}
function clubRelevos(app, p, c, cats, head) {
  const R = REL.cats.find(x => x.key === c.key);
  const pl = ['50m', '25m'].includes(p.pl) ? p.pl : 'mix', lv = ['ma', 'an', 'es'].includes(p.lv) ? p.lv : 'an', modo = p.m === 'act' ? 'act' : '14m';
  const gs = ['M', 'F', 'X'].includes(p.gs) ? p.gs : 'all';
  const go = o => { const q = Object.assign({pl, lv, gs, m: modo}, o); location.hash = `#club/${o.cat || c.key}/relevos?pl=${q.pl}&lv=${q.lv}&gs=${q.gs}&m=${q.m}${p.r && !o.cat ? '&r=' + p.r : ''}`; };
  const grupo = (g, t) => { if (gs !== 'all' && gs !== g) return '';
    const rs = R.rel.filter(r => r.g === g && r.of), otros = R.rel.filter(r => r.g === g && !r.of);
    if (!rs.length && !otros.length) return '';
    return `<h2 class="st">${t}</h2>${rs.length ? `<div class="grid g2">${rs.map(r => relCard(c, r, pl, lv, modo)).join('')}</div>`
        : `<p class="small muted">${g === 'X' ? `En ${esc(c.label.toLowerCase())} no hay relevos mixtos en los Campeonatos de Andalucía ni de España.` : ''}</p>`}
      ${otros.length ? `<details class="card rel-otros" style="margin-top:10px" ${p.r && otros.some(r => relId(r) === p.r) ? 'open' : ''}><summary class="sun" style="cursor:pointer;font-weight:800">Otros mixtos · trofeos y ligas <span class="of">(${otros.length})</span></summary>
        <p class="tiny muted" style="margin:6px 0 10px">No están en los Campeonatos de Andalucía ni de España, pero se nadan en trofeos, ligas y el Campeonato de Andalucía de Clubes.</p>
        <div class="grid g2">${otros.map(r => relCard(c, r, pl, lv, modo)).join('')}</div></details>` : ''}`; };
  const n = g => R ? R.rel.filter(r => (g === 'all' || r.g === g) && r.of).length : 0;
  app.innerHTML = `${head}
    <div class="note">${modo === 'act' ? `<b>Quién nadaría hoy cada relevo</b>, con la mejor marca de <b>esta temporada</b> de cada nadador. Si alguien aún no ha nadado esa prueba esta temporada, cuenta la de la anterior y se avisa. Se rehace solo con cada competición, también con resultados provisionales.` : `Con la mejor marca de cada nadador en los <b>últimos 14 meses</b> (desde el ${dfmt(REL.desde)}): es la que vale para inscribir el relevo. Se rehace solo con cada competición, también con resultados provisionales.`}
      <details style="margin-top:4px"><summary class="sun" style="cursor:pointer">Más información</summary>El puesto se calcula haciendo lo mismo con todos los clubes; los resultados provisionales solo se suman a los nuestros hasta que la RFEN los publica. La RFEN no publica un ranking de relevos de clubes. Para inscribir un relevo en los Campeonatos de Andalucía de invierno se usa la suma de las marcas individuales de los 4 relevistas (circular FAN NAT.01/26).
        Con <b>«25 y 50 m juntas»</b> cada marca se convierte a la otra piscina sumando o restando los segundos de la tabla de la RFEN, así se elige a los mejores aunque hayan nadado en piscinas distintas; es orientativo, para inscribir cuenta la marca real.
        ${R && R.fuente ? `Mínimas: ${R.fuente}${c.key === 'INF' ? '; las de 2027 aún no se han publicado' : ''}.` : ''}</details></div>
    <div class="flt"><span class="flt-l">Categoría</span>${chipsHTML('cat', cats.map(x => [x.key, `${x.label} <span class="n">${catYrs(x)}</span>`]), c.key)}</div>
    <div class="flt"><span class="flt-l">Relevos</span>${chipsHTML('gs', [['all', 'Todos', n('all')], ['M', 'Masculino', n('M')], ['F', 'Femenino', n('F')], ['X', 'Mixtos', n('X')]], gs)}</div>
    <div class="flt"><span class="flt-l">Marcas</span><div class="seg" data-rmo><button data-v="14m" class="${modo === '14m' ? 'on' : ''}">Mejor en 14 meses</button><button data-v="act" class="${modo === 'act' ? 'on' : ''}">Las de ahora</button></div></div>
    <div class="flt"><span class="flt-l">Piscina</span><div class="seg" data-rpl><button data-v="mix" class="${pl === 'mix' ? 'on' : ''}">25 y 50 m juntas</button><button data-v="50m" class="${pl === '50m' ? 'on' : ''}">Solo 50 m</button><button data-v="25m" class="${pl === '25m' ? 'on' : ''}">Solo 25 m</button></div></div>
    <div class="flt"><span class="flt-l">Comparar con los clubes de</span><div class="seg" data-rlv2>${LV.map(([k, l]) => `<button data-v="${k}" class="${k === lv ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    ${pl === 'mix' ? '<p class="tiny muted" style="margin:-2px 0 8px">Cada relevista con su marca real y su piscina; el tiempo del equipo, en su equivalente en 50 m y en 25 m.</p>' : ''}
    ${R ? grupo('M', 'Masculino') + grupo('F', 'Femenino') + grupo('X', 'Mixtos <span class="muted small">· 2 chicos y 2 chicas</span>') : '<p class="empty">Esta categoría no tiene relevos.</p>'}
    <p class="tiny muted" style="margin-top:12px">Relevos de los programas 26-27 de los Campeonatos de Andalucía (FAN) y de España (RFEN). Debajo de cada relevo se indica en qué campeonato se nada; los demás mixtos están en «Otros mixtos · trofeos y ligas». En los relevos de estilos el orden es espalda, braza, mariposa y libre, y se busca el reparto más rápido. </p>${convNota()}`;
  // llegada desde la ficha (Objetivos): se abre y resalta ese relevo
  const foco = p.r && document.getElementById('rel-' + p.r);
  if (foco) { foco.classList.add('foco'); foco.querySelectorAll('details').forEach(d => d.open = true);
    setTimeout(() => irAElemento(foco, false), 0); }
  onChips(app, 'cat', v => go({cat: v}));
  onChips(app, 'gs', v => go({gs: v}));
  app.querySelectorAll('[data-rmo] button').forEach(b => b.onclick = () => go({m: b.dataset.v}));
  relAlDia(app);
  app.querySelectorAll('[data-rpl] button').forEach(b => b.onclick = () => go({pl: b.dataset.v}));
  app.querySelectorAll('[data-rlv2] button').forEach(b => b.onclick = () => go({lv: b.dataset.v}));
}

/* ── Récords del club ── */
const ORD_PRUEBAS = ['50 Libre', '100 Libre', '200 Libre', '400 Libre', '800 Libre', '1500 Libre', '50 Espalda', '100 Espalda', '200 Espalda',
  '50 Braza', '100 Braza', '200 Braza', '50 Mariposa', '100 Mariposa', '200 Mariposa', '100 Estilos', '200 Estilos', '400 Estilos'];
const REC_VISTA = 3;      // marcas a la vista por prueba; el resto (hasta 10) se despliega con «Ver los 10 mejores»
/* Una prueba de Récords: tarjeta con una línea compacta por marca (como los rankings), 3 a la vista y hasta 10 al
   desplegar. L = [[pid, cs, fecha, nombre, año, piscina, …], …] ya ordenada. */
function recPrueba(ev, L, g) {
  const otra = x => x === '50m' ? '25m' : '50m';
  // edad federativa con la que hizo la marca: año en que termina la temporada − año de nacimiento
  const edad = (d, y) => !y ? '' : `${(d && d.length === 10 ? finTemp(d) : 2000 + +String(d).slice(3, 5)) - y} años`;
  const fecha = d => d && d.length === 10 ? dfmt(d) : `temp. ${esc(d)}`;
  const filas = L.map((x, k) => {
    const s = SW[String(x[0])], eq = conv(x[1], x[5], otra(x[5]), g, ev), ed = edad(x[2], x[4] || (s && s.y));
    const fila = rkFila({
      cls: s && s.benicio ? 'yo' : '',
      pos: posB(k + 1),
      nom: esc(s ? s.n : (x[3] || '')),
      sub: [ed, s ? '' : (g === 'F' ? 'Exnadadora' : 'Exnadador')].filter(Boolean).join(' · '),
      marca: fmt(x[1]), pool: x[5],
      det: [['Fecha', fecha(x[2])], ...(eq ? [['En ' + otra(x[5]).replace('m', ' m'), '≈ ' + fmt(eq)]] : [])],
      acc: s ? [['Ver ficha', `href="${fichaHref(s)}"`], ...(x[2] && x[2].length === 10 ? [['Ver competición', cmpAttr(s, x[2], '', ev)]] : [])] : []});
    return k < REC_VISTA ? fila : fila.replace('class="rk-r', 'data-x class="rk-r').replace(/data-x class="(rk-r[^"]*)"/, 'class="$1" data-extra hidden');
  });
  const mas = L.length > REC_VISTA
    ? `<button type="button" class="rec-mas" aria-expanded="false">Ver los ${L.length} mejores</button>` : '';
  return `<div class="card rec" data-ev="${esc(ev)}"><div class="h">${franja(ev)}${esc(ev)}</div>${rkLista(filas)}${mas}</div>`;
}
/* «Ver los 10 mejores» / «Ver solo los 3 mejores» */
function recBind(root) {
  root.querySelectorAll('.rec-mas').forEach(b => b.onclick = () => {
    const abre = b.getAttribute('aria-expanded') !== 'true', n = b.closest('.rec').querySelectorAll('[data-extra]');
    n.forEach(r => { r.hidden = !abre; });
    b.setAttribute('aria-expanded', abre ? 'true' : 'false');
    b.textContent = abre ? `Ver solo los ${REC_VISTA} mejores` : `Ver los ${n.length + REC_VISTA} mejores`; });
}
function clubRecords(app, p, c, head) {
  const recs = DATA.recs || {};
  const catsR = _CATS_REC.filter(([k]) => Object.keys(recs).some(x => x.split('|')[1] === k));   // claves 'E12'… = por edad
  const want = p.cat || c.key, ck = catsR.find(x => x[0] === want) ? want : (catsR.find(x => x[0] === c.key) ? c.key : (catsR[0] || [])[0]);
  const g = p.g === 'F' ? 'F' : p.g === 'M' ? 'M' : (BEN ? BEN.g : 'M');
  const pl = ['50m', '25m'].includes(p.pl) ? p.pl : 'mix';     // por defecto: 25 y 50 m juntas
  // edad dentro de la categoría (edad federativa): '' = toda la categoría
  const EDADES = {PRE: [7, 8, 9], BEN: [10, 11], ALE: [12, 13], INF: [14, 15], JUN: [16, 17, 18], ABS: Array.from({length: 22}, (_, k) => 19 + k)};
  const edadesCat = (EDADES[ck] || []).filter(e => Object.keys(recs).some(k => k.split('|')[1] === 'E' + e && k.startsWith(g + '|')));
  const ed = edadesCat.includes(+p.e) ? +p.e : '';
  const grupo = ed ? 'E' + ed : ck;
  const go = o => { const q = Object.assign({g, pl, e: ed}, o); location.hash = `#club/${o.cat || ck}/records?g=${q.g}&pl=${q.pl}${q.e && !o.cat ? '&e=' + q.e : ''}`; };
  // 25 y 50 m juntas: se ordenan por su equivalente en 50 m (tabla de la RFEN). Las 10 mejores de cada piscina
  // bastan: dentro de una piscina el orden no cambia al convertir.
  const lista = ev => {
    if (pl !== 'mix') return (recs[`${g}|${grupo}|${ev}|${pl}`] || []).map(x => [...x, pl]);
    const todos = ['50m', '25m'].flatMap(q => (recs[`${g}|${grupo}|${ev}|${q}`] || []).map(x => [...x, q, conv(x[1], q, '50m', g, ev)]))
      .filter(x => x[6] !== null).sort((a, b) => a[6] - b[6]);
    const vistos = new Set(); return todos.filter(x => !vistos.has(x[0]) && vistos.add(x[0])).slice(0, 10);
  };
  const filas = ORD_PRUEBAS.map(ev => [ev, lista(ev)]).filter(x => x[1].length);
  app.innerHTML = `${head}
    <div class="flt">${filtrosBarra(`<b>${esc(((catsR.find(x => x[0] === ck) || [])[1]) || '')}</b> · ${ed ? ed + ' años' : 'toda la categoría'} · ${g === 'M' ? 'Chicos' : 'Chicas'}`,
      `<p class="fbar-ayuda">Elige categoría (la edad que tenía el nadador al hacer la marca), edad y sexo. Cuando termines, toca «Ver ranking».</p>
       <div class="fgrid">${selHTML('cat', 'Categoría', catsR.map(([k, l, e]) => [k, `${l} (${e})`]), ck)}
       ${edadesCat.length > 1 ? selHTML('ed', 'Edad (federativa)', [['', 'Toda la categoría'], ...edadesCat.map(e => [e, `${e} años`])], ed) : ''}
       ${chipsSel('rg', 'Sexo', [['M', 'Chicos'], ['F', 'Chicas']], g)}
       </div>`, 'rec', true, 'Ver ranking')}</div>
    <div class="flt"><span class="flt-l">Piscina</span><div class="seg" data-rpl><button data-v="mix" class="${pl === 'mix' ? 'on' : ''}">25 y 50 m juntas</button><button data-v="50m" class="${pl === '50m' ? 'on' : ''}">Solo 50 m</button><button data-v="25m" class="${pl === '25m' ? 'on' : ''}">Solo 25 m</button></div></div>
    ${pl === 'mix' ? '<p class="tiny muted" style="margin:-2px 0 8px">Ordenadas por su equivalencia entre piscinas (tabla de la RFEN). Cada marca con su piscina real y, entre paréntesis, su equivalente en la otra.</p>' : ''}
    <div data-historias-cna></div>
    ${filas.length ? `<p class="tiny muted" style="margin:0 0 8px">Las 3 mejores de cada prueba; pulsa «Ver los 10 mejores» para desplegar el resto y cada línea para ver fecha, equivalencia y competición.</p>
      ${filas.map(([ev, L]) => recPrueba(ev, L, g)).join('')}`
      : '<p class="empty">No hay marcas del club en esta categoría y piscina.</p>'}
    <p class="tiny muted" style="margin-top:10px">Récords con todas las marcas hechas con el club que tiene la RFEN, desde la temporada 13-14, también de nadadores que ya no están en el club (su nombre sale sin enlace). Categoría según su edad federativa en esa temporada: prebenjamín 8-9 años, benjamín 10-11, alevín 12-13, infantil 14-15, junior 16-18 y absoluto 19 o más. Junto a cada marca, la edad federativa que tenía (año en que termina la temporada − año de nacimiento, como cuenta la federación). La conversión entre piscinas es orientativa: los récords oficiales son por piscina.</p>${convNota()}`;
  onChips(app, 'cat', v => go({cat: v}));
  onChips(app, 'rg', v => go({g: v}));
  app.querySelectorAll('[data-rpl] button').forEach(b => b.onclick = () => go({pl: b.dataset.v}));
  onChips(app, 'ed', v => go({e: v}));
  rkBind(app); recBind(app); historiasCNA(app,{g,grupo,pl});
}
const _CATS_REC = [['PRE', 'Prebenjamín', '8-9 años'], ['BEN', 'Benjamín', '10-11'], ['ALE', 'Alevín', '12-13'], ['INF', 'Infantil', '14-15'], ['JUN', 'Junior', '16-18'], ['ABS', 'Absoluto', '19 o más']];

/* ── Historia del club: evolución temporada a temporada y línea de tiempo ── */
const CAT_NOM_PL = {PRE: 'prebenjamines', BEN: 'benjamines', ALE: 'alevines', INF: 'infantiles', JUN: 'júniors', ABS: 'absolutos'};
const CAT_TXT = {PRE: 'Prebenjamín', BEN: 'Benjamín', ALE: 'Alevín', INF: 'Infantil', JUN: 'Junior', ABS: 'Absoluto'};
/* gráfico de una serie por temporada: valores, etiqueta de cada punto, mejor temporada resaltada; invertir = 1º arriba */
function serieHist(H, val, {invertir = false, sufijo = ''} = {}) {
  const movil = window.innerWidth < 600, W = movil ? 400 : Math.max(560, H.length * 82), Hh = 190, P = {l: 10, r: 10, t: 24, b: 30};
  const v = H.map(val), ok = v.filter(x => x !== null && x !== undefined);
  if (!ok.length) return '';
  const mn = Math.min(...ok), mx = Math.max(...ok), rg = (mx - mn) || 1;
  const X = i => P.l + 16 + i * (W - P.l - P.r - 32) / Math.max(1, H.length - 1);
  const Y = x => invertir ? P.t + (x - mn) / rg * (Hh - P.t - P.b) : Hh - P.b - (x - mn) / rg * (Hh - P.t - P.b);
  let g = '', pts = [];
  H.forEach((h, i) => { const x = v[i]; if (!movil || (H.length - 1 - i) % 3 === 0) g += `<text x="${X(i)}" y="${Hh - 10}" fill="rgba(202,240,248,.8)" font-size="${movil ? 12 : 11}" text-anchor="middle">${h.t.slice(0, 2)}-${h.t.slice(2)}</text>`;
    if (x === null || x === undefined) return; pts.push(`${X(i)},${Y(x)}`); });
  g += `<polyline fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" points="${pts.join(' ')}"/>`;
  H.forEach((h, i) => { const x = v[i]; if (x === null || x === undefined) return;
    const top = invertir ? x === mn : x === mx;
    g += `<g data-ht="${h.t}" style="cursor:pointer"><title>${h.t.slice(0, 2)}-${h.t.slice(2)}: ${x}${sufijo}</title><circle cx="${X(i)}" cy="${Y(x)}" r="12" class="tip-hit"/>
      <circle cx="${X(i)}" cy="${Y(x)}" r="${top ? 5.5 : 3.8}" fill="${top ? '#ffd60a' : h.curso ? 'rgba(255,255,255,.5)' : '#fff'}" stroke="#023e8a" stroke-width="1.5"/>
      <text x="${X(i)}" y="${Y(x) - 9}" fill="${top ? '#ffd60a' : '#fff'}" font-size="${movil ? 12 : 11}" font-weight="800" text-anchor="middle" class="hist-num">${!movil || top || (H.length - 1 - i) % 3 === 0 && Math.abs(v.indexOf(invertir ? mn : mx) - i) > 1 ? x + sufijo : ''}</text></g>`; });
  return `<svg data-recorrido="${H.length}" class="chart" viewBox="0 0 ${W} ${Hh}" role="img">${g}</svg>`;
}
function clubHistoria(app, p, head) {
  const H = DATA.historia || [];
  if (!H.length) { app.innerHTML = head + '<p class="empty">Sin datos de historia.</p>'; return; }
  head += `<a class="hc-banner" href="#historia"><span>${ico('historia')}</span><div><b>La historia del CNA</b><small>Hitos, récords que resisten, leyendas y quién hace historia hoy · lectura</small></div><i>›</i></a>`;
  const cerr = H.filter(h => !h.curso), mejor = H.find(h => h.mejor);
  const maxN = cerr.reduce((a, h) => h.n > a.n ? h : a, cerr[0]);
  const pod = h => h.cto.es.pod + h.cto.an.pod;
  const tl = x => `${x.slice(0, 2)}-${x.slice(2)}`;
  const nadLink = (pid, n) => SW[String(pid)] ? `<a class="sw-l ${SW[String(pid)].benicio ? 'sun' : ''}" href="${fichaHref(SW[String(pid)])}">${SW[String(pid)].benicio ? '★ ' : ''}${esc(n)}</a>` : `<b>${esc(n)}</b>`;
  const li = (arr, i) => arr.map(t => `<li><i class="ins-i">${i}</i>${esc(t)}</li>`).join('');
  const ORD = ['PRE', 'BEN', 'ALE', 'INF', 'JUN', 'ABS'];
  /* Altas y bajas frente a la temporada anterior: por categoría, por edad y con las listas de nombres plegadas */
  /* Altas y bajas de cada temporada: la 26-27 trae el club al que van (h.mov); las demás se deducen de las listas de nadadores */
  const clavePersona = x => String(x[1]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s+/).filter(Boolean).sort().join(' ') + '|' + x[2];
  const getMov = h => {
    if (h.mov) return h.mov;
    const prev = H[H.indexOf(h) - 1]; if (!prev || !prev.det || !h.det) return null;
    if (!h._mov) { const ant = new Set(prev.det.nad.map(x => x[0])), act = new Set(h.det.nad.map(x => x[0])), f = x => [x[0], x[1], x[2], x[3], x[4], ''];
      const kAnt = new Set(prev.det.nad.map(clavePersona)), kAct = new Set(h.det.nad.map(clavePersona));      // la RFEN a veces cambia el código de un nadador: mismo nombre y año = misma persona
      h._mov = {bajas: prev.det.nad.filter(x => !act.has(x[0]) && !kAct.has(clavePersona(x))).map(f), altas: h.det.nad.filter(x => !ant.has(x[0]) && !kAnt.has(clavePersona(x))).map(f), fin: 2000 + +prev.t.slice(2), dest: false}; }
    return h._mov;
  };
  const NOMS_CAT = n => CAT_TXT[n] || n;
  /* Detalle de cada tarjeta: quién hay detrás del número, con filtro por categoría */
  const detPanel = (h, key) => {
    const D = h.det, fin = 2000 + +h.t.slice(2), N = new Map(D.nad.map(x => [x[0], x]));
    const quien = (pid, extra) => { const x = N.get(pid); if (!x) return `<td>${pid}</td>`; return `<td>${nadLink(pid, x[1])}<div class="tiny muted">${x[2]} ${SEXO[x[3]]} · ${NOMS_CAT(x[4])} · ${fin - x[2]} años${extra || ''}</div></td>`; };
    const cat = pid => (N.get(pid) || [])[4] || '';
    let titulo, nota, filas = [], conCats = true;
    if (key === 't10') { titulo = 'Pruebas en el top-10 de España'; nota = 'Mejor marca de cada nadador en cada prueba, comparada con todos los nacidos en su año.';
      filas = [...D.t10].sort((a, b) => a[2] - b[2] || a[3] - b[3]).map(x => [cat(x[0]), `<tr data-c="${cat(x[0])}">${quien(x[0])}<td>${esc(x[1])} <b>${fmt(x[4])}</b></td><td class="num">${posB(x[2], x[3])}<div class="tiny muted">España</div></td></tr>`]); }
    else if (key === 'an3') { titulo = 'Pruebas en el top-3 de Andalucía'; nota = 'Puesto entre los andaluces nacidos en su año.';
      filas = [...D.an3].sort((a, b) => a[2] - b[2]).map(x => [cat(x[0]), `<tr data-c="${cat(x[0])}">${quien(x[0])}<td>${esc(x[1])} <b>${fmt(x[3])}</b></td><td class="num">${posB(x[2])}<div class="tiny muted">Andalucía</div></td></tr>`]); }
    else if (key === 'ma1') { titulo = 'Pruebas con el nº 1 de Málaga'; nota = 'El mejor de la provincia de su año en esa prueba.';
      filas = [...D.ma1].sort((a, b) => a[1].localeCompare(b[1])).map(x => [cat(x[0]), `<tr data-c="${cat(x[0])}">${quien(x[0])}<td>${esc(x[1])} <b>${fmt(x[2])}</b></td><td class="num">${posB(1)}<div class="tiny muted">Málaga</div></td></tr>`]); }
    else if (key === 'pod') { titulo = 'Podios en campeonatos de Andalucía y España'; nota = 'Puesto real en la competición entre los nacidos en su año.';
      filas = D.cto.filter(x => x[3] <= 3).sort((a, b) => (a[5] === 'es' ? 0 : 1) - (b[5] === 'es' ? 0 : 1) || a[3] - b[3] || a[0].localeCompare(b[0])).map(x => [cat(x[1]), `<tr data-c="${cat(x[1])}">${quien(x[1])}<td>${esc(x[2])}<div class="tiny muted">${x[5] === 'es' ? FLAG_ES : FLAG_AN} ${esc(x[6])} · ${dfmt(x[0])}</div></td><td class="num">${posB(x[3], x[4])}</td></tr>`]); }
    else if (key === 'comps') { titulo = 'Competiciones del club'; nota = 'Competiciones con marcas de nadadores del club esta temporada.'; conCats = false;
      filas = D.comps.map(x => ['', `<tr><td>${esc(x[0])}<div class="tiny muted">${dfmt(x[1])}</div></td><td class="num">${x[3]} nadadores<div class="tiny muted">${x[2]} marcas</div></td></tr>`]); }
    else { titulo = 'Nadadores de la temporada'; nota = 'Todos los que compitieron con el club.';
      filas = D.nad.map(x => [x[4], `<tr data-c="${x[4]}">${quien(x[0])}<td class="tiny">${x[5] ? x[5] + ' top-10' : ''}${x[6] ? ' · ' + x[6] + ' top-3 AND' : ''}${x[7] ? ' · ' + x[7] + ' nº1 MÁL' : ''}</td><td class="num">${x[8] ? x[8] + ' podios' : ''}</td></tr>`]); }
    const cuenta = {}; filas.forEach(f => cuenta[f[0]] = (cuenta[f[0]] || 0) + 1);
    const chips = conCats ? `<div class="chips mov-chips"><button type="button" class="chip on" data-dc="">Todos <span class="n">${filas.length}</span></button>${ORD.filter(c => cuenta[c]).map(c => `<button type="button" class="chip" data-dc="${c}">${NOMS_CAT(c)} <span class="n">${cuenta[c]}</span></button>`).join('')}</div>` : '';
    return `<div class="card" style="margin:10px 0"><h4 style="margin:0 0 2px">${titulo} <span class="muted small">· ${tl(h.t)} · ${filas.length}</span></h4><p class="tiny muted" style="margin:0 0 6px">${nota}</p>
      ${filas.length ? chips + `<div class="tw"><table class="rt">${filas.map(f => f[1]).join('')}</table></div>` : '<p class="empty">Sin datos.</p>'}</div>`;
  };
  const movPanel = (h, prev, m) => {
    const B = m.bajas, A = m.altas, fin = m.fin, pc = n => Math.round(n * 100 / Math.max(1, B.length));
    const edad = (x, f) => f - x[2];
    const grandes = B.filter(x => x[4] === 'JUN' || x[4] === 'ABS').length;
    const otroClub = B.filter(x => x[5]).length, sinComp = B.length - otroClub;
    const tasa = ORD.map(c => { const n = prev.cats[c] ? prev.cats[c].n : 0, b = B.filter(x => x[4] === c).length; return {c, n, b, p: n ? b * 100 / n : 0}; }).filter(x => x.n >= 5);
    const peor = tasa.length ? tasa.reduce((a, x) => x.p > a.p ? x : a) : null;
    const edades = {}; B.forEach(x => { const e = edad(x, fin); edades[e] = (edades[e] || 0) + 1; });
    const eMin = Math.min(...Object.keys(edades).map(Number), 99), eMax = Math.max(...Object.keys(edades).map(Number), 0), eMx = Math.max(1, ...Object.values(edades));
    const barras = []; for (let e = eMin; e <= eMax; e++) barras.push(`<div class="mov-col${edades[e] ? ' mov-f' : ''}" ${edades[e] ? `data-l="b" data-f="e:${e}"` : ''} title="${edades[e] || 0} nadadores de ${e} años"><i style="height:${Math.round((edades[e] || 0) / eMx * 100)}%"></i><b>${edades[e] || ''}</b><span>${e}</span></div>`);
    const filaN = (x, f, extra) => `<tr data-c="${x[4]}" data-e="${f - x[2]}" data-o="${x[5] ? 1 : 0}"><td>${SW[String(x[0])] ? nadLink(x[0], x[1]) : esc(x[1])}<div class="tiny muted">${x[2]} ${SEXO[x[3]] || ''} · ${CAT_TXT[x[4]] || x[4]} · ${f - x[2]} años</div></td><td class="tiny">${extra}</td></tr>`;
    const altasCat = ORD.map(c => [c, A.filter(x => x[4] === c).length]).filter(x => x[1]);
    return `<div class="card" style="margin:10px 0">
      <h4 style="margin:0 0 6px">${ico('tendencia')}Quién se va y quién llega <span class="muted small">· frente a la ${tl(prev.t)}</span></h4>
      <ul class="ins">
        <li><i class="ins-i">•</i><b>${B.length} se van</b>: <a class="mov-f" data-l="b" data-f="g">${grandes} (${pc(grandes)} %) son júniors o absolutos</a> (16 años o más) y <a class="mov-f" data-l="b" data-f="p">${B.length - grandes} (${pc(B.length - grandes)} %) son de categorías más pequeñas</a>.</li>
        ${peor ? `<li><i class="ins-i">•</i>La categoría que más pierde, en proporción, es ${CAT_NOM_PL[peor.c] || peor.c}: se van ${peor.b} de ${peor.n} (${Math.round(peor.p)} %).</li>` : ''}
        ${m.dest ? `<li><i class="ins-i">•</i><a class="mov-f" data-l="b" data-f="o">${otroClub} ya compiten con otro club</a> esta temporada; <a class="mov-f" data-l="b" data-f="s">${sinComp} todavía no han competido</a> (puede que vuelvan).</li>` : ''}
        <li><i class="ins-i">•</i><b>${A.length} llegan</b>${altasCat.length ? ': ' + altasCat.map(([c, n]) => `${n} ${CAT_NOM_PL[c] || c}`).join(', ') : ''}${m.dest ? `; ${A.filter(x => x[5]).length} vienen de otro club` : ''}.</li>
      </ul>
      <h4 style="margin:12px 0 4px">Se van, por categoría <span class="muted small">(la de la temporada pasada)</span></h4>
      <div class="tw"><table class="rt"><tr><th>Categoría</th><th class="num">Estaban</th><th class="num">Se van</th><th class="num">%</th><th class="num">Llegan</th></tr>
        ${ORD.map(c => { const n = prev.cats[c] ? prev.cats[c].n : 0, b = B.filter(x => x[4] === c).length, a = A.filter(x => x[4] === c).length;
          return n || a ? `<tr><td><b>${CAT_TXT[c]}</b></td><td class="num">${n}</td><td class="num ${b ? 'bad mov-f' : ''}" ${b ? `data-l="b" data-f="c:${c}"` : ''}>${b}</td><td class="num">${n ? Math.round(b * 100 / n) + ' %' : '—'}</td><td class="num ${a ? 'good mov-f' : ''}" ${a ? `data-l="a" data-f="c:${c}"` : ''}>${a}</td></tr>` : ''; }).join('')}</table></div>
      <p class="tiny muted" style="margin:4px 0 0">Pulsa un número, una barra o una frase para ver esos nombres. La categoría de «Llegan» es la de esta temporada; la de «Se van», la de la anterior.</p>
      <h4 style="margin:12px 0 4px">Se van, por edad</h4><div class="mov-edades">${barras.join('')}</div>
      <details class="rel-det" style="margin-top:10px" data-lista="b" data-n="${B.length}"><summary>Ver quién se va (${B.length})</summary><div class="mov-filtro tiny" hidden></div>
        <table class="rt">${[...B].sort((a, b) => a[2] - b[2]).map(x => filaN(x, fin, m.dest ? (x[5] ? 'Ahora en ' + esc(x[5]) : 'Aún sin competir') : '')).join('')}</table></details>
      <details class="rel-det" style="margin-top:6px" data-lista="a" data-n="${A.length}"><summary>Ver quién llega (${A.length})</summary><div class="mov-filtro tiny" hidden></div>
        <table class="rt">${[...A].sort((a, b) => a[2] - b[2]).map(x => filaN(x, fin + 1, m.dest ? (x[5] ? 'Viene de ' + esc(x[5]) : 'Sin club anterior en la RFEN') : '')).join('')}</table></details>
      <p class="tiny muted" style="margin:8px 0 0">${h.curso ? 'Temporada en curso: quien aún no ha competido figura como «se va» hasta que lo haga. ' : ''}Se cuentan los nadadores con alguna marca en la temporada; «se va» = no tiene marcas con el club en esta.</p></div>`;
  };
  const tarjeta = h => {
    const cats = Object.entries(h.cats).sort((a, b) => ['PRE', 'BEN', 'ALE', 'INF', 'JUN', 'ABS'].indexOf(a[0]) - ['PRE', 'BEN', 'ALE', 'INF', 'JUN', 'ABS'].indexOf(b[0]));
    const mv = getMov(h), dt = (k, t) => h.det ? `click" data-det="${k}" data-t="${h.t}" role="button" tabindex="0" aria-haspopup="dialog" aria-label="${t}" title="${t}` : '';
    return `<details class="card hist-t ${h.mejor ? 'mejor' : ''}" id="ht-${h.t}"${h.curso ? ' open' : ''}><summary class="hist-sum">
      <div class="bar-row" style="margin:0"><h3 style="margin:0;font-size:1.2rem">${tl(h.t)} ${h.curso ? '<span class="tag">en curso</span>' : ''}${h.mejor ? '<span class="tag gold">★ Mejor temporada</span>' : ''}</h3>
        <span class="small muted">${h.n} nadadores · ${h.t10} top-10 · ${pod(h)} podios</span></div><span class="dir-chev" aria-hidden="true">›</span></summary>
      <p class="small muted" style="margin:8px 0"><a class="mov-f" ${h.det ? `data-det="comps" data-t="${h.t}"` : ''}>${h.comps} competiciones</a> · ${h.marcas.toLocaleString('es')} marcas</p>
      <div class="kpis hist-k">
        <div class="kpi hl${mv ? ' click' : ''}" ${mv ? `data-mov="${h.t}" role="button" tabindex="0" aria-haspopup="dialog" aria-label="Ver quién entra y quién se va" title="Ver quién entra y quién se va"` : ''}><b>${h.n}</b><span>nadadores · ${h.M} chicos · ${h.F} chicas${h.altas !== null ? `<br><span class="good">+${h.altas} nuevos</span> · <span class="bad">−${h.bajas} se van</span>` : ''}</span></div>
        <div class="kpi ${dt('t10', 'Ver quién y en qué pruebas')}"><b>${h.t10}</b><span>pruebas top-10 España</span></div>
        <div class="kpi ${dt('an3', 'Ver quién y en qué pruebas')}"><b>${h.an3}</b><span>pruebas top-3 Andalucía</span></div>
        <div class="kpi ${dt('ma1', 'Ver quién y en qué pruebas')}"><b>${h.ma1}</b><span>pruebas nº1 Málaga</span></div>
        <div class="kpi ${pod(h) ? dt('pod', 'Ver los podios') : ''}"><b>${pod(h)}</b><span>podios en campeonatos (${FLAG_ES} ${h.cto.es.pod} · ${FLAG_AN} ${h.cto.an.pod})</span></div>
        <div class="kpi"><b>${h.pos.ma ? h.pos.ma[0] + 'º' : '—'}<small style="font-size:.7rem"> / ${h.pos.an ? h.pos.an[0] + 'º' : '—'}</small></b><span>club en Málaga${h.pos.ma ? ` (de ${h.pos.ma[1]})` : ''} / Andalucía${h.pos.an ? ` (de ${h.pos.an[1]})` : ''}</span></div>
      </div>
      <div class="grid g2" style="margin-top:10px">
        <div><h4 class="good" style="margin:0 0 4px">${ico('medalla')}Lo bueno</h4><ul class="ins">${li(h.bueno, '✓') || '<li>—</li>'}</ul></div>
        <div><h4 class="sun" style="margin:0 0 4px">${ico('diana')}A mejorar</h4><ul class="ins">${li(h.malo, '•') || `<li>${h.curso ? 'Temporada en curso: se valorará al terminar.' : '—'}</li>`}</ul></div>
      </div>
      <details class="rel-det" style="margin-top:8px"><summary>Ver categorías, nadadores destacados y mejores resultados</summary>
        <h4 style="margin:10px 0 4px">Por categoría <span class="muted small">(edad federativa en esa temporada)</span></h4>
        <div class="tw"><table class="rt"><tr><th>Categoría</th><th class="num">Nadadores</th><th class="num">Top-10 ESP</th><th class="num">Top-3 AND</th><th class="num">Nº1 MÁL</th><th class="num">Podios cto.</th></tr>
          ${cats.map(([k, v]) => `<tr class="${k === h.catDest ? 'me' : ''}"><td><b>${CAT_TXT[k] || k}</b>${k === h.catDest ? ' ★ ' : ''}</td><td class="num">${v.n} <span class="of">${v.M} chicos · ${v.F} chicas</span></td><td class="num">${v.t10}</td><td class="num">${v.an3}</td><td class="num">${v.ma1}</td><td class="num">${v.pod}</td></tr>`).join('')}</table></div>
        <h4 style="margin:12px 0 4px">Nadadores destacados</h4>
        <table class="rt">${h.dest.map(x => `<tr><td>${nadLink(x[0], x[1])}<div class="tiny muted">${x[2]} ${SEXO[x[3]]} · ${CAT_TXT[x[4]] || x[4]} · ${2000 + +h.t.slice(2) - x[2]} años</div></td>
          <td>${x[5]} <b>${fmt(x[8])}</b><div class="tiny muted">${x[6]}º de ${x[7]} en España</div></td><td class="num">${x[9]} pts${x[10] ? `<div class="tiny sun">${x[10]} podios</div>` : ''}</td></tr>`).join('')}</table>
        ${h.ctoTop.length ? `<h4 style="margin:12px 0 4px">Mejores resultados en campeonatos</h4>
        <table class="rt">${h.ctoTop.map(x => { const s = SW[String(x[7])];
          return `<tr class="${s ? 'click' : ''}" ${s ? cmpAttr(s, x[0], x[6], x[2]) : ''}><td>${posB(x[3])}<span class="of">de ${x[4]}</span></td><td>${s ? `<b>${esc(x[1])}</b>` : esc(x[1])} · ${x[2]}<div class="tiny muted">${x[5] === 'es' ? FLAG_ES : FLAG_AN} ${esc(x[6])} · ${dfmt(x[0])}</div></td></tr>`; }).join('')}</table>` : ''}
      </details></details>`;
  };
  // una sola gráfica con selector de qué mirar (antes eran seis pequeñas)
  const MET = [['n', 'Nadadores', h => h.n, {}], ['t10', 'Top-10 España', h => h.t10, {}], ['pod', 'Podios', pod, {}],
    ['an', 'Puesto en Andalucía', h => h.pos.an ? h.pos.an[0] : null, {invertir: true, sufijo: 'º'}], ['ma1', 'Nº 1 de Málaga', h => h.ma1, {}], ['niv', 'Nivel medio', h => h.niv, {}]];
  const METAYUDA = {n: 'Nadadores que pasaron por el club cada temporada.', t10: 'Pruebas en las que alguien del club estuvo entre los 10 mejores de España de su año.',
    pod: 'Podios en los campeonatos de Andalucía y de España.', an: 'Puesto del club entre los clubes de Andalucía (1º arriba).', ma1: 'Pruebas en las que el mejor de Málaga de su año es del club.',
    niv: 'Puntos World Aquatics de la mejor marca de cada nadador, de media.'};
  app.innerHTML = `${head}
    <div class="note">Datos de la RFEN desde la temporada <b>13-14</b> (antes su sistema da error), con todos los nadadores que pasaron por el club. En las primeras temporadas la RFEN tiene registradas menos competiciones, así que algunos números (sobre todo de campeonatos) pueden salir más bajos por falta de datos. La 19-20 tuvo muchas menos competiciones (pandemia).
      <details style="margin-top:4px"><summary class="sun" style="cursor:pointer">Cómo se calcula</summary>Rankings: puesto de la mejor marca de cada nadador en cada prueba entre los nacidos en su año (España, Andalucía y Málaga). Campeonatos: Campeonatos de Andalucía y de España (sin jornadas de liga); desde la temporada 26-27, Infantil, Junior y Absoluto puntúan por su categoría, y Alevín y menores (y lo anterior) por año de nacimiento; cada puesto lo indica. Puesto del club: veces que mete a un nadador entre los 8 mejores de su año en cada prueba, frente a los clubes de Málaga y de Andalucía. Mejor temporada: la de más top-10 de España + top-3 de Andalucía + nº1 de Málaga + 3 × podios en campeonatos. Lo bueno y lo malo se calculan comparando con la temporada anterior.</details></div>
    <div class="kpis" style="margin-bottom:12px">
      <div class="kpi hl"><b>${H.length}</b><span>temporadas (${tl(H[0].t)} a ${tl(H[H.length - 1].t)})</span></div>
      <div class="kpi"><b>${mejor ? tl(mejor.t) : '—'}</b><span>mejor temporada</span></div>
      <div class="kpi"><b>${maxN.n}</b><span>máximo de nadadores (${tl(maxN.t)})</span></div>
      <div class="kpi"><b>${Math.min(...cerr.filter(h => h.pos.an).map(h => h.pos.an[0]))}º</b><span>mejor puesto entre los clubes de Andalucía</span></div>
    </div>
    <h2 class="st">${ico('tendencia')}Evolución <span class="muted small">· pulsa un punto para ir a esa temporada</span></h2>
    <div class="card" id="hist-graf">${gTabs('hm', MET.map(m => [m[0], m[1]]), 'n')}<div id="hist-svg"></div><p class="tiny muted" id="hist-ayuda"></p></div>
    <h2 class="st">${ico('historia')}Temporada a temporada <span class="muted small">· toca una para abrirla</span></h2>
    <div class="hist-tl">${[...H].reverse().map(tarjeta).join('')}</div>`;
  const graf = app.querySelector('#hist-graf');
  const pinta = k => { const m = MET.find(x => x[0] === k); graf.querySelector('#hist-svg').innerHTML = serieHist(H, m[2], m[3]); graf.querySelector('#hist-ayuda').textContent = METAYUDA[k];
    graf.querySelectorAll('[data-hm]').forEach(b => { b.classList.toggle('on', b.dataset.hm === k); b.setAttribute('aria-selected', b.dataset.hm === k); }); };
  const FILTRO_TXT = {g: 'júniors y absolutos', p: 'categorías pequeñas', o: 'ya en otro club', s: 'aún sin competir'};
  const filtraMov = (panel, lado, f) => {
    const det = panel.querySelector(`details[data-lista="${lado}"]`); if (!det) return;
    const [k, v] = f ? f.split(':') : [];
    const ok = r => !f || (f === 'g' ? /^(JUN|ABS)$/.test(r.dataset.c) : f === 'p' ? !/^(JUN|ABS)$/.test(r.dataset.c) : f === 'o' ? r.dataset.o === '1' : f === 's' ? r.dataset.o === '0' : k === 'c' ? r.dataset.c === v : r.dataset.e === v);
    let n = 0; det.querySelectorAll('tr').forEach(r => { const m = ok(r); r.hidden = !m; if (m) n++; });
    const bar = det.querySelector('.mov-filtro'), txt = f ? (FILTRO_TXT[f] || (k === 'c' ? CAT_NOM_PL[v] : v + ' años')) : '';
    bar.hidden = !f; bar.innerHTML = f ? `${n} de ${det.dataset.n}: ${esc(txt)} · <a class="mov-f" data-l="${lado}" data-f="">ver todos</a>` : '';
    det.querySelector('summary').textContent = f ? `${lado === 'b' ? 'Quién se va' : 'Quién llega'} · ${txt} (${n})` : `Ver ${lado === 'b' ? 'quién se va' : 'quién llega'} (${det.dataset.n})`;
    if (f) { det.open = true; det.scrollIntoView({behavior: 'smooth', block: 'start'}); }
  };
  /* Los filtros viven dentro de la ventana emergente */
  const filtrosVentana = e => {
    const mf = e.target.closest('.mov-f'); if (mf && mf.dataset.f !== undefined) { e.preventDefault(); filtraMov(mf.closest('.mov-panel'), mf.dataset.l, mf.dataset.f); return; }
    const ch = e.target.closest('[data-dc]'); if (!ch) return;
    const pn = ch.closest('.mov-panel'); pn.querySelectorAll('[data-dc]').forEach(b => b.classList.toggle('on', b === ch));
    pn.querySelectorAll('tr[data-c]').forEach(r => r.hidden = !!ch.dataset.dc && r.dataset.c !== ch.dataset.dc); };
  /* Pulsar una tarjeta abre su detalle en una ventana (como las competiciones): se cierra con ✕ o tocando fuera y la tarjeta sigue donde estaba */
  const abreMov = e => {
    const k = e.target.closest('[data-mov], [data-det]'); if (!k || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
    const t = k.dataset.mov || k.dataset.t, h = H.find(x => x.t === t); if (!h) return; e.preventDefault();
    abrirVentana(() => {
      const box = document.querySelector('#modal .box');
      box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button><div class="mov-panel det-ventana">${k.dataset.mov ? movPanel(h, H[H.indexOf(h) - 1], getMov(h)) : detPanel(h, k.dataset.det)}</div>`;
      box.onclick = filtrosVentana; abrirModal(); }); };
  app.addEventListener('click', abreMov); app.addEventListener('keydown', abreMov);
  graf.onclick = e => { const t = e.target.closest('[data-hm]'), pt = e.target.closest('[data-ht]');
    if (t) pinta(t.dataset.hm);
    else if (pt) { const c = document.getElementById('ht-' + pt.dataset.ht); if (c) { c.open = true; irAElemento(c); c.classList.add('foco'); setTimeout(() => c.classList.remove('foco'), 1800); } } };
  pinta('n');
  if (p.t && /^\d{4}$/.test(p.t)) { const c = document.getElementById('ht-' + p.t); if (c) { c.open = true; setTimeout(() => { irAElemento(c); c.classList.add('foco'); setTimeout(() => c.classList.remove('foco'), 2200); }, 450); } }
}

/* ── Club (inicio): portada, el club en números, esta semana, accesos y el resto de bloques de la antigua pantalla de inicio ── */
/* Vista Completa de la portada del Club: índice fijo para saltar a cada bloque */
const clubIndiceHTML = () => `<nav class="tabs ficha-tabs club-indice" aria-label="En esta página"><span class="club-indice-l">En esta página</span>${[['club-nums', 'El club en números'], ['club-ult', 'Lo último']]
  .map(([id, l]) => `<a href="#club" data-ancla="${id}">${l}</a>`).join('')}</nav>`;
/* Portada del Club: la crónica de la última jornada (analisis.json). Nueva para este móvil → abierta y arriba del todo; ya leída → una línea plegada. */
function pintarAnalisisClub(app) {
  if (typeof analisisCargar !== 'function') return;
  analisisCargar().then(A => {
    const host = app.querySelector('[data-ana-club-home]'); if (!host || !host.isConnected || host.innerHTML) return;
    const L = Object.entries(A || {}).filter(([, a]) => a && a.club).sort((x, y) => String(y[1].fecha || '').localeCompare(String(x[1].fecha || '')));
    if (!L.length) return;
    const [cid, a] = L[0], clave = `club|${cid}`, nuevo = anaReciente(a) && !anaVistos().has(clave);
    const parr = anaCronicaHTML(a.club, {club: true});
    const pie = '<p class="tiny muted" style="margin:6px 0 0">Escrito por Claude con los resultados de la jornada; solo cifras reales.</p>';
    // historial de la temporada: las crónicas anteriores del club, plegadas y de la más reciente a la más antigua
    const histoCuerpo = L.length > 1 ? `<details class="ana-mini ana-histo"><summary>Jornadas anteriores · ${L.length - 1}</summary>${L.slice(1).map(([, b]) => `<details class="dir-mas"><summary>${esc(b.titulo || 'Jornada')}${b.fecha ? ' · ' + dfmt(b.fecha).slice(0, 5) : ''}</summary>${anaCronicaHTML(b.club, {club: true})}</details>`).join('')}</details>` : '', histo = histoCuerpo;
    if (nuevo) {
      host.innerHTML = `<div class="card ana-nad ana-nueva" style="margin-top:12px"><div class="h ana-cab"><span class="ana-pill">Nuevo</span>${ico('crono')}Cómo fue la jornada del club</div><div class="tiny muted">${esc(a.titulo || '')}${a.fecha ? ' · ' + dfmt(a.fecha) : ''}</div>${parr}${pie}</div>`;
      host.insertAdjacentHTML('beforeend', histo);
      anaAlVer(host.firstElementChild, clave);
    } else {
      host.innerHTML = `<details class="ana-mini ana-leida"><summary>${ico('crono')}Crónica de la última jornada · ${a.fecha ? dfmt(a.fecha).slice(0, 5) : ''}</summary><div class="ana-mini-c">${parr}${pie}${histo}</div></details>`;
    }
  });
}
function clubInicio(app) {
  const k = kpisClub(DATA.swimmers), K = (DATA.comparativa || {}).kpi || {};
  const recientes = [...(DATA.destacados || [])].sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 5);
  const nuevas = [];
  DATA.swimmers.forEach(s => s.ev.forEach(e => { if (e.ss === '26-27') nuevas.push([s, e]); }));
  nuevas.sort((a, b) => a[1].date < b[1].date ? 1 : -1);
  const filaNueva = ([s, e]) => `<tr class="click" data-evo="${s.id}|${e.e}"><td><b>${corto(s.n)}</b><div class="tiny muted">${franja(e.e)}${e.e}</div></td><td class="num"><b>${fmt(e.cs)}</b></td><td class="num">${dtag(e.date)}</td></tr>`;
  const cat = (DATA.cats.find(x => x.key === (BEN && BEN.cat)) || DATA.cats.find(x => x.key === 'ALE') || DATA.cats[0]).key;
  const accesos = [['Nadadores', 'grupo', `#club/${cat}`, 'Cada nadador por categoría, con sus marcas y puestos'], ['Relevos', 'relevo', `#club/${cat}/relevos`, 'Equipos de relevos y sus mejores tiempos'],
    ['Ranking histórico', 'medalla', `#club/${cat}/records`, 'Los más rápidos del club en cada prueba'], ['Temporadas', 'tendencia', `#club/${cat}/historia`, 'Cómo ha crecido el club temporada a temporada'],
    ['Campeonatos', 'copa', '#campeonatos', 'Top-10 del club en Campeonatos de Andalucía y de España'], ['La historia del CNA', 'historia', '#historia', 'Lectura: hitos, récords que resisten y leyendas del club'],
    ['La película del club', 'barras', '#club/pelicula', 'Podios, categorías y nadadores, temporada a temporada y en movimiento']]
    .map(([l, i, h, d]) => `<a class="acc" href="${h}">${ico(i)}<span class="acc-t"><b>${l}</b><small>${d}</small></span></a>`).join('');
  // tendencia de cada número en las temporadas cerradas (historia del club): minigráfica y media de las 5 últimas
  const temps = (DATA.historia || []).filter(h => !h.curso);
  const serie = f => temps.map(h => [`Temporada ${tLbl(h.t)}`, f(h)]);
  const SERIE = {'sw||': serie(h => h.n), 'pos|es10|': serie(h => h.t10), 'pos|an3|': serie(h => h.an3), 'pos|ma1|': serie(h => h.ma1),
    'cto|3|': serie(h => h.cto.es.pod + h.cto.an.pod)};
  const tend = st => { const L = SERIE[st]; if (!L || L.length < 3) return '';
    const m = Math.round(gMedia(L.slice(-5).map(x => x[1])));
    return `<span class="kpi-tend">${gSpark(L)}<small>por temporada · media de las 5 últimas: <b>${m}</b></small></span>`; };
  const kpi = ([v, l, c, st, cls]) => `<button class="kpi ${cls || ''}" data-stat="${st}"><b>${v}</b><span>${l}</span>${tend(st)}${cmpLines(c)}<span class="vd">Ver detalle ›</span></button>`;

  app.innerHTML = `
    <div class="portada alta" style="--foto:url(img/club.jpg)">
      <div class="portada-tit"><div class="portada-txt"><small>Temporada 26-27</small><h1>Club Natación Axarquía</h1><p>Datos RFEN · ${actBtn(`actualizado ${DATA.fecha}`)}</p></div></div>
    </div>
    ${primeraVisitaHTML() || `<div class="card club-buscar"><div class="h">${ico('nadador')}¿A quién buscas?</div>${buscadorHTML('q-club', 'Nombre de tu nadador…')}</div>`}
    <div data-nivel-club></div>
    <div data-destacados></div>
    <div class="accesos dos club-acc">${accesos}</div>
    <div data-ana-club-home></div>
    <div class="card lu" id="club-ult" style="margin-top:12px"><div class="h">${ico('historia')}Lo último</div>
      ${gTabs('lu', [['sem', 'Esta semana'], ['comp', 'Última competición'], ['marcas', 'Marcas 26-27']], 'sem')}
      <div data-lu-p="sem">${estaSemanaCard()}</div>
      <div data-lu-p="comp" hidden><div id="ult-comp"><p class="empty">Buscando la última competición…</p></div></div>
      <div data-lu-p="marcas" hidden>${nuevas.length ? `<p class="tiny muted" style="margin:0 0 6px">Marcas personales de esta temporada: la <b>mejor marca de cada nadador en cada prueba</b> cuando se ha hecho en la 26-27 (la más reciente arriba). Toca una para ver su evolución.</p>
          <table class="rt">${nuevas.slice(0, 8).map(filaNueva).join('')}</table>
          ${nuevas.length > 8 ? `<details class="dir-mas"><summary>Ver las ${nuevas.length - 8} restantes</summary><table class="rt">${nuevas.slice(8).map(filaNueva).join('')}</table></details>` : ''}`
          : '<p class="vacio">Ningún nadador del club ha mejorado todavía su marca en la 26-27. Aparecerán aquí en cuanto empiece la temporada.</p>'}</div>
    </div>
    <div data-panel-club style="margin-top:20px"></div>
    <div class="mas-ficha p-pleg" id="mas-club" data-corto="Últimos top-10 y comparación con otros clubes"><h2 class="mas-ficha-t">El club en competición</h2>
    <div class="card" id="club-ctos" style="margin-top:12px"><div class="bar-row" style="margin:0 0 6px"><div class="h" style="margin:0">${ico('copa')}Últimos top-10 en campeonatos</div><a class="small sun" href="#campeonatos">Ver todos ›</a></div>
      ${recientes.length ? `<table class="rt">${recientes.map(x => `<tr class="click ${SW[String(x.id)].benicio ? 'me' : ''}" ${cmpAttr(SW[String(x.id)], x.date, x.comp, x.ev)}>
        <td>${posB(x.pos)}</td><td><b>${corto(x.n)}</b><div class="tiny muted">${franja(x.ev)}${x.ev} · ${nivelHTML(x.lv)} ${x.lv === 'es' ? 'Cto. España' : 'Cto. Andalucía'}</div></td><td class="num">${dtag(x.date)}</td></tr>`).join('')}</table>`
        : '<p class="vacio">Todavía no hay top-10 en campeonatos.</p>'}</div>

    <div id="club-clubes" style="margin-top:12px">${cmpCard('', '', 'El club frente a los demás clubes', 'Cuántas veces está un nadador de cada club entre los 8 mejores tiempos del ranking de su año. <b>Con los tiempos de dos temporadas</b>, la 25-26 y lo que va de la 26-27. Se usan las dos porque esta temporada está a medias y muchos aún no han nadado todas sus pruebas. <b>No es lo mismo que «El nivel del club».</b> Aquí se cuentan puestos del ranking, y un club con más nadadores suele tener más. Allí se cuenta cuántos nadadores son más rápidos que lo normal para su edad.')}</div>
    </div>
    <div data-dato-semana></div>
    <p class="tiny muted" style="text-align:center;margin-top:10px">¿Eres entrenador o entrenadora? <a href="#entrenamientos" data-entrenador>Abrir el modo entrenador</a></p>
    ${`
    <p class="foot">Fuente: ranking RFEN, temporadas 25-26 y 26-27 (todas las piscinas, sin contar los tiempos de paso). Andalucía = clubes de las 8 provincias andaluzas · Málaga = clubes de la provincia · Puntos World Aquatics = 1000×(récord/marca)³.</p>`}`;

  PANEL.nivelClub(app.querySelector('[data-nivel-club]'));
  PANEL.destacados(app.querySelector('[data-destacados]'));
  PANEL.club(app.querySelector('[data-panel-club]'));
  bindBuscador('q-club'); if (document.getElementById('q-primera')) bindBuscador('q-primera');
  cmpBind(app);
  app.querySelectorAll('[data-go]').forEach(el => el.onclick = () => { location.hash = el.dataset.go; });
  const sem = app.querySelector('[data-sem-detalle]'); if (sem) sem.onclick = abrirSemana;
  app.querySelectorAll('.lu [data-lu]').forEach(b => b.onclick = () => {   // pestañas de «Lo último»
    app.querySelectorAll('.lu [data-lu]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    app.querySelectorAll('.lu [data-lu-p]').forEach(pn => { pn.hidden = pn.dataset.luP !== b.dataset.lu; }); });
  pintarUltimaComp(app);   // última competición del club (directo de la FAN)
  pintarCompClub(app);     // próxima competición, cuánto falta y última, en la portada
  pintarDatoSemana(app); // una curiosidad distinta cada semana (historia_club.json)
  pintarAnalisisClub(app); // la crónica de la última jornada del club (análisis de Claude): nueva = arriba y abierta; leída = plegada
}

/* Esta semana: mejores marcas de los últimos 8 días, subidas en el ranking de España y top-10 en campeonatos.
   Datos comunes al resumen de la portada y a su ventana de detalle. */
function estaSemanaDatos() {
  const [d, m, y] = DATA.fecha.split('/'), hoy = `${y}-${m}-${d}`;
  const desde = new Date(Date.parse(hoy) - 8 * 864e5).toISOString().slice(0, 10);
  const mejoras = [];      // [nadador, prueba, marca, mejora, piscina, fecha, competición]
  const nadadas = [];      // todas las marcas de la semana: [nadador, prueba, marca, piscina, fecha, competición]
  DATA.swimmers.forEach(s => s.ev.forEach(e => {
    const b = {}; [...e.h].filter(x => !x[8]).sort((a, c) => a[0] < c[0] ? -1 : 1).forEach(x => {
      if (x[0] >= desde) nadadas.push([s, e.e, x[1], x[2], x[0], x[3]]);
      if (x[0] >= desde && b[x[2]] !== undefined && x[1] < b[x[2]]) mejoras.push([s, e.e, x[1], b[x[2]] - x[1], x[2], x[0], x[3]]);
      if (b[x[2]] === undefined || x[1] < b[x[2]]) b[x[2]] = x[1]; }); }));
  mejoras.sort((a, b) => b[3] / b[2] - a[3] / a[2]);
  const subidas = (DATA.mov || []).filter(x => x[0] > 0);
  const ctos = (DATA.destacados || []).filter(x => x.date >= desde).sort((a, b) => a.pos - b.pos);
  return {hoy, desde, mejoras, nadadas, subidas, ctos};
}
function estaSemanaCard() {
  const {hoy, desde, mejoras, nadadas, subidas, ctos} = estaSemanaDatos();
  const porNad = {}, variadas = mejoras.filter(x => (porNad[x[0].id] = (porNad[x[0].id] || 0) + 1) <= 2);   // como mucho 2 por nadador
  const linea = (i, t, href) => `<li${href ? ` class="click" data-go="${href}"` : ''}><i class="ins-i">${ico(i)}</i>${t}</li>`;
  let mio = '';
  if (BEN) {
    const mm = mejoras.filter(x => x[0].id === BEN.id), ms = subidas.filter(x => x[5] === BEN.id), mc = ctos.filter(x => x.id === BEN.id);
    const nb = nadadas.filter(x => x[0].id === BEN.id), esPb = x => mm.some(m => m[1] === x[1] && m[2] === x[2] && m[4] === x[3]);
    const L = [...mc.map(x => linea('copa', `<b>${x.pos}º</b> de ${x.of} ${puestoGrupo(x.g, x.y, x.cat, x.date)} en ${x.ev} · ${esc(x.comp)}`, fichaHref(BEN, 'resumen'))),
      ...mm.map(x => linea('crono', `Mejor marca en <b>${x[1]}</b>: <b class="t-nad">${fmt(x[2])}</b> (${x[4]}, ${difH(-x[3])})`, fichaHref(BEN, 'pruebas') + '?ev=' + encodeURIComponent(x[1]))),
      ...ms.map(x => linea('tendencia', `Sube en el ranking de España de ${x[2]}: <b>${x[3]}º → ${x[4]}º</b>`, fichaHref(BEN, 'ranking') + '?rev=' + encodeURIComponent(x[2]))),
      // lo que nadó aunque no fuera mejor marca (antes solo salían las mejoras y se decía «no ha competido»)
      ...nb.filter(x => !esPb(x)).map(x => linea('crono', `Nadó <b>${x[1]}</b> <span class="of">${x[3]}</span>: <b class="t-nad">${fmt(x[2])}</b> <span class="of">${dfmt(x[4])}</span>`, fichaHref(BEN, 'pruebas') + '?ev=' + encodeURIComponent(x[1])))];
    mio = `<div class="sem-mio"><b>${nombreCorto(BEN)} esta semana</b>${nb.length ? `<p class="tiny muted" style="margin:2px 0 4px">Ha nadado ${nb.length} prueba${nb.length === 1 ? '' : 's'}${mm.length ? ` y ha mejorado su marca en ${mm.length}` : ''}.</p>` : ''}${L.length ? `<ul class="ins">${L.join('')}</ul>` : `<p class="small muted">No ha competido en los últimos 8 días.</p>`}</div>`;
  }
  const cl = [...ctos.slice(0, 4).map(x => linea('copa', `<b>${corto(x.n)}</b> ${x.pos}º de ${x.of} ${puestoGrupo(x.g, x.y, x.cat, x.date)} en ${x.ev} · ${x.lv === 'es' ? 'Cto. España' : 'Cto. Andalucía'}`, '#campeonatos')),
    ...variadas.slice(0, 6).map(x => linea('crono', `<b>${corto(x[0].n)}</b> · ${x[1]} <span class="of">${x[4]}</span> <b class="t-nad">${fmt(x[2])}</b> ${difH(-x[3])}`, fichaHref(x[0], 'pruebas') + '?ev=' + encodeURIComponent(x[1]))),
    ...subidas.slice(0, 4).map(x => linea('tendencia', `<b>${esc(String(x[1]).split(' ').slice(0, 2).join(' '))}</b> sube ${x[0]} puestos en España en ${x[2]} (${x[3]}º → ${x[4]}º)`, SW[String(x[5])] ? fichaHref(SW[String(x[5])], 'ranking') + '?rev=' + encodeURIComponent(x[2]) : ''))];
  const nNad = new Set(nadadas.map(x => x[0].id)).size, nMej = new Set(mejoras.map(x => x[0].id)).size;
  const hay = nadadas.length || subidas.length || ctos.length;
  return `<p class="tiny muted" style="margin:0 0 6px">Del ${dfmt(desde)} al ${dfmt(hoy)}</p>${mio}
    ${hay ? gKpis([['Nadadores', nNad, 'han competido'], ['Marcas', nadadas.length, 'tiempos nuevos'], ['Mejores marcas', mejoras.length, `de ${nMej} nadador${nMej === 1 ? '' : 'es'}`, mejoras.length ? 'good' : ''],
      ['Top-10 campeonatos', ctos.length, 'Andalucía y España'], ['Suben en España', subidas.length, 'en el ranking']]) : ''}
    ${cl.length ? `<ul class="ins">${cl.join('')}</ul>` : '<p class="small muted">Semana tranquila: no hay marcas nuevas del club en los últimos 8 días. Las novedades aparecerán aquí después de cada competición.</p>'}
    ${hay ? '<button class="btn ghost sem-mas" data-sem-detalle>Ver todo el detalle de la semana ›</button>' : ''}`;
}
/* Ventana con todo lo de la semana: cuánto mejoró cada uno (barras), qué se nadó en cada competición, subidas y top-10 */
function abrirSemana() {
  const {hoy, desde, mejoras, nadadas, subidas, ctos} = estaSemanaDatos();
  const ir = h => h ? ` data-go="${h}"` : '';
  const pct = x => x[3] / (x[2] + x[3]) * 100;
  const barras = mejoras.length ? barsHTML(mejoras.map(x => [`${corto(x[0].n)} <span class="of">${x[1]} · ${x[4]}</span>`, pct(x),
    `${difH(-x[3])} <span class="of">${pct(x).toFixed(1).replace('.', ',')}%</span>`,
    `${ir(fichaHref(x[0], 'pruebas') + '?ev=' + encodeURIComponent(x[1]))}${tipAttr(`${x[0].n}\n${x[1]} (${x[4]}): ${fmt(x[2])}\nMejora ${tDif(-x[3])} (${pct(x).toFixed(1).replace('.', ',')} %) sobre ${fmt(x[2] + x[3])}\n${dfmt(x[5])} · ${x[6] || ''}`)}`]))
    : '<p class="empty">Ninguna mejor marca personal esta semana.</p>';
  // cada competición de la semana: cuántos nadaron, cuántas marcas y cuántas mejoras
  const comps = {}; nadadas.forEach(x => { const k = x[5] || 'Competición'; (comps[k] = comps[k] || {n: new Set(), m: 0, pb: 0, f: x[4]}).n.add(x[0].id); comps[k].m++; });
  mejoras.forEach(x => { if (comps[x[6] || 'Competición']) comps[x[6] || 'Competición'].pb++; });
  const compTabla = Object.entries(comps).sort((a, b) => a[1].f < b[1].f ? 1 : -1).map(([k, c]) => `<tr><td><b>${esc(k)}</b><div class="tiny muted">${dfmt(c.f)}</div></td><td class="num">${c.n.size}</td><td class="num">${c.m}</td><td class="num"><b class="${c.pb ? 'good' : ''}">${c.pb}</b></td></tr>`).join('');
  const porNad = {}; nadadas.forEach(x => (porNad[x[0].id] = porNad[x[0].id] || {s: x[0], L: []}).L.push(x));
  const nadTabla = Object.values(porNad).sort((a, b) => b.L.length - a.L.length || a.s.n.localeCompare(b.s.n)).map(({s, L}) => {
    const pbs = mejoras.filter(x => x[0].id === s.id);
    return `<tr class="click"${ir(fichaHref(s))}><td><b>${corto(s.n)}</b><div class="tiny muted">${L.map(x => `${x[1]} ${fmt(x[2])}${pbs.some(p => p[1] === x[1] && p[2] === x[2]) ? ' ★' : ''}`).join(' · ')}</div></td><td class="num">${L.length}</td><td class="num"><b class="${pbs.length ? 'good' : ''}">${pbs.length}</b></td></tr>`; }).join('');
  abrirVentana(() => {
    const box = document.querySelector('#modal .box');
    box.innerHTML = `${ventanaVolverBtn()}<button class="close" onclick="closeEvo()">Cerrar ✕</button>
      <h1 style="font-size:1.25rem;font-weight:900">Esta semana en el club</h1>
      <p class="muted small" style="margin:2px 0 10px">Del ${dfmt(desde)} al ${dfmt(hoy)} · datos RFEN y resultados provisionales de la Federación Andaluza</p>
      ${gKpis([['Nadadores', new Set(nadadas.map(x => x[0].id)).size, 'han competido'], ['Marcas', nadadas.length, ''], ['Mejores marcas', mejoras.length, '', 'good'], ['Top-10 campeonatos', ctos.length, ''], ['Suben en España', subidas.length, '']])}
      <div class="h h-sub" style="margin-top:14px">${ico('crono')}Mejores marcas personales <span class="h-n">· de más a menos mejora (en %)</span></div>${barras}
      ${compTabla ? `<div class="h h-sub" style="margin-top:14px">${ico('copa')}Competiciones</div><table class="rt"><tr><th>Competición</th><th class="num">Nad.</th><th class="num">Marcas</th><th class="num">Mejoras</th></tr>${compTabla}</table>` : ''}
      ${ctos.length ? `<div class="h h-sub" style="margin-top:14px">${ico('medalla')}Top-10 en campeonatos</div><ul class="ins">${ctos.map(x => `<li><i class="ins-i">${ico('copa')}</i><b>${corto(x.n)}</b> ${x.pos}º de ${x.of} ${puestoGrupo(x.g, x.y, x.cat, x.date)} en ${x.ev} · ${esc(x.comp)}</li>`).join('')}</ul>` : ''}
      ${subidas.length ? `<div class="h h-sub" style="margin-top:14px">${ico('tendencia')}Suben en el ranking de España</div><ul class="ins">${subidas.map(x => `<li><i class="ins-i">${ico('tendencia')}</i><b>${esc(String(x[1]).split(' ').slice(0, 2).join(' '))}</b> sube ${x[0]} puestos en ${x[2]} (${x[3]}º → ${x[4]}º)</li>`).join('')}</ul>` : ''}
      ${nadTabla ? `<div class="h h-sub" style="margin-top:14px">${ico('grupo')}Cada nadador</div><table class="rt"><tr><th>Nadador</th><th class="num">Marcas</th><th class="num">Mejoras</th></tr>${nadTabla}</table>` : ''}
      <p class="tiny muted" style="margin-top:8px">★ = mejor marca personal (misma prueba y piscina). Pulsa una barra o un nadador para abrir su ficha.</p>`;
    box.querySelectorAll('[data-go]').forEach(el => el.onclick = () => { closeEvo(); location.hash = el.dataset.go; });
    abrirModal();
  });
}

function historiasCNA(app,filtro){
 const panel=app.querySelector('[data-historias-cna]');
 if(!panel)return;
 if(!lecturaDatos)lecturaDatos=fetch('lecturas.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>null);
 lecturaDatos.then(datos=>{
  if(!panel.isConnected||!datos?.club||datos.fecha!==DATA.fecha)return;
  const club=datos.club,temporada=k=>k.slice(0,2)+'/'+k.slice(2);
  const nombre=r=>esc(SW[r[0]]?.n||r[3]);
  const categoria=c=>_CATS_REC.find(x=>x[0]===c)?.[1]||c;
  const veces=new Set(club.activos);
  const tarjetas=[];
  const ficha=(titulo,texto,href)=>`<a class="relato" href="${href}"><b>${titulo} ›</b><span>${texto}</span></a>`;
  let ia=false;
  if(filtro){
   const {g,grupo,pl}=filtro;
   for(const piscina of pl==='mix'?['25m','50m']:[pl]){
    const id=[g,grupo,piscina].join('|'),z=club.grupos[id];
    if(!z)continue;
    const L=DATA.recs[[g,grupo,z.ev,piscina].join('|')];
    if(!L?.length||String(L[0][0])!==z.pid||L[0][1]!==z.t)continue;
    const gap=L[1][1]-z.t;
    const title=z.tipo==='duelo'?(gap===0?'Empate en cabeza':tSeg(gap)+' separan los dos primeros puestos'):
      z.tipo==='actual'?'Sigue compitiendo en '+temporada(club.curso):'Una marca de '+z.fecha.slice(0,4)+' sigue en cabeza';
    const txt=`${nombre(L[0])} · ${esc(z.ev)} ${etiquetaPiscina(piscina)} · ${fmt(z.t)}${z.tipo==='duelo'?' frente a '+fmt(L[1][1]):' el '+dfmt(z.fecha)}.`;
    ia=ia||!!club.ia[id];
    tarjetas.push(`<button class="relato" data-rec-ev="${esc(z.ev)}" data-rec-pool="${piscina}"><b>${title} ›</b><span>${txt}</span></button>`);
   }
   panel.onclick=e=>{
    const b=e.target.closest('[data-rec-ev]');if(!b)return;
    const ev=b.dataset.recEv,piscina=b.dataset.recPool;
    if(pl!==piscina){const q=new URLSearchParams(location.hash.split('?')[1]||'');q.set('pl',piscina);q.set('dest',ev);location.hash=location.hash.split('?')[0]+'?'+q;return}
    const destino=Array.from(app.querySelectorAll('.rec')).find(el=>el.dataset.ev===ev);
    if(destino)irAElemento(destino);
   };
   const dest=new URLSearchParams(location.hash.split('?')[1]||'').get('dest');
   if(dest){const el=Array.from(app.querySelectorAll('.rec')).find(el=>el.dataset.ev===dest);if(el)requestAnimationFrame(()=>irAElemento(el))}
  }else{
   const progresiones=club.progreso.filter(z=>SW[z.pid]).map(z=>{
    const s=SW[z.pid],[a,p,n]=z.antes,[b,q,m]=z.fin;
    return ficha(`Del puesto ${p}º al ${q}º de España`,`${esc(s.n)} · ${esc(z.ev)}. Pasó del ${p}º de ${n.toLocaleString('es-ES')} en ${temporada(a)} al ${q}º de ${m.toLocaleString('es-ES')} en ${temporada(b)}, entre ${s.g==='F'?'nadadoras':'nadadores'} de su año.`,fichaHref(s,'evolucion')+'?hev='+encodeURIComponent(z.ev));
   });
   if(progresiones.length){
    ia=!!club.ia.progreso;
    tarjetas.push(`<div data-ascenso>${progresiones[0]}</div>`+(progresiones.length>1?`<button class="mas-hist">Otra progresión · 1 de ${progresiones.length} ›</button>`:''));
    let index=0;
    panel.onclick=e=>{if(e.target.closest('.mas-hist')){
     index=(index+1)%progresiones.length;
     panel.querySelector('[data-ascenso]').innerHTML=progresiones[index];
     panel.querySelector('.mas-hist').textContent='Otra progresión · '+(index+1)+' de '+progresiones.length+' ›';
    }};
   }
   const lideres=[],cuenta=new Map();
   for(const [key,lista] of Object.entries(DATA.recs)){
    const [g,c,ev,pl]=key.split('|'),r=lista[0];
    if(!r||c.startsWith('E')||r[2].length!==10||lista.length<3)continue;
    const id=String(r[0]),url=`#club/${c}/records?g=${g}&pl=${pl}&dest=${encodeURIComponent(ev)}`;
    const item={id,r,ev,pl,c,url};
    lideres.push(item);
    if(veces.has(id)){if(!cuenta.has(id))cuenta.set(id,[]);cuenta.get(id).push(item)}
   }
   const larga=lideres.sort((a,b)=>a.r[2].localeCompare(b.r[2]))[0];
   if(larga)tarjetas.push(ficha('Una marca de '+larga.r[2].slice(0,4)+' sigue sin superarse',`${nombre(larga.r)} · ${categoria(larga.c)} · ${esc(larga.ev)} ${etiquetaPiscina(larga.pl)}. Hizo ${fmt(larga.r[1])} el ${dfmt(larga.r[2])}.`,larga.url));
   const actuales=[...cuenta.values()].sort((a,b)=>b.length-a.length)[0];
   if(actuales){
    const a=actuales[0];
    tarjetas.push(ficha('Sigue en competición y lidera '+actuales.length+' listas históricas',`${nombre(a.r)} tiene resultados en ${temporada(club.curso)}. Una de sus marcas líderes es ${fmt(a.r[1])} en ${esc(a.ev)} ${etiquetaPiscina(a.pl)} · ${categoria(a.c)}.`,a.url));
   }
  }
  if(tarjetas.length)panel.innerHTML=`<article class="card relatos"><div class="h">${ico('historia')}${filtro?'Destacados por piscina':'Historias del CNA'}<span class="h-n">${ia?' · Selección con IA':''}</span></div>${tarjetas.join('')}<small>${filtro?'Marcas reales por piscina, con los filtros elegidos.':'Desde 13/14. Contamos listas de categoría, prueba, sexo y piscina con al menos tres nadadores. La progresión compara temporadas cerradas.'}</small></article>`;
 });
}
