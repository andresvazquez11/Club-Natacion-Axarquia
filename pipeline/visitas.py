"""Visitas a la web (GoatCounter) para el correo: cuántas en un periodo y qué secciones se miran más.

Con la competición: del primer al último día de la competición en curso o terminada hace ≤ 2 días (como el resumen de la jornada).
Sin competición: la última semana. Necesita el secreto GOATCOUNTER_TOKEN (GoatCounter → Settings → API, permiso «Read statistics»);
sin él no imprime nada y el correo sigue con el enlace al panel.

Uso: python pipeline/visitas.py [--directo directo.json] [--hoy AAAA-MM-DD] [--desde AAAA-MM-DD --hasta AAAA-MM-DD]"""
import argparse, json, os, sys, urllib.parse, urllib.request
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

SITIO = 'https://andresvazquez11.goatcounter.com'
MADRID = ZoneInfo('Europe/Madrid')


def utc(dia, fin=False):
    """Inicio (o final) de un día de Madrid, en UTC y redondeado a la hora, como pide GoatCounter."""
    d = datetime.combine(date.fromisoformat(dia) + timedelta(days=1 if fin else 0), datetime.min.time(), MADRID)
    return d.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def periodo(directo, hoy):
    """(desde, hasta, título) de la competición en curso o recién terminada; si no hay, la última semana."""
    for c in (directo or {}).get('competiciones', []):
        try:
            if c.get('lenex') and not c.get('manual') and date.fromisoformat(c['hasta']) >= hoy - timedelta(days=2) and date.fromisoformat(c['desde']) <= hoy:
                return c['desde'], min(c['hasta'], hoy.isoformat()), c.get('titulo')
        except (KeyError, ValueError):
            continue
    return (hoy - timedelta(days=6)).isoformat(), hoy.isoformat(), None


def pedir(ruta, token, **params):
    r = urllib.request.Request(f'{SITIO}/api/v0/{ruta}?' + urllib.parse.urlencode(params),
                               headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json', 'User-Agent': 'CNA-correo'})
    with urllib.request.urlopen(r, timeout=30) as x:
        return json.load(x)


def num(n):
    return f'{int(n):,}'.replace(',', '.')


def texto(desde, hasta, total, paginas, titulo=None):
    f = lambda d: date.fromisoformat(d).strftime('%d/%m')
    rango = f(desde) if desde == hasta else f'{f(desde)} y {f(hasta)}'
    l = [f"📊 VISITAS A LA WEB entre {rango}" + (f' ({titulo})' if titulo else '') + f': {num(total)} visita{"" if total == 1 else "s"}']
    for p in paginas[:5]:
        l.append(f"   · {p['titulo']}: {num(p['n'])}")
    return '\n'.join(l)


def resumen(directo, hoy, token, pedir=pedir):
    desde, hasta, titulo = periodo(directo, hoy)
    ini, fin = utc(desde), utc(hasta, True)
    total = pedir('stats/total', token, start=ini, end=fin).get('total') or 0
    hits = pedir('stats/hits', token, start=ini, end=fin, limit=8).get('hits') or []
    pags = [{'titulo': (h.get('title') or h.get('path') or '?').strip() or '?', 'n': h.get('count') or 0} for h in hits if not h.get('event')]
    return texto(desde, hasta, total, pags, titulo)


def main():
    ap = argparse.ArgumentParser()
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--directo', default=os.path.join(raiz, 'directo.json'))
    ap.add_argument('--hoy', default=date.today().isoformat())
    a = ap.parse_args()
    token = os.environ.get('GOATCOUNTER_TOKEN')
    if not token:
        return
    try:
        directo = json.load(open(a.directo, encoding='utf-8'))
    except (OSError, ValueError):
        directo = {}
    try:
        print(resumen(directo, date.fromisoformat(a.hoy), token))
    except Exception as e:      # el correo no debe fallar por las visitas
        print(f'Visitas no disponibles: {e}', file=sys.stderr)


if __name__ == '__main__':
    main()
