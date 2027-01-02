"""Piezas comunes del modelo de predicción (solo numpy). Lo usan prevision.py (predice, en cada actualización) y prevision_entrenar.py (aprende, una vez por temporada).
Todo va en logaritmos del tiempo: un error de 0,03 es un 3 %. Las temporadas son índices de S (0 = 13-14); los días cuentan desde el 1 de septiembre."""
import collections, datetime, gzip, json, os, unicodedata, warnings, numpy as np
from piscinas import pasar
warnings.filterwarnings('ignore', category=RuntimeWarning)
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(AQUI)
S = [f'{a:02d}{a + 1:02d}' for a in range(13, 40)]
EVS = ['50 Libre','100 Libre','200 Libre','400 Libre','800 Libre','1500 Libre','50 Espalda','100 Espalda','200 Espalda','50 Braza','100 Braza','200 Braza','50 Mariposa','100 Mariposa','200 Mariposa','100 Estilos','200 Estilos','400 Estilos']
EI = {e: i for i, e in enumerate(EVS)}; DIST = [int(e.split()[0]) for e in EVS]; EST = [['Libre','Espalda','Braza','Mariposa','Estilos'].index(e.split()[1]) for e in EVS]
N = float('nan')
CORTES = (60, 112, 150, 210, 260)       # días de la temporada con los que aprende: fin oct, 22 dic, fin ene, fin mar, mediados may
QS = (.1, .25, .5, .75, .9); DIAS = list(range(30, 331, 30)); NQ = np.linspace(.01, .99, 21); PANDEMIA = 6
nz = lambda s: ' '.join(sorted(unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().upper().split()))
lee = lambda f: json.load(open(os.path.join(RAIZ, f), encoding='utf-8'))
pas = lambda v, k, g, e: (lambda r: np.log(r) if r else N)(pasar(int(round(np.exp(v))), ('25m', '50m')[1 - k], ('25m', '50m')[k], 'MF'[g], EVS[e])) if v == v else N

# ── datos ──
def cargar(C):
    """comparar.json → {id: (sexo, año, marcas[temporada, prueba, piscina])}"""
    A = {}
    for i, t in C['t'].items():
        M = np.full((len(S), 18, 2), N)
        for s, evs in t.items():
            for e, v in evs.items():
                if s in S and e in EI:
                    for k in (0, 1):
                        if v[k]: M[S.index(s), EI[e], k] = np.log(v[k])
        A[i] = (0 if C['d'][i][2] == 'M' else 1, C['d'][i][3], M)
    return A

def club(C, H, ch, temp):
    """carreras con fecha de los nadadores del club: {id: {temporada: [(día, prueba, piscina, log)]}}, ficha {id: (sexo, año)} y {código antiguo: código actual} (la RFEN a veces cambia el código: es la misma persona)"""
    O = collections.defaultdict(lambda: collections.defaultdict(list)); F = {}; act = {(nz(C['d'][i][0]), C['d'][i][3], C['d'][i][2]): i for i, t in H['temps'].items() if i in C['d']}; al = {}
    for i, d in C['d'].items():
        j = act.get((nz(d[0]), d[3], d[2]))
        if j and j != i: al[i] = j
    def pon(i, s, f, e, p, v): O[i][s].append(((f - datetime.date(2013 + s, 9, 1)).days, EI[e], int(p == '50m'), np.log(v)))
    for t, v in ch.items():
        if t not in S: continue
        for r in v:
            if r.get('parcial') or r['estilo'] not in EI or not r['fecha_nacimiento']: continue
            i = str(r['profile_id']); j = act.get((nz(r['nombre']), r['fecha_nacimiento'], r['genero']))
            if j and j != i: al[i] = j; i = j
            F[i] = (0 if r['genero'] == 'M' else 1, r['fecha_nacimiento']); d, m, a = r['date'].split('/'); pon(i, S.index(t), datetime.date(int(a), int(m), int(d)), r['estilo'], r['id_tipo_piscina'], r['valor_original'])
    for i, t in H['temps'].items():
        if temp in t and i in C['d']:
            F.setdefault(i, (0 if C['d'][i][2] == 'M' else 1, C['d'][i][3]))
            for m in t[temp]['m']:
                if m[1] in EI: pon(i, S.index(temp), datetime.date.fromisoformat(m[0]), m[1], m[3], m[2])
    return O, F, al

