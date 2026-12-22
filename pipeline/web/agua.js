/* Modo de la página: «acuatico» (predeterminado) o «clara»; se recuerda en el dispositivo (leerModo/guardarModo). */
function aplicarModo(m) {
  const c = document.documentElement.classList;
  c.toggle('clara', m === 'clara'); c.toggle('acuatico', m === 'acuatico');
  const tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.setAttribute('content', m === 'clara' ? '#6fd6ec' : '#05365f');
  document.querySelectorAll('.modo-b').forEach(b => b.innerHTML = modoTxt());
  pintarAgua();
}
function cambiarModo() {
  const m = leerModo() === 'clara' ? 'acuatico' : 'clara';
  guardarModo(m); aplicarModo(m);
}
const modoTxt = () => ico('gota') + (leerModo() === 'clara' ? 'Acuático' : 'Claro');

/* Fondo: la luz del sol dibujada en el agua (img/agua-luz.webp, 25 KB, encaja consigo misma). Es una sola imagen que deriva muy despacio
   moviendo la capa entera, sin filtros: apenas gasta. Brilla arriba y se apaga al bajar, para que los datos se lean sobre fondo tranquilo.
   Quieta con prefers-reduced-motion y en el directo (html.ligero). */
function pintarAgua() {
  const capa = document.querySelector('.agua');
  if (capa && !capa.firstChild) capa.innerHTML = '<div class="agua-rayos"></div>';
}
