"""Comprueba que las cifras de los textos de analisis.json salen del dossier (dossier_analisis.py).

Cada tiempo («3:12,39», «43,91») y cada diferencia en segundos («13,44») de un texto de nadador debe ser, o un tiempo que está en SU dossier,
o la diferencia entre dos tiempos de su dossier, o un ritmo/diferencia ya calculados. Los números enteros (puestos, nº de pruebas…) deben aparecer en su
dossier o ser muy pequeños. Avisa de lo que no encuentra: así se detectan frases inventadas o mal copiadas.

Uso: python pipeline/verificar_analisis.py DOSSIER.json ANALISIS.json ID_COMPETICION   → imprime los avisos; sale con código 1 si hay alguno"""
import json, re, sys


def cs_de(t):
    m = re.fullmatch(r'(?:(\d+):)?(\d+)[.,](\d\d)', str(t))
    return (int(m.group(1) or 0) * 6000 + int(m.group(2)) * 100 + int(m.group(3))) if m else None


def numeros(obj, out):
    if isinstance(obj, dict):
        for v in obj.values():
            numeros(v, out)
    elif isinstance(obj, list):
        for v in obj:
            numeros(v, out)
    elif isinstance(obj, bool):
        pass
    elif isinstance(obj, (int, float)):
        out.add(int(round(obj)))
    elif isinstance(obj, str):
        for m in re.findall(r'\d+', obj):
            out.add(int(m))


def tiempos(obj, out):
    if isinstance(obj, dict):
        for v in obj.values():
            tiempos(v, out)
    elif isinstance(obj, list):
        for v in obj:
            tiempos(v, out)
    elif isinstance(obj, str):
        c = cs_de(obj)
        if c is not None:
            out.add(c)
    elif isinstance(obj, int) and not isinstance(obj, bool):
        out.add(abs(obj))        # centésimas ya calculadas (dif_cs, ritmo, parciales…)


DISTANCIAS = {25, 50, 100, 150, 200, 250, 300, 350, 400, 500, 800, 1500}      # «a 50 m», «el 200 libre»…: no son cifras de la carrera


def revisar(txt, dos, general=False):
    avisos = []
    T, I = set(), set()
    tiempos(dos, T); numeros(dos, I)
    base = sorted(T)
    dif = set()
    for i, a in enumerate(base):
        for b in base[i + 1:]:
            dif.add(b - a)
    permitidos = T | dif
    redondos = {round(x / 100, 1) for x in permitidos}      # «a 4,5 s del podio» cuando el dato es 4,46
    for m in re.finditer(r'(\d+:\d\d,\d\d|\d+,\d+)', txt):
        s = m.group(1)
        c = cs_de(s) if ',' in s and re.fullmatch(r'(\d+:)?\d+,\d\d', s) else None
        if c is None:
            try:
                c = round(float(s.replace(',', '.')) * 100)
            except ValueError:
                continue
        un_decimal = re.fullmatch(r'\d+,\d', s) is not None
        if not general and c not in permitidos and not (un_decimal and round(c / 100, 1) in redondos):
            avisos.append(f'cifra no encontrada: {s}')
    # «casi 45 s», «más de 20 s»: entero de segundos que redondea alguna diferencia real (±1 s)
    segundos = set()
    for m in re.finditer(r'(?<![\d,:])(\d{1,3}) s\b', txt):
        n = int(m.group(1)); segundos.add(n)
        if not general and not any(abs(abs(x) / 100 - n) <= 1.0 for x in dif | T):
            avisos.append(f'segundos no encontrados: {n} s')
    for m in re.finditer(r'(?<![\d,:])(\d{1,5})(?![\d,:])', re.sub(r'\d+:\d\d,\d\d|\d+,\d+|\b\d\d-\d\d\b', ' ', txt)):      # fuera: tiempos, decimales y temporadas («22-23»)
        n = int(m.group(1))
        if n > 20 and n not in I and n not in DISTANCIAS and n not in segundos and n not in (2020, 2021, 2022, 2023, 2024, 2025, 2026) and not general:
            avisos.append(f'número no encontrado: {n}')
    return avisos


MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']


def revisar_inicio(txt, dos):
    """«empezó / lleva desde / es nuevo»: debe coincidir con su primera competición (con TODOS sus códigos RFEN unidos). Si no, es el fallo de los nadadores con dos códigos."""
    pc = (dos.get('perfil') or {}).get('primera_competicion')
    av = []
    mes = '(' + '|'.join(MESES) + r') de (20\d\d)'
    for m in list(re.finditer(r'empez\w+ (?:a competir )?(?:en|desde) ' + mes, txt)) + list(re.finditer(r'(?:lleva\w*|compitiendo)[^.,]{0,25}desde ' + mes, txt)):
        if pc and (MESES[int(pc[5:7]) - 1], pc[:4]) != (m.group(1), m.group(2)):
            av.append(f'inicio «{m.group(1)} de {m.group(2)}» no coincide con su primera competición ({pc}); ¿otro código RFEN?')
    if re.search(r'\b(nuev[ao] en el club|acaba de llegar)\b', txt) and dos.get('perfil', {}).get('otros_codigos_rfen'):
        av.append('dice que es nuevo pero tiene otros códigos RFEN')
    return av


def main():
    dos = json.load(open(sys.argv[1], encoding='utf-8'))
    ana = json.load(open(sys.argv[2], encoding='utf-8'))[sys.argv[3]]
    malo = 0
    por_id = {n['id']: n for n in dos['nadadores']}
    faltan = set(por_id) - set(ana['nadadores']); sobran = set(ana['nadadores']) - set(por_id)
    if faltan or sobran:
        print('FALTAN textos de:', sorted(faltan), '· SOBRAN:', sorted(sobran)); malo = 1
    for pid, txt in ana['nadadores'].items():
        if pid not in por_id:
            continue
        av = revisar(txt, por_id[pid]) + revisar_inicio(txt, por_id[pid])
        if av:
            malo = 1
            print(f"- {por_id[pid]['nombre']}: " + '; '.join(sorted(set(av))))
    print('(club) revisar a mano:', ', '.join(sorted(set(re.findall(r'\d+(?:[.,]\d+)?', ana.get('club', ''))))))
    sys.exit(malo)


if __name__ == '__main__':
    main()
