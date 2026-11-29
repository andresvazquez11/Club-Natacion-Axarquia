import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import fan_directo as F

TEXTO = """LIGA PROVINCIAL PREBENJAMÍN – BENJAMÍN – ALEVÍN
MÁLAGA
TEMPORADA 2026/2027
CLUB
1ª JORNADA LIGA PREB-BENJ-ALEV 2ª JORNADA LIGA PREB-BENJJ-ALEV
TOTAL
IMPULSO FAN IMPULSO FAN ZONAL IMPULSO FAN IMPULSO FAN ZONAL
C.N. MIJAS 264,0 684,0 948,00
C.N. AXARQUÍA 336,0 625,0 961,00
C.D. CERRADO CALDERÓN 335,0 354,5 689,50
R.C. MEDITERRÁNEO 60,0 117,0 1.177,00
FINAL CIRCUITO PREB-BENJ-
ALEV"""


class TestClasifClubes(unittest.TestCase):
    def test_ordena_por_total_y_lee_miles(self):
        f = F.parsear_clasificacion(TEXTO)
        self.assertEqual([x[1] for x in f], ['R.C. MEDITERRÁNEO', 'C.N. AXARQUÍA', 'C.N. MIJAS', 'C.D. CERRADO CALDERÓN'])
        self.assertEqual(f[0][:3], [1, 'R.C. MEDITERRÁNEO', 1177.0])
        self.assertEqual(f[1][2:], [961.0, [336.0, 625.0]])

    def test_cabeceras_fuera(self):
        self.assertEqual(F.parsear_clasificacion('TEMPORADA 2026/2027\n1ª JORNADA LIGA 2ª JORNADA\nCLUB'), [])

    def test_sin_documento(self):
        self.assertIsNone(F.clasificacion_clubes([{'t': 'Series', 'url': 'https://www.fan.es/x'}]))
        self.assertIsNone(F.clasificacion_clubes([{'t': 'Lista inscritos clasificación', 'url': 'https://www.fan.es/x'}]))


if __name__ == '__main__':
    unittest.main()
