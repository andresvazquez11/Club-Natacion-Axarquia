"""Directo de la Federación Andaluza de Natación (FAN) → directo.json (lo lee la web, sección «Directo»).

1. Calendario: las páginas de eventos de la FAN (campeonatos de Andalucía y Delegación de Málaga) dicen qué
   competiciones hay, sus fechas, sus documentos (series, horario, resultados en PDF) y su «web campeonato».
2. Resultados: cada «web campeonato» es la página que publica SPLASH Meet Manager durante la competición; junto a ella
   está results.lxf (formato Lenex: XML comprimido) con las pruebas, series, calles, tiempos y puestos. Se va
   actualizando mientras se nada.
3. Se marca a los nadadores del C.N. Axarquía (nombre + año de nacimiento → su licencia en la web).

Se ejecuta desde .github/workflows/directo-fan.yml: el calendario cada día y los resultados cada pocos minutos los días
de competición. Solo se reescribe directo.json si algo cambió (para no publicar la web sin motivo).
Uso: python pipeline/fan_directo.py [--salida directo.json] [--nadadores cronometro/nadadores.json]
"""
import argparse, copy, html, io, json, os, re, sys, time, unicodedata, urllib.request, zipfile
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from urllib.parse import quote
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sitio import url_sitio      # dirección de la web (sitio.json)

FAN = 'https://www.fan.es'
CALENDARIOS = [   # (ruta, categoría de JEvents, ámbito)
    ('/index.php/natacion/ctos-andalucia', 66, 'Andalucía'),
    ('/index.php/natacion/eventos-provinciales/calendario-malaga', 77, 'Málaga'),
    # Liga Alevín «Zona oriental» (la jornada zonal se nada en Granada): solo esas, no todo el calendario de la delegación de Granada
    ('/index.php/natacion/eventos-provinciales/calendario-granada', 70, 'Zonal', r'liga alev[ií]n|zonal'),
]
CLUB = 'AXARQ'          # así aparece el club en las inscripciones («C.N. Axarquia»)
ANTES, DESPUES = 10, 60  # días: competiciones de los últimos 10 días y de los próximos 60
CALENDARIO = 330         # días: el calendario de casi toda la temporada. Las competiciones a más de DESPUES días solo se listan:
                         # su web y documentos se leen una vez y se reutilizan (no se vuelven a pedir en cada vuelta)
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8', 'Accept-Language': 'es-ES,es;q=0.9'}
MESES = {m: i + 1 for i, m in enumerate(['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
                                         'septiembre', 'octubre', 'noviembre', 'diciembre'])}
ESTILO = {'FREE': 'Libre', 'BACK': 'Espalda', 'BREAST': 'Braza', 'FLY': 'Mariposa', 'MEDLEY': 'Estilos'}

_galleta = ''


def obtener(url, binario=False, intentos=3):
    """Descarga una página. La web de la FAN pide una galleta que pone con JavaScript y recarga a los 3 s: se imita."""
    global _galleta
    ultimo = None
    for _ in range(intentos + 1):
        h = dict(UA)
        if _galleta and 'fan.es' in url:
            h['Cookie'] = _galleta
        try:
            datos = urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=(12 if 'www.fan.es' in url or '//fan.es' in url else 30)).read()      # fan.es (calendario) a veces se cuelga: no hay que esperarle 30 s × 4
        except Exception as e:      # red caída o servidor lento: se reintenta
            ultimo = e
            time.sleep(2)
            continue
        txt = datos[:4000].decode('utf-8', 'replace') if binario else datos.decode('utf-8', 'replace')
        m = re.search(r"document\.cookie\s*=\s*'([^';]+)", txt)
        if m and len(datos) < 4000:
            _galleta = m.group(1)
            time.sleep(3.2)
            continue
        return datos if binario else txt
    raise RuntimeError(f'No se pudo descargar {url}: {ultimo}')


def fecha_es(txt):
    """'Sábado, 24 Octubre 2026' → date (la primera fecha del texto) o None"""
    m = re.search(r'(\d{1,2})\s+([A-Za-zé]+)\s+(\d{4})', txt or '')
    if not m or m.group(2).lower() not in MESES:
        return None
    return date(int(m.group(3)), MESES[m.group(2).lower()], int(m.group(1)))


def eventos_calendario(html_txt, cat, ambito):
    """Lista anual de JEvents → [{id, titulo, desde, hasta, url, ambito}]"""
    out = []
    for li in re.findall(r"<li class='ev_td_li'[^>]*>(.*?)</li>", html_txt, re.S):
        a = re.search(r'href="([^"]*eventodetalle/(\d+)/\d+/[^"]*)"[^>]*>\s*([^<]+)<', li)
        if not a:
            continue
        txt = re.sub(r'<[^>]+>', ' ', li.split('<a', 1)[0])
        fechas = [fecha_es(x) for x in re.split(r'\s-\s', txt)]
        fechas = [f for f in fechas if f]
        if not fechas:
            continue
        out.append({'id': int(a.group(2)), 'titulo': html.unescape(a.group(3)).strip().rstrip('.'), 'ambito': ambito,
                    'desde': fechas[0].isoformat(), 'hasta': fechas[-1].isoformat(), 'url': FAN + a.group(1)})
    return out


def carpeta_web(w):
    """Enlace a una web de resultados → su carpeta, terminada en «/» (si enlaza a un archivo, la carpeta de ese archivo)"""
    return w if w.endswith('/') else w.rsplit('/', 1)[0] + '/' if w.rsplit('/', 1)[-1].count('.') else w + '/'


def etiqueta_web(w):
    """…/1_LIGA_PBA/FAN_1/ → «FAN 1»; …/IMPULSO/ → «Impulso» (nombre del grupo cuando una jornada tiene varias webs)"""
    f = w.rstrip('/').rsplit('/', 1)[-1].replace('_', ' ').strip()
    return f if any(ch.isdigit() for ch in f) else f.title()


def _texto(html_txt):
    t = re.sub(r'<(script|style)\b.*?</\1>', ' ', html_txt or '', flags=re.S | re.I)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t)))


def datos_evento(html_txt):
    """Página de un evento de la FAN → lo que dice de DÓNDE y CUÁNDO: {lugar: «Cádiz», instalacion: «Complejo Deportivo Ciudad de Cádiz»,
    inicio/fin: «2026-12-10T08:00»/«2026-12-13T18:00» (sin hora si la ficha no la trae)}. Cada dato sale vacío si la ficha no lo tiene.
    La ficha dice «… Instrucciones técnicas. Oferta hotelera: Complejo Deportivo Ciudad de Cádiz. Localización Cádiz. Próximos eventos …»."""
    t = _texto(html_txt)
    out = {'lugar': '', 'instalacion': '', 'inicio': '', 'fin': ''}
    m = re.search(r'Localizaci[oó]n\s*:?\s*(.+?)(?=\s*\.?\s*(?:Pr[oó]ximos eventos|Contacto|Responsable|Accesos|Delegaci[oó]n|Hora|Fecha|Descripci[oó]n|Categor[ií]a|Enlace|Documentos?)\b|$)', t)
    if m:
        l = m.group(1).strip().rstrip('.').strip()
        if 3 <= len(l) <= 120 and 'Contacto' not in l:
            out['lugar'] = l
            antes = t[:m.start()].rstrip()
            k = antes.rfind('poder verlo.')               # lo que hay entre el contacto y «Localización»: documentos, avisos y la instalación
            seg = antes[k + len('poder verlo.'):] if k >= 0 else antes[-160:]
            if ':' in seg:
                seg = seg.rsplit(':', 1)[1]                # (un aviso del tipo «Formulario … hasta el jueves a las 10:00 horas:» acaba en dos puntos)
            seg = re.sub(r'WEB CAMPEONATO(?: [A-ZÁÉÍÓÚ0-9_]+(?![a-záéíóúñ.]))*', ' ', seg)
            seg = re.sub(r'(?:\+?\d[\d ]{6,})\.?', ' ', seg)               # teléfonos de contacto
            seg = re.sub(r'\b(?:Series|Lista|Listado|Horario|Instrucciones|Oferta|Resultados|Clasificaci[oó]n|Hoja|Fichas?|Formulario)\b[^.]*\.', ' ', seg)
            seg = re.sub(r'\s+', ' ', seg).strip().rstrip('.').strip()
            if 4 <= len(seg) <= 100 and not re.search(r'Contacto|JavaScript|Accesos|\d{6,}', seg):
                out['instalacion'] = seg
    f = r'(\d{1,2})\s+([A-Za-zÁÉÍÓÚáéíóú]+)\s+(\d{4})(?:\s*-\s*(\d{1,2}:\d{2}))?'
    d = re.search(r'Desde\s+[A-Za-zÁÉÍÓÚáéíóúñ]+,?\s+' + f + r'\s+Hasta\s+[A-Za-zÁÉÍÓÚáéíóúñ]+,?\s+' + f, t)
    if d:
        def iso(dd, mm, yy, hh):
            mes = MESES.get(mm.lower())
            return f'{yy}-{mes:02d}-{int(dd):02d}' + (f'T{int(hh.split(":")[0]):02d}:{hh.split(":")[1]}' if hh else '') if mes else ''
        out['inicio'], out['fin'] = iso(*d.groups()[:4]), iso(*d.groups()[4:])
    return out


def lugar_evento(html_txt):
    """Página de un evento de la FAN → dónde se celebra («Torre del Mar (Vélez - Málaga)»), de la etiqueta «Localización» de su ficha; '' si no la hay."""
    return datos_evento(html_txt)['lugar']


def web_de_candresultados(url):
    """La FAN estrena (dic-2026) una «web campeonato» en candresultados.fanatacion.com que se pinta con JavaScript, pero los resultados siguen
    saliendo como PDF en fanatacion.es/resultados/…/ (StartList_N / ResultList_N). Su API dice esa carpeta («pdfsrc»): se devuelve, o None."""
    m = re.search(r'data-api="(https://candresultados\.fanatacion\.com/[^"]+)"', obtener(url))
    if not m:
        return None
    u = ((json.loads(obtener(html.unescape(m.group(1)))).get('pdfsrc')) or {}).get('url') or ''
    return carpeta_web(u) if re.match(r'https://(www\.)?fanatacion\.es/resultados/[A-Za-z0-9_\-/]+$', u.rstrip('/')) else None


def enlace_campeonato(html_txt):
    """Dirección del botón «WEB CAMPEONATO» de la página de un evento (sea del dominio que sea), o None.
    Sirve para avisar si la FAN enlaza una web que no sabemos leer (como pasó con candresultados.fanatacion.com)."""
    m = re.search(r'<a\s[^>]*href="([^"]+)"[^>]*>(?:\s|<[^>]+>)*WEB\s+CAMPEONATO', html_txt or '', re.I)
    return html.unescape(m.group(1)) if m else None


def documentos(html_txt):
    """Página de un evento → ([webs de resultados], [{t, url}] documentos: series, horario, resultados…).
    Una jornada puede tener varias webs (grupos: …/FAN_1/, …/FAN_2/, …/IMPULSO/): se devuelven todas, en orden."""
    webs = []
    for u in re.findall(r'href="(https?://(?:www\.)?fanatacion\.es/resultados/[^"]+)"', html_txt):
        u = carpeta_web(html.unescape(u))
        if u not in webs:
            webs.append(u)
    for u in re.findall(r'href="(https?://candresultados\.fanatacion\.com/[A-Za-z0-9_\-]+/?)"', html_txt):      # web nueva de la FAN (se pinta con JavaScript)
        try:
            w = web_de_candresultados(html.unescape(u))
        except Exception as e:
            print('Aviso: no se pudo leer la web nueva de la FAN', u, e, file=sys.stderr)
            continue
        if w and w not in webs:
            webs.append(w)
    docs = []
    for url, t in re.findall(r'href="([^"]*phocadownload[^"]*download=[^"]+)"[^>]*>\s*([^<]{2,80})<', html_txt):
        url = html.unescape(url)
        url = url if url.startswith('http') else FAN + (url if url.startswith('/') else '/' + url)
        if re.match(r'https://(www\.)?fan\.es/', url):        # solo enlaces de la propia federación
            docs.append({'t': html.unescape(t).strip().rstrip('.')[:80], 'url': url})
    return webs, docs


RE_CLASIF = re.compile(r'clasificaci|puntuaci|puntos|por clubes|de clubes', re.I)


def _num(t):
    t = t.strip()
    return float(t.replace('.', '').replace(',', '.')) if ',' in t else float(t)


def parsear_clasificacion(texto):
    """Texto de un PDF de clasificación por clubes de la FAN («C.N. AXARQUÍA 336,0 625,0 961,00») → filas
    [[puesto, club, total, [puntos de cada jornada…]]], de más a menos puntos. El total es el último número de la fila.
    Las líneas de cabecera (empiezan por cifra: «1ª JORNADA…») y las que no acaban en números se ignoran."""
    filas = []
    for l in (texto or '').splitlines():
        m = re.match(r'^\s*([^\d\s][^\d]*?[A-Za-zÁ-ú.])\s+((?:\d+(?:[.,]\d+)*\s+)*\d+(?:[.,]\d+)*)\s*$', l)
        if not m:
            continue
        try:
            nums = [_num(x) for x in m.group(2).split()]
        except ValueError:
            continue
        filas.append([m.group(1).strip(), nums[-1], nums[:-1]])
    filas.sort(key=lambda f: -f[1])
    return [[i + 1, f[0], f[1], f[2]] for i, f in enumerate(filas)]


def clasificacion_clubes(docs, previo=None):
    """La FAN publica en la página de cada competición un archivo con la clasificación por clubes (puntos totales).
    Se lee una sola vez (si ya se leyó ese mismo archivo, se reutiliza). → {t, url, filas} o None si no hay archivo.
    Si no se puede leer, queda solo el enlace (filas vacías) para que la web lo ofrezca."""
    cand = [d for d in docs or [] if RE_CLASIF.search(d.get('t', '')) and 'inscri' not in d['t'].lower()]
    if not cand:
        return None
    d = next((x for x in cand if 'definitiv' in x['t'].lower() or 'definitiv' in x['url'].lower()), cand[-1])
    if previo and previo.get('url') == d['url'] and (previo.get('filas') or previo.get('intentos', 0) >= 3):
        return previo
    out = {'t': d['t'], 'url': d['url'], 'filas': [], 'intentos': (previo or {}).get('intentos', 0) + 1 if previo and previo.get('url') == d['url'] else 1}
    try:
        from pypdf import PdfReader
        rd = PdfReader(io.BytesIO(obtener(d['url'], binario=True)))
        out['filas'] = parsear_clasificacion('\n'.join(p.extract_text() or '' for p in rd.pages))
        if len(out['filas']) < 2:
            out['filas'] = []
    except Exception as e:
        print('Aviso clasificación de clubes', d['url'], e, file=sys.stderr)
    return out


INICIO_TEMPORADA = date(2026, 9, 1)


def actualizar_clasif_clubes(hoy, arch, directo=None):
    """Clasificación por clubes de TODAS las competiciones ya terminadas de la temporada (directo.json solo guarda los últimos
    días): {id: {titulo, desde, hasta, ambito, t, url, filas}}. Cada competición se lee una vez; si la FAN aún no ha publicado el
    archivo se vuelve a mirar durante 3 semanas, y después se deja de mirar."""
    arch = dict(arch or {})
    vistos = set()
    for ruta, cat, ambito, *flt in CALENDARIOS:
        for anio in sorted({INICIO_TEMPORADA.year, hoy.year}):
            try:
                pag = obtener(f'{FAN}{ruta}/eventosanual/{anio}/{cat}')
            except Exception as e:
                print('Aviso calendario (clasificaciones)', ruta, anio, e, file=sys.stderr)
                continue
            for ev in eventos_calendario(pag, cat, ambito):
                if flt and not re.search(flt[0], ev['titulo'], re.I):
                    continue
                if ev['id'] in vistos or not (INICIO_TEMPORADA.isoformat() <= ev['desde'] <= hoy.isoformat()):
                    continue
                vistos.add(ev['id'])
                k, ant = str(ev['id']), arch.get(str(ev['id']))
                reciente = ev['hasta'] >= (hoy - timedelta(days=21)).isoformat()
                if ant and 'docs' in ant and 'instalacion' in ant and (ant.get('filas') or not reciente):      # (las entradas antiguas sin documentos se leen una vez más)
                    continue
                try:
                    pagina = obtener(ev['url'])
                    webs, docs = documentos(pagina)
                    en_directo = next((x for x in (directo or {}).get('competiciones', []) if x.get('id') == ev['id']), None) or {}
                    de = datos_evento(pagina)
                    lugar = de['lugar'] or (ant or {}).get('lugar') or en_directo.get('lugar') or (en_directo.get('lenex') or {}).get('lugar') or LUGARES.get(ev['id'], '')
                except Exception as e:
                    print('Aviso evento (clasificaciones)', ev['url'], e, file=sys.stderr)
                    continue
                cl = clasificacion_clubes(docs, ant if ant and ant.get('url') else None)
                base = {'titulo': ev['titulo'], 'desde': ev['desde'], 'hasta': ev['hasta'], 'ambito': ev['ambito'], 'lugar': lugar, 'instalacion': de['instalacion'] or (ant or {}).get('instalacion') or '', 'inicio': de['inicio'], 'fin': de['fin'], 'web': webs[0] if webs else None, 'docs': docs[:8]}   # con esto la web enseña la competición aunque ya no esté en directo.json
                if cl:
                    arch[k] = dict(base, **cl)
                elif k not in arch or reciente or 'docs' not in arch[k]:
                    arch[k] = dict(base, url=None, filas=[])
    return arch


