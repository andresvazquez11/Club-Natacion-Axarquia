"""Relevos teóricos del club por categoría (regla «suma de tiempos» de la RFEN y la FAN).

Aquí solo se calcula el mejor equipo posible de LOS DEMÁS clubes, para saber en qué puesto quedaría el nuestro en
Málaga, Andalucía y España. El equipo del CNA lo monta el navegador (web/relevos-calc.js) con las marcas de cada ficha
y los resultados provisionales de la FAN: así cambia en cuanto se carga una competición, sin esperar a esta generación.

Dos criterios, los mismos en los dos sitios:
  act  la mejor marca de ESTA temporada de cada nadador; si aún no ha nadado esa prueba, la mejor de los últimos 14 meses
  14m  la mejor marca de los últimos 14 meses (regla «suma de tiempos» para inscribir)
"""
import unicodedata
from collections import defaultdict
from datetime import date, timedelta
from itertools import combinations

import piscinas as PI

VENTANA_DIAS = 426          # 14 meses (circular FAN NAT.01/26: marcas válidas desde 14 meses antes)
POOLS = ('50m', '25m')
MODOS = ('act', '14m')
EST = ['Espalda', 'Braza', 'Mariposa', 'Libre']     # orden oficial del relevo de estilos

# Pruebas de relevos de cada categoría 26-27 (programas FAN NAT.09/10/13/14/16/17-26 y RFEN 26-406/407)
# tipo: L = libre (4 veces la misma prueba), E = estilos; sexo: M, F o X (mixto: 2 chicos y 2 chicas)
MIXTOS = [('4x50 Libre mixto', 'L', 50), ('4x50 Estilos mixto', 'E', 50), ('4x100 Libre mixto', 'L', 100), ('4x100 Estilos mixto', 'E', 100)]
RELEVOS = {
    'BEN': [('4x50 Libre', 'L', 50), ('4x50 Estilos', 'E', 50), ('4x100 Libre', 'L', 100), ('4x100 Estilos', 'E', 100)] + MIXTOS,
    'ALE': [('4x100 Libre', 'L', 100), ('4x200 Libre', 'L', 200), ('4x100 Estilos', 'E', 100)] + MIXTOS,
    'INF': [('4x100 Libre', 'L', 100), ('4x200 Libre', 'L', 200), ('4x100 Estilos', 'E', 100)] + MIXTOS,
    'JUN': [('4x100 Libre', 'L', 100), ('4x200 Libre', 'L', 200), ('4x100 Estilos', 'E', 100)] + MIXTOS,
    'ABS': [('4x100 Libre', 'L', 100), ('4x200 Libre', 'L', 200), ('4x100 Estilos', 'E', 100)] + MIXTOS,
}
# Relevos mixtos que están en el programa de los Campeonatos de Andalucía (FAN) o de España (RFEN) 26-27;
# el resto se nada en trofeos, ligas y el Campeonato de Andalucía de Clubes.
MIXTOS_OFICIALES = {('ALE', '4x100 Estilos mixto'): 'Cto. de Andalucía de verano y Cto. de España',
                    ('INF', '4x100 Estilos mixto'): 'Cto. de Andalucía de verano y Cto. de España',
                    ('JUN', '4x50 Libre mixto'): 'Cto. de Andalucía absoluto-júnior de verano',
                    ('JUN', '4x50 Estilos mixto'): 'Cto. de Andalucía absoluto-júnior de verano',
                    ('JUN', '4x100 Estilos mixto'): 'Cto. de Andalucía absoluto-júnior de verano',
                    ('ABS', '4x50 Libre mixto'): 'Cto. de Andalucía absoluto-júnior y Cto. de España absoluto',
                    ('ABS', '4x50 Estilos mixto'): 'Cto. de Andalucía absoluto-júnior y Cto. de España absoluto',
                    ('ABS', '4x100 Estilos mixto'): 'Cto. de Andalucía absoluto-júnior y Cto. de España absoluto'}
# Campeonatos en los que se nadan los relevos por sexo de cada categoría
CTO_SEXO = {'BEN': 'Cto. de Andalucía benjamín', 'ALE': 'Cto. de Andalucía y Cto. de España',
            'INF': 'Cto. de Andalucía y Cto. de España', 'JUN': 'Cto. de Andalucía y Cto. de España',
            'ABS': 'Cto. de Andalucía y Cto. de España absolutos'}
# Mínimas «suma de tiempos» del Campeonato de España 2026 (centésimas): {(cat, relevo, sexo): {piscina: cs}}
def _t(s):
    m, r = s.split(':'); sg, c = r.split(',')
    return int(m) * 6000 + int(sg) * 100 + int(c)
