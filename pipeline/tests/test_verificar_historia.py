"""El verificador del texto de «La historia del CNA» debe dar el visto bueno al texto publicado y rechazar cifras inventadas,
nombres mal escritos, cambios fuera de los capítulos vivos y el capítulo de promesas sin su aviso."""
import copy, json, os, sys, unittest

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, '..'))
import verificar_historia as V
import historia_club as HC

RAIZ = os.path.dirname(os.path.dirname(AQUI))
TEXTO = json.load(open(os.path.join(RAIZ, 'pipeline', 'historia_club_texto.json'), encoding='utf-8'))
_, DOS = HC.calcular()
DOS = {'dossier': DOS, 'datos': _['datos']}


def cap(t, i):
    return next(c for c in t['capitulos'] if c['id'] == i)


class T(unittest.TestCase):
    def test_texto_publicado_pasa(self):
        self.assertEqual(V.revisar(DOS, TEXTO, 'libro'), [])

    def test_numero_inventado(self):
        t = copy.deepcopy(TEXTO); cap(t, 'hoy')['parrafos'][0] += ' Lleva 77777 récords.'
        self.assertTrue(any('77777' in a for a in V.revisar(DOS, t, 'libro')))

    def test_tiempo_inventado(self):
        t = copy.deepcopy(TEXTO); cap(t, 'hoy')['parrafos'][0] += ' Marcó 1:11,11.'
        self.assertTrue(any('1:11,11' in a for a in V.revisar(DOS, t, 'libro')))

    def test_nombre_mal_escrito(self):
        t = copy.deepcopy(TEXTO); cap(t, 'hoy')['parrafos'][0] += ' Gracias a Cristina Gallego Perez.'
        self.assertTrue(any('nombre' in a for a in V.revisar(DOS, t, 'libro')))

    def test_vivos_no_toca_otros_capitulos(self):
        t = copy.deepcopy(TEXTO); cap(t, 'origen')['parrafos'][0] += ' Cambio.'
        self.assertTrue(any('origen' in a for a in V.revisar(DOS, t, 'vivos', TEXTO)))
        t = copy.deepcopy(TEXTO); cap(t, 'hoy')['parrafos'][0] += ' Cambio.'
        self.assertEqual(V.revisar(DOS, t, 'vivos', TEXTO), [])

    def test_promesas_sin_aviso(self):
        t = copy.deepcopy(TEXTO); c = cap(t, 'futuro'); c['parrafos'] = [p.replace('temporadas pasadas', 'otros cursos').replace('temporadas anteriores', 'otros cursos') for p in c['parrafos']]
        self.assertTrue(any('futuro' in a for a in V.revisar(DOS, t, 'libro')))

    def test_frase_imposible_y_emoji(self):
        t = copy.deepcopy(TEXTO); cap(t, 'cierre')['parrafos'][0] += ' Es la primera vez en la historia 🏆.'
        a = V.revisar(DOS, t, 'libro')
        self.assertTrue(any('probar' in x for x in a) and any('emoji' in x for x in a))

    def test_record_interno(self):
        t = copy.deepcopy(TEXTO); t['intro'] = t['intro'].replace('internos del club', 'del club')
        self.assertTrue(any('intro' in a and 'interno' in a for a in V.revisar(DOS, t, 'libro')))

    def test_estructura(self):
        t = copy.deepcopy(TEXTO); t['capitulos'].pop(2)
        self.assertTrue(any('capítulos distintos' in a for a in V.revisar(DOS, t, 'libro')))


if __name__ == '__main__':
    unittest.main()
