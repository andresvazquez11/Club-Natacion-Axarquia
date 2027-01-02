#!/usr/bin/env python3
"""
Primeras postas de relevo = marca oficial.
La RFEN (Aspectos Generales 26-27, 3.7) da por buenos para mínimas los tiempos de las «primeras postas de relevo»: quien abre sale con la
señal del juez, como en una prueba individual. Los demás relevistas salen en movimiento y su tiempo no vale fuera del relevo.
  · Relevo de estilos → lo abre la espalda. Resto de relevos → su propio estilo. 4x100 da una marca de 100 (no su paso de 50).
En la RFEN salen marcadas como «parcial», mezcladas con los pasos de las pruebas largas; por eso se sacan de los relevos guardados
de la FAN (carreras/<id>.json), donde se sabe seguro quién abrió.
Las de competiciones anteriores, que no están en carreras/, van en postas_base.json. Para rehacerlo:
    python pipeline/fan_directo.py --recuperar --antes N --salida /otra/carpeta/directo.json
    python pipeline/postas.py /otra/carpeta/carreras
"""
import glob, json, os, re
from collections import Counter
from datetime import datetime

import identidad


def prueba_de(relevo):
    """'4x100 Estilos' → '100 Espalda'; '4x200 Libre' → '200 Libre'; None si no es un relevo."""
    m = re.match(r'\s*\d+\s*x\s*(\d+)\s*m?\.?\s+(\w+)', str(relevo or ''), re.I)
    if not m:
        return None
    estilo = m[2].capitalize()
    return f"{m[1]} {'Espalda' if estilo == 'Estilos' else estilo}"


AQUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(AQUI, 'postas_base.json')


def _clave(p):
    return p['pid'], p['ev'], p['fecha'], p['pool'], p['cs']


def leer(carpeta, club='AXARQ', base=None):
    """Primeras postas del club en las carreras guardadas (y en `base`, las antiguas): [{pid, ev, cs, fecha, pool, relevo, titulo, lugar}], sin repetir."""
    out, vistas = [], set()
    if base and os.path.exists(base):
        with open(base, encoding='utf-8') as f:
            out = json.load(f)
        vistas = {_clave(p) for p in out}
    for ruta in sorted(glob.glob(os.path.join(carpeta, '*.json'))):
        with open(ruta, encoding='utf-8') as f:
            c = json.load(f)
        if not isinstance(c, dict) or c.get('piscina') not in ('25m', '50m'):
            continue
        for r in c.get('relevos') or []:
            ev = prueba_de(r.get('nombre'))
            for eq in r.get('equipos') or []:
                if not ev or club not in str(eq[0] or '').upper() or len(eq) < 5 or not eq[4]:
                    continue
                lic, cs = str(eq[4][0][2] or ''), eq[4][0][3]
                if not lic.isdigit() or not cs:
                    continue
                pid = identidad.MISMO.get(int(lic), int(lic))
                k = (pid, ev, r.get('fecha') or c.get('fecha'), c['piscina'], int(cs))
                if not k[2] or k in vistas:
                    continue
                vistas.add(k)
                out.append({'pid': pid, 'ev': ev, 'cs': k[4], 'fecha': k[2], 'pool': k[3], 'relevo': ' '.join(r['nombre'].split()),
                            'titulo': c.get('titulo') or '', 'lugar': c.get('lugar') or ''})
    return out


def filas(rows, postas, iso, club='AXARQ'):
    """Las primeras postas con la misma forma que las marcas de la RFEN (más 'posta': nombre del relevo). La competición, el lugar y el tipo de
    crono son los que usa la RFEN para esa jornada, para que en la ficha salgan junto a sus otras pruebas de ese día."""
    persona, wr, oficiales, paso, jornada = {}, {}, set(), {}, {}
    for r in rows:
        pid = r.get('profile_id')
        if not pid or not r.get('valor_original'):
            continue
        d, pool = iso(r.get('date')), r.get('id_tipo_piscina')
        if r.get('record_mundo'):
            wr[(r.get('genero'), r.get('estilo'), pool)] = r['record_mundo']
        k = (pid, r.get('estilo'), d, pool, int(r['valor_original']))
        if r.get('parcial'):
            paso[k] = r
            continue
        if club not in str(r.get('club') or '').upper():
            continue
        oficiales.add(k)
        if pid not in persona or persona[pid][0] <= d:
            persona[pid] = (d, r)
        jornada.setdefault((d, pool), Counter())[(r.get('competition_name') or '', r.get('location') or '', r.get('id_tipo_crono') or '')] += 1
    out = []
    for p in postas:
        k = (p['pid'], p['ev'], p['fecha'], p['pool'], p['cs'])
        if p['pid'] not in persona or k in oficiales:      # ya no está en el club, o la RFEN ya la da como marca normal
            continue
        base, r, j = persona[p['pid']][1], paso.get(k), jornada.get((p['fecha'], p['pool']))
        comp, lugar, crono = (r.get('competition_name'), r.get('location'), r.get('id_tipo_crono')) if r else \
            j.most_common(1)[0][0] if j else (p['titulo'], p['lugar'], 'Electrónico')
        cs = p['cs']
        out.append({'profile_id': p['pid'], 'nombre': base.get('nombre'), 'genero': base.get('genero'), 'fecha_nacimiento': base.get('fecha_nacimiento'),
                    'club': base.get('club'), 'provincia': base.get('provincia'), 'estilo': p['ev'], 'valor_original': cs,
                    'value': f'00:{cs // 6000:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}', 'id_tipo_piscina': p['pool'],
                    'date': datetime.strptime(p['fecha'], '%Y-%m-%d').strftime('%d/%m/%Y'), 'competition_name': comp, 'location': lugar,
                    'id_tipo_crono': crono, 'record_mundo': wr.get((base.get('genero'), p['ev'], p['pool'])), 'parcial': False, 'posta': p['relevo']})
    return out


if __name__ == '__main__':      # guarda en postas_base.json las de una carpeta que no estén ya en carreras/
    import sys
    ya = {_clave(p) for p in leer(os.path.join(os.path.dirname(AQUI), 'carreras'))}
    L = sorted((p for p in leer(sys.argv[1], base=BASE) if _clave(p) not in ya), key=lambda p: (p['fecha'], p['pid'], p['ev'], p['cs']))
    with open(BASE, 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(p, ensure_ascii=False) for p in L) + '\n]\n')
    print(f'{len(L)} primeras postas antiguas guardadas en {BASE}')
