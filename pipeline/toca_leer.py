"""¿Toca leer la FAN ahora? Lo pregunta el proceso «Directo FAN» antes de hacer nada pesado.
Cloudflare lo dispara cada 4 minutos de viernes a domingo, haya competición o no. Con competición hoy se lee a cada disparo SOLO durante
las sesiones (de 45 min antes de la primera prueba a 75 min después de la última; más tiempo si faltan tiempos por publicar); el resto del
día, y sin competición, solo en la pasada de cada hora (minutos 40 a 42: calendario, series y webs nuevas).
Imprime «si» o «no»; con --salida FICHERO lo escribe también como toca=si|no (GITHUB_OUTPUT)."""
import json
import os
import sys
from datetime import date, datetime, timedelta

VENTANA_HORARIA = range(40, 43)     # minuto de la pasada horaria (Cloudflare :40, entre semana :41)
MARGEN = timedelta(days=1)


def hay_competicion(directo, hoy):
    """¿Alguna competición empieza a lo sumo mañana y no terminó antes de ayer?"""
    for c in (directo or {}).get('competiciones', []):
        try:
            desde, hasta = date.fromisoformat(c['desde']), date.fromisoformat(c['hasta'])
        except (KeyError, ValueError, TypeError):
            continue
        if desde - MARGEN <= hoy <= hasta + MARGEN:
            return True
    return False


ANTES_SESION = timedelta(minutes=45)       # se empieza a leer un poco antes de la primera prueba (series y calles de última hora)
DESPUES_SESION = timedelta(minutes=75)     # la última prueba empieza a su hora y dura; la FAN publica con algo de retraso
ESPERANDO_TIEMPOS = timedelta(hours=4)     # si tras la última prueba aún falta algún tiempo por publicar, se sigue leyendo hasta 4 h después de su comienzo


def sesion_activa(directo, ahora):
    """True/False: ¿estamos dentro de alguna sesión de una competición en curso hoy (de 45 min antes de su primera prueba a 75 min después
    de la última, o hasta 4 h después mientras falte algún tiempo por publicar)? None si no se sabe (sin horas de pruebas): entonces se lee."""
    hoy, saber = ahora.date(), False
    for c in (directo or {}).get('competiciones', []):
        try:
            if not (date.fromisoformat(c['desde']) <= hoy <= date.fromisoformat(c['hasta'])):
                continue
        except (KeyError, ValueError, TypeError):
            continue
        sesiones = {}
        for p in (c.get('lenex') or {}).get('pruebas') or []:
            if p.get('fecha') != hoy.isoformat() or not p.get('hora'):
                continue
            try:
                ini = datetime.combine(hoy, datetime.strptime(p['hora'], '%H:%M').time())
            except ValueError:
                continue
            falta = bool(p.get('filas')) and not all(f.get('t') or f.get('estado') for f in p['filas'])
            sesiones.setdefault(p.get('sesion') or '', []).append((ini, falta))
        for pr in sesiones.values():
            saber = True
            primera, ultima = min(i for i, _ in pr), max(i for i, _ in pr)
            if primera - ANTES_SESION <= ahora <= ultima + DESPUES_SESION:
                return True
            if any(f for _, f in pr) and ultima < ahora <= ultima + ESPERANDO_TIEMPOS:
                return True
    return False if saber else None


def toca(directo, ahora):
    """directo: contenido de directo.json (None si no se pudo leer); ahora: datetime en hora de Madrid.
    Se lee cada pocos minutos solo durante las sesiones de hoy (no tiene sentido leer a las 7 de la mañana si nada nada hasta las 10);
    fuera de ellas (y la víspera, el día siguiente o sin competición) solo en la pasada de cada hora."""
    if not directo:
        return True
    hoy = ahora.date()
    en_dias = False
    for c in directo.get('competiciones', []):
        try:
            if date.fromisoformat(c['desde']) <= hoy <= date.fromisoformat(c['hasta']):
                en_dias = True
        except (KeyError, ValueError, TypeError):
            continue
    if en_dias:
        s = sesion_activa(directo, ahora)
        if s is None or s:
            return True
    return ahora.minute in VENTANA_HORARIA


def main(argv):
    try:
        directo = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'directo.json'), encoding='utf-8'))
    except (OSError, ValueError):
        directo = None
    r = 'si' if toca(directo, datetime.now()) else 'no'
    print(r)
    if '--salida' in argv:
        with open(argv[argv.index('--salida') + 1], 'a') as f:
            f.write(f'toca={r}\n')


if __name__ == '__main__':
    main(sys.argv[1:])
