"""¿Va bien el directo? Se ejecuta tras leer la FAN y mira, en las competiciones de estos días, los fallos que NO dan error:
la FAN publica algo y nuestro lector no saca nada (como pasó con las series en PDF del Andalucía Infantil-Júnior).
Si encuentra alguno escribe un texto (--problemas FICHERO) y el proceso abre una incidencia en GitHub (te llega por correo).
No cambia ningún dato: solo avisa. Salida 0 siempre (un fallo del vigilante no debe parar el directo).

Reglas, para cada competición de la FAN (no las puestas a mano) desde 2 días antes hasta el último día:
  1. La FAN enlaza una «web campeonato» y no la entendemos (sin web de resultados detectada).
  2. Empieza mañana o ya está en curso, y no hay web de resultados (la FAN suele publicarla unos días antes).
  3. Hay un PDF «Series…» y no se ha leído ninguna prueba.
  4. Está en curso, tiene web de resultados y no se ha leído nada de ella.
  5. Ya pasó el primer día y no hay ni un solo resultado leído.
  6. Hoy hay pruebas que empezaron hace más de 30 minutos y ninguna tiene ni un tiempo (la FAN no publica los resultados de la sesión, o no los leemos).
     Se agrupa por sesión y el texto no cambia mientras dura el problema (así no se abre una incidencia nueva cada minuto).
"""
import json
import os
import sys
from datetime import date, datetime, timedelta

ANTES = timedelta(days=2)
MARGEN = timedelta(minutes=30)     # una prueba debería tener tiempos publicados a más tardar 30 min después de su hora de comienzo


def pruebas(c):
    return (c.get('lenex') or {}).get('pruebas') or []


def problemas(directo, hoy, ahora=None):
    """directo.json (dict), la fecha de hoy y (opcional) la hora de ahora → lista de (id, titulo, texto)"""
    fallos = []
    for c in (directo or {}).get('competiciones', []):
        if c.get('manual'):
            continue
        try:
            desde, hasta = date.fromisoformat(c['desde']), date.fromisoformat(c['hasta'])
        except (KeyError, ValueError, TypeError):
            continue
        if not (desde - ANTES <= hoy <= hasta):
            continue
        ps = pruebas(c)
        hay_series = any(str(d.get('t', '')).lower().startswith('series') for d in c.get('docs') or [])
        if c.get('enlaceWeb') and not c.get('web'):
            fallos.append((c['id'], c['titulo'], f"La FAN enlaza una «web campeonato» ({c['enlaceWeb']}) que no sabemos leer: no se detecta la carpeta de resultados "
                           '(mirar `documentos` y `web_de_candresultados` en `pipeline/fan_directo.py`).'))
        elif not c.get('web') and (c.get('estado') == 'en_curso' or desde - hoy <= timedelta(days=1)) and (hay_series or c.get('estado') == 'en_curso'):
            fallos.append((c['id'], c['titulo'], 'Empieza mañana o ya está en curso y no hay web de resultados detectada (¿la FAN aún no la ha publicado, o la enlaza de otra forma?).'))
        elif hay_series and not ps and not c.get('web'):
            fallos.append((c['id'], c['titulo'], 'La FAN publica el PDF de series, pero no se ha leído ninguna prueba (¿formato nuevo del PDF? '
                           'mirar `leer_series_texto` en `pipeline/fan_directo.py`).'))
        elif c.get('estado') == 'en_curso' and c.get('web') and not ps:
            fallos.append((c['id'], c['titulo'], f"Está en curso y tiene web de resultados ({c['web']}), pero no se lee nada de ella "
                           '(¿cambió el formato de los PDF de resultados?).'))
        elif hoy > desde and ps and not any(p.get('nadadas') for p in ps) and c.get('estado') in ('en_curso', 'terminada'):
            fallos.append((c['id'], c['titulo'], 'Ya pasó el primer día y no hay ni un resultado leído (solo series).'))
        if ahora is not None and c.get('estado') == 'en_curso':
            fallos += sin_tiempos_de_hoy(c, hoy, ahora)
    return fallos


def sin_tiempos_de_hoy(c, hoy, ahora):
    """Regla 6: pruebas de hoy que ya deberían tener tiempos y no tienen ninguno, por sesión."""
    por_sesion = {}
    for p in pruebas(c):
        if p.get('fecha') != hoy.isoformat() or not p.get('hora') or not p.get('filas'):
            continue
        try:
            ini = datetime.combine(hoy, datetime.strptime(p['hora'], '%H:%M').time())
        except ValueError:
            continue
        if ini + MARGEN <= ahora and not any(f.get('t') for f in p['filas']):
            por_sesion.setdefault(p.get('sesion') or 'sesión', []).append(p['hora'])
    return [(c['id'], c['titulo'], f"Sin tiempos en «{ses}»: hay pruebas que empezaron a las {min(horas)} o antes (hace más de {int(MARGEN.total_seconds() // 60)} min) y no tienen "
             'ni un resultado. Mira si la FAN los ha publicado (página de resultados de la competición, `ResultList_N.pdf`): si ahí no están, el retraso es de la federación; '
             'si están y aquí no, falla nuestro lector (`pipeline/fan_directo.py`, `leer_web_pdf`).') for ses, horas in sorted(por_sesion.items())]


def main(argv):
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    try:
        directo = json.load(open(os.path.join(raiz, 'directo.json'), encoding='utf-8'))
        fallos = problemas(directo, datetime.now().date(), datetime.now())
    except Exception as e:      # el vigilante nunca para el directo
        print('Aviso: el vigilante del directo no pudo ejecutarse:', e, file=sys.stderr)
        return 0
    for _, t, x in fallos:
        print('PROBLEMA:', t, '-', x)
    if fallos and '--problemas' in argv:
        ruta = argv[argv.index('--problemas') + 1]
        with open(ruta, 'w', encoding='utf-8') as fh:
            for i, t, x in fallos:
                fh.write(f'### {t}\n\n{x}\n\nPágina en la FAN: ver `directo.json` (id {i}).\n\n')
            fh.write('_Aviso automático del directo. Si no se arregla solo, abre una sesión de Claude Code en el proyecto y dile «arregla el aviso del directo»._\n')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
