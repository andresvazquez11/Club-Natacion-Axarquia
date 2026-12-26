#!/usr/bin/env python3
"""Verifica el texto narrado de «La historia del CNA» (historia_club_texto.json) contra los datos reales.

Uso: python3 pipeline/historia_club.py --dossier /tmp/historia_dossier.json
     python3 pipeline/verificar_historia.py /tmp/historia_dossier.json TEXTO_NUEVO.json [--modo libro|vivos] [--anterior TEXTO_PUBLICADO.json]
Sale con código 1 si hay algún aviso (el flujo de publicación no publica con avisos).

Comprueba: estructura; en modo «vivos» que no se tocó nada fuera de hoy/futuro/cierre; que cada tiempo («3:05,01») y cada número
(>20) del texto sale del dossier; que los nombres de nadadores existen (con su historial); que el capítulo de promesas avisa de que los
puestos son de temporadas pasadas; que no hay frases imposibles de probar («primera vez en la historia»)."""
import json, re, sys, unicodedata
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from verificar_analisis import cs_de, numeros

ORDEN = ['origen', 'crecimiento', 'records', 'leyendas', 'perduran', 'podios', 'hoy', 'futuro', 'cierre']
VIVOS = {'hoy', 'futuro', 'cierre'}
DISTANCIAS = {25, 50, 100, 150, 200, 250, 300, 350, 400, 500, 800, 1500}
PROHIBIDAS = [r'primera vez en la historia', r'mejor de la historia', r'nunca (?:antes )?(?:se )?ha(?:bía)? ', r'\bsiempre\b.{0,20}\brécord', r'\bgarantiza', r'\bseguro que (?:será|ganará)']
EMOJI = re.compile('[\U0001F300-\U0001FAFF\u2600-\u27BF]')


