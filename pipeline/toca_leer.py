"""¿Toca leer la FAN ahora? Lo pregunta el proceso «Directo FAN» antes de hacer nada pesado.
Cloudflare lo dispara cada 4 minutos de viernes a domingo, haya competición o no. Con competición hoy se lee a cada disparo SOLO durante
las sesiones (de 15 min antes de la primera prueba a 60 min después de la última; más tiempo si faltan tiempos por publicar) y una vez en cada hueco;
sin competición, una pasada por hora (minutos 40 a 42: calendario, series y webs nuevas).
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


ANTES_SESION = timedelta(minutes=15)       # se empieza a leer 15 min antes de la primera prueba (las sesiones no se adelantan)
DESPUES_SESION = timedelta(minutes=60)     # la última prueba empieza a su hora y dura; la FAN publica con algo de retraso
ESPERANDO_TIEMPOS = timedelta(hours=4)     # si tras la última prueba aún falta algún tiempo por publicar, se sigue leyendo hasta 4 h después de su comienzo
PASO = timedelta(minutes=8)                # una pasada «puntual» cubre dos disparos de Cloudflare (cada 4 min), por si GitHub retrasa uno


def sesiones_de_hoy(directo, ahora):
    """[(primera, ultima, falta_algun_tiempo)] de cada sesión de hoy de las competiciones en curso, ordenadas; None si no hay horas de pruebas
    (no se sabe: se lee siempre); [] si hoy no hay competición."""
    hoy, hay, out = ahora.date(), False, []
    for c in (directo or {}).get('competiciones', []):
        try:
            if not (date.fromisoformat(c['desde']) <= hoy <= date.fromisoformat(c['hasta'])):
                continue
        except (KeyError, ValueError, TypeError):
            continue
        hay = True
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
        out += [(min(i for i, _ in pr), max(i for i, _ in pr), any(f for _, f in pr)) for pr in sesiones.values()]
    if hay and not out:
        return None
    return sorted(out)


def toca(directo, ahora):
    """directo: contenido de directo.json (None si no se pudo leer); ahora: datetime en hora de Madrid.
    Día de competición: se lee a cada disparo (cada 4 min) solo DENTRO de una sesión (15 min antes de su primera prueba a 60 min después de la última,
    o hasta 4 h después mientras falte algún tiempo por publicar) y una sola vez en cada hueco (por la mañana antes de empezar, entre sesiones y
    al terminar el día: por si cambian horarios, aparecen las series de la siguiente o se corrige algo). Los días sin competición, una pasada por hora
    (calendario, series y webs nuevas)."""
    if not directo:
        return True
    ses = sesiones_de_hoy(directo, ahora)
    if ses is None:
        return True
    if not ses:
        return ahora.minute in VENTANA_HORARIA
    for primera, ultima, falta in ses:
        if primera - ANTES_SESION <= ahora <= ultima + DESPUES_SESION or (falta and ultima < ahora <= ultima + ESPERANDO_TIEMPOS):
            return True
    pasadas = [ses[0][0] - ANTES_SESION - timedelta(hours=1)]                                              # una hora antes de empezar el día
    pasadas += [a[1] + DESPUES_SESION + (b[0] - ANTES_SESION - a[1] - DESPUES_SESION) / 2
                for a, b in zip(ses, ses[1:]) if b[0] - ANTES_SESION > a[1] + DESPUES_SESION]            # en medio de cada hueco
    pasadas.append(ses[-1][1] + DESPUES_SESION + timedelta(hours=1))                                       # una hora después de cerrar el día
    return any(timedelta(0) <= ahora - p < PASO for p in pasadas)


def main(argv):
    try:
        directo = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'directo.json'), encoding='utf-8'))
    except (OSError, ValueError):
        directo = None
    r = 'si' if '--forzar' in argv or toca(directo, datetime.now()) else 'no'      # --forzar: lanzamiento manual que salta el filtro (p. ej. series publicadas en día sin competición)
    print(r)
    if '--salida' in argv:
        with open(argv[argv.index('--salida') + 1], 'a') as f:
            f.write(f'toca={r}\n')


if __name__ == '__main__':
    main(sys.argv[1:])
