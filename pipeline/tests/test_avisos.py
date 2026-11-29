import copy
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import avisos as A


def fila(serie, calle, n, rfen=None, t=None, puesto=None, estado=''):
    return {'serie': serie, 'calle': calle, 'n': n, 'club': 'X', 'nac': 2015, 't': t, 'puesto': puesto, 'cat': '', 'estado': estado, 'rfen': rfen}


def comp(pruebas, estado='en_curso'):
    return {'competiciones': [{'id': 77, 'estado': estado, 'lenex': {'pruebas': pruebas}}]}


def prueba(pid, num, nombre, filas, sesion='1', hora='10:00'):
    return {'id': pid, 'num': num, 'nombre': nombre, 'sesion': sesion, 'fecha': '2026-11-28', 'hora': hora, 'filas': filas}


class TestAvisos(unittest.TestCase):
    def test_formato_de_tiempo(self):
        self.assertEqual((A.fmt(10814), A.fmt(4152), A.fmt(6000)), ('1:48.14', '41.52', '1:00.00'))

    def test_secuencia_nada_pronto_sale_ahora_resultado_y_resumen(self):
        def d(t1, t2, t3):   # 3 series de 100 Braza; el nadador del club (BENICIO, 6200218) está en la 3
            return comp([prueba('p1', 1, '100 Braza', [fila(1, 4, 'Ana Perez', None, t1), fila(2, 4, 'Luis Gil', None, t2), fila(3, 7, 'BENICIO VAZQUEZ', '6200218', t3, 3 if t3 else None)])])
        est = {'comps': {'77': '2026-11-28'}}      # ya se vio antes (empezó la competición)
        m, est = A.calcular(d(None, None, None), est, '2026-11-28')
        self.assertEqual([x['titulo'] for x in m], ['Benicio nada pronto']); self.assertIn('Faltan 2 series', m[0]['cuerpo']); self.assertIn('serie 3 de 3, calle 7', m[0]['cuerpo'])
        self.assertEqual(m[0]['ids'], ['6200218']); self.assertEqual(m[0]['url'], 'club.html#directo?c=77&n=6200218')
        m, est = A.calcular(d(9000, None, None), est, '2026-11-28'); self.assertEqual(m, [])            # sigue «pronto», no se repite
        m, est = A.calcular(d(9000, 9100, None), est, '2026-11-28'); self.assertEqual([x['titulo'] for x in m], ['Benicio sale ahora'])
        m, est = A.calcular(d(9000, 9100, 10814), est, '2026-11-28')
        self.assertEqual([x['tipo'] for x in m], ['res', 'resumen']); self.assertIn('100 Braza: 1:48.14 · 3º de 3 en la clasificación', m[0]['cuerpo'])
        self.assertEqual(m[1]['url'], 'club.html#nadador/6200218/resultados')
        m, est = A.calcular(d(9000, 9100, 10814), est, '2026-11-28'); self.assertEqual(m, [])           # nada se repite

    def test_pruebas_anteriores_cuentan_como_series_por_delante(self):
        d = comp([prueba('p1', 1, '50 Libre', [fila(1, 1, 'A B', None, None), fila(2, 1, 'C D', None, None), fila(3, 1, 'E F', None, None), fila(4, 1, 'G H', None, None)], hora='10:00'),
                  prueba('p2', 2, '100 Braza', [fila(1, 7, 'BENICIO X', '6200218', None)], hora='10:20')])
        m, _ = A.calcular(d, {'comps': {'77': '2026-11-28'}}, '2026-11-28'); self.assertEqual(m, [])    # 4 series por delante: todavía no (se avisa a partir de 3)
        d['competiciones'][0]['lenex']['pruebas'][0]['filas'][0]['t'] = 3000
        m, _ = A.calcular(d, {'comps': {'77': '2026-11-28'}}, '2026-11-28'); self.assertEqual([x['titulo'] for x in m], ['Benicio nada pronto'])   # quedan 3

    def test_la_primera_vez_que_se_ve_una_competicion_no_avisa_de_lo_ya_nadado(self):
        d = comp([prueba('p1', 1, '100 Braza', [fila(1, 7, 'BENICIO X', '6200218', 10814, 3)])])
        m, est = A.calcular(d, {}, '2026-11-28'); self.assertEqual(m, []); self.assertIn('77', est['comps'])

    def test_solo_competiciones_en_curso_y_solo_nadadores_del_club(self):
        pr = [prueba('p1', 1, '100 Braza', [fila(1, 7, 'BENICIO X', '6200218', 10814, 3), fila(1, 6, 'Rival', None, 11000, 4), fila(0, 0, 'C.N. Axarquia (relevo)', 'club', 12000, 2)])]
        self.assertEqual(A.calcular(comp(pr, 'terminada'), {'comps': {'77': '2026-11-28'}}, '2026-11-28')[0], [])
        m, _ = A.calcular(comp(pr), {'comps': {'77': '2026-11-28'}}, '2026-11-28'); self.assertEqual([x['ids'] for x in m if x['tipo'] == 'res'], [['6200218']])

    def test_descalificado_y_olvido_de_competiciones_antiguas(self):
        d = comp([prueba('p1', 1, '50 Espalda', [fila(1, 1, 'BENICIO X', '6200218', None, None, 'DSQ')])])
        m, _ = A.calcular(d, {'comps': {'77': '2026-11-28'}}, '2026-11-28'); self.assertIn('descalificado', m[0]['cuerpo'])
        _, est = A.calcular({'competiciones': []}, {'comps': {'1': '2026-01-01'}, 'enviados': ['r|1|p|1']}, '2026-11-28'); self.assertEqual((est['comps'], est['enviados']), ({}, []))


if __name__ == '__main__':
    unittest.main()
