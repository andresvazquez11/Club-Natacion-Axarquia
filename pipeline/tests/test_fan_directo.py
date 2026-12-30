import io
import json
import os
import sys
import unittest
import zipfile
from datetime import date, datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import fan_directo as F

CAL = """<div id='jev_maincal'><ul class='ev_ul'>
<li class='ev_td_li' style="border-color:#0505fa;"> Viernes, 09 Enero 2026 - Sábado, 10 Enero 2026 <br/>
<a class="ev_link_row" href="/index.php/natacion/ctos-andalucia/eventodetalle/2906/66/campeonato" title="x"> Campeonato FAN Invierno piscina 50</a> :: Ctos.</li>
<li class='ev_td_li'> Sábado, 24 Octubre 2026 08:00 - 18:00 <br/>
<a class="ev_link_row" href="/index.php/natacion/eventos-provinciales/calendario-malaga/eventodetalle/3220/77/1-jornada"> 1ª Jornada Liga &amp; más.</a></li>
</ul></div>"""

EVENTO = """<p><a href="/index.php/component/phocadownload/category/174-archivos?download=20387:series">Series FAN Grupo 1.</a></p>
<p><a href="https://fanatacion.es/resultados/malaga/2526/PBA/FINAL_PBA/index.html">WEB CAMPEONATO</a></p>"""

LENEX = """<?xml version="1.0" encoding="UTF-8"?>
<LENEX version="3.0"><MEETS><MEET name="Jornada" city="MALAGA" course="SCM">
<SESSIONS><SESSION date="2026-10-18" number="1" name="1a"><EVENTS>
<EVENT eventid="10" number="1" gender="F" daytime="10:00" status="OFFICIAL"><SWIMSTYLE distance="50" stroke="FREE" relaycount="1"/>
<AGEGROUPS><AGEGROUP agemin="10" agemax="11"><RANKINGS><RANKING place="1" resultid="100"/><RANKING place="2" resultid="101"/></RANKINGS></AGEGROUP></AGEGROUPS>
<HEATS><HEAT heatid="1000" number="1"/><HEAT heatid="1001" number="2"/></HEATS></EVENT>
</EVENTS></SESSION></SESSIONS>
<CLUBS>
<CLUB name="C.N. Axarquia"><ATHLETES>
<ATHLETE firstname="Lucía" lastname="Romero Gil" birthdate="2015-03-01" gender="F" license="1"><RESULTS>
<RESULT eventid="10" resultid="100" heatid="1001" lane="4" swimtime="00:00:35.20" entrytime="00:00:36.00"><SPLITS><SPLIT distance="25" swimtime="00:00:16.90"/></SPLITS></RESULT>
</RESULTS></ATHLETE>
<ATHLETE firstname="Ana" lastname="Nueva" birthdate="2015-01-01" gender="F" license="2"><RESULTS>
<RESULT eventid="10" resultid="102" heatid="1000" lane="3" swimtime="00:00:00.00"/>
</RESULTS></ATHLETE></ATHLETES></CLUB>
<CLUB name="C.N. Mijas"><ATHLETES>
<ATHLETE firstname="Eva" lastname="Sol" birthdate="2014-05-05" gender="F" license="3"><RESULTS>
<RESULT eventid="10" resultid="101" heatid="1001" lane="5" swimtime="00:00:36.10"/>
</RESULTS></ATHLETE></ATHLETES></CLUB>
</CLUBS></MEET></MEETS></LENEX>""".encode('utf-8')


def zip_de(xml):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w') as z:
        z.writestr('results.lef', xml)
    return b.getvalue()


class TestDirecto(unittest.TestCase):
    def test_calendario(self):
        ev = F.eventos_calendario(CAL, 66, 'Andalucía')
        self.assertEqual([(e['id'], e['desde'], e['hasta']) for e in ev], [(2906, '2026-01-09', '2026-01-10'), (3220, '2026-10-24', '2026-10-24')])
        self.assertEqual(ev[1]['titulo'], '1ª Jornada Liga & más')
        self.assertTrue(ev[1]['url'].startswith('https://www.fan.es/index.php/'))

    def test_documentos_y_web_campeonato(self):
        web, docs = F.documentos(EVENTO)
        self.assertEqual(web, ['https://fanatacion.es/resultados/malaga/2526/PBA/FINAL_PBA/'])
        self.assertEqual(docs[0]['t'], 'Series FAN Grupo 1')
        self.assertTrue(docs[0]['url'].startswith('https://www.fan.es/index.php/component/phocadownload'))

    def test_tiempos(self):
        self.assertEqual(F.cs_de('00:01:05.32'), 6532)
        self.assertEqual(F.cs_de('00:00:31.02'), 3102)       # «.02» son 2 centésimas
        self.assertEqual(F.postas({50: 2635, 100: 5188, 150: 7675}, 10160, 50), [2635, 2553, 2487, 2485])
        self.assertEqual(F.postas({50: 2635}, 10160, 50), [2635, None, None, None])
        self.assertIsNone(F.cs_de('00:00:00.00'))
        self.assertIsNone(F.cs_de(''))

    def test_lenex_series_puestos_y_nuestros(self):
        L = F.leer_lenex(zip_de(LENEX), {('lucia romero gil', 2015): '6313922'})
        self.assertEqual((L['lugar'], L['piscina']), ('MALAGA', '25 m'))
        p = L['pruebas'][0]
        self.assertEqual((p['nombre'], p['sexo'], p['nadadas']), ('50 Libre', 'F', 2))
        self.assertEqual([(f['serie'], f['calle'], f['n']) for f in p['filas']], [(1, 3, 'Ana Nueva'), (2, 4, 'Lucía Romero Gil'), (2, 5, 'Eva Sol')])
        lucia = p['filas'][1]
        self.assertEqual((lucia['t'], lucia['puesto'], lucia['cat'], lucia['rfen'], lucia['parc']), (3520, 1, '10-11 años', '6313922', [1690]))
        self.assertEqual(p['filas'][0]['rfen'], '?')     # del club pero sin emparejar con la web
        self.assertIsNone(p['filas'][2]['rfen'])        # de otro club
        self.assertIsNone(p['filas'][0]['t'])           # aún sin nadar

    def test_lenex_relevistas(self):
        xml = b"""<?xml version="1.0" encoding="UTF-8"?>
<LENEX version="3.0"><MEETS><MEET name="Clubes" city="MALAGA" course="SCM">
<SESSIONS><SESSION date="2026-10-18" number="1"><EVENTS>
<EVENT eventid="20" number="17" gender="M" daytime="13:36"><SWIMSTYLE distance="50" stroke="FREE" relaycount="4"/></EVENT>
</EVENTS></SESSION></SESSIONS>
<CLUBS><CLUB name="C.N. Axarquia"><ATHLETES>
<ATHLETE athleteid="1" firstname="Miguel Angel" lastname="Chica Mata" birthdate="2009-01-01"/>
<ATHLETE athleteid="2" firstname="Carlos" lastname="Ramirez Porras" birthdate="2009-01-01"/>
<ATHLETE athleteid="3" firstname="Luis" lastname="Anaya Carrion" birthdate="2010-01-01"/>
<ATHLETE athleteid="4" firstname="Ivan" lastname="Barranquero Barba" birthdate="2009-01-01"/>
</ATHLETES><RELAYS><RELAY gender="M" number="1"><RESULTS>
<RESULT eventid="20" resultid="9" lane="6" swimtime="00:01:41.60"><SPLITS>
<SPLIT distance="50" swimtime="00:00:26.35"/><SPLIT distance="100" swimtime="00:00:51.88"/><SPLIT distance="150" swimtime="00:01:16.75"/></SPLITS>
<RELAYPOSITIONS><RELAYPOSITION athleteid="4" number="4"/><RELAYPOSITION athleteid="1" number="1"/>
<RELAYPOSITION athleteid="2" number="2"/><RELAYPOSITION athleteid="3" number="3"/></RELAYPOSITIONS>
</RESULT></RESULTS></RELAY></RELAYS></CLUB></CLUBS></MEET></MEETS></LENEX>"""
        L = F.leer_lenex(zip_de(xml), {('carlos ramirez porras', 2009): '111'})
        f = L['pruebas'][0]['filas'][0]
        self.assertEqual((L['pruebas'][0]['nombre'], f['n'], f['t'], f['rfen']), ('4x50 Libre', 'C.N. Axarquia (relevo)', 10160, 'club'))
        self.assertEqual([(r['n'], r['nac'], r['rfen'], r['t']) for r in f['rel']],
                         [('Miguel Angel Chica Mata', 2009, '?', 2635), ('Carlos Ramirez Porras', 2009, '111', 2553),
                          ('Luis Anaya Carrion', 2010, '?', 2487), ('Ivan Barranquero Barba', 2009, '?', 2485)])
        self.assertNotIn('_dist', L['pruebas'][0])

    def test_lenex_con_entidades_se_rechaza(self):
        with self.assertRaises(ValueError):
            F.leer_lenex(zip_de(b'<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "b">]><LENEX/>'), {})

    def test_estado(self):
        hoy = date(2026, 10, 24)
        self.assertEqual(F.estado_de({'desde': '2026-10-24', 'hasta': '2026-10-24'}, hoy), 'en_curso')
        self.assertEqual(F.estado_de({'desde': '2026-10-31', 'hasta': '2026-11-01'}, hoy), 'proxima')
        self.assertEqual(F.estado_de({'desde': '2026-10-18', 'hasta': '2026-10-18'}, hoy), 'terminada')


