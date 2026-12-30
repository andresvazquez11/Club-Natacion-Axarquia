/* Mi grupo en el directo: el mismo grupo del resumen (cna_grupo, ver tarjeta.js) visto como «mi nadador»: quién es el próximo, las demás carreras por
   orden de salida y los tiempos según van nadando. Solo se ve en la web: los avisos en el móvil son solo de «mi nadador». */
const DIR_VISTA_LS = 'cna_dir_vista';
/* 'mio' | 'grupo': la última elegida; sin nadador propio en la competición, el grupo */
function dirVista(hayMios) {
  if (!grupoLeer().ids.length) return 'mio';
  let v = null; try { v = localStorage.getItem(DIR_VISTA_LS); } catch (e) { /* sin almacenamiento */ }
  return v === 'grupo' || v === 'mio' ? v : hayMios ? 'mio' : 'grupo';
}
const dirVistaGuardar = v => { try { localStorage.setItem(DIR_VISTA_LS, v); } catch (e) { /* sin almacenamiento */ } };
function dirVistaHTML(vista, hayMios) {
  const g = grupoLeer();
  if (!g.ids.length) return `<div class="dir-vista"><button type="button" class="chip peq" data-grupo-editar>${ico('grupo')}Seguir a un grupo de nadadores</button></div>`;
  const b = (v, t) => `<button type="button" class="chip ${vista === v ? 'on' : ''}" data-dir-vista="${v}" aria-pressed="${vista === v}">${t}</button>`;
  return `<div class="dir-vista">${b('mio', 'Mi nadador')}${b('grupo', esc(g.nombre))}</div>${vista === 'mio' && !hayMios ? '<p class="small muted" style="margin:0 2px 10px">Tu nadador no aparece en las series de esta competición.</p>' : ''}`;
}
/* Carreras del grupo por orden de salida: lo de dirSusPruebas + ids (varios si comparten relevo), fase y faltan.
   fase: 'hecha' · 'sinres' (ya se nadó, sin resultado publicado) · 'pend'. faltan = series por nadar antes que la suya
   (se cuentan series nadadas, no la hora, que es aproximada). */
