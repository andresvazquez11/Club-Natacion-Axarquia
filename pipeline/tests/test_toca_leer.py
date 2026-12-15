import json
import os
import sys
import tempfile
import unittest
from datetime import date, datetime

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import toca_leer as T

D = {'competiciones': [{'desde': '2026-10-31', 'hasta': '2026-11-01'}, {'desde': '2026-11-29', 'hasta': '2026-11-29'}]}


class TestTocaLeer(unittest.TestCase):
    def test_dia_de_competicion_sin_horas_se_lee_siempre(self):
        self.assertTrue(T.toca(D, datetime(2026, 10, 31, 9, 13)))     # primer día (sin horas de pruebas: no se sabe, se lee)
        self.assertTrue(T.toca(D, datetime(2026, 11, 1, 22, 53)))     # último día
        self.assertFalse(T.toca(D, datetime(2026, 10, 30, 9, 23)))    # víspera: solo la pasada de cada hora
        self.assertFalse(T.toca(D, datetime(2026, 11, 2, 9, 3)))      # día siguiente: igual

    def test_solo_durante_las_sesiones(self):
        ps = [{'fecha': '2026-12-12', 'hora': h, 'sesion': 'Sábado · 5ª', 'filas': [{'t': 1000}]} for h in ('10:15', '12:00', '13:00')] + \
             [{'fecha': '2026-12-12', 'hora': h, 'sesion': 'Sábado · 6ª', 'filas': [{'t': 1000}]} for h in ('17:00', '19:00')]
        d = {'competiciones': [{'desde': '2026-12-10', 'hasta': '2026-12-13', 'lenex': {'pruebas': ps}}]}
        T_ = lambda h, m: T.toca(d, datetime(2026, 12, 12, h, m))
        self.assertFalse(T_(7, 13))        # de madrugada nadie nada
        self.assertFalse(T_(9, 40))        # 35 min antes: aún no
        self.assertTrue(T_(10, 1))         # 15 min antes de la primera prueba
        self.assertTrue(T_(11, 13))
        self.assertTrue(T_(13, 59))        # hasta 60 min tras la última de la mañana
        self.assertFalse(T_(14, 13))
        self.assertFalse(T_(15, 5))        # comida: no se lee cada 4 min…
        self.assertTrue(T_(15, 24))        # …solo una pasada en medio del hueco
        self.assertFalse(T_(15, 40))       # y sin pasada por hora entre sesiones
        self.assertTrue(T_(16, 50))
        self.assertTrue(T_(19, 59))
        self.assertFalse(T_(20, 30))
        self.assertTrue(T_(9, 2))          # una pasada una hora antes de empezar el día
        self.assertTrue(T_(21, 2))         # y otra una hora después de cerrarlo
        ps[2]['filas'] = [{'t': None}]      # la última prueba de la mañana aún sin tiempos publicados: se sigue leyendo (hasta 4 h)
        self.assertTrue(T_(15, 5))

    def test_sin_competicion_solo_la_pasada_de_cada_hora(self):
        self.assertFalse(T.toca(D, datetime(2026, 11, 7, 10, 13)))
        self.assertFalse(T.toca(D, datetime(2026, 11, 7, 10, 0)))
        self.assertFalse(T.toca(D, datetime(2026, 11, 7, 10, 43)))    # el reloj propio de GitHub (:43) no cuenta
        self.assertTrue(T.toca(D, datetime(2026, 11, 7, 10, 40)))     # Cloudflare, de viernes a domingo
        self.assertTrue(T.toca(D, datetime(2026, 11, 5, 10, 41)))     # entre semana

    def test_sin_datos_se_lee(self):
        self.assertTrue(T.toca(None, datetime(2026, 11, 7, 10, 13)))
        self.assertTrue(T.toca({}, datetime(2026, 11, 7, 10, 13)))

    def test_fechas_raras_no_rompen(self):
        self.assertFalse(T.toca({'competiciones': [{'desde': 'x'}, {'desde': '2026-11-29', 'hasta': 'mal'}, {}]}, datetime(2026, 11, 7, 10, 13)))

    def test_salida_para_github(self):
        d = tempfile.mkdtemp(); f = os.path.join(d, 'out')
        T.main(['--salida', f])
        self.assertIn(open(f).read().strip(), ('toca=si', 'toca=no'))


if __name__ == '__main__':
    unittest.main()


class TestForzar(unittest.TestCase):
    def test_forzar_salta_el_filtro(self):
        import tempfile, os
        with tempfile.TemporaryDirectory() as d:
            f = os.path.join(d, 'out')
            T.main(['--salida', f, '--forzar'])
            self.assertIn('toca=si', open(f).read())
