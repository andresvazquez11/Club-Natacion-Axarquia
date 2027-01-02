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


def limpiar(t):
    """Texto de las observaciones automáticas de la web: sin etiquetas ni emojis."""
    t = re.sub(r'<[^>]+>', '', str(t))
    return re.sub(r'[^\w\s.,;:()%+\-−/º·–—“”«»¿?¡!\'"]', '', t).strip()


def norm(t):
    import unicodedata
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', str(t).lower()).encode('ascii', 'ignore').decode())


def clave_nombre(t):
    import unicodedata
    t = unicodedata.normalize('NFD', str(t).lower()).encode('ascii', 'ignore').decode()
    return ' '.join(sorted(re.findall(r'[a-z]+', t)))


def temporada(fecha):
    a, m = int(fecha[:4]), int(fecha[5:7])
    a0 = a if m >= 9 else a - 1
    return f'{a0 % 100:02d}{(a0 + 1) % 100:02d}'


def alias_codigos(D):
    """La RFEN a veces cambia el código de un nadador (mismo nombre, año y sexo): {código antiguo: código actual de la web}.
    Así el historial de un nadador que cambió de código no se corta (la web hace lo mismo en club.js con clavePersona)."""
    import gzip
    actuales = {}
    for s in D['swimmers']:
        actuales[(clave_nombre(s['n']), s.get('y'), s.get('g'))] = str(s['id'])
    alias = {}
    ruta = os.path.join(RAIZ, 'pipeline', 'club_historico.json.gz')
    if os.path.exists(ruta):
        with gzip.open(ruta, 'rt', encoding='utf-8') as f:
            for temp, L in json.load(f).items():
                for x in L:
                    k = (clave_nombre(x.get('nombre') or ''), x.get('fecha_nacimiento'), x.get('genero'))
                    if k in actuales and str(x['profile_id']) != actuales[k]:
                        alias[str(x['profile_id'])] = actuales[k]
    return alias


def historia_global(D, alias=None):
    """Todas las marcas de los nadadores del club desde 2013-14 (club_historico.json.gz, hasta la 25-26) y, de esta temporada, las de la web:
    {(id, prueba, piscina): [(fecha ISO, cs, competición, lugar, puesto, de)]} ordenadas por fecha."""
    import gzip
    H = defaultdict(list)
    ruta = os.path.join(RAIZ, 'pipeline', 'club_historico.json.gz')
    if os.path.exists(ruta):
        with gzip.open(ruta, 'rt', encoding='utf-8') as f:
            for temp, L in json.load(f).items():
                for x in L:
                    fd = x.get('date') or ''
                    d, m, a = fd.split('/') if fd.count('/') == 2 else (None, None, None)
                    if not d or not x.get('valor_original'):
                        continue
                    pid = str(x['profile_id']); pid = (alias or {}).get(pid, pid)
                    H[(pid, x['estilo'], x['id_tipo_piscina'])].append(
                        (f'{a}-{m}-{d}', int(x['valor_original']), x.get('competition_name') or '', x.get('location') or '', x.get('posicion'), None))
    for s in D['swimmers']:
        for e in s.get('ev', []):
            for x in e['h']:
                if x[8] or not x[1] or x[0] < '2026-09-01':
                    continue
                H[(str(s['id']), e['e'], x[2])].append((x[0], x[1], x[3], x[4], x[6], x[7]))
    for v in H.values():
        v.sort()
    return H


