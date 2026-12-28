import os, sys, unittest
from datetime import date
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import historial as H


class ClasifAlevin(unittest.TestCase):
    def test_solo_cuentan_las_marcas_en_plazo(self):
        """Verano: del 01/09/2026 al 01/06/2027 (los dos días incluidos)."""
        ev = '200 Libre'
        M = [(date(2026, 8, 31), 9000, 1, '2526', '25m', 900), (date(2026, 9, 1), 9900, 1, '2627', '25m', 300),
             (date(2027, 6, 1), 9800, 1, '2627', '25m', 310), (date(2027, 6, 2), 9000, 1, '2627', '25m', 950)]
        r = H.clasificacion_andalucia({('M', 2015, ev): M}, {1: (True, False, 'A', 'B')}, {1: ('M', 2015)})['ver']
        self.assertEqual((r['desde'], r['hasta']), ('2026-09-01', '2027-06-01'))
        self.assertEqual(r['amb']['M|2015']['club']['1']['ev'], [0, 0, 0, 310])


if __name__ == '__main__':
    unittest.main()
