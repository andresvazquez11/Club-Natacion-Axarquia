"""Avisos en el móvil durante las competiciones (lo lanza .github/workflows/directo-fan.yml tras leer la FAN).

Mira directo.json (series y resultados de las competiciones EN CURSO) y decide qué avisar a las familias:
  - «antes»   : faltan 3 series o menos para que nade un nadador del club («Benicio nada pronto») y «sale ahora».
  - «res»     : el resultado de cada prueba en cuanto se publica.
  - «resumen» : cuando el nadador ha terminado todas sus pruebas de esa competición.
  - «semana»  : el lunes de la semana de una competición: «Esta semana hay competición: nombre · fechas · lugar» (a las categorías a las que va).
                y la víspera (entre las 17 y las 20 h): «Mañana hay competición: hora · lugar» (un solo recordatorio por competición; mismo interruptor).
  - Los avisos de resultado dicen además «¡mejor marca personal!» (y cuánto) cuando el tiempo mejora la mejor marca anterior en esa piscina.
  - «series»  : cuando la FAN publica las series y los horarios (suelen salir el jueves): sus pruebas, día, hora, serie y calle.
Cada aviso se manda una sola vez (avisos_estado.json guarda lo ya enviado) y solo a los móviles que siguen a ese nadador y quieren ese tipo
(lo decide el intermediario: directo-proxy/worker.js → ?push=enviar). Fuera de las competiciones en curso no se avisa nada.
Las horas de la FAN son aproximadas, así que «faltan N series» se calcula con las series ya nadadas, no con la hora.

Uso: python pipeline/avisos.py [--directo directo.json] [--estado avisos_estado.json] [--simular]
Necesita la variable AVISOS_CLAVE (la misma que el secreto del Worker). Sin ella no envía nada: solo enseña lo que enviaría."""
import argparse, copy, json, os, re, sys, urllib.request
from datetime import date, datetime, timedelta

PROXY = 'https://cna-directo.andrescovidelpi.workers.dev'
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 CNA-avisos'
ESTADOS = {'DSQ': 'descalificado', 'DNS': 'no presentado', 'DNF': 'no terminó', 'SICK': 'baja', 'WDR': 'retirado', 'EXH': 'exhibición'}
DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
HORAS_AVISO = range(9, 21)     # los avisos de la semana y de las series solo se mandan de día (hora de Madrid)
DIAS_SERIES = 14               # las series se avisan en cuanto la FAN las publica, si la competición empieza en 14 días o menos (y también el mismo día si salen tarde)
CATEGORIAS = [('PRE', r'prebenjam'), ('BEN', r'benjam'), ('ALE', r'alev'), ('INF', r'infantil'), ('JUN', r'j[uú]nior')]
CERCA = 3            # se avisa cuando faltan CERCA series o menos (margen: el proceso tarda unos minutos en leer la FAN)


def fmt(cs):
    m, r = divmod(int(cs), 6000)
    s, c = divmod(r, 100)
    return f'{m}:{s:02d},{c:02d}' if m else f'{s},{c:02d}'      # con coma, como toda la web (tiempos.js)


def nombre_corto(n):
    return (str(n or '').split() or ['Tu nadador'])[0].capitalize()


def segs(cs):
    return f'{abs(cs) / 100:.2f}'.replace('.', ',')


def piscina_de(c):
    return '50m' if '50' in str((c.get('lenex') or {}).get('piscina') or '') else '25m'


def mejor_previa(hist, rf, prueba, pool, antes_de):
    """Mejor marca (centésimas) de un nadador en una prueba y piscina ANTES de la fecha dada, según historial.json (mejor por temporada y piscina). None si no hay."""
    mejores = []
    for temp in ((hist or {}).get(str(rf)) or {}).values():
        e = (temp.get('ev') or {}).get(prueba)
        if not e or str(e.get('date') or '9999') >= antes_de:
            continue
        v = (e.get('pl') or {}).get(pool)
        if v:
            mejores.append(v)
    return min(mejores) if mejores else None