def fichas():
    """los nadadores de club.html, con sus carreras (las primeras postas de relevo llevan el nombre del relevo en la posición 11)"""
    h = open(os.path.join(RAIZ, 'club.html'), encoding='utf-8').read(); return json.JSONDecoder().raw_decode(h, h.index('const DATA = ') + 13)[0]['swimmers']

def con_postas(C, H, ch, temp, nadadores):
    """copias de H y ch con las primeras postas de relevo, que son marca oficial: historial.json solo lleva las individuales (de ahí salen los rankings). Solo para predecir"""
    H = {**H, 'temps': dict(H['temps'])}; ch = dict(ch)
    for s in nadadores:
        i = str(s['id'])
        if i not in C['d'] or i not in H['temps']: continue
        for e in s['ev']:
            for x in e['h']:
                if len(x) <= 11 or not x[11]: continue
                a, m, d = x[0].split('-'); c = int(a) - (int(m) < 9); t = f'{c % 100:02d}{(c + 1) % 100:02d}'
                if t == temp: v = H['temps'][i].get(t, {}); H['temps'][i] = {**H['temps'][i], t: {**v, 'm': v.get('m', []) + [[x[0], e['e'], x[1], x[2], x[3], x[4], x[5], None, None]]}}
                elif t in S and t < temp: ch[t] = ch.get(t, []) + [{'profile_id': i, 'nombre': C['d'][i][0], 'genero': C['d'][i][2], 'fecha_nacimiento': C['d'][i][3], 'estilo': e['e'], 'id_tipo_piscina': x[2], 'date': f'{d}/{m}/{a}', 'valor_original': x[1]}]
    return H, ch

def completa(A, O, F, al={}):
    """mejores marcas por temporada de los del club, juntando comparar.json, sus carreras y sus códigos antiguos"""
    B = {}; an = collections.defaultdict(list)
    for a, b in al.items(): an[b].append(a)
    for i, t in O.items():
        M = np.full((len(S), 18, 2), N)
        for j in [i] + an[i]:
            if j in A: M = np.fmin(M, A[j][2])
        for s, l in t.items():
            for d, e, k, v in l: M[s, e, k] = np.fmin(M[s, e, k], v)
        B[i] = (*F[i], M)
    return B

# ── modelo del club: previsión de pretemporada (filas) y corrección con lo nadado este año (casos) ──
def medianas(A, hasta):
    """marca mediana por sexo, prueba, piscina y edad, solo con temporadas < hasta; suavizada con las edades vecinas"""
    D = collections.defaultdict(list)
    for g, y, M in A.values():
        for s in range(hasta):
            e = 2014 + s - y
            if 8 <= e <= 24:
                for ev, k in zip(*np.where(~np.isnan(M[s]))): D[g, ev, k, e].append(M[s, ev, k])
    R = np.full((2, 18, 2, 40), N)
    for (g, ev, k, e), v in D.items():
        if len(v) >= 25: R[g, ev, k, e] = np.median(v)
    return R

