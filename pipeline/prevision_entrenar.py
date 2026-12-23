#!/usr/bin/env python3
"""Entrena el modelo de predicción → pipeline/prevision_modelo.npz. UNA VEZ POR TEMPORADA (septiembre), en el Mac: necesita las descargas completas de la RFEN (carpetas RAW_*, 6 GB), que no están en GitHub.
Uso: python3 pipeline/prevision_entrenar.py <carpeta con RAW_1314…> [temporada a predecir, p. ej. 2627]      (≈10 min, 6 procesos)
Es la media de dos modelos: uno aprende de los nadadores comparables y las carreras del club, y otro de todas las carreras de España y se afina con el club. Al acabar se examina con las 4 últimas temporadas."""
import glob, multiprocessing as mp, sys, time
from prevision_comun import *
def mejores(D, m): B = np.full((D['P'], 18, 2), np.inf, np.float32); np.minimum.at(B, (D['p'][m], D['e'][m], D['k'][m]), D['v'][m]); B[np.isinf(B)] = NN; return B
def leer_raw(a):
    s, f = a; o = []; ini = datetime.date(2013 + s, 9, 1).toordinal(); fe = {}
    for r in json.load(open(f, encoding='utf-8')):
        v = r.get('valor_original'); e = EI.get(r.get('estilo'))
        if not v or v < 1500 or r.get('parcial') or e is None or not r.get('fecha_nacimiento') or not r.get('date'): continue
        d = fe.get(r['date'])
        if d is None: x = r['date'].split('/'); d = fe[r['date']] = datetime.date(int(x[2]), int(x[1]), int(x[0])).toordinal() - ini
        o.append((r['profile_id'], r['genero'] == 'F', r['fecha_nacimiento'], s, d, e, r['id_tipo_piscina'] == '50m', v, 'AXARQ' in (r.get('club') or '').upper()))
    return np.array(o, np.int64).reshape(-1, 9).astype(np.int32)
def espana(carpeta, ts, pool):
    def dirt(t): return next((p for p in (f'{carpeta}/RAW_{t}_v2', f'{carpeta}/RAW_{t}') if os.path.isdir(p)), None)
    falta = [S[s] for s in range(ts) if not dirt(S[s])]
    if falta: sys.exit(f'Faltan descargas completas de {falta}')
    R = np.concatenate(pool.map(leer_raw, [(s, f) for s in range(ts) for f in sorted(glob.glob(dirt(S[s]) + '/*.json'))], chunksize=8)); R = R[(R[:, 4] >= 0) & (R[:, 4] <= 365)]
    ids, p = np.unique(R[:, 0], return_inverse=True); g = np.zeros(len(ids), int); y = np.zeros(len(ids), int); g[p] = R[:, 1]; y[p] = R[:, 2]; ed = 2014 + R[:, 3] - y[p]; ok = (ed >= 7) & (ed <= 40)
    D = dict(ids=ids, g=g, y=y, P=len(ids), cna=np.isin(np.arange(len(ids)), p[R[:, 8] == 1]), p=p[ok], v=np.log(R[ok, 7]).astype(np.float32), **{n: R[ok, j] for n, j in (('s', 3), ('d', 4), ('e', 5), ('k', 6))}); D['B'] = np.stack([mejores(D, D['s'] == s) for s in range(ts)]); return D
