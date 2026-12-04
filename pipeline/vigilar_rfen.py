#!/usr/bin/env python3
"""Vigila la web de la RFEN (natación) y avisa de lo que cambia: competiciones nuevas o con otra fecha o sede, y normativas nuevas.

No modifica la web ni los datos de los campeonatos: solo compara con la última lectura (rfen_vigilancia.json) y escribe un resumen
de cambios para que una persona decida qué actualizar (pipeline/web/vistas/ctos.js, minimas_ctos.js y EXTRAS de pipeline/fan_directo.py).

Páginas que lee:
  - https://rfen.es/especialidades/natacion/            → próximas competiciones y los PDF de normativas (27-400, 27-401…)
  - https://rfen.es/especialidades/natacion/calendario/ → calendario completo

Uso:  python3 pipeline/vigilar_rfen.py [--estado rfen_vigilancia.json] [--cambios cambios.md] [--solo-mostrar]
Escribe el archivo de cambios solo si hay algo nuevo. Código de salida 0 siempre que la RFEN responda; 2 si no se pudo leer ninguna página
(para que la tarea avise en vez de dar por bueno «sin cambios»).
"""
import argparse, html, json, os, re, sys, urllib.request
from datetime import datetime

RAIZ = 'https://rfen.es/especialidades/natacion/'
PAGINAS = [RAIZ, RAIZ + 'calendario/']
UA = 'Mozilla/5.0 (compatible; CNA-vigilante/1.0)'
RE_TARJETA = re.compile(r'resultDisciplineTypeName_1">(.*?)</div>.*?resultTitle">(.*?)</div>.*?resultDate">(.*?)</div>\s*<div class="resultTime">(.*?)</div>', re.S)
RE_PDF = re.compile(r'href="(https://[^"]*sectionFiles/[^"]+\.pdf)"', re.I)


def limpiar(t):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t))).strip()


def leer(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read().decode('utf-8', 'replace')


def tarjetas(h):
    """[{codigo, titulo, fecha, lugar, url}] de las tarjetas de competición de una página."""
    out = []
    for m in RE_TARJETA.finditer(h):
        tipo, titulo, fecha, lugar = (limpiar(x) for x in m.groups())
        cod = re.search(r'\((\d\d-\d+)\)', tipo)
        enl = re.findall(r'href="([^"]+)"', h[max(0, m.start() - 900):m.start()])
        out.append({'codigo': cod.group(1) if cod else '', 'titulo': titulo, 'fecha': fecha, 'lugar': lugar, 'url': enl[-1] if enl else ''})
    return out


def leer_todo():
    comps, pdfs, ok = {}, {}, 0
    for url in PAGINAS:
        try:
            h = leer(url)
        except Exception as e:
            print(f'Aviso: no se pudo leer {url}: {e}', file=sys.stderr)
            continue
        ok += 1
        for t in tarjetas(h):
            comps[t['codigo'] or t['titulo']] = t
        for u in RE_PDF.findall(h):
            pdfs[u] = {'url': u}
    return comps, pdfs, ok


def comparar(ant, comps, pdfs):
    L = []
    for k, t in sorted(comps.items()):
        a = (ant.get('competiciones') or {}).get(k)
        etq = f"**{t['titulo']}**" + (f" ({t['codigo']})" if t['codigo'] else '')
        if not a:
            L.append(f"- Nueva: {etq} · {t['fecha']} · {t['lugar'] or 'sin sede'}")
        elif a['fecha'] != t['fecha'] or a['lugar'] != t['lugar']:
            L.append(f"- Cambiada: {etq} · antes {a['fecha']} · {a['lugar'] or 'sin sede'} → ahora {t['fecha']} · {t['lugar'] or 'sin sede'}")
    for k, a in sorted((ant.get('competiciones') or {}).items()):
        if k not in comps:
            L.append(f"- Ya no aparece: **{a['titulo']}** ({a['codigo']}) · {a['fecha']}")
    for u in sorted(pdfs):
        if u not in (ant.get('pdfs') or {}):
            L.append(f'- PDF nuevo en la página de natación: {u}')
    return L


def main():
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap = argparse.ArgumentParser()
    ap.add_argument('--estado', default=os.path.join(raiz, 'rfen_vigilancia.json'))
    ap.add_argument('--cambios', default=None, help='archivo donde escribir el resumen (solo si hay cambios)')
    ap.add_argument('--solo-mostrar', action='store_true', help='no guarda el estado')
    a = ap.parse_args()
    comps, pdfs, ok = leer_todo()
    if not ok or not comps:
        print('No se pudo leer la web de la RFEN (o cambió su estructura): hay que revisarla a mano.', file=sys.stderr)
        sys.exit(2)
    ant = json.load(open(a.estado)) if os.path.exists(a.estado) else None
    if ant is None:
        L = []
        print(f'Primera lectura: {len(comps)} competiciones y {len(pdfs)} PDF guardados como punto de partida.')
    else:
        L = comparar(ant, comps, pdfs)
        print('\n'.join(L) if L else 'Sin cambios en la RFEN.')
    if L and a.cambios:
        open(a.cambios, 'w').write('La RFEN ha publicado cambios en natación. Revisa si hay que actualizar fechas, sedes, mínimas o normativas del club:\n\n'
                                   + '\n'.join(L) + '\n\nQué tocar: `pipeline/fan_directo.py` (EXTRAS de España) y `pipeline/web/vistas/ctos.js` / `minimas_ctos.js`.\n')
    if not a.solo_mostrar and (ant is None or L):
        json.dump({'leido': datetime.now().strftime('%Y-%m-%d %H:%M'), 'competiciones': comps, 'pdfs': pdfs}, open(a.estado, 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