def sin_acentos(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').lower()


def tiempos_dossier(obj, out):
    if isinstance(obj, dict):
        for v in obj.values():
            tiempos_dossier(v, out)
    elif isinstance(obj, list):
        for v in obj:
            tiempos_dossier(v, out)
    elif isinstance(obj, str):
        for m in re.findall(r'\d+:\d\d,\d\d|\d+,\d\d', obj):
            out.add(cs_de(m))
    elif isinstance(obj, int) and not isinstance(obj, bool) and obj > 100:
        out.add(abs(obj))      # centésimas (cs) tal como guarda el dossier


def textos(t):
    """(clave, texto) de todo lo que se lee."""
    yield 'titulo', t.get('titulo', ''); yield 'subtitulo', t.get('subtitulo', ''); yield 'intro', t.get('intro', '')
    for c in t.get('capitulos', []):
        yield f"{c.get('id')}/titulo", c.get('titulo', '')
        for i, p in enumerate(c.get('parrafos', [])):
            yield f"{c.get('id')}/p{i + 1}", p


def nombres_conocidos():
    import dossier_historia as D
    dd, H = D.cargar()
    nom = {}
    for h in H.values():
        for r in h['det']['nad']:
            nom[r[0]] = r[1]
    for s in dd['swimmers']:
        nom[s['id']] = s['n']
    return [set(sin_acentos(n).split()) for n in nom.values()]


def revisar(dos, t, modo, anterior=None):
    av = []
    # 1) estructura
    for k in ('titulo', 'subtitulo', 'intro', 'capitulos'):
        if not t.get(k):
            av.append(f'falta «{k}»')
    ids = [c.get('id') for c in t.get('capitulos', [])]
    if ids != ORDEN:
        av.append(f'capítulos distintos de lo esperado: {ids}')
    for c in t.get('capitulos', []):
        pal = sum(len(p.split()) for p in c.get('parrafos', []))
        if not c.get('emoji') or not c.get('titulo') or not (1 <= len(c.get('parrafos', [])) <= 4) or not (40 <= pal <= 520):
            av.append(f"capítulo «{c.get('id')}» mal formado (emoji/título/párrafos 1-4/40-520 palabras; tiene {pal})")
    # 2) modo «vivos»: nada fuera de hoy/futuro/cierre
    if modo == 'vivos' and anterior:
        for k in ('titulo', 'subtitulo', 'intro'):
            if t.get(k) != anterior.get(k):
                av.append(f'en modo vivos no se puede cambiar «{k}»')
        ant = {c['id']: c for c in anterior.get('capitulos', [])}
        for c in t.get('capitulos', []):
            if c.get('id') not in VIVOS and c != ant.get(c.get('id')):
                av.append(f"en modo vivos no se puede cambiar el capítulo «{c.get('id')}»")
    # 3) cifras
    I, T = set(), set()
    numeros(dos, I); tiempos_dossier(dos, T)
    conocidos = nombres_conocidos()
    palabras_nombre = set().union(*conocidos)
    for clave, txt in textos(t):
        for m in re.finditer(r'\d+:\d\d,\d\d|\d+,\d\d(?!\d)', txt):
            c = cs_de(m.group(0))
            if c not in T:
                av.append(f'{clave}: tiempo no encontrado en los datos: {m.group(0)}')
        limpio = re.sub(r'\d+:\d\d,\d\d|\d+,\d+|\b\d\d-\d\d\b', ' ', txt)
        for m in re.finditer(r'(?<![\d,:])(\d{1,6}(?:\.\d{3})*)(?![\d,:])', limpio):
            n = int(m.group(1).replace('.', ''))
            if re.search(r'\bunos $', limpio[:m.start()]) and n == round((dos.get('datos') or {}).get('nadadores_total') or 0, -1):
                continue      # «unos 380 nadadores distintos»: el total del club, redondeado
            if n > 20 and n not in I and n not in DISTANCIAS and not (2012 <= n <= 2030):
                av.append(f'{clave}: número no encontrado en los datos: {m.group(1)}')
        if EMOJI.search(txt):
            av.append(f'{clave}: emojis dentro del texto (solo van en la cabecera del capítulo)')
        for pat in PROHIBIDAS:
            if re.search(pat, txt, re.I):
                av.append(f'{clave}: frase que no se puede probar con los datos («{pat}»)')
        # 4) nombres: secuencias de 2+ palabras con mayúscula inicial, con alguna palabra de nombre/apellido de nadador
        for m in re.finditer(r'(?:[A-ZÁÉÍÓÚÑ][\wáéíóúñü]+ (?:(?:de|del|la|las|los) )?){1,3}[A-ZÁÉÍÓÚÑ][\wáéíóúñü]+', txt):
            pals = [w for w in sin_acentos(m.group(0)).split() if w not in ('de', 'del', 'la', 'las', 'los', 'y')]
            if sum(1 for w in pals if w in palabras_nombre) >= 2 and not any(set(pals) <= k for k in conocidos):
                av.append(f'{clave}: nombre que no coincide con ningún nadador: «{m.group(0)}»')
    # 4b) «récord» = récord INTERNO del club, no territorial: el texto debe dejarlo claro
    if not re.search(r'internos? del club|internas? del CNA|internos del CNA', t.get('intro', ''), re.I):
        av.append('intro: debe aclarar que «récord» es un récord interno del club (mejor marca histórica del CNA), no de Andalucía ni de España')
    rec = next((c for c in t.get('capitulos', []) if c.get('id') == 'records'), None)
    if rec and not re.search(r'internas?|internos?|no (?:son )?r[ée]cords? (?:territorial|oficial)', ' '.join(rec.get('parrafos', [])), re.I):
        av.append('records: debe repetir que son récords internos del club, no territoriales')
    # 5) promesas: aviso de que son puestos pasados
    fut = next((c for c in t.get('capitulos', []) if c.get('id') == 'futuro'), None)
    if fut and not re.search(r'temporadas pasadas|temporadas anteriores', ' '.join(fut.get('parrafos', [])), re.I):
        av.append('futuro: debe avisar de que los puestos son de temporadas pasadas')
    return sorted(set(av))


def main():
    a = sys.argv[1:]
    dos = json.load(open(a[0], encoding='utf-8'))
    t = json.load(open(a[1], encoding='utf-8'))
    modo = a[a.index('--modo') + 1] if '--modo' in a else 'libro'
    ant = json.load(open(a[a.index('--anterior') + 1], encoding='utf-8')) if '--anterior' in a else None
    av = revisar(dos, t, modo, ant)
    for x in av:
        print('-', x)
    print(f'{len(av)} aviso(s)' if av else 'Sin avisos')
    sys.exit(1 if av else 0)


if __name__ == '__main__':
    main()
