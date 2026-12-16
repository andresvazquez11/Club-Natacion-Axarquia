/* Elegir «mi nadador» (solo en la página compartida, club.html): misma portada que la pantalla del nadador */
function vistaElegir(app, p) {
  const cambiar = !!p.cambiar && !!BEN, anadir = !!BEN && !cambiar;      // ya hay un nadador elegido: se añade otro (hijo, hija…) sin cambiar el principal
  const gId = [...new Set([BEN ? String(BEN.id) : '', ...familiaIds()].filter(x => x && Object.hasOwn(SW, x)))];      // los ya guardados: siempre hay una salida
  const guardados = gId.length ? `<div class="card" style="margin-top:12px"><div class="h">${BEN ? 'Volver sin cambiar nada' : 'Tus nadadores guardados'}</div>
      <div class="fam">${gId.map(id => `<button type="button" data-vuelve="${esc(id)}"><b>${esc(String(SW[id].n).split(' ')[0])}</b><small>${BEN ? (String(BEN.id) === id ? 'el que ves ahora' : 'ver su pantalla') : 'volver a verlo'}</small></button>`).join('')}</div></div>` : '';
  app.innerHTML = `
    <div class="portada" style="--foto:url(img/mi-nadador.jpg)">
      <div class="portada-tit"><div class="av" aria-hidden="true">${ico('nadador')}</div>
        <div class="portada-txt"><small>Mi nadador</small><h1>${anadir ? 'Añade a otro hijo o hija' : cambiar ? 'Cambia de nadador' : 'Elige a tu nadador'}</h1><p>Se guarda solo en este móvil u ordenador</p></div></div>
    </div>
    ${guardados}
    <div class="card" style="margin-top:12px">
      <p class="small muted" style="margin-bottom:10px">${anadir ? 'Busca a tu otro hijo o hija y púlsalo. Quedará guardado en «Mi nadador», junto a los que ya tienes, y podrás cambiar de uno a otro con un toque.' : 'Busca a tu hijo o hija y púlsalo. Desde entonces lo verás en «Mi nadador». Puedes cambiarlo cuando quieras con el botón «Cambiar».'}</p>
      <input class="search" id="q-est" type="search" placeholder="Escribe su nombre…" value="${esc(p.q || '')}" autocomplete="off">
      <div class="lista" id="est-l" style="margin-top:6px"></div>
    </div>`;
  const pinta = v => {
    const vv = sinAc(v.trim());
    if(vv.length<2){document.getElementById("est-l").textContent="Escribe al menos dos letras para buscar.";return} const L = DATA.swimmers.filter(s => !vv || sinAc(s.n).includes(vv)).sort((a, b) => a.n.localeCompare(b.n));
    document.getElementById('est-l').innerHTML = L.slice(0,12).map(s => `<button class="fila" data-est="${s.id}">
      <span><b>${esc(s.n)}</b><br><span class="muted">${s.y} · ${SEXO_TXT[s.g]}${s.catl ? ' · ' + esc(s.catl) : ''}</span></span>
      <span class="dcha">${anadir ? 'Añadir ›' : cambiar ? 'Cambiar a este ›' : 'Elegir ›'}</span></button>`).join('') || '<div class="vacio">Ningún nadador con ese nombre.</div>';
    document.querySelectorAll('[data-est]').forEach(b => b.onclick = () => anadir ? anadirHijo(b.dataset.est) : cambiar ? cambiarNadador(b.dataset.est) : elegirEstrella(b.dataset.est));
  };
  app.querySelectorAll('[data-vuelve]').forEach(b => b.onclick = () => BEN && String(BEN.id) !== b.dataset.vuelve ? elegirEstrella(b.dataset.vuelve) : BEN ? (location.hash = '#mi') : elegirEstrella(b.dataset.vuelve));
  pinta(p.q || '');
  document.getElementById('q-est').oninput = ev => pinta(ev.target.value);
}
