#!/usr/bin/env python3
"""Genera historia_club.json (raíz): texto narrado (pipeline/historia_club_texto.json, escrito por IA) + los datos que pintan los
gráficos de la página «La historia del CNA» (calculados con pipeline/dossier_historia.py). Uso: python3 pipeline/historia_club.py"""
import json, os, sys, datetime
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import dossier_historia as D


MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
CATS = {'PRE': 'prebenjamín', 'BEN': 'benjamín', 'ALE': 'alevín', 'INF': 'infantil', 'JUN': 'júnior', 'ABS': 'absoluto'}

def _fecha(f):
    y, m, dd = f.split('-')
    return f'{int(dd)} de {MESES[int(m) - 1]} de {y}'

def curiosidades(D_):
    """«Dato de la semana»: una curiosidad por semana, siempre calculada con los datos (sin IA). La portada del Club enseña una distinta cada semana."""
    L = []
    def add(e, t, x, pid=None, ej=None):
        L.append({'e': e, 't': t, 'x': x, 'pid': pid, 'ej': ej})
    for a in D_['antiguos'][:6]:
        quien = a['nombre'] + (', que sigue en el club,' if a['sigue'] else ', que ya no compite con el club,')
        add('⏳', 'Un récord del club que resiste', f"El {_fecha(a['fecha'])}, {quien} firmó {a['tiempo']} en {a['prueba']} {CATS.get(a['cat'], a['cat'].lower()) if len(a['cat']) == 3 else a['cat'].lower()} ({a['piscina']}). Nadie del club lo ha superado desde entonces.", None, a['ej'])
    for r in D_['reyes'][:6]:
        es = r['es']; oros = f", con {es[0]} oros de España" if es[0] else ''
        add('👑', 'Guardianes de los récords del club', f"{r['nombre']} (generación de {r['nacido']}) guarda {r['records']} récords vigentes del club{oros}. " + (f"Compite con el CNA desde la {r['desde']}." if r['sigue'] else f"Compitió con el CNA de la {r['desde']} a la {r['hasta']}."), r['pid'], r['ej'])
    ra = D_['records_por_ano']; mejor = max(ra, key=lambda k: ra[k])
    add('🧱', 'El año de los récords del club', f"{mejor} es el año con más récords del club aún vigentes: {ra[mejor]} mejores marcas históricas internas que siguen en pie.")
    T = D_['temporadas']; pico = max(T, key=lambda x: x['n'])
    add('📈', 'El club más grande', f"La temporada con más nadadores fue la {pico['t']}: {pico['n']} ({pico['m']} chicos y {pico['f']} chicas) en {pico['comps']} competiciones.")
    pr = max(T, key=lambda x: x['es_pod'] + x['an_pod'])
    add('🥇', 'La temporada de los podios', f"La {pr['t']} es la de más podios en campeonatos de Andalucía y de España: {pr['es_pod'] + pr['an_pod']} ({pr['an_pod']} andaluces y {pr['es_pod']} de España).")
    add('🇪🇸', 'Oro de España', f"El club suma {D_['es_oros_total']} oros en campeonatos de España y {D_['an_oros_total']} en campeonatos de Andalucía desde que hay registros.")
    for v in D_['veteranos'][:3]:
        add('🟢' if v['sigue'] else '⭐', 'Veteranía', f"{v['nombre']} (generación de {v['nacido']}) ha competido {v['temporadas']} temporadas con el club" + (' y sigue en el agua.' if v['sigue'] else '.'))
    for f in D_.get('futuro', [])[:6]:
        if f['top']:
            p = f['top'][0]
            add('🌟', 'Promesa del club', f"{f['nombre']} (generación de {f['nacido']}) fue {p[0]}º de España entre los de su año en {p[1]} en la {p[3][:2]}-{p[3][2:]}. Puesto de una temporada pasada: las clasificaciones se mueven.", f['pid'], f['ej'])
    add('📚', 'Los números', f"En total han nadado con el CNA {D_['nadadores_total']} deportistas desde 2013-14, y hoy el club conserva {D_['records_total']} récords internos vigentes (sus mejores marcas históricas).")
    return L

