"""Un tiempo por confirmar sigue en la ficha, pero no es récord del club; con otro tiempo (corregido por la RFEN) vuelve a contar."""
import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import generar as G

S = [{'id': 6313875, 'n': 'David Ruiz Perez', 'y': 2016, 'g': 'M'}]
x = lambda d, cs: (d, cs, '25m', 'Liga', 'Torre', 300, 1, 9, 0)


class Dudosos(unittest.TestCase):
    def suyo(self, *marcas):
        return [r[1] for r in G.records_club(S, {(6313875, '100 Libre'): list(marcas)})['M|BEN|100 Libre|25m'] if r[0] == 6313875]

    def test_no_es_record_y_cuenta_la_siguiente(self):
        self.assertEqual(self.suyo(x('2026-05-02', 6381), x('2026-05-30', 8051)), [8051])

    def test_si_se_corrige_vuelve_a_contar(self):
        self.assertEqual(self.suyo(x('2026-05-02', 8081)), [8081])


if __name__ == '__main__':
    unittest.main()
