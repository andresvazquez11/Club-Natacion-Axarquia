import copy
from datetime import date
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


def calc_personal(*a, **k):
    """Como A.calcular pero sin los avisos de serie terminada ni de jornada (se prueban aparte)."""
    m, est = A.calcular(*a, **k)
    return [x for x in m if 'sr' not in x and not x['titulo'].startswith('Jornada terminada')], est


class TestAvisos(unittest.TestCase):
    def test_formato_de_tiempo(self):
        self.assertEqual((A.fmt(10814), A.fmt(4152), A.fmt(6000)), ('1:48,14', '41,52', '1:00,00'))

    def test_resultado_con_puesto_en_su_serie_y_total_provisional(self):
        p = prueba('p1', 1, '100 Braza', [fila(1, 3, 'Ana Perez', None, 9000), fila(1, 4, 'BENICIO VAZQUEZ', '6200218', 9500, 2), fila(2, 4, 'Luis Gil', None, None), fila(2, 5, 'Pepe Gil', None, None)])
        m, _ = A.calcular(comp([p]), {'comps': {'77': '2026-11-28'}}, '2026-11-28')
        r = [x for x in m if x['tipo'] == 'res'][0]['cuerpo']
        self.assertIn('2º de 2 en su serie', r); self.assertIn('2º de 2 en el total de la prueba (provisional: falta 1 serie)', r)

    def test_secuencia_nada_pronto_sale_ahora_resultado_y_resumen(self):
        def d(t1, t2, t3):   # 3 series de 100 Braza; el nadador del club (BENICIO, 6200218) está en la 3
            return comp([prueba('p1', 1, '100 Braza', [fila(1, 4, 'Ana Perez', None, t1), fila(2, 4, 'Luis Gil', None, t2), fila(3, 7, 'BENICIO VAZQUEZ', '6200218', t3, 3 if t3 else None)])])
        est = {'comps': {'77': '2026-11-28'}}      # ya se vio antes (empezó la competición)
        m, est = calc_personal(d(None, None, None), est, '2026-11-28')
        self.assertEqual([x['titulo'] for x in m], ['Benicio: series y horarios', 'Benicio nada pronto'])      # series publicadas el mismo día (aún no se ha nadado nada) y «nada pronto»
        m = m[1:]; self.assertIn('Faltan 2 series', m[0]['cuerpo']); self.assertIn('serie 3 de 3, calle 7', m[0]['cuerpo'])
        self.assertEqual(m[0]['ids'], ['6200218']); self.assertEqual(m[0]['url'], 'club.html#directo?c=77&n=6200218')
        m, est = calc_personal(d(9000, None, None), est, '2026-11-28'); self.assertEqual(m, [])            # sigue «pronto», no se repite
        m, est = calc_personal(d(9000, 9100, None), est, '2026-11-28'); self.assertEqual([x['titulo'] for x in m], ['Benicio sale ahora'])
        m, est = calc_personal(d(9000, 9100, 10814), est, '2026-11-28')
        self.assertEqual([x['tipo'] for x in m], ['res', 'resumen']); self.assertIn('100 Braza: 1:48,14 · 3º de 3 en el total de la prueba', m[0]['cuerpo'])
        self.assertEqual(m[1]['titulo'], 'Benicio ha terminado: resumen de la jornada')
        self.assertEqual(m[1]['cuerpo'], '100 Braza 1:48,14 (3º de 3). Toca para ver el resumen completo.')
        self.assertEqual(m[1]['url'], 'club.html#nadador/6200218/resultados')
        m, est = calc_personal(d(9000, 9100, 10814), est, '2026-11-28'); self.assertEqual(m, [])           # nada se repite

    def test_pruebas_anteriores_cuentan_como_series_por_delante(self):
        d = comp([prueba('p1', 1, '50 Libre', [fila(1, 1, 'A B', None, None), fila(2, 1, 'C D', None, None), fila(3, 1, 'E F', None, None), fila(4, 1, 'G H', None, None)], hora='10:00'),
                  prueba('p2', 2, '100 Braza', [fila(1, 7, 'BENICIO X', '6200218', None)], hora='10:20')])
        m, _ = calc_personal(d, {'comps': {'77': '2026-11-28'}}, '2026-11-28'); self.assertEqual([x['tipo'] for x in m], ['series'])    # 4 series por delante: solo las series (el «nada pronto» es a partir de 3)
        d['competiciones'][0]['lenex']['pruebas'][0]['filas'][0]['t'] = 3000
        m, _ = calc_personal(d, {'comps': {'77': '2026-11-28'}}, '2026-11-28'); self.assertEqual([x['titulo'] for x in m], ['Benicio nada pronto'])   # quedan 3

    def test_la_primera_vez_que_se_ve_una_competicion_no_avisa_de_lo_ya_nadado(self):
        d = comp([prueba('p1', 1, '100 Braza', [fila(1, 7, 'BENICIO X', '6200218', 10814, 3)])])
        m, est = calc_personal(d, {}, '2026-11-28'); self.assertEqual(m, []); self.assertIn('77', est['comps'])

    def test_solo_competiciones_en_curso_y_solo_nadadores_del_club(self):
        pr = [prueba('p1', 1, '100 Braza', [fila(1, 7, 'BENICIO X', '6200218', 10814, 3), fila(1, 6, 'Rival', None, 11000, 4), fila(0, 0, 'C.N. Axarquia (relevo)', 'club', 12000, 2)])]
        self.assertEqual(calc_personal(comp(pr, 'terminada'), {'comps': {'77': '2026-11-28'}}, '2026-11-28')[0], [])
        m, _ = calc_personal(comp(pr), {'comps': {'77': '2026-11-28'}}, '2026-11-28'); self.assertEqual([x['ids'] for x in m if x['tipo'] == 'res'], [['6200218']])

    def test_descalificado_y_olvido_de_competiciones_antiguas(self):
        d = comp([prueba('p1', 1, '50 Espalda', [fila(1, 1, 'BENICIO X', '6200218', None, None, 'DSQ')])])
        m, _ = calc_personal(d, {'comps': {'77': '2026-11-28'}}, '2026-11-28'); self.assertIn('descalificado', m[0]['cuerpo'])
        pr = [prueba('p' + str(i), i, f'{50 * i} Libre', [fila(1, 1, 'BENICIO X', '6200218', 3000 + i, 1)], hora=f'1{i}:00') for i in range(1, 6)]
        m, _ = calc_personal(comp(pr), {'comps': {'77': '2026-11-28'}}, '2026-11-28')
        self.assertEqual([x['cuerpo'] for x in m if x['tipo'] == 'resumen'], ['50 Libre 0:30,01 (1º de 1); 100 Libre 0:30,02 (1º de 1); 150 Libre 0:30,03 (1º de 1); 200 Libre 0:30,04 (1º de 1) y 1 más. Toca para ver el resumen completo.'.replace('0:30', '30')])
        _, est = calc_personal({'competiciones': []}, {'comps': {'1': '2026-01-01'}, 'enviados': ['r|1|p|1']}, '2026-11-28'); self.assertEqual((est['comps'], est['enviados']), ({}, []))

    def test_serie_terminada_va_a_quien_la_sigue_y_con_foto(self):
        p = prueba('p1', 1, '100 Braza', [fila(1, 3, 'Ana Perez', None, 9000), fila(1, 4, 'BENICIO VAZQUEZ', '6200218', 9500, 2), fila(2, 4, 'Luis Gil', None, None)])
        m, est = A.calcular(comp([p]), {'comps': {'77': '2026-11-28'}}, '2026-11-28')
        s = [x for x in m if x.get('sr')]
        self.assertEqual(len(s), 1); self.assertEqual(s[0]['sr'], ['77|p1|1']); self.assertEqual(s[0]['url'], 'club.html#directo?c=77&tarjeta=s:p1:1')
        self.assertIn('1º Ana 1:30,00', s[0]['cuerpo']); self.assertNotIn('ids', s[0])
        m, _ = A.calcular(comp([p]), est, '2026-11-28'); self.assertEqual([x for x in m if x.get('sr')], [])      # no se repite

    def test_jornada_terminada_un_aviso_del_club_con_foto(self):
        p = prueba('p1', 1, '100 Braza', [fila(1, 4, 'BENICIO VAZQUEZ', '6200218', 9500, 2), fila(1, 5, 'Rival', None, 9400, 1)])
        m, est = A.calcular(comp([p]), {'comps': {'77': '2026-11-28'}}, '2026-11-28')
        j = [x for x in m if x['titulo'].startswith('Jornada terminada')]
        self.assertEqual(len(j), 1); self.assertEqual(j[0]['tipo'], 'resumen'); self.assertNotIn('ids', j[0]); self.assertIn('1 nadador · 1 carrera', j[0]['cuerpo'])
        self.assertIn('&tarjeta=j:', j[0]['url'])
        p['filas'].append(fila(2, 1, 'Pepe', None, None))      # queda una serie por nadar: la jornada no ha terminado
        m, _ = A.calcular(comp([p]), {'comps': {'77': '2026-11-28'}}, '2026-11-28'); self.assertEqual([x for x in m if x['titulo'].startswith('Jornada terminada')], [])

    def test_jornada_sin_repetidos_y_podio_solo_en_la_final(self):
        elim = prueba('e', 1, '200 Libre', [fila(1, 4, 'OSCAR LOWE', '3135322', 11867, 2)], hora='10:00')
        fin = prueba('f', 2, '200 Libre', [fila(1, 4, 'OSCAR LOWE', '3135322', 11475, 2)], hora='18:00'); fin['categoria'] = 'Infantil · Final'
        elim['filas'].append(dict(elim['filas'][0]))          # la misma carrera repetida (dos fuentes)
        t = A.jornada_texto([(p, f) for p in (elim, fin) for f in p['filas']], None, [elim, fin])
        self.assertIn('1 nadador · 2 carreras', t); self.assertIn('1 podio', t)       # la eliminatoria (2º) no cuenta como podio; la final, sí