def hecho(f):
    return bool(f.get('t') or f.get('estado'))


def mejora_pb(hist, c, p, f):
    """Centésimas que mejora su mejor marca anterior (en esa piscina), o None. Prudente: sin marca anterior en historial.json no se afirma nada;
    y si el tiempo de inscripción (que la federación toma de su mejor marca) es más rápido, tampoco."""
    if not f.get('t') or f.get('estado') or not hist:
        return None
    previa = mejor_previa(hist, f.get('rfen'), p.get('nombre'), piscina_de(c), c.get('desde') or '9999')
    if not previa or f['t'] >= previa or (f.get('ins') and f['t'] >= f['ins']):
        return None
    return previa - f['t']


def norm_nombre(n):
    import unicodedata
    t = unicodedata.normalize('NFD', str(n or '')).encode('ascii', 'ignore').decode().lower()
    return ' '.join(re.sub(r'[^a-z ]', ' ', t).split())


def es_final(p):
    return 'final' in (p.get('categoria') or '').lower()


def cats_por_nac(pruebas):
    """{(sexo, año de nacimiento): categoría} sacado de las filas que SÍ traen categoría (las eliminatorias). Las finales no la traen: cada año de nacimiento
    pertenece siempre a una sola categoría (Infantil, Júnior…), así que se deduce de ahí."""
    m = {}
    for q in pruebas or []:
        for y in q.get('filas', []):
            if y.get('cat') and y.get('nac'):
                m.setdefault((q.get('sexo'), y['nac']), y['cat'])
    return m


def cat_final(p, f, mapa):
    return f.get('cat') or mapa.get((p.get('sexo'), f.get('nac'))) or ''


def letra_final(p, f, mapa=None):
    """Final A / Final B: en cada categoría (Infantil, Júnior) de la final, la última serie (la más rápida) es la A y las anteriores la B. '' si la categoría solo tiene una serie.
    La categoría de cada nadador sale de su año de nacimiento si la final no la trae (antes se juntaban Infantil y Júnior y salían A/B equivocadas)."""
    mapa = mapa or {}
    cat = cat_final(p, f, mapa)
    series = sorted({y.get('serie') for y in p.get('filas', []) if cat_final(p, y, mapa) == cat and y.get('serie') is not None})
    if len(series) < 2 or f.get('serie') is None:
        return ''
    return 'A' if f['serie'] == series[-1] else 'B'


def destino_final(pruebas, p, f):
    """Tras una eliminatoria: {'pasa': bool, 'letra': 'A'|'B'|'', 'prov': bool} o None si aún no se sabe. Con la lista de la final ya publicada manda ella;
    si aún no (la FAN la carga más tarde), se deduce del puesto en la eliminatoria ya terminada (provisional: 10 por categoría con 2 series, 20 con 4)."""
    if es_final(p) or not f.get('t') or f.get('estado'):
        return None
    mismas = [q for q in pruebas if q is not p and es_final(q) and q.get('nombre') == p.get('nombre') and q.get('sexo') == p.get('sexo') and (q.get('fecha') or '') >= (p.get('fecha') or '')]
    q = next((q for q in mismas if any(y.get('serie') is not None for y in q.get('filas', []))), None)
    if q:
        g = next((y for y in q['filas'] if norm_nombre(y.get('n')) == norm_nombre(f.get('n')) and y.get('nac') == f.get('nac')), None)
        return {'pasa': True, 'letra': letra_final(q, g, cats_por_nac(pruebas)), 'prov': False} if g else {'pasa': False, 'letra': '', 'prov': False}
    hueco = next((q for q in mismas if not q.get('filas') and q.get('hn')), None)
    if hueco and f.get('puesto') and all(y.get('t') or y.get('estado') for y in p.get('filas', [])) and not p.get('prov'):
        # el puesto que cuenta es el de su categoría (el de la lista es el general): se cuenta quién la ganó con mejor tiempo
        pos = 1 + sum(1 for y in p['filas'] if y.get('t') and not y.get('estado') and (y.get('cat') or '') == (f.get('cat') or '') and y['t'] < f['t'])
        if pos > hueco['hn'] * 5:
            return {'pasa': False, 'letra': '', 'prov': True}
        return {'pasa': True, 'letra': ('A' if pos <= 10 else 'B') if hueco['hn'] >= 4 else '', 'prov': True}
    return None


