#!/usr/bin/env python3
"""
generar_temporada_2627.py
=========================
Informe de ARRANQUE de la temporada 26-27 del C.N. Axarquía.
Parte de las mejores marcas de la temporada 25-26 (RAW_2526, descargado con
descargar_2526_completo.py) y recoloca a cada nadador en su categoría 26-27.

Para cada nadador y prueba calcula su posición y rivales en 3 niveles:
  · España    (todos los nadadores RFEN)
  · Andalucía (clubes de las 8 provincias andaluzas)
  · Málaga    (clubes de la provincia de Málaga)
y en 2 ámbitos: mismo año de nacimiento, y categoría 26-27 completa.

Salida: ~/Desktop/CNA_Temporada_26-27.html
"""
import os, json, glob, re
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import piscinas as PI             # conversión entre piscinas (tabla de la RFEN)
from sitio import url_sitio      # dirección de la web (sitio.json)
import postas                    # primeras postas de relevo = marca oficial
import identidad                 # números de la RFEN que son la misma persona
from identidad import clave_persona
from collections import defaultdict
from datetime import date, datetime

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
# Rutas configurables por variables de entorno (las usa GitHub Actions)
RAW_DIR  = os.environ.get('CNA_BASE', os.path.join(BASE_DIR, 'RAW_2526'))   # carpeta o .json.gz
RAW_NEW  = os.environ.get('CNA_NEW', os.path.join(BASE_DIR, 'RAW_2627'))
HTML_OUT = os.environ.get('CNA_OUT', os.path.expanduser('~/Desktop/CNA_Temporada_26-27.html'))
# Historial de 6 temporadas y fotos semanales del ranking
EXTRACTO = os.path.join(BASE_DIR, 'club_historico.json.gz')
HIST_BASE = os.path.join(BASE_DIR, 'historial_base.json.gz')
MARCAS_2526 = os.path.join(BASE_DIR, 'marcas_2526.json.gz')
CLUB_OUT = os.environ.get('CNA_CLUB_OUT', os.path.join(os.path.dirname(os.path.abspath(HTML_OUT)), 'club.html'))   # 25-26 cerrada: no hace falta volver a descargarla
HIST_RANK = os.environ.get('CNA_HIST_RANK', os.path.join(os.path.dirname(BASE_DIR), 'historico_ranking.json.gz'))
HIST_OUT = os.environ.get('CNA_HIST_OUT', os.path.join(os.path.dirname(os.path.abspath(HTML_OUT)), 'historial.json'))
RANK_CAT_OUT = os.path.join(os.path.dirname(os.path.abspath(HIST_OUT)), 'ranking_cat.json')
RANK_OUT = os.path.join(os.path.dirname(os.path.abspath(HIST_OUT)), 'ranking.json')   # se carga solo en la pestaña Ranking
COMP_BASE = os.path.join(BASE_DIR, 'comparables_base.json.gz')
COMP_OUT = os.path.join(os.path.dirname(os.path.abspath(HIST_OUT)), 'comparar.json')  # se carga solo en «Comparar»
WEB_DIR  = os.path.join(BASE_DIR, 'web')   # plantilla, estilos y JS de la página

CLUB_MATCH = 'AXARQ'
ANDALUCIA  = {'ALMERIA', 'CADIZ', 'CORDOBA', 'GRANADA', 'HUELVA', 'JAEN', 'MALAGA', 'SEVILLA'}
TOP_N      = 20     # tamaño de las listas de cada nivel
NB         = 2      # rivales por delante / por detrás

# Categorías 26-27: iguales para chicos y chicas (normativa general FAN NAT.01/26 y RFEN):
# Junior = 2009-2010-2011 (16, 17 y 18 años) y Absoluto = 2008 y anteriores (desde 1990, licencia de nadador)
_CATS = [('PRE', 'Prebenjamín', [2018, 2019]), ('BEN', 'Benjamín', [2016, 2017]),
         ('ALE', 'Alevín', [2014, 2015]), ('INF', 'Infantil', [2012, 2013]),
         ('JUN', 'Junior', [2009, 2010, 2011]), ('ABS', 'Absoluto', list(range(1990, 2009)))]
CAT_YT = {'ABS': '2008 y ant.'}
CATEGORIAS = {'M': _CATS, 'F': _CATS}
# Pruebas que deciden la clasificación a la Campeonato de Andalucía de Benicio
CLAVES_BENICIO = ['100 Libre', '100 Braza', '100 Mariposa', '100 Espalda']
REF_POS = [1, 3, 8, 16, 24]
PRUEBA_ORDER = ['50 Libre', '100 Libre', '200 Libre', '400 Libre', '800 Libre', '1500 Libre',
                '50 Espalda', '100 Espalda', '200 Espalda', '50 Braza', '100 Braza', '200 Braza',
                '50 Mariposa', '100 Mariposa', '200 Mariposa', '100 Estilos', '200 Estilos', '400 Estilos']


def hoy_datos():
    """El día de los datos: hoy, o el de la última lectura de la RFEN cuando se recalcula con la descarga guardada (CNA_HOY=AAAA-MM-DD).
    Así la web no dice que está al día sin estarlo, ni guarda fotos semanales del ranking con marcas viejas."""
    return date.fromisoformat(os.environ['CNA_HOY']) if os.environ.get('CNA_HOY') else date.today()


def norm(s):
    return ' '.join(str(s or '').split())


def tc(s):
    return norm(s).title().replace(' De ', ' de ').replace(' Del ', ' del ')


def strip_acc(s):
    return (norm(s).upper().replace('Á', 'A').replace('É', 'E').replace('Í', 'I')
            .replace('Ó', 'O').replace('Ú', 'U'))


def cat_of(g, year):
    for k, lbl, yrs in CATEGORIAS[g]:
        if year in yrs:
            return k, lbl, (None if k == 'ABS' else max(yrs) - year + 1), yrs   # 1er año = el más joven
    return None, None, None, None


def grupo_clasif(g, year):
    """Con quién se compara un nadador en una competición de la 26-27: Infantil, Junior y Absoluto van por CATEGORÍA (todos los de su
    categoría, de cualquier año); de Alevín para abajo, por AÑO de nacimiento."""
    k = cat_of(g, int(year))[0]
    return ('cat', k) if k in ('INF', 'JUN', 'ABS') else ('año', int(year))


def marca_ranking(e):
    """Marca con la que cuenta una prueba de la ficha en los rankings: la suya o, si su mejor marca es una primera posta de relevo,
    su mejor marca individual (None si no tiene)."""
    return e['ri'] if e.get('posta') else e


def quitar_repetidas(h):
    """La RFEN a veces apunta la MISMA marca (misma piscina, mismo tiempo y competición con el mismo nombre de base) con dos fechas
    distintas (p. ej. 24/01 y 26/02 de la 3ª Jornada). Se queda la primera: así el historial y los «mejoró» no cuentan marcas dobles.
    h: filas [fecha, cs, piscina, competición, …] ordenadas por fecha."""
    out = []
    for x in h:
        d = datetime.strptime(x[0], '%Y-%m-%d') if x[0] else None
        if d and any(y[2] == x[2] and y[1] == x[1] and norm(y[3])[:14].lower() == norm(x[3])[:14].lower()
                     and 0 <= (d - datetime.strptime(y[0], '%Y-%m-%d')).days <= 60 for y in out if y[0]):
            continue
        out.append(x)
    return out


def fina(rm, cs):
    try:
        rm, cs = float(rm), float(cs)
        return round(1000 * (rm / cs) ** 3) if rm > 0 and cs > 0 else 0
    except (TypeError, ValueError):
        return 0


def iso(d):
    try:
        return datetime.strptime(d, '%d/%m/%Y').strftime('%Y-%m-%d')
    except Exception:
        return d or ''


def load(raw_dir):
    if raw_dir.endswith('.gz'):
        import gzip
        with gzip.open(raw_dir, 'rt', encoding='utf-8') as fh:
            return identidad.unir(json.load(fh))
    rows = []
    for f in glob.glob(os.path.join(raw_dir, '*.json')):
        with open(f, encoding='utf-8') as fh:
            rows.extend(json.load(fh))
    return identidad.unir(rows)


CARRERAS = os.environ.get('CNA_CARRERAS', os.path.join(os.path.dirname(BASE_DIR), 'carreras'))   # de aquí salen las primeras postas de relevo
DIRECTO = os.environ.get('CNA_DIRECTO', os.path.join(os.path.dirname(BASE_DIR), 'directo.json'))


def es_provisional(r):
    """Marca del directo de la FAN que la RFEN aún no ha publicado (la crea marcas_directo)."""
    return str(r.get('id_competicion') or '').startswith('fan') or str(r.get('competition_name') or '').rstrip().lower().endswith('(provisional)')