def proxima(cid, titulo, desde, hasta=None, lenex=None, docs=(), lugar=''):
    return {'id': cid, 'titulo': titulo, 'desde': desde, 'hasta': hasta or desde, 'estado': 'proxima', 'lugar': lugar, 'docs': list(docs), 'lenex': lenex}


class TestSemanaYSeries(unittest.TestCase):
    def test_categorias_por_el_nombre(self):
        self.assertEqual(A.cats_de('3ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga'), ['PRE', 'BEN', 'ALE'])
        self.assertEqual(A.cats_de('XLII Campeonato Andalucía Infantil - Júnior invierno'), ['INF', 'JUN'])
        self.assertEqual(A.cats_de('XLI Campeonato Andalucía Absoluto invierno Open'), ['ABS', 'JUN', 'INF'])
        self.assertEqual(A.cats_de('II Campeonato FAN invierno P50'), ['INF', 'JUN', 'ABS'])
        self.assertEqual(A.cats_de('Trofeo Ciudad de Málaga'), [])
        self.assertEqual(A.cats_de('2ª Jornada Campeonato Andalucía clubes - Málaga'), ['INF', 'JUN', 'ABS'])

    def test_esta_semana_hay_competicion_se_avisa_una_vez_y_solo_de_dia(self):
        d = {'competiciones': [proxima(5, '3ª Jornada Liga Alevín – Zona oriental', '2026-12-19', lugar='Granada'), proxima(6, 'Campeonato lejano', '2027-02-05')]}
        m, est = A.calcular(d, {}, '2026-12-14', 10)           # lunes de la semana de la competición (sábado 19)
        self.assertEqual(len(m), 1); x = m[0]
        self.assertEqual((x['tipo'], x['cats'], x['titulo']), ('semana', ['ALE'], 'Esta semana hay competición'))
        self.assertEqual(x['cuerpo'], '3ª Jornada Liga Alevín – Zona oriental · sábado 19/12 · Granada.')
        self.assertEqual(A.calcular(d, est, '2026-12-15', 11)[0], [])                                  # no se repite
        self.assertEqual(A.calcular(d, {}, '2026-12-14', 7)[0], [])                                    # de madrugada no
        self.assertEqual(A.calcular(d, {}, '2026-12-07', 10)[0], [])                                   # la semana anterior todavía no

    def test_la_vispera_avisa_una_sola_vez_por_la_tarde_con_hora_y_lugar(self):
        c = proxima(5, '3ª Jornada Liga Alevín – Zona oriental', '2026-12-19', lugar='Granada'); c['inicio'] = '2026-12-19T09:00'
        d = {'competiciones': [c]}
        m, est = A.calcular(d, {'enviados': ['w|5']}, '2026-12-18', 18)
        self.assertEqual(len(m), 1); x = m[0]
        self.assertEqual((x['tipo'], x['cats'], x['titulo']), ('semana', ['ALE'], 'Mañana hay competición'))
        self.assertIn('mañana a las 09:00', x['cuerpo']); self.assertIn('Granada', x['cuerpo'])
        self.assertEqual(A.calcular(d, est, '2026-12-18', 19)[0], [])                       # no se repite
        self.assertEqual(A.calcular(d, {'enviados': ['w|5']}, '2026-12-18', 12)[0], [])     # por la mañana no: es la tarde de antes
        self.assertEqual(A.calcular(d, {'enviados': ['w|5']}, '2026-12-17', 18)[0], [])     # dos días antes tampoco

    def test_el_resultado_dice_mejor_marca_personal_solo_si_mejora_la_previa_en_esa_piscina(self):
        f = fila(1, 4, 'BENICIO VAZQUEZ', '6200218', 7381, 1)
        f['ins'] = 8000
        d = {'competiciones': [{'id': 77, 'estado': 'en_curso', 'desde': '2026-11-28', 'lenex': {'piscina': '25 m', 'pruebas': [prueba('p1', 1, '100 Libre', [f])]}}]}
        hist = {'6200218': {'2526': {'ev': {'100 Libre': {'date': '2026-05-01', 'pl': {'25m': 7826, '50m': 7100}}}},
                            '2627': {'ev': {'100 Libre': {'date': '2026-11-28', 'pl': {'25m': 7381}}}}}}      # la marca de hoy ya está en el historial: no cuenta como previa
        m, _ = A.calcular(d, {'comps': {'77': '2026-11-28'}}, '2026-11-28', 12, hist)
        self.assertIn('¡mejor marca personal! (−4,45 s)', m[0]['cuerpo'])
        m, _ = A.calcular(d, {'comps': {'77': '2026-11-28'}}, '2026-11-28', 12, None)         # sin historial no se afirma nada
        self.assertNotIn('mejor marca', m[0]['cuerpo'])
        f['ins'] = 7000                                                                          # la inscripción ya era más rápida: tampoco
        m, _ = A.calcular(d, {'comps': {'77': '2026-11-28'}}, '2026-11-28', 12, hist)
        self.assertNotIn('mejor marca', m[0]['cuerpo'])

    def test_series_y_horarios_personal_con_prueba_dia_hora_serie_y_calle(self):
        pr = [dict(prueba('a', 1, '100 Braza', [fila(2, 7, 'BENICIO X', '6200218')], hora='10:30'), fecha='2026-12-19'),
              dict(prueba('b', 9, '50 Espalda', [fila(1, 6, 'BENICIO X', '6200218')], hora='12:10'), fecha='2026-12-19')]
        d = {'competiciones': [proxima(5, 'Liga Alevín', '2026-12-19', lenex={'pruebas': pr, 'lugar': 'Granada'}, docs=[{'t': 'Series'}])]}
        m, est = A.calcular(d, {'comps': {}}, '2026-12-17', 12)     # jueves
        ser = [x for x in m if x['tipo'] == 'series']
        self.assertEqual(len(ser), 1); self.assertEqual(ser[0]['ids'], ['6200218'])
        self.assertEqual(ser[0]['cuerpo'], 'sáb 10:30 100 Braza (serie 2, calle 7); sáb 12:10 50 Espalda (serie 1, calle 6).')
        self.assertEqual(ser[0]['url'], 'club.html#directo?c=5&n=6200218')
        self.assertEqual([x for x in A.calcular(d, est, '2026-12-18', 12)[0] if x['tipo'] == 'series'], [])

    def test_series_generales_si_hay_documento_pero_no_salen_nadadores_del_club(self):
        d = {'competiciones': [proxima(7, 'Campeonato Andalucía Alevín invierno', '2027-01-29', '2027-01-31', docs=[{'t': 'Horario'}])]}
        m, _ = A.calcular(d, {}, '2027-01-27', 12)
        ser = [x for x in m if x['tipo'] == 'series']
        self.assertEqual(len(ser), 1); self.assertNotIn('ids', ser[0]); self.assertEqual(ser[0]['cats'], ['ALE'])
        self.assertEqual([x for x in A.calcular(d, {}, '2027-01-10', 12)[0] if x['tipo'] == 'series'], [])   # a más de 14 días, aún no


    def test_series_publicadas_antes_o_despues_siempre_se_avisan_una_vez(self):
        pr = [dict(prueba('a', 1, '1500 Libre', [fila(1, 4, 'SARA X', '6200999')], hora='10:15'), fecha='2026-12-12')]
        d = lambda estado: {'competiciones': [dict(proxima(9, 'Campeonato', '2026-12-12', lenex={'pruebas': pr}), estado=estado)]}
        for dia in ('2026-11-30', '2026-12-05', '2026-12-11'):      # 12, 7 y 1 día antes: en cuanto salen
            m, est = A.calcular(d('proxima'), {}, dia, 12)
            self.assertEqual([x['tipo'] for x in m if x['tipo'] == 'series'], ['series'], dia)
            self.assertEqual([x for x in A.calcular(d('proxima'), est, dia, 13)[0] if x['tipo'] == 'series'], [])   # y no se repiten
        m, est = A.calcular(d('en_curso'), {'comps': {'9': '2026-12-12'}}, '2026-12-12', 9)            # salen el mismo día
        self.assertEqual([x['tipo'] for x in m if x['tipo'] == 'series'], ['series'])
        m, _ = A.calcular(d('en_curso'), est, '2026-12-12', 10); self.assertEqual([x for x in m if x['tipo'] == 'series'], [])


