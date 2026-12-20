/* «La historia del CNA» (#historia): lectura larga con la historia del club escrita por Claude con todos los datos de la RFEN
   (historia_club.json = texto narrado + cifras para los gráficos; se rehace con pipeline/historia_club.py). */
let HISTCLUB;   // undefined = aún sin pedir; null = no disponible
const histClubCargar = () => HISTCLUB !== undefined ? Promise.resolve(HISTCLUB)
  : fetch('historia_club.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : null).catch(() => null).then(j => (HISTCLUB = j));

function vistaHistoriaClub(app) {
  app.innerHTML = `<a class="volver" href="#club">${ico('flecha-atras')} Club</a><div id="hc-host" class="hc"><div class="vacio">Cargando la historia…</div></div>`;
  histClubCargar().then(J => {
    const host = app.querySelector('#hc-host'); if (!host) return;
    if (!J) { host.innerHTML = '<div class="vacio">La historia del club aún no está disponible.</div>'; return; }
    host.innerHTML = hcPintar(J);
    hcAnimar(host);
  });
}

const hcNum = n => Number(n).toLocaleString('es-ES');
const hcTemp = t => esc(String(t).replace('-', '/'));
const hcTiempo = t => esc(String(t));
const hcFecha = f => { const [a, m, d] = String(f).split('-'); return `${+d}/${+m}/${a}`; };
const hcHref = (pid, ej) => SW[String(pid)] ? fichaHref(SW[String(pid)]) : `#club/${ej[1]}/records?g=${ej[0]}&pl=${ej[2]}&dest=${encodeURIComponent(ej[3])}`;
const hcCat = () => (DATA.cats.find(x => x.key === (BEN && BEN.cat)) || DATA.cats.find(x => x.key === 'ALE') || DATA.cats[0]).key;
const hcMed = (v, e) => (v[0] || v[1] || v[2]) ? `<span class="hc-med" title="${esc(e)}">${v[0] ? `<i>🥇</i>${v[0]}` : ''}${v[1] ? `<i>🥈</i>${v[1]}` : ''}${v[2] ? `<i>🥉</i>${v[2]}` : ''}</span>` : '';

function hcPintar(J) {
  const D = J.datos, T = D.temporadas;
  const totalNad = D.nadadores_total;
  const cat = hcCat(), chips = [['🏊', totalNad + '', 'nadadores en 14 temporadas', `#club/${cat}/historia`], ['🧱', hcNum(D.records_total), 'récords internos del club', `#club/${cat}/records`], ['🥇', D.es_oros_total + '', 'oros en España', '#campeonatos'], ['🏅', hcNum(D.an_oros_total), 'oros en Andalucía', '#campeonatos']];
  const hero = `<header class="hc-hero"><div class="hc-olas" aria-hidden="true"></div>
    <small>${esc(J.subtitulo)}</small><h1>${esc(J.titulo)}</h1><p>${esc(J.intro)}</p>
    <div class="hc-chips">${chips.map(([e, v, l, h]) => `<a href="${h}"><span>${e}</span><b>${v}</b><small>${l} ›</small></a>`).join('')}</div></header>`;
  const widgets = {crecimiento: hcCrecimiento(T), records: hcRecordsAnio(D) + hcReyes(D.reyes, 'Los que más récords firmaron'), perduran: hcAntiguos(D), podios: hcPodios(T),
    hoy: hcHoy(D.reyes.filter(r => r.sigue).slice(0, 6)), futuro: hcFuturo(D.futuro || [])};
  const caps = J.capitulos.map((c, i) => `<section class="hc-cap hc-ver" id="hc-${esc(c.id)}">
    <div class="hc-cab"><span class="hc-emo" aria-hidden="true">${c.emoji}</span><div><small>Capítulo ${i + 1}</small><h2>${esc(c.titulo)}</h2></div></div>
    ${c.parrafos.map(p => `<p>${esc(p)}</p>`).join('')}${widgets[c.id] || ''}</section>`).join('');
  return hero + `<nav class="hc-ind" aria-label="Capítulos">${J.capitulos.map(c => `<a href="#historia" data-hc="${esc(c.id)}">${c.emoji}<span>${esc(c.titulo.split(':')[0].split(',')[0])}</span></a>`).join('')}</nav>` + caps +
    `<p class="small muted hc-pie">Texto escrito por Claude con los resultados oficiales de la RFEN desde la temporada 13-14 (generado el ${hcFecha(J.generado)}). «Récord» = mejor marca histórica de un nadador del CNA en una prueba, piscina y categoría de edad: récords internos del club, no récords de Andalucía ni de España. Los récords y podios cuentan solo lo que hay en la base de datos del club; algún nadador con dos códigos RFEN puede aparecer dividido.</p>`;
}

/* Barras de nadadores por temporada: chicos y chicas apilados; la temporada récord, en dorado */
function hcCrecimiento(T) {
  const max = Math.max(...T.map(t => t.n)), pico = T.find(t => t.n === max).t;
  return `<div class="hc-graf" role="img" aria-label="Nadadores por temporada"><div class="hc-g-t">Nadadores por temporada <span><i class="m"></i>chicos <i class="f"></i>chicas</span></div>
    <div class="hc-barras">${T.map(t => `<a class="hc-b${t.t === pico ? ' pico' : ''}" href="#club/${hcCat()}/historia?t=${t.t.replace('-', '')}" style="--h:${(t.n / max * 100).toFixed(1)}%" aria-label="Temporada ${hcTemp(t.t)}: ${t.n} nadadores"><b>${t.n}</b>
      <div class="hc-col"><span class="f" style="flex:${t.f}"></span><span class="m" style="flex:${t.m}"></span></div><small>${'’' + hcTemp(t.t).slice(3)}</small></a>`).join('')}</div>
    <div class="hc-nota">🏆 Máximo: ${max} nadadores en la ${hcTemp(pico)} · la ${hcTemp(T[T.length - 1].t)} sigue en marcha</div></div>`;
}

/* Récords vigentes según el año en que se nadaron */
function hcRecordsAnio(D) {
  const e = Object.entries(D.records_por_ano).filter(([a]) => a >= '2014'), max = Math.max(...e.map(x => x[1]));
  return `<div class="hc-graf"><div class="hc-g-t">Récords del club vigentes según el año en que se nadaron <span>${D.records_total} en total · mejores marcas internas del CNA</span></div>
    <div class="hc-barras hc-fina">${e.map(([a, n]) => `<a class="hc-b${n === max ? ' pico' : ''}" href="#club/${hcCat()}/records" style="--h:${(n / max * 100).toFixed(1)}%" aria-label="${n} récords vigentes de ${a}"><b>${n}</b><div class="hc-col"><span class="u"></span></div><small>${a.slice(2)}</small></a>`).join('')}</div>
    <div class="hc-nota">⭐ ${e.find(x => x[1] === max)[0]} es el año con más récords del club aún vigentes</div></div>`;
}

/* Ranking de poseedores de récords, con ⭐ para quien ya no está y 🟢 para quien sigue */
function hcReyes(R, titulo) {
  const max = R[0].records, med = ['🥇', '🥈', '🥉'];
  return `<div class="hc-graf"><div class="hc-g-t">${titulo} <span class="hc-leg"><u>la barra = récords del club que tiene vigentes</u><u>🟢 sigue en el club</u><u>⭐ ya no está</u><u>pulsa para verlos</u></span></div>
    <ol class="hc-rey">${R.map((r, i) => `<li><a href="${hcHref(r.pid, r.ej)}"><span class="hc-pos">${med[i] || i + 1}</span><div><b class="hc-nom"><span>${esc(r.nombre)}</span><em>${r.sigue ? '🟢' : '⭐'}</em></b>
      <small>${hcTemp(r.desde)} → ${hcTemp(r.hasta)} · nac. ${r.nacido}</small><div class="hc-lin">${(r.es[0] || r.es[1] || r.es[2]) ? `<span class="hc-g"><em>España</em>${hcMed(r.es, 'Medallas en campeonatos de España: oros, platas y bronces')}</span>` : ''}${(r.an[0] || r.an[1] || r.an[2]) ? `<span class="hc-g"><em>Andalucía</em>${hcMed(r.an, 'Medallas en campeonatos de Andalucía: oros, platas y bronces')}</span>` : ''}</div></div>
      <div class="hc-barra"><span style="--w:${(r.records / max * 100).toFixed(1)}%" class="${i < 3 ? 'top' : ''}"></span><b>${r.records} récords</b></div></a></li>`).join('')}</ol></div>`;
}

/* Línea del tiempo: los récords más viejos que siguen en pie */
function hcAntiguos(D) {
  return `<div class="hc-graf"><div class="hc-g-t">Los récords del club más antiguos que siguen en pie <span class="hc-leg"><u>🟢 sigue en el club</u><u>⭐ ya no está</u></span></div>
    <ul class="hc-tl">${D.antiguos.slice(0, 8).map(a => `<li><a href="${hcHref(0, a.ej)}"><i></i><div><small>${hcFecha(a.fecha)}</small><b class="hc-nom"><span>${esc(a.nombre)}</span><em>${a.sigue ? '🟢' : '⭐'}</em></b>
      <span>${esc(a.prueba)} · ${esc(a.piscina)} · ${esc(a.cat)} · <strong>${hcTiempo(a.tiempo)}</strong></span></div></a></li>`).join('')}</ul></div>`;
}

/* Podios de España y Andalucía por temporada */
function hcPodios(T) {
  const tot = t => t.es_pod + t.an_pod, max = Math.max(...T.map(tot)), pico = T.find(t => tot(t) === max).t;
  return `<div class="hc-graf"><div class="hc-g-t">Podios por temporada <span><i class="es"></i>España <i class="an"></i>Andalucía · <i class="oro"></i>nº = oros de España</span></div>
    <div class="hc-barras">${T.map(t => `<a class="hc-b${t.t === pico ? ' pico' : ''}" href="#club/${hcCat()}/historia?t=${t.t.replace('-', '')}" style="--h:${(tot(t) / max * 100).toFixed(1)}%" aria-label="Temporada ${hcTemp(t.t)}: ${tot(t)} podios"><b>${tot(t)}</b><div class="hc-col">
      <span class="an" style="flex:${t.an_pod || 0.001}"></span><span class="es" style="flex:${t.es_pod || 0.001}"></span></div><small>${'’' + hcTemp(t.t).slice(3)}</small>${t.es_oro ? `<em>${t.es_oro}</em>` : '<em></em>'}</a>`).join('')}</div>
    <div class="hc-nota">🏆 Temporada con más podios: ${hcTemp(pico)} (${max}) · incluye federaciones, selecciones y universitarios</div></div>`;
}

/* Tarjetas de quienes hacen historia hoy */
function hcHoy(R) {
  return `<div class="hc-graf"><div class="hc-g-t">En activo con más récords del club <span>vigentes hoy</span></div><div class="hc-hoy">${R.map(r => `<a class="hc-ficha" href="${hcHref(r.pid, r.ej)}"><div class="hc-av">${esc(r.nombre.split(' ').map(p => p[0]).slice(0, 2).join(''))}</div>
    <b>${esc(r.nombre)}</b><small>nac. ${r.nacido} · desde ${hcTemp(r.desde)}</small><div class="hc-rec"><strong>${r.records}</strong> récords</div>${hcMed(r.es, 'Podios en campeonatos de España')}</a>`).join('')}</div></div>`;
}

/* Promesas: los pequeños (Prebenjamín, Benjamín y Alevín) con más pruebas entre los primeros de España, Andalucía y Málaga este curso */
function hcFuturo(L) {
  if (!L.length) return '';
  const CAT = {PRE: 'Prebenjamín', BEN: 'Benjamín', ALE: 'Alevín'}, T = cs => esc(fmt(cs).replace('.', ',')), S = ss => esc(ss.slice(2, 4) + '/' + ss.slice(4));
  return `<div class="hc-graf"><div class="hc-g-t">Promesas del club <span>puestos que lograron en temporadas pasadas, entre los nacidos en su año · no son los de ahora</span></div><div class="hc-hoy hc-fut">${L.map(f => `<a class="hc-ficha" href="${hcHref(f.pid, f.ej)}">
    <div class="hc-av">${esc(f.nombre.split(' ').map(p => p[0]).slice(0, 2).join(''))}</div><b>${esc(f.nombre)}</b><small>nac. ${f.nacido} · ${CAT[f.cat] || f.cat}</small>
    <ul class="hc-pts">${f.top.map(x => `<li>🇪🇸 <b>${x[0]}º de España</b> · ${esc(x[1])} ${T(x[2])} <em>(en la ${S(x[3])})</em></li>`).join('')}${f.an_pod ? `<li>🏅 ${f.an_pod} ${f.an_pod > 1 ? 'podios' : 'podio'} en campeonatos de Andalucía</li>` : ''}${f.records ? `<li>🧱 ${f.records} ${f.records > 1 ? 'récords' : 'récord'} del club</li>` : ''}</ul></a>`).join('')}</div></div>`;
}

/* Las barras crecen y los capítulos aparecen al verlos (sin movimiento si el sistema lo desactiva) */
function hcAnimar(host) {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = !reducido && 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }), {threshold: .15}) : null;
  host.querySelectorAll('.hc-ver, .hc-graf').forEach(el => io ? io.observe(el) : el.classList.add('visto'));
  host.querySelectorAll('[data-hc]').forEach(a => a.onclick = e => { e.preventDefault(); const t = host.querySelector('#hc-' + a.dataset.hc); if (t) t.scrollIntoView({behavior: reducido ? 'auto' : 'smooth', block: 'start'}); });
}