def marcas_directo(rows, directo):
    """Tiempos del club en las competiciones del directo de la FAN que la RFEN aún no ha publicado → filas con la forma
    de las de la RFEN, para que entren ya en las fichas (marcas, mínimas, evolución, rankings). La competición lleva
    «(provisional)» en el nombre; cuando la RFEN la publica (mismo nadador, prueba, día y piscina) la suya manda.
    Puesto: entre los del mismo año de nacimiento en esa prueba y sexo, sumando todos los grupos de la jornada."""
    plantilla, wr, ya = {}, {}, set()
    for r in rows:
        if r.get('profile_id'):
            plantilla[r['profile_id']] = r
            ya.add((r['profile_id'], r.get('estilo'), iso(r.get('date')), r.get('id_tipo_piscina')))
        if r.get('record_mundo'):
            wr[(r.get('genero'), r.get('estilo'), r.get('id_tipo_piscina'))] = r['record_mundo']
    nuevas = []
    for c in directo.get('competiciones', []):
        L = c.get('lenex') or {}
        pool = {'25 m': '25m', '50 m': '50m'}.get(L.get('piscina'))
        if not pool:
            continue
        # Una misma prueba puede venir en dos trozos (series de la mañana + final de la tarde): el nadador sale en los dos.
        # Se junta por nadador (una sola vez): vale la carrera de la ÚLTIMA sesión (la final) o, si fue más rápido antes, su mejor tiempo.
        por_nad = defaultdict(dict)         # (prueba, sexo, día) → {clave de nadador: (...)}
        for p in sorted(L.get('pruebas', []), key=lambda q: (q.get('fecha') or '', q.get('hora') or '')):
            for f in p['filas']:
                if not f.get('t') or f.get('estado'):
                    continue
                k = f.get('rfen') or (f.get('n'), f.get('club'))
                d = por_nad[(p['nombre'], p['sexo'], p.get('fecha'))]
                ant = d.get(k)
                d[k] = (min(f['t'], ant[0]) if ant else f['t'], f.get('puesto'), bool(ant), f.get('nac'), f['t'])   # (mejor tiempo, puesto de la última, ¿tuvo final?, año, tiempo de la última)
        for (nombre, sexo, fecha), d in por_nad.items():
            if nombre not in PRUEBA_ORDER or not fecha:
                continue
            for k, (t, puesto, tuvo_final, nac, t_fin) in d.items():
                rf = str(k) if not isinstance(k, tuple) else ''
                if not rf.isdigit() or int(rf) not in plantilla:
                    continue
                pid, base = int(rf), plantilla[int(rf)]
                if (pid, nombre, fecha, pool) in ya:
                    continue
                # puesto entre los de su año de nacimiento: primero los que llegaron a la final (por su tiempo de la final), luego el resto
                rivales = [x for x in d.values() if x[3] and nac and grupo_clasif(sexo, x[3]) == grupo_clasif(sexo, nac)]
                cpos = 1 + sum(1 for x in rivales if (not x[2], x[4]) < (not tuvo_final, t_fin))
                nuevas.append(dict(base, estilo=nombre, valor_original=t, id_tipo_piscina=pool,
                                   value=f'00:{t // 6000:02d}:{t // 100 % 60:02d}.{t % 100:02d}',
                                   record_mundo=wr.get((base.get('genero'), nombre, pool)) or base.get('record_mundo'),
                                   id_tipo_crono='Electrónico', competition_name=f"{c.get('titulo', '')} (provisional)",
                                   location=L.get('lugar') or '', date=datetime.strptime(fecha, '%Y-%m-%d').strftime('%d/%m/%Y'),
                                   parcial=False, id_competicion=f"fan{c.get('id')}", posicion=puesto,
                                   cpos=cpos, cn=len(rivales) or 1, _ss='26-27'))
                ya.add((pid, nombre, fecha, pool))
    return nuevas


NIVELES = {'es': lambda i: True, 'an': lambda i: i['and'], 'ma': lambda i: i['mal']}


def listas_ranking(marcas, info, ambitos, top=TOP_N):
    """Listas de la página Rankings: {'sexo|año o categoría|prueba': {nivel: filas, 't'+nivel: total}}.
    marcas = {(pid, prueba): {cs, pts, date, pool}}: la marca con la que cuenta cada nadador. Salen los `top` primeros y todos los del club."""
    por = defaultdict(list)
    for (pid, ev), b in marcas.items():
        i = info[pid]
        for sc in {str(i['y']), cat_of(i['g'], i['y'])[0] or 'ABS', 'ABS'}:
            if f"{i['g']}|{sc}" in ambitos:
                por[(f"{i['g']}|{sc}", ev)].append((b['cs'], pid))
    listas = {}
    for scope in sorted(ambitos):
        for ev in PRUEBA_ORDER:
            todos = sorted(por.get((scope, ev), []))
            if not todos:
                continue
            obj = {}
            for lv, entra in NIVELES.items():
                ll = [(cs, pid) for cs, pid in todos if entra(info[pid])]
                filas = []
                for pos, (cs, pid) in enumerate(ll, 1):
                    i, b = info[pid], marcas[(pid, ev)]
                    if pos <= top or i['ax']:
                        filas.append([i['n'], i['c'], i['p'], cs, b['pts'], pos, i['y'], 1 if i['ax'] else 0, b['date'], b['pool'], pid if i['ax'] else 0])
                obj[lv], obj['t' + lv] = filas, len(ll)
            listas[f'{scope}|{ev}'] = obj
    return listas


def escribir_rankings_piscina(best_rk_pool, info, ambitos):
    """rankings_25m.json y rankings_50m.json: los mismos rankings con las marcas de una sola piscina (se cargan solo al elegirla)."""
    for pool in ('25m', '50m'):
        ls = listas_ranking({(pid, ev): b for (pid, ev, pl), b in best_rk_pool.items() if pl == pool}, info, ambitos)
        ruta = os.path.join(os.path.dirname(os.path.abspath(HIST_OUT)), f'rankings_{pool}.json')
        with open(ruta, 'w', encoding='utf-8') as f:
            f.write(datos_web({'lists': ls, 'swimmers': []}))
        print(f'Ranking de {pool}: {len(ls)} listas · {os.path.getsize(ruta) / 1e6:.1f} MB → {ruta}')