if __name__ == '__main__':
    unittest.main()


class TestResumenJornada(unittest.TestCase):
    def test_resumen_corto_con_podio_y_sin_repetidos(self):
        import resumen_jornada as R
        elim = prueba('e', 1, '200 Libre', [fila(1, 4, 'OSCAR LOWE', '3135322', 11867, 2)], hora='10:00')
        fin = prueba('f', 2, '200 Libre', [fila(1, 4, 'OSCAR LOWE', '3135322', 11475, 2)], hora='18:00'); fin['categoria'] = 'Infantil · Final'
        elim['filas'].append(dict(elim['filas'][0]))
        for p in (elim, fin):
            p['fecha'] = '2026-12-11'
        c = {'id': 7, 'titulo': 'Cto', 'ambito': 'Cádiz', 'desde': '2026-12-10', 'hasta': '2026-12-13', 'estado': 'en_curso', 'lenex': {'pruebas': [elim, fin]}}
        t = R.resumen({'competiciones': [c]}, date(2026, 12, 11))
        self.assertIn('1 nadador · 2 carreras', t); self.assertIn('🥈 Oscar Lowe — 200 Libre (final)', t); self.assertIn('tarjeta=j:2026-12-11', t)
        self.assertEqual(R.resumen({'competiciones': [c]}, date(2026, 12, 20)), '')      # competición ya vieja: nada que contar

    def test_resumen_con_relevos_y_varias_carreras(self):
        import resumen_jornada as R
        elim = prueba('e', 1, '200 Libre', [fila(1, 4, 'OSCAR LOWE', '3135322', 11867, 2)], hora='10:00')
        fin = prueba('f', 2, '200 Libre', [fila(1, 4, 'OSCAR LOWE', '3135322', 11475, 2)], hora='18:00'); fin['categoria'] = 'Infantil · Final'
        rel = prueba('r', 3, '4x100 Libre', [{'serie': 1, 'calle': 3, 'n': 'C.N. Axarquia (relevo)', 'club': 'C.N. Axarquia', 't': 21761, 'puesto': 2, 'rfen': 'club', 'estado': '',
                                              'rel': [{'n': 'Oscar Lowe Lea', 't': 5261}, {'n': 'Luis Anaya', 't': 5494}]}], hora='19:00'); rel['categoria'] = 'Junior Masc.'
        for p in (elim, fin, rel):
            p['fecha'] = '2026-12-11'
        c = {'id': 7, 'titulo': 'Cto', 'desde': '2026-12-10', 'hasta': '2026-12-13', 'lenex': {'pruebas': [elim, fin, rel]}}
        t = R.resumen({'competiciones': [c]}, date(2026, 12, 11))
        self.assertIn('2 podios · 1 relevo', t); self.assertIn('Relevo 4x100 Libre Junior Masc.', t); self.assertIn('2º · 3:37,61  (Oscar 52,61 · Luis 54,94)', t)
        self.assertIn('NADARON MÁS DE UNA VEZ: Oscar Lowe (2)', t)