def contexto_competicion(c, D, H, ids_club):
    """Dónde y cuándo: ¿había competido ya el club aquí?, cómo fue esta jornada frente a las demás de la temporada, debutantes."""
    fecha = c['desde']
    lug = norm((c.get('lugar') or '').split('(')[0]) or norm(c['lenex'].get('lugar'))
    visitas = defaultdict(set)      # lugar y competición normalizados → fechas
    ncomp = defaultdict(set)        # pid → competiciones distintas
    jornadas = defaultdict(lambda: {'nad': set(), 'carr': 0, 'pb': 0, 'con_previa': 0})
    primera = {}
    for (pid, ev, pool), L in H.items():
        mejor = None
        for (f, cs, comp, loc, pu, de) in L:
            visitas[norm(loc)].add(f); visitas[norm(comp)].add(f)
            primera[pid] = min(primera.get(pid, f), f); ncomp[pid].add((f, comp))
            j = jornadas[(f, comp)]
            j['nad'].add(pid); j['carr'] += 1
            if mejor is not None:
                j['con_previa'] += 1
                if cs < mejor:
                    j['pb'] += 1
            mejor = cs if mejor is None else min(mejor, cs)
    aqui = sorted(f for l, fs in visitas.items() if lug and len(lug) > 3 and lug in l for f in fs if f < fecha)
    todas = sorted(f for fs in visitas.values() for f in fs)
    comps_aqui = sorted({f for l, fs in visitas.items() if lug and len(lug) > 3 and lug in l for f in fs if f < fecha})
    temp = temporada(fecha)
    lista = [{'fecha': f, 'competicion': comp, 'nadadores': len(j['nad']), 'carreras': j['carr'],
              'pct_marcas_personales': round(100 * j['pb'] / j['con_previa']) if j['con_previa'] else None}
             for (f, comp), j in sorted(jornadas.items()) if temporada(f) == temp and j['carr'] >= 10 and f <= fecha]
    return {'lugar': c.get('lugar'), 'instalacion': c.get('instalacion'),
            'visitas_anteriores_del_club': {'veces': len(set(aqui)), 'primera': aqui[0] if aqui else None, 'ultima': aqui[-1] if aqui else None},
            'datos_del_club_desde': todas[0] if todas else None,
            'jornadas_de_esta_temporada': lista,
            'debutantes_en_competicion': sorted(pid for pid, f in primera.items() if f == fecha and pid in ids_club),
            'primera_competicion_de_cada_nadador': {pid: primera[pid] for pid in ids_club if pid in primera},
            'competiciones_de_cada_nadador': {pid: len([1 for (f_, _c) in ncomp[pid] if f_ <= fecha]) for pid in ids_club}}


def competicion_de_archivo(cid):
    """Jornadas ya pasadas: carreras/<id>.json (filas [serie, calle, nombre, club, nac, t, parciales, puesto, estado, rfen, '', categoría, reacción]) → mismo formato que directo.json (lenex)."""
    j = leer(f'carreras/{cid}.json')
    if not j:
        return None
    pruebas = []
    for p in j.get('pruebas', []):
        filas = [{'serie': f[0], 'calle': f[1], 'n': f[2], 'club': f[3], 'nac': f[4], 't': f[5], 'parc': f[6], 'puesto': f[7], 'estado': f[8] or '', 'rfen': f[9], 'cat': f[11] if len(f) > 11 else ''} for f in p['filas']]
        pruebas.append({'id': str(p.get('num')), 'num': p.get('num'), 'nombre': p['nombre'], 'sexo': p.get('sexo'), 'fecha': p.get('fecha') or j['fecha'], 'sesion': p.get('sesion'),
                        'categoria': p.get('cat') or '', 'filas': filas})
    fechas = sorted(p['fecha'] for p in pruebas if p['fecha'])
    return {'id': j['id'], 'titulo': j['titulo'], 'desde': fechas[0] if fechas else j['fecha'], 'hasta': fechas[-1] if fechas else j['fecha'], 'lugar': (j.get('lugar') or '').title(),
            'instalacion': '', 'estado': 'terminada', 'lenex': {'piscina': {'25m': '25 m', '50m': '50 m'}.get(j.get('piscina'), j.get('piscina')), 'lugar': j.get('lugar'), 'pruebas': pruebas}}


def pendiente(directo, analisis):
    cs = [c for c in directo.get('competiciones', []) if c.get('lenex') and c.get('estado') == 'terminada' and str(c['id']) not in analisis]
    cs = [c for c in cs if any(re.fullmatch(r'\d+', str(f.get('rfen', ''))) and f.get('t') for p in c['lenex']['pruebas'] for f in p['filas'])]
    cs.sort(key=lambda c: c.get('hasta') or c.get('desde') or '')
    return cs[-1] if cs else None


