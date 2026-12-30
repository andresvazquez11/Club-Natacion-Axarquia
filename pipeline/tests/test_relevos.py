"""Rivales de los relevos: mismos dos criterios que la web (relevos-calc.js) y formato compacto."""
import os
import sys
import unittest
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import relevos as RV

HOY = date(2026, 12, 22)


def marcas(*filas):
    return {('M', 2015, '100 Libre'): [(d, cs, pid, '2627', pl, 0) for d, cs, pid, pl in filas]}


class TestRelevos(unittest.TestCase):
    def test_temporada(self):
        self.assertEqual(RV.inicio_temporada(HOY), date(2026, 9, 1))
        self.assertEqual(RV.inicio_temporada(date(2027, 5, 1)), date(2026, 9, 1))

    def test_criterios(self):
        M = marcas((date(2026, 5, 1), 6500, 1, '25m'), (date(2026, 10, 24), 7000, 1, '25m'), (date(2026, 7, 1), 7100, 2, '50m'), (date(2025, 1, 1), 5000, 1, '25m'))
        act, m14 = (RV.mejores(M, date(2025, 10, 21), date(2026, 9, 1), m) for m in RV.MODOS)
        self.assertEqual(act[(1, '100 Libre', '25m')], 7000)
        self.assertEqual(act[(1, '100 Libre', 'mix')], 7160)      # + 1,60 s
        self.assertEqual(act[(2, '100 Libre', '50m')], 7100)      # no la ha nadado esta temporada: vale la anterior
        self.assertEqual(m14[(1, '100 Libre', '25m')], 6500)

    def test_rivales_sin_el_nuestro(self):
        f = [(date(2026, 10, 24), 7000 + p, p, '25m') for p in range(12)]
        info = {p: (p < 8, p < 4, f'N{p}', ['A', 'B', 'CNA'][p // 4]) for p in range(12)}
        r = RV.calcular(marcas(*f), info, [('ALE', 'Alevín', [2015])], HOY, lambda c: c == 'CNA')
        x = next(q for q in r['cats'][0]['rel'] if q['n'] == '4x100 Libre' and q['g'] == 'M')['rv']['act']['25m']
        self.assertEqual(x['t'], [28006 * 4 + 3, 16 * 4 + 1])
        self.assertEqual([r['clubes'][i] for i in x['n'][1::2]], ['A', 'B'])


if __name__ == '__main__':
    unittest.main()
