import os
import sys
import unittest
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import visitas as V


def falso(ruta, token, **p):
    return {'total': 1234} if ruta == 'stats/total' else {'hits': [{'path': 'a', 'title': 'Competiciones', 'count': 800}, {'path': 'e', 'event': True, 'count': 9}, {'path': 'b', 'title': 'Rankings', 'count': 300}]}


class TestVisitas(unittest.TestCase):
    D = {'competiciones': [{'id': 1, 'titulo': 'Cto', 'desde': '2026-12-10', 'hasta': '2026-12-13', 'lenex': {'pruebas': []}}]}

    def test_con_competicion_usa_sus_fechas(self):
        t = V.resumen(self.D, date(2026, 12, 12), 't', falso)
        self.assertIn('entre 10/12 y 12/12 (Cto): 1.234 visitas', t)
        self.assertIn('· Competiciones: 800', t); self.assertIn('· Rankings: 300', t); self.assertNotIn(': 9', t)

    def test_sin_competicion_la_ultima_semana(self):
        t = V.resumen({}, date(2026, 12, 13), 't', falso)
        self.assertIn('entre 07/12 y 13/12: 1.234 visitas', t)

    def test_horas_de_madrid_en_utc(self):
        self.assertEqual(V.utc('2026-12-10'), '2026-12-09T23:00:00Z')
        self.assertEqual(V.utc('2026-12-13', True), '2026-12-13T23:00:00Z')
