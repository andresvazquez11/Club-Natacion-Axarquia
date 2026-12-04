import os, sys, unittest
from datetime import date
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import historial as H

EV = '50 Libre'
GRUPOS = {'JUN': [2009, 2010, 2011]}


def marca(d, cs, pid):
    return (date(2026, 3, d), cs, pid, '2526', '25m', 500)


class TestRankingCategoria(unittest.TestCase):
    def datos(self, con_2009=True):
        m = {('M', 2011, EV): [marca(1, 3000, 1), marca(2, 3200, 4)], ('M', 2010, EV): [marca(1, 2900, 2)]}
        if con_2009:
            m[('M', 2009, EV)] = [marca(1, 3100, 3)]
        prov = {p: (True, True, f'N{p}', 'CLUB') for p in (1, 2, 3, 4)}
        return m, prov

    def test_puesto_entre_toda_la_categoria(self):
        m, prov = self.datos()
        club = {1: ('M', 2011)}
        semanas = [date(2026, 3, 8)]
        fy = H.fotos(m, prov, club, semanas)['2026-03-08']
        fc, cc = H.fotos_categoria(m, prov, club, semanas, GRUPOS)
        fc = fc['2026-03-08']
        self.assertEqual(cc, {1: ('M', 'JUN')})
        self.assertEqual(fy['p']['1'][EV][0], 1)                   # entre los nacidos en 2011 es el 1º de 2
        self.assertEqual(fy['t']['M|2011|' + EV][0], 2)
        self.assertEqual(fc['p']['1'][EV][0], 2)                   # en Júnior completa, el 2º de 4 (le gana uno de 2010)
        self.assertEqual(fc['t']['M|JUN|' + EV][0], 4)

    def test_si_falta_un_ano_no_se_calcula(self):
        m, prov = self.datos(con_2009=False)
        fc, cc = H.fotos_categoria(m, prov, {1: ('M', 2011)}, [date(2026, 3, 8)], GRUPOS)
        self.assertEqual(cc, {})
        self.assertEqual(fc, {})


if __name__ == '__main__':
    unittest.main()