def filas(A, R, desde, hasta, ids=None, todas=False):
    """una fila por nadador, temporada objetivo, prueba y piscina; solo usa temporadas anteriores a la objetivo"""
    X, Y, B, K = [], [], [], []
    for i in (ids or A):
        g, y, M = A[i]; Z = np.full(M.shape, N)
        for s in range(len(S)):
            e = 2014 + s - y
            if 0 <= e < 40: Z[s] = M[s] - R[g, :, :, e]
        U = np.nanmin(np.where(np.isnan(Z), 9., Z), 2); U[U > 8] = N     # mejor nivel por prueba juntando piscinas
        for s in range(max(1, desde), hasta):
            e = 2014 + s - y
            if not 9 <= e <= 24 or np.isnan(U[:s]).all(): continue
            p1, p2 = U[s - 1], U[s - 2] if s > 1 else np.full(18, N); n1 = int((~np.isnan(p1)).sum())
            m1 = np.nanmean(p1) if n1 else N; ok2 = ~np.isnan(p2); m2 = np.nanmean(p2[ok2]) if ok2.any() else N
            c = ~np.isnan(p1) & ok2; d = np.mean(p1[c] - p2[c]) if c.any() else N
            ns = int((~np.isnan(U[:s])).any(1).sum())
            for ev in range(18):
                for k in (0, 1):
                    yv = Z[s, ev, k]
                    if np.isnan(yv) and not todas: continue
                    md = R[g, ev, k, e]
                    if np.isnan(md): continue
                    a, o = Z[s - 1, ev, k], Z[s - 1, ev, 1 - k]; b2, b3 = p2[ev], U[s - 3, ev] if s > 2 else N
                    me = [p1[j] for j in range(18) if EST[j] == EST[ev] and j != ev and p1[j] == p1[j]]; mE = sum(me) / len(me) if me else N
                    md_ = [p1[j] for j in range(18) if abs(np.log2(DIST[j] / DIST[ev])) <= 1 and j != ev and p1[j] == p1[j]]; mD = sum(md_) / len(md_) if md_ else N
                    base = next((v for v in (a, o, b2, mE, m1, m2, b3) if v == v), None)
                    if base is None: continue
                    paso = md - R[g, ev, k, e - 1]
                    X.append((base, a, o, b2, b3, a - b2, mE, mD, m1, m2, d, n1, ns, e, g, k, DIST[ev], EST[ev], ev, paso, s == 7, p1[ev] - m1, mE - p1[ev]))
                    Y.append(yv); B.append(base); K.append((i, s, ev, k, md, e))
    return np.array(X, float), np.array(Y), np.array(B), K

