/* Vídeo de presentación y Ayuda.
   - La primera vez que se abre la web en un móvil sale una ventana con el vídeo (una sola vez: cna_video), también a quien ya la usaba.
     Nunca encima de un enlace concreto (aviso, competición, ficha compartida): solo al entrar por la portada o por «Mi nadador».
   - #ayuda (botón «?» de la cabecera y enlace del pie): el vídeo, la guía corta, cómo instalarla y el glosario. Sustituye al manual en PDF.
   El vídeo no se descarga hasta que se pulsa (preload="none"). Se regenera en la carpeta video-web-cna del Mac (ver docs/PENDIENTE.md). */
const VIDEO = {src: 'video/presentacion.mp4', foto: 'video/presentacion.jpg'};
const BIENVENIDA_LS = 'cna_video';
const videoHTML = () => `<div class="vid"><video src="${VIDEO.src}" poster="${VIDEO.foto}" preload="none" playsinline width="720" height="1280" aria-label="Vídeo de presentación de la web, 55 segundos"></video>
  <button type="button" class="vid-b" data-vid><span class="vid-p" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span><span>Ver el vídeo<small>55 segundos, con sonido</small></span></button>
  <p class="vid-e" role="alert" hidden>No se ha podido cargar el vídeo. Comprueba la conexión y vuelve a intentarlo.</p></div>`;
function videoEmpezar(b) {
  const c = b.closest('.vid'), v = c.querySelector('video'), e = c.querySelector('.vid-e');
  const reposo = () => { v.controls = false; b.hidden = false; };
  b.hidden = true; e.hidden = true; v.controls = true;
  v.onerror = () => { reposo(); e.hidden = false; };
  v.onended = () => { reposo(); v.load(); };      // al acabar vuelve a la portada, con el botón para verlo otra vez
  if (v.error) v.load();
  const p = v.play(); if (p && p.catch) p.catch(() => { /* si falla la carga, avisa onerror; si el móvil no deja arrancarlo, quedan los controles */ });
}