/* «Dato de la semana» en la portada del Club: una curiosidad distinta cada semana (lunes a domingo), sacada de historia_club.json
   (datos.curiosidades, calculadas con los datos reales por pipeline/historia_club.py: sin IA). Pulsar lleva a su detalle. */
function pintarDatoSemana(app) {
  histClubCargar().then(J => {
    const host = app.querySelector('[data-dato-semana]'); if (!host || !host.isConnected) return;
    const L = J && J.datos && J.datos.curiosidades; if (!L || !L.length) return;
    const semana = Math.floor((Date.now() / 864e5 + 3) / 7), c = L[semana % L.length];
    const href = c.pid || c.ej ? hcHref(c.pid, c.ej || []) : '#historia';
    host.innerHTML = `<a class="hc-dato" href="${href}"><span class="hc-dato-e">${c.e}</span><div><small>Dato de la semana · ${esc(c.t)}</small><p>${esc(c.x)}</p></div><i>›</i></a>
      <a class="hc-dato-mas" href="#historia">Leer la historia del CNA ›</a>`;
  });
}

/* Presentación de las crónicas de jornada (analisis.json): el mismo estilo que «La historia del CNA».
   · anaResaltar(txt): párrafo con las cifras (tiempos, segundos, %, nº) en negrita de color.
   · anaChips(txt): tira de cifras clave (nadadores, carreras, marcas personales…) sacadas del propio texto con expresiones fijas; si una no aparece, no sale.
   · anaCronicaHTML(txt, {club}): chips (solo la del club) + párrafos con el primero destacado. Solo cambia la presentación: el texto no se toca. */