SERIES = '''Splash Meet Manager, 11.85476 Registered to Andalucía 22/10/2026 10:59 - Página 1
2 - FAN 24/10/2026
9:00 Apertura Instalación
Prueba 17 Fem., 50m Libre Benjamin 2017
24/10/2026 - 9:52 Lista de salida
AN
Serie 1 de 2
3 KABANOVA, Ekaterina 17 C.N. Mijas NT
4 LASIERRA FERNANDEZ, Ana Lourdes17 C.N. Axarquia 1:03.33 25m
Prueba 17, Fem., 50m Libre
Serie 2 de 2
4 ROMERO GIL, Lucía 15 C.N. Axarquia 41.01 25m
Prueba 23 Fem., 4 x 50m Espalda Benjamin 2016-2017
24/10/2026 - 10:29 Lista de salida
Serie 1 de 1
2 C.N. Axarquia 10 C.N. Axarquia 3:16.87 25m
'''


class TestWebNuevaFan(unittest.TestCase):
    def test_enlace_web_campeonato(self):
        h = '<h4><a href="https://candresultados.fanatacion.com/x/" target="_blank"><strong>WEB CAMPEONATO</strong></a></h4><a href="/otro">Series</a>'
        self.assertEqual(F.enlace_campeonato(h), 'https://candresultados.fanatacion.com/x/')
        self.assertIsNone(F.enlace_campeonato('<a href="/otro">Series</a>'))


    def test_web_campeonato_en_candresultados(self):
        # dic-2026: la «web campeonato» pasa a candresultados.fanatacion.com (JavaScript) y su API dice la carpeta de los PDF de siempre
        paginas = {'https://candresultados.fanatacion.com/infjuniorcadiz2026/': '<div id="app" data-api="https://candresultados.fanatacion.com/wp-json/fanres/v1/x"></div>',
                   'https://candresultados.fanatacion.com/wp-json/fanres/v1/x': '{"pdfsrc": {"url": "https://fanatacion.es/resultados/andalucia/26_27/CTO_INF_JUN_INV26/", "err": ""}}'}
        antes = F.obtener
        F.obtener = lambda u, binario=False, intentos=3: paginas[u]
        try:
            webs, _ = F.documentos('<a href="https://candresultados.fanatacion.com/infjuniorcadiz2026/" target="_blank"><strong>WEB CAMPEONATO</strong></a>')
            self.assertEqual(webs, ['https://fanatacion.es/resultados/andalucia/26_27/CTO_INF_JUN_INV26/'])
            paginas['https://candresultados.fanatacion.com/wp-json/fanres/v1/x'] = '{"pdfsrc": {"url": "https://otro.com/x/", "err": ""}}'
            self.assertEqual(F.documentos('<a href="https://candresultados.fanatacion.com/infjuniorcadiz2026/">W</a>')[0], [])   # carpeta ajena: no se fía
        finally:
            F.obtener = antes


class TestSeriesPdf(unittest.TestCase):
    def test_lista_de_salida(self):
        P = F.leer_series_texto(SERIES, 'FAN Grupo 1', {('lucia romero gil', 2015): '6313922'})
        self.assertEqual([(p['num'], p['nombre'], p['sexo'], p['hora'], p['fecha'], p['sesion']) for p in P],
                         [(17, '50 Libre', 'F', '09:52', '2026-10-24', 'FAN Grupo 1'), (23, '4x50 Espalda', 'F', '10:29', '2026-10-24', 'FAN Grupo 1')])
        f = P[0]['filas']
        self.assertEqual([(x['serie'], x['calle'], x['n'], x['nac'], x['ins'], x['rfen']) for x in f], [
            (1, 3, 'Ekaterina Kabanova', 2017, None, None),
            (1, 4, 'Ana Lourdes Lasierra Fernandez', 2017, 6333, '?'),          # del club, sin emparejar con la web
            (2, 4, 'Lucía Romero Gil', 2015, 4101, '6313922')])                  # la prueba sigue en otra página
        self.assertEqual((P[1]['filas'][0]['n'], P[1]['filas'][0]['rfen']), ('C.N. Axarquia (relevo)', 'club'))

    def test_series_de_un_campeonato_con_sesiones_puntos_y_finales(self):
        # extracto real del PDF «Series» del Campeonato de Andalucía Infantil-Júnior (Cádiz, dic-2026): columna de puntos,
        # sesiones con calentamiento, cabecera repetida en cada página, y la Final de la prueba 3 aún sin nadadores
        with open(os.path.join(os.path.dirname(__file__), 'datos', 'fan_series_andalucia.txt'), encoding='utf-8') as fh:
            texto = fh.read()
        ses = []
        P = F.leer_series_texto(texto, 'Series', {('erika cambiasso pinzon', 2013): '77'}, ses)
        self.assertEqual([(p['num'], p['nombre'], p['sexo'], p['fecha'], p['hora'], p['sesion']) for p in P],
                         [(1, '400 Estilos', 'F', '2026-12-10', '11:00', 'Jueves · 1ª sesión'),
                          (2, '400 Estilos', 'M', '2026-12-10', '11:26', 'Jueves · 1ª sesión'),
                          (9, '4x100 Estilos', 'F', '2026-12-10', '19:30', 'Jueves · 1ª sesión')])      # (la Final de la 3 aún no tiene nadadores: no sale)
        self.assertEqual(ses[0], {'nombre': 'Jueves · 1ª sesión', 'fecha': '2026-12-10', 'apertura': '09:45', 'calentamiento': '09:55',
                                  'especifico': '10:20', 'bajas': '10:30', 'finCalentamiento': '10:45'})
        f = P[0]['filas']
        self.assertEqual(len(f), 40)                                  # las 4 series, también tras el salto de página
        self.assertEqual((f[1]['serie'], f[1]['calle'], f[1]['n'], f[1]['ins'], f[1]['rfen']), (1, 1, 'Erika Cambiasso Pinzon', 36429, '77'))
        ax = [x for x in P[2]['filas'] if x['rfen'] == 'club']
        self.assertEqual((len(P[2]['filas']), ax[0]['serie'], ax[0]['calle'], ax[0]['ins']), (16, 2, 3, 28315))   # relevo con la cabecera repetida

    def test_tiempos_de_texto(self):
        self.assertEqual(F.cs_texto('1:03.33'), 6333)
        self.assertEqual(F.cs_texto('49.88'), 4988)
        self.assertIsNone(F.cs_texto('NT'))