def pases_a_final(pares, pruebas):
    """(a, b, sin letra, sin plaza) de los nadadores del club en las eliminatorias de `pares` [(prueba, fila)] cuya final ya está publicada; una vez por nadador y prueba."""
    vistos = {}
    for p, f in pares:
        d = destino_final(pruebas, p, f)
        if d:
            vistos[(f.get('rfen'), p.get('nombre'), p.get('sexo'))] = d
    v = list(vistos.values())
    return (sum(1 for d in v if d['pasa'] and d['letra'] == 'A'), sum(1 for d in v if d['pasa'] and d['letra'] == 'B'),
            sum(1 for d in v if d['pasa'] and not d['letra']), sum(1 for d in v if not d['pasa']))


def texto_pases(a, b, n, no):
    if not (a or b or n or no):
        return ''
    pasan = a + b + n
    partes = ([f'{a} Final A'] if a else []) + ([f'{b} Final B'] if b else []) + ([f'{n} en final única (sin A ni B)'] if n and (a or b) else [])
    t = f"{pasan} pase{'' if pasan == 1 else 's'} a final" + (f" ({', '.join(partes)})" if partes else '')
    return t + (f', {no} sin plaza' if no else '')


def es_relevo(p):
    return bool(re.search(r'\dx\d|x\s*\d', p.get('nombre') or '', re.I))


def es_oficial(p, pruebas):
    """El podio de una prueba con final es el de la final; en una eliminatoria con final detrás, el puesto no cuenta."""
    if 'final' in (p.get('categoria') or '').lower():
        return True
    return not any(q.get('nombre') == p.get('nombre') and q.get('sexo') == p.get('sexo') and 'final' in (q.get('categoria') or '').lower() for q in pruebas)


def es_nuestro(f):
    return str(f.get('rfen') or '').isdigit()


def series_pendientes(p):
    """Números de serie con algún nadador sin tiempo ni estado (las series se nadan en orden)."""
    return sorted({f['serie'] for f in p.get('filas', []) if f.get('serie') and not hecho(f)})


def minutos(p):
    m = re.match(r'(\d{1,2}):(\d{2})$', str(p.get('hora') or ''))
    return int(m[1]) * 60 + int(m[2]) if m else None


def delante_de(ps, grupos, hora):
    """Series que quedan de las sesiones anteriores del mismo día (la mañana, para quien nada por la tarde). Con menos de 30 min entre la última prueba de una
    y la primera de otra son grupos en paralelo (FAN 1 y FAN 2) y no se suman. Si esta sesión ya ha empezado, o ya es su hora, lo que falte de la anterior es
    un resultado sin publicar: no cuenta."""
    ini = minutos(ps[0])
    if ini is None or hora >= ini // 60 or any(f.get('t') for p in ps for f in p.get('filas', [])):
        return 0
    n = 0
    for otra in grupos:
        fin = minutos(otra[-1])
        if otra is ps or fin is None or ini - fin < 30 or otra[0].get('fecha') != ps[0].get('fecha'):
            continue
        ult = max((i for i, p in enumerate(otra) if any(f.get('t') for f in p.get('filas', []))), default=0)      # las pruebas ya pasadas no cuentan
        n += sum(len(series_pendientes(p)) for p in otra[ult:])
    return n


def n_series(p):
    return len({f['serie'] for f in p.get('filas', []) if f.get('serie')})


