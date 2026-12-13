"""Resumen corto de la última jornada del club en una competición (texto plano para el correo de «tras competición»).

Lo mismo que enseña la imagen del resumen en la web, pero en pocas líneas: nadadores, carreras, mejores marcas, podios (con medalla),
la mayor mejora y cuántas carreras acabaron entre los 10 primeros, más el enlace para ver la imagen y compartirla.
Sin repetir carreras; en pruebas con final, el podio y el top 10 son los de la final (las eliminatorias no cuentan).

Uso: python pipeline/resumen_jornada.py [--directo directo.json] [--hoy AAAA-MM-DD]   → escribe el texto por la salida estándar (vacío si no hay nada que contar)."""
import argparse, json, os, sys
import re
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import avisos as A
from sitio import url_sitio

MEDALLA = {1: '🥇', 2: '🥈', 3: '🥉'}
DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']


def nombre(n):
    """«Marta Diaz-Jarguin Zoffmann» → «Marta Diaz-Jarguin» (nombre y primer apellido, sin partículas)."""
    t = str(n or '').split()
    if len(t) <= 2:
        return ' '.join(x.capitalize() for x in t)
    i = 1
    while i < len(t) - 1 and t[i].lower() in ('de', 'del', 'la', 'las', 'los', 'el', 'y', 'san'):
        i += 1
    return ' '.join(x.capitalize() if x.islower() or x.isupper() else x for x in [t[0], t[i]])


def carreras_del_dia(c, fecha):
    """[(prueba, fila)] del club ese día, con tiempo y sin repetir (mismo nadador, prueba, sexo y tiempo)."""
    vistos, out = set(), []
    for p in (c.get('lenex') or {}).get('pruebas', []):
        if p.get('fecha') != fecha:
            continue
        for f in p.get('filas', []):
            k = (f.get('rfen'), p.get('nombre'), p.get('sexo'), f.get('t'))
            if A.es_nuestro(f) and f.get('t') and not f.get('estado') and k not in vistos:
                vistos.add(k)
                out.append((p, f))
    out.sort(key=lambda x: (x[0].get('hora') or '', x[0].get('num') or 0, x[1].get('puesto') or 99))
    return out


SIN_TIEMPO = {'DSQ': 'descalificación', 'DNF': 'no terminó', 'DNS': 'no se presentó', 'SICK': 'baja'}


def sin_tiempo_del_dia(c, fecha):
    """[(prueba, fila)] del club ese día SIN tiempo válido (descalificados, no terminaron, no se presentaron, bajas): su familia también quiere saber cómo le fue."""
    vistos, out = set(), []
    for p in (c.get('lenex') or {}).get('pruebas', []):
        if p.get('fecha') != fecha or re.search(r'\dx|x\d', p.get('nombre') or '', re.I):
            continue
        for f in p.get('filas', []):
            k = (f.get('rfen'), p.get('nombre'), p.get('sexo'), f.get('estado'))
            if A.es_nuestro(f) and not f.get('t') and f.get('estado') and k not in vistos:
                vistos.add(k)
                out.append((p, f))
    out.sort(key=lambda x: (x[0].get('hora') or '', x[0].get('num') or 0))
    return out


def relevos_del_dia(c, fecha):
    """[(prueba, fila)] de los relevos del club ese día, con tiempo."""
    out = [(p, f) for p in (c.get('lenex') or {}).get('pruebas', []) if p.get('fecha') == fecha and A.es_relevo(p)
           for f in p.get('filas', []) if f.get('rfen') == 'club' and f.get('t') and not f.get('estado')]
    return sorted(out, key=lambda x: (x[0].get('hora') or '', x[0].get('num') or 0))


def fase(p, pruebas):
    if 'final' in (p.get('categoria') or '').lower():
        return ' (final)'
    return ' (eliminatoria)' if not A.es_oficial(p, pruebas) else ''