def medianas_nac(D, hasta):
    B = D['B']; s, p, e, k = np.where(~np.isnan(B[:hasta])); ed = 2014 + s - D['y'][p]; q = (ed >= 8) & (ed <= 24); s, p, e, k, ed = (x[q] for x in (s, p, e, k, ed)); v = B[s, p, e, k]; c = ((D['g'][p] * 18 + e) * 2 + k) * 40 + ed; o = np.lexsort((v, c)); c, v = c[o], v[o]
    u, i, n = np.unique(c, return_index=True, return_counts=True); R = np.full(2 * 18 * 2 * 40, NN, np.float32); q = n >= 40; R[u[q]] = (v[i[q] + (n[q] - 1) // 2] + v[i[q] + n[q] // 2]) / 2; return R.reshape(2, 18, 2, 40)
def nac(ts):
    """aprende con las temporadas anteriores a ts; si ts ya se nadó, devuelve también sus previsiones para examinarlo"""
    D = ESP; rg = np.random.default_rng(1); R = medianas_nac(D, ts); Z = niveles(D['B'][:ts], R, D['g'], D['y']); U = np.fmin(Z[..., 0], Z[..., 1]); tr = [t for t in range(3, ts) if t != PANDEMIA]
    def una(s, c, frac):
        m = D['s'] == s; a = m & (D['d'] <= c); Bc = mejores(D, a); Bf = mejores(D, m & (D['d'] > c)); n = np.zeros((D['P'], 18), np.float32); np.add.at(n, (D['p'][a], D['e'][a]), 1); f = ~np.isnan(Bf); f &= (rg.random(f.shape) < frac) | D['cna'][:, None, None]
        X, b, p, e, k, md = filas_nac(Z, U, R, D['g'], D['y'], s, Bc, n, c, f); return X, np.fmin(Bc, Bf)[p, e, k] - md - b, b + md, p, e, k, Bc[p, e, k]
    F = [una(s, c, min(1, 1.5 / len(tr))) for s in tr for c in CORTES]; X = np.vstack([f[0] for f in F]); y = np.concatenate([f[1] for f in F]); q = np.concatenate([D['cna'][f[3]] for f in F]); i = rg.choice(len(X), min(len(X), 1400000), replace=False)
    m = Arboles(n=260, lr=.07, prof=6, bins=40, hoja=100, lam=30).fit(X[i], y[i]); m2 = Arboles(n=100, lr=.05, prof=3, bins=24, hoja=100, lam=100).fit(X[q], y[q] - m.predict(X[q])); o = {}
    if ts < len(D['B']):
        for c in CORTES:
            Xt, _, b, p, e, k, cu = una(ts, c, 0); h = np.fmin(b + m.predict(Xt) + m2.predict(Xt), cu); o.update({(c, str(i), int(a), int(d)): float(x) for i, a, d, x in zip(D['ids'][p], e, k, h)})
    print('España', S[ts], len(X), 'filas', round(time.time() - T0), 's', flush=True); return ts, R, m, m2, o
def previa(ts):
    A, O, F, B = CLUB; R = medianas(A, ts); X, Y, Bs, K = filas(A, R, 1, ts); m = Arboles().fit(X, Y - Bs); Xt, _, Bt, Kt = filas(B, R, ts, ts + 1, todas=True); return ts, R, m, {(k[0], k[2], k[3]): (p, k[4], k[5]) for p, k in zip(Bt + m.predict(Xt), Kt)}
def correccion(Q): X = np.array([x for q in Q for x in q[0]], float); return Arboles(n=160, lr=.05, prof=4, bins=24, hoja=60, lam=40).fit(X, np.array([y for q in Q for y in q[1]]))
def horquilla(X, r): me = Arboles(n=80, lr=.05, prof=3, bins=16, hoja=150, lam=80).fit(X, np.abs(r)); return me, np.quantile(r / np.maximum(me.predict(X), .004), NQ)
def nucleo(d, L, ancho=45): return np.maximum(0, 1 - np.abs(L[:, 1] - d) / ancho)
def cuant(v, w, q): o = np.argsort(v); c = np.cumsum(w[o]); return np.interp(np.array(q) * c[-1], c, v[o])
def ajusta(L):
    """para cada día: carrera - previsto = a + b*(año pasado - previsto) + ruido; menores de 13 aparte"""
    T = {}
    for g, m in (('peq', L[:, 3] <= 12), ('med', (L[:, 3] > 12) & (L[:, 3] <= 14)), ('may', L[:, 3] > 14)):
        l = L[m]; T[g] = []
        for d in range(30, 331, 15):
            w = nucleo(d, l); s = w > 0; x, y, w = np.clip(l[s, 2], -.02, .25), l[s, 0], w[s]
            for _ in range(5):                      # regresión robusta (mediana)
                r = y - (np.polyval(p, x) if _ else 0); u = w / np.maximum(np.abs(r), .01) if _ else w; p = np.polyfit(x, y, 1, w=np.sqrt(u))
            r = y - np.polyval(p, x); T[g].append([d, p[1], p[0], *cuant(r, w, QS), int(s.sum())])
        T[g] = np.array(T[g]); T[g][:, 1:8] = np.stack([np.convolve(np.pad(T[g][:, j], 1, 'edge'), [.25, .5, .25], 'valid') for j in range(1, 8)], 1)
    return T
def uno(a): return a[0], (nac if a[0] == 'n' else previa)(a[1])

if __name__ == '__main__':
    T0 = time.time(); TEMP = sys.argv[2] if len(sys.argv) > 2 else '2627'; ts = S.index(TEMP); C, H = lee('comparar.json'), lee('historial.json'); ch = json.load(gzip.open(os.path.join(AQUI, 'club_historico.json.gz'))); A = cargar(C); O, F, al = club(C, H, ch, TEMP); B = completa(A, O, F, al); CLUB = A, O, F, B; ctx = mp.get_context('fork')
    with ctx.Pool(6) as p: ESP = espana(sys.argv[1], ts, p)
    print('España:', len(ESP['v']), 'carreras de', ESP['P'], 'nadadores', round(time.time() - T0), 's', flush=True); ex = range(ts - 4, ts)
    with ctx.Pool(6) as p: r = list(p.imap_unordered(uno, [('n', t) for t in (*ex, ts)] + [('c', t) for t in range(ts, 2, -1)], chunksize=1))
    NA = {x[0]: x[1:] for t, x in r if t == 'n'}; PR = {x[0]: x[1:] for t, x in r if t == 'c'}; tr = [t for t in range(3, ts) if t != PANDEMIA]; Q = {(t, c): casos(t, PR[t][0], PR[t][2], B, O, c) for t in tr for c in CORTES}
    # examen: cada temporada se predice solo con las anteriores
    def examina(t): return t, correccion([Q[k] for k in Q if k[0] < t])
    with ctx.Pool(4) as p: M = dict(p.map(examina, ex))
    L = []
    for t in ex:
        for c in CORTES:
            X, Y, K = Q[t, c]; h = M[t].predict(np.array(X, float))
            for x, y, k, a in zip(X, Y, K, h): P = np.fmin(k[4] + a, k[5]); L.append((t, c, y + k[4], P, NA[t][3].get((c, k[0], k[2], k[3]), P), k[7], k[5], *x))
    L = np.array(L, float); mez = (L[:, 3] + L[:, 4]) / 2; r = L[:, 2] - mez; e = lambda v: 100 * np.abs(np.expm1(v - L[:, 2])); X = L[:, 7:]; dentro = []
    for t in ex: q = L[:, 0] == t; me, u = horquilla(X[~q], r[~q]); sg = np.maximum(me.predict(X[q]), .004); dentro.append([round(100 * float((r[q] <= np.interp(z, NQ, u) * sg + 1e-9).mean())) for z in QS])
    ex_txt = {'n': len(L), 'club': round(float(e(L[:, 3]).mean()), 3), 'espana': round(float(e(L[:, 4]).mean()), 3), 'mezcla': round(float(e(mez).mean()), 3), 'por_temporada': {S[t]: round(float(e(mez)[L[:, 0] == t].mean()), 3) for t in ex}, 'reparto_10_25_50_75_90': dict(zip([S[t] for t in ex], dentro))}; print(json.dumps(ex_txt, ensure_ascii=False))
    # modelo definitivo
    me, uq = horquilla(X, r); m = correccion(list(Q.values())); l = []
    for t in tr:
        for (i, e_, k), (z, md, ed) in PR[t][2].items():
            pv = np.fmin(B[i][2][t - 1, e_, k], pas(B[i][2][t - 1, e_, 1 - k], k, B[i][0], e_))
            if pv == pv: l += [(v - z - md, d, pv - z - md, ed) for d, a, b, v in O[i].get(t, []) if (a, b) == (e_, k)]
    out = {'temp': np.array(TEMP), 'examen': np.array(json.dumps(ex_txt, ensure_ascii=False)), 'R_club': PR[ts][0], 'R_nac': NA[ts][0], 'uq': uq, **{'franja_' + g: v for g, v in ajusta(np.array(l)).items()}}
    for n, a in (('pre', PR[ts][1]), ('cor', m), ('hor', me), ('nac', NA[ts][1]), ('afi', NA[ts][2])): out.update({f'{n}_{k}': v for k, v in a.plano().items()})
    np.savez_compressed(os.path.join(AQUI, 'prevision_modelo.npz'), **out); print('modelo guardado', round(os.path.getsize(os.path.join(AQUI, 'prevision_modelo.npz')) / 1e6, 2), 'MB', round(time.time() - T0), 's')