class TestArchivarParciales(unittest.TestCase):
    def d(self, filas, nombre='200 Libre'):
        return {'competiciones': [{'id': 7, 'titulo': 'Jornada', 'desde': '2026-10-18', 'lenex': {'lugar': 'MALAGA', 'piscina': '25 m',
                'pruebas': [{'nombre': nombre, 'sexo': 'M', 'fecha': '2026-10-18', 'filas': filas}]}}]}

    def test_guarda_solo_carreras_del_club_con_parciales(self):
        a = F.archivar_parciales(self.d([
            {'rfen': '1', 't': 16054, 'parc': [3626, 7838, 12043], 'puesto': 60, 'serie': 2, 'ins': 15947},   # sin el final: se añade
            {'rfen': '2', 't': 9000, 'parc': [4000, 9000]},                                                     # con el final
            {'rfen': None, 't': 9000, 'parc': [4000, 9000]},                                                    # de otro club
            {'rfen': '3', 't': 9000, 'parc': None}, {'rfen': '4', 't': None, 'parc': [4000]},
            {'rfen': '5', 't': 9000, 'parc': [5000, 4000], 'estado': ''}, {'rfen': '6', 't': 9000, 'parc': [4000], 'estado': 'DSQ'}]))
        self.assertEqual(a['c'], {'7': ['Jornada', '2026-10-18', 'MALAGA', '25m']})
        self.assertEqual(a['n']['1'], [[7, '2026-10-18', '200 Libre', 'M', 16054, [3626, 7838, 12043, 16054], 60, 2, 15947, None]])
        self.assertEqual(a['n']['2'][0][5], [4000, 9000])
        self.assertEqual(sorted(a['n']), ['1', '2'])

    def test_conserva_lo_anterior_y_no_duplica(self):
        a = F.archivar_parciales(self.d([{'rfen': '1', 't': 9000, 'parc': [4000], 'serie': 1}], '100 Libre'))
        a = F.archivar_parciales({'competiciones': []}, a)                 # la competición ya no está en el directo
        a = F.archivar_parciales(self.d([{'rfen': '1', 't': 8990, 'parc': [4000], 'serie': 1}], '100 Libre'), a)   # tiempo corregido
        self.assertEqual([x[4] for x in a['n']['1']], [8990])

    def test_ganador_de_la_prueba(self):
        a = F.archivar_parciales(self.d([{'rfen': '1', 't': 9000, 'parc': [4000], 'serie': 1},
                                         {'rfen': None, 'n': 'Eva Sol', 't': 8500, 'parc': [3900, 8500], 'serie': 1},
                                         {'rfen': None, 'n': 'Otra', 't': 8000, 'parc': [3800], 'serie': 2}], '100 Libre'))
        self.assertEqual(a['n']['1'][0][9], ['Otra', [3800, 8000], 'p'])   # el de toda la prueba, no el de su serie

    def test_relevos_fuera(self):
        self.assertEqual(F.archivar_parciales(self.d([{'rfen': '1', 't': 9000, 'parc': [4000]}], '4x50 Libre'))['n'], {})


class TestGuardarCarreras(unittest.TestCase):
    def comp(self, estado='terminada', filas=None):
        filas = filas or [{'n': 'Eva Sol', 'club': 'C.N. Axarquia', 'nac': 2014, 't': 7000, 'parc': [3400, 7000], 'puesto': 1, 'serie': 0, 'calle': 0, 'rfen': '1'},
                          {'n': 'Ana Mar', 'club': 'Otro', 'nac': 2015, 't': 7200, 'parc': [3500, 7200], 'puesto': 2, 'serie': 0, 'calle': 0, 'rfen': None}]
        return {'competiciones': [{'id': 9, 'titulo': 'Jornada', 'desde': '2026-10-24', 'estado': estado, 'web': 'https://x/FAN_1/',
                'lenex': {'lugar': 'Torre', 'piscina': '25 m', 'pruebas': [
                    {'id': 'FAN 1-22', 'num': 22, 'nombre': '100 Libre', 'sexo': 'M', 'sesion': 'FAN 1', 'categoria': 'Alevín', 'fecha': '2026-10-24', 'filas': filas},
                    {'id': 'FAN 1-5', 'num': 5, 'nombre': '4x50 Libre', 'sexo': 'M', 'sesion': 'FAN 1', 'filas': []}]}}]}

    def test_guarda_con_serie_y_calle_y_una_sola_vez(self):
        import tempfile
        d, tmp = self.comp(), tempfile.mkdtemp()
        antes = json.dumps(d, sort_keys=True)
        fn = lambda w, num, grupo, nuestros=None: {(F.norm('Eva Sol'), 2014): (4, 2), (F.norm('Ana Mar'), 2015): (4, 5)}
        self.assertEqual(F.guardar_carreras(d, tmp, None, fn), [9])
        x = json.load(open(os.path.join(tmp, '9.json')))
        self.assertEqual(len(x['pruebas']), 1)                                   # el relevo no se guarda
        self.assertEqual(x['pruebas'][0]['filas'][0], [4, 2, 'Eva Sol', 'C.N. Axarquia', 2014, 7000, [3400, 7000], 1, '', '1', '', ''])
        self.assertEqual(json.load(open(os.path.join(tmp, 'indice.json'))), {'9': ['Jornada', '2026-10-24', 'Torre', '25m', 1]})
        self.assertEqual(json.dumps(d, sort_keys=True), antes)                   # directo.json no cambia
        self.assertEqual(F.guardar_carreras(d, tmp, None, fn), [])               # ya guardada: no se reescribe

    def test_sin_lista_de_salida_se_reintenta_y_no_guarda_las_no_terminadas(self):
        import tempfile
        tmp = tempfile.mkdtemp()
        self.assertEqual(F.guardar_carreras(self.comp(), tmp, None, lambda *a, **k: (_ for _ in ()).throw(OSError('sin red'))), [])
        self.assertFalse(os.path.exists(os.path.join(tmp, '9.json')))
        self.assertEqual(F.guardar_carreras(self.comp('en_curso'), tmp, None, lambda *a, **k: {}), [])

    def test_rescate_al_terminar_sin_datos(self):
        """Pasó con Cádiz (3186): al terminar, la FAN retira las listas en PDF y la competición se quedaba sin datos → no se guardaba nunca."""
        import tempfile
        antes, tmp = self.comp('en_curso'), tempfile.mkdtemp()
        despues = {'competiciones': [{'id': 9, 'titulo': 'Jornada', 'desde': '2026-10-24', 'estado': 'terminada'}]}     # sin lenex
        fn = lambda *a, **k: {}
        self.assertEqual(F.guardar_carreras(despues, tmp, None, fn), [])        # sin el rescate no hay nada que guardar
        r = F.datos_de_rescate(antes, despues)
        self.assertEqual([c['id'] for c in r['competiciones']], [9])
        self.assertEqual(r['competiciones'][0]['estado'], 'terminada')
        self.assertIsNone(F.datos_de_rescate(antes, antes))                      # sigue en curso: nada que rescatar
        self.assertIsNone(F.datos_de_rescate(None, despues))
        fila = antes['competiciones'][0]['lenex']['pruebas'][0]['filas']
        for i, f in enumerate(fila):
            f['serie'], f['calle'] = 1, i + 1
        self.assertEqual(F.guardar_carreras(F.datos_de_rescate(antes, despues), tmp, None, fn, avisar=True), [9])
        self.assertTrue(os.path.exists(os.path.join(tmp, '9.json')))


class TestCompletarSeries(unittest.TestCase):
    def prueba(self):
        return {'id': 'FAN 1-22', 'nombre': '100 Libre', 'filas': [{'n': 'Eva Sol', 'nac': 2014, 't': 7000, 'serie': 0, 'calle': 0, 'ins': None},
                                                                    {'n': 'Ana Mar', 'nac': 2015, 't': 7100, 'serie': 0, 'calle': 0, 'ins': None}]}

    def test_copia_de_la_version_anterior_sin_pedir_nada(self):
        previa = {'filas': [{'n': 'Eva Sol', 'nac': 2014, 'serie': 4, 'calle': 2, 'ins': 7200}, {'n': 'Ana Mar', 'nac': 2015, 'serie': 4, 'calle': 3, 'ins': None}]}
        p = F.completar_series(self.prueba(), previa, lambda: self.fail('no debía pedir la lista de salida'))
        self.assertEqual([(f['serie'], f['calle'], f['ins']) for f in p['filas']], [(4, 2, 7200), (4, 3, None)])

    def test_la_piscina_y_los_puntos_de_la_marca_pasan_al_resultado(self):
        """18-dic-2026: al llegar el ResultList de una prueba, se perdía la piscina (pi) de la marca de inscripción y con ella la etiqueta y el gris de la diferencia."""
        previa = {'filas': [{'n': 'Eva Sol', 'nac': 2014, 'serie': 4, 'calle': 2, 'ins': 7200, 'pi': 50, 'pts': 220},
                            {'n': 'Ana Mar', 'nac': 2015, 'serie': 4, 'calle': 3, 'ins': 7300, 'pi': 25, 'pts': 190}]}
        p = F.completar_series(self.prueba(), previa, lambda: self.fail('no debía pedir la lista de salida'))
        self.assertEqual([(f['ins'], f.get('pi'), f.get('pts')) for f in p['filas']], [(7200, 50, 220), (7300, 25, 190)])

    def test_la_piscina_tambien_viene_de_la_lista_de_salida(self):
        previa = {'filas': []}
        p = F.completar_series(self.prueba(), previa, lambda: {(F.norm('Eva Sol'), 2014): (1, 2, 7200, 50, 220), (F.norm('Ana Mar'), 2015): (1, 3, 7300, 25, 190)})
        self.assertEqual([(f['serie'], f['ins'], f.get('pi'), f.get('pts')) for f in p['filas']], [(1, 7200, 50, 220), (1, 7300, 25, 190)])

    def test_quien_no_estaba_en_la_version_anterior_se_busca_en_la_lista_de_salida(self):
        previa = {'filas': [{'n': 'Eva Sol', 'nac': 2014, 'serie': 4, 'calle': 2, 'ins': 7200}]}      # Ana Mar se inscribió después
        p = F.completar_series(self.prueba(), previa, lambda: {(F.norm('Ana Mar'), 2015): (1, 1), (F.norm('Eva Sol'), 2014): (9, 9)})
        self.assertEqual([(f['serie'], f['calle']) for f in p['filas']], [(4, 2), (1, 1)])      # lo ya copiado no se pisa

    def test_sin_version_anterior_pide_la_lista_de_salida_y_si_falla_sigue(self):
        p = F.completar_series(self.prueba(), None, lambda: {(F.norm('Ana Mar'), 2015): (3, 5)})
        self.assertEqual([(f['serie'], f['calle']) for f in p['filas']], [(0, 0), (3, 5)])
        def cae():
            raise OSError('sin red')
        self.assertEqual(F.completar_series(self.prueba(), None, cae)['filas'][0]['serie'], 0)

    def test_relevos_no_se_tocan(self):
        r = {'id': 'x', 'nombre': '4x50 Libre', 'filas': [{'n': 'C.N. X (relevo)', 'nac': None, 't': 1, 'serie': 0}]}
        self.assertEqual(F.completar_series(r, None, lambda: self.fail('no'))['filas'][0]['serie'], 0)


