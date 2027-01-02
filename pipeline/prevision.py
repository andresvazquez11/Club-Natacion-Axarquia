#!/usr/bin/env python3
"""Previsión de final de temporada de cada nadador del club → pipeline/prevision.json, y carreras de los referentes del club → pipeline/referentes.json. Se ejecuta en cada actualización, después de generar.py y antes de panel.mjs.
No aprende nada: usa el modelo ya entrenado (prevision_modelo.npz, ver prevision_entrenar.py). Uso: python3 pipeline/prevision.py [--fecha AAAA-MM-DD] (si no se dice, el día de los datos: el de historial.json)"""
import bisect, sys
from prevision_comun import *

def lleva(b, f):
    """franja con la misma forma y anchura, pero con el centro acabando en f (examen, 4 temporadas: un 7 % menos de error que dejarla en lo previsto en septiembre)"""
    c = b[:, 2]; n = c[0] + (f - c[0]) * (c - c[0]) / (c[-1] - c[0]) if f < c[0] and c[0] - c[-1] > .002 else np.full(len(c), f); return np.minimum.accumulate(b + (n - c)[:, None], 0)

def predecir(C, H, ch, hoy, mod):
    TEMP = str(mod['temp']); ts = S.index(TEMP); dia = min(365, max(0, (hoy - datetime.date(2013 + ts, 9, 1)).days)); A = cargar(C); O, F, al = club(C, H, ch, TEMP); B = completa(A, O, F, al); act = {i: B[i] for i, t in H['temps'].items() if i in B}
    pre, cor, hor, nac, afi = (Arboles.lee(mod, n + '_') for n in ('pre', 'cor', 'hor', 'nac', 'afi')); R = mod['R_club']; X, _, b, K = filas(act, R, ts, ts + 1, todas=True); P = {(k[0], k[2], k[3]): (p, k[4], k[5]) for p, k in zip(b + pre.predict(X), K)}
    # el modelo de toda España, con los mismos nadadores
    ids = list(act); g, y = np.array([act[i][0] for i in ids]), np.array([act[i][1] for i in ids]); M = np.stack([act[i][2] for i in ids], 1).astype(np.float32); Rn = mod['R_nac']; Z = niveles(M[:ts], Rn, g, y); U = np.fmin(Z[..., 0], Z[..., 1])
    def a_dia(dia):
        """previsión con lo nadado hasta ese día: [(clave, previsto, horquilla)]"""
        X, _, K = casos(ts, R, P, B, O, dia, futuro=False); X = np.array(X, float); h = cor.predict(X); sg = np.maximum(hor.predict(X), .004); n = np.zeros((len(ids), 18), np.float32); Bc = np.full(M[0].shape, NN, np.float32)
        for j, i in enumerate(ids):
            for d, e, k, v in O[i].get(ts, []):
                if d <= dia: n[j, e] += 1; Bc[j, e, k] = np.fmin(Bc[j, e, k], v)
        Xn, bn, p, e, k, md = filas_nac(Z, U, Rn, g, y, ts, Bc, n, dia, np.ones(M[0].shape, bool)); E = {(ids[a], int(c), int(d)): float(v) for a, c, d, v in zip(p, e, k, bn + md + nac.predict(Xn) + afi.predict(Xn))}
        L = []
        for k_, a, s in zip(K, h, sg): f = np.fmin(k_[4] + a, k_[5]); L.append((k_, (f + np.fmin(E.get((k_[0], k_[2], k_[3]), f), k_[5])) / 2, s))          # media de los dos modelos; nunca peor que lo ya nadado
        return L
    # la franja se lleva a lo previsto justo antes de que nadara la prueba este año (o a lo previsto hoy, si aún no la ha nadado): así acaba donde la previsión y no lo juzga con sus propias carreras
    pri = {}
    for i in ids:
        for d, e, k, v in O[i].get(ts, []):
            if d <= dia: pri[i, e] = min(d, pri.get((i, e), 999))
    hoy_ = a_dia(dia); antes = {(k_[0], k_[2], k_[3]): f for k_, f, _ in hoy_}
    for c in sorted(set(pri.values())):
        for k_, f, _ in a_dia(max(0, c - 1)):
            if pri.get((k_[0], k_[2])) == c: antes[k_[0], k_[2], k_[3]] = f
    T = {q: mod['franja_' + q] for q in ('peq', 'med', 'may')}; dist = collections.defaultdict(list); out = collections.defaultdict(dict); ce = lambda v: round(float(np.exp(v)))
    for q, a, M_ in A.values():
        for s in range(ts - 5, ts):
            for e, k in zip(*np.where(~np.isnan(M_[s]))): dist[q, e, k, 2014 + s - a].append(M_[s, e, k])
    for v in dist.values(): v.sort()
    for k_, f, s in hoy_:
        i, _, e, p, P0, cu, pv, ed = k_; U2 = B[i][2]
        if np.isnan(U2[ts - 1:ts + 1, e]).all(): continue                              # solo pruebas que nada (este año o el pasado)
        if dia > 330 and cu == cu: f = cu
        l = dist[act[i][0], e, p, ed]; r = {'pre': ce(P0), 'fin': ce(f), 'q': [ce(x) for x in np.fmin(f + mod['uq'] * s, cu)], 'pas': ce(pv) if pv == pv else None, 'hoy': ce(cu) if cu == cu else None, 'pct': round(100 * (1 - bisect.bisect_left(l, f) / len(l))) if len(l) >= 60 else None}
        pm = np.fmin(pv, pas(U2[ts - 1, e, 1 - p], p, B[i][0], e))
        if pm == pm: b = np.minimum.accumulate(np.array([banda(T, ed, d, pm - P0) for d in DIAS]), 0); r['b'] = [[ce(P0 + x) for x in f_] for f_ in lleva(b, antes[i, e, p] - P0)]
        out[i][EVS[e] + '|' + ('50m' if p else '25m')] = r
    return {'fecha': hoy.isoformat(), 'nNad': len(C['d']), 'dias': DIAS, 'examen': json.loads(str(mod['examen'])), 'n': out}