const ANA_NUM = {un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10};
const anaResaltar = txt => esc(txt).replace(/(\d+:\d\d,\d\d|\b(?!20\d\d\b)\d+(?:,\d+)?(?: ?%| s\b)?)/g, '<b class="ana-n">$1</b>');
function anaChips(txt) {
  const m = r => { const x = String(txt).match(r); return x ? x[1] : null; }, C = [];
  const nad = m(/(\d+) nadadores/), car = m(/(\d+) carreras/), pb = m(/(\d+) marcas personales/), pc = m(/(\d+) ?% de las (?:pruebas|carreras)/);
  const est = m(/(\d+) estrenos/), pod = m(/(?:(\d+)|\b(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b) podios?/i), mej = m(/mejora media de ([\d,]+ s)/);
  const podN = (() => { const x = String(txt).match(/(?:(\d+)|\b(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b) podios?/i); return x ? (x[1] || ANA_NUM[x[2].toLowerCase()]) : null; })();
  if (nad) C.push(['🏊', nad, 'nadadores']); if (car) C.push(['🏁', car, 'carreras']); if (pb) C.push(['⭐', pb, 'marcas personales']);
  if (pc) C.push(['📊', pc + ' %', 'de pruebas mejoradas']); if (est) C.push(['🆕', est, 'estrenos']); if (podN) C.push(['🥇', podN, podN == 1 ? 'podio' : 'podios']); if (mej) C.push(['⏱️', mej, 'de mejora media']);
  return C.length ? `<div class="ana-chips">${C.map(([e, v, l]) => `<span><i>${e}</i><b>${esc(String(v))}</b><small>${l}</small></span>`).join('')}</div>` : '';
}
const anaCronicaHTML = (txt, op = {}) => `${op.club ? anaChips(txt) : ''}${String(txt).split(/\n\s*\n/).map((x, i) => `<p class="ana-p${i === 0 && op.club ? ' ana-lead' : ''}">${anaResaltar(x)}</p>`).join('')}`;