def main():
    rows = [dict(r, _ss='25-26') for r in load(RAW_DIR)]
    rows_new = [dict(r, _ss='26-27') for r in load(RAW_NEW)] if os.path.exists(RAW_NEW) else []
    if rows_new and os.path.exists(EXTRACTO):      # números que la RFEN ha cambiado esta temporada
        import historial as H
        cambio = identidad.nuevos(rows_new, [r for L in H.cargar(EXTRACTO).values() for r in L])
        identidad.unir(rows_new, cambio)
        if cambio: print(f'Números de la RFEN cambiados, unidos: {cambio}')
    rows += rows_new
    if os.path.exists(DIRECTO):
        with open(DIRECTO, encoding='utf-8') as fh:
            prov = marcas_directo(rows, json.load(fh))
        rows += prov
        print(f'{len(prov)} marcas provisionales del directo de la FAN (aún no en la RFEN)')
    print(f'{len(rows):,} marcas cargadas ({len(rows_new):,} de la 26-27)')

    # ── Puesto en cada competición ─────────────────────────────────────────────
    # El campo 'posicion' de la RFEN es el puesto en la SERIE, no en la competición.
    # Calculamos el puesto real: entre los de su categoría (Infantil/Junior/Absoluto, 26-27) o de su año de nacimiento (Alevín para abajo
    # y temporadas anteriores), misma prueba, piscina y sexo de esa competición (sin contar parciales).
    comp_best = defaultdict(dict)

    def gclave(r):      # 26-27: Infantil/Junior/Absoluto se clasifican por categoría; lo anterior (y Alevín para abajo), por año de nacimiento
        try:
            return grupo_clasif(r['genero'], r['fecha_nacimiento']) if r.get('_ss') == '26-27' else r['fecha_nacimiento']
        except (TypeError, ValueError):
            return r['fecha_nacimiento']
    for r in rows:
        if r.get('id_competicion') and not r.get('parcial') and r.get('valor_original') and r.get('profile_id'):
            g = comp_best[(r['id_competicion'], r['estilo'], r['id_tipo_piscina'], r['genero'], gclave(r))]
            if r['profile_id'] not in g or r['valor_original'] < g[r['profile_id']]:
                g[r['profile_id']] = r['valor_original']

    def puesto(r):
        if 'cpos' in r:                       # precalculado en base_2526.json.gz
            return r['cpos'], r['cn']
        if r.get('parcial') or not r.get('id_competicion'):
            return None, None
        g = comp_best.get((r['id_competicion'], r['estilo'], r['id_tipo_piscina'], r['genero'], gclave(r)))
        if not g or g.get(r['profile_id']) != r['valor_original']:
            return None, None                 # no es su mejor tiempo en esa competición
        return 1 + sum(1 for p, v in g.items() if v < r['valor_original'] and p != r['profile_id']), len(g)

    # ── Mejor marca por nadador+prueba e historial ─────────────────────────────
    best, hist, info, crono = {}, defaultdict(list), {}, {}
    best_pool = {}   # (pid, prueba, piscina) -> (cs, fecha)
    best_rk_pool = {}   # lo mismo sin las provisionales, con puntos: para los rankings de una sola piscina
    records = {}     # récord del mundo por sexo, prueba y piscina (para convertir marcas entre 25 y 50 m)
    for r in rows:
        if not r.get('valor_original') or not r.get('profile_id'):
            continue
        if r.get('parcial'):   # tiempo de paso dentro de una prueba más larga: no es una carrera de esa distancia
            continue
        pid, ev, cs = r['profile_id'], r['estilo'], int(r['valor_original'])
        if ev not in PRUEBA_ORDER:
            continue
        prov = strip_acc(r.get('provincia'))
        # Club/provincia = los de su marca más reciente (por si cambió de club)
        dkey = (iso(r['date']), norm(r['club']))
        if pid not in info or info[pid]['_d'] <= dkey:
            info[pid] = {'_d': dkey, 'n': tc(r['nombre']), 'c': norm(r['club']), 'p': prov.title(),
                         'y': int(r['fecha_nacimiento']), 'g': r['genero'],
                         'and': prov in ANDALUCIA, 'mal': prov == 'MALAGA',
                         'ax': CLUB_MATCH in norm(r['club']).upper()}
        if CLUB_MATCH in norm(r['club']).upper():   # historial completo de las marcas con el club
            # tipo de cronometraje (las mínimas del Cto. de España exigen electrónico/semiautomático)
            crono[(pid, ev, iso(r['date']), r['id_tipo_piscina'], cs)] = 'E' if str(r.get('id_tipo_crono') or '').startswith('Electr') else 'M'
            cpos, cn = puesto(r)
            hist[(pid, ev)].append((iso(r['date']), cs, r['id_tipo_piscina'],
                                    norm(r.get('competition_name')).title(), norm(r.get('location')).title(),
                                    fina(r['record_mundo'], cs), cpos, cn, 1 if r.get('parcial') else 0))
        if r.get('record_mundo') and r.get('id_tipo_piscina') in ('25m', '50m'):
            records.setdefault(r['genero'], {}).setdefault(ev, {})[r['id_tipo_piscina']] = int(r['record_mundo'])
        kp = (pid, ev, r['id_tipo_piscina'])
        if kp not in best_pool or cs < best_pool[kp][0]:
            best_pool[kp] = (cs, iso(r['date']))
        # Una marca PROVISIONAL (del directo de la FAN, aún no en la RFEN) sale en la ficha y en la evolución, pero NO entra en los
        # rankings ni en los puestos de España/Andalucía/Málaga: los rivales de otros clubes de esa misma jornada aún no están, el puesto no sería real.
        if es_provisional(r):
            continue
        if kp[2] in ('25m', '50m') and (kp not in best_rk_pool or cs < best_rk_pool[kp]['cs']):
            best_rk_pool[kp] = {'cs': cs, 'pts': fina(r['record_mundo'], cs), 'pool': kp[2], 'date': iso(r['date'])}
        cur = best.get((pid, ev))
        if cur is None or cs < cur['cs']:
            best[(pid, ev)] = {'cs': cs, 'm': r['value'], 'pts': fina(r['record_mundo'], cs),
                               'pool': r['id_tipo_piscina'], 'comp': norm(r.get('competition_name')).title(),
                               'loc': norm(r.get('location')).title(), 'date': iso(r['date']),
                               'ss': r['_ss'], 'cpos': puesto(r) if CLUB_MATCH in norm(r['club']).upper() else None}

    # ── Primeras postas de relevo ─────────────────────────────────────────────
    # Cuentan como marca del nadador (ficha, mínimas y récords del club), pero NO entran en rankings, puestos ni puntos: de los demás
    # clubes no las tenemos y la comparación no sería justa. Por eso no pasan por `best`.
    best_posta = {}
    for r in postas.filas(rows, postas.leer(CARRERAS, CLUB_MATCH, postas.BASE), iso, CLUB_MATCH):
        pid, ev, cs = r['profile_id'], r['estilo'], r['valor_original']
        if ev not in PRUEBA_ORDER or not info.get(pid, {}).get('ax'):
            continue
        d, comp, loc = iso(r['date']), norm(r['competition_name']).title(), norm(r['location']).title()
        pts = fina(r['record_mundo'], cs)
        crono[(pid, ev, d, r['id_tipo_piscina'], cs)] = 'E' if str(r['id_tipo_crono'] or '').startswith('Electr') else 'M'
        hist[(pid, ev)].append((d, cs, r['id_tipo_piscina'], comp, loc, pts, None, None, 0, r['posta']))
        if (pid, ev) not in best_posta or cs < best_posta[(pid, ev)]['cs']:
            best_posta[(pid, ev)] = {'cs': cs, 'm': r['value'], 'pts': pts, 'pool': r['id_tipo_piscina'], 'comp': comp, 'loc': loc, 'date': d,
                                     'ss': '26-27' if d >= '2026-09-01' else '25-26', 'cpos': None, 'posta': r['posta']}
    print(f"{sum(len(x) > 9 for xs in hist.values() for x in xs)} primeras postas de relevo contadas como marca")

    # ── Agrupar por ámbito: año de nacimiento y categoría 26-27 ───────────────
    scopes = defaultdict(lambda: defaultdict(list))   # scope -> prueba -> [(cs,pid)]
    for (pid, ev), b in best.items():
        i = info[pid]
        scopes[f"{i['g']}|{i['y']}"][ev].append((b['cs'], pid))
        ck = cat_of(i['g'], i['y'])[0]
        if ck and ck != 'ABS':
            scopes[f"{i['g']}|{ck}"][ev].append((b['cs'], pid))
        # RFEN 2026-27: «ABSOLUTA: todas las edades». Su ranking es el de todos los nadadores, sin límite de año de nacimiento
        # (como la web oficial de la RFEN sin filtro de año); las demás categorías son rangos de años.
        scopes[f"{i['g']}|ABS"][ev].append((b['cs'], pid))
    for sc in scopes.values():
        for ev in sc:
            sc[ev].sort()

    LEVELS = NIVELES

    def level_list(scope, ev, lv):
        return [(cs, pid) for cs, pid in scopes[scope][ev] if LEVELS[lv](info[pid])]

    def entry(pos, cs, pid):
        i, b = info[pid], best[(pid, ev_cur[0])]
        return [i['n'], i['c'], i['p'], cs, b['pts'], pos, i['y'], 1 if i['ax'] else 0, b['date'], b['pool'], pid if i['ax'] else 0]

    ev_cur = [None]
    club_ids = sorted({pid for pid, i in info.items() if i['ax']}, key=lambda p: info[p]['n'])
    club_scopes = set()
    for pid in club_ids:
        i = info[pid]
        club_scopes.add(f"{i['g']}|{i['y']}")
        ck = cat_of(i['g'], i['y'])[0]
        if ck:
            club_scopes.add(f"{i['g']}|{ck}")
        club_scopes.add(f"{i['g']}|ABS")   # ranking Absoluto (todas las edades), disponible para todos

    # ── Listas de cada prueba y nivel (solo ámbitos con nadadores del club) ──
    lists = listas_ranking(best, info, club_scopes)
    escribir_rankings_piscina(best_rk_pool, info, club_scopes)

    # ── Ficha de cada nadador del club ────────────────────────────────────────
    swimmers = []
    for pid in club_ids:
        i = info[pid]
        ck, clbl, cyear, cyrs = cat_of(i['g'], i['y'])
        events = []
        for ev in PRUEBA_ORDER:
            ri, bp = best.get((pid, ev)), best_posta.get((pid, ev))      # ri = su mejor marca individual, la de los rankings
            b = bp if bp and (not ri or bp['cs'] < ri['cs']) else ri
            if not b:
                continue
            ev_cur[0] = ev
            rk, nb = {}, {}
            for skey, scope in (('y', f"{i['g']}|{i['y']}"), ('c', f"{i['g']}|{ck}")):
                if not ck and skey == 'c':
                    continue
                rk[skey], nb[skey] = {}, {}
                if not ri:
                    continue
                for lv in LEVELS:
                    ll = level_list(scope, ev, lv)
                    if not LEVELS[lv](i):
                        continue
                    pos = next(k for k, (_, p) in enumerate(ll) if p == pid)
                    lead = ll[0][0]
                    rk[skey][lv] = [pos + 1, len(ll), ri['cs'] - lead]
                    lo, hi = max(0, pos - NB), min(len(ll), pos + NB + 1)
                    nb[skey][lv] = [entry(k + 1, ll[k][0], ll[k][1]) for k in range(lo, hi)]
            # Evolución solo en la piscina de su mejor marca (25 m y 50 m no son comparables)
            # Un registro por día y piscina: si nadó dos veces (eliminatoria y final, o dos
            # jornadas el mismo día) se queda el mejor tiempo y el otro va como nota.
            por_dia = defaultdict(list)
            for x in set(hist[(pid, ev)]):
                por_dia[(x[0], x[2], x[9] if len(x) > 9 else '')].append(x)      # la primera posta de un relevo va en su propia fila
            h = []
            for k, xs in por_dia.items():
                xs.sort(key=lambda x: x[1])
                # [..., otros, crono]: crono 'E' electrónico / 'M' manual
                h.append(xs[0][:9] + ([[x[1], x[3]] for x in xs[1:]], crono.get((pid, ev, xs[0][0], xs[0][2], xs[0][1]), 'M')) + xs[0][9:])   # [11] = relevo, si es primera posta
            h.sort(key=lambda x: (x[0], x[1], x[2]))
            h = quitar_repetidas(h)
            hp = [x for x in h if x[2] == b['pool']]
            first = hp[0][1] if hp else b['cs']
            events.append({'e': ev, 'm': b['m'], 'cs': b['cs'], 'pts': b['pts'], 'pool': b['pool'],
                           'comp': b['comp'], 'loc': b['loc'], 'date': b['date'], 'ss': b['ss'],
                           'cpos': list(b['cpos']) if b.get('cpos') and b['cpos'][0] else None,
                           'h': [list(x) for x in h], 'first': first,
                           'rk': rk, 'nb': nb})
            if b is bp:       # su mejor marca es una primera posta: los puestos siguen siendo los de la individual
                events[-1]['posta'] = b['posta']
                events[-1]['ri'] = {k: ri[k] for k in ('cs', 'pts', 'pool', 'comp', 'date', 'ss')} if ri else None
        # De mejor a peor: puesto relativo en España entre los de su año (desempate: puntos)
        events.sort(key=lambda e: (e['rk']['y']['es'][0] / e['rk']['y']['es'][1] if e['rk']['y'] else 2, -e['pts']))
        pts = [m['pts'] for m in map(marca_ranking, events) if m]      # los puntos, con marcas individuales
        swimmers.append({
            'id': pid, 'n': i['n'], 'y': i['y'], 'g': i['g'], 'cat': ck, 'catl': clbl, 'cy': cyear,
            'ev': events, 'best': max(pts, default=0), 'top3': sum(sorted(pts, reverse=True)[:3]),
            'np': len(events),
            'last': max((x[0] for e in events for x in e['h']), default=''),
            'benicio': 'BENICIO VAZQUEZ' in i['n'].upper(),
        })

    # ── El club frente a los demás clubes (Málaga, Andalucía, España) ────────
    # Las mismas cuentas que los KPIs de la cabecera (puesto entre los nacidos en el
    # mismo año), hechas para TODOS los clubes, para saber en qué puesto queda el club.
    # Se calcula para el club entero y para cada categoría (sexo + categoría 26-27).
    def ckey(i):
        return 'AXARQ' if i['ax'] else i['c']

    def comparar(sel, kpi=False):
        """sel(i) → el nadador cuenta. Devuelve los rankings de clubes de los 3 niveles."""
        cl = defaultdict(lambda: {'n': defaultdict(int), 'p': defaultdict(int), 'sw': set(), 'pts': {},
                                  't10': 0, 'pod': 0, 'oro': 0,
                                  't8': {'ma': 0, 'an': 0, 'es': 0}, 'n1': {'ma': 0, 'an': 0, 'es': 0}})
        for pid, i in info.items():
            if sel(i):
                c = cl[ckey(i)]
                c['n'][i['c']] += 1
                c['p'][i['p']] += 1
                c['sw'].add(pid)
        for (pid, ev), b in best.items():
            c = cl.get(ckey(info[pid]))
            if c is not None and pid in c['sw']:
                c['pts'][pid] = max(c['pts'].get(pid, 0), b['pts'])
        for sk, sc in scopes.items():
            g, y = sk.split('|')
            if not y.isdigit() or not sel({'g': g, 'y': int(y)}):   # solo ámbitos por año de nacimiento
                continue
            for ev in sc:
                for lv in LEVELS:
                    for k, (cs, pid) in enumerate(level_list(sk, ev, lv)[:10]):
                        c = cl[ckey(info[pid])]
                        if k < 8:
                            c['t8'][lv] += 1
                        if k == 0:
                            c['n1'][lv] += 1
                        if lv == 'es':
                            c['t10'] += 1
                        elif lv == 'an' and k < 3:
                            c['pod'] += 1
                        elif lv == 'ma' and k == 0:
                            c['oro'] += 1
        clubes = []
        for key, c in cl.items():
            if not c['sw']:
                continue
            prov = max(c['p'], key=c['p'].get)
            p = strip_acc(prov)
            pts = c['pts'].values()
            clubes.append({'k': key, 'n': max(c['n'], key=c['n'].get), 'p': prov,
                           'lv': {'es': True, 'an': p in ANDALUCIA, 'ma': p == 'MALAGA'},
                           'sw': len(c['sw']), 't10': c['t10'], 'pod': c['pod'], 'oro': c['oro'],
                           't8': c['t8'], 'n1': c['n1'], 'avg': round(sum(pts) / len(pts)) if pts else 0})
        ax = next((c for c in clubes if c['k'] == 'AXARQ'), None)
        if not ax:
            return None

        def rango(lv, val):
            """[puesto, nº de clubes, valor del líder] del club en el nivel lv (empates comparten puesto)."""
            cs = [c for c in clubes if c['lv'][lv]]
            return [1 + sum(1 for c in cs if val(c) > val(ax)), len(cs), max(val(c) for c in cs)]
        out = {'lv': {}}
        if kpi:
            out['kpi'] = {
                'sw':  {lv: rango(lv, lambda c: c['sw']) for lv in LEVELS},
                't10': {lv: rango(lv, lambda c: c['t10']) for lv in LEVELS},
                'pod': {lv: rango(lv, lambda c: c['pod']) for lv in ('ma', 'an')},
                'oro': {lv: rango(lv, lambda c: c['oro']) for lv in ('ma',)},
            }
        for lv in LEVELS:
            cs = sorted((c for c in clubes if c['lv'][lv]),
                        key=lambda c: (-c['t8'][lv], -c['n1'][lv], -c['avg'], c['n']))
            pos = next(k for k, c in enumerate(cs) if c['k'] == 'AXARQ')
            keep = set(range(min(15, len(cs)))) | set(range(max(0, pos - 2), min(len(cs), pos + 3)))
            out['lv'][lv] = {
                'pos': pos + 1, 't': len(cs),
                'r': {m: rango(lv, f) for m, f in (('t8', lambda c: c['t8'][lv]), ('n1', lambda c: c['n1'][lv]),
                                                   ('sw', lambda c: c['sw']), ('avg', lambda c: c['avg']))},
                'rows': [[k + 1, cs[k]['n'], cs[k]['p'], cs[k]['sw'], cs[k]['t8'][lv], cs[k]['n1'][lv],
                          cs[k]['avg'], 1 if cs[k]['k'] == 'AXARQ' else 0] for k in sorted(keep)],
            }
        return out

    comparativa = comparar(lambda i: bool(cat_of(i['g'], i['y'])[0]), kpi=True)
    if comparativa:
        comparativa['cat'] = {}
        for g, cats in CATEGORIAS.items():
            for ck, _, yrs in cats:
                if f'{g}|{ck}' in club_scopes:
                    comparativa['cat'][f'{g}|{ck}'] = comparar(lambda i, g=g, yrs=yrs: i['g'] == g and i['y'] in yrs)
        # La misma categoría con los dos sexos juntos (clave sin sexo: 'ALE')
        for ck, _, yrs in _CATS:
            if any(f'{g}|{ck}' in comparativa['cat'] for g in CATEGORIAS):
                comparativa['cat'][ck] = comparar(lambda i, yrs=yrs: i['y'] in yrs)

    # ── Pruebas clave del Campeonato de Andalucía (todos los alevines) ──────────
    # Las listas de referencia se calculan una vez por (sexo, ámbito, prueba, nivel, piscina) y se comparten;
    # de cada nadador solo se guarda su marca y su puesto en cada lista.
    def fecha_de(pid, ev, pool):
        return best[(pid, ev)]['date'] if pool == 'all' else best_pool[(pid, ev, pool)][1]
    ale = [s for s in swimmers if s['cat'] == 'ALE']
    listas_cl = defaultdict(list)          # (g, ámbito, prueba, nivel, piscina) → [(cs, pid)]
    if ale:
        for ev in CLAVES_BENICIO:
            fuentes = [('all', [(b['cs'], pid) for (pid, e2), b in best.items() if e2 == ev])] + \
                      [(pl, [(v[0], pid) for (pid, e2, pl2), v in best_pool.items() if e2 == ev and pl2 == pl]) for pl in ('25m', '50m')]
            for pool, ll in fuentes:
                for cs, pid in ll:
                    i = info[pid]
                    if cat_of(i['g'], i['y'])[0] != 'ALE':
                        continue
                    for lv in LEVELS:
                        if LEVELS[lv](i):
                            listas_cl[(i['g'], str(i['y']), ev, lv, pool)].append((cs, pid))
                            listas_cl[(i['g'], 'ALE', ev, lv, pool)].append((cs, pid))
        for v in listas_cl.values():
            v.sort()
    claves_ref = {}
    for (g, sc, ev, lv, pool), ll in listas_cl.items():
        claves_ref[f'{g}|{sc}|{ev}|{lv}|{pool}'] = {
            't': len(ll), 'med': ll[len(ll) // 2][0] if ll else None,
            'refs': [[p, ll[p - 1][0], info[ll[p - 1][1]]['n'], info[ll[p - 1][1]]['c'], fecha_de(ll[p - 1][1], ev, pool)]
                     for p in REF_POS if p <= len(ll)]}
    claves_by = {}
    for s_ in ale:
        sid, mine = s_['id'], {}
        for ev in CLAVES_BENICIO:
            for sk, sc in (('y', str(s_['y'])), ('c', 'ALE')):
                for lv in LEVELS:
                    for pool in ('all', '25m', '50m'):
                        ll = listas_cl.get((s_['g'], sc, ev, lv, pool), [])
                        me = (best[(sid, ev)]['cs'] if pool == 'all' else best_pool.get((sid, ev, pool), (None,))[0]) \
                            if (sid, ev) in best else None
                        mine[f'{ev}|{sk}|{lv}|{pool}'] = [me, (sum(1 for cs, p in ll if cs < me and p != sid) + 1) if me else None]
        claves_by[str(sid)] = mine

    # formato antiguo, solo para el correo semanal de Benicio
    claves = None
    ben = next((s for s in swimmers if s['benicio']), None)
    if ben and str(ben['id']) in claves_by:
        mb = claves_by[str(ben['id'])]
        claves = {'events': [{'e': ev, 'sc': {sk: {lv: {pool: dict(claves_ref.get(f"{ben['g']}|{sc}|{ev}|{lv}|{pool}", {'t': 0, 'refs': [], 'med': None}),
                                                                   me=mb[f'{ev}|{sk}|{lv}|{pool}'][0], mp=mb[f'{ev}|{sk}|{lv}|{pool}'][1])
                                                        for pool in ('all', '25m', '50m')} for lv in LEVELS}
                                              for sk, sc in (('y', str(ben['y'])), ('c', 'ALE'))}} for ev in CLAVES_BENICIO]}

    # ── Top-10 en Campeonatos de Andalucía y de España ───────────────────────
    destacados = []
    for s_ in swimmers:
        for e in s_['ev']:
            for x in e['h']:
                d, cs, pool, comp, loc, pts, cpos, cn, parc, otros = x[:10]
                if parc or not cpos or cpos > 10:
                    continue
                cu = strip_acc(comp)
                if not re.search(r'CAMPEONATO|\bCTO\b', cu):
                    continue
                if 'CLUBES' in cu:          # jornadas de liga de clubes, no son campeonatos individuales
                    continue
                nivel = 'es' if re.search(r'ESPANA|ESPAÑA', cu) else \
                        'an' if ('ANDALUC' in cu or re.search(r'\bFAN\b', cu)) else None
                if nivel:
                    destacados.append({'id': s_['id'], 'n': s_['n'], 'y': s_['y'], 'g': s_['g'], 'cat': s_['cat'],
                                       'ev': e['e'], 'cs': cs, 'pool': pool, 'comp': comp, 'date': d,
                                       'pos': cpos, 'of': cn, 'lv': nivel})
    destacados.sort(key=lambda x: (x['lv'] != 'es', x['pos'], x['date']))

    # Categorías con los dos sexos juntos (los rankings siguen siendo por sexo)
    cats_out = []
    for ck, lbl, yrs in _CATS:
        ids = [s['id'] for s in swimmers if s['cat'] == ck]
        if ids:
            if ck == 'ABS':      # solo los años con nadadores del club, del más joven al mayor
                yrs = sorted({s['y'] for s in swimmers if s['cat'] == ck}, reverse=True)
            cats_out.append({'key': ck, 'label': lbl, 'yrs': yrs, 'ids': ids, 'yt': CAT_YT.get(ck, '-'.join(map(str, yrs)))})

    # ── Marcas de todos los nadadores (25-26 guardada + 26-27): relevos, historial y ranking semanal ──
    import historial as H
    import relevos as RV
    club = {s['id']: (s['g'], s['y']) for s in swimmers}
    marcas, minfo = H.unir_marcas(H.cargar_marcas(MARCAS_2526), H.preparar_marcas({'2627': rows_new}, club))
    relevos = RV.calcular(marcas, minfo, _CATS, hoy_datos(), lambda c: CLUB_MATCH in c.upper())
    movimientos = escribir_historial(swimmers, rows_new, marcas, minfo)
    escribir_rankings_cronometro(marcas, minfo, swimmers)
    ruta_edades = os.path.join(BASE_DIR, 'edades_base.json.gz')
    club_int = puestos_club(swimmers, hist, H.cargar(ruta_edades) if os.path.exists(ruta_edades) else {}, nombres_club())

    new_marks = len(rows_new)
    data = {'fecha': hoy_datos().strftime('%d/%m/%Y'), 'cats': cats_out, 'swimmers': swimmers,
            'lists': lists, 'comparativa': comparativa, 'new_marks': new_marks, 'claves_ref': claves_ref, 'claves_by': claves_by, 'claves_ev': CLAVES_BENICIO,
            'destacados': destacados, 'wr': records, 'estrella_fija': None,
            'relevos': relevos, 'recs': records_club(swimmers, hist),
            'dudosos': [[x['pid'], x['nombre'], x['cs']] for x in tiempos_dudosos() if any((m[0], m[1], m[2]) == (x['fecha'], x['cs'], x['piscina']) for m in hist.get((x['pid'], x['prueba']), []))],
            'mov': movimientos, 'historia': historia_club(rows_new), **club_int}

    # Dos páginas con los mismos datos: la tuya (Benicio fijo como estrella) y la del club para compartir
    # (cada familia elige a su nadador y queda guardado en su dispositivo).
    ben = next((s_ for s_ in swimmers if s_['benicio']), None)
    plantilla = montar_html()
    for ruta, fija in ((HTML_OUT, ben['id'] if ben else None), (CLUB_OUT, None)):
        data['estrella_fija'] = fija
        with open(ruta, 'w', encoding='utf-8') as f:
            f.write(plantilla.replace('/*__DATA__*/null', datos_web(data)))
    print(f'{len(swimmers)} nadadores del club · {len(lists)} listas · {os.path.getsize(HTML_OUT)/1e6:.1f} MB')
    escribir_nadadores_cronometro(swimmers)
    if os.environ.get('CNA_SUMMARY'):
        escribir_resumen(os.environ['CNA_SUMMARY'], swimmers, rows_new, claves, movimientos)


def mejores_marcas(s):
    """Mejor marca de competición de cada prueba en equivalente de piscina de 25 m (los entrenamientos son en 25 m):
    {'50 Libre': [cs_25m, fecha, competición, piscina_real, cs_real]}. Las marcas de 50 m se convierten con la
    tabla de la RFEN (piscinas.py, la misma que conv() en la web) y se queda la mejor.
    Como bestPoolMarks() en la web: no cuentan los parciales (x[8])."""
    mm = {}
    for e in s.get('ev') or []:
        for x in e.get('h') or []:
            if len(x) > 8 and x[8]:
                continue
            cs, pool = x[1], x[2]
            c25 = PI.pasar(cs, pool, '25m', s['g'], e['e'])
            if c25 is None:
                continue
            cur = mm.get(e['e'])
            if cur is None or c25 < cur[0]:
                mm[e['e']] = [c25, x[0], (x[3] or '')[:60], pool, cs]
    return mm


def escribir_nadadores_cronometro(swimmers):
    """Lista del club para el cronómetro de entrenamientos (cronometro/nadadores.json): licencia RFEN, nombre,
    categoría, sexo, año y sus mejores marcas de competición en equivalente de 25 m. Son datos que ya muestra la web;
    el cronómetro los usa para sincronizar sus equipos y comparar cada tiempo de entrenamiento con la mejor marca."""
    carpeta = os.path.join(os.path.dirname(os.path.abspath(CLUB_OUT)), 'cronometro')
    if not os.path.isdir(carpeta):
        return
    lista = [{'id': str(s['id']), 'n': s['n'], 'cat': s['cat'], 'g': s['g'], 'y': s['y'], 'mm': mejores_marcas(s)}
             for s in sorted(swimmers, key=lambda s: (s['cat'], s['n']))]
    ruta = os.path.join(carpeta, 'nadadores.json')
    with open(ruta, 'w', encoding='utf-8') as f:
        json.dump({'fecha': hoy_datos().isoformat(), 'nadadores': lista}, f, ensure_ascii=False, separators=(',', ':'))
    print(f'Cronómetro: {len(lista)} nadadores con sus marcas → {ruta} ({os.path.getsize(ruta) / 1e3:.0f} KB)')


RANK_PRUEBAS = {f'{d} {e}' for e in ('Libre', 'Espalda', 'Braza', 'Mariposa') for d in (50, 100, 200, 400)}


def rankings_cronometro(marcas, info, swimmers, hoy):
    """Listas del ranking para el modo competición del cronómetro: por «sexo|año|prueba» de los nadadores del club,
    la mejor marca de cada nadador en los últimos 365 días (centésimas, ordenadas) en España, Andalucía y Málaga,
    guardadas como diferencias para que ocupen poco. 'p' = la marca propia de cada nadador del club (no es su rival)."""
    from datetime import timedelta
    cohortes = {(s['g'], s['y']) for s in swimmers}
    club = {int(s['id']) for s in swimmers}
    desde = hoy - timedelta(days=365)
    delta = lambda L: [v - (L[i - 1] if i else 0) for i, v in enumerate(L)]
    r, propias = {}, defaultdict(dict)
    for (g, y, ev), M in marcas.items():
        if (g, y) not in cohortes or ev not in RANK_PRUEBAS:
            continue
        best = {}
        for d, cs, pid, *_ in M:
            if desde <= d <= hoy and (pid not in best or cs < best[pid]):
                best[pid] = cs
        if not best:
            continue
        niveles = [sorted(best.values()),
                   sorted(cs for pid, cs in best.items() if info.get(pid, (False, False))[0]),
                   sorted(cs for pid, cs in best.items() if info.get(pid, (False, False))[1])]
        r[f'{g}|{y}|{ev}'] = [delta(L) for L in niveles]
        for pid, cs in best.items():
            if int(pid) in club:
                propias[str(pid)][ev] = cs
    return {'fecha': hoy.isoformat(), 'r': r, 'p': propias}


def escribir_rankings_cronometro(marcas, info, swimmers):
    carpeta = os.path.join(os.path.dirname(os.path.abspath(CLUB_OUT)), 'cronometro')
    if not os.path.isdir(carpeta):
        return
    ruta = os.path.join(carpeta, 'rankings.json')
    with open(ruta, 'w', encoding='utf-8') as f:
        json.dump(rankings_cronometro(marcas, info, swimmers, hoy_datos()), f, separators=(',', ':'))
    print(f'Cronómetro: rankings para el modo competición → {ruta} ({os.path.getsize(ruta) / 1e3:.0f} KB)')


JS_ORDEN = ['tiempos.js', 'piscinas.js', 'tildes.js', 'comunes.js', 'relevos-calc.js', 'minimas_ctos.js', 'iconos.js', 'graficos.js', 'vistas/comparativa.js', 'vistas/panel-calculo.js', 'vistas/tablero.js', 'vistas/panel.js', 'vistas/pelicula.js', 'vistas/pelicula-nadador.js', 'vistas/club.js', 'vistas/campeonatos.js',
            'vistas/accesos.js', 'vistas/ctos.js', 'vistas/ficha.js', 'vistas/historial.js', 'vistas/comparar.js', 'vistas/elegir.js', 'vistas/rankings.js', 'vistas/entrenamientos.js', 'vistas/entrenos-editar.js', 'vistas/entrenos-comparar.js', 'vistas/entrenos-panel.js', 'vistas/entrenador-objetivos.js', 'vistas/entrenador-grupo.js', 'vistas/entrenador-inicio.js', 'vistas/carrera.js', 'vistas/prueba-historia.js', 'vistas/familias.js', 'vistas/tarjeta.js', 'vistas/directo.js', 'vistas/grupo.js', 'vistas/bienvenida.js', 'agua.js', 'efectos.js', 'vivo.js', 'vistas/espacio.js', 'vistas/lecturas.js', 'vistas/historia-club.js', 'app.js']


def datos_web(data):
    """Deduplicar filas de ranking y cadenas sin modificar los datos del generador."""
    dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    if '_filas' in data:
        return dump(data)
    import copy
    out = copy.deepcopy(data)
    cadenas, filas = {}, {}
    def pack(x):
        if isinstance(x, dict):
            return {k: pack(v) for k,v in x.items()}
        if isinstance(x, list):
            if len(x)>=8 and isinstance(x[0],str) and isinstance(x[1],str):
                r = tuple(cadenas.setdefault(v,len(cadenas)) if isinstance(v,str) else v for v in x)
                mask = sum(1<<j for j,v in enumerate(x) if isinstance(v,str))
                return -(1+filas.setdefault((mask,)+r,len(filas)))
            return [pack(v) for v in x]
        return x
    out['lists'] = pack(out['lists'])
    for s in out['swimmers']:
        for e in s['ev']:
            if 'nb' in e:
                e['nb'] = pack(e['nb'])
    out['_filas'] = list(filas)
    out['_texto'] = list(cadenas)
    return dump(out)


def montar_html():
    """Une plantilla + estilos + JS en un único HTML (sirve también abierto desde el disco)."""
    leer = lambda n: open(os.path.join(WEB_DIR, n), encoding='utf-8').read()
    js = '\n'.join(f'/* ── {n} ── */\n' + leer(n) for n in JS_ORDEN)
    # Protección: nunca publicar una página con restos de un conflicto de git
    for n in JS_ORDEN + ['estilos.css', 'nuevo.css', 'plantilla.html']:
        if re.search(r'^(<<<<<<<|>>>>>>>) ', leer(n), re.M):
            raise SystemExit(f'ERROR: {n} tiene marcas de conflicto de git sin resolver; no se genera la página.')
    return leer('plantilla.html').replace('/*__CSS__*/', leer('estilos.css') + leer('nuevo.css')).replace('/*__JS__*/', js)


HISTORIA_BASE = os.path.join(BASE_DIR, 'historia_base.json.gz')
CAT_NOM = {'PRE': 'prebenjamines', 'BEN': 'benjamines', 'ALE': 'alevines', 'INF': 'infantiles', 'JUN': 'júniors', 'ABS': 'absolutos'}


BASE_2526_GZ = os.path.join(BASE_DIR, 'base_2526.json.gz')


def movimientos_club(rows_new, pids_prev, pids_now, fin_prev, fin_now):
    """Quién se va y quién llega respecto a la temporada anterior: [pid, nombre, año nac., sexo, categoría, otro club].
    Bajas: nadadores de la temporada anterior que aún no tienen marcas con el club; si ya compiten con otro club, se dice cuál
    (si no, «aún sin competir»: puede ser un abandono o que todavía no haya competido). Altas: club del que vienen, si se sabe."""
    import historial as H
    def limpio(x): return ' '.join(str(x or '').split())
    def cat(y, fin): e = fin - y; return H.EDAD_CAT.get(e, 'ABS' if e > 18 else 'PRE')
    previo = {}
    if os.path.exists(BASE_2526_GZ):
        for r in H.cargar(BASE_2526_GZ):
            pid = r.get('profile_id')
            if pid in pids_prev or pid in pids_now:
                previo[pid] = (limpio(r.get('nombre')).title(), int(r['fecha_nacimiento']), r['genero'], limpio(r.get('club')))
    nuevo = {}
    for r, d in H.limpiar(rows_new):
        pid = r['profile_id']
        if pid not in nuevo or nuevo[pid][0] <= d:
            nuevo[pid] = (d, limpio(r.get('club')), limpio(r.get('nombre')).title(), int(r['fecha_nacimiento']), r['genero'])
    bajas, altas = [], []
    k_prev = {clave_persona(previo[p][0], previo[p][1]) for p in pids_prev if p in previo}
    k_now = {clave_persona(*(nuevo[p][2:4] if p in nuevo else previo[p][:2])) for p in pids_now if p in nuevo or p in previo}
    for pid in sorted(pids_prev - pids_now):
        if pid not in previo or clave_persona(previo[pid][0], previo[pid][1]) in k_now: continue
        n, y, g, _ = previo[pid]
        dest = nuevo[pid][1] if pid in nuevo and 'AXARQ' not in nuevo[pid][1].upper() else ''
        bajas.append([pid, n, y, g, cat(y, fin_prev), dest])
    for pid in sorted(pids_now - pids_prev):
        if pid in nuevo: _, _, n, y, g = nuevo[pid]
        elif pid in previo: n, y, g, _ = previo[pid]
        else: continue
        if clave_persona(n, y) in k_prev: continue
        orig = previo[pid][3] if pid in previo and 'AXARQ' not in previo[pid][3].upper() else ''
        altas.append([pid, n, y, g, cat(y, fin_now), orig])
    return {'bajas': bajas, 'altas': altas, 'fin': fin_prev, 'dest': True}


def historia_club(rows_new):
    """Línea de tiempo del club: temporadas cerradas (historia_base.json.gz) + la 26-27 en curso, con altas y bajas,
    categoría destacada, mejor temporada y un resumen de lo bueno y lo malo frente a la temporada anterior."""
    import historial as H
    hist = H.cargar(HISTORIA_BASE) if os.path.exists(HISTORIA_BASE) else {}
    if rows_new:
        h = H.historia_temporada(rows_new, '2627')
        if h:
            hist['2627'] = h
    ts = sorted(hist)
    nota = lambda h: h['t10'] + h['an3'] + h['ma1'] + 3 * (h['cto']['es']['pod'] + h['cto']['an']['pod'])
    cerradas = [t for t in ts if t != '2627']
    mejor = max(cerradas, key=lambda t: nota(hist[t])) if cerradas else None
    out = []
    for k, t in enumerate(ts):
        h = dict(hist[t]); prev = hist[ts[k - 1]] if k else None
        pids = set(h.pop('pids', []))
        if prev and h.get('det') and prev.get('det'):      # mismo nombre y año con otro código RFEN = misma persona, no cuenta como alta ni baja
            kp = {clave_persona(x[1], x[2]) for x in prev['det']['nad']}; kh = {clave_persona(x[1], x[2]) for x in h['det']['nad']}
            h['altas'] = sum(1 for x in h['det']['nad'] if x[0] not in set(prev['pids']) and clave_persona(x[1], x[2]) not in kp)
            h['bajas'] = sum(1 for x in prev['det']['nad'] if x[0] not in pids and clave_persona(x[1], x[2]) not in kh)
        else:
            h['altas'] = len(pids - set(prev['pids'])) if prev else None
            h['bajas'] = len(set(prev['pids']) - pids) if prev else None
        h['nota'] = nota(h); h['mejor'] = t == mejor; h['curso'] = t == '2627'
        if prev and h['curso'] and rows_new:
            h['mov'] = movimientos_club(rows_new, set(prev['pids']), pids, 2000 + int(prev['t'][2:]), 2000 + int(t[2:]))
        sc = {c: v['t10'] * 3 + v['an3'] * 2 + v['ma1'] + v['pod'] * 2 for c, v in h['cats'].items()}
        h['catDest'] = max(sc, key=sc.get) if sc and max(sc.values()) > 0 else None
        B, M = [], []
        if prev and not h['curso']:
            d = h['n'] - prev['n']
            (B if d > 0 else M).append(f"{'Crece' if d > 0 else 'Baja'} el número de nadadores: {prev['n']} → {h['n']} ({'+' if d > 0 else ''}{d}).") if d else None
            for clave, txt in (('t10', 'pruebas en el top-10 de España'), ('an3', 'pruebas en el top-3 de Andalucía'), ('ma1', 'pruebas nº 1 de Málaga')):
                d = h[clave] - prev[clave]
                if d:
                    (B if d > 0 else M).append(f"{'Más' if d > 0 else 'Menos'} {txt}: {prev[clave]} → {h[clave]}.")
            pod, pod0 = h['cto']['es']['pod'] + h['cto']['an']['pod'], prev['cto']['es']['pod'] + prev['cto']['an']['pod']
            if pod != pod0:
                (B if pod > pod0 else M).append(f"{'Más' if pod > pod0 else 'Menos'} podios en Campeonatos de Andalucía y España: {pod0} → {pod}.")
            for lv, nom in (('ma', 'Málaga'), ('an', 'Andalucía')):
                if lv in h['pos'] and lv in prev['pos'] and h['pos'][lv][0] != prev['pos'][lv][0]:
                    sube = h['pos'][lv][0] < prev['pos'][lv][0]
                    (B if sube else M).append(f"{'Sube' if sube else 'Baja'} entre los clubes de {nom}: {prev['pos'][lv][0]}º → {h['pos'][lv][0]}º.")
            d = h['niv'] - prev['niv']
            if abs(d) >= 5:
                (B if d > 0 else M).append(f"Nivel medio {'más alto' if d > 0 else 'más bajo'}: {prev['niv']} → {h['niv']} pts.")
            for c, v in h['cats'].items():
                v0 = prev['cats'].get(c, {})
                if v0.get('t10', 0) >= 3 and v['t10'] <= v0['t10'] / 2:
                    M.append(f"Los {CAT_NOM.get(c, c)} bajan en el top-10 de España: {v0['t10']} → {v['t10']}.")
        if h['catDest']:
            v = h['cats'][h['catDest']]
            B.insert(0, f"Categoría destacada: {CAT_NOM.get(h['catDest'], h['catDest'])} ({v['t10']} en el top-10 de España, {v['an3']} en el top-3 de Andalucía, {v['pod']} podios en campeonatos).")
        if h['dest']:
            x = h['dest'][0]
            B.insert(1, f"Nadador destacado: {x[1]} ({x[6]}º de España en {x[5]}{f', {x[10]} podios en campeonatos' if x[10] else ''}).")
        if h['mejor']:
            B.insert(0, 'La mejor temporada del club con estos datos.')
        h['bueno'], h['malo'] = B, M
        out.append(h)
    return out


def tiempos_dudosos(ruta=None):
    """tiempos_dudosos.json: marcas que la RFEN da por buenas pero que no cuadran. Cuentan en la ficha y en los rankings (con la
    etiqueta «Tiempo por confirmar»), pero no como récord del club. Para confirmar una, se borra de ese archivo."""
    ruta = ruta or os.path.join(BASE_DIR, 'tiempos_dudosos.json')
    return json.load(open(ruta, encoding='utf-8')) if os.path.exists(ruta) else []


DUDOSOS = {(str(x['pid']), x['prueba'], x['piscina'], x['cs']) for x in tiempos_dudosos()}


def es_dudosa(pid, ev, pool, cs):
    return (str(pid), ev, pool, cs) in DUDOSOS


def records_club(swimmers, hist):
    """Récords del club: las 10 mejores marcas (de nadadores distintos) hechas con el club por sexo, categoría de edad
    (edad federativa: año en que termina la temporada − año de nacimiento), prueba y piscina → [[pid, cs, fecha, nombre, año]].
    Temporadas cerradas desde la 13-14 en records_base.json.gz (también nadadores que ya no están) + marcas actuales."""
    import historial as H
    ruta = os.path.join(BASE_DIR, 'records_base.json.gz')
    top = defaultdict(dict)
    if os.path.exists(ruta):
        for k, L in H.cargar(ruta).items():
            for x in L:
                if not es_dudosa(x[0], *k.split('|')[2:], x[1]):
                    top[k][x[0]] = x
    by = {s['id']: s for s in swimmers}
    for (pid, ev), xs in hist.items():
        s = by.get(pid)
        if not s:
            continue
        for x in xs:
            d, cs, pool = x[0], x[1], x[2]
            if x[8] or pool not in ('25m', '50m') or es_dudosa(pid, ev, pool, cs):
                continue
            edad = int(d[:4]) + (1 if int(d[5:7]) >= 10 else 0) - s['y']   # edad federativa
            cat = H.EDAD_CAT.get(edad)
            if not cat:
                continue
            for grupo in (cat, f'E{edad}'):            # por categoría y por edad («E12» = 12 años)
                k = f"{s['g']}|{grupo}|{ev}|{pool}"
                if pid not in top[k] or cs < top[k][pid][1]:
                    top[k][pid] = [pid, cs, d, s['n'], s['y']]
    return {k: sorted(v.values(), key=lambda x: x[1])[:10] for k, v in top.items()}   # top-10: 3 a la vista y 10 al desplegar


def nombres_club():
    """{pid: nombre} de nadadores que pasaron por el club, sacados de las bases guardadas (récords y comparables).
    edades_base.json.gz solo guarda tiempos, así que de algunos antiguos nadadores no se sabe el nombre."""
    import historial as H
    n = {}
    ruta = os.path.join(BASE_DIR, 'records_base.json.gz')
    if os.path.exists(ruta):
        for v in H.cargar(ruta).values():
            for m in v:
                n.setdefault(str(m[0]), m[3])
    if os.path.exists(COMP_BASE):
        for pid, d in H.cargar(COMP_BASE).get('d', {}).items():
            n.setdefault(str(pid), ' '.join(str(d[0]).split()).title())
    return n


def puestos_club(swimmers, hist, base, nombres=None):
    """Puesto de cada prueba de cada nadador actual dentro del club: e['cl'] = {'hoy': [pos, n], 'hi': [pos, n, edad]}.
    25 y 50 m juntas, como en Relevos: cada marca se convierte a su equivalente en 50 m con la tabla de la RFEN
    (piscinas.py) y cuenta la mejor de cada nadador distinto (él incluido una sola vez), sea de la piscina que sea.
    hoy: nadadores actuales con mismo sexo y año. hi: marcas del club a su misma edad federativa (base cerrada de las dos
    piscinas + marcas actuales). pos = 1 + nº de otros nadadores con equivalente estrictamente mejor.
    Devuelve {'clh': {'g|E{edad}|prueba': [[pid, cs 50 m, cs real, piscina], …]}, 'cln': {pid: nombre}}: la lista
    histórica de cada clave usada (para el detalle) y el nombre de los que ya no están en el club, cuando se conoce."""
    by = {s['id']: s for s in swimmers}
    clh, cln, actuales = {}, {}, {str(s['id']) for s in swimmers}

    def a50(cs, pool, g, ev):
        return PI.pasar(cs, pool, '50m', g, ev)

    def mejor(dic, pid, cs, pool, g, ev):      # dic[pid] = (cs 50 m, cs real, piscina): se queda con el mejor equivalente
        c = a50(cs, pool, g, ev)
        if c is not None and (pid not in dic or c < dic[pid][0]):
            dic[pid] = (c, cs, pool)

    edad_de = lambda d, y: int(d[:4]) + (1 if int(d[5:7]) >= 10 else 0) - y
    hoy = defaultdict(dict)            # (g, y, ev) → {pid: (cs50, cs, piscina)}
    act = defaultdict(dict)            # (g, edad, ev) → {pid: (cs50, cs, piscina)} (marcas actuales, sin parciales)
    propia = {}                        # (pid, ev) → (cs50, cs, piscina, fecha) su mejor equivalente
    for s in swimmers:
        pid = str(s['id'])
        for e in s['ev']:
            m = marca_ranking(e)
            if m:
                mejor(hoy[(s['g'], s['y'], e['e'])], pid, m['cs'], m['pool'], s['g'], e['e'])
            for x in hist.get((s['id'], e['e']), []):
                if x[8] or len(x) > 9:      # ni parciales ni primeras postas de relevo
                    continue
                d, cs, pool = x[0], x[1], x[2]
                mejor(hoy[(s['g'], s['y'], e['e'])], pid, cs, pool, s['g'], e['e'])
                if not es_dudosa(pid, e['e'], pool, cs):       # por confirmar: no entra en las mejores marcas del club por edad
                    mejor(act[(s['g'], edad_de(d, s['y']), e['e'])], pid, cs, pool, s['g'], e['e'])
                c = a50(cs, pool, s['g'], e['e'])
                if c is not None and ((s['id'], e['e']) not in propia or c < propia[(s['id'], e['e'])][0]):
                    propia[(s['id'], e['e'])] = (c, cs, pool, d)

    def puesto(marcas, pid):
        return [1 + sum(1 for q, m in marcas.items() if q != pid and m[0] < marcas[pid][0]), len(marcas)]

    for s in swimmers:
        pid = str(s['id'])
        for e in s['ev']:
            cl = {}
            grupo = hoy[(s['g'], s['y'], e['e'])]
            if pid in grupo:
                cl['hoy'] = puesto(grupo, pid)
            m = propia.get((s['id'], e['e']))
            if m and not es_dudosa(pid, e['e'], m[2], m[1]):
                edad = edad_de(m[3], s['y'])
                marcas, nom_base = {}, {}
                for pool in ('25m', '50m'):
                    for q, cs, *resto in base.get(f"{s['g']}|E{edad}|{e['e']}|{pool}", []):   # [pid, cs] o [pid, cs, nombre]
                        if es_dudosa(q, e['e'], pool, cs):
                            continue
                        mejor(marcas, str(q), cs, pool, s['g'], e['e'])
                        if resto and resto[0]:
                            nom_base[str(q)] = resto[0]
                for q, x in act[(s['g'], edad, e['e'])].items():
                    if q not in marcas or x[0] < marcas[q][0]:
                        marcas[q] = x
                if pid in marcas:
                    cl['hi'] = puesto(marcas, pid) + [edad]
                    clh[f"{s['g']}|E{edad}|{e['e']}"] = sorted(([q, *x] for q, x in marcas.items()), key=lambda x: x[1])
                    nom = {**nom_base, **(nombres or {})}          # `nombres` manda; si falta, el guardado en la base
                    cln.update({q: nom[q] for q in marcas if q not in actuales and q in nom})
            if cl:
                e['cl'] = cl
    return {'clh': clh, 'cln': cln}


def escribir_historial(swimmers, rows_new, marcas, info):
    """historial.json (6 temporadas, análisis, ranking semanal y clasificación al Campeonato de Andalucía)
    y actualiza historico_ranking.json. Devuelve los mayores cambios de ranking de la semana para el correo."""
    import historial as H
    from datetime import timedelta
    club = {s['id']: (s['g'], s['y']) for s in swimmers}
    base = H.cargar(HIST_BASE) if os.path.exists(HIST_BASE) else {'temps': {}, 'coh': {}}
    temps, coh = dict(base['temps']), {t: v for t, v in base.get('coh', {}).items()}
    out27, niv27 = H.resumen_temporada(rows_new, club, cohorte=True)
    temps['2627'] = {str(k): v for k, v in out27.items()}
    coh['2627'] = {amb: {str(k): v for k, v in d.items()} for amb, d in niv27.items()}

    por_nad, analisis = {}, {}
    for s in swimmers:
        pid, amb = str(s['id']), f"{s['g']}|{s['y']}"
        tt = {t: temps[t][pid] for t in H.TEMPORADAS if pid in temps.get(t, {})}
        cohs = {t: coh[t].get(amb, {}) for t in coh}
        compis = {str(x['id']) for x in swimmers if x['g'] == s['g'] and x['y'] == s['y']}
        club_niv = {t: {p: v for p, v in d.items() if p in compis} for t, d in cohs.items()}
        por_nad[pid] = tt
        analisis[pid] = H.analisis(tt, pid, amb, cohs, club_niv)

    clasif = H.clasificacion_andalucia(marcas, info, club)

    # fotos del ranking: se añaden las semanas que falten y se rehace la semana en curso
    guardadas = H.cargar(HIST_RANK) if os.path.exists(HIST_RANK) else {}
    hoy = hoy_datos()
    actual = hoy - timedelta(days=(hoy.weekday() + 1) % 7)          # último domingo
    desde = (datetime.strptime(max(guardadas), '%Y-%m-%d').date() + timedelta(days=7)) if guardadas else date(2025, 10, 5)
    semanas = set(H.domingos(min(desde, actual), actual))
    if guardadas:          # la última semana guardada se recalcula solo como referencia para saber quién le adelantó
        semanas.add(datetime.strptime(max(guardadas), '%Y-%m-%d').date())
    semanas = sorted(semanas)
    fotos = H.fusionar_fotos(guardadas, H.fotos(marcas, info, club, semanas), sobrescribir={actual.isoformat()})
    import gzip
    with gzip.open(HIST_RANK, 'wt', 9, encoding='utf-8') as f:
        json.dump(fotos, f, ensure_ascii=False, separators=(',', ':'))

    # nadadores comparables: temporadas cerradas guardadas + 26-27 descargada
    if os.path.exists(COMP_BASE):
        cb = H.cargar(COMP_BASE)
        bolsa = set(cb['bolsa']) | set(club)
        ct, cd = H.resumen_comparables(rows_new, bolsa)
        tt = dict(cb['t'])
        tt['2627'] = {str(k): v for k, v in ct.items()}
        datos = dict(cb['d'])
        datos.update({str(k): v for k, v in cd.items()})
        por = {}
        for t, d in tt.items():
            for pid, evs in d.items():
                por.setdefault(pid, {})[t] = evs
        with open(COMP_OUT, 'w', encoding='utf-8') as f:
            json.dump({'d': datos, 't': por}, f, ensure_ascii=False, separators=(',', ':'))
        print(f'Comparar: {len(datos)} nadadores · {os.path.getsize(COMP_OUT) / 1e6:.1f} MB → {COMP_OUT}')

    out = {'fecha': hoy.strftime('%d/%m/%Y'), 'temps': por_nad, 'an': analisis, 'clasif': clasif}
    with open(HIST_OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    with open(RANK_OUT, 'w', encoding='utf-8') as f:
        json.dump(H.para_pagina(fotos, club), f, ensure_ascii=False, separators=(',', ':'))
    # ranking semanal entre toda la categoría (Júnior completa, etc.): archivo aparte; si falla, no afecta al resto
    try:
        grupos = {ck: yrs for ck, _, yrs in _CATS if ck in ('BEN', 'ALE', 'INF', 'JUN')}
        sem_cat = H.domingos(date(2025, 10, 5), actual)
        fcat, club_cat = H.fotos_categoria(marcas, info, club, sem_cat, grupos)
        pag = H.para_pagina(fcat, club_cat)
        pag['cat'] = 1
        with open(RANK_CAT_OUT, 'w', encoding='utf-8') as f:
            json.dump(pag, f, ensure_ascii=False, separators=(',', ':'))
        print(f'Ranking por categoría: {len(club_cat)} nadadores · {os.path.getsize(RANK_CAT_OUT) / 1e6:.1f} MB → {RANK_CAT_OUT}')
    except Exception as e:
        print('Aviso: no se pudo calcular el ranking por categoría:', repr(e))
    print(f'Historial: {sum(len(v) for v in por_nad.values())} temporadas-nadador · {len(fotos)} semanas de ranking · '
          f'{os.path.getsize(HIST_OUT) / 1e6:.1f} MB → {HIST_OUT}')

    sem = sorted(fotos)
    mov = []
    if len(sem) >= 2:
        a, b = fotos[sem[-2]]['p'], fotos[sem[-1]]['p']
        nombre = {str(s['id']): s['n'] for s in swimmers}
        for pid, evs in b.items():
            for ev, v in evs.items():
                antes = a.get(pid, {}).get(ev)
                if v[0] and antes and antes[0] and antes[0] != v[0]:
                    mov.append((antes[0] - v[0], nombre.get(pid, pid), ev, antes[0], v[0], int(pid), sem[-1]))
    mov.sort(key=lambda x: -abs(x[0]))
    return mov[:60]


def fmt_cs(cs):
    m, s, c = cs // 6000, cs % 6000 // 100, cs % 100
    return f'{m}:{s:02d},{c:02d}' if m else f'{s},{c:02d}'


def escribir_resumen(ruta, swimmers, rows_new, claves, movimientos=()):
    """Texto plano para el correo semanal."""
    hace8 = (hoy_datos().toordinal() - 8)
    L = ['Informe C.N. Axarquía · Temporada 26-27', '',
         'ENLACES',
         '  · Página de Benicio (la tuya, con Benicio fijo como estrella):',
         '    ' + url_sitio() + 'temporada.html',
         '  · Página del club para compartir con las familias (cada una elige a su nadador):',
         '    ' + url_sitio() + 'club.html',
         '  · Enviar un aviso a las familias (solo entrenadores: se entra con la cuenta de Google del cronómetro):',
         '    ' + url_sitio() + 'avisar.html', '',
         f'Marcas de la temporada 26-27 en la RFEN (todos los clubes): {len(rows_new):,}'.replace(',', '.')]
    nuevas, todas = [], 0
    for s in swimmers:
        for e in s['ev']:
            if e['ss'] != '26-27':
                continue
            todas += 1
            try:
                reciente = datetime.strptime(e['date'], '%Y-%m-%d').date().toordinal() >= hace8
            except ValueError:
                reciente = False
            if reciente:
                r = e['rk'].get('c') or e['rk'].get('y')
                if e.get('posta'):
                    nuevas.append(f"  · {s['n']} ({s['catl']}) — {e['e']}: {e['m'].lstrip('0:')} ({e['pool']}) · 1.ª posta del relevo {e['posta']}")
                    continue
                nuevas.append(f"  · {s['n']} ({s['catl']}) — {e['e']}: {e['m'].lstrip('0:')} ({e['pool']}) · "
                              f"{r['ma'][0]}º Málaga · {r['an'][0]}º Andalucía · {r['es'][0]}º España")
    L.append(f'Mejores marcas del club que ya son de la 26-27: {todas}')
    L += ['', 'NUEVAS MEJORES MARCAS DEL CLUB (últimos 8 días):']
    L += nuevas or ['  (ninguna esta semana)']
    if claves:
        ben = next(s for s in swimmers if s['benicio'])
        L += ['', f"BENICIO · pruebas clave Campeonato de Andalucía (nacidos en {ben['y']}, todas las piscinas):"]
        for ev in claves['events']:
            sc = ev['sc']['y']
            me = sc['es']['all']['me']
            if not me:
                ref = {r[0]: r[1] for r in sc['an']['all']['refs']}
                L.append(f"  · {ev['e']}: sin marca · 8º de Andalucía: {fmt_cs(ref[8]) if 8 in ref else '—'}")
                continue
            partes = []
            for lv, nom in (('ma', 'Málaga'), ('an', 'Andalucía'), ('es', 'España')):
                d = sc[lv]['all']
                partes.append(f"{d['mp']}º/{d['t']} {nom}")
            L.append(f"  · {ev['e']}: {fmt_cs(me)} · " + ' · '.join(partes))
    if movimientos:
        L += ['', 'CAMBIOS EN EL RANKING DE ESPAÑA ESTA SEMANA (temporada, entre los de su año):']
        L += [f"  · {n} — {ev}: {a}º → {b}º ({'▲' if d > 0 else '▼'}{abs(d)})" for d, n, ev, a, b, *_ in movimientos[:12]]
    with open(ruta, 'w', encoding='utf-8') as f:
        f.write('\n'.join(L) + '\n')
    print('→', HTML_OUT)


if __name__ == '__main__':
    main()