class TestFinalesAB(unittest.TestCase):
    def _comp(self):
        fila = lambda n, nac, serie, rfen=None, cat='', t=15000: {'n': n, 'nac': nac, 'serie': serie, 'rfen': rfen, 'cat': cat, 't': t, 'estado': ''}
        elim = {'id': 'e', 'num': 1, 'nombre': '200 Estilos', 'sexo': 'F', 'categoria': 'Infantil-Junior Fem.', 'fecha': '2026-12-11',
                'filas': [fila('Ana Ruiz', 2012, 1, '1'), fila('Bea Soto', 2012, 2, '2'), fila('Cris Paz', 2012, 3, '3')]}
        fin = {'id': 'f', 'num': 1, 'nombre': '200 Estilos', 'sexo': 'F', 'categoria': 'Infantil-Junior Fem. · Final', 'fecha': '2026-12-11',
               'filas': [fila('Ana Ruiz', 2012, 1, '1', 'Infantil Fem.', None), fila('Bea Soto', 2012, 2, '2', 'Infantil Fem.', None), fila('Otra Chica', 2012, 2, None, 'Infantil Fem.', None)]}
        return elim, fin

    def test_final_a_b_y_sin_plaza(self):
        elim, fin = self._comp()
        pr = [elim, fin]
        self.assertEqual(A.letra_final(fin, fin['filas'][0]), 'B'); self.assertEqual(A.letra_final(fin, fin['filas'][1]), 'A')
        d = lambda i: A.destino_final(pr, elim, elim['filas'][i])
        self.assertEqual((d(0)['pasa'], d(0)['letra']), (True, 'B')); self.assertEqual(d(1)['letra'], 'A'); self.assertFalse(d(2)['pasa'])
        self.assertEqual(A.pases_a_final([(elim, f) for f in elim['filas']], pr), (1, 1, 0, 1))
        self.assertEqual(A.texto_pases(1, 1, 0, 1), '2 pases a final (1 Final A, 1 Final B), 1 sin plaza')

    def test_sin_final_publicada_no_se_afirma_nada(self):
        elim, fin = self._comp()
        self.assertIsNone(A.destino_final([elim], elim, elim['filas'][0]))