class TestLugarEvento(unittest.TestCase):
    def test_lee_la_localizacion_de_la_ficha_del_evento(self):
        h = '<div class="ev_detail"><dl><dt>Fecha</dt><dd>Sábado, 28 Noviembre 2026</dd><dt>Localización</dt><dd>Torre del Mar (Vélez - Málaga).</dd><dt>Contacto</dt><dd>Esta dirección…</dd></dl></div>'
        self.assertEqual(F.lugar_evento(h), 'Torre del Mar (Vélez - Málaga)')
        self.assertEqual(F.lugar_evento('<p>Localización: <b>Los Barrios</b> Responsable: P.M.</p>'), 'Los Barrios')
        self.assertEqual(F.lugar_evento('<p>Sin dato</p>'), '')
        self.assertEqual(F.lugar_evento(None), '')


if __name__ == '__main__':
    unittest.main()


class TestResultadosProvisionales(unittest.TestCase):
    TXT = """Prueba 3 Fem., 25m Libre Prebenjamin
28/11/2026 - 13:28 5m Subacuático Salida - Técnica Resultados
resultados provisionales
Clasificación AN Tiempo Puntos Técnicas
BHULLER GUTIERREZ, Lana Kaur 18 C.N.Cerrado Calderon 19.04 - -
ORTEGA LOPEZ, Alejandra 18 C.N. Axarquia 19.77 - -
WDR PIÑAR LOPEZ, Silvia 18 C.N. Mijas - -
Baja SANCHEZ PELAEZ, Vera 18 C.N. Axarquia - -
"""

    def test_sin_numero_de_puesto_y_con_baja_delante(self):
        from pipeline import fan_directo as f
        p = f.leer_resultados_texto(self.TXT, 'X', {})[0]
        self.assertTrue(p['prov'])
        self.assertEqual([x['puesto'] for x in p['filas']], [1, 2, None, None])
        self.assertEqual(p['filas'][1]['t'], 1977)
        self.assertEqual(p['filas'][2]['estado'], 'SICK')

    def test_pendientes_siguen_en_la_prueba(self):
        from pipeline import fan_directo as f
        p = f.leer_resultados_texto(self.TXT, 'X', {})[0]
        previa = {'filas': [{'n': 'Ana Nueva Lopez', 'nac': 2018, 'serie': 4, 'calle': 3, 't': None, 'estado': ''}]}
        f.anadir_pendientes(p, previa)
        self.assertEqual(p['filas'][-1]['serie'], 4); self.assertIsNone(p['filas'][-1]['t'])


class TestAnoPegado(unittest.TestCase):
    def test_ano_pegado_al_nombre(self):
        from pipeline import fan_directo as f
        t = "Prueba 8 Masc., 50m Libre Prebenjamin\n28/11/2026 - 13:40 Resultados\n9. PEREZ GARCIA-MONEDERO, Guillermo19 C.N. Mijas 1:00.26 - -\n10. MCGRAW CORRO, Benjamin 18 C.N. Mijas 1:01.63 - -\n"
        fs = f.leer_resultados_texto(t, 'X', {})[0]['filas']
        self.assertEqual([(x['puesto'], x['nac'], x['t']) for x in fs], [(9, 2019, 6026), (10, 2018, 6163)])
        self.assertEqual(fs[0]['n'], 'Guillermo Perez Garcia-Monedero')


class RelevosGuardados(unittest.TestCase):
    def test_postas_negativas_se_descartan_y_relevos_se_guardan(self):
        self.assertEqual(F.postas({50: 2800, 100: 5700, 150: 8600}, 11500, 50), [2800, 2900, 2900, 2900])
        self.assertEqual(F.postas({50: 9450, 100: 12057, 150: 9005}, 11655, 50), [9450, 2607, None, 2650])
        f = {'t': 11500, 'rel': [{'t': 2800}, {'t': 2900}, {'t': 2900}, {'t': 2900}]}
        self.assertTrue(F.relevos_validos(f))
        self.assertFalse(F.relevos_validos({'t': 11655, 'rel': [{'t': 9450}, {'t': 2607}, {'t': None}, {'t': 2650}]}))
        L = {'pruebas': [{'num': 1, 'nombre': '4x50 Libre', 'sexo': 'M', 'sesion': '1', 'filas': [
            {'club': 'A', 't': 11500, 'puesto': 1, 'parc': None, 'rel': [{'n': 'x', 'nac': 2010, 'rfen': '1', 't': 2800}], 'estado': '', 'cat': '', 'serie': 1},
            {'club': 'B', 't': 12000, 'puesto': 2, 'parc': None, 'rel': [], 'estado': '', 'cat': '', 'serie': 1}]},
            {'num': 2, 'nombre': '100 Libre', 'filas': []}]}
        r = F.relevos_de(L)
        self.assertEqual(len(r), 1)
        self.assertEqual(r[0]['equipos'][0][:3], ['A', 11500, 1])


class TramosDeRelevos(unittest.TestCase):
    def test_pdf_y_lxf_dan_los_tramos_de_cada_posta(self):
        self.assertEqual(F.tramos_de_posta([3355, 3598, 3790], 14402), [3355, 3598, 3790, 3659])
        self.assertEqual(F.tramos_de_posta([3355, 3598, 3790, 3659], 14402), [3355, 3598, 3790, 3659])   # ya trae los 4
        self.assertIsNone(F.tramos_de_posta([], 3000))
        self.assertIsNone(F.tramos_de_posta([3000, 3000], 5000))        # no cuadra
        # 4x100: parciales del equipo cada 50 m (el último, el total)
        parc = {50: 2808, 100: 5895, 150: 8700, 200: 11800, 250: 14500, 300: 17700, 350: 20700}
        tr = F.tramos_de_equipo(parc, 24214, 100)
        self.assertEqual([sum(x) for x in tr], [5895, 5905, 5900, 6514])
        self.assertEqual(tr[0], [2808, 3087])
        self.assertIsNone(F.tramos_de_equipo({100: 5000, 200: 11000, 300: 17000}, 24000, 100))   # una posta = un parcial: sin tramos


class CalendarioIcs(unittest.TestCase):
    def test_ics_de_una_competicion_y_escritura_sin_cambios(self):
        import tempfile
        c = {'id': 3186, 'titulo': 'XLII Campeonato, Cádiz', 'desde': '2026-12-10', 'hasta': '2026-12-13', 'instalacion': 'Complejo Ciudad de Cádiz', 'lugar': 'Cádiz',
             'inicio': '2026-12-10T08:00', 'fin': '2026-12-13T18:00', 'estado': 'proxima', 'ambito': 'Andalucía', 'web': None}
        t = F.ics_de(c)
        self.assertIn('DTSTART:20261210T080000', t); self.assertIn('DTEND:20261213T180000', t)
        self.assertIn('SUMMARY:XLII Campeonato\\, Cádiz', t); self.assertIn('LOCATION:Complejo Ciudad de Cádiz\\, Cádiz', t); self.assertTrue(t.endswith('END:VCALENDAR\r\n'))
        plano = t.replace('\r\n ', '')
        self.assertIn('maps/search/?api=1&query=Complejo%20Ciudad%20de%20C%C3%A1diz%2C%20C%C3%A1diz', plano)
        self.assertIn('URL:https://andresvazquez11.github.io/Club-Natacion-Axarquia/club.html#directo?c=3186', plano)
        self.assertTrue(all(len(x.encode('utf-8')) <= 75 for x in t.split('\r\n')), 'líneas de 75 bytes como máximo')
        dia = F.ics_de({'id': 1, 'titulo': 'X', 'desde': '2026-12-19', 'hasta': '2026-12-19', 'estado': 'proxima'})
        self.assertIn('DTSTART;VALUE=DATE:20261219', dia); self.assertIn('DTEND;VALUE=DATE:20261220', dia)
        with tempfile.TemporaryDirectory() as tmp:
            d = {'competiciones': [c, dict(c, id=9, estado='terminada')]}
            self.assertEqual(F.escribir_ics(d, tmp), 1)       # la terminada no se escribe
            self.assertEqual(F.escribir_ics(d, tmp), 0)       # sin cambios: no se reescribe


