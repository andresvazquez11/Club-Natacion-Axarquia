#!/usr/bin/env python3
"""
La RFEN a veces da un número nuevo (profile_id) a un nadador que ya tenía otro. Para la web es siempre la misma persona:
las marcas se unen AL LEERLAS (generar.load, historial.cargar), así que ficha, historial, récords y ranking salen completos.
  · identidades.json: los casos ya revisados.
  · nuevos(): un número que aparece por primera vez con el nombre, año y sexo de alguien del club que ya tenía otro se une solo.
"""
import json, os, unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(AQUI, 'identidades.json'), encoding='utf-8') as _f:
    _d = json.load(_f)
MISMO = {int(a): int(b) for a, b in _d.items() if a.isdigit()}
NOMBRE = {int(a): n for a, n in _d.get('nombres', {}).items()}      # el nombre bueno, cuando la RFEN lo escribió mal con ese número


def clave_persona(nombre, y):
    """Mismo nombre (sin tildes ni orden) y año de nacimiento = misma persona."""
    n = unicodedata.normalize('NFD', str(nombre)).encode('ascii', 'ignore').decode().lower().split()
    return ' '.join(sorted(n)) + '|' + str(y)


def unir(filas, mapa=None):
    """Cambia en las filas de la RFEN cada número antiguo o repetido por el que usa la web."""
    mapa = MISMO if mapa is None else mapa
    for r in filas:
        p = r.get('profile_id')
        if p in mapa:
            r['profile_id'] = mapa[p]
            if p in NOMBRE:
                r['nombre'] = NOMBRE[p]
    return filas


def nuevos(filas, conocidas, club_match='AXARQ'):
    """{número nuevo: el de siempre} de los nadadores del club que en `filas` salen con un número que no estaba en `conocidas`
    (marcas del club de otras temporadas). Si hay dos personas posibles, no se toca nada."""
    de, vistos = {}, set()
    for r in conocidas:
        p = r.get('profile_id')
        if p:
            vistos.add(p)
            de.setdefault((clave_persona(r.get('nombre'), r.get('fecha_nacimiento')), r.get('genero')), set()).add(MISMO.get(p, p))
    out = {}
    for r in filas:
        p = r.get('profile_id')
        if not p or p in vistos or p in out or club_match not in str(r.get('club') or '').upper():
            continue
        c = de.get((clave_persona(r.get('nombre'), r.get('fecha_nacimiento')), r.get('genero')), ())
        if len(c) == 1 and p not in c:
            out[p] = next(iter(c))
    return out
