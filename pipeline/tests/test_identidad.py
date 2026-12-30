"""Los números de la RFEN que cambian: la misma persona sale siempre completa y una sola vez."""
import gzip, json, os, re, sys, unittest
from collections import defaultdict
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, 'pipeline'))
import identidad as I


def fila(p, n='ANA PEREZ RUIZ', y=2014, g='F', club='C.N. AXARQUIA'):
    return {'profile_id': p, 'nombre': n, 'fecha_nacimiento': y, 'genero': g, 'club': club}


class Identidad(unittest.TestCase):
    def test_un_numero_nuevo_se_une_solo(self):
        self.assertEqual(I.nuevos([fila(9, 'Ana  Pérez Ruiz')], [fila(5)]), {9: 5})

    def test_no_une_a_dos_personas(self):
        self.assertEqual(I.nuevos([fila(9, y=2015)], [fila(5)]), {})
        self.assertEqual(I.nuevos([fila(9, g='M')], [fila(5)]), {})
        self.assertEqual(I.nuevos([fila(9)], [fila(5), fila(6)]), {})
        self.assertEqual(I.nuevos([fila(9, club='OTRO')], [fila(5)]), {})
        self.assertEqual(I.nuevos([fila(5)], [fila(5)]), {})

    def test_unir_y_sin_cadenas(self):
        self.assertEqual([r['profile_id'] for r in I.unir([fila(6314845), fila(5)])], [7082096, 5])
        self.assertFalse(set(I.MISMO) & set(I.MISMO.values()))

    def test_los_avisos_llegan_con_los_dos_numeros(self):
        import avisos
        self.assertEqual(avisos.con_otros_numeros([{'ids': ['3135314'], 't': 1}, {'t': 2}]), [{'ids': ['3135314', '7091647'], 't': 1}, {'t': 2}])

    def test_nadie_repetido_en_los_datos_del_club(self):
        with gzip.open(os.path.join(RAIZ, 'pipeline', 'club_historico.json.gz'), 'rt', encoding='utf-8') as f:
            ch = json.load(f)
        de = defaultdict(set)
        for L in ch.values():
            for r in L:
                de[(I.clave_persona(r['nombre'], r['fecha_nacimiento']), r['genero'])].add(r['profile_id'])
        self.assertEqual({k: v for k, v in de.items() if len(v) > 1}, {})
        self.assertFalse({r['profile_id'] for L in ch.values() for r in L} & set(I.MISMO))


if __name__ == '__main__':
    unittest.main()