def calcular(texto_ruta=None):
    """Devuelve (out, dossier): out = lo que lee la web (texto + datos); dossier = el dossier completo para el agente y el verificador."""
    d = D.construir()
    texto = json.load(open(texto_ruta or os.path.join(AQUI, 'historia_club_texto.json'), encoding='utf-8'))
    dd, H = D.cargar()
    H = {k: v for k, v in H.items()}
    ts = d['temporadas']
    reyes = []
    medal = {m['nombre']: m for m in d['medallistas']}
    for r in d['reyes_de_records'][:12]:
        m = medal.get(r['nombre'], {})
        reyes.append({'pid': r['pid'], 'ej': r['ej'], 'nombre': r['nombre'], 'records': r['records_vigentes'], 'sigue': r['sigue'], 'nacido': r['nacido'],
                      'desde': r['temporadas'][0] if r['temporadas'] else '', 'hasta': r['temporadas'][-1] if r['temporadas'] else '',
                      'es': [m.get('espana_oro', 0), m.get('espana_plata', 0), m.get('espana_bronce', 0)],
                      'an': [m.get('andalucia_oro', 0), m.get('andalucia_plata', 0), m.get('andalucia_bronce', 0)]})
    antiguos = [{'ej': [r['g'], r['ckey'], r['piscina'], r['prueba']], 'fecha': r['fecha'], 'nombre': r['nombre'], 'cat': r['cat'], 'prueba': r['prueba'], 'piscina': r['piscina'], 'tiempo': r['tiempo'], 'sigue': r['sigue_en_el_club']}
                for r in d['records_mas_antiguos'] if True][:10]
    # los más antiguos que siguen en manos de alguien en activo
    act = [r for r in sorted((x for x in d['records_mas_antiguos']), key=lambda z: z['fecha'])]
    out = {
        'generado': datetime.date.today().isoformat(), 'temporada': d['temporada_actual'],
        'titulo': texto['titulo'], 'subtitulo': texto['subtitulo'], 'intro': texto['intro'], 'capitulos': texto['capitulos'],
        'datos': {
            'temporadas': [{'t': t['t'], 'n': t['nadadores'], 'm': t['chicos'], 'f': t['chicas'], 'comps': d['competiciones_por_temporada'].get(t['t']),
                            'es_oro': (t['cto_espana'] or {}).get('oro', 0), 'es_pod': (t['cto_espana'] or {}).get('pod', 0),
                            'an_oro': (t['cto_andalucia'] or {}).get('oro', 0), 'an_pod': (t['cto_andalucia'] or {}).get('pod', 0)} for t in ts],
            'nadadores_total': len({r[0] for h in H.values() for r in h['det']['nad']} | {s['id'] for s in dd['swimmers']}),
            'records_total': d['records_vigentes_total'], 'records_por_ano': d['records_por_ano'],
            'reyes': reyes, 'antiguos': antiguos,
            'es_oros_total': sum((t['cto_espana'] or {}).get('oro', 0) for t in ts), 'an_oros_total': sum((t['cto_andalucia'] or {}).get('oro', 0) for t in ts),
            'veteranos': [{'nombre': v[0], 'temporadas': v[1], 'sigue': v[2], 'nacido': v[3]} for v in d['veteranos'][:6]],
        }}
    # promesas: nadadores de Prebenjamín/Benjamín/Alevín de hoy, por su HISTORIAL (temporadas cerradas 21-22 a 25-26): mejores puestos de España
    # entre los nacidos en su año, podios en campeonatos y récords. No se usa lo que va de curso (pocas competiciones, puestos provisionales).
    cur = d['temporada_actual'].replace('-', '')
    SEAS = tuple(sorted(k for k in H if k < cur))[-5:]      # las cinco últimas temporadas CERRADAS
    corte = '20' + cur[:2] + '-09-01'      # lo anterior al inicio del curso actual
    joven = {s['id']: s for s in dd['swimmers'] if s['cat'] in ('PRE', 'BEN', 'ALE')}
    mejor = {}
    def poner(pid, ev, pos, cs, ss):
        c = mejor.setdefault(pid, {}).get(ev)
        if c is None or pos < c[0] or (pos == c[0] and ss > c[3]): mejor[pid][ev] = [pos, ev, cs, ss]
    for pid, s in joven.items():
        for e in s['ev']:
            r = ((e.get('rk') or {}).get('y') or {}).get('es')
            m = e['ri'] if e.get('posta') else e          # el puesto es el de su marca individual
            if r and r[2] >= 20 and m['date'] < corte: poner(pid, e['e'], r[0], m['cs'], m['ss'].replace('-', ''))
    for ss in SEAS:
        for pid, ev, pos, pts, cs in H[ss]['det']['t10']:
            if pid in joven: poner(pid, ev, pos, cs, ss)
    pod = {}
    for ss in SEAS:
        for fecha, pid, ev, pos, tot, niv, comp in H[ss]['det']['cto']:
            if pid in joven and pos <= 3:
                q = pod.setdefault(pid, {'es': 0, 'an': 0}); q[niv if niv in q else 'an'] += 1
    nrec = {}
    for k, l in dd['recs'].items():
        g, c, ev, pl = k.split('|')
        if not c.startswith('E') and l and l[0][0] in joven: nrec[l[0][0]] = nrec.get(l[0][0], 0) + 1
    def punt(p):
        v = [x[0] for x in mejor.get(p, {}).values() if x[0] <= 10]
        return sum(4 if q <= 3 else 3 if q <= 6 else 2 for q in v) + 3 * pod.get(p, {}).get('es', 0) + min(pod.get(p, {}).get('an', 0), 4) + min(nrec.get(p, 0), 4)
    futuro = []
    for p in sorted(joven, key=lambda p: (-punt(p), joven[p]['n'])):
        if punt(p) < 7 or len(futuro) >= 8: break
        s = joven[p]
        top = sorted([x for x in mejor.get(p, {}).values() if x[0] <= 10])[:3]
        futuro.append({'pid': p, 'nombre': s['n'], 'nacido': s['y'], 'cat': s['cat'], 'top': top, 'es_pod': pod.get(p, {}).get('es', 0), 'an_pod': pod.get(p, {}).get('an', 0), 'records': nrec.get(p, 0),
                       'ej': [s['g'], s['cat'], '25m', top[0][1] if top else '50 Libre']})
    out['datos']['futuro'] = futuro
    # cifras derivadas que el texto suele citar: así el verificador y el agente las tienen a la vista
    act = {s['id'] for s in dd['swimmers']}
    porsexo, activos, lista = {'F': 0, 'M': 0}, 0, {}
    for k, l in dd['recs'].items():
        g, c, ev, pl = k.split('|')
        if c.startswith('E') or not l: continue
        porsexo[g] = porsexo.get(g, 0) + 1
        activos += l[0][0] in act
        lista.setdefault((l[0][0], l[0][3]), []).append([ev, pl, c, D.tfmt(l[0][1]), l[0][2]])
    pods = {t['t']: (t['cto_espana'] or {}).get('pod', 0) + (t['cto_andalucia'] or {}).get('pod', 0) for t in ts}
    d['cifras_derivadas'] = {
        'records_por_sexo': porsexo, 'records_en_manos_de_nadadores_del_club': activos, 'records_en_manos_de_quien_ya_no_esta': sum(porsexo.values()) - activos,
        'podios_espana_mas_andalucia_por_temporada': pods,
        'records_vigentes_por_nadador': {n: sorted(v, key=lambda x: x[4]) for (p, n), v in sorted(lista.items(), key=lambda kv: -len(kv[1]))}}
    out['datos']['curiosidades'] = curiosidades(out['datos'])
    return out, d

def main():
    args = sys.argv[1:]
    ruta_texto = args[args.index('--texto') + 1] if '--texto' in args else None
    out, d = calcular(ruta_texto)
    if '--dossier' in args:      # para el agente de la nube y el verificador: dossier completo + datos de los gráficos
        json.dump({'dossier': d, 'datos': out['datos'], 'temporada': out['temporada']}, open(args[args.index('--dossier') + 1], 'w', encoding='utf-8'), ensure_ascii=False)
        return
    ruta = os.path.join(os.path.dirname(AQUI), 'historia_club.json')
    json.dump(out, open(ruta, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('historia_club.json:', os.path.getsize(ruta), 'bytes')

if __name__ == '__main__': main()