function dirGrupoCarreras(c, ids) {
  if (!c || !c.lenex) return [];
  const hoy = dirHoy(), info = new Map(), ses = new Map(), dia = p => p.fecha || c.desde || '';
  const orden = (a, b) => dia(a).localeCompare(dia(b)) || (a.hora || '').localeCompare(b.hora || '') || (a.num || 0) - (b.num || 0);
  c.lenex.pruebas.forEach(p => { const k = dia(p) + '|' + (p.sesion || ''); ses.set(k, (ses.get(k) || []).concat([p])); });
  const S = [...ses.values()].map(L => L.sort(orden));
  // ¿una sesión va entera antes que otra del mismo día (mañana y tarde)? Si se solapan (o casi: menos de 30 min) son piscinas o grupos en paralelo y cada una lleva su cuenta
  const antes = (A, B) => { const a = dirVivoMin(A[A.length - 1].hora), b = dirVivoMin(B[0].hora);
    return A !== B && dia(A[0]) === dia(B[0]) && a !== null && b !== null && b - a >= 30; };
  const conTiempo = L => L.some(p => p.filas.some(f => f.t));
  S.sort((A, B) => orden(A[0], B[0])).forEach(L => {
    let ult = S.some(B => antes(L, B) && conTiempo(B)) ? L.length : -1;      // ya se nada la sesión siguiente: esta acabó
    if (ult < 0) L.forEach((p, i) => { if (p.filas.some(f => f.t)) ult = i; });      // solo tiempos: una baja puede publicarse antes de nadarse
    let delante = S.filter(A => antes(A, L)).reduce((n, A) => n + A.reduce((m, p) => m + info.get(p).pend.length, 0), 0);
    L.forEach((p, i) => {
      const conT = Math.max(0, ...p.filas.filter(f => f.t).map(f => f.serie || 0));
      const pend = i < ult ? [] : [...new Set(p.filas.map(f => f.serie))].filter(n => n > conT && p.filas.some(f => f.serie === n && !f.estado));
      info.set(p, {pend, delante, empezada: ult >= 0}); delante += pend.length;
    });
  });
  const por = new Map();
  ids.forEach(id => dirSusPruebas(c, String(id)).forEach(x => { const y = por.get(x.f); if (y) y.ids.push(String(id)); else por.set(x.f, Object.assign(x, {ids: [String(id)]})); }));
  return [...por.values()].map(x => {
    const n = info.get(x.p), d = dia(x.p), pasada = d < hoy || c.estado === 'terminada';
    const fase = x.f.t || x.f.estado ? 'hecha' : pasada || (x.f.serie && !n.pend.includes(x.f.serie)) ? 'sinres' : 'pend';
    return Object.assign(x, {fase, dia: d, empezada: n.empezada, faltan: fase === 'pend' ? n.delante + n.pend.filter(s => s < x.f.serie).length : 0});
  }).sort((a, b) => orden(a.p, b.p) || (a.f.serie || 0) - (b.f.serie || 0));
}
const dirGrupoNombres = ids => ids.map(id => esc(tjCorto(SW[id].n))).join(' y ');
const dirGrupoFalta = x => x.dia !== dirHoy() ? '' : x.faltan ? (x.faltan === 1 ? 'Falta 1 serie' : `Faltan ${x.faltan} series`) : x.empezada ? 'Sale ahora' : 'Primera serie';
const dirGrupoSerie = x => `${x.f.serie ? `serie ${x.posSerie} de ${x.series}` : 'serie por publicar'}${x.f.calle ? ` · calle ${Number(x.f.calle)}` : ''}`;
function dirGrupoHTML(c, g) {
  const L = dirGrupoCarreras(c, g.ids), pend = L.filter(x => x.fase === 'pend'), hechas = L.filter(x => x.fase !== 'pend'), varios = c.desde !== c.hasta;
  const nadan = new Set(L.flatMap(x => x.ids)), no = g.ids.filter(id => !nadan.has(String(id))), href = x => `#directo?c=${Number(c.id)}&n=${Number(x.ids[0])}`;
  const hora = x => `<span class="dir-g-h">${varios ? `<small>${dfmt(x.dia).slice(0, 5)}</small>` : ''}<b>${esc(x.p.hora || '·')}</b></span>`;
  const R = new Map([...new Set(hechas.map(x => x.dia))].flatMap(d => tjCarrerasDia(c, d)).map(r => [r.f, r]));      // mejor marca y diferencia, como en el resumen
  const px = pend[0], falta = px ? dirGrupoFalta(px) : '';
  const proximo = !px ? '' : `<a class="dir-g-px" href="${href(px)}"><small>Próximo a nadar${falta ? ` · <b>${falta}</b>` : ''}</small><strong>${dirGrupoNombres(px.ids)}</strong>
      <span>${esc(px.p.nombre)}${px.f.rel ? ' (relevo)' : ''} · ${varios ? dfmt(px.dia).slice(0, 5) + ' · ' : ''}${esc(px.p.hora || '')}</span><span>${dirGrupoSerie(px)}</span></a>${dirCuentaHTML(c, px)}`;
  const filaP = x => `<a class="dir-g-f" href="${href(x)}">${hora(x)}<span class="dir-g-t"><b>${dirGrupoNombres(x.ids)}</b><small>${esc(x.p.nombre)} · ${dirGrupoSerie(x)}</small></span><span class="dir-g-r"><small>${dirGrupoFalta(x)}</small></span></a>`;
  const filaH = x => { const r = R.get(x.f) || {}, po = x.f.t ? dirPuestoOficial(x.p, x.f) : null;
    return `<a class="dir-g-f" href="${href(x)}">${hora(x)}<span class="dir-g-t"><b>${dirGrupoNombres(x.ids)}</b><small>${esc(x.p.nombre)}${po ? ` · ${esc(po.puesto)}º${po.de >= po.puesto ? ' de ' + esc(po.de) : ''}` : ''}</small></span>
      <span class="dir-g-r">${x.fase === 'sinres' ? '<small>Sin resultado aún</small>' : `<b>${dirTiempo(x.f)}${r.pb ? ' ★' : ''}</b>${r.dif != null ? `<small class="${r.dif < 0 ? 'good' : ''}">${tjDif(r.dif)} s</small>` : ''}`}</span></a>`; };
  return `<div class="card dir-grupo"><div class="dir-mi-h"><h3>${esc(g.nombre)}</h3><button type="button" class="chip peq" data-grupo-editar>Editar grupo</button></div>
    ${!L.length ? '<p class="small muted">Nadie del grupo aparece en las series publicadas de esta competición.</p>' : ''}
    ${proximo}
    ${pend.length > 1 ? `<div class="ent-sel">Después</div>${pend.slice(1, 4).map(filaP).join('')}${pend.length > 4 ? `<details class="dir-mas dir-g-mas"><summary>Ver las otras ${pend.length - 4} por nadar</summary>${pend.slice(4).map(filaP).join('')}</details>` : ''}` : ''}
    ${hechas.length ? `<div class="ent-sel">Tiempos del grupo (${hechas.filter(x => x.fase === 'hecha').length} de ${L.length} carreras)</div>${hechas.slice().reverse().map(filaH).join('')}
      <p class="tiny muted" style="margin:6px 0 0">★ mejor marca personal. En verde, lo que mejora su marca anterior.</p>
      <button type="button" class="btn" style="margin-top:10px" data-tj="g:${varios ? '*' : esc(c.desde)}">Resumen del grupo para WhatsApp</button>` : ''}
    ${L.length && no.length ? `<p class="tiny muted" style="margin:8px 0 0">No nada${no.length === 1 ? '' : 'n'} en esta competición: ${no.map(id => esc(tjCorto(SW[id].n))).join(', ')}.</p>` : ''}</div>`;
}