def cats_de(titulo):
    """Categorías a las que va una competición según su nombre (como en la web); vacío = todas. «Absoluto» incluye infantil y júnior."""
    t = str(titulo or '').lower()
    cs = [k for k, rx in CATEGORIAS if re.search(rx, t)]
    if 'absolut' in t:
        cs += [k for k in ('ABS', 'JUN', 'INF') if k not in cs]
    if not cs and ('clubes' in t and 'andaluc' in t or 'campeonato fan' in t):      # clubes y Campeonatos FAN (P50/P25): de infantil en adelante
        cs = ['INF', 'JUN', 'ABS']
    return cs


def fechas_txt(desde, hasta):
    d, h = date.fromisoformat(desde), date.fromisoformat(hasta or desde)
    return f'{DIAS[d.weekday()]} {d.day}/{d.month}' if d == h else f'del {d.day}/{d.month} al {h.day}/{h.month}'


def calcular(directo, estado, hoy, hora=12, hist=None):
    """→ (mensajes, estado nuevo). mensajes = [{tipo, ids, titulo, cuerpo, url, tag}]. Solo competiciones en curso hoy."""
    nuevo = copy.deepcopy(estado or {})
    nuevo.setdefault('enviados', [])
    nuevo.setdefault('comps', {})
    ya = set(nuevo['enviados'])
    msgs = []

    def anotar(clave):
        if clave not in ya:
            ya.add(clave)
            nuevo['enviados'].append(clave)

    def marcar(clave, silencioso, m):
        if clave in ya:
            return
        ya.add(clave)
        nuevo['enviados'].append(clave)
        if not silencioso:
            msgs.append(m)

    hoy_d = date.fromisoformat(hoy)

    pb_de = lambda c, p, f: mejora_pb(hist, c, p, f)

    def series_de(c, solo_pendientes):
        """{licencia: [(fecha, hora, num, prueba, fila)]} de los nadadores del club que salen en las series de la competición."""
        personales = {}
        for p in (c.get('lenex') or {}).get('pruebas', []):
            for f in p.get('filas', []):
                if es_nuestro(f) and f.get('serie') is not None and not (solo_pendientes and hecho(f)):
                    personales.setdefault(str(f['rfen']), []).append((p.get('fecha') or '', p.get('hora') or '', p.get('num') or 0, p, f))
        return personales

    def aviso_series(cid, rf, items):
        items.sort(key=lambda x: x[:3])

        def uno(x):
            d = date.fromisoformat(x[0]) if x[0] else None
            return f"{DIAS[d.weekday()][:3] + ' ' if d else ''}{x[1]} {x[3]['nombre']} (serie {x[4]['serie']}, calle {x[4].get('calle')})".replace('  ', ' ')
        resto = len(items) - 3
        cuerpo = '; '.join(uno(x) for x in items[:3]) + (f' y {resto} más' if resto > 0 else '') + '.'
        marcar(f'sr|{cid}|{rf}', False, {'tipo': 'series', 'ids': [rf], 'titulo': f"{nombre_corto(items[0][4].get('n'))}: series y horarios", 'cuerpo': cuerpo,
               'url': f'club.html#directo?c={cid}&n={rf}', 'tag': f'ser{cid}{rf}'})

    for c in directo.get('competiciones', []):
        if c.get('estado') != 'proxima' or hora not in HORAS_AVISO or not c.get('desde'):
            continue
        cid, desde = c['id'], date.fromisoformat(c['desde'])
        if desde <= hoy_d:
            continue
        cats = cats_de(c.get('titulo'))
        lugar = c.get('lugar') or (c.get('lenex') or {}).get('lugar') or ''
        url = f'club.html#directo?c={cid}' if c.get('lenex') else 'club.html#directo?t=proximas'
        # «esta semana»: el lunes (o la primera pasada de esa semana) de la semana en que empieza
        if desde - timedelta(days=desde.weekday()) == hoy_d - timedelta(days=hoy_d.weekday()):
            marcar(f'w|{cid}', False, {'tipo': 'semana', 'cats': cats, 'titulo': 'Esta semana hay competición', 'url': url, 'tag': f'sem{cid}',
                   'cuerpo': f"{c.get('titulo')} · {fechas_txt(c['desde'], c.get('hasta'))}" + (f' · {lugar}' if lugar else '') + '.'})
        # la víspera (de 17 a 20 h): un solo recordatorio, con la hora de comienzo y el lugar
        if (desde - hoy_d).days == 1 and hora in range(17, 21):
            ini = c.get('inicio') or ''
            cuando = f"mañana a las {ini[11:16]}" if len(ini) >= 16 else 'mañana'
            marcar(f'v|{cid}', False, {'tipo': 'semana', 'cats': cats, 'titulo': 'Mañana hay competición', 'url': url, 'tag': f'vis{cid}',
                   'cuerpo': f"{c.get('titulo')} · {cuando}" + (f' · {lugar}' if lugar else '') + '. Toca para ver cómo llegar y las series.'})
        # series y horarios publicados: personal para cada nadador del club que sale en las series; general si hay documento pero no salen
        if (desde - hoy_d).days <= DIAS_SERIES:
            personales = series_de(c, False)
            for rf, items in personales.items():
                aviso_series(cid, rf, items)
            if not personales and any(re.search(r'serie|horario', d.get('t', ''), re.I) for d in c.get('docs', [])):
                marcar(f'sg|{cid}', False, {'tipo': 'series', 'cats': cats, 'titulo': 'Ya están las series y horarios', 'cuerpo': f"{c.get('titulo')} · {fechas_txt(c['desde'], c.get('hasta'))}. Toca para verlos.",
                       'url': url, 'tag': f'serg{cid}'})

    for c in directo.get('competiciones', []):
        L = c.get('lenex')
        if c.get('estado') != 'en_curso' or not L or not L.get('pruebas'):
            continue
        cid = c['id']
        if hora in HORAS_AVISO and not any(hecho(f) for p in L['pruebas'] for f in p.get('filas', [])):     # series publicadas tarde: se avisan si aún no ha empezado a nadarse nada
            for rf, items in series_de(c, True).items():
                aviso_series(cid, rf, items)       # si ya se avisaron antes (clave sr|…) no se repite
        primera = str(cid) not in nuevo['comps']      # primera vez que se ve: lo ya nadado se anota sin avisar
        nuevo['comps'].setdefault(str(cid), hoy)
        grupos = {}
        for p in L['pruebas']:
            grupos.setdefault(p.get('sesion') or '', []).append(p)
        por_nadador = {}
        for ps in grupos.values():
            ps.sort(key=lambda p: (p.get('fecha') or '', p.get('hora') or '', p.get('num') or 0))
        for ps in grupos.values():
            delante = delante_de(ps, grupos.values(), hora)      # series que faltan por nadar antes: las de la sesión anterior y las pruebas anteriores del mismo grupo
            for p in ps:
                pend = series_pendientes(p)
                for f in p.get('filas', []):
                    if not es_nuestro(f):
                        continue
                    rf = str(f['rfen']); nom = nombre_corto(f.get('n')); pid = p.get('id') or p.get('num')
                    por_nadador.setdefault(rf, []).append((p, f))
                    url = f'club.html#directo?c={cid}&n={rf}'
                    base = f'{cid}|{pid}|{rf}'
                    if hecho(f):
                        validos = [x for x in p['filas'] if x.get('t') and not x.get('estado') and (not f.get('cat') or x.get('cat') == f.get('cat'))]
                        if f.get('estado'):
                            cuerpo = f"{p['nombre']}: {ESTADOS.get(f['estado'], f['estado'].lower())}."
                        else:
                            mejora = pb_de(c, p, f)
                            # puesto en su serie y en el total de la prueba (todos los nadadores por tiempo; provisional mientras queden series por nadar)
                            con_t = [x for x in p['filas'] if x.get('t') and not x.get('estado')]
                            en_serie = [x for x in con_t if f.get('serie') and x.get('serie') == f.get('serie')]
                            k, r = 1 + sum(1 for x in en_serie if x['t'] < f['t']), 1 + sum(1 for x in con_t if x['t'] < f['t'])
                            cuerpo = f"{p['nombre']}: {fmt(f['t'])}" + (f' · {k}º de {len(en_serie)} en su serie' if f.get('serie') and len(en_serie) > 1 else '') \
                                + f" · {r}º de {len(con_t)} en el total de la prueba" + (f" (provisional: {'falta 1 serie' if len(pend) == 1 else f'faltan {len(pend)} series'})" if pend else '') \
                                + (f' · ¡mejor marca personal! (−{segs(mejora)} s)' if mejora else '') + '.'
                        marcar('r|' + base, primera, {'tipo': 'res', 'ids': [rf], 'titulo': f'Resultado de {nom}', 'cuerpo': cuerpo, 'url': url, 'tag': 'res' + base})
                    elif f.get('serie') and (p.get('fecha') or hoy) == hoy:      # las de otro día no se avisan hoy
                        antes = delante + len([s for s in pend if s < f['serie']])
                        total = n_series(p)
                        donde = f"{p['nombre']} · serie {f['serie']}{' de ' + str(total) if total else ''}, calle {f.get('calle')}"
                        if antes <= 0:       # le toca: «sale ahora» (y ya no hace falta el «nada pronto»)
                            anotar('p|' + base)
                            marcar('a|' + base, False, {'tipo': 'antes', 'ids': [rf], 'titulo': f'{nom} sale ahora', 'cuerpo': f'{donde}. ¡Mucha suerte!', 'url': url, 'tag': 'ant' + base})
                        elif antes <= CERCA:
                            marcar('p|' + base, False, {'tipo': 'antes', 'ids': [rf], 'titulo': f'{nom} nada pronto', 'cuerpo': f"{donde}. Faltan {antes} serie{'' if antes == 1 else 's'}.", 'url': url, 'tag': 'ant' + base})
                delante += len(pend)
        # serie terminada: aviso solo para quien pidió esa serie (el intermediario lo reparte por «sr»); se abre la tarjeta-foto de la serie
        for p in L['pruebas']:
            pid = p.get('id') or p.get('num')
            for n in sorted({f['serie'] for f in p.get('filas', []) if f.get('serie')}):
                fs = [f for f in p['filas'] if f.get('serie') == n]
                if fs and all(hecho(f) for f in fs):
                    marcar(f'sf|{cid}|{pid}|{n}', primera, {'tipo': 'res', 'sr': [f'{cid}|{pid}|{n}'], 'titulo': f"Serie {n} terminada · {p['nombre']}",
                           'cuerpo': serie_texto(p, n), 'url': f'club.html#directo?c={cid}&tarjeta=s:{pid}:{n}', 'tag': f'serie{cid}{pid}{n}'})
        # jornada terminada (todas las pruebas de ese día con resultado): resumen del club con tarjeta-foto
        for fecha in sorted({p.get('fecha') for p in L['pruebas'] if p.get('fecha')}):
            dia = [p for p in L['pruebas'] if p.get('fecha') == fecha and p.get('filas')]
            nuestros = [(p, f) for p in dia for f in p['filas'] if es_nuestro(f) and hecho(f)]
            rels = [(p, f) for p in dia if es_relevo(p) for f in p['filas'] if f.get('rfen') == 'club' and f.get('t') and not f.get('estado')]
            completa = all(len({f.get('serie') for f in p['filas'] if f.get('serie')}) >= (p.get('hn') or 0) for p in dia)      # una final con series aún sin publicar no está terminada
            if dia and (nuestros or rels) and completa and all(hecho(f) for p in dia for f in p['filas']):
                marcar(f'j|{cid}|{fecha}', primera, {'tipo': 'resumen', 'cats': cats_de(c.get('titulo')), 'titulo': f"Jornada terminada · resumen del club ({fecha[8:]}/{fecha[5:7]})",
                       'cuerpo': jornada_texto(nuestros, lambda p, f: pb_de(c, p, f), L['pruebas'], rels), 'url': f'club.html#directo?c={cid}&tarjeta=j:{fecha}', 'tag': f'jor{cid}{fecha}'})
        for rf, pares in por_nadador.items():
            if pares and all(hecho(f) for _, f in pares):
                nom = nombre_corto(pares[0][1].get('n'))
                marcar(f'f|{cid}|{rf}', primera, {'tipo': 'resumen', 'ids': [rf], 'titulo': f'{nom} ha terminado: resumen de la jornada',
                       'cuerpo': resumen_texto(pares, lambda p, f: pb_de(c, p, f)), 'url': f'club.html#nadador/{rf}/resultados', 'tag': f'fin{cid}{rf}'})
    # no se acumula para siempre: se olvidan las competiciones de hace más de 10 días
    for k in [k for k, v in nuevo['comps'].items() if (date.fromisoformat(hoy) - date.fromisoformat(v)).days > 10]:
        del nuevo['comps'][k]
        nuevo['enviados'] = [e for e in nuevo['enviados'] if e.split('|')[1] != k]
    # las claves de «esta semana» y de series de competiciones que ya no salen en directo.json se olvidan
    actuales = {str(c['id']) for c in directo.get('competiciones', [])}
    if actuales:
        nuevo['enviados'] = [e for e in nuevo['enviados'] if e.split('|')[1] in actuales]
    return msgs, nuevo