class TestCompletarConApi(unittest.TestCase):
    """La web nueva de la FAN (candresultados) trae los tiempos aunque sus PDF se queden parados: se rellenan las pruebas sin resultados."""
    API = 'https://candresultados.fanatacion.com/wp-json/fanres/v1/cto'

    def paginas(self):
        fila = lambda n, t, place, heat, lane, c='C.N. Axarquia', st='': {'id': n, 't': t, 'st': st, 'rt': '0.74', 'heat': heat, 'lane': lane, 'et': '2:30.01', 'n': n, 'y': '2012', 'c': c,
                                                                   'place': place, 'sp': [[50, '30.13', '30.13'], [100, '1:08.35', '38.22'], [150, '1:55.03', '46.68'], [200, '2:30.01', '34.98']] if t else []}
        return {
            'https://candresultados.fanatacion.com/x/': f'<div data-api="{self.API}"></div>',
            self.API: json.dumps({'sessions': [{'num': '4', 'date': '2026-12-11', 'events': [{'id': '7', 'num': '13', 'name': '200 m Estilos Femenino', 'round': 'Final directa', 'count': 3}]}]}),
            f'{self.API}/prueba/7': json.dumps({'relay': False, 'hn': 1, 'hoff': 1, 'groups': [{'name': 'Infantil Fem', 'rows': [
                fila('Diaz-Jarguin Zoffmann, Marta', '2:30.01', '1', '2', '4', 'Navial'), fila('España Escobar, Sara', '2:31.50', '2', '2', '6'), fila('Baja Uno, Ana', '', '', '1', '1', st='BAJA')]}]}),
        }

    def correr(self, nadadas, devolver_original=False):
        p = {'num': 13, 'sexo': 'F', 'fecha': '2026-12-11', 'nombre': '200 Estilos', 'categoria': 'Infantil-Junior Fem. · Final', 'nadadas': nadadas, 'filas': [{'n': 'Antigua', 't': 1 if nadadas else None}]}
        orig, L = p, {'pruebas': [p]}
        paginas, antes = self.paginas(), F.obtener
        F.obtener = lambda u, binario=False, intentos=3: paginas[u]
        try:
            hechas = F.completar_con_api(L, 'https://candresultados.fanatacion.com/x/', {(F.norm('Sara España Escobar'), 2012): '4476042'})
        finally:
            F.obtener = antes
        return (hechas, L['pruebas'][0], orig) if devolver_original else (hechas, L['pruebas'][0])

    def test_rellena_la_prueba_sin_resultados(self):
        hechas, p = self.correr(0)
        self.assertEqual(hechas, 1)
        self.assertEqual(p['nadadas'], 3)
        sara = next(f for f in p['filas'] if f['n'] == 'Sara España Escobar')
        self.assertEqual((sara['t'], sara['puesto'], sara['serie'], sara['calle'], sara['rfen'], sara['cat'], sara['rt']), (15150, 2, 2, 6, '4476042', 'Infantil Fem.', 74))
        self.assertEqual(sara['parc'], [3013, 6835, 11503, 15001])
        self.assertEqual(next(f for f in p['filas'] if f['n'].startswith('Ana'))['estado'], 'SICK')
        self.assertEqual([f['n'] for f in p['filas']][0], 'Ana Baja Uno')       # ordenadas por serie y calle

    def test_no_toca_lo_que_los_pdf_ya_traen(self):
        hechas, p = self.correr(5)
        self.assertEqual(hechas, 0)
        self.assertEqual(p['filas'][0]['n'], 'Antigua')

    def test_no_modifica_la_prueba_original(self):
        # la versión anterior (previo) comparte esa prueba: si se tocara en su sitio, «sin cambios» y no se publicaría nada
        # (aquí p es la copia rellenada; la original sigue sin resultados)
        p = {'num': 13, 'sexo': 'F', 'fecha': '2026-12-11', 'nombre': '200 Estilos', 'categoria': 'Infantil-Junior Fem. · Final', 'nadadas': 0, 'filas': [{'n': 'Antigua', 't': None}]}
        L, paginas, antes = {'pruebas': [p]}, self.paginas(), F.obtener
        F.obtener = lambda u, binario=False, intentos=3: paginas[u]
        try:
            F.completar_con_api(L, 'https://candresultados.fanatacion.com/x/', {})
        finally:
            F.obtener = antes
        self.assertEqual((p['nadadas'], p['filas'][0]['n']), (0, 'Antigua'))
        self.assertIsNot(L['pruebas'][0], p)
        self.assertEqual(L['pruebas'][0]['nadadas'], 3)

    def test_relevos_no_cambian_de_sitio_las_demas_pruebas(self):
        otra = {'num': 1, 'sexo': 'F', 'fecha': '2026-12-10', 'nombre': '400 Estilos', 'nadadas': 3, 'filas': []}
        rel = {'num': 23, 'sexo': 'M', 'fecha': '2026-12-11', 'nombre': '4x100 Libre', 'categoria': 'Infantil Masc.', 'nadadas': 0, 'filas': [{'n': 'x (relevo)', 't': None}]}
        sp = [[50 * j, f'{j}', ''] for j in range(1, 9)]
        paginas = {'https://candresultados.fanatacion.com/x/': f'<div data-api="{self.API}"></div>',
                   self.API: json.dumps({'sessions': [{'num': '4', 'date': '2026-12-11', 'events': [{'id': '9', 'num': '23', 'name': '4x100 m Libre Masculino', 'round': 'Final directa', 'count': 1}]}]}),
                   f'{self.API}/prueba/9': json.dumps({'relay': True, 'hn': 1, 'hoff': 1, 'groups': [{'name': 'Infantil Masc', 'rows': [
                       {'t': '3:56.98', 'heat': '2', 'lane': '5', 'c': 'C.N. Axarquia', 'place': '1', 'et': '4:00.30', 'st': '', 'rt': '', 'sp': [[50, '28.38', ''], [100, '59.27', ''], [150, '1:27.33', ''], [200, '1:58.49', ''], [250, '2:26.53', ''], [300, '2:57.78', ''], [350, '3:25.54', ''], [400, '3:56.98', '']],
                        'm': ['A Uno, Ana (2012)', 'B Dos, Bea (2012)', 'C Tres, Cris (2012)', 'D Cuatro, Dani (2012)']}]}]})}
        L, antes = {'pruebas': [otra, otra.copy(), otra.copy(), otra.copy(), rel]}, F.obtener
        F.obtener = lambda u, binario=False, intentos=3: paginas[u]
        try:
            self.assertEqual(F.completar_con_api(L, 'https://candresultados.fanatacion.com/x/', {}), 1)
        finally:
            F.obtener = antes
        self.assertEqual([q['num'] for q in L['pruebas']], [1, 1, 1, 1, 23])
        self.assertEqual(L['pruebas'][4]['filas'][0]['rel'][0]['t'], 5927)


class TestConservarPrevias(unittest.TestCase):
    def test_no_se_pierden_pruebas_leidas(self):
        from pipeline import fan_directo as f
        ant = {'origen': 'web-pdf', 'pruebas': [{'id': 'A-1', 'fecha': '2026-12-10', 'hora': '11:00', 'num': 1, 'filas': []}, {'id': 'A-2', 'fecha': '2026-12-10', 'hora': '12:00', 'num': 2, 'filas': []}]}
        nuevo = {'origen': 'web-pdf', 'pruebas': [{'id': 'A-2', 'fecha': '2026-12-10', 'hora': '12:00', 'num': 2, 'filas': []}]}
        f.conservar_previas(nuevo, ant)
        self.assertEqual([p['id'] for p in nuevo['pruebas']], ['A-1', 'A-2'])


