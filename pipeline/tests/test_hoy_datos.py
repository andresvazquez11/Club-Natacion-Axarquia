"""Recalcular con la descarga guardada: la fecha de la web es la de la última lectura de la RFEN, no la de hoy."""
import datetime, os, sys, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import generar as G


class HoyDatos(unittest.TestCase):
    def test_fecha(self):
        with mock.patch.dict(os.environ, {'CNA_HOY': '2026-12-17'}): self.assertEqual(G.hoy_datos(), datetime.date(2026, 12, 17))
        with mock.patch.dict(os.environ, {'CNA_HOY': ''}): self.assertEqual(G.hoy_datos(), datetime.date.today())


if __name__ == '__main__':
    unittest.main()
