import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import fan_directo as F

CADIZ = ("<p>XLII Campeonato Andalucía Infantil - Júnior invierno. Desde Jueves, 10 Diciembre 2026 - 08:00 Hasta Domingo, 13 Diciembre 2026 - 18:00 "
         "Accesos : 9889 Contacto Esta dirección de correo electrónico está siendo protegida contra los robots de spam. Necesita tener JavaScript habilitado para poder verlo. "
         "Lista inscritos relevos. Lista inscritos. Horario provisional. Instrucciones técnicas. Oferta hotelera. "
         "Formulario obligatorio de acreditación de técnicos, abierto hasta el próximo jueves 3 de diciembre a las 10:00 horas: Complejo Deportivo Ciudad de Cádiz. "
         "Localización Cádiz. Próximos eventos 29 Nov 2026 a 29 Nov 2026 | 0 Días para comenzar</p>")
GRANADA = ("3ª Jornada Liga Alevín – Zona oriental. Sábado, 19 Diciembre 2026 Accesos : 384 Contacto Esta dirección de correo electrónico está siendo protegida contra los robots de spam. "
           "Necesita tener JavaScript habilitado para poder verlo. Piscina Municipal de Las Gabias. Localización Las Gabias (Granada). Próximos eventos 19 Dic 2026 a 19 Dic 2026")
MALAGA = ("2ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga. Sábado, 28 Noviembre 2026 Accesos : 4428 Contacto Esta dirección de correo electrónico está siendo protegida contra los robots de spam. "
          "Necesita tener JavaScript habilitado para poder verlo. WEB CAMPEONATO FAN GRUPO 2 Series FAN Grupo 2. Series Impulso. Horario. P.M. J. Eduardo Hernández. "
          "Localización Torre del Mar (Vélez - Málaga). Próximos eventos Sin eventos Octubre 2026")


class TestDatosEvento(unittest.TestCase):
    def test_varios_dias_con_horas_instalacion_y_localizacion(self):
        d = F.datos_evento(CADIZ)
        self.assertEqual(d, {'lugar': 'Cádiz', 'instalacion': 'Complejo Deportivo Ciudad de Cádiz', 'inicio': '2026-12-10T08:00', 'fin': '2026-12-13T18:00'})

    def test_un_dia_sin_horas(self):
        d = F.datos_evento(GRANADA)
        self.assertEqual((d['lugar'], d['instalacion'], d['inicio']), ('Las Gabias (Granada)', 'Piscina Municipal de Las Gabias', ''))

    def test_con_documentos_antes_de_la_instalacion(self):
        d = F.datos_evento(MALAGA)
        self.assertEqual((d['lugar'], d['instalacion']), ('Torre del Mar (Vélez - Málaga)', 'P.M. J. Eduardo Hernández'))

    def test_sin_datos_no_falla(self):
        self.assertEqual(F.datos_evento(''), {'lugar': '', 'instalacion': '', 'inicio': '', 'fin': ''})
        self.assertEqual(F.lugar_evento('<p>nada</p>'), '')
        self.assertEqual(F.lugar_evento(CADIZ), 'Cádiz')


if __name__ == '__main__':
    unittest.main()