class TestNoRetroceder(unittest.TestCase):
    def _p(self, i, n, t):
        return {'id': i, 'num': n, 'sexo': 'M', 'nombre': '100 Libre', 'categoria': '', 'fecha': '2026-12-10', 'hora': f'1{n}:00', 'filas': [{'n': 'A', 't': t}]}

    def test_series_sin_tiempos_no_pisan_resultados(self):
        from pipeline import fan_directo as f
        ant = {'origen': 'web-pdf', 'pruebas': [self._p('a', 1, 6000), self._p('b', 2, 6100)]}
        nuevo = {'origen': 'pdf', 'pruebas': [self._p('a', 1, None), self._p('b', 2, None)]}
        self.assertIs(f.no_retroceder(nuevo, ant), ant)

    def test_lectura_mejor_se_usa(self):
        from pipeline import fan_directo as f
        ant = {'origen': 'web-pdf', 'pruebas': [self._p('a', 1, 6000)]}
        nuevo = {'origen': 'web-pdf', 'pruebas': [self._p('a', 1, 6000), self._p('b', 2, 6100)]}
        self.assertIs(f.no_retroceder(nuevo, ant), nuevo)

    def test_misma_web_con_menos_resultados_se_completa(self):
        from pipeline import fan_directo as f
        ant = {'origen': 'web-pdf', 'pruebas': [self._p('a', 1, 6000), self._p('b', 2, 6100)]}
        nuevo = {'origen': 'web-pdf', 'pruebas': [self._p('a', 1, None), self._p('b', 2, 6100), self._p('c', 3, 6200)]}
        r = f.no_retroceder(nuevo, ant)
        self.assertEqual([(p['id'], p['filas'][0]['t']) for p in r['pruebas']], [('a', 6000), ('b', 6100), ('c', 6200)])

    def test_sin_lectura_nueva_se_conserva_la_anterior(self):
        from pipeline import fan_directo as f
        ant = {'origen': 'web-pdf', 'pruebas': [self._p('a', 1, 6000)]}
        self.assertIs(f.no_retroceder(None, ant), ant)


class TestLecturaIncremental(unittest.TestCase):
    def _leer(self, previo):
        import sys, types
        from unittest import mock
        from pipeline import fan_directo as f
        llamadas = []
        idx = ''.join(f'<a href="ResultList_{n}.pdf">x</a>' for n in (1, 2, 3))
        def obt(url, binario=False, **k):
            llamadas.append(url)
            return b'' if url.endswith('.pdf') else idx
        class Pag:
            def extract_text(self): return 'x'
        fake = types.SimpleNamespace(PdfReader=lambda b: types.SimpleNamespace(pages=[Pag()]))
        def res(texto, grupo, nuestros):
            n = int(llamadas[-1].split('_')[-1].split('.')[0])
            return [{'id': f'g-{n}', 'num': n, 'nombre': '100 Libre', 'sexo': 'M', 'fecha': '2026-12-10', 'hora': f'1{n}:00', 'sesion': 'g', 'src': 'res', 'prov': n == 3, 'categoria': '', 'filas': [], 'nuevo': True}]
        with mock.patch.dict(sys.modules, {'pypdf': fake}), mock.patch.object(f, 'obtener', obt), mock.patch.object(f, 'cabecera_web', lambda i: ('Cádiz', '2026-12-10', '25 m')), \
             mock.patch.object(f, 'leer_resultados_texto', res), mock.patch.object(f, 'completar_series', lambda p, previa, pedir: p), mock.patch.object(f, 'time', mock.Mock()):
            L = f.leer_web_pdf('http://x/', {}, previo)
        return L, [u.split('/')[-1] for u in llamadas if u.endswith('.pdf')]

    def _previo(self, releido):
        mk = lambda n, prov: {'id': f'g-{n}', 'num': n, 'nombre': '100 Libre', 'sexo': 'M', 'fecha': '2026-12-10', 'hora': f'1{n}:00', 'sesion': 'g', 'src': 'res', 'pdfr': str(n), 'prov': prov, 'categoria': '', 'filas': []}
        return {'origen': 'web-pdf', 'releido': releido, 'pruebas': [mk(1, False), mk(2, False), mk(3, True)], 'ids': []}

    def test_el_mismo_dia_solo_se_descarga_lo_que_se_nada(self):
        from datetime import date
        L, pdfs = self._leer(self._previo(date.today().isoformat()))
        self.assertEqual(pdfs, ['ResultList_3.pdf'])
        self.assertEqual(len(L['pruebas']), 3)

    def test_otro_dia_se_relee_todo(self):
        L, pdfs = self._leer(self._previo('2000-01-01'))
        self.assertEqual(pdfs, ['ResultList_1.pdf', 'ResultList_2.pdf', 'ResultList_3.pdf'])
        from datetime import date
        self.assertEqual(L['releido'], date.today().isoformat())


class TestApiPublicaCambios(unittest.TestCase):
    """Regresión (12-dic-2026): los tiempos de la web nueva de la FAN se leían pero no se publicaban, porque se comparaba el resultado con el directo
    anterior YA modificado (compartían las mismas listas). Aquí se completa una prueba sin tiempos desde la API y se exige que se vea el cambio."""
    def test_completar_se_nota_frente_a_una_copia_intacta(self):
        import copy
        pagina = '<div data-api="https://candresultados.fanatacion.com/wp-json/fanres/v1/x">'
        api = {'sessions': [{'date': '2026-12-12', 'name': 'S', 'events': [{'id': '9', 'num': '25', 'name': '400 m Libre Femenino', 'round': 'Eliminatorias', 'count': 1, 'hn': 1, 'hoff': 1, 'off': True}]}]}
        prueba = {'id': 'Series-25', 'num': 25, 'sexo': 'F', 'fecha': '2026-12-12', 'nombre': '400 Libre', 'categoria': '', 'filas': [{'n': 'Ana Ruiz', 'nac': 2012, 'serie': 1, 'calle': 1, 't': None, 'estado': ''}]}
        L = {'pruebas': [prueba]}
        previo = {'competiciones': [{'id': 1, 'lenex': L}]}
        original = copy.deepcopy(previo)
        ev = {'relay': False, 'groups': [{'name': 'Infantil Fem', 'rows': [{'t': '4:45.36', 'heat': '1', 'lane': '1', 'n': 'Ruiz, Ana', 'y': '2012', 'c': 'C.N. Axarquia', 'place': '1', 'et': '4:50.00'}]}], 'hn': 1, 'hoff': 1}
        respuestas = {'https://candresultados.fanatacion.com/x/': pagina, 'https://candresultados.fanatacion.com/wp-json/fanres/v1/x': json.dumps(api),
                      'https://candresultados.fanatacion.com/wp-json/fanres/v1/x/prueba/9': json.dumps(ev)}
        viejo = F.obtener
        F.obtener = lambda url, **k: respuestas[url]
        try:
            n = F.completar_con_api(L, 'https://candresultados.fanatacion.com/x/', {})
        finally:
            F.obtener = viejo
        self.assertEqual(n, 1)
        self.assertNotEqual(previo, original)                 # lo que reutiliza `construir` se modifica en su sitio…
        self.assertEqual(L['api'], {'oficiales': 1, 'sin_leer': [], 'ruta': '/wp-json/fanres/v1/x'})
        self.assertTrue(L['pruebas'][0]['filas'][0]['t'])     # …y por eso main() compara con la copia intacta (previo_orig), no con previo


class TestHorarioOficial(unittest.TestCase):
    TEXTO = """9:00 APERTURA INSTALACIÓN 1 0:10:00 0:10:00 16:00 APERTURA INSTALACIÓN 1 0:10:00 0:10:00
10:15 25 400 LIBRE FEMENINO 6 0:05:40 0:34:00 17:15 25 400 LIBRE FEMENINO 2 0:06:30 0:13:00
12:37 18:57 32 100 MARIPOSA MASCULINO 4 0:02:35 0:10:20
19:20 33 4x200 LIBRE FEMENINO INF 1 0:11:45 0:11:45"""

    def test_parsea_mañana_tarde_y_relevos(self):
        ev = F.parsear_horario(self.TEXTO, date(2026, 12, 12))
        self.assertEqual([(e['hora'], e['num'], e['nombre'], e['sexo'], e['cat']) for e in ev],
                         [('10:15', 25, '400 Libre', 'F', ''), ('17:15', 25, '400 Libre', 'F', ''), ('18:57', 32, '100 Mariposa', 'M', ''), ('19:20', 33, '4x200 Libre', 'F', 'INF')])
        self.assertEqual(ev[0]['fecha'], '2026-12-12')

    def test_da_de_alta_la_final_de_la_tarde_sin_lista_y_corrige_horas(self):
        L = {'sesiones': [{'nombre': 'Sabado · 5ª sesión', 'fecha': '2026-12-12', 'apertura': '09:00'}, {'nombre': 'Sabado · 6ª sesión', 'fecha': '2026-12-12', 'apertura': '16:00'}],
             'pruebas': [{'id': 'Series-25', 'num': 25, 'sexo': 'F', 'nombre': '400 Libre', 'categoria': 'Infantil-Junior Fem.', 'fecha': '2026-12-12', 'hora': '99:99', 'sesion': 'x', 'filas': []},
                         {'id': 'CTO INF JUN INV26-1-F', 'num': 1, 'sexo': 'F', 'nombre': '400 Estilos', 'categoria': 'Infantil-Junior Fem. · Final', 'fecha': '2026-12-10', 'hora': '17:15', 'filas': []}]}
        ev = F.parsear_horario(self.TEXTO, date(2026, 12, 12))
        F.aplicar_horario(L, ev)
        pr = {p['id']: p for p in L['pruebas']}
        self.assertEqual((pr['Series-25']['hora'], pr['Series-25']['sesion']), ('10:15', 'Sabado · 5ª sesión'))
        f = pr['CTO INF JUN INV26-25-F']
        self.assertEqual((f['hora'], f['sesion'], f['src'], f['categoria'], f['filas']), ('17:15', 'Sabado · 6ª sesión', 'horario', 'Infantil-Junior Fem. · Final', []))
        n = len(L['pruebas'])
        F.aplicar_horario(L, ev)      # repetir no duplica
        self.assertEqual(len(L['pruebas']), n)


