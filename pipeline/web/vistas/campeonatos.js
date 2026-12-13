/* Campeonatos: top-10 en Campeonatos de España y Andalucía + medallero del club */
function vistaCampeonatos(app, p) {
  const lv = p.lv || 'all', cat = p.cat || 'all', g = p.g || 'all';
  const D = (DATA.destacados || []).filter(x => (lv === 'all' || x.lv === lv) && (cat === 'all' || x.cat === cat) && (g === 'all' || x.g === g));
  // número de top-10 de cada botón, con los otros dos filtros aplicados
  const cuentaC = o => { const f = Object.assign({lv, cat, g}, o);
    return (DATA.destacados || []).filter(x => (f.lv === 'all' || x.lv === f.lv) && (f.cat === 'all' || x.cat === f.cat) && (f.g === 'all' || x.g === f.g)).length; };
  const go = o => { const q = Object.assign({lv, cat, g}, o); location.hash = `#campeonatos?lv=${q.lv}&cat=${q.cat}&g=${q.g}`; };

  // medallero: uno por nivel (España y Andalucía no son lo mismo), cada uno con su bandera
  const medDe = L => { const med = {};
    L.forEach(x => { const m = med[x.id] = med[x.id] || {s: SW[String(x.id)], o: 0, p: 0, b: 0, t: 0};
      m.t++; if (x.pos === 1) m.o++; else if (x.pos === 2) m.p++; else if (x.pos === 3) m.b++; });
    const lista = Object.values(med).sort((a, b) => b.o - a.o || b.p - a.p || b.b - a.b || b.t - a.t);
    return {lista, tot: lista.reduce((a, m) => ({o: a.o + m.o, p: a.p + m.p, b: a.b + m.b}), {o: 0, p: 0, b: 0}), n: L.length}; };
  const NIV = {es: 'España', an: 'Andalucía'}, niveles = (lv === 'all' ? ['es', 'an'] : [lv]).filter(k => D.some(x => x.lv === k));
  const MD = Object.fromEntries(niveles.map(k => [k, medDe(D.filter(x => x.lv === k))]));
  const medL = medDe(D).lista, tot = medDe(D).tot;

  // agrupados por campeonato (nombre y fecha), el más reciente primero
  const G0 = new Map(); [...D].sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : a.pos - b.pos).forEach(x => { const k = `${x.comp}|${x.date}`; if (!G0.has(k)) G0.set(k, []); G0.get(k).push(x); });
  const grupos = [...G0.entries()];
  const fila = x => { const s = SW[String(x.id)];
    return rkFila({
      pos: posB(x.pos), nom: esc(x.n), sub: `${nivelHTML(x.lv)} ${franja(x.ev)}${x.ev} <span class="of">${x.pool}</span>`,
      marca: fmt(x.cs), cls: s.benicio ? 'me yo mio' : '',
      det: [['Puesto', `${x.pos}º de ${x.of} ${puestoGrupo(x.g, x.y, x.cat, x.date)}`], ['Año', `${x.y} ${SEXO[x.g]}${s.catl ? ' · ' + s.catl : ''}`], ['Campeonato', `${nivelHTML(x.lv)} ${esc(x.comp)}`], ['Fecha', dtag(x.date)]],
      acc: [['Ver competición', cmpAttr(s, x.date, x.comp, x.ev)], ['Ver ficha', `href="${fichaHref(s)}"`]].filter(a => a[1]),
    }); };

  app.innerHTML = `
    <div class="portada" style="--foto:url(img/campeonatos.jpg)">
      <div class="portada-tit"><div class="portada-txt"><small>Club Natación Axarquía</small><h1>Campeonatos</h1><p>Top-10 en Andalucía y España</p></div></div>
    </div>
    ${rankingsNavHTML('campeonatos')}
    <div class="note">Top-10 del club en Campeonatos de España y de Andalucía (incluidas las fases de zona). El puesto es entre los nacidos en su mismo año. Pulsa una línea para desplegarla y ver toda esa competición del nadador.</div>
    <div class="flt"><span class="flt-l">Campeonato</span>${chipsHTML('lv', [['all', 'Todos', cuentaC({lv: 'all'})], ['es', nivelHTML('es') + ' España', cuentaC({lv: 'es'})], ['an', nivelHTML('an') + ' Andalucía', cuentaC({lv: 'an'})]], lv)}</div>
    <div class="grid g2" style="gap:6px 12px">
      <div class="flt"><span class="flt-l">Categoría 26-27</span>${chipsHTML('cat', [['all', 'Todas', cuentaC({cat: 'all'})], ...DATA.cats.map(c => [c.key, c.label, cuentaC({cat: c.key})])], cat)}</div>
      <div class="flt"><span class="flt-l">Sexo</span>${chipsHTML('g', [['all', 'Todos', cuentaC({g: 'all'})], ['M', 'Chicos', cuentaC({g: 'M'})], ['F', 'Chicas', cuentaC({g: 'F'})]], g)}</div>
    </div>
    <p class="camp-frase"><b>${D.length}</b> resultados entre los diez primeros en campeonatos${medL.length ? ` de <b>${medL.length}</b> nadador${medL.length === 1 ? '' : 'es'}` : ''}: <b>${tot.o}</b> primer${tot.o === 1 ? '' : 'os'} puesto${tot.o === 1 ? '' : 's'}, <b>${tot.p}</b> segundo${tot.p === 1 ? '' : 's'} y <b>${tot.b}</b> tercero${tot.b === 1 ? '' : 's'}.</p>
    <div class="kpis" style="margin:4px 0 14px">
      <div class="kpi hl"><b>${D.length}</b><span>Top 10 en campeonatos${niveles.length > 1 ? `<br>${niveles.map(k => `${nivelHTML(k)} ${NIV[k]}: ${MD[k].n}`).join(' · ')}` : ''}</span></div>
      <div class="kpi"><b>${tot.o}</b><span>primeros puestos${niveles.length > 1 ? `<br>${niveles.map(k => `${nivelHTML(k)} ${MD[k].tot.o}`).join(' · ')}` : ''}</span></div>
      <div class="kpi"><b>${tot.p}</b><span>segundos puestos${niveles.length > 1 ? `<br>${niveles.map(k => `${nivelHTML(k)} ${MD[k].tot.p}`).join(' · ')}` : ''}</span></div>
      <div class="kpi"><b>${tot.b}</b><span>terceros puestos${niveles.length > 1 ? `<br>${niveles.map(k => `${nivelHTML(k)} ${MD[k].tot.b}`).join(' · ')}` : ''}</span></div>
    </div>
    <div class="grid" style="grid-template-columns:minmax(0,1fr)">
      ${niveles.length ? niveles.map(k => { const M = MD[k].lista; return `<div class="card"><div class="h">${nivelHTML(k)}Medallero · Campeonato de ${NIV[k]}</div>
        <table class="rt med" data-med="${k}"><tr><th>Nadador</th><th class="num" title="Primeros puestos">1º</th><th class="num" title="Segundos puestos">2º</th><th class="num" title="Terceros puestos">3º</th><th class="num" title="Veces entre los 10 primeros de su año">Top 10</th></tr>
        ${M.map((m, i) => `<tr class="click ${m.s.benicio ? 'me' : ''}" data-href="${fichaHref(m.s)}" ${i >= 10 ? 'hidden' : ''}><td style="max-width:0;width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${esc(m.s.n)}</b><div class="tiny muted">${esc(m.s.catl || '')}</div></td>
          <td class="num">${m.o || '·'}</td><td class="num">${m.p || '·'}</td><td class="num">${m.b || '·'}</td><td class="num"><b>${m.t}</b></td></tr>`).join('')}</table>
          ${M.length > 10 ? `<p style="margin-top:10px"><button class="btn ghost" data-med-mas="${k}">Ver los ${M.length} nadadores</button></p>` : ''}</div>`; }).join('')
        : '<div class="card"><p class="empty">Sin resultados con estos filtros.</p></div>'}
      <div class="card"><div class="h">${ico('copa')}Top 10 por campeonato <span class="h-n">(${D.length} en ${grupos.length} campeonato${grupos.length === 1 ? '' : 's'})</span></div>
        ${D.length ? grupos.map(([k, G], i) => `<details class="camp-g"${i < 3 ? ' open' : ''}><summary><span class="camp-gl">${nivelHTML(G[0].lv)}<b>${esc(G[0].comp)}</b></span><span class="tiny muted">${dfmt(G[0].date)} · ${G.length} top-10</span></summary>
          ${rkLista(G.map(fila), 'ancha')}</details>`).join('') : '<p class="empty">Sin resultados con estos filtros.</p>'}</div>
    </div>`;

  const cm = document.getElementById('camp-mas');
  if (cm) cm.onclick = () => { app.querySelectorAll('#camp-l .rk-r[hidden]').forEach(tr => tr.hidden = false); cm.remove(); };
  app.querySelectorAll('[data-med-mas]').forEach(b => b.onclick = () => { app.querySelectorAll(`[data-med="${b.dataset.medMas}"] tr[hidden]`).forEach(tr => tr.hidden = false); b.remove(); });
  rkBind(app);
  app.querySelectorAll('[data-href]').forEach(tr => tr.onclick = () => { location.hash = tr.dataset.href; });
  onChips(app, 'lv', v => go({lv: v}));
  onChips(app, 'cat', v => go({cat: v}));
  onChips(app, 'g', v => go({g: v}));
}
