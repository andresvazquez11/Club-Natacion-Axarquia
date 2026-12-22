import unittest
from pipeline import generar as G


def nad(n, y, ax=False, prov='MALAGA'):
    return {'n': n, 'c': 'C', 'p': prov.title(), 'y': y, 'g': 'M', 'and': prov in G.ANDALUCIA, 'mal': prov == 'MALAGA', 'ax': ax}


def marca(cs, pool):
    return {'cs': cs, 'pts': 1, 'pool': pool, 'date': '2026-12-01'}


class RankingsPiscina(unittest.TestCase):
    def test_puestos_totales_y_niveles(self):
        info = {1: nad('A', 2015, True), 2: nad('B', 2015, prov='MADRID'), 3: nad('C', 2015, prov='SEVILLA')}
        ls = G.listas_ranking({(1, '50 Libre'): marca(3200, '50m'), (2, '50 Libre'): marca(3100, '50m'), (3, '50 Libre'): marca(3300, '50m')}, info, {'M|2015'})
        self.assertEqual(list(ls), ['M|2015|50 Libre'])
        o = ls['M|2015|50 Libre']
        self.assertEqual((o['tes'], o['tan'], o['tma']), (3, 2, 1))
        self.assertEqual([x[0] for x in o['es']], ['B', 'A', 'C'])
        self.assertEqual([x[5] for x in o['an']], [1, 2])

    def test_los_del_club_salen_aunque_no_esten_entre_los_primeros(self):
        info = {k: nad(str(k), 2015) for k in range(1, 6)}
        info[9] = nad('Nuestro', 2015, True)
        m = {(k, '50 Libre'): marca(3000 + k, '25m') for k in info}
        o = G.listas_ranking(m, info, {'M|2015'}, top=2)['M|2015|50 Libre']
        self.assertEqual([(x[5], x[10]) for x in o['es']], [(1, 0), (2, 0), (6, 9)])


if __name__ == '__main__':
    unittest.main()