def serie_texto(p, n):
    """Aviso de serie terminada: los tres primeros de la serie y, si no están entre ellos, los del club."""
    fs = sorted([f for f in p['filas'] if f.get('serie') == n and f.get('t') and not f.get('estado')], key=lambda f: f['t'])
    top = [f"{i + 1}º {nombre_corto(f.get('n'))} {fmt(f['t'])}" for i, f in enumerate(fs[:3])]
    club = [f"{nombre_corto(f.get('n'))} {fs.index(f) + 1}º {fmt(f['t'])}" for f in fs[3:] if es_nuestro(f)]
    return ('; '.join(top) + ('. Club: ' + '; '.join(club) if club else '') + '.' if top else 'Sin tiempos.') + ' Toca para ver la foto.'


def jornada_texto(nuestros, pb=None, pruebas=(), relevos=()):
    """Aviso de fin de jornada: nadadores, carreras, mejores marcas y podios del club (sin repetir carreras; en pruebas con final, el podio es el de la final)."""
    vistos, ok = set(), []
    for p, f in nuestros:
        k = (f.get('rfen'), p.get('nombre'), p.get('sexo'), f.get('t'))
        if f.get('t') and not f.get('estado') and k not in vistos:
            vistos.add(k); ok.append((p, f))

    oficial = lambda p: es_oficial(p, pruebas)
    nad, pbs = len({f['rfen'] for _, f in ok}), len({(f['rfen'], p.get('nombre')) for p, f in ok if pb and pb(p, f)})      # una marca por nadador y prueba
    pod = sum(1 for p, f in ok if f.get('puesto') and f['puesto'] <= 3 and oficial(p)) + sum(1 for _, f in relevos if f.get('puesto') and f['puesto'] <= 3)
    return f"{nad} nadador{'' if nad == 1 else 'es'} · {len(ok)} carrera{'' if len(ok) == 1 else 's'}" + (f' · {pbs} mejor{"" if pbs == 1 else "es"} marca{"" if pbs == 1 else "s"}' if pbs else '') \
        + (f' · {pod} podio{"" if pod == 1 else "s"}' if pod else '') + (f' · {len(relevos)} relevo{"" if len(relevos) == 1 else "s"}' if relevos else '') \
        + ((lambda t: f' · {t}' if t else '')(texto_pases(*pases_a_final(ok, pruebas)))) + '. Toca para ver la foto del resumen.'


