import os
import sys
import unittest
from datetime import date, datetime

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


class TestSinTiemposDeHoy(unittest.TestCase):
    def comp(self, t):
        fila = {'n': 'A', 't': t}
        return {'id': 1, 'titulo': 'Cto', 'desde': '2026-12-10', 'hasta': '2026-12-13', 'docs': [], 'web': 'https://fanatacion.es/resultados/x/', 'estado': 'en_curso',
                'lenex': {'pruebas': [{'id': 'a', 'fecha': '2026-12-11', 'hora': '17:00', 'sesion': 'Viernes · 4ª sesión', 'filas': [fila], 'nadadas': 1 if t else 0},
                                       {'id': 'b', 'fecha': '2026-12-11', 'hora': '17:20', 'sesion': 'Viernes · 4ª sesión', 'filas': [dict(fila)]},
                                       {'id': 'c', 'fecha': '2026-12-10', 'hora': '10:00', 'sesion': 'Jueves · 1ª sesión', 'filas': [{'n': 'B', 't': 3100}], 'nadadas': 1}]}}

    def test_avisa_a_los_30_minutos_y_el_texto_no_cambia(self):
        c = self.comp(None)
        self.assertEqual(V.problemas({'competiciones': [c]}, date(2026, 12, 11), datetime(2026, 12, 11, 17, 20)), [])      # aún es pronto
        a = V.problemas({'competiciones': [c]}, date(2026, 12, 11), datetime(2026, 12, 11, 18, 20))
        b = V.problemas({'competiciones': [c]}, date(2026, 12, 11), datetime(2026, 12, 11, 21, 30))
        self.assertEqual(len(a), 1); self.assertIn('Viernes · 4ª sesión', a[0][2]); self.assertIn('17:00', a[0][2]); self.assertEqual(a, b)

    def test_con_tiempos_o_sin_hora_actual_no_avisa(self):
        self.assertEqual(V.problemas({'competiciones': [self.comp(3000)]}, date(2026, 12, 11), datetime(2026, 12, 11, 21, 30)), [])
        self.assertEqual(V.problemas({'competiciones': [self.comp(None)]}, date(2026, 12, 11)), [])


class TestIntegridad(unittest.TestCase):
    def c(self, ids, nadadas=1, **k):
        base = {'id': 1, 'titulo': 'Cto', 'desde': '2026-12-10', 'hasta': '2026-12-13', 'estado': 'en_curso', 'web': 'x', 'docs': [],
                'lenex': {'pruebas': [{'id': i, 'fecha': f, 'filas': [{'t': 100 if j < nadadas else None} for j in range(2)], 'nadadas': nadadas} for i, f in ids]}}
        base.update(k)
        return base

    def test_pierde_pruebas_y_resultados(self):
        antes = {'competiciones': [self.c([('a', '2026-12-10'), ('b', '2026-12-11')], nadadas=2)]}
        ahora = {'competiciones': [self.c([('a', '2026-12-10')], nadadas=1)]}
        textos = ' '.join(t for _, _, t in V.problemas(ahora, date(2026, 12, 11), None, antes))
        self.assertIn('perdido 1 prueba', textos); self.assertIn('menos', textos)

    def test_sin_cambios_no_avisa(self):
        d = {'competiciones': [self.c([('a', '2026-12-10'), ('b', '2026-12-11')], nadadas=2)]}
        self.assertEqual(V.problemas(d, date(2026, 12, 11), None, d), [])

    def test_pruebas_repetidas(self):
        d = {'competiciones': [self.c([('a', '2026-12-10'), ('a', '2026-12-10'), ('b', '2026-12-11')], nadadas=2)]}
        self.assertIn('repetidas', V.problemas(d, date(2026, 12, 11))[0][2])

    def test_faltan_dias(self):
        d = {'competiciones': [self.c([('a', '2026-12-10'), ('b', '2026-12-12')], nadadas=2)]}
        self.assertIn('11/12', V.problemas(d, date(2026, 12, 12))[0][2])
        self.assertEqual(V.problemas(d, date(2026, 12, 10)), [])      # aún no ha llegado ese día

    def test_frescura(self):
        d = {'actualizado': '2026-12-12T10:00', 'competiciones': [self.c([('a', '2026-12-12')], nadadas=2)]}
        self.assertEqual(V.frescura(d, datetime(2026, 12, 12, 10, 30)), [])
        self.assertIn('no se actualiza', V.frescura(d, datetime(2026, 12, 12, 11, 0))[0][2])
        self.assertEqual(V.frescura(d, datetime(2026, 12, 12, 23, 30)), [])      # de noche no hay nadie nadando


class TestFrescuraEntreSesiones(unittest.TestCase):
    def test_en_el_descanso_no_avisa_y_con_pruebas_sin_publicar_si(self):
        ps = [{'fecha': '2026-12-12', 'hora': '10:00', 'filas': []}, {'fecha': '2026-12-12', 'hora': '16:30', 'filas': []}]
        d = {'actualizado': '2026-12-12T12:30', 'competiciones': [comp(estado='en_curso', lenex={'pruebas': ps})]}
        self.assertEqual(V.frescura(d, datetime(2026, 12, 12, 15, 0)), [])        # comida: la sesión de la tarde aún no ha empezado
        self.assertIn('no se actualiza', V.frescura(d, datetime(2026, 12, 12, 17, 15))[0][2])      # ya empezó a las 16:30 y nada nuevo


class TestApiSinLeer(unittest.TestCase):
    def test_pruebas_oficiales_de_la_api_sin_tiempos_avisan(self):
        c = comp(estado='en_curso', lenex={'api': {'oficiales': 3, 'sin_leer': ['25 400 m Libre Femenino']}, 'pruebas': []})
        self.assertIn('400 m Libre', V.api_sin_leer(c)[0][2])
        self.assertEqual(V.api_sin_leer(comp(estado='en_curso', lenex={'api': {'oficiales': 3, 'sin_leer': []}})), [])
        self.assertEqual(V.api_sin_leer(comp(estado='en_curso')), [])


    def test_sin_carpeta_de_pdf_pero_leyendo_por_la_api_no_avisa(self):
        c = comp(estado='en_curso', enlaceWeb='https://candresultados.fanatacion.com/x/', lenex={'api': {'oficiales': 4, 'sin_leer': []}, 'pruebas': [{'id': 'a', 'nadadas': 3, 'filas': [{'t': 1}]}]})
        self.assertEqual(V.problemas({'competiciones': [c]}, date(2026, 12, 12)), [])


class TestFrescuraUltimoOk(unittest.TestCase):
    def test_si_el_flujo_corre_bien_no_hay_aviso_aunque_el_archivo_no_cambie(self):
        d = {'actualizado': '2026-12-12T19:53', 'competiciones': [{'id': 1, 'titulo': 'X', 'estado': 'en_curso', 'lenex': {'pruebas': []}}]}
        ahora = datetime(2026, 12, 12, 21, 30)
        self.assertTrue(V.frescura(d, ahora))
        self.assertEqual(V.frescura(d, ahora, datetime(2026, 12, 12, 21, 26)), [])
        self.assertTrue(V.frescura(d, ahora, datetime(2026, 12, 12, 20, 0)))