MINIMAS = {
    ('ALE', '4x100 Libre', 'M'): {'50m': _t('04:27,30'), '25m': _t('04:18,30')},
    ('ALE', '4x100 Libre', 'F'): {'50m': _t('04:31,90'), '25m': _t('04:22,50')},
    ('ALE', '4x200 Libre', 'M'): {'50m': _t('09:44,30'), '25m': _t('09:24,90')},
    ('ALE', '4x200 Libre', 'F'): {'50m': _t('09:49,50'), '25m': _t('09:34,50')},
    ('ALE', '4x100 Estilos', 'M'): {'50m': _t('05:06,85'), '25m': _t('04:54,35')},
    ('ALE', '4x100 Estilos', 'F'): {'50m': _t('05:10,80'), '25m': _t('04:59,15')},
    ('ALE', '4x100 Estilos mixto', 'X'): {'50m': _t('05:08,85'), '25m': _t('04:56,75')},
    ('INF', '4x100 Libre', 'M'): {'50m': _t('03:54,20'), '25m': _t('03:46,50')},
    ('INF', '4x100 Libre', 'F'): {'50m': _t('04:08,20'), '25m': _t('04:01,30')},
    ('INF', '4x200 Libre', 'M'): {'50m': _t('08:33,50'), '25m': _t('08:16,60')},
    ('INF', '4x200 Libre', 'F'): {'50m': _t('08:59,30'), '25m': _t('08:50,30')},
    ('INF', '4x100 Estilos', 'M'): {'50m': _t('04:24,65'), '25m': _t('04:14,20')},
    ('INF', '4x100 Estilos', 'F'): {'50m': _t('04:41,35'), '25m': _t('04:30,50')},
    ('INF', '4x100 Estilos mixto', 'X'): {'50m': _t('04:33,00'), '25m': _t('04:22,35')},
}
MIN_FUENTE = {'ALE': 'Cto. de España Alevín 2027 (normativa RFEN 27-406)',
              'INF': 'Cto. de España Infantil 2026 (normativa RFEN 26-407)'}
TOPK = 4                    # con los 4 mejores de cada posta basta para encontrar el equipo óptimo


def _patas(tipo, dist, sexo):
    """Lista de postas [(prueba, sexo o None)] y, para los mixtos, todas las combinaciones de sexos."""
    evs = [f'{dist} Libre'] * 4 if tipo == 'L' else [f'{dist} {e}' for e in EST]
    if sexo != 'X':
        return [[(ev, sexo) for ev in evs]]
    if tipo == 'L':
        return [[(evs[0], 'M'), (evs[0], 'M'), (evs[0], 'F'), (evs[0], 'F')]]
    return [[(ev, 'M' if k in ms else 'F') for k, ev in enumerate(evs)] for ms in combinations(range(4), 2)]


def _resolver(patas, cand):
    """Mejor equipo: cand[(prueba, sexo)] = [(cs, pid)] ordenada.
    Devuelve (total, [(pid, cs)] por posta) o None si no hay 4 relevistas distintos."""
    mejor = [None]

    def rec(k, usados, tot, eq):
        if mejor[0] and tot >= mejor[0][0]:
            return
        if k == 4:
            mejor[0] = (tot, list(eq))
            return
        for cs, pid in [x for x in cand.get(patas[k], []) if x[1] not in usados][:TOPK]:
            eq.append((pid, cs))
            rec(k + 1, usados | {pid}, tot + cs, eq)
            eq.pop()
    rec(0, frozenset(), 0, [])
    return mejor[0]


def clave_nombre(n):
    return ' '.join(sorted(unicodedata.normalize('NFD', str(n)).encode('ascii', 'ignore').decode().lower().split()))


def inicio_temporada(hoy):
    return date(hoy.year if hoy.month >= 9 else hoy.year - 1, 9, 1)


def mejores(marcas, desde, temp, modo):
    """{(pid, prueba, piscina)} → centésimas, con piscina 25m, 50m y mix (la mejor de las dos, convertida a 50 m)."""
    mejor = {}
    for (g, y, ev), M in marcas.items():
        for d, cs, pid, t, pl, pts in M:
            if d < desde or pl not in POOLS:
                continue
            nueva = modo == 'act' and d >= temp           # las de esta temporada mandan sobre cualquier otra anterior
            for p2, c in ((pl, cs), ('mix', PI.pasar(cs, pl, '50m', g, ev))):
                if c is None:
                    continue
                k = (pid, ev, p2)
                v = (0 if nueva else 1, c)
                if k not in mejor or v < mejor[k]:
                    mejor[k] = v
    return {k: v[1] for k, v in mejor.items()}


