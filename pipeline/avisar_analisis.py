"""Avisa en el móvil de las familias cuando se publica el análisis de una jornada (analisis.json).

  - Por nadador: «Benicio: así fue su jornada en Las Gabias» a quien sigue a ese nadador y tiene activado el aviso «resumen».
    Al tocarlo abre su ficha (club.html#nadador/ID), donde el análisis aparece arriba del todo como «Nuevo».
  - Del club: «Cómo fue la jornada del club en Las Gabias» a quien tiene activados los avisos del club («club»).
Una familia con un nadador en la jornada recibe UN solo aviso (el de su nadador, que ya lleva también la crónica del club); el del club
va solo a quien no recibe el de ningún nadador (campo «excluir» de los mensajes, que entiende directo-proxy/worker.js).
Cada aviso se manda UNA sola vez (avisos_analisis.json guarda lo ya enviado) y solo de jornadas recientes (por defecto, de los últimos 10 días).
Lo lanza .github/workflows/avisar-analisis.yml cuando cambia analisis.json (es decir, cuando el análisis se publica, ya revisado).

Uso: python pipeline/avisar_analisis.py [--simular] [--comp ID] [--dias 10] [--sin-club] [--marcar]
  --simular   enseña lo que enviaría y no envía ni guarda nada
  --comp ID   solo esa competición (aunque tenga más de --dias días)
  --marcar    da por enviado todo lo que hay SIN enviarlo (para no avisar de análisis antiguos)
Necesita AVISOS_CLAVE (el mismo secreto que usa pipeline/avisos.py). Sin ella solo enseña lo que enviaría."""
import argparse, json, os, re, sys, urllib.request
from datetime import date, datetime

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROXY = 'https://cna-directo.andrescovidelpi.workers.dev'
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 CNA-avisos'
CATS = ['PRE', 'BEN', 'ALE', 'INF', 'JUN']


def leer(nombre, defecto):
    try:
        with open(os.path.join(RAIZ, nombre), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def nombres_de_nadadores():
    html = open(os.path.join(RAIZ, 'club.html'), encoding='utf-8').read()
    i = html.index('const DATA = ') + len('const DATA = ')
    D = json.JSONDecoder().raw_decode(html, i)[0]
    return {str(s['id']): s['n'] for s in D['swimmers']}


def primer_nombre(n):
    return (str(n or '').split() or ['Tu nadador'])[0].capitalize()


def lugar_de(titulo):
    m = re.search(r'\(([^)]+)\)\s*$', titulo or '')
    return m.group(1) if m else ''


def frase_inicial(texto, max_len=150):
    """Primera frase (o lo que quepa) del texto, sin cifras raras: sirve de vista previa del aviso."""
    t = re.split(r'\n\s*\n', str(texto).strip())[0].replace('\n', ' ')
    p = re.match(r'(.{40,%d}?[.!?])(\s|$)' % max_len, t)
    r = p.group(1) if p else t[:max_len].rsplit(' ', 1)[0] + '…'
    return r


def calcular(analisis, enviados, nombres, hoy, dias=10, solo=None, con_club=True):
    msgs, nuevos = [], []
    for cid, a in sorted(analisis.items()):
        con_aviso = []
        if solo and str(cid) != str(solo):
            continue
        try:
            edad = (hoy - date.fromisoformat(a.get('fecha') or a.get('generado'))).days
        except (TypeError, ValueError):
            continue
        if not solo and edad > dias:
            continue
        lugar = lugar_de(a.get('titulo')) or (a.get('titulo') or 'la jornada')
        for pid, texto in (a.get('nadadores') or {}).items():
            k = f'an|{cid}|{pid}'
            if k in enviados:
                continue
            nom = primer_nombre(nombres.get(str(pid), ''))
            msgs.append({'tipo': 'resumen', 'ids': [str(pid)], 'titulo': f'{nom}: así fue su jornada en {lugar}'[:80],
                         'cuerpo': frase_inicial(texto) + (' Toca para leer su análisis y la crónica del club.' if a.get('club') else ' Toca para leer su análisis.'),
                         'url': f'club.html#nadador/{pid}', 'tag': f'ana-{cid}-{pid}'[:40]})
            nuevos.append(k); con_aviso.append(str(pid))
        k = f'ancl|{cid}'
        if con_club and a.get('club') and k not in enviados:
            msgs.append({'tipo': 'club', 'cats': CATS, 'excluir': sorted(set(con_aviso) | set(str(x) for x in (a.get('nadadores') or {}) if f'an|{cid}|{x}' in enviados)),
                         'titulo': f'Cómo fue la jornada del club en {lugar}'[:80],
                         'cuerpo': frase_inicial(a['club']) + ' Toca para leer la crónica.', 'url': 'club.html#club', 'tag': f'ana-club-{cid}'[:40]})
            nuevos.append(k)
    return msgs, nuevos


def enviar(msgs, clave):
    for i in range(0, len(msgs), 50):
        r = urllib.request.Request(PROXY + '/?push=enviar', data=json.dumps({'mensajes': msgs[i:i + 50]}).encode(), method='POST',
                                   headers={'Content-Type': 'application/json', 'X-Clave-Avisos': clave, 'User-Agent': UA})
        with urllib.request.urlopen(r, timeout=60) as x:
            print('Avisos enviados:', x.read().decode())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--simular', action='store_true'); ap.add_argument('--comp'); ap.add_argument('--dias', type=int, default=10)
    ap.add_argument('--sin-club', action='store_true'); ap.add_argument('--marcar', action='store_true')
    a = ap.parse_args()
    analisis = leer('analisis.json', {})
    estado = leer('avisos_analisis.json', {'enviados': []})
    enviados = set(estado.get('enviados', []))
    msgs, nuevos = calcular(analisis, enviados, nombres_de_nadadores(), date.today(), a.dias, a.comp, not a.sin_club)
    print(f'{len(msgs)} aviso(s) por enviar.')
    if a.marcar:
        _, todos = calcular(analisis, set(), nombres_de_nadadores(), date.today(), 10 ** 6, a.comp, not a.sin_club)
        estado['enviados'] = sorted(enviados | set(todos))
        if not a.simular:
            json.dump(estado, open(os.path.join(RAIZ, 'avisos_analisis.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(f'Marcados como enviados (sin enviar): {len(todos)}.')
        return
    for m in msgs[:6]:
        print('·', m['tipo'], m.get('ids') or m.get('cats'), '|', m['titulo'], '|', m['cuerpo'])
    if a.simular or not msgs:
        return
    clave = os.environ.get('AVISOS_CLAVE', '')
    if not clave:
        print('Sin AVISOS_CLAVE: no se envía nada.')
        return
    enviar(msgs, clave)
    estado['enviados'] = sorted(enviados | set(nuevos))
    json.dump(estado, open(os.path.join(RAIZ, 'avisos_analisis.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
