import unittest
from pipeline.fan_directo import _de_esta_ronda


class RondaPorHora(unittest.TestCase):
    """Una «final directa» (800/1500 m) se nada una vez; la FAN deja otra, vacía, en la sesión de la tarde: los tiempos van a la prueba de SU hora."""
    pruebas = [{'id': 'Series-46', 'hora': '12:40', 'categoria': 'Infantil-Junior Masc.'}, {'id': 'X-46-F', 'hora': '18:31', 'categoria': 'Infantil-Junior Masc. · Final'}]

    def test_final_directa_de_la_manana(self):
        self.assertEqual([p['id'] for p in _de_esta_ronda(self.pruebas, {'time': '12:40', 'round': 'Final directa'})], ['Series-46'])

    def test_final_de_la_tarde(self):
        self.assertEqual([p['id'] for p in _de_esta_ronda(self.pruebas, {'time': '18:31', 'round': 'Final'})], ['X-46-F'])

    def test_sin_hora_decide_la_final(self):
        self.assertEqual([p['id'] for p in _de_esta_ronda(self.pruebas, {'round': 'Final'})], ['X-46-F'])
        self.assertEqual([p['id'] for p in _de_esta_ronda(self.pruebas, {'round': 'Eliminatorias'})], ['Series-46'])