def referentes(C, H, ch, TEMP):
    """carreras de los nadadores del club que destacaron en cada prueba: 4 temporadas o más, desde los 12 años o antes y hasta los 14 o después"""
    ts = S.index(TEMP); A = cargar(C); C = C['d']
    Pp = collections.defaultdict(dict); nom, act, ids = {}, set(), collections.defaultdict(set)
    def pon(k, i, t, e, p, f, c): ids[k].add(i); d = Pp[k].setdefault((e, t), {}); d[p] = min(d.get(p, (9**9, '')), (c, f))
    for t, v in ch.items():
        for r in v:
            if r.get('parcial') or not r['fecha_nacimiento'] or r['estilo'] not in EI: continue
            k = (nz(r['nombre']), r['fecha_nacimiento'], r['genero']); nom.setdefault(k, ' '.join(r['nombre'].title().split())); d, mm, a = r['date'].split('/'); pon(k, str(r['profile_id']), t, r['estilo'], r['id_tipo_piscina'], f'{a}-{mm}-{d}', r['valor_original'])
    for i, t in H['temps'].items():
        if i in C and TEMP in t:
            k = (nz(C[i][0]), C[i][3], C[i][2]); nom[k] = C[i][0]; act.add(k)
            for x in t[TEMP]['m']:
                if x[1] in EI: pon(k, i, TEMP, x[1], x[3], x[0], x[2])
    dist = collections.defaultdict(list)
    for g, y, M in A.values():
        for s in range(ts):
            for e, k in zip(*np.where(~np.isnan(M[s]))): dist['MF'[g], EVS[e], '50m' if k else '25m', 2014 + s - y].append(M[s, e, k])
    for v in dist.values(): v.sort()
    def pc(k, e, p, ed, c): l = dist.get((k[2], e, p, ed), []); return 100 * (1 - bisect.bisect_left(l, np.log(c)) / len(l)) if len(l) >= 60 else None
    R = collections.defaultdict(list)
    for k, d in Pp.items():
        for e in sorted({x[0] for x in d}):
            h = []; ps = []
            for t in sorted(x[1] for x in d if x[0] == e):
                v = d[e, t]; ed = 2000 + int(t[2:]) - k[1]; q = [x for x in (pc(k, e, p, ed, c[0]) for p, c in v.items()) if x is not None]; h.append([t, *v.get('25m', (0, '')), *v.get('50m', (0, ''))])
                if q: ps.append((ed, max(q)))
            if len(h) < 4 or not ps or ps[0][0] > 12 or ps[-1][0] < 14: continue
            R[k[2] + '|' + e].append({'n': nom[k], 'y': k[1], 'act': k in act, 'ids': sorted(ids[k]), 'niv': round(sum(sorted((x[1] for x in ps if x[0] >= 13), reverse=True)[:2]) / 2), 'h': h})
    for l in R.values(): l.sort(key=lambda r: (-r['niv'] - 3 * r['act'], r['n']))
    R = {k: [r for r in l if r['niv'] >= 60][:8] for k, l in sorted(R.items())}; json.dump(R, open(os.path.join(AQUI, 'referentes.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    return R

if __name__ == '__main__':
    mod = dict(np.load(os.path.join(AQUI, 'prevision_modelo.npz'))); C, H = lee('comparar.json'), lee('historial.json'); ch = json.load(gzip.open(os.path.join(AQUI, 'club_historico.json.gz')))
    ult = max(t for v in H['temps'].values() for t in v)
    if ult > str(mod['temp']): sys.exit(f"ERROR: el modelo es de la temporada {mod['temp']} y los datos ya son de la {ult}. Hay que entrenarlo otra vez en el Mac: python3 pipeline/prevision_entrenar.py <carpeta RAW> {ult}")
    hoy = datetime.date.fromisoformat(sys.argv[sys.argv.index('--fecha') + 1]) if '--fecha' in sys.argv else datetime.datetime.strptime(H['fecha'], '%d/%m/%Y').date(); P = predecir(C, *con_postas(C, H, ch, str(mod['temp']), fichas()), hoy, mod); json.dump(P, open(os.path.join(AQUI, 'prevision.json'), 'w'), separators=(',', ':')); R = referentes(C, H, ch, str(mod['temp']))
    print(f"previsión a {hoy}: {sum(map(len, P['n'].values()))} pruebas de {len(P['n'])} nadadores; referentes en {sum(1 for l in R.values() if l)} pruebas")
    if len(P['n']) < 50: sys.exit('ERROR: muy pocos nadadores con previsión')
