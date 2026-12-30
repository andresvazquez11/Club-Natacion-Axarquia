"""Conversión de marcas entre piscinas de 25 y 50 m con la tabla de la RFEN (la misma que usa la web).
La tabla está en un solo sitio: pipeline/web/piscinas.js."""
import json
import os

_RUTA = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web', 'piscinas.js')


def _leer():
    txt = open(_RUTA, encoding='utf-8').read()
    marca = 'const TABLA_PISCINAS = '
    return json.JSONDecoder().raw_decode(txt, txt.index(marca) + len(marca))[0]


TABLA = _leer()


def pasar(cs, de, a, g, ev):
    """Centésimas de una marca pasada de la piscina `de` a la piscina `a`; None si la prueba no está en la tabla."""
    if cs is None:
        return None
    if de == a:
        return cs
    v = TABLA.get(g, {}).get(ev)
    if v is None or de not in ('25m', '50m') or a not in ('25m', '50m'):
        return None
    return cs + (1 if a == '50m' else -1) * round(v * 100)