def dossier(c, D, P, HI=None, actual=True):
    sw = {str(s['id']): s for s in D['swimmers']}
    AL = alias_codigos(D)
    HG = historia_global(D, AL)
    cods = lambda r: [r] + [a for a, c in AL.items() if c == r]      # códigos RFEN que ha tenido el nadador
    HI = HI or {}
    S = HI.get('temps', {}); AN = HI.get('an', {})
    L = c['lenex']
    pool = {'25 m': '25m', '50 m': '50m'}.get(L.get('piscina'))
    parc = {}
    for pid, filas in P.get('n', {}).items():
        for x in filas:
            if x[0] == c['id']:
                parc[(AL.get(pid, pid), x[2], x[3])] = x[5]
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
            hprev = [x[1] for x in HG.get((rfen, p['nombre'], pool), []) if x[0] < fecha]      # histórico completo del club (desde 2013-14), misma piscina
            if hprev:
                mejor = min(hprev) if mejor is None else min(mejor, min(hprev))
            ok = bool(f.get('t')) and not f.get('estado')
            r = {'prueba': p['nombre'], 'sexo': p['sexo'], 'fase': 'final' if re.search('final', p.get('categoria') or '', re.I) else '',
                 'estado': f.get('estado') or '', 'serie': f.get('serie'), 'calle': f.get('calle')}
            if ok:
                r.update(tiempo=fmt(f['t']), cs=f['t'], puesto=f.get('puesto'), de=len(con_t),
                         mejor_anterior=fmt(mejor) if mejor else None, dif_cs=(f['t'] - mejor) if mejor else None,
                         marca_personal=bool(mejor and f['t'] < mejor), primera_vez=mejor is None,
                         ultimas_marcas=[[x[0], fmt(x[1])] for x in previos[-4:]])
                todas = HG.get((rfen, p['nombre'], pool), [])
                r['historia_completa'] = [[x[0], fmt(x[1]), x[2][:40]] for x in todas if x[0] < fecha][-16:]
                r['primera_marca_registrada'] = [todas[0][0], fmt(todas[0][1])] if todas else None
                bt = {}
                for x in todas:
                    if x[0] < fecha:
                        bt[temporada(x[0])] = min(bt.get(temporada(x[0]), x[1]), x[1])
                r['mejor_por_temporada'] = {k: fmt(v) for k, v in sorted(bt.items())}
                r['veces_nadada_antes'] = sum(1 for x in todas if x[0] < fecha)
                tt = temporada(fecha)
                antes_t = [x[1] for x in todas if x[0] < fecha and temporada(x[0]) == tt]
                r['mejor_de_esta_temporada_antes'] = fmt(min(antes_t)) if antes_t else None
                prev_t = f"{int(tt[:2]) - 1:02d}{int(tt[2:]) - 1:02d}"
                pt = ((S.get(rfen, {}).get(prev_t) or {}).get('ev', {}).get(p['nombre']) or {}).get('pl', {}).get(pool)
                r['mejor_temporada_anterior'] = fmt(pt) if pt else None
                if mejor and todas:
                    r['mejora_total_desde_su_primera_marca_cs'] = f['t'] - todas[0][1]
                # el ranking de la web es el de la MEJOR marca del nadador en la prueba: solo vale para esta carrera si esa mejor marca es la de hoy
                # (si su mejor marca es la primera posta de un relevo, el ranking va con su mejor marca individual: e['ri'])
                m_rk = (e.get('ri') if e.get('posta') else e) if e else None
                es_hoy = bool(m_rk) and m_rk.get('cs') == f['t'] and m_rk.get('date') == fecha
                rk = {k: v[:2] for k, v in ((e or {}).get('rk', {}).get('y') or {}).items()}
                if es_hoy:
                    r['ranking_en_su_ano_con_esta_marca'] = rk
                    r['puesto_en_el_club_en_la_prueba'] = (e or {}).get('cl')
                elif m_rk:
                    r['su_mejor_marca_en_la_prueba'] = {'tiempo': fmt(m_rk['cs']), 'fecha': m_rk.get('date'), 'ranking_en_su_ano_con_ella': rk}
                clas = sorted(f2['t'] for f2 in p['filas'] if f2.get('t') and not f2.get('estado'))
                if clas:
                    r['ganador_t'] = fmt(clas[0]); r['a_cs_del_ganador'] = f['t'] - clas[0]
                    if len(clas) >= 3:
                        r['a_cs_del_podio'] = max(0, f['t'] - clas[2])
                ant_p = [x for cod in cods(rfen) for x in P.get('n', {}).get(cod, []) if x[2] == p['nombre'] and x[3] == p['sexo'] and x[0] != c['id'] and x[5] and len(x[5]) > 1]
                if ant_p:
                    r['parciales_carreras_anteriores'] = [[x[1], fmt(x[4]), [b - a_ for a_, b in zip([0] + x[5][:-1], x[5])]] for x in ant_p[-2:]]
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
            if 'perfil' not in n:
                a_ = AN.get(rfen, {})
                otros = cods(rfen)[1:]
                tope = temporada(c['desde'])      # jornadas pasadas: solo lo que había hasta esa fecha
                temps = sorted({t for cod in cods(rfen) for t in S.get(cod, {}).keys() if actual or t <= tope} | {temporada(x[0]) for (pid_, _e, _p), L_ in HG.items() if pid_ == rfen for x in L_ if actual or x[0] <= c['desde']})
                # mismo nombre con otro año de nacimiento o sexo (¿errata de la RFEN?): se avisa, no se unen
                dup = sorted({str(q['id']) for q in D['swimmers'] if str(q['id']) != rfen and clave_nombre(q['n']) == clave_nombre(s['n'])})
                obs = {k: [limpiar(x[1]) for x in a_.get(k, [])] for k in ('evo', 'bueno', 'comp')}
                if not actual:      # jornada pasada: las frases de la web describen el estado de HOY, no el de entonces
                    obs = {k: [] for k in obs}
                if otros and actual:      # la web solo ve el código actual: sus frases sobre «temporadas con marcas» y progresión quedarían cortas
                    obs = {k: [t for t in v if not re.search(r'temporadas|Nivel medio|Mayor mejora|mayor salto|mejoró \d+ de|Pruebas nuevas', t)] for k, v in obs.items()}
                n['perfil'] = {'temporadas_con_marcas': temps, 'otros_codigos_rfen': otros, 'posible_duplicado_sin_unir': dup,
                               'observaciones_de_la_web': obs,
                               'pruebas_distintas_con_marcas': len(s.get('ev', []))}
            n['carreras'].append(r)
    out = []
    # quien no tiene ninguna carrera con tiempo (solo baja, no presentado, descalificación…) no entra en el análisis
    nads = {k: v for k, v in nads.items() if any('cs' in r for r in v['carreras'])}      # sin ninguna carrera con tiempo no hay nada que analizar (solo descalificaciones, bajas…)
    for n in sorted(nads.values(), key=lambda z: z['nombre']):
        R = [r for r in n['carreras'] if r['estado'] == '' and 'cs' in r]
        n['resumen'] = {'carreras': len(R), 'marcas_personales': sum(r['marca_personal'] for r in R),
                        'podios': sum(1 for r in R if r.get('puesto') and r['puesto'] <= 3)}
        out.append(n)
    todas = [r for n in out for r in n['carreras'] if 'cs' in r]
    club = {'nadadores': len(out), 'carreras': len(todas), 'marcas_personales': sum(r['marca_personal'] for r in todas),
            'primeras_veces': sum(r['primera_vez'] for r in todas),
            'mejora_media_s': round(sum(-r['dif_cs'] for r in todas if r['marca_personal']) / 100 / max(1, sum(r['marca_personal'] for r in todas)), 2)}
    ctx = contexto_competicion(c, D, HG, set(nads))
    for n in out:
        n['perfil']['primera_competicion'] = ctx['primera_competicion_de_cada_nadador'].get(n['id'])
        n['perfil']['competiciones_totales'] = ctx['competiciones_de_cada_nadador'].get(n['id'])
    mayores = sorted((r for n in out for r in n['carreras'] if r.get('dif_cs') is not None and r['marca_personal']), key=lambda r: r['dif_cs'])
    nombre_de = {n['id']: n['nombre'] for n in out}
    club['mayores_mejoras'] = [{'nadador': n['nombre'], 'prueba': r['prueba'], 'segundos': round(-r['dif_cs'] / 100, 2)} for n in out for r in n['carreras'] if r.get('dif_cs') is not None and r['marca_personal'] and r['dif_cs'] <= sorted(x['dif_cs'] for m in out for x in m['carreras'] if x.get('dif_cs') is not None and x['marca_personal'])[min(7, len(mayores) - 1)]]
    club['pct_marcas_personales'] = round(100 * club['marcas_personales'] / max(1, sum(1 for r in todas if r.get('mejor_anterior'))))
    return {'competicion': {'id': c['id'], 'titulo': c['titulo'], 'lugar': c.get('lugar'), 'desde': c['desde'], 'hasta': c.get('hasta'), 'piscina': L.get('piscina')},
            'contexto': ctx, 'club': club, 'nadadores': out}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--comp'); ap.add_argument('--salida'); ap.add_argument('--pendiente', action='store_true'); ap.add_argument('--raiz')
    ap.add_argument('--archivo', action='store_true', help='jornada pasada: se lee de carreras/<id>.json en vez de directo.json')
    a = ap.parse_args()
    global RAIZ
    if a.raiz:
        RAIZ = os.path.abspath(os.path.expanduser(a.raiz))
    directo, analisis = leer('directo.json', {}), leer('analisis.json', {})
    if a.comp and a.archivo:
        c = competicion_de_archivo(a.comp)
    elif a.comp:
        c = next((x for x in directo.get('competiciones', []) if str(x['id']) == a.comp and x.get('lenex')), None)
    else:
        c = pendiente(directo, analisis)
    if a.pendiente:
        print(c['id'] if c else '')
        return
    if not c:
        print('Nada pendiente.', file=sys.stderr)
        sys.exit(0)
    res = dossier(c, datos_web(), leer('parciales.json', {}), leer('historial.json', {}), actual=not a.archivo)
    txt = json.dumps(res, ensure_ascii=False, indent=1)
    if a.salida:
        open(a.salida, 'w', encoding='utf-8').write(txt)
        print(f"{c['id']} · {c['titulo']} · {res['club']['nadadores']} nadadores · {a.salida}")
    else:
        print(txt)


if __name__ == '__main__':
    main()
