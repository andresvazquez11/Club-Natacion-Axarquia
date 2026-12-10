import os
import sys
import unittest
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import vigilar_directo as V

SERIES = [{'t': 'Series', 'url': 'x'}]


def comp(**k):
    base = {'id': 1, 'titulo': 'Cto', 'desde': '2026-12-10', 'hasta': '2026-12-13', 'docs': [], 'web': None, 'estado': 'proxima'}
    base.update(k)
    return base


class TestVigilarDirecto(unittest.TestCase):
    def f(self, c, hoy):
        return V.problemas({'competiciones': [c]}, hoy)

    def test_series_sin_leer(self):
        self.assertEqual(len(self.f(comp(docs=SERIES), date(2026, 12, 9))), 1)
        self.assertEqual(self.f(comp(docs=SERIES, web='https://fanatacion.es/resultados/a/', lenex={'pruebas': [{'nadadas': 0}]}), date(2026, 12, 9)), [])

    def test_enlace_de_web_que_no_entendemos(self):
        c = comp(docs=SERIES, enlaceWeb='https://candresultados.fanatacion.com/x/')
        self.assertIn('candresultados', self.f(c, date(2026, 12, 8))[0][2])        # avisa ya a los 2 días
        c['web'] = 'https://fanatacion.es/resultados/a/b/'
        c['lenex'] = {'pruebas': [{'nadadas': 0}]}
        self.assertEqual(self.f(c, date(2026, 12, 8)), [])

    def test_lejos_o_manual_no_avisa(self):
        self.assertEqual(self.f(comp(docs=SERIES), date(2026, 12, 1)), [])
        self.assertEqual(self.f(comp(docs=SERIES, manual=True), date(2026, 12, 9)), [])

    def test_en_curso_con_web_y_sin_nada(self):
        c = comp(estado='en_curso', web='https://fanatacion.es/resultados/x/')
        self.assertEqual(len(self.f(c, date(2026, 12, 10))), 1)
        self.assertEqual(len(self.f(comp(estado='en_curso'), date(2026, 12, 10))), 1)      # en curso y sin web: avisa

    def test_segundo_dia_sin_resultados(self):
        c = comp(estado='en_curso', web='https://fanatacion.es/resultados/a/', lenex={'pruebas': [{'nadadas': 0}]})
        self.assertEqual(self.f(c, date(2026, 12, 10)), [])
        self.assertEqual(len(self.f(c, date(2026, 12, 11))), 1)
        c['lenex']['pruebas'][0]['nadadas'] = 5
        self.assertEqual(self.f(c, date(2026, 12, 11)), [])


if __name__ == '__main__':
    unittest.main()
