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
  7. (Con --antes: el directo.json de la lectura anterior) La lectura nueva tiene MENOS que la anterior: pruebas perdidas, resultados perdidos o
     pruebas repetidas (dic-2026: un fallo de la web de la FAN dejó el campeonato sin la mitad de las pruebas y nadie se enteró).
  8. Faltan días enteros: un día de la competición (hasta hoy) sin una sola prueba mientras otros sí tienen.
  10. La web nueva de la FAN da pruebas como oficiales y no las tenemos con tiempos (se anota en lenex.api al leer).
  9. (Con --frescura) El directo no se actualiza: hay una competición en curso y directo.json lleva más de 45 minutos sin cambiar de hora.
"""
import json
import os
import sys
from datetime import date, datetime, timedelta

ANTES = timedelta(days=2)
MARGEN = timedelta(minutes=30)     # una prueba debería tener tiempos publicados a más tardar 30 min después de su hora de comienzo


def pruebas(c):
    return (c.get('lenex') or {}).get('pruebas') or []


def problemas(directo, hoy, ahora=None, antes=None):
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
        por_api = bool(((c.get('lenex') or {}).get('api') or {}).get('oficiales'))      # la web nueva de la FAN ya no enlaza los PDF (dic-2026: pdfsrc apunta a fantv.es): se lee de su API
        if c.get('enlaceWeb') and not c.get('web') and not por_api:
            fallos.append((c['id'], c['titulo'], f"La FAN enlaza una «web campeonato» ({c['enlaceWeb']}) que no sabemos leer: no se detecta la carpeta de resultados "
                           '(mirar `documentos` y `web_de_candresultados` en `pipeline/fan_directo.py`).'))
        elif not c.get('web') and not por_api and (c.get('estado') == 'en_curso' or desde - hoy <= timedelta(days=1)) and (hay_series or c.get('estado') == 'en_curso'):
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
        if c.get('estado') == 'en_curso':
            fallos += dias_sin_pruebas(c, hoy)
            fallos += api_sin_leer(c)
        fallos += regresiones(c, next((x for x in (antes or {}).get('competiciones', []) if x.get('id') == c.get('id')), None))
    return fallos


def total_nadadas(c):
    return sum(1 for p in pruebas(c) for f in p.get('filas') or [] if f.get('t') or f.get('estado'))


def regresiones(c, antes):
    """Regla 7: lo leído ahora es menos que lo leído antes (la competición solo puede ir a más)."""
    out = []
    ids = [p.get('id') for p in pruebas(c)]
    if len(ids) != len(set(ids)):
        rep = sorted({i for i in ids if ids.count(i) > 1}, key=str)
        out.append((c['id'], c['titulo'], f"Hay pruebas repetidas en el directo ({', '.join(str(i) for i in rep[:6])}): un error al juntar lecturas, mirar `pipeline/fan_directo.py`."))
    if not antes:
        return out
    antes_ids = {p.get('id') for p in pruebas(antes)}
    perdidas = antes_ids - set(ids)
    if perdidas:
        out.append((c['id'], c['titulo'], f"La lectura nueva ha perdido {len(perdidas)} prueba(s) que ya se habían leído ({', '.join(sorted(str(i) for i in perdidas)[:6])}). "
                    'Suele ser un fallo momentáneo de la web de la FAN o de nuestro lector; si no se recupera sola en la siguiente lectura, mirar `pipeline/fan_directo.py`.'))
    ahora_n, antes_n = total_nadadas(c), total_nadadas(antes)
    if ahora_n < antes_n:
        out.append((c['id'], c['titulo'], f'La lectura nueva tiene {antes_n - ahora_n} resultado(s) menos que la anterior ({ahora_n} frente a {antes_n}): se han perdido tiempos ya publicados.'))
    return out


def api_sin_leer(c):
    """Regla 10: la web nueva de la FAN da pruebas como oficiales (con tiempos) y en nuestro directo no tienen ninguno: el fallo que dejó el sábado en blanco."""
    sin = ((c.get('lenex') or {}).get('api') or {}).get('sin_leer') or []
    return [(c['id'], c['titulo'], f"La web nueva de la FAN da como oficiales {len(sin)} prueba(s) que no tenemos con tiempos: {', '.join(sin[:6])}. "
             'Mirar `completar_con_api` en `pipeline/fan_directo.py`.')] if sin else []


def dias_sin_pruebas(c, hoy):
    """Regla 8: un día de la competición, hasta hoy, sin ni una prueba cuando otros días sí tienen."""
    try:
        desde, hasta = date.fromisoformat(c['desde']), date.fromisoformat(c['hasta'])
    except (KeyError, ValueError, TypeError):
        return []
    con = {p.get('fecha') for p in pruebas(c) if p.get('fecha')}
    if not con:
        return []
    faltan, d = [], desde
    while d <= min(hoy, hasta):
        if d.isoformat() not in con:
            faltan.append(d.strftime('%d/%m'))
        d += timedelta(days=1)
    return [(c['id'], c['titulo'], f"Faltan días enteros de la competición: sin ninguna prueba el {', '.join(faltan)} (sí hay de otros días).")] if faltan else []


def frescura(directo, ahora, ultimo_ok=None):
    """Regla 9: el directo se queda sin actualizar con una competición en curso, en horas de competición.
    ultimo_ok: hora (local, sin zona) de la última ejecución CORRECTA del flujo «Directo FAN». directo.json solo cambia cuando hay novedades (si la FAN no publica
    nada nuevo, el flujo corre bien y no hay commit), así que si el flujo ha corrido bien hace poco no hay nada roto aunque el archivo lleve rato igual."""
    if not 7 <= ahora.hour < 23:
        return []
    if ultimo_ok and timedelta(0) <= ahora - ultimo_ok <= timedelta(minutes=30):
        return []
    vivas = [c for c in (directo or {}).get('competiciones', []) if c.get('estado') == 'en_curso' and not c.get('manual')]
    try:
        act = datetime.strptime(str(directo.get('actualizado')), '%Y-%m-%dT%H:%M')
    except (TypeError, ValueError):
        return []
    def debia_haber_novedad(c):      # entre una sesión y otra no hay nada que publicar: solo cuenta si empezó una prueba después de la última publicación (y hace más de 30 min)
        con_hora = [p for p in pruebas(c) if p.get('fecha') == ahora.date().isoformat() and p.get('hora')]
        if not con_hora:
            return True
        for p in con_hora:
            try:
                ini = datetime.combine(ahora.date(), datetime.strptime(p['hora'], '%H:%M').time())
            except ValueError:
                continue
            if act < ini <= ahora - MARGEN:
                return True
        return False
    vivas = [c for c in vivas if debia_haber_novedad(c)]
    if vivas and ahora - act > timedelta(minutes=45):
        return [(vivas[0]['id'], vivas[0]['titulo'], f"El directo no se actualiza: la última publicación es de las {act:%H:%M} del {act:%d/%m} (hace más de 45 minutos) y hay una competición en curso. "
                 'Mira la pestaña Actions de GitHub (flujo «Directo FAN»): puede haber fallado o no estar ejecutándose.')]
    return []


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
        antes = None
        if '--antes' in argv:
            try:
                antes = json.load(open(argv[argv.index('--antes') + 1], encoding='utf-8'))
            except (OSError, ValueError):
                antes = None
        ultimo_ok = None
        if '--ultimo-ok' in argv:      # «2026-12-12T21:04:06Z» (UTC): última ejecución correcta del flujo, que el paso de GitHub averigua con la API
            try:
                from zoneinfo import ZoneInfo
                ultimo_ok = datetime.strptime(argv[argv.index('--ultimo-ok') + 1], '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=ZoneInfo('UTC')).astimezone(ZoneInfo('Europe/Madrid')).replace(tzinfo=None)
            except Exception:
                ultimo_ok = None
        fallos = frescura(directo, datetime.now(), ultimo_ok) if '--frescura' in argv else problemas(directo, datetime.now().date(), datetime.now(), antes)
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
