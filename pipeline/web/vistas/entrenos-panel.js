/* Entrenamientos, de un vistazo: lo que ve primero el entrenador (#entrenamientos) y la ficha del nadador (#nadador/<id>/entrenos).
   Las cuentas van arriba y no tocan la página; las tablas de siempre siguen en entrenamientos.js.
   T = tiempos de entTiempos(): {nId, n, rfen, dia, fecha, sesId, ronda, ev, cs, parciales, comp, nota…}, de más antiguo a más nuevo. */
const ENTP = (() => {
  const media = L => L.reduce((a, x) => a + x, 0) / L.length, mediana = L => { const v = [...L].sort((a, b) => a - b), k = v.length >> 1; return v.length % 2 ? v[k] : (v[k - 1] + v[k]) / 2; };
  const por = (L, f) => { const M = new Map(); L.forEach(x => { const k = f(x); if (!M.has(k)) M.set(k, []); M.get(k).push(x); }); return M; };
  const norm = T => T.filter(t => t.ev && !t.comp);   // las simulaciones de competición no son una serie más
  const marcaDe = (t, sw) => { const s = t.rfen && sw && Object.hasOwn(sw, t.rfen) ? sw[t.rfen] : null; return s && !t.rota ? entMejorCompeticion(s, t.ev) : null; };

  /* lo más interesante de un entreno: H = sus tiempos, T = todos. Solo cosas buenas y comprobables:
     mejor: su tiempo más rápido en entreno en esa prueba (si ya la había nadado otro día) · regular: series más iguales · final: acabó más rápido que empezó · cerca: a un paso de su marca de competición */
  function destacados(T, H, sw) {
    const R = {mejor: [], regular: [], final: [], cerca: []};
    por(H.filter(t => t.ev), t => t.nId + '|' + t.ev).forEach(L => {
      L.sort((a, b) => a.ronda - b.ronda); const t = L[0], b = L.reduce((a, x) => x.cs < a.cs ? x : a), antes = T.filter(x => x.nId === t.nId && x.ev === t.ev && x.dia < t.dia).map(x => x.cs), base = {nId: t.nId, n: t.n, rfen: t.rfen, ev: t.ev, cs: b.cs};
      if (antes.length) { const a = Math.min(...antes); if (b.cs < a) R.mejor.push({...base, dif: a - b.cs, pct: (a - b.cs) / a * 100}); }
      const m = marcaDe(t, sw); if (m && b.cs <= m.cs * 1.05) R.cerca.push({...base, dif: b.cs - m.cs, pct: (b.cs - m.cs) / m.cs * 100});
      const C = L.filter(x => !x.comp).map(x => x.cs); if (C.length < 4) return; const md = media(C), k = Math.max(1, Math.floor(C.length / 3));
      R.regular.push({...base, media: Math.round(md), dif: Math.max(...C) - Math.min(...C), pct: (Math.max(...C) - Math.min(...C)) / md * 100, veces: C.length});
      const i = media(C.slice(0, k)), f = media(C.slice(-k)); if (f < i * .997) R.final.push({...base, dif: Math.round(i - f), pct: (i - f) / i * 100}); });
    R.mejor.sort((a, b) => b.pct - a.pct); R.cerca.sort((a, b) => a.pct - b.pct); R.regular.sort((a, b) => a.pct - b.pct); R.final.sort((a, b) => b.pct - a.pct); return R;
  }

  /* cómo va cada uno: sus últimas 4 semanas frente a las 4 de antes, comparando cada prueba solo consigo misma (la mediana de cada día).
     Hacen falta 2 días de cada lado en total. + = va más rápido */
  function forma(T, hasta) {
    const z = Date.parse(hasta + 'T12:00:00Z'), hace = d => (z - Date.parse(d + 'T12:00:00Z')) / 864e5, out = [];
    por(norm(T), t => t.nId).forEach(L => { let s = 0, w = 0; const A = new Set(), B = new Set(), evs = [];
      por(L, t => t.ev).forEach((E, ev) => { const D = [...por(E, t => t.dia)].map(([d, x]) => ({d, h: hace(d), m: mediana(x.map(t => t.cs))})), a = D.filter(x => x.h >= 0 && x.h < 28), b = D.filter(x => x.h >= 28 && x.h < 56); if (!a.length || !b.length) return;
        const ma = media(a.map(x => x.m)), mb = media(b.map(x => x.m)), p = (mb - ma) / mb * 100, k = Math.min(a.length, b.length); s += p * k; w += k; a.forEach(x => A.add(x.d)); b.forEach(x => B.add(x.d)); evs.push({ev, pct: p, antes: Math.round(mb), ahora: Math.round(ma)}); });
      if (A.size > 1 && B.size > 1) out.push({nId: L[0].nId, n: L[0].n, rfen: L[0].rfen, pct: s / w, evs: evs.sort((x, y) => y.pct - x.pct)}); });
    return out.sort((a, b) => b.pct - a.pct);
  }

  /* cada serie frente a la media del propio nadador ese día en esa prueba: + = más rápida, en % */
  function mapa(tabla) { return tabla.filas.map(f => { const G = por(Object.values(f.t).filter(t => t.ev), t => t.ev), md = new Map([...G].map(([ev, L]) => [ev, media(L.map(t => t.cs))]));
    return {f, c: tabla.series.map(s => { const t = f.t[s.ronda]; return t ? {t, p: G.has(t.ev) && G.get(t.ev).length > 1 ? (md.get(t.ev) - t.cs) / md.get(t.ev) * 100 : 0} : null; })}; }); }

  /* «6 × 100 libre»: lo que se nadó, en el orden en que se hizo */
  const tarea = L => { const O = new Map(); por(L.filter(t => t.ev), t => t.ev).forEach((x, ev) => O.set(ev, {n: new Set(x.map(t => t.ronda)).size, r: Math.min(...x.map(t => t.ronda))})); return [...O].sort((a, b) => a[1].r - b[1].r).map(([ev, o]) => `${o.n > 1 ? o.n + ' × ' : ''}${ev.replace(/ (\S)/, (_, c) => ' ' + c.toLowerCase())}`); };
  const corta = ev => ev.replace(/ (\S)/, (_, c) => ' ' + c.toLowerCase()), junta = L => L.length > 1 ? `${L.slice(0, -1).join(', ')} y ${L[L.length - 1]}` : L[0] || '';
  const seg = cs => (Math.abs(cs) / 100).toFixed(Math.abs(cs) < 1000 ? 2 : 1).replace('.', ','), pct = p => `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toFixed(1).replace('.', ',')} %`;
  const diaTxt = d => `${entDiaSemana(d)} ${+d.slice(8)} de ${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][+d.slice(5, 7) - 1]}`, may = t => t.replace(/^./, c => c.toUpperCase());

  /* calendario: una columna por semana y una fila por cada día de la semana en que se entrena; más vivo = más series tomadas */
  function calendario(T, sel, semanas) {
    const D = new Map([...por(T, t => t.dia)].map(([d, L]) => [d, L.length])), mx = Math.max(1, ...D.values()), dias = [...D.keys()].sort(), sem = d => entLunes(Date.parse(d + 'T12:00:00')), mas = (d, n) => entDia(Date.parse(d + 'T12:00:00') + n * 864e5); if (!dias.length) return '';
    const S = []; for (let l = sem(dias[dias.length - 1]); l >= sem(dias[0]) && S.length < semanas; l = mas(l, -7)) S.unshift(l); const F = [0, 1, 2, 3, 4, 5, 6].filter(k => dias.some(d => (new Date(d + 'T12:00:00').getDay() + 6) % 7 === k)); let mes = '';
    return `<div class="en-cal" style="--n:${S.length}"><span></span>${S.map(l => { const m = l.slice(5, 7), t = m !== mes ? ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][+m - 1] : ''; mes = m; return `<span class="m">${t}</span>`; }).join('')}${F.map(k => `<span class="d">${'LMXJVSD'[k]}</span>${S.map(l => { const d = mas(l, k), n = D.get(d); return n ? `<button type="button" data-dia="${d}" class="${d === sel ? 'on' : ''}" style="--f:${(35 + 65 * n / mx).toFixed(0)}%" aria-label="${diaTxt(d)}"></button>` : '<i></i>'; }).join('')}`).join('')}</div>`;
  }

  /* ── lo que se abre al pulsar ── */
  const parc = t => { const p = entParciales(t); return p ? `Cada 50: ${p.map(fmt).join(' · ')}` : ''; };
  const ir = (id, ev) => { closeEvo(); location.hash = `#nadador/${id}/entrenos${ev ? '?ev=' + encodeURIComponent(ev) : ''}`; }, verFicha = m => m.rfen ? [{F: [{a: 'Ver todos sus entrenos', go: () => ir(m.rfen)}]}] : [];
  function abreDia(L, tit, conFicha) { const edita = esEntrenadorLocal() && !!ENT.datos && !!ENT.datos.resultados; const G = [...por(L.filter(t => t.ev), t => t.ev)]; PANEL.lista(tit, `${may(diaTxt(L[0].dia))}.${edita ? ' Pulsa un tiempo para corregirlo o anotar algo.' : ''}`, [...(conFicha ? verFicha(L[0]) : []), ...G.map(([ev, X]) => { X.sort((a, b) => a.ronda - b.ronda); const mj = Math.min(...X.map(t => t.cs)); return {t: `${ev}: media ${fmt(Math.round(media(X.map(t => t.cs))))}`, F: X.map((t, i) => ({a: `Serie ${i + 1}${t.comp ? ', simulación de competición' : ''}`, b: [parc(t), t.nota ? `Nota: ${t.nota}` : ''].filter(Boolean).join('. '), c: fmt(t.cs), d: t.cs === mj && X.length > 1 ? 'La mejor' : '', go: edita ? () => ENTE.tiempo(t) : null}))}; })], edita ? `<h2>Notas de ${esc(PANEL.nomCorto(L[0].n))}</h2>${ENTE.notasHTML(L[0].nId, 3)}` : '');
    if (edita) document.querySelector('#modal .en-notas').onclick = e => ENTE.pulsaNota(e, L[0].n); }

  /* ── entrenador ── */
  const QUE = {mejor: ['tendencia', 'Su mejor tiempo en un entreno', x => `${corta(x.ev)}, ${seg(x.dif)} s menos`], cerca: ['diana', 'Cerca de su marca de competición', x => x.dif <= 0 ? `${corta(x.ev)}, la mejora` : `${corta(x.ev)}, a ${seg(x.dif)} s`], final: ['crono', 'Acaban más rápido de lo que empiezan', x => `${corta(x.ev)}, ${seg(x.dif)} s menos`], regular: ['barras', 'Los más regulares', x => `${corta(x.ev)}, ${seg(x.dif)} s entre la mejor y la peor`]};
  const destacadosHTML = R => { const K = Object.keys(QUE).filter(k => R[k].length); return !K.length ? '' : `<h3>Lo más interesante</h3><div class="en-des">${K.map(k => { const [ic, t, d] = QUE[k], L = R[k], x = L[0]; return `<button type="button" data-des="${k}">${ico(ic)}<span><small>${t}</small><b>${esc(PANEL.nomCorto(x.n))}</b><em>${esc(d(x))}</em></span>${L.length > 1 && k !== 'regular' ? `<i>y ${L.length - 1} más</i>` : ''}</button>`; }).join('')}</div>`; };
  function mapaHTML(tabla) {
    const S = tabla.series, M = mapa(tabla), ver = S.length <= (window.innerWidth < 900 ? 6 : 14), E = []; S.forEach(s => { const u = E[E.length - 1]; if (u && u[0] === s.ev) u[1]++; else E.push([s.ev, 1]); });
    const col = p => Math.abs(p) < .4 ? '' : `background:color-mix(in srgb,var(--${p > 0 ? 'good' : 'bad'}) ${Math.min(62, 14 + Math.abs(p) * 15).toFixed(0)}%,var(--inset))`;
    return `<h3>Serie a serie</h3><div class="en-map${ver ? ' ver' : ''}" style="--n:${S.length}"><span></span>${E.map(([ev, n]) => `<span class="e" style="grid-column:span ${n}">${n > 1 ? n + ' × ' : ''}${esc(corta(ev || 'Sin prueba'))}</span>`).join('')}${ver ? '' : '<span class="e">Mejor</span>'}
      ${M.map(({f, c}, i) => `<button type="button" class="fila" data-fila="${i}"><b>${esc(PANEL.nomCorto(f.n))}</b>${c.map(x => x ? `<i style="${col(x.p)}">${ver ? (x.t.cs >= 6000 ? fmt(x.t.cs).slice(0, -1) : fmt(x.t.cs)) : ''}${x.t.nota ? '<u></u>' : ''}</i>` : '<i class="no"></i>').join('')}${ver ? '' : `<strong>${fmt(Math.min(...Object.values(f.t).filter(t => t.ev === E[0][0]).map(t => t.cs)))}</strong>`}</button>`).join('')}</div>
      <p class="p-nota">Verde: más rápida que su propia media de ese día. Naranja: más lenta. Pulsa una fila para ver sus tiempos, corregirlos o anotar algo.</p>`.replace(/Infinity|NaN/g, '—');
  }
  const formaHTML = F => { if (F.length < 2) return ''; const mx = Math.max(1, ...F.map(x => Math.abs(x.pct))), fila = x => `<button type="button" data-forma="${esc(x.nId)}"><span>${esc(PANEL.nomCorto(x.n))}</span><span class="v"><i class="${x.pct >= 0 ? 'm' : 'p'}" style="width:${(Math.abs(x.pct) / mx * 50).toFixed(1)}%"></i></span><b class="${x.pct >= .05 ? 'good' : x.pct <= -.05 ? 'bad' : ''}">${pct(x.pct)}</b></button>`, n = F.filter(x => x.pct > .05).length;
    return `<div class="p-caja"><h2>Quién va a más</h2><p class="p-sub">Las últimas 4 semanas frente a las 4 anteriores, cada prueba consigo misma.</p><p class="p-des-g"><b>${n} de ${F.length}</b><span>nadan ahora más rápido en los entrenos.</span></p><div class="en-forma">${F.slice(0, 6).map(fila).join('')}</div>${F.length > 6 ? `<details><summary>Ver los ${F.length}</summary><div class="en-forma">${F.slice(6).map(fila).join('')}</div></details>` : ''}</div>`; };

  /* las notas del día juntas: la de la sesión y las de cada tiempo */
  function notasDiaHTML(id, L) { const s = ENTE.sesion(id) || {}, N = L.filter(t => t.nota), pu = ENTE.puede(id); return `${s.notas ? `<p class="en-nota">${esc(s.notas)}</p>` : ''}${N.length ? `<ul class="en-nts">${N.map(t => `<li><b>${esc(PANEL.nomCorto(t.n))}</b> ${esc(t.nota)}</li>`).join('')}</ul>` : ''}${pu ? `<button type="button" class="p-ver" data-edita="${esc(id)}">${s.notas ? 'Editar el entreno' : 'Añadir una nota o corregir la prueba'}</button>` : ''}`; }
  function resumenDia(T, TD, tabla, ses) { const L = TD.filter(t => t.sesId === ses.sesId), R = destacados(T, L, SW); return {R, L, html: `<p class="en-tarea">${junta(tarea(L).map(esc))}</p><p class="p-sub">${ses.hora}${ses.fin ? ' a ' + entHora(ses.fin) : ''}${ses.coach ? `, con ${esc(ses.coach)}` : ''}. ${tabla.filas.length} nadadores.</p>${notasDiaHTML(ses.sesId, L)}${destacadosHTML(R)}${mapaHTML(tabla)}`}; }
  function montaDia(host, T, res, tabla) {
    host.querySelectorAll('[data-edita]').forEach(b => { b.onclick = () => ENTE.deSesion(b.dataset.edita, T); });
    host.querySelectorAll('[data-des]').forEach(b => { b.onclick = () => { const k = b.dataset.des, [, t, d] = QUE[k]; PANEL.lista(t, may(diaTxt(res.L[0].dia)), [{F: res.R[k].slice(0, k === 'regular' ? 10 : 99).map(x => ({a: x.n, b: d(x), c: fmt(k === 'regular' ? x.media : x.cs), go: x.rfen && (() => ir(x.rfen, x.ev))}))}], k === 'regular' ? 'El tiempo es la media de sus series.' : k === 'cerca' ? 'Frente a su mejor marca de competición, pasada a piscina de 25 m.' : ''); }; });
    host.querySelectorAll('[data-fila]').forEach(b => { b.onclick = () => { const f = tabla.filas[+b.dataset.fila]; abreDia(Object.values(f.t), f.n, true); }; });
  }
  function montaForma(host, F) { host.querySelectorAll('[data-forma]').forEach(b => { b.onclick = () => { const x = F.find(q => q.nId === b.dataset.forma); PANEL.lista(x.n, 'Su media de las últimas 4 semanas frente a las 4 anteriores.', [...verFicha(x), {F: x.evs.map(e => ({a: e.ev, b: `Antes ${fmt(e.antes)}`, c: fmt(e.ahora), d: pct(e.pct)}))}]); }; }); }

  /* ── ficha del nadador ── */
  function grafica(L, comp, W) {   // su mejor tiempo de cada día y, en amarillo, su marca de competición. Arriba = más rápido
    const D = [...por(L, t => t.dia)].map(([d, X]) => ({d, cs: Math.min(...X.map(t => t.cs)), m: media(X.map(t => t.cs))})), H = 210, x0 = 46, x1 = W - 12, y0 = 20, y1 = H - 26, V = [...D.map(x => x.cs), ...(comp ? [comp.cs] : [])]; let a = Math.min(...V), b = Math.max(...V); const pad = Math.max(30, (b - a) * .14); a -= pad; b += pad;
    const t0 = Date.parse(D[0].d), t1 = Date.parse(D[D.length - 1].d), X = d => t1 === t0 ? (x0 + x1) / 2 : x0 + 8 + (Date.parse(d) - t0) / (t1 - t0) * (x1 - x0 - 16), Y = v => y0 + (v - a) / (b - a) * (y1 - y0), mj = Math.min(...D.map(x => x.cs)), P = D.map(x => `${X(x.d).toFixed(1)},${Y(x.cs).toFixed(1)}`).join(' ');
    return `<svg class="en-gr" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Su mejor tiempo de cada entreno">${[0, 1, 2, 3].map(i => { const v = a + (b - a) * (i + .5) / 4; return `<line class="p-rej" x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${x0 - 6}" y="${Y(v) + 4}" text-anchor="end">${v >= 6000 ? fmt(Math.round(v)).slice(0, -3) : (v / 100).toFixed(1).replace('.', ',')}</text>`; }).join('')}
      ${comp ? `<line class="c" x1="${x0}" x2="${x1}" y1="${Y(comp.cs)}" y2="${Y(comp.cs)}"/><text class="c" x="${x1}" y="${Y(comp.cs) + (Y(comp.cs) < 36 ? 15 : -7)}" text-anchor="end">En competición ${fmt(comp.cs)}</text>` : ''}<polyline points="${P}"/>${D.map(x => `<g data-dia="${x.d}"><circle cx="${X(x.d)}" cy="${Y(x.cs)}" r="16" fill="transparent"/><circle class="${x.cs === mj ? 'm' : ''}" cx="${X(x.d)}" cy="${Y(x.cs)}" r="${x.cs === mj ? 6 : 4.5}"/></g>`).join('')}
      <text x="${x0}" y="${H - 6}">${dfmt(D[0].d).slice(0, 5)}</text>${D.length > 1 ? `<text x="${x1}" y="${H - 6}" text-anchor="end">${dfmt(D[D.length - 1].d).slice(0, 5)}</text>` : ''}</svg>`; }
  /* lo que se dice de él en una prueba: cuánto ha bajado desde el primer día y a cuánto está de su marca */
  function frase(L, comp) { const D = [...por(L, t => t.dia)].map(([d, X]) => Math.min(...X.map(t => t.cs))), mj = Math.min(...D), F = [];
    if (D.length > 1 && D[0] - mj >= 5) F.push(`Ha bajado <strong>${seg(D[0] - mj)} s</strong> desde el primer día.`); if (comp) F.push(mj <= comp.cs ? 'En un entreno ya ha nadado <strong>más rápido que en competición</strong>.' : `Su mejor entreno está a <strong>${seg(mj - comp.cs)} s</strong> de su marca de competición.`); return F.join(' '); }

  function ficha(host, s, T, ev0, alElegir) {
    const R = entResumen(T), evs = R.pruebas.map(x => x.ev), ult = R.entrenamientos[0], LU = T.filter(t => t.sesId === ult.sesId), rec = destacados(T, LU, {[String(s.id)]: s}), nSim = R.entrenamientos.filter(e => e.sim).length, veces = [...R.pruebas].sort((a, b) => b.n - a.n), ev = evs.includes(ev0) ? ev0 : (veces[0] || {}).ev, L = T.filter(t => t.ev === ev), comp = ev && !(L[0] || {}).rota ? entMejorCompeticion(s, ev) : null, mj = L.length ? Math.min(...L.map(t => t.cs)) : 0;
    const mes = entDia(Date.parse(entDia(ult.fecha) + 'T12:00:00') - 27 * 864e5), n4 = new Set(T.filter(t => t.dia >= mes).map(t => t.dia)).size;
    const dicho = [...rec.mejor.map(x => `Su mejor ${esc(corta(x.ev))} en un entreno: <b>${fmt(x.cs)}</b>, ${seg(x.dif)} s menos.`), ...rec.final.map(x => `Acabó las series de ${esc(corta(x.ev))} más rápido de lo que empezó.`), ...rec.regular.filter(x => x.pct < 4).map(x => `Muy regular en ${esc(corta(x.ev))}: solo ${seg(x.dif)} s entre su mejor y su peor serie.`)].slice(0, 3), notas = LU.filter(t => t.nota);
    const filaDia = e => { const X = T.filter(t => t.sesId === e.sesId), m = destacados(T, X, null).mejor; return `<button type="button" data-ses="${esc(e.sesId)}"><span><b>${may(diaTxt(entDia(e.fecha)))}</b><small>${esc(junta(tarea(X)))}</small></span>${m.length ? '<em>Mejor tiempo</em>' : ''}<i aria-hidden="true">›</i></button>`; }, E = R.entrenamientos;
    host.innerHTML = `<div class="pnl en">${nSim ? `<div class="ent-aviso-sim"><b>Datos de simulación.</b> ${nSim} de ${E.length} entrenamientos son de prueba y se borrarán antes de empezar con datos reales.</div>` : ''}
      <div class="p-caja"><h2>Su último entreno</h2><p class="p-sub">${may(diaTxt(LU[0].dia))}</p><p class="en-tarea">${junta(tarea(LU).map(esc))}</p>${dicho.length ? `<ul class="en-dicho">${dicho.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}
        ${[...por(LU.filter(t => t.ev), t => t.ev)].map(([e, X]) => { X.sort((a, b) => a.ronda - b.ronda); const mn = Math.min(...X.map(t => t.cs)), mxx = Math.max(...X.map(t => t.cs)); return `<h3>${esc(e)}<small>media ${fmt(Math.round(media(X.map(t => t.cs))))}</small></h3><div class="en-ser" style="--n:${X.length}">${X.map((t, i) => `<span class="${t.cs === mn && X.length > 1 ? 'm' : ''}"><i style="height:${(mxx === mn ? 60 : 34 + 66 * (mxx - t.cs) / (mxx - mn)).toFixed(0)}%"></i>${X.length <= 6 || t.cs === mn ? `<b>${fmt(t.cs)}</b>` : `<b>${i + 1}</b>`}</span>`).join('')}</div>`; }).join('')}
        ${notas.map(t => `<p class="p-frase">Nota del entrenador: «${esc(t.nota)}»</p>`).join('')}<button type="button" class="p-ver" data-ult>Ver todos los tiempos</button></div>
      ${ev ? `<div class="p-caja"><h2>Su progreso</h2>${chipsHTML('ev', R.pruebas.map(x => [x.ev, esc(x.ev)]), ev)}<p class="p-des-g"><b>${fmt(mj)}</b><span>es su mejor tiempo entrenando. ${frase(L, comp)}</span></p><div data-gr></div><p class="p-nota">Su mejor tiempo de cada entreno; cuanto más arriba, más rápido.${comp && comp.pool === '50m' ? ` Su marca es ${fmt(comp.real)} en piscina de 50 m, pasada a 25.` : ''} Pulsa un punto para ver ese día.</p></div>` : ''}
      <div class="p-caja"><h2>Sus entrenos</h2><p class="p-des-g"><b>${n4}</b><span>${n4 === 1 ? 'día' : 'días'} de entreno en las últimas 4 semanas, y ${new Set(T.map(t => t.dia)).size} en toda la temporada.</span></p>${calendario(T, null, window.innerWidth < 900 ? 16 : 40)}<div class="en-lista">${E.slice(0, 4).map(filaDia).join('')}</div>${E.length > 4 ? `<details><summary>Ver los ${E.length} entrenos</summary><div class="en-lista">${E.slice(4).map(filaDia).join('')}</div></details>` : ''}</div>
      <div id="ent-parc-nad"></div>${esEntrenadorLocal() ? `<div class="p-caja"><h2>Notas de los entrenadores</h2><p class="p-sub">Solo las ven los entrenadores.</p>${ENTE.notasHTML(T[0].nId)}</div>` : ''}</div>`;
    onChips(host, 'ev', alElegir); const de = X => abreDia(X, s.n), g = host.querySelector('[data-gr]'); if (g) g.innerHTML = grafica(L, comp, g.clientWidth);
    host.onclick = e => { if (ENTE.pulsaNota(e, s.n)) return; const b = e.target.closest('[data-ses],[data-ult],[data-dia]'); if (!b) return; if (b.dataset.ses) de(T.filter(t => t.sesId === b.dataset.ses)); else if (b.dataset.dia) de(T.filter(t => t.dia === b.dataset.dia && (!b.closest('.en-gr') || t.ev === ev))); else de(LU); };
    return ev;
  }
  return {destacados, forma, mapa, tarea, calendario, resumenDia, montaDia, formaHTML, montaForma, ficha, frase, diaTxt, may};
})();
