import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import sitio as S


class DireccionDeLaWeb(unittest.TestCase):
    def test_url_con_barra_final_y_sustitucion_por_variable(self):
        u = S.url_sitio()
        self.assertTrue(u.startswith('https://') and u.endswith('/'))
        os.environ['SITIO_URL'] = 'https://club.ejemplo.org'
        try:
            self.assertEqual(S.url_sitio(), 'https://club.ejemplo.org/')
            self.assertEqual(S.sin_protocolo(), 'club.ejemplo.org')
        finally:
            del os.environ['SITIO_URL']

    def test_los_ics_usan_la_direccion_configurada(self):
        import fan_directo as F
        os.environ['SITIO_URL'] = 'https://club.ejemplo.org/'
        try:
            import importlib; importlib.reload(F)
            t = F.ics_de({'id': 7, 'titulo': 'X', 'desde': '2026-12-19', 'hasta': '2026-12-19', 'estado': 'proxima'})
            self.assertIn('https://club.ejemplo.org/club.html#directo?c=7', t.replace('\r\n ', ''))
        finally:
            del os.environ['SITIO_URL']; importlib.reload(F)