def calcular(marcas, info, cats, hoy, es_club):
    """marcas: {(g, año, prueba): [(fecha, cs, pid, temporada, piscina, pts)]} · info: pid → (andaluz, malagueño, nombre, club)
    cats: [(clave, etiqueta, años)] · es_club(nombre_club) → bool (el nuestro no entra: lo calcula la web).
    rv[modo][piscina] = {'t': totales de los rivales, 'n': nombres}: 't' va de menor a mayor, cada número es
    (diferencia con el anterior)·4 + 1 si es andaluz + 2 si es malagueño; 'n' = [puesto en t, índice en «clubes», …] de los que salen en algún top 10."""
    desde, temp = hoy - timedelta(days=VENTANA_DIAS), inicio_temporada(hoy)
    sexo_anyo = {pid: (g, y) for (g, y, ev), M in marcas.items() for d, cs, pid, *_ in M}
    votos = defaultdict(lambda: [0, 0, 0])
    for v in info.values():
        votos[v[3]][0] += 1; votos[v[3]][1] += bool(v[0]); votos[v[3]][2] += bool(v[1])
    bits = {k: (1 if v[1] * 2 > v[0] else 0) + (2 if v[2] * 2 > v[0] else 0) for k, v in votos.items()}
    clubes, idx = [], {}
    persona, uno = {}, {}                      # la RFEN a veces da dos códigos a la misma persona: cuenta una sola vez en su club
    for pid, (g, y) in sexo_anyo.items():
        v = info.get(pid)
        if v:
            uno[pid] = persona.setdefault((clave_nombre(v[2]), g, y, v[3]), pid)
    por_modo = {}
    for modo in MODOS:                          # {(prueba, piscina, sexo, año)} → [(cs, pid, club)]
        d = defaultdict(list)
        for (pid, ev, pl), cs in mejores(marcas, desde, temp, modo).items():
            club = info.get(pid, (0, 0, '', ''))[3]
            if club and not es_club(club):
                d[(ev, pl) + sexo_anyo[pid]].append((cs, uno[pid], club))
        por_modo[modo] = d

    def rivales(variantes, yrs, modo, pl):
        cand = defaultdict(lambda: defaultdict(list))
        for ev, g in {x for pat in variantes for x in pat}:
            for y in yrs:
                for cs, pid, club in por_modo[modo].get((ev, pl, g, y), ()):
                    cand[club][(ev, g)].append((cs, pid))
        eq = []
        for club, c in cand.items():
            for v in c.values():
                v.sort()
            tot = [r[0] for r in (_resolver(pat, c) for pat in variantes) if r]
            if tot:
                eq.append((min(tot), club))
        eq.sort()
        t, n, ant, van = [], [], 0, [0, 0, 0]
        for k, (tot, club) in enumerate(eq):
            b = bits.get(club, 0)
            t.append((tot - ant) * 4 + b); ant = tot
            niveles = [True, b & 1, b & 2]
            if any(x and van[j] < 10 for j, x in enumerate(niveles)):
                if club not in idx:
                    idx[club] = len(clubes); clubes.append(club)
                n += [k, idx[club]]
            for j, x in enumerate(niveles):
                van[j] += 1 if x else 0
        return {'t': t, 'n': n}

    out = []
    for ck, lbl, yrs in cats:
        if ck not in RELEVOS:
            continue
        rel_out = []
        for nombre, tipo, dist in RELEVOS[ck]:
            for sx in (['X'] if 'mixto' in nombre else ['M', 'F']):
                variantes = _patas(tipo, dist, sx)
                rel_out.append({'n': nombre, 'g': sx, 'd': dist, 'tipo': tipo, 'min': MINIMAS.get((ck, nombre, sx)),
                                'rv': {m: {pl: rivales(variantes, yrs, m, pl) for pl in ('mix',) + POOLS} for m in MODOS},
                                'of': sx != 'X' or (ck, nombre) in MIXTOS_OFICIALES,
                                'cto': CTO_SEXO.get(ck) if sx != 'X' else MIXTOS_OFICIALES.get((ck, nombre))})
        out.append({'key': ck, 'label': lbl, 'yrs': list(yrs), 'rel': rel_out, 'fuente': MIN_FUENTE.get(ck)})
    return {'desde': desde.isoformat(), 'temp': temp.isoformat(), 'clubes': clubes, 'cats': out}
