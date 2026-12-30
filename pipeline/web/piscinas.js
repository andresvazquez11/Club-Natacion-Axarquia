/* ── Conversión entre piscinas de 25 y 50 m ──
   ÚNICO sitio con la tabla: la usan la web (conv), el panel (PNL.pasar) y Python (pipeline/piscinas.py lee este mismo archivo).
   Es la tabla de conversión de marcas de la RFEN (Aspectos generales, temporada 2022-23, punto 3.2): segundos que se SUMAN para pasar
   de 25 a 50 m y se RESTAN para pasar de 50 a 25 m. Las normas 2026-27 ya no la incluyen, pero es la que más se acerca a las marcas reales:
   comparada con nadadores de toda España que nadaron en las dos piscinas con menos de 60 días de diferencia (25-26), falla la mitad o menos
   que los récords del mundo hasta los 15 años. Orientativa: nunca vale como marca oficial.
   Lo que va entre las llaves de TABLA_PISCINAS tiene que ser JSON válido. */
const TABLA_PISCINAS = {
  "M": {
    "50 Libre": 0.6, "100 Libre": 1.6, "200 Libre": 3.5, "400 Libre": 6.7, "800 Libre": 12.9, "1500 Libre": 23.5,
    "50 Espalda": 1.5, "100 Espalda": 2.9, "200 Espalda": 5.5,
    "50 Braza": 0.7, "100 Braza": 2.4, "200 Braza": 5.4,
    "50 Mariposa": 0.4, "100 Mariposa": 1.1, "200 Mariposa": 2.9,
    "200 Estilos": 3.7, "400 Estilos": 8.8
  },
  "F": {
    "50 Libre": 0.4, "100 Libre": 1.1, "200 Libre": 2.5, "400 Libre": 6.2, "800 Libre": 11.0, "1500 Libre": 20.6,
    "50 Espalda": 0.9, "100 Espalda": 2.1, "200 Espalda": 3.9,
    "50 Braza": 0.5, "100 Braza": 1.4, "200 Braza": 4.4,
    "50 Mariposa": 0.3, "100 Mariposa": 0.7, "200 Mariposa": 1.7,
    "200 Estilos": 2.9, "400 Estilos": 6.3
  }
};
/* segundos de diferencia de una prueba (null si no está en la tabla, p. ej. 100 Estilos, que solo se nada en 25 m) */
function segPiscinas(g, ev) { const v = (TABLA_PISCINAS[g] || {})[ev]; return v === undefined ? null : v; }
/* centésimas de una marca pasada de la piscina «de» a la piscina «a» */
function pasarPiscina(cs, de, a, g, ev) {
  if (cs === null || cs === undefined) return null;
  if (!a || de === a) return cs;
  const v = segPiscinas(g, ev);
  return v === null || !/^(25|50)m$/.test(de) || !/^(25|50)m$/.test(a) ? null : Math.round(cs + (a === '50m' ? 1 : -1) * v * 100);
}