def resumen_texto(pares, pb=None):
    """Resumen pequeño para el aviso: cada prueba con su tiempo y su puesto («100 Braza 1:48.14 (28º de 34)»); hasta 4 pruebas."""
    def una(p, f):
        if f.get('estado'):
            return f"{p['nombre']} {ESTADOS.get(f['estado'], f['estado'].lower())}"
        validos = [x for x in p['filas'] if x.get('t') and not x.get('estado') and (not f.get('cat') or x.get('cat') == f.get('cat'))]
        pos = f" ({f['puesto']}º de {len(validos)})" if f.get('puesto') and len(validos) >= f['puesto'] else ''
        return f"{p['nombre']} {fmt(f['t'])}{pos}" + (' ★' if pb and pb(p, f) else '')
    lista = sorted(pares, key=lambda x: (x[0].get('fecha') or '', x[0].get('hora') or '', x[0].get('num') or 0))
    resto = len(lista) - 4
    nb = sum(1 for p, f in lista if pb and pb(p, f))
    return '; '.join(una(p, f) for p, f in lista[:4]) + (f' y {resto} más' if resto > 0 else '') + '.' + (f" ★ = mejor marca personal ({nb})." if nb else '') + ' Toca para ver el resumen completo.'


def con_otros_numeros(mensajes):
    """Quien se apuntó con otro número de la RFEN del mismo nadador (identidades.json) también recibe el aviso."""
    import identidad
    otros = {}
    for a, b in identidad.MISMO.items():
        otros.setdefault(str(b), []).append(str(a))
    return [dict(m, ids=list(m['ids']) + [o for i in m['ids'] for o in otros.get(str(i), [])]) if m.get('ids') else m for m in mensajes]


