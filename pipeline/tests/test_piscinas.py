"""La conversión entre piscinas: misma tabla en la web y en Python, y nadie vuelve a convertir con récords del mundo."""
import os
import sys
import unittest

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE)
import piscinas as PI


class TestPiscinas(unittest.TestCase):
    def test_ida_y_vuelta(self):
        self.assertEqual(PI.pasar(7381, '50m', '25m', 'M', '100 Libre'), 7221)      # 1:13.81 − 1.60 = 1:12.21
        self.assertEqual(PI.pasar(7221, '25m', '50m', 'M', '100 Libre'), 7381)
        self.assertEqual(PI.pasar(7381, '50m', '25m', 'F', '100 Libre'), 7271)
        self.assertEqual(PI.pasar(7381, '25m', '25m', 'M', '100 Libre'), 7381)

    def test_sin_tabla_no_se_inventa(self):
        self.assertIsNone(PI.pasar(8000, '25m', '50m', 'M', '100 Estilos'))          # solo se nada en 25 m
        self.assertEqual(PI.pasar(8000, '25m', '25m', 'M', '100 Estilos'), 8000)
        self.assertIsNone(PI.pasar(None, '25m', '50m', 'M', '100 Libre'))

    def test_tabla_completa(self):
        for g in 'MF':
            self.assertEqual(len(PI.TABLA[g]), 17)
            for ev, v in PI.TABLA[g].items():
                self.assertTrue(0 < v < 30, (g, ev))


if __name__ == '__main__':
    unittest.main()
