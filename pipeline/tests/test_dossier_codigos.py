"""Un nadador con dos códigos RFEN (mismo nombre, año y sexo; a veces con otro orden o espacios) es UNA persona:
su historial no puede cortarse al cambiar de código (pasó con Leonardo García Trujillo: 6314845 en 24-25 y 7082096 desde 25-26)."""
import gzip, json, os, sys, tempfile, unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import dossier_analisis as D


def fila(pid, nombre, anio, fecha, valor, piscina='25m', estilo='100 Libre'):
    return {'profile_id': pid, 'nombre': nombre, 'fecha_nacimiento': anio, 'genero': 'M', 'estilo': estilo, 'valor_original': valor,
            'id_tipo_piscina': piscina, 'competition_name': 'X', 'location': 'Y', 'date': fecha, 'posicion': None}


class CodigosRfen(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.tmp, 'pipeline'))
        hist = {'2425': [fila(6314845, 'LEONARDO GARCIA TRUJILLO', 2015, '08/03/2025', 11661)],
                '2526': [fila(7082096, 'LEONARDO  GARCIA TRUJILLO ', 2015, '31/01/2026', 10841),
                         fila(5, 'OTRO NADADOR', 2015, '31/01/2026', 9000)]}
        with gzip.open(os.path.join(self.tmp, 'pipeline', 'club_historico.json.gz'), 'wt', encoding='utf-8') as f:
            json.dump(hist, f)
        self.viejo, D.RAIZ = D.RAIZ, self.tmp
        self.web = {'swimmers': [{'id': 7082096, 'n': 'Garcia Trujillo Leonardo', 'y': 2015, 'g': 'M', 'ev': []},
                                 {'id': 5, 'n': 'Otro Nadador', 'y': 2015, 'g': 'M', 'ev': []}]}

    def tearDown(self):
        D.RAIZ = self.viejo

    def test_alias_une_aunque_cambie_el_orden_o_los_espacios(self):
        self.assertEqual(D.alias_codigos(self.web), {'6314845': '7082096'})

    def test_historial_unido_bajo_el_codigo_actual(self):
        H = D.historia_global(self.web, D.alias_codigos(self.web))
        marcas = H[('7082096', '100 Libre', '25m')]
        self.assertEqual([x[0] for x in marcas], ['2025-03-08', '2026-01-31'])
        self.assertNotIn(('6314845', '100 Libre', '25m'), H)

    def test_distinto_anio_no_se_une(self):
        web = {'swimmers': [{'id': 7082096, 'n': 'Leonardo Garcia Trujillo', 'y': 2014, 'g': 'M', 'ev': []}]}
        self.assertEqual(D.alias_codigos(web), {})


if __name__ == '__main__':
    unittest.main()
