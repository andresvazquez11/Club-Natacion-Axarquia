"""Avisos en el móvil durante las competiciones (lo lanza .github/workflows/directo-fan.yml tras leer la FAN).

Mira directo.json (series y resultados de las competiciones EN CURSO) y decide qué avisar a las familias:
  - «antes»   : faltan 3 series o menos para que nade un nadador del club («Benicio nada pronto») y «sale ahora».
  - «res»     : el resultado de cada prueba en cuanto se publica.
  - «resumen» : cuando el nadador ha terminado todas sus pruebas de esa competición.
  - «semana»  : el lunes de la semana de una competición: «Esta semana hay competición: nombre · fechas · lugar» (a las categorías a las que va).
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
    return f'{m}:{s:02d}.{c:02d}' if m else f'{s}.{c:02d}'


def nombre_corto(n):
    return (str(n or '').split() or ['Tu nadador'])[0].capitalize()


def hecho(f):
    return bool(f.get('t') or f.get('estado'))


def es_nuestro(f):
    return str(f.get('rfen') or '').isdigit()


def series_pendientes(p):
    """Números de serie con algún nadador sin tiempo ni estado (las series se nadan en orden)."""
    return sorted({f['serie'] for f in p.get('filas', []) if f.get('serie') and not hecho(f)})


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


def calcular(directo, estado, hoy, hora=12):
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
            delante = 0                                  # series que faltan por nadar en las pruebas anteriores del mismo grupo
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
                            cuerpo = f"{p['nombre']}: {fmt(f['t'])}" + (f" · {f['puesto']}º de {len(validos)} en la clasificación" if f.get('puesto') and len(validos) >= f['puesto'] else '') + '.'
                        marcar('r|' + base, primera, {'tipo': 'res', 'ids': [rf], 'titulo': f'Resultado de {nom}', 'cuerpo': cuerpo, 'url': url, 'tag': 'res' + base})
                    elif f.get('serie'):
                        antes = delante + len([s for s in pend if s < f['serie']])
                        total = n_series(p)
                        donde = f"{p['nombre']} · serie {f['serie']}{' de ' + str(total) if total else ''}, calle {f.get('calle')}"
                        if antes <= 0:       # le toca: «sale ahora» (y ya no hace falta el «nada pronto»)
                            anotar('p|' + base)
                            marcar('a|' + base, False, {'tipo': 'antes', 'ids': [rf], 'titulo': f'{nom} sale ahora', 'cuerpo': f'{donde}. ¡Mucha suerte!', 'url': url, 'tag': 'ant' + base})
                        elif antes <= CERCA:
                            marcar('p|' + base, False, {'tipo': 'antes', 'ids': [rf], 'titulo': f'{nom} nada pronto', 'cuerpo': f"{donde}. Faltan {antes} serie{'' if antes == 1 else 's'}.", 'url': url, 'tag': 'ant' + base})
                delante += len(pend)
        for rf, pares in por_nadador.items():
            if pares and all(hecho(f) for _, f in pares):
                nom = nombre_corto(pares[0][1].get('n'))
                marcar(f'f|{cid}|{rf}', primera, {'tipo': 'resumen', 'ids': [rf], 'titulo': f'{nom} ha terminado: resumen de la jornada',
                       'cuerpo': resumen_texto(pares), 'url': f'club.html#nadador/{rf}/resultados', 'tag': f'fin{cid}{rf}'})
    # no se acumula para siempre: se olvidan las competiciones de hace más de 10 días
    for k in [k for k, v in nuevo['comps'].items() if (date.fromisoformat(hoy) - date.fromisoformat(v)).days > 10]:
        del nuevo['comps'][k]
        nuevo['enviados'] = [e for e in nuevo['enviados'] if e.split('|')[1] != k]
    # las claves de «esta semana» y de series de competiciones que ya no salen en directo.json se olvidan
    actuales = {str(c['id']) for c in directo.get('competiciones', [])}
    if actuales:
        nuevo['enviados'] = [e for e in nuevo['enviados'] if e.split('|')[1] in actuales]
    return msgs, nuevo


def resumen_texto(pares):
    """Resumen pequeño para el aviso: cada prueba con su tiempo y su puesto («100 Braza 1:48.14 (28º de 34)»); hasta 4 pruebas."""
    def una(p, f):
        if f.get('estado'):
            return f"{p['nombre']} {ESTADOS.get(f['estado'], f['estado'].lower())}"
        validos = [x for x in p['filas'] if x.get('t') and not x.get('estado') and (not f.get('cat') or x.get('cat') == f.get('cat'))]
        pos = f" ({f['puesto']}º de {len(validos)})" if f.get('puesto') and len(validos) >= f['puesto'] else ''
        return f"{p['nombre']} {fmt(f['t'])}{pos}"
    lista = sorted(pares, key=lambda x: (x[0].get('fecha') or '', x[0].get('hora') or '', x[0].get('num') or 0))
    resto = len(lista) - 4
    return '; '.join(una(p, f) for p, f in lista[:4]) + (f' y {resto} más' if resto > 0 else '') + '. Toca para ver el resumen completo.'


def enviar(mensajes, clave):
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
    msgs, nuevo = calcular(directo, estado, date.today().isoformat(), datetime.now().hour)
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