class TestDestinoProvisional(unittest.TestCase):
    def test_sin_lista_de_la_final_se_deduce_del_puesto_en_su_categoria(self):
        # 21 nadadoras de una categoría y una de otra más rápida (el puesto general de la primera de ellas es 2 aunque en su categoría sea la 1ª)
        fila = lambda n, cat, i: {'n': n, 'nac': 2012, 'serie': 1, 'cat': cat, 'puesto': i, 't': 15000 + i, 'estado': ''}
        filas = [fila('Rapida Junior', 'Junior Fem.', 1)] + [fila(f'Inf {k}', 'Infantil Fem.', k + 1) for k in range(1, 22)]
        elim = {'id': 'e', 'num': 27, 'nombre': '50 Espalda', 'sexo': 'F', 'categoria': 'Infantil-Junior Fem.', 'fecha': '2026-12-12', 'filas': filas}
        hueco = {'id': 'X-27-F', 'num': 27, 'nombre': '50 Espalda', 'sexo': 'F', 'categoria': 'Infantil-Junior Fem. · Final', 'fecha': '2026-12-12', 'src': 'horario', 'hn': 4, 'filas': []}
        d = lambda i: A.destino_final([elim, hueco], elim, filas[i])
        self.assertEqual((d(1)['pasa'], d(1)['letra'], d(1)['prov']), (True, 'A', True))      # 1ª de su categoría (puesto general 2)
        self.assertEqual((d(10)['pasa'], d(10)['letra']), (True, 'A'))      # 10ª de su categoría
        self.assertEqual((d(11)['pasa'], d(11)['letra']), (True, 'B'))      # 11ª
        self.assertTrue(d(20)['pasa'] and d(20)['letra'] == 'B')            # 20ª
        self.assertFalse(d(21)['pasa'])                                      # 21ª: sin plaza
        hueco['hn'] = 2      # una sola serie por categoría: pasan 10, sin letra
        self.assertEqual(d(1)['letra'], ''); self.assertFalse(d(11)['pasa'])
        filas[5]['t'] = None      # eliminatoria sin terminar: aún no se sabe
        self.assertIsNone(d(1))