def norm(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return ' '.join(re.sub(r'[^a-z ]', ' ', s).split())


def cs_de(t):
    """'00:01:05.32' → 6532 centésimas; vacío o 0 → None"""
    m = re.match(r'(\d+):(\d+):(\d+)\.(\d+)', t or '')
    if not m:
        return None
    h, mi, s = (int(x) for x in m.groups()[:3])
    v = ((h * 60 + mi) * 60 + s) * 100 + int(m.group(4)[:2].ljust(2, '0'))     # «.02» son 2 centésimas (no 20)
    return v or None


def postas(parc, total, dist):
    """Tiempo de cada relevista: parciales acumulados {distancia: cs} y tiempo final → [4 tiempos] (None si falta un parcial)"""
    fin = [parc.get(dist * i) for i in (1, 2, 3)] + [total]
    t = [b - a if a is not None and b else None for a, b in zip([0] + fin[:3], fin)]
    return [x if x is not None and x > 0 else None for x in t]   # un parcial mal publicado daría una posta negativa: se descarta


def tramos_de_posta(intermedios, total):
    """El ResultList da, por relevista, el tiempo de cada tramo menos el último y su tiempo total («33.55 35.98 37.90 2:24.02» → 4 tramos de 50 m):
    si no suman el total, el último tramo es lo que falta. None si no hay parciales (posta de un solo tramo) o no cuadran."""
    if not intermedios or not total or any(not x or x <= 0 for x in intermedios):
        return None
    if abs(sum(intermedios) - total) <= 5:      # trae todos los tramos (4x200: «33.55 35.98 37.90 36.59 2:24.02»)
        return intermedios if len(intermedios) > 1 else None
    ultimo = total - sum(intermedios)
    return intermedios + [ultimo] if ultimo > 0 else None


def tramos_de_equipo(parc, total, dist):
    """Parciales acumulados del equipo {distancia: cs} (results.lxf) → tramos de cada relevista: [[tramos de la posta 1], …] o None.
    dist = metros de cada posta; el paso es la distancia entre parciales (25 o 50 m)."""
    ks = sorted(parc)
    if not ks or not dist or not total:
        return None
    paso = min(b - a for a, b in zip([0] + ks, ks))
    if paso <= 0 or dist % paso or paso >= dist:
        return None
    acu = dict(parc); acu[dist * 4] = total
    n = dist // paso
    marcas = [paso * j for j in range(1, 4 * n + 1)]
    if any(m not in acu or acu[m] is None for m in marcas):
        return None
    cum = [0] + [acu[m] for m in marcas]
    laps = [b - a for a, b in zip(cum, cum[1:])]
    if any(x <= 0 for x in laps):
        return None
    return [laps[i * n:(i + 1) * n] for i in range(4)]


def rt_lenex(v):
    """reactiontime de Lenex («+78» = 0,78 s, en centésimas) → 78; None si no hay"""
    m = re.match(r'^([+-]?)(\d+)$', str(v or '').strip())
    return (-1 if m.group(1) == '-' else 1) * int(m.group(2)) if m else None


def leer_lenex(datos, nuestros):
    """results.lxf (zip con un .lef XML) → competición compacta para la web.
    nuestros: {(nombre normalizado, año): licencia RFEN} de los nadadores del club."""
    z = zipfile.ZipFile(io.BytesIO(datos))
    xml = z.read(z.namelist()[0])
    # Un Lenex nunca trae DOCTYPE ni entidades: si los trae, se rechaza (evita bombas XML / entidades externas)
    if re.search(rb'<!(DOCTYPE|ENTITY)', xml[:4000], re.I) or len(xml) > 60e6:
        raise ValueError('Lenex no válido')
    root = ET.fromstring(xml)
    meet = root.find('.//MEET')
    eventos, sesiones = {}, []
    for ses in root.iter('SESSION'):
        sesiones.append({'n': ses.get('number'), 'fecha': ses.get('date'), 'nombre': ses.get('name') or ''})
        for ev in ses.iter('EVENT'):
            st = ev.find('SWIMSTYLE')
            dist, rel = (st.get('distance'), int(st.get('relaycount') or 1)) if st is not None else ('?', 1)
            nombre = f"{rel}x{dist} {ESTILO.get(st.get('stroke'), st.get('stroke') or '')}" if rel > 1 else f"{dist} {ESTILO.get(st.get('stroke') if st is not None else '', '')}"
            heats = {h.get('heatid'): int(h.get('number') or 0) for h in ev.iter('HEAT')}
            cats = {}
            for ag in ev.iter('AGEGROUP'):
                lo, hi = ag.get('agemin'), ag.get('agemax')
                etiqueta = (f'{lo}-{hi} años' if lo != hi else f'{lo} años') if lo not in (None, '-1') else 'Absoluto'
                for rk in ag.iter('RANKING'):
                    lugar = int(rk.get('place') or 0)
                    cats[rk.get('resultid')] = (etiqueta, lugar if lugar > 0 else None)   # -1 = sin puesto (baja, descalificado…)
            eventos[ev.get('eventid')] = {'id': ev.get('eventid'), 'num': int(ev.get('number') or 0), 'nombre': nombre.strip(),
                                          'sexo': ev.get('gender') or '', 'hora': ev.get('daytime') or '', 'sesion': ses.get('number'),
                                          'fecha': ses.get('date'), 'estado': ev.get('status') or '', '_heats': heats, '_cats': cats,
                                          '_dist': int(dist) if str(dist).isdigit() else 0, 'filas': []}

    def fila(res, nombre, club, nac, licencia, rfen, atletas=None):
        ev = eventos.get(res.get('eventid'))
        if not ev:
            return
        cat, puesto = ev['_cats'].get(res.get('resultid'), ('', None))
        f = {'serie': ev['_heats'].get(res.get('heatid'), 0), 'calle': int(res.get('lane') or 0), 'n': nombre, 'club': club,
             'nac': nac, 't': cs_de(res.get('swimtime')), 'ins': cs_de(res.get('entrytime')), 'puesto': puesto, 'cat': cat,
             'estado': res.get('status') or '', 'rfen': rfen, 'rt': rt_lenex(res.get('reactiontime')),
             'parc': [cs_de(sp.get('swimtime')) for sp in res.iter('SPLIT')] or None}
        # relevos: los 4 relevistas en orden, con el tiempo de su posta (sale de los parciales)
        pos = sorted(res.iter('RELAYPOSITION'), key=lambda p: int(p.get('number') or 0))
        if pos and atletas is not None:
            parc = {int(sp.get('distance') or 0): cs_de(sp.get('swimtime')) for sp in res.iter('SPLIT')}
            tiempos = postas(parc, f['t'], ev['_dist']) if ev['_dist'] else [None] * 4
            tr = tramos_de_equipo(parc, f['t'], ev['_dist']) if ev['_dist'] else None
            f['rel'] = [dict(zip(('n', 'nac', 'rfen'), atletas.get(p.get('athleteid'), ('?', None, None))),
                             t=tiempos[i] if i < 4 else None, sp=tr[i] if tr and i < 4 and len(tr[i]) > 1 else None) for i, p in enumerate(pos)]
        ev['filas'].append(f)

    for club in root.iter('CLUB'):
        nombre_club = club.get('name') or ''
        es_nuestro = CLUB in nombre_club.upper()
        atletas = {}        # athleteid → (nombre, año, licencia): para poner nombre a los relevistas
        for a in club.iter('ATHLETE'):
            nombre = f"{a.get('firstname', '')} {a.get('lastname', '')}".strip()
            nac = int((a.get('birthdate') or '0')[:4] or 0) or None
            rfen = nuestros.get((norm(nombre), nac)) if es_nuestro else None
            if es_nuestro and not rfen:
                rfen = '?'        # del club pero no emparejado con la web
            atletas[a.get('athleteid')] = (nombre, nac, rfen)
            for res in a.iter('RESULT'):
                fila(res, nombre, nombre_club, nac, a.get('license'), rfen)
            for en in a.iter('ENTRY'):      # inscripciones (lista de salida antes de nadar)
                if not any(r.get('eventid') == en.get('eventid') for r in a.iter('RESULT')):
                    fila(en, nombre, nombre_club, nac, a.get('license'), rfen)
        for rl in club.iter('RELAY'):
            for res in rl.iter('RESULT'):
                fila(res, f"{nombre_club} (relevo)", nombre_club, None, None, 'club' if es_nuestro else None, atletas)

    pruebas = []
    for ev in sorted(eventos.values(), key=lambda e: (e['fecha'] or '', e['num'])):
        filas = sorted(ev.pop('filas'), key=lambda f: (f['serie'], f['calle']))
        ev.pop('_heats'); ev.pop('_cats'); ev.pop('_dist')
        if not filas:
            continue
        ev['filas'] = filas
        ev['nadadas'] = sum(1 for f in filas if f['t'] or f['estado'])
        pruebas.append(ev)
    return {'nombre': meet.get('name') if meet is not None else '', 'lugar': meet.get('city') if meet is not None else '',
            'piscina': {'SCM': '25 m', 'LCM': '50 m'}.get(meet.get('course') if meet is not None else '', ''),
            'sesiones': sesiones, 'pruebas': pruebas}


# ── Series en PDF (lista de salida de SPLASH), para cuando aún no hay web de la competición ──
# Cada prueba empieza con «Prueba 17 Fem., 50m Libre Benjamin 2017» y «24/10/2026 - 9:52 Lista de salida»; luego
# «Serie 2 de 3» y una línea por calle: «4 LASIERRA FERNANDEZ, Ana Lourdes 17 C.N. Axarquia 1:03.33 25m».
SEXO_PDF = {'fem': 'F', 'masc': 'M', 'mixto': 'X'}
RE_PRUEBA = re.compile(r'^Prueba (\d+),? (Fem|Masc|Mixto)\.?,? (\d+(?:\s*x\s*\d+)?)m ([A-Za-zÁÉÍÓÚáéíóúÑñ]+)(?:\s+(.+?))?\s*$', re.I)   # 5: categoría («Alevín»)
RE_HORA = re.compile(r'^(\d{2})/(\d{2})/(\d{4}) - (\d{1,2}):(\d{2})\b')
RE_SERIE = re.compile(r'^Serie (\d+) de (\d+)')
RE_FINAL = re.compile(r'^Final(?: [AB])?, (.+?)\s*$')      # en las listas de las finales: «Final, Infantil Fem.» / «Final A, Junior Masc.» (cada una es una serie)
RE_TIEMPO = r'(NT|\d{1,2}:\d{2}\.\d{2}|\d{1,2}\.\d{2})'
RE_NADADOR = re.compile(r'^(\d{1,2}) ([^,]+), (.+?) ?(\d{2}) (.+?) ' + RE_TIEMPO + r'(?: (\d+))?(?: (25m|50m))?\s*$')      # 7: puntos AQUA (opcionales), 8: piscina de la marca: «6:05.42 375 50m»
RE_EQUIPO = re.compile(r'^(\d{1,2}) (.+?) ' + RE_TIEMPO + r'(?: (\d+))?(?: (25m|50m))?\s*$')
# Cabecera de cada sesión y sus horas («1 - JUEVES -1ª SESION 10/12/2026», «Apertura Instalación - 09:45», «Final Entrega Bajas - 10:30»)
RE_SESION = re.compile(r'^(\d+) - (?:([^\W\d_]+)\s*-?\s*)?(\d+)ª\s*SESI[OÓ]N\s+(\d{2})/(\d{2})/(\d{4})', re.I)      # el día de la semana es opcional («1 - 1ª SESIÓN 19/12/2026»)
RE_PREP2 = re.compile(r'^(\d{1,2}:\d{2})\s+(Apertura instalaci[oó]n|Calentamiento Grupo \d|Final Calentamiento)\s*$', re.I)      # variante: la hora va delante
DIAS_ES = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado', 'Domingo']
RE_PREP = re.compile(r'^(Apertura Instalaci[oó]n|Inicio Calentamiento|Inicio Calentamiento Espec[ií]fico|Final Entrega Bajas[^-]*|Final Calentamiento)\s+-\s+(\d{1,2}:\d{2})\s*$', re.I)
PREP_CLAVE = {'apertura': 'apertura', 'inicio calentamiento': 'calentamiento', 'inicio calentamiento especifico': 'especifico', 'final entrega bajas': 'bajas', 'final calentamiento': 'finCalentamiento'}


def rt_texto(t):
    """'+0,78' → 78 (centésimas de segundo, con signo); None si no hay"""
    m = re.match(r'^([+-])(\d)[.,](\d{2})$', t or '')
    return (-1 if m.group(1) == '-' else 1) * (int(m.group(2)) * 100 + int(m.group(3))) if m else None


def cs_texto(t):
    """'1:03.33' → 6333; '49.88' → 4988; 'NT' → None"""
    m = re.match(r'(?:(\d+):)?(\d+)\.(\d{2})$', t or '')
    return (int(m.group(1) or 0) * 60 + int(m.group(2))) * 100 + int(m.group(3)) if m else None


def extras_inscripcion(pts, piscina):
    """Lo que el PDF de series añade tras la marca de inscripción («1:21.81 220 50m»): puntos AQUA de esa marca (pts) y piscina en que se hizo (pi: 25 o 50)."""
    return {**({'pts': int(pts)} if pts and int(pts) > 0 else {}), **({'pi': int(piscina[:2])} if piscina else {})}


def conservar_extras_inscripcion(filas, previas):
    """Los puntos AQUA (pts) y la piscina (pi) de la marca de inscripción solo vienen en el PDF de series; las filas que reconstruye la API de la FAN
    al llegar los tiempos no los traen: se copian de la versión anterior del mismo nadador (misma marca de inscripción)."""
    ant = {(norm(g['n']), g.get('nac')): g for g in previas or [] if g.get('n')}
    for f in filas:
        g = ant.get((norm(f['n']), f.get('nac')))
        if g and f.get('ins') == g.get('ins'):
            for k in ('pts', 'pi'):
                if g.get(k) and not f.get(k):
                    f[k] = g[k]


def leer_series_texto(texto, grupo, nuestros, sesiones=None):
    """Texto de un PDF de series → [pruebas] con la misma forma que leer_lenex (sin tiempos todavía).
    Si el PDF trae sesiones («1 - JUEVES -1ª SESION»), cada prueba lleva su nombre y, en «sesiones» (lista opcional), sus horas de
    apertura, calentamiento y entrega de bajas. Una misma prueba puede salir dos veces (Prelim y Final): son pruebas distintas."""
    pruebas, actual, serie, ses, nfinal, grupo_final = {}, None, 0, None, 0, ''
    for linea in (l.strip() for l in texto.splitlines()):
        m = RE_SESION.match(linea)
        if m:
            fecha = f'{m.group(6)}-{m.group(5)}-{m.group(4)}'
            dia = (m.group(2) or DIAS_ES[date.fromisoformat(fecha).weekday()]).capitalize()      # sin día escrito en el PDF, el de la fecha
            ses = {'nombre': f'{dia} · {m.group(3)}ª sesión', 'fecha': fecha}
            if sesiones is not None:
                sesiones.append(ses)
            actual, serie = None, 0
            continue
        m = RE_PREP.match(linea)
        if m and ses is not None:
            k = re.sub(r'\s+', ' ', m.group(1).lower().replace('ó', 'o').replace('í', 'i')).strip()
            k = 'final entrega bajas' if k.startswith('final entrega bajas') else k.replace('instalacion', '').strip()
            ses[PREP_CLAVE.get(k, k)] = f'{int(m.group(2).split(":")[0]):02d}:{m.group(2).split(":")[1]}'
            continue
        m = RE_PREP2.match(linea)
        if m and ses is not None:
            k = m.group(2).lower().replace('ó', 'o')
            clave = 'apertura' if k.startswith('apertura') else 'finCalentamiento' if k.startswith('final') else 'calentamiento'
            hora = f"{int(m.group(1).split(':')[0]):02d}:{m.group(1).split(':')[1]}"
            if clave != 'calentamiento' or clave not in ses:      # varios grupos de calentamiento: vale el primero
                ses[clave] = hora
            continue
        m = RE_PRUEBA.match(linea)
        if m:
            num = int(m.group(1))
            if actual is not None and actual['num'] == num and re.match(r'^Prueba \d+,', linea):      # cabecera que SPLASH repite en cada página
                continue
            estilo = m.group(4).capitalize()
            dist = re.sub(r'\s*x\s*', 'x', m.group(3).lower())
            nombre = f'{dist} {estilo}'
            actual = {'id': f'{grupo}-{num}', 'num': num, 'nombre': nombre, 'sexo': SEXO_PDF.get(m.group(2).lower(), ''),
                      'hora': '', 'fecha': '', 'sesion': ses['nombre'] if ses else grupo, 'estado': '', 'filas': [], 'categoria': (m.group(5) or '').strip()}
            serie, nfinal, grupo_final = 0, 0, ''
            nueva = True
            continue
        if actual is None:
            continue
        m = RE_HORA.match(linea)
        if m:
            actual['fecha'], actual['hora'] = f'{m.group(3)}-{m.group(2)}-{m.group(1)}', f'{int(m.group(4)):02d}:{m.group(5)}'
            r = re.search(r'Lista de salida\s+(\w+)', linea)
            ronda = r.group(1) if r else ''
            if ronda.lower().startswith('final'):
                actual['categoria'] = f"{actual['categoria']} · Final".strip(' ·')
                actual['id'] += '-F'
            if nueva:      # la prueba se da de alta al conocer su hora y ronda (Prelim y Final del mismo número son dos pruebas)
                actual = pruebas.setdefault((actual['num'], ronda.lower()[:5], actual['fecha']), actual)
                nueva = False
            continue
        m = RE_SERIE.match(linea)
        if m:
            serie = int(m.group(1))
            continue
        m = RE_FINAL.match(linea)
        if m and 'final' in actual['categoria'].lower():      # una final por categoría: cada bloque es una serie
            nfinal += 1
            serie, grupo_final = nfinal, m.group(1)
            continue
        if not serie:
            continue
        m = RE_NADADOR.match(linea)
        if m and 'x' not in actual['nombre']:
            nombre = f'{m.group(3).strip()} {m.group(2).strip().title()}'
            nac = 2000 + int(m.group(4)) if int(m.group(4)) < 50 else 1900 + int(m.group(4))
            club = m.group(5).strip()
            rfen = (nuestros.get((norm(nombre), nac)) or '?') if CLUB in club.upper() else None
            actual['filas'].append({'serie': serie, 'calle': int(m.group(1)), 'n': nombre, 'club': club, 'nac': nac, 't': None,
                                    'ins': cs_texto(m.group(6)), 'puesto': None, 'cat': grupo_final, 'estado': '', 'rfen': rfen, 'parc': None,
                                    **extras_inscripcion(m.group(7), m.group(8))})
            continue
        m = RE_EQUIPO.match(linea)
        if m and 'x' in actual['nombre']:      # relevos: una línea por equipo
            club = m.group(2).strip()
            dup = re.match(r'^(.+?) \d+ \1$', club)      # «C.N. Mijas 10 C.N. Mijas» → «C.N. Mijas»
            club = dup.group(1) if dup else club
            actual['filas'].append({'serie': serie, 'calle': int(m.group(1)), 'n': f'{club} (relevo)', 'club': club, 'nac': None, 't': None,
                                    'ins': cs_texto(m.group(3)), 'puesto': None, 'cat': '', 'estado': '', 'rfen': 'club' if CLUB in club.upper() else None, 'parc': None,
                                    **extras_inscripcion(m.group(4), m.group(5))})
    for p in pruebas.values():
        p['filas'].sort(key=lambda f: (f['serie'], f['calle']))
        p['nadadas'] = 0
    return [p for p in pruebas.values() if p['filas']]


VERSION_SERIES = 2      # sube cuando el lector de series guarda datos nuevos (2: puntos AQUA y piscina de la inscripción): fuerza una relectura aunque el PDF no cambie


def leer_series_pdf(docs, nuestros, previo=None, ahora=None):
    """Documentos «Series…» de una competición (PDF) → lenex de series, o None si no hay o no se pueden leer.
    «previo»: lo leído la vez anterior; si es del mismo documento y reciente (< 3 h) se reutiliza, para no bajar un PDF de varios MB en cada vuelta."""
    urls = [d['url'] for d in docs if re.match(r'series', d.get('t', ''), re.I)]
    ahora = ahora or datetime.now(timezone.utc)
    if previo and previo.get('origen') == 'pdf' and previo.get('urls') == urls and previo.get('leido') and previo.get('v') == VERSION_SERIES:
        try:
            if ahora - datetime.fromisoformat(previo['leido']) < timedelta(hours=3):
                return previo
        except ValueError:
            pass
    try:
        from pypdf import PdfReader
    except ImportError:
        print('Aviso: falta pypdf para leer las series en PDF', file=sys.stderr)
        return None
    pruebas, lugar_pdf, sesiones = [], '', []
    for d in docs:
        if not re.match(r'series', d.get('t', ''), re.I):
            continue
        try:
            pdf = PdfReader(io.BytesIO(obtener(d['url'], binario=True)))
            texto = '\n'.join(pag.extract_text() or '' for pag in pdf.pages)
        except Exception as e:
            print('Aviso: no se pudo leer', d.get('t'), e, file=sys.stderr)
            continue
        grupo = re.sub(r'^series\.?\s*', '', d['t'], flags=re.I).strip() or 'Series'
        pruebas += leer_series_texto(texto, grupo, nuestros, sesiones)
        if not lugar_pdf:
            m = re.search(r'^\s*([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ .\-]{2,40}),\s*\d{1,2}/\d{1,2}/\d{4}\s*$', texto, re.M)   # «TORRE DEL MAR, 28/11/2026»
            lugar_pdf = m.group(1).strip() if m else ''
    if not pruebas:
        return None
    pruebas.sort(key=lambda p: (p['fecha'], p['hora'], p['num']))
    return {'nombre': '', 'lugar': lugar_pdf, 'piscina': '', 'sesiones': sesiones, 'pruebas': pruebas, 'origen': 'pdf', 'urls': urls, 'v': VERSION_SERIES, 'leido': ahora.isoformat(timespec='seconds')}


# ── Web de la competición sin results.lxf: SPLASH publica un PDF por prueba ──
# La página (index) enlaza «StartList_N.pdf» (lista de salida) y, cuando la prueba ya se ha nadado, «ResultList_N.pdf»:
#   «Prueba 16 Masc., 200m Estilos Alevín» · «24/10/2026 - 9:49 Resultados» · «1. CAPELLI, Thomas 14 C.N. Axarquia 2:43.87 19,00 -»
#   y debajo los parciales «50m: 34.38 34.38 100m: 1:16.95 42.57 …» (acumulado y del tramo).
RE_RT = r'(?:\s*([+-]\d[.,]\d{2}))?'      # tiempo de reacción: «+0,78» (pegado al club o con espacio; no siempre está)
RE_RES = re.compile(r'^(?:(\d+)\. )?([^,]+), (.+?)\s?(\d{2}) (.+?)' + RE_RT + ' ' + RE_TIEMPO + r'(?: [\d.,]+)?(?: .*)?$')
# Resultados provisionales (la prueba aún se está nadando): sin número de puesto («BHULLER GUTIERREZ, Lana Kaur 18 C.N.Cerrado Calderon 19.04 - -»)
# y los que no han nadado con el estado delante («Baja SANCHEZ PELAEZ, Vera 18 C.N. Axarquia - -», «WDR PIÑAR LOPEZ, Silvia 18 C.N. Mijas - -»)
RE_SIN_PRE = re.compile(r'^(WDR|BAJA|DSQ|DNS|DNF|NP|Desc\w*)\s+([^,\d][^,]*), (.+?)\s?(\d{2}) (.+?)\s+-', re.I)
RE_RES_EQ = re.compile(r'^(\d+)\. (.+?)' + RE_RT + ' ' + RE_TIEMPO + r'(?: [\d.,]+)?(?: .*)?$')
RE_SIN = re.compile(r'^(?:\d+\.\s*)?([^,\d][^,]*), (.+?)\s?(\d{2}) (.+?) (DSQ|DNS|DNF|BAJA|Baja|NP|Desc\w*|Desca\w*)\b', re.I)
# Relevistas, dos por línea bajo su equipo, con el parcial de 50 m (si la posta es más larga) y el tiempo de su posta:
#   «DIAZ GUERRA, Javier 10 31.02 1:05.01 RAMIREZ PORRAS, Carlos 09 28.81 1:03.16» (a veces el año va pegado: «Samuel10»).
# SPLASH los pone por columnas: la 1.ª línea trae las postas 1 y 3; la 2.ª, la 2 y la 4.
RE_RELEVISTA = re.compile(r'([^,\d]+?), ([^,\d]+?) ?(\d{2})((?: (?:\d{1,2}:\d{2}\.\d{2}|\d{1,2}\.\d{2}))+)')
RE_PARC = re.compile(r'(\d+)m: ' + RE_TIEMPO)
ESTADO_TXT = {'dsq': 'DSQ', 'dns': 'DNS', 'dnf': 'DNF', 'baja': 'SICK', 'np': 'DNS'}


def leer_resultados_texto(texto, grupo, nuestros):
    """Texto de un ResultList de SPLASH → [pruebas] como leer_lenex (con tiempo, puesto y parciales; sin serie ni calle)"""
    pruebas, actual, ultima, parc_de = {}, None, None, {}
    for linea in (l.strip() for l in texto.splitlines()):
        m = RE_PRUEBA.match(linea)
        if m:
            num = int(m.group(1))
            dist = re.sub(r'\s*x\s*', 'x', m.group(3).lower())
            actual = pruebas.setdefault(num, {'id': f'{grupo}-{num}', 'num': num, 'nombre': f'{dist} {m.group(4).capitalize()}',
                                              'sexo': SEXO_PDF.get(m.group(2).lower(), ''), 'hora': '', 'fecha': '', 'sesion': grupo,
                                              'estado': '', 'filas': [], 'src': 'res', 'categoria': (m.group(5) or '').strip()})
            ultima = None
            continue
        if actual is None:
            continue
        m = RE_HORA.match(linea)
        if m:
            actual['fecha'], actual['hora'] = f'{m.group(3)}-{m.group(2)}-{m.group(1)}', f'{int(m.group(4)):02d}:{m.group(5)}'
            r = re.search(r'Resultados\s+(\w+)', linea)
            if r and r.group(1).lower().startswith('final') and not actual['id'].endswith('-F'):      # la Final de una prueba que ya tuvo Prelim
                actual['categoria'] = f"{actual['categoria']} · Final".strip(' ·')
                actual['id'] += '-F'
            continue
        if RE_PARC.match(linea) and ultima is not None:          # parciales del último nadador (acumulados)
            # SPLASH los reparte en varias líneas por columnas (800 m: «50m 250m 450m 650m», luego «100m 300m…»): se juntan todos y se ordenan por distancia
            d = parc_de.setdefault(id(ultima), {})
            d.update({int(m_): cs_texto(t) for m_, t in re.findall(r'(\d+)m: ' + RE_TIEMPO, linea)})
            ultima['parc'] = [v for _, v in sorted(d.items())] or None
            continue
        relevo = 'x' in actual['nombre']
        m = None if relevo else RE_RES.match(linea)
        if m:
            nombre, nac, club = f'{m.group(3).strip()} {m.group(2).strip().title()}', 2000 + int(m.group(4)) if int(m.group(4)) < 50 else 1900 + int(m.group(4)), m.group(5).strip()
            ultima = {'serie': 0, 'calle': 0, 'n': nombre, 'club': club, 'nac': nac, 't': cs_texto(m.group(7)), 'ins': None, 'rt': rt_texto(m.group(6)),
                      'puesto': int(m.group(1)) if m.group(1) else 1 + sum(1 for x in actual['filas'] if x['t']), 'cat': '', 'estado': '', 'rfen': (nuestros.get((norm(nombre), nac)) or '?') if CLUB in club.upper() else None, 'parc': None}
            actual['filas'].append(ultima)
            continue
        m = RE_RES_EQ.match(linea) if relevo else None
        if m:
            club = m.group(2).strip()
            dup = re.match(r'^(.+?) \d+ \1$', club)      # «C.N. Axarquia 14 C.N. Axarquia» → «C.N. Axarquia»
            club = dup.group(1) if dup else club
            ultima = {'serie': 0, 'calle': 0, 'n': f'{club} (relevo)', 'club': club, 'nac': None, 't': cs_texto(m.group(4)), 'ins': None, 'rt': rt_texto(m.group(3)),
                      'puesto': int(m.group(1)), 'cat': '', 'estado': '', 'rfen': 'club' if CLUB in club.upper() else None, 'parc': None}
            actual['filas'].append(ultima)
            continue
        if relevo and ultima is not None and len(ultima.get('rel') or []) < 4:      # relevistas del último equipo
            nadadores = RE_RELEVISTA.findall(linea)
            if nadadores:
                es_nuestro = CLUB in ultima['club'].upper()
                for ap, nom, yy, tiempos in nadadores:
                    nombre, nac = f'{nom.strip()} {ap.strip().title()}', 2000 + int(yy) if int(yy) < 50 else 1900 + int(yy)
                    tt = [cs_texto(x) for x in tiempos.split()]
                    ultima.setdefault('rel', []).append({'n': nombre, 'nac': nac, 'rfen': (nuestros.get((norm(nombre), nac)) or '?') if es_nuestro else None,
                                                         't': tt[-1], 'sp': tramos_de_posta(tt[:-1], tt[-1])})
                continue
        if 'resultados provisionales' in linea.lower():
            actual['prov'] = True
            continue
        mp = RE_SIN_PRE.match(linea)
        if mp and not relevo:
            est = mp.group(1).lower(); yy = int(mp.group(4)); nac = 2000 + yy if yy < 50 else 1900 + yy
            nombre, club = f'{mp.group(3).strip()} {mp.group(2).strip().title()}', mp.group(5).strip()
            ultima = {'serie': 0, 'calle': 0, 'n': nombre, 'club': club, 'nac': nac, 't': None, 'ins': None, 'puesto': None, 'cat': '',
                      'estado': 'DSQ' if est.startswith(('dsq', 'desc')) else 'SICK' if est in ('wdr', 'baja') else ESTADO_TXT.get(est, est.upper()),
                      'rfen': (nuestros.get((norm(nombre), nac)) or '?') if CLUB in club.upper() else None, 'parc': None}
            actual['filas'].append(ultima)
            continue
        m = RE_SIN.match(linea)
        if m:
            nombre, nac, club = f'{m.group(2).strip()} {m.group(1).strip().title()}', 2000 + int(m.group(3)) if int(m.group(3)) < 50 else 1900 + int(m.group(3)), m.group(4).strip()
            est = m.group(5).lower()
            ultima = {'serie': 0, 'calle': 0, 'n': nombre, 'club': club, 'nac': nac, 't': None, 'ins': None, 'puesto': None, 'cat': '',
                      'estado': ESTADO_TXT.get(est[:4] if est.startswith('baja') else est[:3] if est in ('dsq', 'dns', 'dnf') else est, 'DSQ' if est.startswith('desc') else est.upper()),
                      'rfen': (nuestros.get((norm(nombre), nac)) or '?') if CLUB in club.upper() else None, 'parc': None}
            actual['filas'].append(ultima)
    for p in pruebas.values():
        p['nadadas'] = sum(1 for f in p['filas'] if f['t'] or f['estado'])
        for f in p['filas']:
            if len(f.get('rel') or []) == 4:        # por columnas → orden de nado
                f['rel'] = [f['rel'][i] for i in (0, 2, 1, 3)]
    return [p for p in pruebas.values() if p['filas']]


def cabecera_web(html_txt):
    """Índice de SPLASH → (lugar, fecha) para distinguir sedes («TORRE DEL MAR (ESP) 24/10/2026»)"""
    t = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', re.sub(r'<(style|script).*?</\1>', '', html_txt, flags=re.S)))
    m = re.search(r'\(25m\)|\(50m\)', t)
    m2 = re.search(r'([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ .\-]+?) \([A-Z]{3}\) (\d{2}/\d{2}/\d{4})', t)
    piscina = '25 m' if m and '25' in m.group(0) else '50 m' if m else ''
    return (m2.group(1).strip().title() if m2 else ''), (m2.group(2) if m2 else ''), piscina


def completar_series(p, previa, pedir):
    """Los ResultList no traen serie ni calle (solo la lista de salida): se copian de la versión anterior de esa prueba (la lista de
    salida leída antes, o el ResultList anterior ya completado) o, si no la hay, de su StartList (pedir() → {(nombre, año): (serie, calle)})."""
    if re.search(r'\dx|x\d', p.get('nombre') or '', re.I):
        return p   # relevos: sus equipos no se emparejan por nombre
    mapa = {(norm(f['n']), f.get('nac')): (f['serie'], f.get('calle') or 0, f.get('ins'), f.get('pi'), f.get('pts')) for f in (previa or {}).get('filas', []) if f.get('serie')}
    if not mapa and any(f.get('t') for f in p['filas']):
        try:
            mapa = {k: tuple(v) + (None,) * (5 - len(v)) for k, v in pedir().items()}
        except Exception as e:
            print('Aviso: sin lista de salida de', p.get('id'), e, file=sys.stderr)
    def poner(mapa):
        for f in p['filas']:
            sc = mapa.get((norm(f['n']), f.get('nac')))
            if sc and not f.get('serie'):
                f['serie'], f['calle'] = sc[0], sc[1]
                if sc[2] and not f.get('ins'):
                    f['ins'] = sc[2]
                if sc[2] and f.get('ins') == sc[2]:      # la piscina y los puntos de esa marca de inscripción (solo vienen en la lista de salida) pasan con ella
                    for k, v in (('pi', sc[3]), ('pts', sc[4])):
                        if v and not f.get(k):
                            f[k] = v
    poner(mapa)
    if any(f.get('t') and not f.get('ins') for f in p['filas']) and not (previa or {}).get('insc'):      # el inscrito sale de la lista de salida; se intenta una sola vez por prueba
        p['insc'] = True
        try:
            lista = pedir()
            for f in p['filas']:
                sc = lista.get((norm(f['n']), f.get('nac')))
                if sc and len(sc) > 2 and sc[2] and not f.get('ins'):
                    f['ins'] = sc[2]
                if sc and len(sc) > 2 and sc[2] and f.get('ins') == sc[2]:
                    for k, v in zip(('pi', 'pts'), sc[3:5]):
                        if v and not f.get(k):
                            f[k] = v
        except Exception as e:
            print('Aviso: sin inscritos de', p.get('id'), e, file=sys.stderr)
    elif (previa or {}).get('insc'):
        p['insc'] = True
    # alguien que no estaba en la versión anterior (inscrito más tarde): se busca en la lista de salida actual
    if any(f.get('t') and not f.get('serie') for f in p['filas']):
        try:
            poner({k: tuple(v) + (None,) * (5 - len(v)) for k, v in pedir().items()})
        except Exception as e:
            print('Aviso: sin lista de salida de', p.get('id'), e, file=sys.stderr)
    return p


def clave_prueba(p):
    """Qué prueba es, sea cual sea el PDF o la web de donde salga: número, sexo, nombre y si es la Final"""
    return (p.get('num'), p.get('sexo'), p.get('nombre'), 'final' in (p.get('categoria') or '').lower())


def anadir_pendientes(p, previa):
    """Resultado PROVISIONAL (la prueba se está nadando, la FAN va publicando serie a serie): los nadadores que aún no han salido
    siguen en la prueba con su serie y calle (de la lista de salida leída antes), sin tiempo, para que la web enseñe «Serie 3 de 4»."""
    if not previa:
        return
    ya = {(norm(f['n']), f.get('nac')) for f in p['filas']}
    nadadas = {f.get('serie') for f in p['filas'] if f.get('serie')}      # una serie con resultados está completa: quien falta en ella no se presentó
    for f in previa.get('filas', []):
        if (norm(f['n']), f.get('nac')) not in ya and f.get('serie') and f['serie'] not in nadadas and not f.get('t') and not f.get('estado'):
            p['filas'].append(dict(f))


def conservar_previas(nuevo, ant):
    """Si en esta lectura falta alguna prueba que ya se había leído de la web (una descarga que falló, un índice incompleto en ese instante),
    se conserva la de antes: los resultados no desaparecen ni se vuelve a las pruebas sin nadar."""
    if not nuevo or not ant or ant.get('origen') != 'web-pdf' or nuevo.get('origen') != 'web-pdf':
        return
    ids = {p['id'] for p in nuevo.get('pruebas', [])}
    faltan = [p for p in ant.get('pruebas', []) if p.get('id') not in ids]
    if faltan:
        print(f"Se conservan {len(faltan)} pruebas leídas antes que ahora no salen", file=sys.stderr)
        nuevo['pruebas'] = sorted(nuevo['pruebas'] + faltan, key=lambda p: (p.get('fecha') or '', p.get('hora') or '', p.get('num') or 0))


def _nadadas(p):
    return sum(1 for f in p.get('filas', []) if f.get('t') or f.get('estado'))


def no_retroceder(nuevo, ant):
    """Una lectura de la FAN nunca puede dejar menos resultados que la anterior (si la web va lenta o no contesta, se caía a las series sin tiempos y
    se publicaba eso hasta la siguiente lectura buena). Devuelve el lenex a usar: el nuevo, salvo que haya perdido resultados."""
    if not ant or not ant.get('pruebas'):
        return nuevo
    if not nuevo or not nuevo.get('pruebas'):
        return ant
    nadas = lambda L: sum(_nadadas(p) for p in L['pruebas'])
    if ant.get('origen') == 'web-pdf' and nuevo.get('origen') != 'web-pdf' and (nadas(nuevo) < nadas(ant) or len(nuevo['pruebas']) < len(ant['pruebas'])):
        print(f"Lectura sin resultados ({nuevo.get('origen')}): se conserva la anterior ({nadas(ant)} tiempos, {len(ant['pruebas'])} pruebas)", file=sys.stderr)
        return ant
    por_clave = {clave_prueba(p): i for i, p in enumerate(nuevo['pruebas'])}
    n = 0
    for p in ant['pruebas']:
        i = por_clave.get(clave_prueba(p))
        if i is None:
            nuevo['pruebas'].append(p); n += 1
        elif _nadadas(p) > _nadadas(nuevo['pruebas'][i]):
            nuevo['pruebas'][i] = p; n += 1
    if n:
        print(f'Se conservan {n} pruebas con más resultados que la lectura nueva', file=sys.stderr)
        nuevo['pruebas'].sort(key=lambda p: (p.get('fecha') or '', p.get('hora') or '', p.get('num') or 0))
    return nuevo


def leer_web_pdf(webs, nuestros, previo=None, semilla=None):
    """Webs de la competición (las que enlaza la FAN; una por grupo) → lenex con los ResultList (resultados) y, en las
    pruebas aún sin nadar, los StartList (series y calles). Con varias webs, cada una es un grupo («FAN 1», «Impulso»…).
    previo: lenex anterior de esta competición, para no volver a descargar las listas de salida ya leídas.
    semilla: lenex de las series en PDF (solo si hace falta): de ahí salen los ids («Series-N») y las sesiones con nombre, que se guardan en «ids»."""
    from pypdf import PdfReader
    webs = [webs] if isinstance(webs, str) else list(webs)
    prev = (previo or {}).get('pruebas', [])
    ya = {p['pdfn']: p for p in prev if p.get('src') == 'series' and 'categoria' in p and p.get('pdfn')}   # listas de salida ya leídas (por nombre de PDF); sin categoría = versión anterior: se relee
    hoy_s = date.today().isoformat()
    incremental = bool(previo) and previo.get('releido') == hoy_s      # releída entera una vez al día (por si la federación corrige algo); el resto del día solo lo nuevo
    hechas_antes = {}       # ResultList ya leído y definitivo → sus pruebas de la lectura anterior (no se vuelven a descargar)
    if incremental:
        for q in prev:
            if q.get('src') == 'res' and q.get('pdfr') and not q.get('prov'):
                hechas_antes.setdefault(q['pdfr'], []).append(q)
    antes = {p['id']: p for p in prev}   # versión anterior de cada prueba: de ahí salen su serie, su calle y su inscrito
    # con una sola web, una prueba también se reconoce por número, sexo y ronda: así hereda el id, la sesión, la serie y el inscrito de las
    # series en PDF leídas antes de que hubiera web de resultados (sus ids eran «Series-N»; los avisos ya enviados se apuntan con ellos)
    por_clave = {clave_prueba(p): p for p in prev} if len(webs) == 1 else {}
    if previo and previo.get('ids') is not None:
        base_ids, sesiones = previo['ids'], previo.get('sesiones') or []
    elif semilla and len(webs) == 1:
        base_ids = [[p['num'], p.get('sexo'), p['nombre'], 'final' in (p.get('categoria') or '').lower(), p['id'], p['sesion']] for p in semilla['pruebas']]
        sesiones = semilla.get('sesiones') or []
    else:
        base_ids, sesiones = [], (previo or {}).get('sesiones') or []
    ids = {(a, b, c, bool(d)): (i, ses) for a, b, c, d, i, ses in base_ids}
    def sesion_de(fecha, hora):      # la sesión que abrió la instalación más tarde antes de esa hora (para las finales, que no estaban en las series)
        c = [x for x in sesiones if x.get('fecha') == fecha and (x.get('apertura') or '99:99') <= (hora or '00:00')]
        return c[-1]['nombre'] if c else None
    previa_de = lambda p: antes.get(p['id']) or por_clave.get(clave_prueba(p))
    def heredar(p, previa):
        ref = ids.get(clave_prueba(p))
        if ref:
            p['id'], p['sesion'] = ref
        elif previa:
            p['id'], p['sesion'] = previa['id'], previa.get('sesion') or p['sesion']
        else:
            p['sesion'] = sesion_de(p.get('fecha'), p.get('hora')) or p['sesion']
        return p
    num_clave = lambda n: (int(re.match(r'\d+', n).group()), n)
    pruebas, lugares, piscina = [], [], ''
    for w in webs:
        try:
            idx = obtener(w)
        except Exception as e:
            print('Aviso web', w, e, file=sys.stderr)
            continue
        lugar, fecha, pisc = cabecera_web(idx)
        piscina = piscina or pisc
        if lugar and lugar not in lugares:
            lugares.append(lugar)
        grupo = etiqueta_web(w) if len(webs) > 1 else (lugar or etiqueta_web(w))
        res = sorted({n for n in re.findall(r'href="ResultList_(\d+[A-Z]?)\.pdf"', idx)}, key=num_clave)      # «1F» = final; «19A» = 2.ª lista de una prueba larga
        sal = sorted({n for n in re.findall(r'href="StartList_(\d+[A-Z]?)\.pdf"', idx)} - set(res), key=num_clave)
        for tipo, nums in (('ResultList', res), ('StartList', sal)):
            for n in nums:
                if tipo == 'StartList' and n in ya:
                    pruebas.append(ya[n])
                    continue
                if tipo == 'ResultList' and n != res[-1] and hechas_antes.get(n):      # ya terminada y leída: no cambia (la última sí, se está nadando)
                    pruebas.extend(hechas_antes[n])
                    continue
                try:
                    pdf = PdfReader(io.BytesIO(obtener(f'{w}{tipo}_{n}.pdf', binario=True)))
                    texto = '\n'.join(pag.extract_text() or '' for pag in pdf.pages)
                except Exception as e:
                    print('Aviso', tipo, n, e, file=sys.stderr)
                    continue
                if tipo == 'ResultList':
                    for p in leer_resultados_texto(texto, grupo, nuestros):
                        p['pdfr'] = n
                        previa = previa_de(p)
                        pruebas.append(heredar(completar_series(p, previa, lambda w=w, n=n: series_de_web(w, n, grupo, nuestros)), previa))
                else:
                    for p in leer_series_texto(texto, grupo, nuestros):
                        p['src'], p['pdfn'] = 'series', n
                        pruebas.append(heredar(p, previa_de(p)))
                time.sleep(0.2)
    # una prueba partida en dos PDF (StartList_19 y StartList_19A) vuelve a ser una sola
    unidas = {}
    for p in pruebas:
        q = unidas.get(p['id'])
        if q is None:
            unidas[p['id']] = p
        else:
            vistos = {(norm(f['n']), f.get('nac')) for f in q['filas']}
            q['filas'] += [f for f in p['filas'] if (norm(f['n']), f.get('nac')) not in vistos]
            q['filas'].sort(key=lambda f: (f.get('serie') or 0, f.get('calle') or 0))
            q['nadadas'] = sum(1 for f in q['filas'] if f.get('t') or f.get('estado'))
    pruebas = list(unidas.values())
    # solo la ÚLTIMA prueba con resultados de cada grupo se está nadando; en las anteriores, quien no aparece no se presentó
    ultimas = {}
    for p in pruebas:
        if p.get('src') == 'res' and p.get('prov') and (p['sesion'] not in ultimas or p['num'] > ultimas[p['sesion']]['num']):
            ultimas[p['sesion']] = p
    for p in ultimas.values():
        anadir_pendientes(p, antes.get(p['id']))
    if not pruebas:
        return None
    pruebas.sort(key=lambda p: (p['fecha'], p['hora'], p['num']))
    return {'nombre': '', 'lugar': ' · '.join(lugares), 'piscina': piscina, 'sesiones': sesiones, 'ids': base_ids, 'pruebas': pruebas, 'origen': 'web-pdf',
            'releido': (previo or {}).get('releido') if incremental else hoy_s}


def _salida_de_final(L, api, e, num, sexo, fecha, version, nuestros):
    """La web nueva de la FAN va rellenando la lista de salida de cada final a medida que acaban las eliminatorias, pero NO la pone en «groups»
    ni en «count» (siguen en 0 hasta que se nada): vive en «start» (series → calles → nadador, año, club, marca de inscripción).
    Se lee de ahí (src «salida») y se refresca cuando la FAN cambia algo. Solo toca finales sin tiempos que no vengan ya de los PDF."""
    cand = [p for p in L['pruebas'] if p.get('num') == num and p.get('sexo') == sexo and p.get('fecha') == fecha and str(p.get('id', '')).endswith('-F')]
    if len(cand) != 1 or cand[0].get('src') not in ('horario', 'salida') or cand[0].get('nadadas'):
        return 0
    if any(q.get('num') == num and q.get('sexo') == sexo and q.get('fecha') == fecha and not str(q.get('id', '')).endswith('-F') and e.get('time') and q.get('hora') == e.get('time') for q in L['pruebas']):
        # «final directa» (800/1500 m): se nada UNA vez, en la sesión de su hora; la lista de salida es de ESA prueba y no de la final vacía que la FAN deja en otra sesión
        return 0
    if cand[0].get('sv') == version and cand[0].get('filas'):
        return 0      # nada ha cambiado en la FAN desde la última lectura
    try:
        ev = json.loads(obtener(f"{api}/prueba/{e['id']}"))
    except Exception as ex:
        print('Aviso API de la FAN, final', e.get('id'), ex, file=sys.stderr)
        return 0
    series = ev.get('start') or []
    if not any(h.get('rows') for h in series):
        return 0
    cats = {}      # categoría de cada nadador: la de su eliminatoria (la lista de salida no la trae)
    for q in L['pruebas']:
        if q.get('num') == num and q.get('sexo') == sexo and q.get('fecha') == fecha and q is not cand[0]:
            cats.update({(norm(f['n']), f.get('nac')): f.get('cat') for f in q.get('filas', []) if f.get('cat')})
    suf = {'F': 'Fem.', 'M': 'Masc.'}.get(sexo, '')
    filas = []
    for h in series:
        n_serie = int(h['num']) if str(h.get('num') or '').isdigit() else 0
        for r in h.get('rows') or []:
            ap, _, nom = (r.get('n') or '').partition(',')
            nombre, nac = (f'{nom.strip()} {ap.strip()}' if nom else (r.get('n') or '').strip()), (int(r['y']) if str(r.get('y') or '').isdigit() else None)
            club = (r.get('c') or '').strip()
            cat = cats.get((norm(nombre), nac)) or (f"{'Infantil' if n_serie <= len(series) / 2 else 'Junior'} {suf}".strip() if len(series) >= 2 else '')
            filas.append({'serie': n_serie, 'calle': int(r['lane']) if str(r.get('lane') or '').isdigit() else 0, 'club': club, 't': None, 'ins': cs_texto(r.get('et')),
                          'puesto': None, 'estado': '', 'n': nombre, 'nac': nac, 'cat': cat, 'rfen': (nuestros.get((norm(nombre), nac)) or '?') if CLUB in club.upper() else None, 'parc': None})
    filas.sort(key=lambda f: (f['serie'], f['calle']))
    i = L['pruebas'].index(cand[0])
    L['pruebas'][i] = dict(cand[0], filas=filas, nadadas=0, src='salida', sv=version, hn=int(e['hn']))
    return 1


def piscina_de_ec(ec):
    """Código de piscina de la marca de inscripción en la API de la FAN: «LCM» = 50 m, «SCM» = 25 m (vacío en las finales: la marca es la de la eliminatoria)."""
    return {'LCM': 50, 'SCM': 25}.get(str(ec or '').upper())


def _de_esta_ronda(cand, e):
    """De las pruebas con el mismo nº/sexo/día (la ronda de la mañana y la final de la tarde), las que corresponden a ESTE evento de la API.
    Primero por la HORA (una «final directa» —800/1500 m— se nada UNA vez, por la mañana, y la FAN también deja un hueco vacío en la sesión de la tarde:
    emparejar por «final» mandaba los tiempos de la mañana a la tarde); si la hora no decide, por si es o no es final."""
    if len(cand) > 1:
        h = [p for p in cand if e.get('time') and p.get('hora') == e.get('time')]
        if len(h) == 1:
            return h
        return [p for p in cand if ('final' in (p.get('categoria') or '').lower()) == (e.get('round') or '').lower().startswith('final')]
    return cand
def _piscina_de_inscripcion(L, api, e, num, sexo, fecha, version):
    """Las pruebas leídas de los PDF no traen de qué piscina (25 o 50 m) es cada marca de inscripción; la API sí («ec»). Se anota una vez por cambio de versión."""
    cand = [p for p in L['pruebas'] if p.get('num') == num and p.get('sexo') == sexo and p.get('fecha') == fecha and not re.search(r'\dx|x\d', p.get('nombre') or '', re.I)]
    cand = _de_esta_ronda(cand, e)
    if len(cand) != 1 or not cand[0].get('filas') or cand[0].get('pv') == version or (e.get('round') or '').lower().startswith('final'):
        return
    p = cand[0]
    if all(f.get('pi') or not f.get('ins') for f in p['filas']):
        p['pv'] = version
        return
    try:
        ev = json.loads(obtener(f"{api}/prueba/{e['id']}"))
    except Exception as ex:
        print('Aviso API de la FAN, piscina de inscripción', e.get('id'), ex, file=sys.stderr)
        return
    pis = {}
    for fuente in [r for g in ev.get('groups') or [] for r in g.get('rows') or []] + [r for h in ev.get('start') or [] for r in h.get('rows') or []]:
        ap, _, nom = (fuente.get('n') or '').partition(',')
        if piscina_de_ec(fuente.get('ec')):
            pis[(norm(f'{nom.strip()} {ap.strip()}' if nom else ap), int(fuente['y']) if str(fuente.get('y') or '').isdigit() else None)] = piscina_de_ec(fuente['ec'])
    for f in p['filas']:
        v = pis.get((norm(f.get('n')), f.get('nac')))
        if v:
            f['pi'] = v
    p['pv'] = version


def _repartir_final_directa(L, e, fecha):
    """800/1500 m («final directa»): la FAN los trata como UNA prueba de varias series (hn), pero las series más lentas se nadan por la mañana y la
    más rápida (la última) por la tarde, en el hueco que el horario deja a esa prueba como «final». Esa última serie pasa a la prueba de la tarde
    (con su lista de salida y, cuando se nada, sus tiempos); la de la mañana se queda con las anteriores. Es idempotente: se aplica en cada lectura."""
    ronda = (e.get('round') or '').lower()
    num = re.match(r'\d+', str(e.get('num')))
    if not num or not ronda.startswith('final') or 'directa' not in ronda or e.get('relay') or int(e.get('hn') or 0) < 2:
        return 0
    sexo = SEXO_PDF.get(next((k for k in SEXO_PDF if k in (e.get('name') or '').lower()), ''), '')
    mismos = [p for p in L['pruebas'] if p.get('num') == int(num.group()) and p.get('sexo') == sexo and p.get('fecha') == fecha]
    manana = [p for p in mismos if not str(p.get('id', '')).endswith('-F') and e.get('time') and p.get('hora') == e.get('time')]
    if len(manana) != 1:
        return 0
    p = manana[0]
    tarde = [q for q in mismos if q is not p and str(q.get('id', '')).endswith('-F') and (q.get('hora') or '') > (p.get('hora') or '')]
    ultima = int(e['hn'])
    ultimas = [f for f in p.get('filas', []) if f.get('serie') == ultima]
    if len(tarde) == 1:
        tarde[0]['categoria'] = p.get('categoria', '')      # no es una «Final»: es la misma prueba, la última serie se nada por la tarde (sin preliminar ni final A/B)
    if len(tarde) != 1 or not ultimas:
        return 0
    q = tarde[0]
    i = L['pruebas'].index(q)
    L['pruebas'][i] = dict(q, categoria=p.get('categoria', ''), filas=ultimas, nadadas=sum(1 for f in ultimas if f.get('t') or f.get('estado')), src='api', hn=1,
                           **({'prov': True} if not all(f.get('t') or f.get('estado') for f in ultimas) else {}))
    L['pruebas'][i].pop('sv', None)
    p['filas'] = [f for f in p['filas'] if f.get('serie') != ultima]
    p['nadadas'] = sum(1 for f in p['filas'] if f.get('t') or f.get('estado'))
    p['hn'] = ultima - 1
    if (e.get('hoff') or 0) >= p['hn']:
        p.pop('prov', None)
    return 1


def añadir_series_pendientes(filas, start, previa, nuestros):
    """La API pone en «groups» solo las series ya nadadas; las que faltan (con calle, nadador y marca) están en «start». Se añaden a la prueba para que
    sigan a la vista, con su calle y su marca, hasta que entren sus tiempos (nadie desaparece mientras espera a nadar)."""
    vistos = {(norm(f['n']), f.get('nac')) for f in filas}
    cats = {(norm(f['n']), f.get('nac')): f.get('cat') for f in (previa or {}).get('filas', []) if f.get('cat')}
    n_ser = len(start or [])
    for h in start or []:
        if str(h.get('st') or '').upper() == 'OFFICIAL':
            continue
        ns = int(h['num']) if str(h.get('num') or '').isdigit() else 0
        for r in h.get('rows') or []:
            ap, _, nom = (r.get('n') or '').partition(',')
            nombre, nac = (f'{nom.strip()} {ap.strip()}' if nom else (r.get('n') or '').strip()), (int(r['y']) if str(r.get('y') or '').isdigit() else None)
            if (norm(nombre), nac) in vistos:
                continue
            club = (r.get('c') or '').strip()
            filas.append({'serie': ns, 'calle': int(r['lane']) if str(r.get('lane') or '').isdigit() else 0, 'club': club, 't': None, 'ins': cs_texto(r.get('et')),
                          'puesto': None, 'estado': '', 'n': nombre, 'nac': nac, 'cat': cats.get((norm(nombre), nac)) or '',
                          'rfen': (nuestros.get((norm(nombre), nac)) or '?') if CLUB in club.upper() else None, 'parc': None, **({'pi': piscina_de_ec(r.get('ec'))} if piscina_de_ec(r.get('ec')) else {})})


def conservar_series_sin_publicar(filas, previas):
    """Relevos: la API solo trae las series ya nadadas. Las que aún no tienen tiempos se quedan como estaban en nuestra lista de salida (calle y equipo),
    para que la serie que se está nadando no desaparezca de la pantalla hasta que entren sus resultados."""
    hay = {f['serie'] for f in filas}
    filas.extend(dict(f) for f in previas or [] if 'serie' in f and 'calle' in f and f['serie'] not in hay and not f.get('t') and not f.get('estado'))
    return filas


def _relevistas_de_salida(L, api, e, num, sexo, fecha, version, nuestros):
    """Los relevos que aún no se han nadado: la lista de salida de la API trae, en cada calle, los 4 relevistas del equipo («Verdejo Jaen, Elena (2012)»).
    Se añaden a cada equipo (fila.rel, sin tiempos) para saber quién nada y poder identificar a los del club antes de la carrera."""
    cand = [p for p in L['pruebas'] if p.get('num') == num and p.get('sexo') == sexo and p.get('fecha') == fecha and re.search(r'\dx|x\d', p.get('nombre') or '', re.I)]
    if len(cand) != 1 or not cand[0].get('filas') or cand[0].get('nadadas'):
        return 0
    p = cand[0]
    if p.get('rv') == version or all(f.get('rel') for f in p['filas']):
        return 0
    try:
        ev = json.loads(obtener(f"{api}/prueba/{e['id']}"))
    except Exception as ex:
        print('Aviso API de la FAN, relevistas', e.get('id'), ex, file=sys.stderr)
        return 0
    por = {}
    for h in ev.get('start') or []:
        ns = int(h['num']) if str(h.get('num') or '').isdigit() else 0
        for r in h.get('rows') or []:
            if str(r.get('lane') or '').isdigit():
                por[(ns, int(r['lane']))] = r
    n = 0
    for f in p['filas']:
        r = por.get((f.get('serie'), f.get('calle')))
        if not r or f.get('rel') or not r.get('m'):
            continue
        club = (r.get('c') or f.get('club') or '').strip(); rel = []
        for mm in r['m']:
            x = re.match(r'^(.*?),\s*(.*?)\s*\((\d{4})\)$', mm)
            nombre, nac = (f'{x.group(2)} {x.group(1)}', int(x.group(3))) if x else (mm, None)
            rel.append({'n': nombre, 'nac': nac, 'rfen': (nuestros.get((norm(nombre), nac)) or '?') if CLUB in club.upper() else None, 't': None, 'sp': None})
        f['rel'] = rel; n += 1
    p['rv'] = version
    return 1 if n else 0


def completar_con_api(L, enlace, nuestros):
    """La «web campeonato» nueva de la FAN (candresultados.fanatacion.com) publica los tiempos al momento, con parciales; los PDF de
    fanatacion.es/resultados a veces se quedan parados horas (dic-2026: sin actualizar desde las 12:16 y la sesión de la tarde sin un solo tiempo).
    Las pruebas del lenex que NO traen ni un resultado se rellenan desde su API (serie, calle, tiempo, puesto, parciales, relevistas).
    Devuelve cuántas pruebas se han completado."""
    m = re.search(r'data-api="(https://candresultados\.fanatacion\.com/[^"]+)"', obtener(enlace))
    if not m or not L:
        return 0
    api = html.unescape(m.group(1)).rstrip('/')
    raiz = json.loads(obtener(api))
    sesiones, version = raiz.get('sessions') or [], raiz.get('version')
    oficiales = []
    for ses in sesiones:      # para el registro: qué publica la API en cada sesión (sirve para saber si el retraso es de la FAN)
        evs = ses.get('events') or []
        print(f"API de la FAN: sesión {ses.get('date')} {ses.get('name') or ''}: {len(evs)} pruebas, {sum(1 for e in evs if e.get('count'))} con nadadores", file=sys.stderr)
    hechas = 0
    for ses in sesiones:
        for e in ses.get('events') or []:
            num = re.match(r'\d+', str(e.get('num')))
            sexo = SEXO_PDF.get(next((k for k in SEXO_PDF if k in (e.get('name') or '').lower()), ''), '')
            if num and not e.get('count') and e.get('hn') and (e.get('round') or '').lower().startswith('final'):      # final aún sin lista: se anota cuántas series tendrá (2 = 10 por categoría, 4 = 20)
                for q in L['pruebas']:
                    if q.get('src') == 'horario' and q.get('num') == int(num.group()) and q.get('sexo') == sexo and q.get('fecha') == ses.get('date'):
                        q['hn'] = int(e['hn'])
            if num and not e.get('count') and (e.get('round') or '').lower().startswith('final') and e.get('hn') and not e.get('relay'):
                hechas += _salida_de_final(L, api, e, int(num.group()), sexo, ses.get('date'), version, nuestros)      # final con lista de salida pero aún sin tiempos
                continue
            if num and not e.get('relay') and (e.get('count') or e.get('sl')):
                _piscina_de_inscripcion(L, api, e, int(num.group()), sexo, ses.get('date'), version)
            if num and e.get('relay') and not e.get('count') and e.get('sl'):      # relevo aún sin nadar: la FAN ya publica quién compone cada equipo
                hechas += _relevistas_de_salida(L, api, e, int(num.group()), sexo, ses.get('date'), version, nuestros)
                continue
            if not num or not e.get('count'):
                continue
            cand = [p for p in L['pruebas'] if p.get('num') == int(num.group()) and p.get('sexo') == sexo and p.get('fecha') == ses.get('date')]
            cand = _de_esta_ronda(cand, e)
            if e.get('off') and (e.get('hoff') or 0) > 0:      # la API da esta prueba (o parte de ella) como oficial: debe acabar con tiempos en nuestro directo (vigilante regla 10)
                oficiales.append((cand[0]['id'] if len(cand) == 1 else None, f"{e.get('num')} {e.get('name') or ''}".strip()))
            if len(cand) != 1 or cand[0].get('nadadas', 0) >= int(e['count']):
                continue      # ya trae todo lo que publica la API (los PDF a veces se paran a medias: entonces manda la API)
            i = L['pruebas'].index(cand[0])
            p = dict(cand[0])      # copia: las listas de salida ya leídas se reutilizan de la versión anterior, y modificarlas en su sitio hacía que «no hubiera cambios» y no se publicara nada
            try:
                ev = json.loads(obtener(f"{api}/prueba/{e['id']}"))
            except Exception as ex:
                print('Aviso API de la FAN, prueba', e.get('id'), ex, file=sys.stderr)
                continue
            relevo = bool(ev.get('relay'))
            m2 = re.search(r'x\s*(\d+)', p.get('nombre') or '')
            dist = int(m2.group(1)) if m2 else 0
            filas = []
            for g in ev.get('groups') or []:
                for r in g.get('rows') or []:
                    t, est = cs_texto(r.get('t')), (r.get('st') or '').lower()
                    est = '' if t else ESTADO_TXT.get(est, 'DSQ' if est.startswith('desc') else est.upper())
                    parc = {int(a): cs_texto(b) for a, b, _ in r.get('sp') or []}
                    club = (r.get('c') or '').strip()
                    base = {'serie': int(r['heat']) if str(r.get('heat') or '').isdigit() else 0, 'calle': int(r['lane']) if str(r.get('lane') or '').isdigit() else 0,
                            'club': club, 't': t, 'ins': cs_texto(r.get('et')), 'puesto': int(r['place']) if t and str(r.get('place') or '').isdigit() else None,
                            'estado': est}
                    if piscina_de_ec(r.get('ec')):
                        base['pi'] = piscina_de_ec(r.get('ec'))
                    if re.match(r'^\d[.,]\d{2}$', str(r.get('rt') or '')):
                        base['rt'] = rt_texto('+' + str(r['rt']).replace(',', '.'))
                    if relevo:
                        tramos = tramos_de_equipo(parc, t, dist) if t else None
                        rel = []
                        for k, mm in enumerate(r.get('m') or []):
                            x = re.match(r'^(.*?),\s*(.*?)\s*\((\d{4})\)$', mm)
                            nombre, nac = (f'{x.group(2)} {x.group(1)}', int(x.group(3))) if x else (mm, None)
                            tr = tramos[k] if tramos and k < len(tramos) else None
                            rel.append({'n': nombre, 'nac': nac, 'rfen': (nuestros.get((norm(nombre), nac)) or '?') if CLUB in club.upper() else None,
                                        't': sum(tr) if tr else None, 'sp': tr if tr and len(tr) > 1 else None})
                        fila = dict(base, n=f'{club} (relevo)', nac=None, cat='', rfen='club' if CLUB in club.upper() else None, parc=None)
                        if rel and t:
                            fila['rel'] = rel
                    else:
                        n = r.get('n') or ''
                        ap, _, nom = n.partition(',')
                        nombre, nac = (f'{nom.strip()} {ap.strip()}' if nom else n.strip()), (int(r['y']) if str(r.get('y') or '').isdigit() else None)
                        fila = dict(base, n=nombre, nac=nac, cat=(g['name'] + '.') if g.get('name') and not cand[0].get('nadadas') else '',
                                    rfen=(nuestros.get((norm(nombre), nac)) or '?') if CLUB in club.upper() else None,
                                    parc=[v for _, v in sorted(parc.items())] if len(parc) > 1 and all(parc.values()) else None)
                    filas.append(fila)
            if not any(f['t'] or f['estado'] for f in filas):
                continue
            if not relevo:
                añadir_series_pendientes(filas, ev.get('start'), cand[0], nuestros)
            else:
                conservar_series_sin_publicar(filas, cand[0].get('filas'))
            conservar_extras_inscripcion(filas, cand[0].get('filas'))
            filas.sort(key=lambda f: (f['serie'], f['calle']))
            p['filas'], p['nadadas'] = filas, sum(1 for f in filas if f['t'] or f['estado'])
            if p.get('src') == 'horario':
                p['src'] = 'api'      # ya no es un hueco del horario: trae los nadadores de la web nueva de la FAN
            L['pruebas'][i] = p
            if ev.get('hn'):
                p['hn'] = int(ev['hn'])
            if ev.get('hn') and (ev.get('hoff') or 0) < ev['hn']:
                p['prov'] = True
            hechas += 1
    for ses in sesiones:
        for e in ses.get('events') or []:
            _repartir_final_directa(L, e, ses.get('date'))
    por_id = {p.get('id'): p for p in L['pruebas']}
    L['api'] = {'oficiales': len(oficiales), 'sin_leer': [n for i, n in oficiales if i is None or not (por_id.get(i) or {}).get('nadadas')][:12],
                'ruta': api[len('https://candresultados.fanatacion.com'):]}      # la ruta de la API: la web la usa para ver los tiempos al momento mientras está abierto el directo
    return hechas


# ── Horario oficial (PDF «Horario»): todas las pruebas del campeonato con su hora, incluidas las FINALES de la tarde ──
# En un campeonato con eliminatorias por la mañana y finales por la tarde, el PDF de series solo trae las eliminatorias y los relevos: las finales
# no existen en nuestros datos hasta que la FAN publica sus listas (y el horario de la tarde parecía «tres relevos a las 19:20»). El horario sí las trae.
RE_HORARIO = re.compile(r'(\d{1,2}:\d{2})\s+(\d{1,2})\s+((?:\d+x)?\d+(?:\s+[A-ZÁÉÍÓÚÑ]+)+?)\s+(\d+)\s+\d:\d\d:\d\d\s+\d:\d\d:\d\d')
TARDE = '14:30'      # las sesiones de la mañana acaban antes y las de la tarde empiezan después


def parsear_horario(texto, desde):
    """Texto del PDF de horario → [{fecha, hora, num, nombre, sexo, cat}]. Cada día ocupa un bloque que empieza en la línea «APERTURA INSTALACIÓN»
    (con la sesión de la mañana a la izquierda y la de la tarde a la derecha en la misma línea)."""
    out, dia = [], -1
    for linea in (texto or '').splitlines():
        if 'APERTURA INSTALACI' in linea.upper():
            dia += 1
            continue
        if dia < 0:
            continue
        for m in RE_HORARIO.finditer(linea):
            palabras = m.group(3).split()
            sexo = next((v for k, v in (('FEMENINO', 'F'), ('MASCULINO', 'M'), ('MIXTO', 'X')) if k in palabras), '')
            cat = next((w for w in palabras if w in ('INF', 'JUN')), '')
            resto = [w for w in palabras if w not in ('FEMENINO', 'MASCULINO', 'MIXTO', 'INF', 'JUN')]
            nombre = ' '.join([resto[0].lower()] + [w.capitalize() for w in resto[1:]])
            h = m.group(1)
            out.append({'fecha': (desde + timedelta(days=dia)).isoformat(), 'hora': h if len(h) == 5 else '0' + h, 'num': int(m.group(2)), 'nombre': nombre, 'sexo': sexo, 'cat': cat})
    return out


def horario_de(c, previo_c):
    """El horario oficial de la competición (se lee una vez y se guarda en directo.json)."""
    if previo_c and previo_c.get('horario'):
        return previo_c['horario']
    doc = next((d for d in c.get('docs') or [] if d.get('t', '').lower().startswith('horario')), None)
    if not doc:
        return []
    try:
        from pypdf import PdfReader
        rd = PdfReader(io.BytesIO(obtener(doc['url'], binario=True)))
        return parsear_horario('\n'.join(p.extract_text() or '' for p in rd.pages), date.fromisoformat(c['desde']))
    except Exception as e:
        print('Aviso horario', doc['url'], e, file=sys.stderr)
        return []


def aplicar_horario(L, horario, webs=None):
    """Pone en las pruebas la hora y la sesión del horario oficial y da de alta, sin nadadores, las finales que aún no tienen lista (se rellenarán
    solas cuando la FAN las publique: mismo id que usa la lista oficial). Las altas de una lectura anterior (src «horario») se rehacen cada vez."""
    if not L or not horario:
        return
    hn_previos = {p['id']: p['hn'] for p in L.get('pruebas', []) if p.get('src') == 'horario' and p.get('hn')}
    L['pruebas'] = [p for p in L.get('pruebas', []) if p.get('src') != 'horario']
    ses = {}
    for s in L.get('sesiones') or []:
        ses.setdefault(s.get('fecha'), []).append(s)
    def nombre_ses(fecha, hora):      # la sesión de la mañana o de la tarde de ese día, según la hora
        lista = sorted(ses.get(fecha, []), key=lambda x: x.get('apertura') or '')
        deseadas = [x for x in lista if ((x.get('apertura') or '') >= TARDE) == (hora >= TARDE)]
        return deseadas[0]['nombre'] if deseadas else None
    por = {}
    for e in horario:
        por.setdefault((e['fecha'], e['num']), []).append(e)
    prefijo = next((p['id'][:-len(f"-{p['num']}-F")] for p in L['pruebas'] if str(p.get('id', '')).endswith(f"-{p.get('num')}-F")), None)
    if not prefijo and webs:
        prefijo = webs[0].rstrip('/').rsplit('/', 1)[-1].replace('_', ' ')
    nuevas = []
    for (fecha, num), evs in por.items():
        evs.sort(key=lambda e: e['hora'])
        doble = len(evs) == 2 and evs[0]['hora'] < TARDE <= evs[1]['hora']      # eliminatoria por la mañana + final por la tarde
        for k, e in enumerate(evs):
            final = doble and k == 1
            mias = [p for p in L['pruebas'] if p.get('num') == num and p.get('sexo') == e['sexo'] and str(p.get('id', '')).endswith('-F') == final
                    and (p.get('fecha') in (fecha, None) or not final)]
            if mias:
                for p in mias:
                    p['hora'], p['fecha'] = e['hora'], fecha
                    p['sesion'] = nombre_ses(fecha, e['hora']) or p.get('sesion')
            elif final and prefijo:
                pre = next((p for p in L['pruebas'] if p.get('num') == num and p.get('sexo') == e['sexo']), None)
                nuevas.append({'id': f'{prefijo}-{num}-F', 'num': num, 'nombre': e['nombre'], 'sexo': e['sexo'], 'hora': e['hora'], 'fecha': fecha,
                               'sesion': nombre_ses(fecha, e['hora']) or '', 'estado': '', 'filas': [], 'src': 'horario',
                               'categoria': f"{(pre or {}).get('categoria') or ''} · Final".strip(' ·')})
                if f'{prefijo}-{num}-F' in hn_previos:
                    nuevas[-1]['hn'] = hn_previos[f'{prefijo}-{num}-F']
    L['pruebas'] += nuevas
    L['pruebas'].sort(key=lambda p: (p.get('fecha') or '', p.get('hora') or '', p.get('num') or 0))


def estado_de(c, hoy):
    if c['desde'] > hoy.isoformat():
        return 'proxima'
    if c['hasta'] < hoy.isoformat():
        return 'terminada'
    return 'en_curso'


def nuestros_de(ruta):
    """cronometro/nadadores.json → {(nombre normalizado, año): licencia}"""
    try:
        lista = json.load(open(ruta, encoding='utf-8'))['nadadores']
    except Exception:
        return {}
    return {(norm(n['n']), int(n['y'])): str(n['id']) for n in lista if n.get('n') and n.get('y')}


# Competiciones que aún no están en el calendario de la FAN pero ya se conocen (las pone el club a mano). id ≥ 900000 para no
# chocar con los de la FAN. Cuando la FAN publique la suya, se borra de aquí.
EXTRAS = [
    # Competiciones que la FAN o la RFEN aún no han publicado con fecha y sede. Se deducen del calendario oficial por semanas (circular FAN NAT.02/26)
    # y de las normativas de la RFEN 2026-27. «aprox»: la fecha es aproximada (se enseña con asterisco); «reemplaza»: en cuanto la FAN publique la competición
    # (título que cumpla la expresión y fecha a menos de 10 días) esta entrada desaparece sola y manda la de la FAN. Las de la RFEN se actualizan a mano.
    # Regla de las ligas: la semana del calendario FAN → su sábado (comprobada con las jornadas ya publicadas).
    # Calendario de Alevín del club (pizarra del entrenador, 29-nov-2026): ligas de Málaga en Torre del Mar que la FAN aún no ha publicado
    {'id': 900001, 'titulo': '4ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga', 'ambito': 'Málaga', 'desde': '2027-02-27', 'hasta': '2027-02-27',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Torre del Mar (Vélez - Málaga)', 'manual': True, 'reemplaza': r'4ª Jornada Liga Prebenjam'},
    {'id': 900002, 'titulo': '5ª Jornada Liga Prebenjamín – Benjamín – Alevín - Málaga', 'ambito': 'Málaga', 'desde': '2027-04-10', 'hasta': '2027-04-10',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Torre del Mar (Vélez - Málaga)', 'manual': True, 'reemplaza': r'5ª Jornada Liga Prebenjam'},
    {'id': 900003, 'titulo': 'Final Liga Prebenjamín – Benjamín – Alevín - Málaga', 'ambito': 'Málaga', 'desde': '2027-05-29', 'hasta': '2027-05-29',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Torre del Mar (Vélez - Málaga)', 'manual': True, 'reemplaza': r'Final (?:Jornada )?Liga Prebenjam'},
    {'id': 900004, 'titulo': 'XIV Campeonato de España Alevín', 'ambito': 'España', 'desde': '2027-07-08', 'hasta': '2027-07-11',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Sede a confirmar', 'manual': True},
    {'id': 900005, 'titulo': '3ª Jornada Liga Prebenjamín – Benjamín - Málaga', 'ambito': 'Málaga', 'desde': '2027-01-16', 'hasta': '2027-01-16',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Sede a confirmar', 'manual': True, 'aprox': True, 'reemplaza': r'3ª Jornada Liga Prebenjam'},
    {'id': 900006, 'titulo': '6ª Jornada Liga Prebenjamín – Benjamín - Málaga', 'ambito': 'Málaga', 'desde': '2027-05-08', 'hasta': '2027-05-08',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Sede a confirmar', 'manual': True, 'aprox': True, 'reemplaza': r'6ª Jornada Liga Prebenjam'},
    {'id': 900007, 'titulo': '3ª Jornada Campeonato Andalucía clubes - Málaga', 'ambito': 'Málaga', 'desde': '2027-01-23', 'hasta': '2027-01-24',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Sede a confirmar', 'manual': True, 'aprox': True, 'reemplaza': r'3ª Jornada Campeonato Andaluc'},
    {'id': 900008, 'titulo': '4ª Jornada Campeonato Andalucía clubes - Málaga', 'ambito': 'Málaga', 'desde': '2027-02-20', 'hasta': '2027-02-21',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Sede a confirmar', 'manual': True, 'aprox': True, 'reemplaza': r'4ª Jornada Campeonato Andaluc'},
    {'id': 900009, 'titulo': '5ª Jornada Campeonato Andalucía clubes - Málaga', 'ambito': 'Málaga', 'desde': '2027-04-17', 'hasta': '2027-04-18',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Sede a confirmar', 'manual': True, 'aprox': True, 'reemplaza': r'5ª Jornada Campeonato Andaluc'},
    # Los campeonatos de España por comunidades no se ponen hasta saber que participa alguien del club.
    # Campeonatos de España (RFEN 2026-27). Sin «aprox» las fechas de la normativa oficial; con «aprox» las semanas del calendario FAN
    {'id': 900010, 'titulo': 'XLIII Campeonato de España Júnior y XXVII Absoluto Open P50', 'ambito': 'España', 'desde': '2027-03-03', 'hasta': '2027-03-07',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Sabadell', 'manual': True},
    {'id': 900011, 'titulo': 'XLVI Campeonato de España Infantil de invierno', 'ambito': 'España', 'desde': '2027-03-12', 'hasta': '2027-03-14',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Cádiz', 'manual': True},
    {'id': 900012, 'titulo': 'XLVIII Campeonato de España Infantil de verano', 'ambito': 'España', 'desde': '2027-07-12', 'hasta': '2027-07-18',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Sede a confirmar', 'manual': True, 'aprox': True},
    {'id': 900013, 'titulo': 'XLVIII Campeonato de España Júnior de verano', 'ambito': 'España', 'desde': '2027-07-19', 'hasta': '2027-07-25',
     'url': '', 'docs': [], 'web': None, 'webs': [], 'lugar': 'Sede a confirmar', 'manual': True, 'aprox': True},
]


# Sedes conocidas (pizarra del entrenador) de competiciones lejanas, cuya página la FAN aún no dice dónde se celebran
LUGARES = {3144: 'Granada', 3145: 'Granada', 3187: 'Cádiz', 3191: 'Sevilla'}


PISCINAS = {3144: '25 m'}      # id de la FAN → piscina, dato confirmado a mano (3ª Jornada Liga Alevín zona oriental, Las Gabias, 19-dic-2026)


def conservar_series(ant):
    """Lo leído la vez anterior de unas series en PDF (con sus pruebas), para no perderlo si esta vez no se pudieron leer; si no, None."""
    return ant if ant and ant.get('origen') == 'pdf' and ant.get('pruebas') else None


def sin_calendario_ahora(previo, ahora):
    """Con una competición en curso (y ya leída) no se vuelve a leer el calendario de la FAN a cada disparo, solo en la pasada de cada hora (minutos 38 a 45):
    fan.es se cuelga a ratos y esas lecturas se comían los 4 minutos del paso (se agotaba el tiempo y no se publicaba ningún resultado). Los resultados
    salen de otra web (fanatacion.es), que no depende del calendario."""
    en_curso = any(c.get('estado') == 'en_curso' and c.get('lenex') for c in (previo or {}).get('competiciones', []))
    return en_curso and ahora.minute not in range(38, 46)


def construir(hoy, nuestros, solo_resultados=False, previo=None):
    """Arma el contenido de directo.json. solo_resultados: no vuelve a leer el calendario (usa el de previo)."""
    if solo_resultados and previo:
        comps = [{k: v for k, v in c.items() if k != 'lenex'} for c in previo.get('competiciones', [])]
    else:
        comps, vistos, fallos = [], set(), set()
        anteriores = {c['id']: c for c in (previo or {}).get('competiciones', [])}
        for ruta, cat, ambito, *flt in CALENDARIOS:
            for anio in sorted({hoy.year, (hoy + timedelta(days=CALENDARIO)).year, (hoy - timedelta(days=ANTES)).year}):
                try:
                    pag = obtener(f'{FAN}{ruta}/eventosanual/{anio}/{cat}')
                except Exception as e:
                    print('Aviso calendario', ruta, anio, e, file=sys.stderr)
                    fallos.add(ambito)
                    continue
                for ev in eventos_calendario(pag, cat, ambito):
                    if flt and not re.search(flt[0], ev['titulo'], re.I):
                        continue
                    if ev['id'] in vistos:
                        continue
                    vistos.add(ev['id'])
                    if ev['hasta'] >= (hoy - timedelta(days=ANTES)).isoformat() and ev['desde'] <= (hoy + timedelta(days=CALENDARIO)).isoformat():
                        comps.append(ev)
        # si no se pudo leer el calendario de un ámbito, se conservan sus competiciones de la vez anterior (no desaparecen)
        for c in anteriores.values():
            if c.get('ambito') in fallos and c['id'] not in vistos and c['hasta'] >= (hoy - timedelta(days=ANTES)).isoformat():
                vistos.add(c['id'])
                comps.append({k: v for k, v in c.items() if k not in ('lenex', 'estado')})
        lejos = (hoy + timedelta(days=DESPUES)).isoformat()
        for c in comps:
            if c.get('manual'):      # puesta a mano: no tiene página en la FAN
                continue
            ant = anteriores.get(c['id'])
            if c['desde'] > lejos and ant and 'docs' in ant and 'instalacion' in ant:     # lejana y ya leída: se reutiliza lo que se sabía
                c['web'], c['webs'], c['docs'] = ant.get('web'), ant.get('webs') or [], ant['docs']
                for k in ('lugar', 'instalacion', 'inicio', 'fin'):
                    if ant.get(k):
                        c[k] = ant[k]
                continue
            try:
                pagina = obtener(c['url'])
                webs, c['docs'] = documentos(pagina)
                if not webs and ant and ant.get('webs') and c['desde'] <= hoy.isoformat():
                    # la web nueva de la FAN (candresultados) a veces corta la conexión o responde sin la carpeta: la carpeta de los PDF no cambia en
                    # toda la competición, así que se conserva la que ya se había detectado (sin esto, ese fallo dejaba el directo sin leer los PDF durante horas)
                    webs = list(ant['webs'])
                    print('Aviso: no se detecta la carpeta de resultados de', c['titulo'], '- se conserva la anterior:', webs[0], file=sys.stderr)
                c['web'], c['webs'] = (webs[0] if webs else None), webs
                c['enlaceWeb'] = enlace_campeonato(pagina)      # lo que enlaza la FAN como «web campeonato» (el vigilante avisa si no lo entendemos)
                de = datos_evento(pagina)      # dónde y cuándo se celebra: dato clave para las familias
                for k in ('lugar', 'instalacion', 'inicio', 'fin'):
                    c[k] = de[k] or (anteriores.get(c['id']) or {}).get(k) or ''
            except Exception as e:      # página del evento caída: se conservan las webs y los documentos que ya se conocían
                print('Aviso evento', c['url'], e, file=sys.stderr)
                ant = anteriores.get(c['id']) or {}
                c['web'] = c.get('web') or ant.get('web')
                c['webs'] = c.get('webs') or ant.get('webs') or ([c['web']] if c['web'] else [])
                c['docs'] = c.get('docs') or ant.get('docs') or []
                for k in ('lugar', 'instalacion', 'inicio', 'fin'):
                    c[k] = c.get(k) or ant.get(k) or ''
    for c in comps:
        if not c.get('lugar') and c['id'] in LUGARES:
            c['lugar'] = LUGARES[c['id']]
    ids = {c['id'] for c in comps}
    def supera(e):      # la FAN ya publicó esta competición: manda la suya
        r = e.get('reemplaza')
        return bool(r) and any(not c.get('manual') and re.search(r, c['titulo'], re.I) and abs((date.fromisoformat(c['desde']) - date.fromisoformat(e['desde'])).days) <= 10 for c in comps)
    comps += [dict(e) for e in EXTRAS if e['id'] not in ids and e['hasta'] >= (hoy - timedelta(days=ANTES)).isoformat() and not supera(e)]
    for c in comps:
        c['estado'] = estado_de(c, hoy)
        # los resultados se leen de la web de la competición (SPLASH); si aún no la hay, de las series en PDF
        webs = c.get('webs') or ([c['web']] if c.get('web') else [])
        if webs:
            try:
                if len(webs) > 1:            # varios grupos: los PDF de cada web (results.lxf sería solo de uno)
                    raise ValueError('varias webs')
                c['lenex'] = leer_lenex(obtener(webs[0] + 'results.lxf', binario=True, intentos=0), nuestros)
                corregir_relevos_lxf(c['lenex'], webs, nuestros)
            except Exception as e:      # muchas competiciones no publican results.lxf: los PDF de cada prueba
                print('Sin results.lxf', webs[0], e, file=sys.stderr)
                ant = next((x.get('lenex') for x in (previo or {}).get('competiciones', []) if x.get('id') == c.get('id')), None)
                try:
                    ant = ant if ant and ant.get('origen') in ('web-pdf', 'pdf') else None
                    semilla = leer_series_pdf(c['docs'], nuestros, ant) if len(webs) == 1 and c.get('docs') and not (ant and ant.get('ids') is not None) else None   # una sola vez: de aquí salen ids y sesiones
                    c['lenex'] = leer_web_pdf(webs, nuestros, ant, semilla)
                    if not c['lenex'] and ant and ant.get('origen') == 'web-pdf':
                        c['lenex'] = ant
                    conservar_previas(c['lenex'], ant)
                except Exception as e2:
                    print('Sin resultados todavía', webs[0], e2, file=sys.stderr)
                    if ant and ant.get('origen') == 'web-pdf':
                        c['lenex'] = ant      # la web de la FAN falló esta vez: se conserva lo ya leído (no se vuelve a las series sin resultados)
        if not c.get('lenex') and c['estado'] != 'terminada' and c.get('docs'):
            ant_s = next((x.get('lenex') for x in (previo or {}).get('competiciones', []) if x.get('id') == c.get('id')), None)
            series = leer_series_pdf(c['docs'], nuestros, ant_s)
            if series:
                c['lenex'] = series
        ant_l = next((x.get('lenex') for x in (previo or {}).get('competiciones', []) if x.get('id') == c.get('id')), None)
        if not c.get('lenex') and c['estado'] != 'terminada':
            c['lenex'] = conservar_series(ant_l)      # la FAN a veces retira un momento el enlace (al cambiar el PDF de series) o la página falla: no se pierde lo ya leído
        if c.get('estado') == 'en_curso':
            c['lenex'] = no_retroceder(c.get('lenex'), ant_l)
    previas_c = {x['id']: x for x in (previo or {}).get('competiciones', [])}
    for c in comps:      # el horario oficial: horas y sesiones correctas y las finales de la tarde aunque aún no tengan lista
        if c.get('lenex') and c.get('estado') == 'en_curso':
            try:
                c['horario'] = horario_de(c, previas_c.get(c['id']))
                aplicar_horario(c['lenex'], c['horario'], c.get('webs'))
            except Exception as e:
                print('Aviso horario oficial', c.get('titulo'), e, file=sys.stderr)
    for c in comps:      # la web nueva de la FAN va por delante de sus PDF: se rellenan las pruebas sin resultados
        if c.get('estado') == 'en_curso':
            print('API de la FAN:', c['id'], 'enlace', c.get('enlaceWeb') or 'NINGUNO', '· lenex', bool(c.get('lenex')), file=sys.stderr)
        if c.get('lenex') and 'candresultados' in (c.get('enlaceWeb') or ''):
            try:
                print('API de la FAN:', c['id'], completar_con_api(c['lenex'], c['enlaceWeb'], nuestros), 'pruebas completadas', file=sys.stderr)
            except Exception as e:
                print('Aviso API de la FAN', c.get('enlaceWeb'), e, file=sys.stderr)
    previas = {c['id']: c for c in (previo or {}).get('competiciones', [])}
    for c in comps:      # clasificación por clubes (archivo de la FAN en la página de cada competición)
        cl = clasificacion_clubes(c.get('docs'), (previas.get(c['id']) or {}).get('clubes'))
        if cl:
            c['clubes'] = cl
    for c in comps:      # competiciones cuyos PDF no dicen la longitud de la piscina (la web la necesita para comparar marcas: solo es comparable la misma piscina)
        if c.get('lenex') and not c['lenex'].get('piscina') and c['id'] in PISCINAS:
            c['lenex']['piscina'] = PISCINAS[c['id']]
    comps.sort(key=lambda c: (c['desde'], c['titulo']))
    return {'competiciones': comps}


def grupos_terminados(d):
    """Grupos ya nadados con tiempos del club → claves «id|grupo» (p.ej. «3220|FAN 1»): un grupo está terminado cuando
    todas sus pruebas tienen la clasificación publicada (cada nadador con tiempo o estado: baja, descalificado…)."""
    claves = []
    for c in d.get('competiciones', []):
        por = {}
        for p in (c.get('lenex') or {}).get('pruebas', []):
            por.setdefault(p.get('sesion') or '', []).append(p)
        for g, ps in por.items():
            hechas = all(p['filas'] and all(f.get('t') or f.get('estado') for f in p['filas']) and len({f.get('serie') for f in p['filas'] if f.get('serie')}) >= (p.get('hn') or 0) for p in ps)
            if hechas and any(f.get('rfen') and f.get('t') for p in ps for f in p['filas']):
                claves.append(f"{c['id']}|{g}")
    return claves


def archivar_parciales(d, previo=None):
    """Guarda los parciales de las carreras del club: directo.json solo tiene las competiciones de los últimos días
    y la RFEN no publica parciales, así que se van juntando aquí durante la temporada (lo lee la web: ficha y club).
    → {'c': {id: [título, desde, lugar, piscina]},
       'n': {licencia: [[id, fecha, prueba, sexo, tiempo, [acumulados… hasta el final], puesto, serie, inscripción,
                         [nombre, [acumulados], 'p'] del ganador de la prueba (en lo antiguo, de su serie) o None si ganó él]]}}
    Solo carreras individuales con tiempo y al menos dos acumulados que crecen. Lo ya guardado se conserva."""
    arch = {'c': dict((previo or {}).get('c', {})), 'n': {k: list(v) for k, v in (previo or {}).get('n', {}).items()}}
    for c in d.get('competiciones', []):
        L = c.get('lenex') or {}
        pool = {'25 m': '25m', '50 m': '50m'}.get(L.get('piscina'))
        if not pool:
            continue
        for p in L.get('pruebas', []):
            if not re.match(r'^\d+ [A-Za-zÁÉÍÓÚáéíóú]+$', p.get('nombre') or '') or not p.get('fecha'):
                continue   # relevos («4x50 …») y pruebas sin fecha
            for f in p.get('filas', []):
                rf, t, parc = str(f.get('rfen') or ''), f.get('t'), f.get('parc') or []
                if not rf.isdigit() or not t or f.get('estado'):
                    continue
                acu = [int(x) for x in parc if x] + ([] if parc and parc[-1] == t else [int(t)])
                if len(acu) < 2 or any(b <= a for a, b in zip(acu, acu[1:])):
                    continue
                arch['c'][str(c['id'])] = [c.get('titulo') or '', c.get('desde') or '', L.get('lugar') or '', pool]
                rivales = [y for y in p.get('filas', []) if y.get('t') and not y.get('estado')]   # el ganador de TODA la prueba (no solo de su serie)
                g = min(rivales, key=lambda y: y['t']) if rivales else None
                ga = g and [int(x) for x in (g.get('parc') or []) if x] + ([] if g.get('parc') and g['parc'][-1] == g['t'] else [int(g['t'])])
                gan = [(g.get('n') or '').split(' ')[0], ga, 'p'] if g and g is not f and len(ga) == len(acu) else None
                fila = [c['id'], p['fecha'], p['nombre'], p.get('sexo') or '', int(t), acu, f.get('puesto'), f.get('serie'), f.get('ins'), gan]
                L2 = arch['n'].setdefault(rf, [])
                # la misma carrera (competición, prueba, día y tiempo) se reemplaza: puesto y parciales pueden corregirse
                L2[:] = [x for x in L2 if x[:5] != fila[:5] and not (x[:4] == fila[:4] and x[7] == fila[7])] + [fila]
                L2.sort(key=lambda x: (x[1], x[2]))
    return arch


def series_de_web(w, num, grupo, nuestros=None):
    """StartList_N.pdf de la web de un grupo → {(nombre normalizado, año): (serie, calle)}.
    Los ResultList no traen serie ni calle (solo la lista de salida), y sin ellas no se puede reconstruir la carrera."""
    from pypdf import PdfReader
    pdf = PdfReader(io.BytesIO(obtener(f'{w}StartList_{num}.pdf', binario=True)))
    texto = '\n'.join(pag.extract_text() or '' for pag in pdf.pages)
    return {(norm(f['n']), f.get('nac')): (f['serie'], f['calle'], f.get('ins'), f.get('pi'), f.get('pts')) for p in leer_series_texto(texto, grupo, nuestros or {}) for f in p['filas']}


def web_de_grupo(webs, grupo):
    return webs[0] if len(webs) == 1 else next((w for w in webs if etiqueta_web(w) == grupo), None)


def relevos_validos(f):
    """¿Las postas de este equipo cuadran? Cuatro tiempos positivos que suman (casi) el tiempo final"""
    r = f.get('rel') or []
    ts = [x.get('t') for x in r]
    return len(ts) == 4 and all(t and t > 0 for t in ts) and f.get('t') is not None and abs(sum(ts) - f['t']) <= 30


def corregir_relevos_lxf(L, webs, nuestros):
    """El results.lxf de algún equipo trae parciales mal (el tiempo de una posta sale negativo o no suma): la FAN publica
    bien las postas en el ResultList (PDF) de cada prueba. Solo se descarga el PDF de las pruebas de relevos con algún equipo mal."""
    if not L or not webs:
        return
    from pypdf import PdfReader
    for p in L.get('pruebas', []):
        if not re.match(r'^\d+x\d+ ', p.get('nombre') or '') or all(relevos_validos(f) for f in p['filas'] if f.get('t')):
            continue
        w = web_de_grupo(webs, p.get('sesion')) or webs[0]
        try:
            texto = '\n'.join(pg.extract_text() or '' for pg in PdfReader(io.BytesIO(obtener(f"{w}ResultList_{p['num']}.pdf", binario=True, intentos=0))).pages)
            for q in leer_resultados_texto(texto, p.get('sesion') or '', nuestros):
                for g in q['filas']:
                    f = next((x for x in p['filas'] if x.get('t') == g.get('t') and norm(x.get('club') or '') == norm(g.get('club') or '')), None)
                    if f and len(g.get('rel') or []) == 4 and not relevos_validos(f):
                        f['rel'] = [dict(r, rfen=r.get('rfen') if r.get('rfen') != '?' else None) for r in g['rel']]
        except Exception as e:
            print('Aviso: sin ResultList de relevos', p.get('num'), e, file=sys.stderr)


def relevos_de(L):
    """Relevos de una competición leída (lenex) → [{num, nombre, sexo, cat, fecha, sesion, equipos}] para carreras/<id>.json.
    equipo: [club, tiempo, puesto, [acumulados], [[relevista, año, licencia, tiempo de su posta]], estado, categoría, serie]"""
    out = []
    for p in (L or {}).get('pruebas', []):
        if not re.match(r'^\d+x\d+ ', p.get('nombre') or ''):
            continue
        eq = [[f.get('club') or '', f.get('t'), f.get('puesto'), f.get('parc'),
               [[r.get('n'), r.get('nac'), r.get('rfen'), r.get('t'), r.get('sp')] for r in (f.get('rel') or [])], f.get('estado') or '', f.get('cat') or '', f.get('serie') or 0] + ([f['rt']] if f.get('rt') is not None else [])
              for f in p.get('filas', []) if f.get('t')]
        if len(eq) >= 2:
            out.append({'num': p.get('num'), 'nombre': p['nombre'], 'sexo': p.get('sexo') or '', 'cat': p.get('categoria') or '',
                        'fecha': p.get('fecha') or '', 'sesion': p.get('sesion') or '', 'equipos': eq})
    return out


def datos_de_rescate(previo, nuevo):
    """Competiciones que acaban de pasar a «terminada» y se han quedado SIN sus datos (carreras con serie y calle): las que se leen de listas
    en PDF (web-pdf) los pierden en cuanto la FAN las retira al terminar, y entonces ya no hay nada que guardar en carreras/ (pasó con el
    Campeonato de Andalucía de invierno, Cádiz, 3186). Se devuelve, con el mismo formato que directo.json, esas competiciones con los datos
    de la última lectura anterior (`previo`, la copia que estaba publicada), para guardarlas con guardar_carreras antes de perderlas.
    Solo las que no estén ya guardadas se escriben (guardar_carreras no reescribe una existente)."""
    if not previo:
        return None
    antes = {str(c.get('id')): c for c in previo.get('competiciones', []) if (c.get('lenex') or {}).get('pruebas')}
    out = []
    for c in (nuevo or {}).get('competiciones', []):
        p = antes.get(str(c.get('id')))
        if c.get('estado') == 'terminada' and not (c.get('lenex') or {}).get('pruebas') and p:
            out.append(dict(c, lenex=p['lenex']))
    return {'competiciones': out} if out else None


def guardar_carreras(d, carpeta, nuestros=None, series_fn=series_de_web, avisar=False):
    """Guarda, UNA vez por competición terminada, todas las carreras individuales de todos los clubes: serie, calle, tiempo,
    parciales y puesto. Un archivo por competición (carreras/<id>.json, no se vuelve a escribir) y un índice (carreras/indice.json).
    Sirve para reproducir carreras (foto finish, repetición) y comparar a cada nadador consigo mismo con el tiempo.
    filas: [serie, calle, nombre, club, año, tiempo, [acumulados], puesto, estado, rfen, color (vacío), categoría oficial de la FAN]. Devuelve los ids escritos."""
    escritos = []
    for c in d.get('competiciones', []):
        L = c.get('lenex') or {}
        ruta = os.path.join(carpeta, f"{c['id']}.json")
        if c.get('estado') == 'terminada' and L.get('pruebas') and os.path.exists(ruta):
            x = json.load(open(ruta, encoding='utf-8'))
            if x.get('relv') != 3:      # guardada antes de los relevos (1) o de los parciales de cada relevista (2): se rehacen
                x['relevos'] = relevos_de(L); x['relv'] = 3
                with open(ruta, 'w', encoding='utf-8') as fh:
                    json.dump(x, fh, ensure_ascii=False, separators=(',', ':'))
                escritos.append(c['id'])
            continue
        if c.get('estado') != 'terminada' or not L.get('pruebas') or os.path.exists(ruta):
            if avisar and c.get('estado') == 'terminada' and not os.path.exists(ruta):
                print(f"No se guarda {c['id']} ({c.get('titulo')}): sin resultados leídos de su web ({len(c.get('webs') or [])} webs)", file=sys.stderr)
            continue
        webs = c.get('webs') or ([c['web']] if c.get('web') else [])
        pruebas, completo = [], True
        for p in L['pruebas']:
            if not re.match(r'^\d+ [A-Za-zÁÉÍÓÚáéíóú]+$', p.get('nombre') or ''):
                continue   # relevos
            filas = [dict(f) for f in p.get('filas', []) if f.get('n')]   # copias: directo.json no cambia
            if filas and not all(f.get('serie') for f in filas):
                w = web_de_grupo(webs, p.get('sesion'))
                try:
                    mapa = series_fn(w, p['num'], p.get('sesion'), nuestros) if w else {}
                except Exception as e:
                    print('Aviso: sin lista de salida de la prueba', p.get('id'), e, file=sys.stderr)
                    mapa = {}
                for f in filas:
                    sc = mapa.get((norm(f['n']), f.get('nac')))
                    if sc:
                        f['serie'], f['calle'] = sc
                ok_p = all(f.get('serie') for f in filas if f.get('t'))
                completo = completo and ok_p
                if not ok_p and avisar:   # recuperación: se guardan las pruebas completas y las que no tienen sus series se saltan (con aviso)
                    print(f"  {c['id']} prueba {p.get('num')} {p['nombre']} ({p.get('sesion')}): faltan serie/calle de {sum(1 for f in filas if f.get('t') and not f.get('serie'))} de {len(filas)} nadadores (web {w})", file=sys.stderr)
                    continue
            pruebas.append({'num': p.get('num'), 'nombre': p['nombre'], 'sexo': p.get('sexo') or '', 'cat': p.get('categoria') or '',
                            'fecha': p.get('fecha') or '', 'sesion': p.get('sesion') or '',
                            'filas': [[f.get('serie') or 0, f.get('calle') or 0, f['n'], f.get('club') or '', f.get('nac'), f.get('t'),
                                       f.get('parc'), f.get('puesto'), f.get('estado') or '', f.get('rfen'), '', f.get('cat') or ''] + ([f['rt']] if f.get('rt') is not None else []) for f in filas]})
        if avisar and pruebas:
            completo = True
        if not pruebas or not completo:
            if avisar:
                print(f"No se guarda {c['id']} ({c.get('titulo')}): {'sin pruebas individuales' if not pruebas else 'falta la serie/calle de algún nadador (lista de salida no publicada o distinta)'}", file=sys.stderr)
            continue   # si falta alguna lista de salida se reintenta en la siguiente ejecución
        os.makedirs(carpeta, exist_ok=True)
        with open(ruta, 'w', encoding='utf-8') as fh:
            json.dump({'id': c['id'], 'titulo': c.get('titulo') or '', 'fecha': c.get('desde') or '', 'lugar': L.get('lugar') or '',
                       'piscina': {'25 m': '25m', '50 m': '50m'}.get(L.get('piscina'), ''), 'pruebas': pruebas, 'relevos': relevos_de(L), 'relv': 3}, fh, ensure_ascii=False, separators=(',', ':'))
        escritos.append(c['id'])
    if escritos:
        indice = {}
        for nombre in sorted(os.listdir(carpeta)):
            if nombre.endswith('.json') and nombre != 'indice.json':
                x = json.load(open(os.path.join(carpeta, nombre), encoding='utf-8'))
                indice[str(x['id'])] = [x['titulo'], x['fecha'], x['lugar'], x['piscina'], len(x['pruebas'])]
        with open(os.path.join(carpeta, 'indice.json'), 'w', encoding='utf-8') as fh:
            json.dump(indice, fh, ensure_ascii=False, separators=(',', ':'))
    return escritos


def _ics_txt(t):
    return str(t or '').replace('\\', '\\\\').replace(';', '\\;').replace(',', '\\,').replace('\n', '\\n')


WEB_CNA = url_sitio() + 'club.html'      # dirección de la web: sitio.json


def _ics_plegar(linea, ancho=70):
    """Las líneas de un .ics no deben pasar de 75 bytes: las largas se parten con CRLF y un espacio"""
    out, b = [], linea.encode('utf-8')
    while len(b) > ancho:
        corte = ancho
        while corte > 0 and (b[corte] & 0xC0) == 0x80:      # no partir un carácter de varios bytes
            corte -= 1
        out.append(b[:corte].decode('utf-8')); b = b[corte:]; ancho = 69
    out.append(b.decode('utf-8'))
    return '\r\n '.join(out)


def _partes_ics(c):

    ini, fin = c.get('inicio') or '', c.get('fin') or ''
    if len(ini) > 10:
        if len(fin) <= 10:
            h = min(23, int(ini[11:13] or 0) + 4); fin = f"{ini[:11]}{h:02d}{ini[13:16]}"
        t = [f"DTSTART:{ini[:16].replace('-', '').replace(':', '')}00", f"DTEND:{fin[:16].replace('-', '').replace(':', '')}00"]
    else:
        h = date.fromisoformat(c.get('hasta') or c['desde']) + timedelta(days=1)
        t = [f"DTSTART;VALUE=DATE:{c['desde'].replace('-', '')}", f"DTEND;VALUE=DATE:{h.strftime('%Y%m%d')}"]
    donde = ', '.join(x for x in [c.get('instalacion'), c.get('lugar')] if x)
    enlace = f"{WEB_CNA}#directo?c={c['id']}"
    partes = []
    if donde:
        partes.append('Cómo llegar: https://www.google.com/maps/search/?api=1&query=' + quote(donde))
    partes.append(f"Series, horarios y resultados en la web del club: {enlace}")
    if c.get('ambito'):
        partes.append(c['ambito'])
    return t, donde, partes, enlace


def ics_de(c):
    """Competición → evento de calendario (.ics). Se sirve como archivo de la web: el iPhone abre «Añadir al calendario» solo con enlaces a un
    archivo real (los datos incrustados en el enlace no los abre). Hora local flotante; sin hora, evento de día completo.
    Lleva la ubicación (instalación y localidad), un enlace de «Cómo llegar» (mapa) y el enlace a la competición en nuestra página."""
    t, donde, partes, enlace = _partes_ics(c)
    L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//C.N. Axarquia//estadisticas//ES', 'CALSCALE:GREGORIAN', *_evento_ics(c, t, donde, partes, enlace), 'END:VCALENDAR']
    return '\r\n'.join(_ics_plegar(x) for x in L) + '\r\n'


def _evento_ics(c, t, donde, partes, enlace):
    L = ['BEGIN:VEVENT', f"UID:cna-{c['id']}@cna-axarquia", 'DTSTAMP:20260101T000000Z', *t, f"SUMMARY:{_ics_txt(c.get('titulo'))}"]
    if donde:
        L.append(f"LOCATION:{_ics_txt(donde)}")
    L += [f"DESCRIPTION:{_ics_txt(chr(10).join(partes))}", f"URL:{enlace}", 'END:VEVENT']
    return L


CAL_SUSCRIPCION = {'CNA': 'Todas las competiciones', 'PRE': 'Prebenjamín', 'BEN': 'Benjamín', 'ALE': 'Alevín', 'INF': 'Infantil', 'JUN': 'Júnior', 'ABS': 'Absoluto'}


def calendario_de(d, cat='CNA'):
    """Calendario para SUSCRIBIRSE (un solo enlace que el móvil vuelve a leer solo): todas las competiciones del directo (o las de una categoría;
    las que no dicen categoría van en todas). Si una competición cambia de día o se cancela, el calendario del móvil se corrige solo."""
    from avisos import cats_de
    L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//C.N. Axarquia//calendario//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
         f"X-WR-CALNAME:C.N. Axarquía · {CAL_SUSCRIPCION[cat]}", 'X-WR-TIMEZONE:Europe/Madrid', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H']
    for c in sorted(d.get('competiciones', []), key=lambda x: x.get('desde') or ''):
        if not c.get('desde') or c.get('estado') == 'terminada':
            continue
        if cat != 'CNA':
            cs = cats_de(c.get('titulo'))
            if cs and cat not in cs:
                continue
        L += _evento_ics(c, *_partes_ics(c))
    L.append('END:VCALENDAR')
    return '\r\n'.join(_ics_plegar(x) for x in L) + '\r\n'


def escribir_calendarios(d, carpeta):
    """ics/CNA.ics (todas) e ics/<CAT>.ics por categoría. Solo se reescribe si cambia. Devuelve cuántos cambian."""
    n = 0
    for cat in CAL_SUSCRIPCION:
        ruta, txt = os.path.join(carpeta, f'{cat}.ics'), calendario_de(d, cat)
        if os.path.exists(ruta) and open(ruta, encoding='utf-8', newline='').read() == txt:
            continue
        os.makedirs(carpeta, exist_ok=True)
        with open(ruta, 'w', encoding='utf-8', newline='') as fh:
            fh.write(txt)
        n += 1
    return n


def escribir_ics(d, carpeta):
    """Un archivo ics/<id>.ics por cada competición próxima o en curso (solo se reescribe si cambia). Devuelve cuántos cambian."""
    n = 0
    for c in d.get('competiciones', []):
        if c.get('estado') not in ('proxima', 'en_curso') or not c.get('desde'):
            continue
        ruta, txt = os.path.join(carpeta, f"{c['id']}.ics"), ics_de(c)
        if os.path.exists(ruta) and open(ruta, encoding='utf-8', newline='').read() == txt:
            continue
        os.makedirs(carpeta, exist_ok=True)
        with open(ruta, 'w', encoding='utf-8', newline='') as fh:
            fh.write(txt)
        n += 1
    return n


def main():
    ap = argparse.ArgumentParser()
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--salida', default=os.path.join(raiz, 'directo.json'))
    ap.add_argument('--nadadores', default=os.path.join(raiz, 'cronometro', 'nadadores.json'))
    ap.add_argument('--solo-resultados', action='store_true', help='no vuelve a leer el calendario de la FAN')
    ap.add_argument('--recuperar', action='store_true', help='solo guarda en carreras/ las competiciones ya terminadas que aún no estén (foto finish de '
                    'competiciones que salieron de la ventana de directo.json antes de guardarse); no toca directo.json ni parciales.json')
    ap.add_argument('--antes', type=int, help='con --recuperar: cuántos días hacia atrás buscar competiciones (por defecto, los de siempre)')
    ap.add_argument('--volcar', help='archivo donde escribir «si» si algún grupo con nadadores del club acaba de terminar '
                    '(entonces hay que regenerar la web para que sus tiempos entren en las fichas)')
    a = ap.parse_args()
    if a.recuperar:
        global ANTES
        if a.antes:
            ANTES = a.antes
        carpeta = os.path.join(os.path.dirname(a.salida), 'carreras')
        nuevas = guardar_carreras(construir(date.today(), nuestros_de(a.nadadores), False, None), carpeta, nuestros_de(a.nadadores), avisar=True)
        print('Carreras recuperadas de las competiciones:', ', '.join(str(i) for i in nuevas) or 'ninguna')
        return
    previo = json.load(open(a.salida, encoding='utf-8')) if os.path.exists(a.salida) else None
    previo_orig = copy.deepcopy(previo)      # copia intacta para saber si hay cambios: «construir» reutiliza (y completa en su sitio) las listas de `previo`, y comparar con él mismo daba siempre «sin cambios»
    if a.volcar:   # se apunta en directo.json qué grupos ya se volcaron a las fichas, para avisar una sola vez
        d = previo or {}
        nuevos = [k for k in grupos_terminados(d) if k not in d.get('volcados', [])]
        if nuevos:
            d['volcados'] = d.get('volcados', []) + nuevos
            with open(a.salida, 'w', encoding='utf-8') as f:
                json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
        with open(a.volcar, 'w') as f:
            f.write('si' if nuevos else 'no')
        print('Grupos terminados nuevos:', ', '.join(nuevos) or 'ninguno')
        return
    hoy = date.today()
    ruta_cl = os.path.join(os.path.dirname(a.salida), 'clasif_clubes.json')
    try:
        cl0 = json.load(open(ruta_cl, encoding='utf-8')) if os.path.exists(ruta_cl) else None
        cl1 = actualizar_clasif_clubes(hoy, cl0, previo)
        if cl1 != (cl0 or {}):
            with open(ruta_cl, 'w', encoding='utf-8') as f:
                json.dump(cl1, f, ensure_ascii=False, separators=(',', ':'))
            print(f"Clasificaciones de clubes: {sum(1 for v in cl1.values() if v.get('url'))} competiciones → {ruta_cl}")
    except Exception as e:      # esto es un extra: si falla, el directo sigue igual
        print('Aviso clasificaciones de clubes', e, file=sys.stderr)
    nuevo = construir(hoy, nuestros_de(a.nadadores), (a.solo_resultados or sin_calendario_ahora(previo, datetime.now())) and previo is not None, previo)
    ruta_arch = os.path.join(os.path.dirname(a.salida), 'parciales.json')
    arch0 = json.load(open(ruta_arch, encoding='utf-8')) if os.path.exists(ruta_arch) else None
    arch = archivar_parciales(nuevo, arch0)
    if arch != arch0:
        with open(ruta_arch, 'w', encoding='utf-8') as f:
            json.dump(arch, f, ensure_ascii=False, separators=(',', ':'))
        print(f"Parciales del club: {sum(len(v) for v in arch['n'].values())} carreras → {ruta_arch}")
    carpeta_car = os.path.join(os.path.dirname(a.salida), 'carreras')
    nuevas = guardar_carreras(nuevo, carpeta_car, nuestros_de(a.nadadores))
    rescate = datos_de_rescate(previo_orig, nuevo)     # competiciones que acaban de terminar y ya no tienen sus datos: se guardan los de la última lectura
    if rescate:
        nuevas += guardar_carreras(rescate, carpeta_car, nuestros_de(a.nadadores), avisar=True)
    n_ics = escribir_ics(nuevo, os.path.join(os.path.dirname(a.salida), 'ics')) + escribir_calendarios(nuevo, os.path.join(os.path.dirname(a.salida), 'ics'))
    if n_ics:
        print(f'Calendario (.ics): {n_ics} competiciones nuevas o cambiadas')
    if nuevas:
        print('Carreras guardadas de las competiciones:', ', '.join(str(i) for i in nuevas))
    if previo and previo.get('volcados'):
        nuevo['volcados'] = previo['volcados']
    if previo_orig and {k: v for k, v in previo_orig.items() if k != 'actualizado'} == nuevo:
        print('Directo: sin cambios')
        return
    nuevo['actualizado'] = datetime.now().strftime('%Y-%m-%dT%H:%M')
    with open(a.salida, 'w', encoding='utf-8') as f:
        json.dump(nuevo, f, ensure_ascii=False, separators=(',', ':'))
    n = sum(1 for c in nuevo['competiciones'] if c.get('lenex'))
    print(f"Directo: {len(nuevo['competiciones'])} competiciones ({n} con resultados) → {a.salida} ({os.path.getsize(a.salida) / 1e3:.0f} KB)")


if __name__ == '__main__':
    main()