def enviar(mensajes, clave):
    mensajes = con_otros_numeros(mensajes)
    for i in range(0, len(mensajes), 50):
        r = urllib.request.Request(PROXY + '/?push=enviar', data=json.dumps({'mensajes': mensajes[i:i + 50]}).encode(), method='POST',
                                   headers={'Content-Type': 'application/json', 'X-Clave-Avisos': clave, 'User-Agent': UA})
        with urllib.request.urlopen(r, timeout=60) as x:
            print('Avisos enviados:', x.read().decode())


def main():
    ap = argparse.ArgumentParser()
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--directo', default=os.path.join(raiz, 'directo.json'))
    ap.add_argument('--estado', default=os.path.join(raiz, 'avisos_estado.json'))
    a = ap.parse_args()
    directo = json.load(open(a.directo, encoding='utf-8'))
    estado = json.load(open(a.estado, encoding='utf-8')) if os.path.exists(a.estado) else {}
    try:
        hist = json.load(open(os.path.join(os.path.dirname(a.directo), 'historial.json'), encoding='utf-8')).get('temps')
    except (OSError, ValueError):
        hist = None      # sin historial no se dice «mejor marca»: lo demás sigue igual
    msgs, nuevo = calcular(directo, estado, date.today().isoformat(), datetime.now().hour, hist)
    for m in msgs:
        print(f"· [{m['tipo']}] {m['titulo']}: {m['cuerpo']}")
    clave = os.environ.get('AVISOS_CLAVE')
    if not clave:
        print(f'Sin AVISOS_CLAVE: no se envía nada ({len(msgs)} aviso(s) pendientes).', file=sys.stderr)
        return
    if msgs:
        enviar(msgs, clave)
    if nuevo != estado:
        with open(a.estado, 'w', encoding='utf-8') as f:
            json.dump(nuevo, f, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
