"""Avisos del análisis de la jornada: uno por nadador y uno del club, una sola vez, solo de jornadas recientes."""
import os, sys, unittest
from datetime import date

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import avisar_analisis as V

ANA = {'3144': {'generado': '2026-12-20', 'fecha': '2026-12-19', 'titulo': '3ª Jornada Liga Alevín – Zona oriental (Las Gabias)',
                'club': 'Hoy nos desplazamos hasta Granada, a la piscina de Las Gabias. Fue una gran jornada.\n\nSegundo párrafo.',
                'nadadores': {'1': 'Benicio eligió una prueba de las que exigen cabeza: el 200 estilos. Y salió bien.\n\nOtro párrafo.', '2': 'Ana bajó 29 s.'}}}
NOM = {'1': 'Benicio Vazquez Altamirano', '2': 'ANA QUINTANA'}


class Avisos(unittest.TestCase):
    def test_un_aviso_por_nadador_y_uno_del_club(self):
        m, nuevos = V.calcular(ANA, set(), NOM, date(2026, 12, 20))
        self.assertEqual(len(m), 3)
        a = next(x for x in m if x['ids'] == ['1']) if False else [x for x in m if x.get('ids') == ['1']][0]
        self.assertEqual(a['tipo'], 'resumen'); self.assertEqual(a['url'], 'club.html#nadador/1')
        self.assertTrue(a['titulo'].startswith('Benicio: así fue su jornada en Las Gabias'))
        self.assertLessEqual(len(a['cuerpo']), 300)
        c = [x for x in m if x['tipo'] == 'club'][0]
        self.assertEqual(c['url'], 'club.html#club'); self.assertIn('Las Gabias', c['titulo'])
        self.assertEqual(set(nuevos), {'an|3144|1', 'an|3144|2', 'ancl|3144'})
        self.assertEqual([x for x in m if x.get('ids') == ['2']][0]['titulo'].split(':')[0], 'Ana')

    def test_el_club_no_repite_a_quien_ya_tiene_el_de_su_nadador(self):
        m, _ = V.calcular(ANA, set(), NOM, date(2026, 12, 20))
        c = [x for x in m if x['tipo'] == 'club'][0]
        self.assertEqual(c['excluir'], ['1', '2'])
        self.assertIn('crónica del club', [x for x in m if x.get('ids') == ['1']][0]['cuerpo'])
        # aunque el aviso del nadador ya se mandara antes, el del club sigue sin repetirle
        m2, _ = V.calcular(ANA, {'an|3144|1', 'an|3144|2'}, NOM, date(2026, 12, 20))
        self.assertEqual([x['tipo'] for x in m2], ['club']); self.assertEqual(m2[0]['excluir'], ['1', '2'])

    def test_solo_una_vez(self):
        _, nuevos = V.calcular(ANA, set(), NOM, date(2026, 12, 20))
        m2, _ = V.calcular(ANA, set(nuevos), NOM, date(2026, 12, 20))
        self.assertEqual(m2, [])

    def test_no_avisa_de_jornadas_antiguas_salvo_que_se_pida(self):
        m, _ = V.calcular(ANA, set(), NOM, date(2027, 2, 1))
        self.assertEqual(m, [])
        m, _ = V.calcular(ANA, set(), NOM, date(2027, 2, 1), solo='3144')
        self.assertEqual(len(m), 3)

    def test_sin_club(self):
        m, _ = V.calcular(ANA, set(), NOM, date(2026, 12, 20), con_club=False)
        self.assertEqual([x['tipo'] for x in m], ['resumen', 'resumen'])


if __name__ == '__main__':
    unittest.main()
