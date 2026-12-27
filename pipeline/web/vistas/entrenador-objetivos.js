/* Objetivos que pone el entrenador a cada nadador (solo los ven los entrenadores).
   Se guardan en Firebase, en nadadores.objetivos (las reglas ya lo permiten): [{id, ev, pool, cs, ini, hasta, para, ts, por, nombre} | {id, txt, hasta, hecho, ts, por, nombre}]
   Los de tiempo se dan por conseguidos solos: hace falta una marca de competición real en esa piscina desde el día en que se puso. */
const EOB = (() => {
  const hoyD = () => entDia(Date.now()), pisc = p => `piscina de ${p.replace('m', ' m')}`, masDias = (d, n) => entDia(Date.parse(d + 'T12:00:00') + n * 864e5);
  const docs = id => ((ENT.datos || {}).nadadores || []).filter(n => String(n.rfen || '') === String(id));
  const vale = o => o && o.id && (o.txt || (o.ev && o.cs > 0 && (o.pool === '25m' || o.pool === '50m')));
  const de = id => docs(id).flatMap(n => (Array.isArray(n.objetivos) ? n.objetivos : []).filter(vale).map(o => Object.assign({nId: n.id}, o))).sort((a, b) => (a.hasta || '9999').localeCompare(b.hasta || '9999') || b.ts - a.ts);

  /* su mejor tiempo hoy en esa prueba, puesto en la piscina del objetivo */
  function actual(s, ev, pool) { let m = null; ((s.ev || []).find(e => e.e === ev) || {h: []}).h.forEach(x => { if (x[8]) return; const c = x[2] === pool ? x[1] : conv(x[1], x[2], pool, s.g, ev); if (c != null && (!m || c < m.cs)) m = {cs: Math.round(c), real: x[1], pool: x[2], fecha: x[0]}; }); return m; }
  /* cómo va: hecho {fecha, cs} · falta (centésimas) · pct (0 a 100 del camino desde el día en que se puso) · vencido */
  function estado(s, o, hoy = hoyD()) {
    if (o.txt) return {hecho: o.hecho ? {fecha: entDia(o.hecho)} : null, falta: null, pct: o.hecho ? 100 : 0, vencido: !o.hecho && !!o.hasta && o.hasta < hoy};
    const d0 = entDia(o.ts), H = ((s.ev || []).find(e => e.e === o.ev) || {h: []}).h.filter(x => !x[8] && x[2] === o.pool && x[0] >= d0 && x[1] <= o.cs).sort((a, b) => a[0].localeCompare(b[0]))[0], a = actual(s, o.ev, o.pool);
    if (H) return {hecho: {fecha: H[0], cs: H[1]}, falta: 0, pct: 100, vencido: false, a};
    const falta = a ? a.cs - o.cs : null, ini = o.ini > o.cs ? o.ini : null;
    return {hecho: null, falta, a, pct: falta == null ? 0 : falta <= 0 ? 99 : ini ? Math.max(0, Math.min(99, (ini - a.cs) / (ini - o.cs) * 100)) : 0, vencido: !!o.hasta && o.hasta < hoy};
  }
  const titulo = o => o.txt ? o.txt : `${o.ev} en ${fmt(o.cs)}`;
  const detalle = (o, E) => E.hecho ? `Conseguido el ${dfmt(E.hecho.fecha)}${E.hecho.cs ? ` con ${fmt(E.hecho.cs)}` : ''}` : [o.txt ? '' : E.falta == null ? 'Aún no la ha nadado' : E.falta <= 0 ? `Ya lo vale en la otra piscina` : `Le faltan ${tSeg(E.falta)}`, o.hasta ? `${E.vencido ? 'era para el' : 'para el'} ${dfmt(o.hasta)}` : ''].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) || 'Sin fecha';

  /* ideas de tiempo a partir de su marca: el siguiente segundo redondo, un 1 y un 2 % menos, y las mínimas de su campeonato si están a su alcance (hasta un 8 %) */
  function ideas(s, ev, pool) {
    const a = actual(s, ev, pool), L = []; if (!a) return L; const paso = distOf(ev) >= 400 ? 500 : 100, baja = Math.floor((a.cs - 1) / paso) * paso;
    if (baja > 0) L.push([baja, `Bajar de ${fmt(baja).replace(/,00$/, '')}`, baja - 1]); [1, 2].forEach(p => L.push([Math.round(a.cs * (1 - p / 100)), `Un ${p} % menos`]));
    [[minAndalucia, 'Mínima de Andalucía'], [minEspana, 'Mínima de España']].forEach(([f, t]) => { let m = null; try { m = f(s, ev, pool); } catch (e) { /* sin tabla para su edad */ } if (m && m.cs < a.cs && (a.cs - m.cs) / m.cs <= .08) L.push([m.cs, t]); });
    return L.map(([cs, t, v]) => ({cs: v || cs, t}));
  }
  const finTemporada = hoy => `${+hoy.slice(0, 4) + (+hoy.slice(5, 7) >= 9 ? 1 : 0)}-07-31`;
  function plazos(S, hoy = hoyD()) { const C = CTOS.filter(c => c.d1 > hoy && c.id !== 'liga' && S.some(s => c.cats.includes(s.cat) && (!c.soloAnios || c.soloAnios.includes(s.y)))).sort((a, b) => a.d1.localeCompare(b.d1)); return [['', 'Sin fecha'], ...C.map(c => [c.d2 < c.d1 ? c.d1 : c.fechaTxt ? c.d1 : c.d2, `${c.nombre.replace(/^[IVXLC]+ /, '').replace(/ \(\d.*$/, '').replace('Campeonatos', 'Ctos.').replace('Campeonato', 'Cto.')}, ${dfmt(c.d1)}`]), [finTemporada(hoy), 'Final de temporada'], ['otra', 'Elegir una fecha']]; }
  const plazoHTML = (S, cur) => { const P = plazos(S), k = !cur ? '' : P.some(p => p[0] === cur) ? cur : 'otra'; return `<label>Para cuándo<select name="plazo">${P.map(([v, t]) => `<option value="${esc(v)}"${v === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label><label data-otra${k === 'otra' ? '' : ' hidden'}>Fecha<input type="date" name="hasta" value="${esc(cur || '')}"></label>`; };
  const plazoMonta = box => { const p = box.querySelector('[name=plazo]'), o = box.querySelector('[data-otra]'); p.onchange = () => { o.hidden = p.value !== 'otra'; }; return () => (p.value === 'otra' ? box.querySelector('[name=hasta]').value : p.value) || null; };
  const nuevoId = () => Math.random().toString(36).slice(2, 10), firma = () => ({ts: Date.now(), por: ENTE.correo(), nombre: ENT.nombre || ENTE.correo()});
  const quita = o => { const x = Object.assign({}, o); delete x.nId; return x; };
  const error = (box, t) => { box.querySelector('.en-err').textContent = t; };
  /* antes de cambiar la lista se vuelve a leer la ficha: si otro entrenador acaba de añadir algo, no se pierde */
  const cambia = (box, nId, f, txt) => ENTE.frescas([nId], 'objetivos').then(() => { const n = docs0(nId); ENTE.hazlo(box, [['nadadores', nId, {objetivos: f(Array.isArray(n.objetivos) ? n.objetivos : [])}]], txt); });
  const docs0 = nId => ENT.datos.nadadores.find(n => n.id === nId) || {};
  const pruebasDe = s => { const T = [...new Set([...(s.ev || []).map(e => e.e), ...EGR.PRUEBAS])]; return T.sort((a, b) => STROKES.indexOf(strokeOf(a)) - STROKES.indexOf(strokeOf(b)) || distOf(a) - distOf(b)); };

  /* poner o cambiar un objetivo. o0 = el que se edita; ev0 = prueba con la que se abre */
  function editar(s, o0, ev0) {
    const D = docs(s.id); if (!D.length) return ENTE.ventana('Falta un paso', esc(s.n), '<p>Todavía no está en la lista del cronómetro. Ábrelo, entra en Equipos, pulsa «Sincronizar con la web» y vuelve.</p>', () => {});
    const top = [...(s.ev || [])].sort((a, b) => b.pts - a.pts)[0], ev1 = (o0 && o0.ev) || ev0 || (top || {}).e || '50 Libre', P1 = (o0 && o0.pool) || '25m';
    ENTE.ventana(o0 ? 'Cambiar el objetivo' : 'Nuevo objetivo', esc(s.n), `${o0 ? '' : `<div class="eo-tipo">${chipsHTML('eotipo', [['t', 'Un tiempo'], ['x', 'Otra cosa']], 't')}</div>`}
      <div data-t="t"${o0 && o0.txt ? ' hidden' : ''}><div class="dos"><label>Prueba<select name="ev">${pruebasDe(s).map(e => `<option${e === ev1 ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select></label><label>Piscina<select name="pool"><option value="25m"${P1 === '25m' ? ' selected' : ''}>25 m</option><option value="50m"${P1 === '50m' ? ' selected' : ''}>50 m</option></select></label></div>
        <p class="eo-ahora" data-ahora></p><label>Tiempo que buscamos<input name="cs" inputmode="decimal" autocomplete="off" placeholder="32,45" value="${o0 && o0.cs ? fmt(o0.cs) : ''}"></label><div class="chips eo-ideas" data-ideas></div></div>
      <div data-t="x"${o0 && o0.txt ? '' : ' hidden'}><label>Qué buscamos<textarea name="txt" rows="3" maxlength="200" placeholder="Por ejemplo: viraje de braza sin parar, venir 4 días por semana…">${esc((o0 && o0.txt) || '')}</textarea></label></div>
      ${plazoHTML([s], o0 && o0.hasta)}<button type="button" class="en-ok">Guardar</button>${o0 ? `${o0.txt ? `<button type="button" class="p-ver eo-hecho">${o0.hecho ? 'Marcar como pendiente' : 'Marcar como conseguido'}</button>` : ''}<button type="button" class="en-bor">Borrar el objetivo</button>` : ''}<p class="p-nota">Solo lo ven los entrenadores.${o0 && o0.nombre ? ` Lo puso ${esc(o0.nombre)} el ${dfmt(entDia(o0.ts))}.` : ''}</p>`, box => {
      const v = k => box.querySelector(`[name=${k}]`), plazo = plazoMonta(box); let tipo = o0 && o0.txt ? 'x' : 't';
      const pinta = () => { const a = actual(s, v('ev').value, v('pool').value), I = ideas(s, v('ev').value, v('pool').value); box.querySelector('[data-ahora]').innerHTML = a ? `Su mejor tiempo es <b>${fmt(a.cs)}</b>${a.pool === v('pool').value ? '' : ` (${fmt(a.real)} en ${pisc(a.pool)}, pasado)`}, del ${dfmt(a.fecha)}.` : 'Todavía no la ha nadado en competición.'; box.querySelector('[data-ideas]').innerHTML = I.map(x => `<button type="button" class="chip" data-idea="${x.cs}">${esc(x.t)}<span class="n">${fmt(x.cs)}</span></button>`).join(''); };
      pinta(); v('ev').onchange = v('pool').onchange = pinta; box.querySelector('[data-ideas]').onclick = e => { const b = e.target.closest('[data-idea]'); if (b) v('cs').value = fmt(+b.dataset.idea); };
      onChips(box, 'eotipo', k => { tipo = k; box.querySelectorAll('[data-chips=eotipo] .chip').forEach(b => b.classList.toggle('on', b.dataset.v === k)); box.querySelectorAll('[data-t]').forEach(d => { d.hidden = d.dataset.t !== k; }); });
      box.querySelector('.en-ok').onclick = () => { let x; const hasta = plazo();
        if (tipo === 'x') { const t = v('txt').value.trim(); if (!t) return error(box, 'Escribe qué buscamos.'); x = {txt: t, hasta}; }
        else { const ms = ENTE.lee(v('cs').value), cs = ms && Math.round(ms / 10), ev = v('ev').value, pool = v('pool').value, a = actual(s, ev, pool); if (!cs) return error(box, 'Escribe el tiempo así: 1:05,32 (o 1,05,32) o 32,45'); if (cs < distOf(ev) * 40) return error(box, `Ese tiempo es imposible para ${ev}. Revísalo.`); if (a && a.cs <= cs && a.pool === pool) return error(box, `Ya lo tiene: su mejor tiempo es ${fmt(a.cs)}. Pon uno más rápido.`);
          x = {ev, pool, cs, hasta, ini: o0 && o0.ev === ev && o0.pool === pool ? o0.ini || null : a ? a.cs : null}; }
        const nId = o0 ? o0.nId : D[0].id; cambia(box, nId, L => o0 ? L.map(q => q.id === o0.id ? Object.assign({}, q, x) : q) : [...L, Object.assign({id: nuevoId()}, x, firma())], 'Objetivo guardado'); };
      const h = box.querySelector('.eo-hecho'), b = box.querySelector('.en-bor'); if (h) h.onclick = () => cambia(box, o0.nId, L => L.map(q => q.id === o0.id ? Object.assign({}, q, {hecho: o0.hecho ? null : Date.now()}) : q), o0.hecho ? 'Vuelve a estar pendiente' : 'Conseguido'); if (b) b.onclick = () => cambia(box, o0.nId, L => L.filter(q => q.id !== o0.id), 'Objetivo borrado'); });
  }

  /* el mismo reto a todo el grupo: a cada uno, un tanto por ciento menos de SU marca */
  function varios(S, ev, nombre) {
    const L = S.map(s => ({s, a: actual(s, ev, '25m'), d: docs(s.id)[0], ya: de(s.id).some(o => o.ev === ev && !estado(s, o).hecho)})).filter(x => x.a && x.d).sort((a, b) => a.a.cs - b.a.cs), pcts = [[1, '1 %'], [2, '2 %'], [3, '3 %']]; let p = 2;
    const eligeEv = `<label>Prueba<select name="evg">${EGR.PRUEBAS.map(e => `<option${e === ev ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select></label>`, montaEv = box => { box.querySelector('[name=evg]').onchange = e => { const v = e.target.value; closeEvo(); varios(S, v, nombre); }; };
    if (!L.length) return ENTE.ventana('Objetivo para el grupo', esc(nombre), `${eligeEv}<p>Nadie de este grupo tiene marca en ${esc(ev)}, o aún no está en la lista del cronómetro.</p>`, montaEv);
    const meta = x => Math.round(x.a.cs * (1 - p / 100));
    ENTE.ventana('Objetivo para el grupo', `${esc(nombre)}. A cada uno, un poco menos de su propia marca, en piscina de 25 m.`, `${eligeEv}<div class="eo-pct">${chipsHTML('eopct', pcts, p)}</div>${plazoHTML(S, null)}<div class="eo-var">${L.map((x, i) => `<label><input type="checkbox" value="${i}"${x.ya ? '' : ' checked'}><span>${esc(PANEL.nomCorto(x.s.n))}<small>${x.ya ? 'Ya tiene uno en esta prueba' : `Ahora ${fmt(x.a.cs)}`}</small></span><b data-m="${i}"></b></label>`).join('')}</div><button type="button" class="en-ok"></button>`, box => {
      montaEv(box); const plazo = plazoMonta(box), sel = () => [...box.querySelectorAll('.eo-var input:checked')].map(i => L[+i.value]), ok = box.querySelector('.en-ok'), pinta = () => { box.querySelectorAll('[data-m]').forEach(b => { b.textContent = fmt(meta(L[+b.dataset.m])); }); const n = sel().length; ok.textContent = n === 1 ? 'Poner 1 objetivo' : `Poner ${n} objetivos`; ok.disabled = !n; };
      pinta(); box.querySelector('.eo-var').onchange = pinta; onChips(box, 'eopct', v => { p = +v; box.querySelectorAll('[data-chips=eopct] .chip').forEach(b => b.classList.toggle('on', b.dataset.v === v)); pinta(); });
      ok.onclick = async () => { const X = sel(), hasta = plazo(); ok.disabled = true; await ENTE.frescas(X.map(x => x.d.id), 'objetivos'); ENTE.hazlo(box, X.map(x => ['nadadores', x.d.id, {objetivos: [...(docs0(x.d.id).objetivos || []), Object.assign({id: nuevoId(), ev, pool: '25m', cs: meta(x), ini: x.a.cs, hasta}, firma())]}]), 'Objetivos guardados'); }; });
  }

  const fila = (s, o, nom) => { const E = estado(s, o); return `<button type="button" class="eo-f${E.hecho ? ' ok' : ''}" data-ob="${esc(o.id)}" data-obs="${esc(s.id)}"><span>${nom ? `<b>${esc(PANEL.nomCorto(s.n))}</b>` : ''}<${nom ? 'em' : 'b'}>${esc(titulo(o))}</${nom ? 'em' : 'b'}><small class="${E.hecho ? 'good' : ''}">${esc(detalle(o, E))}</small></span>${E.hecho ? '<strong>Hecho</strong>' : o.txt ? '' : `<strong>${Math.round(E.pct)} %</strong>`}${o.txt ? '' : `<i class="eo-b"><u style="width:${E.hecho ? 100 : Math.max(2, E.pct).toFixed(0)}%"></u></i>`}</button>`; };
  const pulsa = e => { const b = e.target.closest('[data-obs]'); if (!b) return false; const s = SW[b.dataset.obs]; if (!s) return false; editar(s, b.dataset.ob ? de(s.id).find(o => o.id === b.dataset.ob) : null, b.dataset.obev); return true; };
  /* caja de la ficha del nadador */
  const caja = s => { const L = de(s.id); return `<div class="p-caja" data-eo-caja><h2>Sus objetivos</h2><p class="p-sub">Solo los ven los entrenadores.</p>${L.length ? `<div class="eo-l">${L.map(o => fila(s, o)).join('')}</div>` : ''}<button type="button" class="p-ver" data-obs="${esc(s.id)}">Poner un objetivo</button></div>`; };

  const nombres = L => `<div class="eo-sin">${L.map(s => `<button type="button" class="chip" data-obs="${esc(s.id)}">${esc(PANEL.nomCorto(s.n))}</button>`).join('')}</div>`;
  /* pestaña Objetivos: los del grupo */
  function vista(S, filtros) {
    const X = S.flatMap(s => de(s.id).map(o => ({s, o, E: estado(s, o)}))), H = X.filter(x => x.E.hecho).sort((a, b) => b.E.hecho.fecha.localeCompare(a.E.hecho.fecha)), P = X.filter(x => !x.E.hecho), v = P.filter(x => x.E.vencido), c = P.filter(x => !x.E.vencido).sort((a, b) => b.E.pct - a.E.pct || (a.o.hasta || '9').localeCompare(b.o.hasta || '9')), sin = S.filter(s => !X.some(x => x.s === s && !x.E.hecho)), l = L => `<div class="eo-l">${L.map(x => fila(x.s, x.o, true)).join('')}</div>`;
    return `<div class="p-caja">${filtros}<h2>Objetivos</h2>${X.length ? `<p class="p-des-g"><b>${H.length} de ${X.length}</b><span>${H.length === 1 ? 'objetivo conseguido' : 'objetivos conseguidos'}.</span></p>` : `<p class="p-sub">Pon a cada nadador un tiempo o algo que mejorar. Los tiempos se marcan solos como conseguidos cuando los nada en competición.</p>`}
      <div class="eo-acc"><button type="button" class="btn" data-eo-varios>Poner uno a todo el grupo</button></div></div>
      ${c.length ? `<div class="p-caja"><h2>En marcha</h2><p class="p-sub">Primero, los que están más cerca. El porcentaje es lo que lleva recorrido desde que se puso.</p>${l(c.slice(0, 8))}${c.length > 8 ? `<details><summary>Ver los ${c.length}</summary>${l(c.slice(8))}</details>` : ''}</div>` : ''}
      ${v.length ? `<div class="p-caja"><h2>Pasó la fecha</h2><p class="p-sub">Pulsa para darle más tiempo o cambiarlo.</p>${l(v)}</div>` : ''}
      ${H.length ? `<div class="p-caja"><h2>Conseguidos</h2>${l(H.slice(0, 5))}${H.length > 5 ? `<details><summary>Ver los ${H.length}</summary>${l(H.slice(5))}</details>` : ''}</div>` : ''}
      ${sin.length ? `<div class="p-caja"><h2>Sin objetivo</h2><p class="p-sub">Pulsa un nombre para ponerle uno.</p>${nombres(sin.slice(0, 8))}${sin.length > 8 ? `<details><summary>Ver los ${sin.length}</summary>${nombres(sin.slice(8))}</details>` : ''}</div>` : ''}`;
  }
  return {de, estado, actual, ideas, plazos, editar, varios, caja, vista, pulsa, titulo, detalle, docs, finTemporada, masDias};
})();