def resumen_dia(c, fecha, hist=None):
    """Texto del resumen de un día de una competición (o '' si el club no tiene carreras ese día)."""
    L = (c.get('lenex') or {})
    pruebas = L.get('pruebas', [])
    ok, rels, sin = carreras_del_dia(c, fecha), relevos_del_dia(c, fecha), sin_tiempo_del_dia(c, fecha)
    if not ok and not rels and not sin:
        return ''
    mejoras = {(p.get('id'), f.get('rfen')): A.mejora_pb(hist, c, p, f) for p, f in ok}
    mejor = {}      # una marca por nadador y prueba (la eliminatoria y la final de la misma prueba cuentan una sola vez: la mejor)
    for p, f in ok:
        m = mejoras[(p.get('id'), f.get('rfen'))]
        if m and m > (mejor.get((f.get('rfen'), p.get('nombre')), (0,))[0]):
            mejor[(f.get('rfen'), p.get('nombre'))] = (m, p, f)
    pbs = [(p, f, m) for m, p, f in mejor.values()]
    podios = [(p, f) for p, f in ok if f.get('puesto') and f['puesto'] <= 3 and A.es_oficial(p, pruebas)]
    podios_rel = [(p, f) for p, f in rels if f.get('puesto') and f['puesto'] <= 3]
    top10 = [(p, f) for p, f in ok if f.get('puesto') and 4 <= f['puesto'] <= 10 and A.es_oficial(p, pruebas)]
    d = date.fromisoformat(fecha)
    nad = len({f['rfen'] for _, f in ok} | {f['rfen'] for _, f in sin if f.get('estado') in ('DSQ', 'DNF')})
    cab = f"{nad} nadador{'' if nad == 1 else 'es'} · {len(ok)} carrera{'' if len(ok) == 1 else 's'}" + (f' · {len(pbs)} mejor{"" if len(pbs) == 1 else "es"} marca{"" if len(pbs) == 1 else "s"}' if pbs else '') \
        + (f' · {len(podios) + len(podios_rel)} podio{"" if len(podios) + len(podios_rel) == 1 else "s"}' if podios or podios_rel else '') \
        + (f' · {len(rels)} relevo{"" if len(rels) == 1 else "s"}' if rels else '')
    out = [f"🏊 {c.get('titulo', 'Competición')}" + (f" · {c.get('ambito')}" if c.get('ambito') else ''),
           f'Jornada del {DIAS[d.weekday()]} {d.day}/{d.month}: {cab}']
    a, b, n, no = A.pases_a_final(ok, pruebas)
    if a or b or n or no:
        out += ['', 'PASES A FINAL: ' + A.texto_pases(a, b, n, no)]
        grupos = {'A': [], 'B': [], '': [], None: []}
        vistos2 = set()
        for p, f in ok:
            d = A.destino_final(pruebas, p, f)
            k = (f.get('rfen'), p.get('nombre'), p.get('sexo'))
            if d and k not in vistos2:
                vistos2.add(k)
                grupos[d['letra'] if d['pasa'] else None].append(f"{nombre(f['n'])} ({p.get('nombre')})")
        for titulo, clave in (('Final A', 'A'), ('Final B', 'B'), ('A la final', ''), ('Sin plaza', None)):
            if grupos[clave]:
                out.append(f"  {titulo}: " + ', '.join(grupos[clave]))
    if podios or podios_rel:
        out += ['', 'PODIOS']
        out += [f"  {MEDALLA[f['puesto']]} {nombre(f['n'])} — {p.get('nombre')}{fase(p, pruebas)}: {A.fmt(f['t'])}" for p, f in sorted(podios, key=lambda x: (x[1]['puesto'], x[0].get('num') or 0))]
        out += [f"  {MEDALLA[f['puesto']]} Relevo {p.get('nombre')} {p.get('categoria') or ''}: {A.fmt(f['t'])}".replace('  :', ':') for p, f in sorted(podios_rel, key=lambda x: (x[1]['puesto'], x[0].get('num') or 0))]
    if pbs:
        out += ['', f'MEJORES MARCAS PERSONALES ({len(pbs)})']
        vistos = []
        for p, f, m in sorted(pbs, key=lambda x: -x[2]):
            if len(vistos) < 10:
                vistos.append(f"  ★ {nombre(f['n'])} — {p.get('nombre')}: {A.fmt(f['t'])} (−{A.segs(m)} s)")
        out += vistos + ([f'  … y {len(pbs) - 10} más'] if len(pbs) > 10 else [])
    if rels:
        out += ['', 'RELEVOS']
        for p, f in rels:
            quien = ' · '.join(f"{nombre(q['n']).split()[0]} {A.fmt(q['t'])}" for q in f.get('rel') or [] if q.get('t'))
            out.append(f"  {p.get('nombre')} {p.get('categoria') or ''}".rstrip() + f": {f['puesto']}º · {A.fmt(f['t'])}" + (f'  ({quien})' if quien else ''))
    if sin:
        out += ['', 'SIN TIEMPO VÁLIDO']
        out += [f"  {nombre(f['n'])} — {p.get('nombre')}{fase(p, pruebas)}: {SIN_TIEMPO.get(f.get('estado'), f.get('estado'))}" for p, f in sin]
    veces = {}
    for p, f in ok:
        veces.setdefault(f['rfen'], []).append(f)
    varios = sorted(((len(v), nombre(v[0]['n'])) for v in veces.values() if len(v) > 1), reverse=True)
    if varios:
        out += ['', 'NADARON MÁS DE UNA VEZ: ' + ', '.join(f'{n} ({k})' for k, n in varios)]
    if top10:
        out += ['', f'ENTRE LOS 10 PRIMEROS: {len(top10)} carrera{"" if len(top10) == 1 else "s"}']
    cid = c.get('id')
    out += ['', 'Imagen del resumen, para ver y compartir:', f"  {url_sitio()}club.html#directo?c={cid}&tarjeta=j:{fecha}"]
    return '\n'.join(out)


def resumen(directo, hoy, hist=None):
    """Resumen del último día con carreras del club de cada competición en curso o terminada en los últimos 2 días."""
    textos = []
    for c in (directo or {}).get('competiciones', []):
        if not c.get('lenex') or c.get('manual'):
            continue
        try:
            if date.fromisoformat(c['hasta']) < hoy - timedelta(days=2) or date.fromisoformat(c['desde']) > hoy:
                continue
        except (KeyError, ValueError):
            continue
        dias = sorted({p.get('fecha') for p in c['lenex'].get('pruebas', []) if p.get('fecha') and p['fecha'] <= hoy.isoformat()}, reverse=True)
        for fecha in dias:
            t = resumen_dia(c, fecha, hist)
            if t:
                textos.append(t)
                break
    return '\n\n'.join(textos)


def main():
    ap = argparse.ArgumentParser()
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--directo', default=os.path.join(raiz, 'directo.json'))
    ap.add_argument('--hoy', default=date.today().isoformat())
    a = ap.parse_args()
    directo = json.load(open(a.directo, encoding='utf-8'))
    try:
        hist = json.load(open(os.path.join(os.path.dirname(a.directo), 'historial.json'), encoding='utf-8')).get('temps')
    except (OSError, ValueError):
        hist = None
    print(resumen(directo, date.fromisoformat(a.hoy), hist))


if __name__ == '__main__':
    main()
