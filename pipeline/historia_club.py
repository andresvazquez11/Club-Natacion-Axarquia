#!/usr/bin/env python3
"""Genera historia_club.json (raíz): texto narrado (pipeline/historia_club_texto.json, escrito por IA) + los datos que pintan los
gráficos de la página «La historia del CNA» (calculados con pipeline/dossier_historia.py). Uso: python3 pipeline/historia_club.py"""
import json, os, sys, datetime
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import dossier_historia as D

def main():
    d = D.construir()
    texto = json.load(open(os.path.join(AQUI, 'historia_club_texto.json'), encoding='utf-8'))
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
    # promesas: nadadores de Prebenjamín/Benjamín/Alevín del curso actual con más pruebas entre los primeros de España, Andalucía y Málaga
    cur = dd['historia'][-1]['det']; nad = {r[0]: r for r in cur['nad']}
    joven = {p for p, r in nad.items() if r[4] in ('PRE', 'BEN', 'ALE')}
    t10, an3 = {}, {}
    for pid, ev, pos, pts, cs in cur['t10']:
        if pid in joven: t10.setdefault(pid, []).append([pos, ev, cs])
    for pid, ev, pos, cs in cur['an3']:
        if pid in joven: an3.setdefault(pid, []).append([pos, ev, cs])
    nrec = {}
    for k, l in dd['recs'].items():
        g, c, ev, pl = k.split('|')
        if not c.startswith('E') and l and l[0][0] in joven: nrec[l[0][0]] = nrec.get(l[0][0], 0) + 1
    def punt(p): return len(t10.get(p, [])) * 3 + len(an3.get(p, [])) * 2 + nad[p][7]
    futuro = []
    for p in sorted(joven, key=lambda p: (-punt(p), nad[p][1]))[:8]:
        r = nad[p]
        futuro.append({'pid': p, 'nombre': r[1], 'nacido': r[2], 'cat': r[4], 'g': r[3], 't10': sorted(t10.get(p, []))[:3], 'an3': sorted(an3.get(p, []))[:3], 'ma1': r[7], 'records': nrec.get(p, 0),
                       'ej': ['F' if r[3] == 'F' else 'M', r[4], '25m', (sorted(t10.get(p, []) or an3.get(p, []) or [[0, '50 Libre', 0]])[0][1])]})
    out['datos']['futuro'] = futuro
    ruta = os.path.join(os.path.dirname(AQUI), 'historia_club.json')
    json.dump(out, open(ruta, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('historia_club.json:', os.path.getsize(ruta), 'bytes')

if __name__ == '__main__': main()