class TestSalidaDeFinales(unittest.TestCase):
    """Regresión (12-dic-2026): la web nueva de la FAN pone la lista de salida de cada final en «start» (no en «groups» ni en «count», que siguen en 0
    hasta que se nada). Nuestro lector solo miraba «groups», así que las finales de la tarde salían vacías aunque la FAN ya las tenía completas."""
    def _correr(self, L, version='v1'):
        pagina = '<div data-api="https://candresultados.fanatacion.com/wp-json/fanres/v1/x">'
        api = {'version': version, 'sessions': [{'date': '2026-12-12', 'name': 'S6', 'events': [{'id': '7', 'num': '25', 'name': '400 m Libre Femenino', 'round': 'Final directa', 'count': 0, 'hn': 2, 'hoff': 0, 'sl': 20}]}]}
        ev = {'relay': False, 'groups': [], 'start': [
            {'num': '1', 'st': 'SEEDED', 'rows': [{'lane': '3', 'et': '4:48.31', 'n': 'De Las Nieves Trujillo, Julia', 'y': '2012', 'c': 'C.N. Axarquia'}, {'lane': '4', 'et': '4:50.00', 'n': 'Otra Nadadora, Ana', 'y': '2013', 'c': 'Navial'}]},
            {'num': '2', 'st': 'SEEDED', 'rows': [{'lane': '4', 'et': '4:40.00', 'n': 'Mayor Junior, Eva', 'y': '2010', 'c': 'Navial'}]}]}
        respuestas = {'https://candresultados.fanatacion.com/x/': pagina, 'https://candresultados.fanatacion.com/wp-json/fanres/v1/x': json.dumps(api),
                      'https://candresultados.fanatacion.com/wp-json/fanres/v1/x/prueba/7': json.dumps(ev)}
        pedidas, viejo = [], F.obtener
        F.obtener = lambda url, **k: (pedidas.append(url), respuestas[url])[1]
        try:
            n = F.completar_con_api(L, 'https://candresultados.fanatacion.com/x/', {('julia de las nieves trujillo', 2012): '123'})
        finally:
            F.obtener = viejo
        return n, pedidas

    def test_lee_la_lista_de_salida_de_la_final_y_no_la_repite_si_nada_cambia(self):
        elim = {'id': 'Series-25', 'num': 25, 'sexo': 'F', 'fecha': '2026-12-12', 'nombre': '400 Libre', 'categoria': 'Infantil-Junior Fem.',
                'filas': [{'n': 'Julia De Las Nieves Trujillo', 'nac': 2012, 'cat': 'Infantil Fem.', 't': 1, 'estado': ''}, {'n': 'Otra Nadadora Ana', 'nac': 2013, 'cat': 'Infantil Fem.', 't': 2, 'estado': ''},
                          {'n': 'Mayor Junior Eva', 'nac': 2010, 'cat': 'Junior Fem.', 't': 3, 'estado': ''}]}
        fin = {'id': 'X-25-F', 'num': 25, 'sexo': 'F', 'fecha': '2026-12-12', 'nombre': '400 Libre', 'categoria': 'Infantil-Junior Fem. · Final', 'src': 'horario', 'filas': []}
        L = {'pruebas': [elim, fin]}
        n, pedidas = self._correr(L)
        f = L['pruebas'][1]
        self.assertEqual((n, f['src'], f['nadadas'], len(f['filas'])), (1, 'salida', 0, 3))
        self.assertEqual([(x['serie'], x['calle'], x['cat'], x['rfen']) for x in f['filas']], [(1, 3, 'Infantil Fem.', '123'), (1, 4, 'Infantil Fem.', None), (2, 4, 'Junior Fem.', None)])
        self.assertEqual(f['filas'][0]['ins'], 28831)
        n2, pedidas2 = self._correr(L)      # misma versión de la FAN: no se vuelve a pedir la final
        self.assertEqual((n2, len(pedidas2)), (0, 2))
        n3, _ = self._correr(L, 'v2')      # la FAN cambió algo (p. ej. una renuncia): se vuelve a leer
        self.assertEqual(n3, 1)

    def test_no_pisa_una_final_que_ya_viene_de_los_pdf(self):
        fin = {'id': 'X-25-F', 'num': 25, 'sexo': 'F', 'fecha': '2026-12-12', 'nombre': '400 Libre', 'categoria': 'Infantil-Junior Fem. · Final', 'src': 'series',
               'filas': [{'n': 'A B', 'nac': 2012, 'serie': 1, 'calle': 1, 't': None, 'estado': ''}]}
        n, pedidas = self._correr({'pruebas': [fin]})
        self.assertEqual((n, len(pedidas), fin['src']), (0, 2, 'series'))


class TestSeriesPendientes(unittest.TestCase):
    def test_las_series_sin_nadar_siguen_en_la_prueba(self):
        from pipeline import fan_directo as f
        filas = [{'serie': 1, 'calle': 3, 'n': 'Ana Lopez', 'nac': 2012, 't': 18000, 'ins': 18100, 'puesto': 1, 'estado': '', 'club': 'X', 'cat': 'Infantil Fem.', 'rfen': None, 'parc': None}]
        start = [{'num': '1', 'st': 'OFFICIAL', 'rows': [{'lane': '3', 'et': '3:01.00', 'n': 'Lopez, Ana', 'y': '2012', 'c': 'X'}]},
                 {'num': '2', 'st': 'SEEDED', 'rows': [{'lane': '4', 'et': '2:55.28', 'n': 'Davila Delcan, Ainhoa', 'y': '2011', 'c': 'C.N. Axarquia'}]}]
        f.añadir_series_pendientes(filas, start, None, {('ainhoa davila delcan', 2011): '99'})
        self.assertEqual(len(filas), 2)
        p = filas[1]
        self.assertEqual((p['serie'], p['calle'], p['ins'], p['t'], p['puesto']), (2, 4, 17528, None, None))
        self.assertEqual(p['n'], 'Ainhoa Davila Delcan')


class TestExtrasInscripcion(unittest.TestCase):
    def test_los_puntos_y_la_piscina_sobreviven_a_la_lectura_de_la_api(self):
        from pipeline import fan_directo as f
        previas = [{'n': 'Ana Lopez', 'nac': 2014, 'ins': 8181, 'pts': 220, 'pi': 50}, {'n': 'Eva Gil', 'nac': 2015, 'ins': 5000, 'pts': 150, 'pi': 25}]
        filas = [{'n': 'Ana Lopez', 'nac': 2014, 'ins': 8181, 't': 8000},          # misma marca: los conserva
                 {'n': 'Eva Gil', 'nac': 2015, 'ins': 4900, 't': 4800},            # otra marca de inscripción: no
                 {'n': 'Luz Paz', 'nac': 2014, 'ins': 6000, 'pi': 25, 't': 6100}]  # sin anterior: queda como está
        f.conservar_extras_inscripcion(filas, previas)
        self.assertEqual([(x.get('pts'), x.get('pi')) for x in filas], [(220, 50), (None, None), (None, 25)])


class TestExtrasSeReemplazan(unittest.TestCase):
    def test_la_final_manual_se_retira_con_el_titulo_real_de_la_fan(self):
        # dic-2026: la FAN publicó «Final Jornada Liga Prebenjamín…» y la manual «Final Liga Prebenjamín…» no se retiraba (dos el mismo día)
        final = next(e for e in F.EXTRAS if e['id'] == 900003)
        import re
        self.assertTrue(re.search(final['reemplaza'], 'Final Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga', re.I))
        self.assertTrue(re.search(final['reemplaza'], 'Final Liga Prebenjamín – Benjamín – Alevín - Málaga', re.I))