class Arboles:
    """árboles de decisión encadenados (gradient boosting) por histogramas, solo con numpy"""
    def __init__(s, n=260, lr=.07, prof=5, bins=40, hoja=60, lam=20, semilla=1): s.__dict__.update(n=n, lr=lr, prof=prof, bins=bins, hoja=hoja, lam=lam, rg=np.random.default_rng(semilla))
    def cod(s, X): return np.stack([np.where(np.isnan(X[:, j]), 0, 1 + np.searchsorted(s.q[j], X[:, j])) for j in range(X.shape[1])]).astype(np.int32)
    def fit(s, X, y, delta=.05):
        s.q = [np.unique(np.nanquantile(X[:, j], np.linspace(0, 1, s.bins)[1:-1])) for j in range(X.shape[1])]
        Q = s.cod(X); nb = s.bins + 1; F = np.full(len(y), np.median(y)); s.f0 = F[0]; s.T = []
        for _ in range(s.n):
            idx = np.where(s.rg.random(len(y)) < .5)[0]; r = np.clip(y - F, -delta, delta)      # Huber: los tiempos raros pesan menos
            q = Q[:, idx]; ri = r[idx]; nodo = np.zeros(len(idx), np.int64); arb = []; cols = s.rg.permutation(len(Q))[:int(len(Q) * .7) + 1]
            for p in range(s.prof):
                L = 2 ** p; G0 = np.bincount(nodo, ri, L); N0 = np.bincount(nodo, minlength=L); mejor = np.full(L, 1e-9); bf = np.zeros(L, int); bb = np.full(L, nb)
                for j in cols:
                    c = nodo * nb + q[j]; G = np.bincount(c, ri, L * nb).reshape(L, nb).cumsum(1); H = np.bincount(c, minlength=L * nb).reshape(L, nb).cumsum(1)
                    g2, h2 = G0[:, None] - G, N0[:, None] - H; gan = G * G / (H + s.lam) + g2 * g2 / (h2 + s.lam) - (G0 * G0 / (N0 + s.lam))[:, None]
                    gan[(H < s.hoja) | (h2 < s.hoja)] = -1; t = gan.argmax(1); v = gan[np.arange(L), t]; m = v > mejor; mejor[m] = v[m]; bf[m] = j; bb[m] = t[m]
                arb.append((bf, bb)); nodo = 2 * nodo + (q[bf[nodo], np.arange(len(idx))] > bb[nodo])
            L = 2 ** s.prof; val = s.lr * np.bincount(nodo, ri, L) / (np.bincount(nodo, minlength=L) + s.lam); s.T.append((arb, val)); F += val[s.hojas(Q, arb)]
        return s
    def hojas(s, Q, arb):
        n = np.zeros(Q.shape[1], np.int64); a = np.arange(Q.shape[1])
        for bf, bb in arb: n = 2 * n + (Q[bf[n], a] > bb[n])
        return n
    def plano(s):
        """los árboles en matrices, para guardarlos en un archivo pequeño"""
        return {'q': np.concatenate(s.q).astype(np.float64), 'nq': np.array([len(x) for x in s.q]), 'f0': np.array([s.f0]), 'bf': np.array([np.concatenate([a[0] for a in t]) for t, _ in s.T]).astype(np.int8), 'bb': np.array([np.concatenate([a[1] for a in t]) for t, _ in s.T]).astype(np.int16), 'val': np.array([v for _, v in s.T]).astype(np.float32)}
    @classmethod
    def lee(c, d, pre):
        s = c(); s.q = np.split(d[pre + 'q'], np.cumsum(d[pre + 'nq'])[:-1]); s.f0 = float(d[pre + 'f0'][0]); s.prof = int(np.log2(d[pre + 'val'].shape[1])); c = [2 ** p - 1 for p in range(s.prof + 1)]
        s.T = [([(f[a:b].astype(int), t[a:b].astype(int)) for a, b in zip(c, c[1:])], v) for f, t, v in zip(d[pre + 'bf'], d[pre + 'bb'], d[pre + 'val'])]; return s
    def predict(s, X): Q = s.cod(X); return s.f0 + sum(v[s.hojas(Q, a)].astype(float) for a, v in s.T)

def casos(ts, R, P, B, O, corte, futuro=True):
    """una fila por nadador, prueba y piscina a una fecha de corte. futuro: solo las que volvió a nadar después (para aprender y examinar)"""
    X, Y, K = [], [], []; porn = collections.defaultdict(dict)
    for (i, e, k), v in P.items(): porn[i][e, k] = v
    for i, p in porn.items():
        l = O[i].get(ts, []); an = [x for x in l if x[0] <= corte]; de = [x for x in l if x[0] > corte]; c = {}; n = collections.Counter(); f = {}
        for d, e, k, v in an: c[e, k] = min(c.get((e, k), 99), v); n[e, k] += 1
        for d, e, k, v in de: f[e, k] = min(f.get((e, k), 99), v)
        if futuro and not f: continue
        dif = {q: c[q] - p[q][0] - p[q][1] for q in c if q in p}                       # cuánto le falta hoy para lo previsto, prueba a prueba
        pv = {q: B[i][2][ts - 1, q[0], q[1]] for q in p}
        dp = {q: c[q] - pv[q] for q in c if q in pv and pv[q] == pv[q]}               # y frente a su marca del año pasado
        for q in (f if futuro else p):
            if q not in p: continue
            z, md, ed = p[q]; o = (q[0], 1 - q[1]); ot = [v for a, v in dif.items() if a != q]; es = [v for a, v in dif.items() if a[0] != q[0] and EST[a[0]] == EST[q[0]]]; od = [v for a, v in dp.items() if a[0] != q[0]]
            m = lambda v: sum(v) / len(v) if v else N
            X.append((dif.get(q, N), dif.get(o, N), m(ot), len(ot), m(es), dp.get(q, N), m(od), pv[q] - z - md, ed, q[1], DIST[q[0]], corte, n[q], z))
            Y.append(min(f[q], c.get(q, 99)) - z - md if futuro else N); K.append((i, ts, q[0], q[1], z + md, c.get(q, N), pv[q], ed))
    return X, Y, K

