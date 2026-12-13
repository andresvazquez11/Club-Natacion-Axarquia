import unittest
from pipeline.fan_directo import conservar_series_sin_publicar


class SeriesRelevo(unittest.TestCase):
    def test_conserva_la_serie_sin_publicar(self):
        previas = [{'serie': 1, 'calle': 3, 't': None, 'n': 'A (relevo)'}, {'serie': 2, 'calle': 4, 't': None, 'n': 'B (relevo)'}]
        api = [{'serie': 1, 'calle': 3, 't': 27000, 'n': 'A (relevo)'}]
        out = conservar_series_sin_publicar(api, previas)
        self.assertEqual(sorted({f['serie'] for f in out}), [1, 2])
        self.assertEqual(len(out), 2)

    def test_no_duplica_si_la_api_ya_trae_la_serie(self):
        previas = [{'serie': 2, 'calle': 4, 't': None, 'n': 'B (relevo)'}]
        api = [{'serie': 2, 'calle': 4, 't': 28000, 'n': 'B (relevo)'}]
        self.assertEqual(len(conservar_series_sin_publicar(api, previas)), 1)
