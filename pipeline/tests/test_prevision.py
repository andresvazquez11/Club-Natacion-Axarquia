"""Modelo de predicción: se guarda y se lee igual, nunca predice algo peor que lo ya nadado, reacciona a las marcas nuevas y une a quien tiene dos códigos RFEN."""
import copy, datetime, gzip, json, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np
import prevision as P
import prevision_comun as M


class Prevision(unittest.TestCase):
    @classmethod
    def setUpClass(c):
        c.mod = dict(np.load(os.path.join(M.AQUI, 'prevision_modelo.npz'))); c.C, c.H = M.lee('comparar.json'), M.lee('historial.json'); c.ch = json.load(gzip.open(os.path.join(M.AQUI, 'club_historico.json.gz')))
        c.temp = str(c.mod['temp']); c.ult = max(m[0] for t in c.H['temps'].values() for m in t.get(c.temp, {}).get('m', [])); c.hoy = datetime.date.fromisoformat(c.ult) + datetime.timedelta(1); c.R = P.predecir(c.C, c.H, c.ch, c.hoy, c.mod)

    def test_arboles_guardar_y_leer(self):
        g = np.random.default_rng(0); X = g.normal(size=(3000, 4)); X[::7, 1] = np.nan; y = .1 * X[:, 0] + .05 * (X[:, 2] > 0); a = M.Arboles(n=30).fit(X, y); d = {'x_' + k: v for k, v in a.plano().items()}
        np.testing.assert_allclose(M.Arboles.lee(d, 'x_').predict(X), a.predict(X), atol=1e-5)

    def test_previsiones_con_sentido(self):
        self.assertGreater(len(self.R['n']), 100)
        for i, l in self.R['n'].items():
            for k, r in l.items():
                self.assertEqual(r['q'], sorted(r['q']), (i, k)); self.assertGreater(r['fin'], 1500)
                if r['hoy']: self.assertLessEqual(r['fin'], r['hoy'], (i, k)); self.assertLessEqual(r['q'][-1], r['hoy'], (i, k))
                for f in r.get('b', []): self.assertEqual(f, sorted(f), (i, k))

    def test_una_marca_nueva_cambia_la_prevision(self):
        i, k, r = next((i, k, r) for i, l in self.R['n'].items() for k, r in l.items() if k.endswith('25m') and r['pas'] and not r['hoy'])
        ev = k.split('|')[0]; fin = []
        for f in (.97, 1.05):
            H = copy.deepcopy(self.H); H['temps'][i].setdefault(self.temp, {'m': []})['m'].append([self.ult, ev, round(r['pas'] * f), '25m', 'prueba', '', None, None]); fin.append(P.predecir(self.C, H, self.ch, self.hoy, self.mod)['n'][i][k])
        self.assertLess(fin[0]['fin'], fin[1]['fin']); self.assertEqual(fin[0]['pre'], fin[1]['pre'], 'la previsión de septiembre no cambia con las marcas de este año'); self.assertEqual(fin[0].get('b'), fin[1].get('b'), 'la franja no se calcula con la carrera que juzga')

    def test_la_franja_acaba_en_la_prevision(self):
        nad = {(i, m[1]) for i, t in self.H['temps'].items() for m in t.get(self.temp, {}).get('m', [])}; n = 0
        for i, l in self.R['n'].items():
            for k, r in l.items():
                if r.get('b') and (i, k.split('|')[0]) not in nad: n += 1; self.assertLessEqual(abs(r['b'][-1][2] - r['fin']), 1, (i, k))
                for a, b in zip(r.get('b', []), r.get('b', [])[1:]): self.assertTrue(all(y <= x for x, y in zip(a, b)), (i, k))
        self.assertGreater(n, 300)

    def test_dos_codigos_misma_persona(self):
        O, F, al = M.club(self.C, self.H, self.ch, self.temp); self.assertNotIn('6314845', al)          # Leonardo ya llega unido (pipeline/identidad.py): su historial no se corta
        self.assertIn(M.S.index('2425'), O['7082096']); self.assertNotIn('6314845', O)

    def test_antes_de_la_primera_competicion(self):
        H = copy.deepcopy(self.H)
        for t in H['temps'].values(): t.pop(self.temp, None)
        n = P.predecir(self.C, H, self.ch, datetime.date(2013 + M.S.index(self.temp), 9, 20), self.mod)['n']; self.assertGreater(len(n), 60)
        self.assertTrue(all(r['hoy'] is None for l in n.values() for r in l.values()))

    def test_examen_del_modelo(self):
        e = self.R['examen']; self.assertLess(e['mezcla'], e['club']); self.assertLess(e['mezcla'], 3.3)


if __name__ == '__main__':
    unittest.main()
