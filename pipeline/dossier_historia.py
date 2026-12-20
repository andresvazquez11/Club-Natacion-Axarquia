#!/usr/bin/env python3
"""Dossier de la historia del club para el análisis narrado (solo datos que ya publica la web: récords, historia por temporada y campeonatos).
Uso: python3 pipeline/dossier_historia.py [--salida FICHERO]
Entradas: club.html (DATA embebida) y pipeline/historia_base.json.gz (listas completas por temporada)."""
import json, gzip, sys, os, collections
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def cargar():
    t = open(os.path.join(RAIZ, 'club.html'), encoding='utf-8').read()
    d = json.JSONDecoder().raw_decode(t.split('const DATA = ')[1])[0]
    H = json.load(gzip.open(os.path.join(RAIZ, 'pipeline', 'historia_base.json.gz'), 'rt', encoding='utf-8'))
    return d, H

def tfmt(cs):
    m, r = divmod(cs, 6000); s, c = divmod(r, 100)
    return (f'{m}:{s:02d},{c:02d}' if m else f'{s},{c:02d}')

def temp(t): return f'{t[:2]}-{t[2:]}'

def construir():
    d, H = cargar()
    hist = {h['t']: h for h in d['historia']}
    cur = d['historia'][-1]['t']
    if cur not in H and d['historia'][-1].get('det'): H = dict(H, **{cur: {'det': d['historia'][-1]['det']}})   # la temporada en curso
    nombres, nac = {}, {}
    seasons_of = collections.defaultdict(list)
    for t, h in H.items():
        for r in h['det']['nad']:
            nombres[r[0]] = r[1]; nac[r[0]] = r[2]
            seasons_of[r[0]].append(t)
    for s in d['swimmers']:
        nombres[s['id']] = s['n']; nac[s['id']] = s['y']; seasons_of[s['id']].append(cur) if cur not in seasons_of[s['id']] else None
    activos = {s['id'] for s in d['swimmers']}

    # temporadas
    temporadas = []
    for t, h in hist.items():
        cto = h.get('cto') or {}
        temporadas.append({'t': temp(t), 'nadadores': h['n'], 'chicos': h['M'], 'chicas': h['F'], 'top10_espana': h['t10'], 'top3_andalucia': h['an3'],
                           'marcas_personales': h['ma1'], 'cto_espana': cto.get('es'), 'cto_andalucia': cto.get('an'),
                           'categorias': {k: v['n'] for k, v in h['cats'].items()}})

    # récords vigentes (#1 por sexo/categoría/prueba/piscina; solo categorías de edad, no las E9/E11…)
    cats = {'PRE': 'Prebenjamín', 'BEN': 'Benjamín', 'ALE': 'Alevín', 'INF': 'Infantil', 'JUN': 'Junior', 'ABS': 'Absoluto'}
    records = []
    for k, lista in d['recs'].items():
        g, c, ev, pl = k.split('|')
        if c not in cats or not lista: continue
        r = lista[0]
        records.append({'g': g, 'ckey': c, 'cat': cats[c], 'prueba': ev, 'piscina': pl, 'pid': r[0], 'nombre': r[3], 'tiempo': tfmt(r[1]), 'cs': r[1], 'fecha': r[2],
                        'sigue_en_el_club': r[0] in activos, 'nacido': r[4], 'segundo': (lista[1][3], tfmt(lista[1][1])) if len(lista) > 1 else None})
    por_nad = collections.defaultdict(list)
    for r in records: por_nad[r['pid']].append(r)
    reyes = sorted(por_nad.items(), key=lambda kv: -len(kv[1]))
    reyes = [{'pid': p, 'ej': (lambda z: [z['g'], z['ckey'], z['piscina'], z['prueba']])(sorted(v, key=lambda z: z['fecha'])[0]), 'nombre': nombres.get(p, v[0]['nombre']), 'records_vigentes': len(v), 'sigue': p in activos, 'nacido': nac.get(p),
              'temporadas': [temp(x) for x in sorted(seasons_of.get(p, []))],
              'ejemplos': [f"{x['prueba']} {x['piscina']} {x['cat']} {x['tiempo']} ({x['fecha']})" for x in sorted(v, key=lambda z: z['fecha'])[:6]]} for p, v in reyes[:25]]
    por_anio = collections.Counter(r['fecha'][:4] for r in records)
    antiguos = sorted(records, key=lambda r: r['fecha'])[:25]
    recientes = sorted(records, key=lambda r: r['fecha'], reverse=True)[:25]

    # campeonatos (det.cto: [fecha, pid, prueba, puesto, total, nivel, competición]) por temporada
    medallas = collections.defaultdict(lambda: collections.Counter())
    oros_es = []
    for t, h in H.items():
        for fecha, pid, ev, pos, tot, niv, comp in h['det']['cto']:
            if pos <= 3: medallas[pid][(niv, pos)] += 1
            if niv == 'es' and pos <= 3: oros_es.append({'temporada': temp(t), 'fecha': fecha, 'nombre': nombres.get(pid, str(pid)), 'prueba': ev, 'puesto': pos, 'participantes': tot, 'competicion': comp, 'sigue': pid in activos})
    medallistas = []
    for pid, c in medallas.items():
        medallistas.append({'nombre': nombres.get(pid, str(pid)), 'sigue': pid in activos, 'nacido': nac.get(pid),
                            'espana_oro': c[('es', 1)], 'espana_plata': c[('es', 2)], 'espana_bronce': c[('es', 3)],
                            'andalucia_oro': c[('an', 1)], 'andalucia_plata': c[('an', 2)], 'andalucia_bronce': c[('an', 3)],
                            'temporadas': [temp(x) for x in sorted(seasons_of.get(pid, []))]})
    medallistas.sort(key=lambda m: (-(m['espana_oro'] * 100 + m['espana_plata'] * 10 + m['espana_bronce']), -(m['andalucia_oro'] * 100 + m['andalucia_plata'] * 10 + m['andalucia_bronce'])))

    # quién se fue: con récords vigentes o medallas y ya no está
    se_fueron = [m for m in medallistas if not m['sigue']][:30]
    records_de_quien_se_fue = [{'nombre': nombres.get(p, v[0]['nombre']), 'records_vigentes': len(v), 'ultima_temporada': temp(max(seasons_of[p])) if seasons_of.get(p) else None,
                                'ejemplos': [f"{x['prueba']} {x['piscina']} {x['cat']} {x['tiempo']} ({x['fecha']})" for x in sorted(v, key=lambda z: z['fecha'])[:5]]}
                               for p, v in por_nad.items() if p not in activos]
    records_de_quien_se_fue.sort(key=lambda x: -x['records_vigentes'])

    # veteranos: más temporadas en el club
    veteranos = sorted(((nombres.get(p, str(p)), len(set(s)), p in activos, nac.get(p), temp(min(s)), temp(max(s))) for p, s in seasons_of.items()), key=lambda x: -x[1])[:15]
    # los que hoy lideran récords o medallas
    hoy = [m for m in medallistas if m['sigue']][:15]
    hoy_reyes = [r for r in reyes if r['sigue']][:12]
    # competiciones y marcas globales
    comps = {temp(t): len(h['det']['comps']) for t, h in H.items()}
    return {'club': 'Club Natación Axarquía', 'temporada_actual': temp(cur), 'primera_temporada_con_datos': temp(min(hist)), 'temporadas': temporadas,
            'records_vigentes_total': len(records), 'records_por_ano': dict(sorted(por_anio.items())), 'records_mas_antiguos': antiguos, 'records_mas_recientes': recientes,
            'reyes_de_records': reyes, 'reyes_de_records_activos': hoy_reyes, 'records_de_quien_se_fue': records_de_quien_se_fue[:25],
            'medallistas': medallistas[:40], 'medallistas_activos': hoy, 'se_fueron_con_medallas': se_fueron, 'medallas_espana': sorted(oros_es, key=lambda x: x['fecha']),
            'veteranos': veteranos, 'competiciones_por_temporada': comps, 'nota': 'Datos RFEN desde 2013-14. Los códigos RFEN duplicados pueden partir el historial de algún nadador.'}

if __name__ == '__main__':
    o = construir()
    s = json.dumps(o, ensure_ascii=False, indent=1)
    if '--salida' in sys.argv: open(sys.argv[sys.argv.index('--salida') + 1], 'w', encoding='utf-8').write(s)
    else: print(s)
