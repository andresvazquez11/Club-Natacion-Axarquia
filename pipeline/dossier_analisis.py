"""Dossier de datos de UNA competición para que Claude escriba el análisis por nadador y el del club (analisis.json).

Solo datos verificables (tiempos, puestos, mejor marca anterior en la misma piscina, parciales, ritmo). No hay lectura ni opinión aquí:
el texto lo escribe Claude a partir de este dossier y SOLO con estas cifras.

Uso:
  python pipeline/dossier_analisis.py                    → dossier de la última competición terminada con resultados que aún no está en analisis.json
  python pipeline/dossier_analisis.py --comp 3144        → de esa competición
  python pipeline/dossier_analisis.py --salida FICHERO   → lo escribe ahí (si no, por la salida estándar)
  python pipeline/dossier_analisis.py --pendiente        → solo imprime el id de la competición pendiente (vacío si no hay)"""
import argparse, json, os, re, sys
from collections import defaultdict

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # con --raiz RUTA se puede apuntar a otra copia del repositorio (p. ej. un worktree)


def leer(nombre, defecto=None):
    try:
        with open(os.path.join(RAIZ, nombre), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def datos_web():
    html = open(os.path.join(RAIZ, 'club.html'), encoding='utf-8').read()
    i = html.index('const DATA = ') + len('const DATA = ')
    return json.JSONDecoder().raw_decode(html, i)[0]


def fmt(cs):
    m, s, c = cs // 6000, cs % 6000 // 100, cs % 100
    return f'{m}:{s:02d}.{c:02d}' if m else f'{s}.{c:02d}'


def es_relevo(nombre):
    return bool(re.search(r'\dx\d|x\s*\d', nombre, re.I))


def distancia(nombre):
    m = re.match(r'(\d+)', nombre)
    return int(m.group(1)) if m else 0


def pendiente(directo, analisis):
    cs = [c for c in directo.get('competiciones', []) if c.get('lenex') and c.get('estado') == 'terminada' and str(c['id']) not in analisis]
    cs = [c for c in cs if any(re.fullmatch(r'\d+', str(f.get('rfen', ''))) and f.get('t') for p in c['lenex']['pruebas'] for f in p['filas'])]
    cs.sort(key=lambda c: c.get('hasta') or c.get('desde') or '')
    return cs[-1] if cs else None


def dossier(c, D, P):
    sw = {str(s['id']): s for s in D['swimmers']}
    L = c['lenex']
    pool = {'25 m': '25m', '50 m': '50m'}.get(L.get('piscina'))
    parc = {}
    for pid, filas in P.get('n', {}).items():
        for x in filas:
            if x[0] == c['id']:
                parc[(pid, x[2], x[3])] = x[5]
    nads = defaultdict(lambda: {'carreras': []})
    for p in L['pruebas']:
        if es_relevo(p['nombre']):
            continue
        con_t = sorted(f['t'] for f in p['filas'] if f.get('t') and not f.get('estado'))
        for f in p['filas']:
            rfen = str(f.get('rfen', ''))
            if not re.fullmatch(r'\d+', rfen) or rfen not in sw or (not f.get('t') and not f.get('estado')):
                continue
            s = sw[rfen]
            e = next((x for x in s.get('ev', []) if x['e'] == p['nombre']), None)
            fecha = p.get('fecha') or c['desde']
            previos = sorted((x for x in (e['h'] if e else []) if not x[8] and x[2] == pool and x[0] < fecha), key=lambda x: x[0])
            mejor = min((x[1] for x in previos), default=None)
            ok = bool(f.get('t')) and not f.get('estado')
            r = {'prueba': p['nombre'], 'sexo': p['sexo'], 'fase': 'final' if re.search('final', p.get('categoria') or '', re.I) else '',
                 'estado': f.get('estado') or '', 'serie': f.get('serie'), 'calle': f.get('calle')}
            if ok:
                r.update(tiempo=fmt(f['t']), cs=f['t'], puesto=f.get('puesto'), de=len(con_t),
                         mejor_anterior=fmt(mejor) if mejor else None, dif_cs=(f['t'] - mejor) if mejor else None,
                         marca_personal=bool(mejor and f['t'] < mejor), primera_vez=mejor is None,
                         ultimas_marcas=[[x[0], fmt(x[1])] for x in previos[-4:]])
                d = distancia(p['nombre'])
                if d >= 200:
                    r['ritmo_50_cs'] = round(f['t'] / d * 50)
                acu = f.get('parc') or parc.get((rfen, p['nombre'], p['sexo']))
                if acu and len(acu) > 1 and acu[-1] == f['t']:
                    sp = [b - a for a, b in zip([0] + acu[:-1], acu)]
                    r['parciales_cs'] = sp
                    r['paso_m'] = d // len(sp) if d and d % len(sp) == 0 else None
                    h = len(sp) // 2
                    if h and len(sp) % 2 == 0:
                        r['segunda_mitad_vs_primera_cs'] = sum(sp[h:]) - sum(sp[:h])
            n = nads[rfen]
            n.update(id=rfen, nombre=s['n'], nacimiento=s.get('y'), categoria=s.get('catl') or f.get('cat'))
            n['carreras'].append(r)
    out = []
    for n in sorted(nads.values(), key=lambda z: z['nombre']):
        R = [r for r in n['carreras'] if r['estado'] == '' and 'cs' in r]
        n['resumen'] = {'carreras': len(R), 'marcas_personales': sum(r['marca_personal'] for r in R),
                        'podios': sum(1 for r in R if r.get('puesto') and r['puesto'] <= 3)}
        out.append(n)
    todas = [r for n in out for r in n['carreras'] if 'cs' in r]
    club = {'nadadores': len(out), 'carreras': len(todas), 'marcas_personales': sum(r['marca_personal'] for r in todas),
            'primeras_veces': sum(r['primera_vez'] for r in todas),
            'mejora_media_s': round(sum(-r['dif_cs'] for r in todas if r['marca_personal']) / 100 / max(1, sum(r['marca_personal'] for r in todas)), 2)}
    return {'competicion': {'id': c['id'], 'titulo': c['titulo'], 'lugar': c.get('lugar'), 'desde': c['desde'], 'hasta': c.get('hasta'), 'piscina': L.get('piscina')},
            'club': club, 'nadadores': out}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--comp'); ap.add_argument('--salida'); ap.add_argument('--pendiente', action='store_true'); ap.add_argument('--raiz')
    a = ap.parse_args()
    global RAIZ
    if a.raiz:
        RAIZ = os.path.abspath(os.path.expanduser(a.raiz))
    directo, analisis = leer('directo.json', {}), leer('analisis.json', {})
    if a.comp:
        c = next((x for x in directo.get('competiciones', []) if str(x['id']) == a.comp and x.get('lenex')), None)
    else:
        c = pendiente(directo, analisis)
    if a.pendiente:
        print(c['id'] if c else '')
        return
    if not c:
        print('Nada pendiente.', file=sys.stderr)
        sys.exit(0)
    res = dossier(c, datos_web(), leer('parciales.json', {}))
    txt = json.dumps(res, ensure_ascii=False, indent=1)
    if a.salida:
        open(a.salida, 'w', encoding='utf-8').write(txt)
        print(f"{c['id']} · {c['titulo']} · {res['club']['nadadores']} nadadores · {a.salida}")
    else:
        print(txt)


if __name__ == '__main__':
    main()