# ── modelo de toda España: historia + carreras de este año, todo a la vez ──
NN = np.float32('nan'); dis = np.array(DIST); est = np.array(EST); OTRAS = ~np.eye(18, dtype=bool); VEC = (np.abs(np.log2(dis[:, None] / dis[None])) <= 1) & OTRAS; MIS = (est[:, None] == est[None]) & OTRAS
def media(U, A): ok = ~np.isnan(U); n = ok @ A.T.astype(np.float32); return np.where(n > 0, np.where(ok, U, 0) @ A.T.astype(np.float32) / np.maximum(n, 1), NN)
def niveles(B, R, g, y):
    """marcas (temporada, nadador, prueba, piscina) menos la mediana de su edad"""
    return np.stack([B[s] - R[g, :, :, np.clip(2014 + s - y, 0, 39)] for s in range(len(B))]).astype(np.float32)
def filas_nac(Z, U, R, g, y, s, Bc, n, c, filtro):
    """una fila por nadador, prueba y piscina de la temporada s con lo nadado hasta el día c. Z, U: niveles de las temporadas anteriores; Bc: mejores marcas de este año; n: carreras por prueba"""
    ed = 2014 + s - y; ns = (~np.isnan(U[:s]).all(2)).sum(0); p, e, k = np.where(filtro & ((ed >= 9) & (ed <= 24) & (ns > 0))[:, None, None]); eda = ed[p]; md = R[g[p], e, k, eda]; nan = np.full(U[0].shape, NN, np.float32)
    p1 = U[s - 1]; p2 = U[s - 2] if s > 1 else nan; p3 = U[s - 3] if s > 2 else nan; m1, m2, d = np.nanmean(p1, 1), np.nanmean(p2, 1), np.nanmean(p1 - p2, 1); mE, mD = media(p1, MIS), media(p1, VEC)
    a, o, b2, b3 = Z[s - 1][p, e, k], Z[s - 1][p, e, 1 - k], p2[p, e], p3[p, e]; base = a.copy()
    for v in (o, b2, mE[p, e], m1[p], m2[p], b3): base = np.where(np.isnan(base), v, base)
    Zc = Bc - R[g, :, :, np.clip(ed, 0, 39)]; Uc = np.fmin(Zc[..., 0], Zc[..., 1]); dU = Uc - p1; zc = Zc[p, e, k]
    X = np.column_stack([base, a, o, b2, b3, a - b2, mE[p, e], mD[p, e], m1[p], m2[p], d[p], (~np.isnan(p1)).sum(1)[p], ns[p], eda, g[p], k, dis[e], est[e], e, md - R[g[p], e, k, eda - 1], np.full(len(p), s == 7), p1[p, e] - m1[p], mE[p, e] - p1[p, e],
        zc - base, Zc[p, e, 1 - k] - base, zc - a, Uc[p, e] - p1[p, e], media(dU, OTRAS)[p, e], media(dU, MIS)[p, e], media(dU, VEC)[p, e], (~np.isnan(Uc)).sum(1)[p], n[p, e], media(Uc, MIS)[p, e] - base, media(Uc, VEC)[p, e] - base, media(Uc, OTRAS)[p, e] - base, np.full(len(p), c)]).astype(np.float32)
    ok = ~np.isnan(base) & ~np.isnan(md); return X[ok], base[ok], p[ok], e[ok], k[ok], md[ok]

# ── franja de la temporada ──
gr = lambda e: 'peq' if e <= 12 else 'med' if e <= 14 else 'may'
def banda(T, ed, d, dx): t = T[gr(ed)]; f = lambda j: np.interp(d, t[:, 0], t[:, j]); c = f(1) + f(2) * min(.25, max(-.02, dx)); return [c + f(3 + j) for j in range(5)]
