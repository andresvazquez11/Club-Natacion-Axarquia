import json, os, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import generar as G
import postas as P


def rfen(pid, ev, cs, d='14/11/2026', parcial=False, club='C.N. AXARQUIA', comp='2ª JORNADA'):
    return {'profile_id': pid, 'nombre': f'N{pid}', 'genero': 'M', 'fecha_nacimiento': '2012', 'club': club, 'provincia': 'MALAGA', 'estilo': ev,
            'valor_original': cs, 'id_tipo_piscina': '25m', 'date': d, 'parcial': parcial, 'competition_name': comp, 'location': 'MALAGA',
            'id_tipo_crono': 'Electrónico', 'record_mundo': 4500}


def carrera(nombre='4x100 Estilos', equipos=None, piscina='25m'):
    return {'id': 1, 'titulo': '2ª Jornada FAN', 'piscina': piscina, 'lugar': 'Málaga', 'fecha': '2026-11-14', 'relevos': [
        {'num': 1, 'nombre': nombre, 'sexo': 'M', 'cat': '', 'fecha': '2026-11-14', 'sesion': 1, 'equipos': equipos or [
            ['C.N. Axarquia', 26000, 1, [], [['A', 2012, '10', 6500, []], ['B', 2012, '11', 7000, []]], '', '', 1],
            ['Otro Club', 25000, 2, [], [['C', 2012, '12', 6000, []]], '', '', 1]]}]}


def leer(*carreras):
    with tempfile.TemporaryDirectory() as d:
        for i, c in enumerate(carreras):
            with open(os.path.join(d, f'{i}.json'), 'w', encoding='utf-8') as f:
                json.dump(c, f)
        return P.leer(d)


class TestPostas(unittest.TestCase):
    def test_prueba_de_la_primera_posta(self):
        for relevo, ev in (('4x100 Estilos', '100 Espalda'), ('4x200 Libre', '200 Libre'), ('4x50 Braza', '50 Braza'), ('4 x 50 m Estilos', '50 Espalda'), ('100 Libre', None)):
            self.assertEqual(P.prueba_de(relevo), ev)

    def test_solo_el_primero_y_solo_del_club(self):
        L = leer(carrera(), {'indice': []})
        self.assertEqual([(x['pid'], x['ev'], x['cs'], x['relevo']) for x in L], [(10, '100 Espalda', 6500, '4x100 Estilos')])

    def test_no_repite_ni_usa_piscina_desconocida(self):
        self.assertEqual(len(leer(carrera(), carrera())), 1)
        self.assertEqual(leer(carrera(piscina=None)), [])

    def test_suma_las_antiguas_sin_repetir(self):
        vieja = {'pid': 10, 'ev': '100 Espalda', 'cs': 6900, 'fecha': '2025-12-11', 'pool': '50m', 'relevo': '4x100 Estilos', 'titulo': 'X', 'lugar': ''}
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, 'c.json'), 'w', encoding='utf-8') as f:
                json.dump(carrera(), f)
            base = os.path.join(d, 'base.txt')
            with open(base, 'w', encoding='utf-8') as f:
                json.dump([vieja, P.leer(d)[0]], f)
            self.assertEqual([x['cs'] for x in P.leer(d, base=base)], [6900, 6500])

    def test_toma_competicion_y_crono_de_la_rfen(self):
        L = leer(carrera())
        manual = dict(rfen(10, '100 Espalda', 6500, parcial=True), id_tipo_crono='Manual', competition_name='LA DE LA RFEN')
        r = P.filas([rfen(10, '100 Libre', 6000), manual], L, G.iso)[0]
        self.assertEqual((r['competition_name'], r['id_tipo_crono'], r['posta'], r['value']), ('LA DE LA RFEN', 'Manual', '4x100 Estilos', '00:01:05.00'))
        # sin su fila en la RFEN: la competición de la jornada, para que salga junto a sus otras pruebas
        self.assertEqual(P.filas([rfen(10, '100 Libre', 6000)], L, G.iso)[0]['competition_name'], '2ª JORNADA')

    def test_no_duplica_la_que_ya_es_oficial_ni_inventa_nadadores(self):
        L = leer(carrera())
        self.assertEqual(P.filas([rfen(10, '100 Espalda', 6500)], L, G.iso), [])
        self.assertEqual(P.filas([rfen(99, '100 Libre', 6000)], L, G.iso), [])

    def test_records_si_puestos_del_club_no(self):
        fila = lambda cs, *posta: ('2026-11-14', cs, '25m', 'C', 'L', 500, None, None, 0, *posta)
        hist = {(10, '100 Espalda'): [fila(7000), fila(6500, '4x100 Estilos')], (11, '100 Espalda'): [fila(6800)], (12, '100 Espalda'): [fila(6400, '4x100 Estilos')]}
        ev = lambda cs, **k: dict({'e': '100 Espalda', 'cs': cs, 'pool': '25m'}, **k)
        nad = [{'id': 10, 'n': 'A', 'y': 2012, 'g': 'M', 'ev': [ev(6500, posta='4x100 Estilos', ri={'cs': 7000, 'pool': '25m'})]},
               {'id': 11, 'n': 'B', 'y': 2012, 'g': 'M', 'ev': [ev(6800)]},
               {'id': 12, 'n': 'C', 'y': 2012, 'g': 'M', 'ev': [ev(6400, posta='4x100 Estilos', ri=None)]}]
        recs = G.records_club(nad, hist)
        self.assertEqual([x[1] for x in recs['M|E15|100 Espalda|25m'] if x[0] in (10, 11, 12)][:2], [6400, 6500])
        G.puestos_club(nad, hist, {})
        self.assertEqual((nad[0]['ev'][0]['cl']['hoy'], nad[1]['ev'][0]['cl']['hoy'], nad[2]['ev'][0].get('cl')), ([2, 2], [1, 2], None))


if __name__ == '__main__':
    unittest.main()