class TestFinalesAB(unittest.TestCase):
    def test_infantil_y_junior_no_se_mezclan_en_final_a_b(self):
        from pipeline import avisos as A
        # final de 400 m: una serie por categoría (Infantil = 2013, Júnior = 2010), sin categoría en las filas de la final
        elim = {'sexo': 'F', 'nombre': '400 Libre', 'categoria': 'Infantil-Junior Fem.', 'filas': [
            {'n': 'Ana Uno', 'nac': 2013, 'cat': 'Infantil Fem.'}, {'n': 'Eva Dos', 'nac': 2010, 'cat': 'Junior Fem.'}]}
        fin = {'sexo': 'F', 'nombre': '400 Libre', 'categoria': 'Infantil-Junior Fem. · Final', 'filas': [
            {'n': 'Ana Uno', 'nac': 2013, 'serie': 1}, {'n': 'Eva Dos', 'nac': 2010, 'serie': 2}]}
        mapa = A.cats_por_nac([elim, fin])
        self.assertEqual(A.letra_final(fin, fin['filas'][0], mapa), '')      # una sola serie en su categoría: final única
        self.assertEqual(A.letra_final(fin, fin['filas'][1], mapa), '')
    def test_tarde_no_avisa_por_la_manana(self):
        def d(manana, tarde1=None, sesion2='2', hora2='16:00', fecha2='2026-11-28'):
            b = prueba('p2', 2, '100 Libre', [fila(1, 4, 'Luis Gil', None, tarde1), fila(2, 4, 'BENICIO VAZQUEZ', '6200218')], sesion2, hora2)
            b['fecha'] = fecha2
            return comp([prueba('p1', 1, '100 Braza', [fila(i + 1, 4, 'Ana Perez', None, t) for i, t in enumerate(manana)]), b])
        def antes(x, hora=10):
            return [y['titulo'] for y in A.calcular(x, {'comps': {'77': '2026-11-28'}}, '2026-11-28', hora)[0] if y['tipo'] == 'antes']
        self.assertEqual(antes(d([9000, None, None, None])), [])                           # quedan 3 de la mañana + 1 de la tarde
        self.assertEqual(antes(d([9000, 9000, 9000, None])), ['Benicio nada pronto'])
        self.assertEqual(antes(d([9000, None, None, None], 7000)), ['Benicio sale ahora'])   # la tarde ya empezó: lo que falta de la mañana es un resultado sin publicar
        self.assertEqual(antes(d([9000, None, None, None]), 16), ['Benicio nada pronto'])    # ya es la hora de la tarde
        self.assertEqual(antes(d([9000, None, None, None], None, 'FAN 2', '10:05')), ['Benicio nada pronto'])   # en paralelo: cada grupo lleva su cuenta
        self.assertEqual(antes(d([9000, 9000, 9000, 9000], None, '2', '10:00', '2026-11-29')), [])      # nada mañana: hoy no se avisa

    def test_texto_con_final_unica(self):
        from pipeline import avisos as A
        self.assertEqual(A.texto_pases(4, 6, 4, 3), '14 pases a final (4 Final A, 6 Final B, 4 en final única (sin A ni B)), 3 sin plaza')
        self.assertEqual(A.texto_pases(0, 0, 2, 0), '2 pases a final')