class TestSinCalendarioAhora(unittest.TestCase):
    def test_en_vivo_solo_lee_el_calendario_en_la_pasada_horaria(self):
        from pipeline import fan_directo as f
        d = {'competiciones': [{'id': 1, 'estado': 'en_curso', 'lenex': {'pruebas': []}}]}
        self.assertTrue(f.sin_calendario_ahora(d, datetime(2026, 12, 19, 11, 52)))
        self.assertFalse(f.sin_calendario_ahora(d, datetime(2026, 12, 19, 11, 41)))
        self.assertFalse(f.sin_calendario_ahora({'competiciones': [{'id': 1, 'estado': 'proxima'}]}, datetime(2026, 12, 19, 11, 52)))
        self.assertFalse(f.sin_calendario_ahora(None, datetime(2026, 12, 19, 11, 52)))


class TestRelevistasDeSalida(unittest.TestCase):
    def test_relevistas_antes_de_nadar(self):
        from pipeline import fan_directo as f
        L = {'pruebas': [{'id': 'S-33', 'num': 33, 'sexo': 'F', 'fecha': '2026-12-12', 'nombre': '4x200 Libre', 'nadadas': 0,
                          'filas': [{'serie': 1, 'calle': 4, 'n': 'C.N. Axarquia (relevo)', 'club': 'C.N. Axarquia', 't': None}]}]}
        ev = {'start': [{'num': '1', 'st': 'SEEDED', 'rows': [{'lane': '4', 'c': 'C.N. Axarquia', 'm': ['Escobar, Sara (2012)', 'Galvez, Irene (2012)']}]}]}
        real = f.obtener; f.obtener = lambda u, *a, **k: json.dumps(ev)
        try:
            r = f._relevistas_de_salida(L, 'https://api', {'id': '1'}, 33, 'F', '2026-12-12', 'v1', {('sara escobar', 2012): '4476042'})
        finally:
            f.obtener = real
        self.assertEqual(r, 1)
        rel = L['pruebas'][0]['filas'][0]['rel']
        self.assertEqual([(x['n'], x['nac'], x['rfen']) for x in rel], [('Sara Escobar', 2012, '4476042'), ('Irene Galvez', 2012, '?')])


class TestCacheSeriesPorVersion(unittest.TestCase):
    """La lectura anterior de las series solo se reutiliza si es de la versión actual del lector (así los datos nuevos, como los puntos AQUA, se releen una vez)."""
    def test_una_lectura_de_otra_version_no_se_reutiliza(self):
        docs = [{'t': 'Series', 'url': 'u'}]
        ahora = datetime.now(timezone.utc)
        previo = {'origen': 'pdf', 'urls': ['u'], 'leido': ahora.isoformat(), 'pruebas': [{'num': 1}], 'v': F.VERSION_SERIES}
        self.assertIs(F.leer_series_pdf(docs, {}, previo, ahora), previo)
        viejo = dict(previo); viejo.pop('v')
        self.assertIsNot(F.leer_series_pdf(docs, {}, viejo, ahora), viejo)


class TestPiscinaConfirmada(unittest.TestCase):
    def test_la_liga_alevin_de_las_gabias_es_de_25_m(self):
        self.assertEqual(F.PISCINAS[3144], '25 m')


class TestConservarSeries(unittest.TestCase):
    """15-dic-2026: la FAN cambió el PDF de series de la Liga Alevín y su página dejó un rato solo el «Horario»: se perdieron las 38 pruebas ya leídas."""
    def test_se_conserva_lo_leido_si_esta_vez_no_hay_series(self):
        ant = {'origen': 'pdf', 'pruebas': [{'num': 1}], 'urls': ['u']}
        self.assertIs(F.conservar_series(ant), ant)

    def test_no_se_inventa_nada(self):
        self.assertIsNone(F.conservar_series(None))
        self.assertIsNone(F.conservar_series({}))
        self.assertIsNone(F.conservar_series({'origen': 'pdf', 'pruebas': []}))
        self.assertIsNone(F.conservar_series({'origen': 'web-pdf', 'pruebas': [{'num': 1}]}))


class TestSeriesSinDiaEnLaSesion(unittest.TestCase):
    """Series de la Liga Alevín (Splash, dic-2026): «1 - 1ª SESIÓN 19/12/2026», sin el día de la semana, y la hora delante en apertura y calentamiento."""
    TEXTO = """3ª JORNADA LIGA PROVINCIAL ALEVIN - ZONA ORIENTAL
1 - 1ª SESIÓN 19/12/2026
8:55 Apertura instalación
9:05 Calentamiento Grupo 1
9:30 Calentamiento Grupo 2
9:55 Final Calentamiento
Prueba 1 Fem., 50m Braza Alevín Fem.
19/12/2026 - 10:00 Lista de salida
Serie 1 de 1
3 KOHUTOVA, Bea 14 C.N. Mijas NT
4 VAZQUEZ ALTAMIRANO, Benicio 15 C.N. Axarquia 1:21.81 220 50m
2 - 2ª SESIÓN 19/12/2026
14:55 Apertura instalación
Prueba 19 Fem., 100m Libre Alevín Fem.
19/12/2026 - 16:00 Lista de salida
Serie 1 de 1
1 BUCHET, Jade 14 C.N. Mijas 49.31 190 25m
"""

    def test_sesiones_con_el_dia_de_la_fecha_y_preparativos(self):
        ses = []
        pr = F.leer_series_texto(self.TEXTO, 'Series', {('benicio vazquez altamirano', 2015): '6200218'}, ses)
        self.assertEqual([s['nombre'] for s in ses], ['Sabado · 1ª sesión', 'Sabado · 2ª sesión'])
        self.assertEqual({k: ses[0][k] for k in ('apertura', 'calentamiento', 'finCalentamiento')}, {'apertura': '08:55', 'calentamiento': '09:05', 'finCalentamiento': '09:55'})
        self.assertEqual([(p['num'], p['sesion'], p['hora']) for p in pr], [(1, 'Sabado · 1ª sesión', '10:00'), (19, 'Sabado · 2ª sesión', '16:00')])
        self.assertEqual(pr[0]['filas'][1]['rfen'], '6200218')
        # el PDF añade tras la marca los puntos AQUA y la piscina: se guardan (la web los pinta discretos junto a la marca de inscripción)
        f = pr[0]['filas']
        self.assertEqual((f[0]['ins'], f[0].get('pts'), f[0].get('pi')), (None, None, None))
        self.assertEqual((f[1]['ins'], f[1]['pts'], f[1]['pi']), (8181, 220, 50))
        self.assertEqual((pr[1]['filas'][0]['pts'], pr[1]['filas'][0]['pi']), (190, 25))


class TestParcialesEnVariasLineas(unittest.TestCase):
    """El 800 libre trae los parciales de 50 m repartidos en 4 líneas (columnas): antes solo se guardaba la última (200/400/600/800)."""
    TEXTO = """Prueba 26 Masc., 800m Libre Alevín Masc.
19/12/2026 - 17:46 Resultados
ATIENZA CUENCA, Arturo 15 Universidad De Granada 10:26.46 -
50m: 37.41 37.41 250m: 3:17.99 40.53 450m: 5:57.42 39.56 650m: 8:33.91 38.84
100m: 1:16.63 39.22 300m: 3:58.67 40.68 500m: 6:36.36 38.94 700m: 9:11.86 37.95
150m: 1:56.61 39.98 350m: 4:38.51 39.84 550m: 7:16.05 39.69 750m: 9:50.14 38.28
200m: 2:37.46 40.85 400m: 5:17.86 39.35 600m: 7:55.07 39.02 800m: 10:26.46 36.32
"""

    def test_juntan_todas_las_lineas_en_orden(self):
        p = F.leer_resultados_texto(self.TEXTO, 'G', {})[0]
        parc = p['filas'][0]['parc']
        self.assertEqual(len(parc), 16)
        self.assertEqual(parc, sorted(parc))
        self.assertEqual((parc[0], parc[3], parc[-1]), (3741, 15746, 62646))


class TestMarcaProvisionalSinRanking(unittest.TestCase):
    def test_es_provisional(self):
        import generar as G
        self.assertTrue(G.es_provisional({'id_competicion': 'fan3144', 'competition_name': 'x'}))
        self.assertTrue(G.es_provisional({'competition_name': '3ª Jornada Liga Alevín (provisional)'}))
        self.assertFalse(G.es_provisional({'id_competicion': 3144, 'competition_name': 'Liga'}))