/* ¿Toca enseñarla? Pura, para poder probarla */
function bienvenidaToca(visto, hash, search) {
  if (visto || /[?&](c|n|p|nadador|no-contar|contar)(=|&|$)/.test(search || '')) return false;
  return /^(#(inicio|club|mi)?)?$/.test(hash || '');
}
function bienvenidaCerrar() {
  try { localStorage.setItem(BIENVENIDA_LS, '1'); } catch (e) { /* sin almacenamiento: se volverá a mostrar */ }
  const b = document.getElementById('bienv'); if (!b) return;
  const v = b.querySelector('video'); if (v) v.pause();
  b.remove(); document.body.classList.remove('bienv-abierta');
}
function bienvenidaAbrir() {
  const b = document.createElement('div'); b.id = 'bienv'; b.className = 'bienv';
  b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-labelledby', 'bienv-t');
  b.innerHTML = `<div class="bienv-c" tabindex="-1"><h2 id="bienv-t">${BEN ? 'Novedades en la web' : 'Bienvenido a la web del club'}</h2>
    <p>${BEN ? 'Hay muchas cosas nuevas. Este vídeo te las enseña en un minuto.' : 'Los tiempos, los puestos y la evolución de cada nadador, explicados en un minuto.'}</p>
    ${videoHTML()}
    <button type="button" class="btn ghost bienv-sig" data-bv="fin">Entrar en la web</button>
    <small>Podrás volver a verlo en el botón «?» de arriba.</small></div>`;
  document.body.appendChild(b); document.body.classList.add('bienv-abierta');
  b.querySelector('.bienv-c').focus({preventScroll: true});
}
function bienvenidaIniciar() {
  let visto = true; try { visto = localStorage.getItem(BIENVENIDA_LS) === '1'; } catch (e) { /* sin almacenamiento no se enseña: saldría siempre */ }
  if (bienvenidaToca(visto, location.hash, location.search)) bienvenidaAbrir();
}
document.addEventListener('click', e => {
  const t = e.target.closest ? e.target : null; if (!t) return;
  const v = t.closest('[data-vid]'); if (v) { videoEmpezar(v); return; }
  if (t.closest('[data-bv]') || t.id === 'bienv') bienvenidaCerrar();
});
document.addEventListener('keydown', e => {
  const b = document.getElementById('bienv'); if (!b) return;
  if (e.key === 'Escape') { bienvenidaCerrar(); return; }
  if (e.key !== 'Tab') return;      // el foco no sale de la ventana
  const f = [...b.querySelectorAll('button,video[controls]')].filter(x => !x.hidden), i = f.indexOf(document.activeElement), n = e.shiftKey ? i - 1 : i + 1;
  if (n < 0 || n >= f.length || i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
});

/* ── Ayuda ── */
const ayPasos = L => `<ol class="ay-pasos">${L.map(x => `<li><span>${x}</span></li>`).join('')}</ol>`;
function ayudaGuia() {
  const ir = (h, t) => `<a class="ay-ir" href="${h}">${t} ›</a>`, suyo = (sub, t) => BEN ? ir('#mi' + (sub ? '/' + sub : ''), t) : ir('#elegir', 'Elegir a mi nadador');
  return [
    ['nadador', 'Encontrar a mi hijo o hija', ayPasos(['Escribe su nombre en <b>Buscar nadador</b>, arriba.', 'Pulsa su nombre y se abre su ficha.', 'Pulsa <b>Marcar como mi nadador</b>. La próxima vez la web se abrirá directamente en su ficha.'])
      + '<p>Se guarda solo en ese móvil, sin usuarios ni contraseñas. Si tienes más hijos en el club, puedes añadirlos a todos.</p>' + ir('#elegir', BEN ? 'Añadir a otro hijo o hija' : 'Elegir a mi nadador')],
    ['crono', 'Cómo le fue en la última competición', '<p>Es lo primero de su <b>Resumen</b>: el tiempo que hizo y cuánto ha bajado. Toca <b>Ver la carrera</b> para verla tramo a tramo; arriba del todo está la jornada contada como una crónica (plegada si ya la has leído). Las anteriores están en <b>Resultados</b>.</p>' + suyo('resultados', 'Ver sus resultados')],
    ['tendencia', 'Si está mejorando', '<p>En su <b>Resumen</b>, la tarjeta <b>Sus marcas nuevas</b> enseña lo que ha bajado esta temporada: toca una prueba y verás su camino. La rueda <b>Sus estilos, por puntos</b> compara los cinco estilos: cuanto más grande, mejor se le da. El borde encendido es lo que ha ganado esta temporada y la línea de puntos, lo normal a su edad; el número de al lado dice cuántos puntos va por encima (verde) o por debajo (amarillo). Más abajo, en <b>De dónde viene</b>, tienes una temporada frente a otra. Desliza el dedo por la gráfica: verás qué tiempo tenía ese mismo día en cada temporada. En las gráficas de tiempos, <b>más abajo es más rápido</b>.</p>' + suyo('', 'Ir a su resumen')],
    ['barras', 'En qué puesto está', '<p>Su puesto en Málaga, Andalucía y España entre los nacidos en su mismo año. En <b>Rankings</b> está la lista completa de cada prueba.</p>' + suyo('ranking', 'Ver sus puestos')],
    ['diana', 'Si entraría en un campeonato', '<p>En <b>Objetivos</b> están las mínimas y los puntos de los campeonatos, y lo que le falta. Los puestos cambian cada semana: «dentro» quiere decir dentro a día de hoy.</p>' + suyo('objetivos', 'Ver sus objetivos')],
    ['copa', 'Seguir una competición en directo', '<p>En <b>Competiciones</b> ves cuándo y dónde se nada. Cuando la federación publica las series, salen su hora, su serie y su calle; mientras se nada, los resultados se actualizan solos.</p>' + ir('#directo', 'Ver las competiciones')],
    ['balanza', 'Qué significa «≈» en un tiempo', '<p>En una piscina de 25 m se nada más rápido que en una de 50 m. Para poder comparar, la web pasa los tiempos de una a otra con la tabla de la RFEN y los marca con <b>≈</b>. Es orientativo: para mínimas y rankings cuenta el tiempo real.</p>'],
    ['historia', 'La historia del club', '<p>Temporadas, récords y medallas del club con los datos registrados desde 2013.</p>' + ir('#historia', 'Leer la historia')],
  ].map(([i, t, h]) => `<details class="ay-d"><summary>${ico(i)}<span>${t}</span></summary><div class="ay-t">${h}</div></details>`).join('');
}
function vistaAyuda(app) {
  const av = BEN && typeof avisosEstado === 'function' && avisosEstado(BEN);
  app.innerHTML = `<div class="ay"><header class="p-caja ay-cab"><h1>Ayuda</h1><p>Qué hay en la web y cómo se usa.</p></header>
    <section class="p-caja ay-vid"><h2>La web, en un minuto</h2>${videoHTML()}</section>
    <div class="ay-col">
      <section class="p-caja"><h2>¿Qué quieres saber?</h2>${ayudaGuia()}</section>
      <section class="p-caja"><h2>Instalarla y recibir avisos</h2>
        <p>Con la web instalada, el móvil te avisa cuando nada, con su resultado y el resumen de la jornada.</p>
        ${ayPasos(['<b>iPhone:</b> ábrela en Safari, pulsa Compartir y «Añadir a pantalla de inicio».<br><b>Android:</b> ábrela en Chrome, menú ⋮ y «Añadir a pantalla de inicio».', 'Ábrela desde el icono <b>CNA</b> que aparece en el móvil.', 'Activa los avisos y elige cuáles quieres.'])}
        <a class="ay-ir" href="${av ? av.href : '#elegir'}">${av ? 'Activar los avisos' : 'Elegir a mi nadador para activar sus avisos'} ›</a><a class="ay-ir" href="instalar-app.pdf" target="_blank" rel="noopener">Guía con imágenes (PDF, 1 página) ›</a></section>
      <section class="p-caja"><h2>Qué significa cada palabra</h2>
        <details class="ay-d"><summary>${ico('lupa')}<span>Ver el glosario</span></summary><div class="glosario">${Object.values(GLOSARIO).map(([t, d]) => `<div class="glos-fila"><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div></details></section>
    </div></div>`;
}
