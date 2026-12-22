/* ── Tildes en los nombres ──
   La RFEN da los nombres sin tildes («Vazquez»). Se corrigen solo AL PINTAR, palabra a palabra: los datos no se tocan, porque con ellos
   se emparejan fichas, rankings y resultados. Lista revisada a mano con los nombres del club desde 2013 y los más repetidos de los rivales.
   No están los dudosos (Ramon, Nuria, Simon, Damian, Diez, Comitre, Chillan, Ales, Villanua, Anais…): mejor sin tilde que mal puesta. */
const TILDES = Object.fromEntries((`Adrián África Agustín Alarcón Álvarez Álvaro Andrés Ángel Ángela Ángeles Aragón Aragüez Avilés Bárbara Barragán Belén Beltrán Benítez Bermúdez Blázquez
  Cáceres Calderón Cámara Carrión Catalán Cebrián Centurión César Cortés Darío Díaz Domínguez Durán Elías Estévez Expósito Fátima Félix Fernández Frías Gabaldón Gaitán Galán Gálvez Gámez García
  Gascón Giménez Gómez González Guillén Gutiérrez Guzmán Héctor Hernández Ibáñez Inés Iván Jaén Jesús Jiménez Joaquín José Julián Lázaro Leguizamón León López Lucía Lupiáñez Macías Manjón María
  Marín Márquez Martín Martínez Matías Máximo Méndez Mencía Merchán Millán Mónica Narváez Nicolás Núñez Ocón Ordóñez Óscar Peláez Pendón Pérez Pinzón Quirós Ramírez Raúl Ríos Rocío Rodríguez
  Roldán Román Rubén Sáenz Sáez Salmerón Sánchez Saúl Sebastián Serón Sofía Suárez Téllez Tomás Valentín Vázquez Velázquez Verónica Víctor Villén Yáñez Zaldívar Zúñiga`)
  .split(/\s+/).map(w => [w.normalize('NFD').replace(/[\u0301]/g, '').normalize('NFC'), w]));
TILDES.Araguez = 'Aragüez'; delete TILDES['Aragüez'];
// nombres de otros idiomas que se escriben sin tilde aunque la palabra esté en la lista
const SIN_TILDE = /\b(?:Oscar Lowe|Ivan Ivanenko|Lucia Balint)\b/;
const TILDES_RE = new RegExp(`(?<![\\p{L}])(?:${Object.keys(TILDES).join('|')})(?![\\p{L}])`, 'gu');
const tildar = t => { const s = String(t); return s.replace(TILDES_RE, (w, i) => { const m = SIN_TILDE.exec(s); return m && i >= m.index && i < m.index + m[0].length ? w : TILDES[w]; }); };
