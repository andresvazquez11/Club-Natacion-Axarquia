#!/usr/bin/env python3
"""Mantiene al día «La historia del CNA» (#historia).

- Las cifras y los gráficos se recalculan solos (historia_club.py): no necesitan IA.
- El TEXTO narrado lo reescribe un agente de Claude en la nube cuando hace falta. Este script decide cuándo y sella lo publicado.

Dos modos:
  «libro»  reescribir todo el libro: cuando cambia la temporada, o cada julio (temporada recién cerrada).
  «vivos»  reescribir solo los capítulos que cambian (hoy, futuro) y, si hace falta, el cierre: cuando cambian los récords, los oros
           o las promesas (huella_vivos distinta de la del último texto publicado).

Uso:
  python3 pipeline/historia_auto.py senal            → escribe historia_pendiente.json si hace falta (imprime el modo o nada)
  python3 pipeline/historia_auto.py sellar           → anota en historia_club_texto.json «escrito_con» (lo hace SOLO el flujo de publicación)
  python3 pipeline/historia_auto.py estado           → muestra huellas y si el texto está al día
  python3 pipeline/historia_auto.py vigilar          → imprime «VIGILAR» si hay una señal vieja (>2 días) sin atender"""
import json, os, sys, hashlib, datetime
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
TEXTO = os.path.join(AQUI, 'historia_club_texto.json')
PENDIENTE = os.path.join(RAIZ, 'historia_pendiente.json')


def huella_vivos(out):
    d = out['datos']
    base = [d['records_total'], d['es_oros_total'], d['an_oros_total'],
            [(r['pid'], r['records']) for r in d['reyes'] if r['sigue']][:6],
            [(f['pid'], [(x[0], x[1], x[3]) for x in f['top']]) for f in d.get('futuro', [])]]
    return hashlib.md5(json.dumps(base, sort_keys=True).encode()).hexdigest()[:10]


def estado(hoy=None):
    import historia_club as HC
    hoy = hoy or datetime.date.today()
    out, _ = HC.calcular()
    texto = json.load(open(TEXTO, encoding='utf-8'))
    ec = texto.get('escrito_con') or {}
    actual = {'temporada': out['temporada'], 'huella_vivos': huella_vivos(out)}
    modo = None
    if ec.get('temporada') != actual['temporada']:
        modo = 'libro'
    elif hoy.month >= 7 and (ec.get('fecha') or '0000') < f'{hoy.year}-07-01' and out['temporada'].replace('-', '')[:2] == str(hoy.year)[2:]:
        modo = 'libro'      # julio: la temporada que acaba de cerrarse merece el libro entero
    elif ec.get('huella_vivos') != actual['huella_vivos']:
        modo = 'vivos'
    return modo, actual, ec


def senal():
    modo, actual, ec = estado()
    if not modo:
        print('El texto está al día'); return
    huella = f"{modo}-{actual['temporada']}-{actual['huella_vivos']}"
    if os.path.exists(PENDIENTE) and json.load(open(PENDIENTE)).get('huella') == huella:
        print('Ya se avisó al agente por', huella); return
    json.dump({'modo': modo, 'huella': huella, 'avisado': datetime.datetime.now().strftime('%Y-%m-%d %H:%M')}, open(PENDIENTE, 'w'), ensure_ascii=False)
    open(PENDIENTE, 'a').write('\n')
    print('SENAL', modo)


def sellar():
    modo, actual, ec = estado()
    t = json.load(open(TEXTO, encoding='utf-8'))
    t['escrito_con'] = {'temporada': actual['temporada'], 'huella_vivos': actual['huella_vivos'], 'fecha': datetime.date.today().isoformat()}
    json.dump(t, open(TEXTO, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('sellado', t['escrito_con'])


def vigilar():
    modo, actual, ec = estado()
    if not modo or not os.path.exists(PENDIENTE):
        return
    p = json.load(open(PENDIENTE))
    av = datetime.datetime.strptime(p['avisado'], '%Y-%m-%d %H:%M')
    if datetime.datetime.now() - av > datetime.timedelta(days=2):
        print('VIGILAR', p['huella'])


if __name__ == '__main__':
    {'senal': senal, 'sellar': sellar, 'vigilar': vigilar,
     'estado': lambda: print(estado())}.get(sys.argv[1] if len(sys.argv) > 1 else 'estado', lambda: print(__doc__))()
