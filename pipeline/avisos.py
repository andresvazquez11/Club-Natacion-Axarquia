"""Avisos en el móvil durante las competiciones (lo lanza .github/workflows/directo-fan.yml tras leer la FAN).

Mira directo.json (series y resultados de las competiciones EN CURSO) y decide qué avisar a las familias:
  - «antes»   : faltan 3 series o menos para que nade un nadador del club («Benicio nada pronto») y «sale ahora».
  - «res»     : el resultado de cada prueba en cuanto se publica.
  - «resumen» : cuando el nadador ha terminado todas sus pruebas de esa competición.
Cada aviso se manda una sola vez (avisos_estado.json guarda lo ya enviado) y solo a los móviles que siguen a ese nadador y quieren ese tipo
(lo decide el intermediario: directo-proxy/worker.js → ?push=enviar). Fuera de las competiciones en curso no se avisa nada.
Las horas de la FAN son aproximadas, así que «faltan N series» se calcula con las series ya nadadas, no con la hora.

Uso: python pipeline/avisos.py [--directo directo.json] [--estado avisos_estado.json] [--simular]
Necesita la variable AVISOS_CLAVE (la misma que el secreto del Worker). Sin ella no envía nada: solo enseña lo que enviaría."""
import argparse, copy, json, os, sys, urllib.request
from datetime import date

PROXY = 'https://cna-directo.andrescovidelpi.workers.dev'
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 CNA-avisos'
ESTADOS = {'DSQ': 'descalificado', 'DNS': 'no presentado', 'DNF': 'no terminó', 'SICK': 'baja', 'WDR': 'retirado', 'EXH': 'exhibición'}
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


def calcular(directo, estado, hoy):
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

    for c in directo.get('competiciones', []):
        L = c.get('lenex')
        if c.get('estado') != 'en_curso' or not L or not L.get('pruebas'):
            continue
        cid = c['id']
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
                    por_nadador.setdefault(rf, []).append(f)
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
        for rf, filas in por_nadador.items():
            if filas and all(hecho(f) for f in filas):
                nom = nombre_corto(filas[0].get('n')); n = len(filas)
                marcar(f'f|{cid}|{rf}', primera, {'tipo': 'resumen', 'ids': [rf], 'titulo': f'{nom} ha terminado',
                       'cuerpo': f"{n} prueba{'' if n == 1 else 's'} nadada{'' if n == 1 else 's'}. Toca para ver su resumen de la jornada.", 'url': f'club.html#nadador/{rf}/resultados', 'tag': f'fin{cid}{rf}'})
    # no se acumula para siempre: se olvidan las competiciones de hace más de 10 días
    for k in [k for k, v in nuevo['comps'].items() if (date.fromisoformat(hoy) - date.fromisoformat(v)).days > 10]:
        del nuevo['comps'][k]
        nuevo['enviados'] = [e for e in nuevo['enviados'] if e.split('|')[1] != k]
    return msgs, nuevo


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
    msgs, nuevo = calcular(directo, estado, date.today().isoformat())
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
