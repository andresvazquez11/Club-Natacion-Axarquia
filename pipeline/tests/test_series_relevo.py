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


class TestMarcasDirectoFinal(unittest.TestCase):
    def test_serie_y_final_cuentan_una_vez(self):
        import sys, os
        sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
        from generar import marcas_directo
        fila = lambda n, t, nac, puesto: {'n': n, 'rfen': str(n), 't': t, 'nac': nac, 'puesto': puesto, 'estado': '', 'club': 'X'}
        d = {'competiciones': [{'id': 1, 'titulo': 'C', 'lenex': {'piscina': '25 m', 'lugar': 'L', 'pruebas': [
            {'nombre': '100 Espalda', 'sexo': 'F', 'fecha': '2026-12-13', 'hora': '11:26', 'filas': [fila(1, 7063, 2012, 3), fila(2, 7000, 2012, 1), fila(3, 7500, 2012, 5)]},
            {'nombre': '100 Espalda', 'sexo': 'F', 'fecha': '2026-12-13', 'hora': '17:57', 'filas': [fila(1, 7053, 2012, 2), fila(2, 7010, 2012, 1)]}]}}]}
        base = {'profile_id': 1, 'estilo': 'x', 'date': '2020-01-01', 'id_tipo_piscina': '25m', 'genero': 'F'}
        n = marcas_directo([base], d)
        self.assertEqual(len(n), 1)
        self.assertEqual(n[0]['valor_original'], 7053)      # la de la final, no la de la serie
        self.assertEqual((n[0]['cpos'], n[0]['cn']), (2, 3))  # 3 nadadoras de 2012 (no 5 filas)
