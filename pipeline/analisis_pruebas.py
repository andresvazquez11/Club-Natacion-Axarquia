"""Evolución por prueba y longitud. Selección de una comparación respaldada por cifras."""
from collections import defaultdict, Counter
import hashlib, json, os, urllib.request

MODEL='llama3.2:3b'
def curso(d):
    y=int(d[:4])-(d[5:7]<'10')
    return f'{y%100:02}{(y+1)%100:02}'

def ampliar(s,temporadas,actuales,anterior):
    series=defaultdict(dict)
    carreras=defaultdict(list)
    for k,t in sorted(temporadas.items()):
        for nombre,e in t.get('ev',{}).items():
            for pl,v in e.get('pl',{}).items():
                if v and v>0:series[nombre,pl][k]=v
        for x in t.get('m',[]):
            if x[2]>0 and x[3] in ('25m','50m'):
                key=(x[1],x[3])
                carreras[key].append([x[0],x[2],x[4],k])
                series[key][k]=min(series[key].get(k,x[2]),x[2])
    recientes=defaultdict(list)
    for e in s['ev']:
        for x in e['h']:
            if x[8] or x[1]<=0:continue
            key=(e['e'],x[2])
            recientes[key].append([x[0],x[1],x[3]])
            for z in [x]+[[x[0],o[0]] for o in (x[9] if len(x)>9 else [])]:
                if not z[1] or z[1]<=0:continue
                if any(m[:2]==[z[0],z[1]] for m in carreras[key]):continue
                t=curso(z[0])
                carreras[key].append([z[0],z[1],x[3],t])
                series[key][t]=min(series[key].get(t,z[1]),z[1])
            t=curso(x[0])
            series[key][t]=min(series[key].get(t,x[1]),x[1])

    activos={(z['ev'],z['pool']):i for i,z in enumerate(actuales)}
    cache={x['hash']:x for x in anterior.get('todas',[]) if 'hash' in x}
    out=[]
    for (nombre,pl),val in sorted(series.items(),key=lambda x:(x[0][0].split(' ',1)[-1],int(x[0][0].split()[0]),x[0][1])):
        key=nombre,pl
        historial=sorted(val.items())
        marcas=sorted(carreras[key])
        i=activos.get(key)
        parc=actuales[i]['splits'] if i is not None else []
        row=dict(ev=nombre,pool=pl,anios=historial,marcas=marcas,activo=i)
        facts={}
        if len(historial)>1:
            facts['H']=[v for _,v in historial]
        recientes_ev=sorted(recientes[key])
        origen=recientes_ev if len(recientes_ev)>1 else marcas
        if len(origen)>1 and (len(recientes_ev)>1 or len(historial)==1):
            facts['C']=[x[1] for x in origen[-5:]]
        if parc:
            facts['P']=[a-b for a,b in parc]
        if len(historial)>=2 or len(marcas)>=2:
            facts['R']=[min(val.values()),historial[-1][1]]
        digest=hashlib.sha256(json.dumps([2,nombre,pl,historial,marcas,parc],ensure_ascii=False).encode()).hexdigest()
        row['hash']=digest
        row['datos']=facts
        row['n']=len(marcas)
        saved=cache.get(digest,{})
        if not saved:
            # La versión inicial solo guardaba las carreras recientes.
            previo=next((x for x in anterior.get('todas',[]) if x['ev']==nombre and x['pool']==pl),{})
            if previo.get('datos')==facts and previo.get('anios')==[list(x) for x in historial] and previo.get('marcas')==recientes_ev:
                saved=previo
        if saved.get('ia') in facts:row['ia']=saved['ia']
        out.append(row)
    return out

def inferir(batch):
    # La salida solo puede elegir entre cálculos que ya existen para esa prueba.
    props={str(i):{'type':'string','enum':list(x['datos'])} for i,x in enumerate(batch)}
    schema={'type':'object','properties':props,'required':list(props),'additionalProperties':False}
    prompt="""Ayuda a familias de natación. Cada índice es una prueba independiente. Elige la perspectiva más reveladora para cada prueba. H son las mejores marcas por temporada, C carreras recientes, P ganancia por tramo (positiva si mejora), R récord y mejor del último curso. Los tiempos se expresan en centésimas y menor es mejor. Prioriza P cuando explica cambios, H si hay mejora acumulada, R si volvió a acercarse a una marca antigua, C si destaca la última carrera. Devuelve solo la letra elegida por índice. """+json.dumps({i:x['datos'] for i,x in enumerate(batch)},separators=(',',':'))
    payload={'model':MODEL,'prompt':prompt,'format':schema,'stream':False,'options':{'temperature':0,'num_predict':300,'num_ctx':4096}}
    req=urllib.request.Request('http://127.0.0.1:11434/api/generate',json.dumps(payload).encode(),{'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=140) as r: ans=json.loads(json.load(r)['response'])
    for i,x in enumerate(batch):
        val=ans.get(str(i))
        if val in x['datos']:x['ia']=val

def completar(obj,modo,write):
    filas=[x for f in obj['fichas'].values() for x in f['todas']+f['juntas']]
    pendientes=[x for x in filas if x['datos'] and 'ia' not in x]
    print('Total',len(filas),'con comparaciones',sum(bool(x['datos']) for x in filas),'pendientes',len(pendientes),flush=True)
    if modo:
        for i in range(0,len(pendientes),12):
            try:inferir(pendientes[i:i+12])
            except Exception as e:
                print('IA no disponible. Se conservan las comparaciones numéricas.',type(e).__name__,flush=True)
                break
            if i%120==0:
                write()
                print(i+12,flush=True)
    write()
    print(Counter(x.get('ia','auto' if x['datos'] else 'referencia') for x in filas),flush=True)

def contexto(obj,swimmers):
    """Mediana de cambio entre cursos consecutivos a la misma edad de fin de curso.
    Cada compañero aporta como máximo un cambio. No se incluyen sus tiempos ni identidades."""
    from statistics import median
    personas={str(s['id']):s for s in swimmers}
    grupos=defaultdict(dict)
    def cambios():
        for pid,f in obj['fichas'].items():
            s=personas[pid]
            for z in f['todas']:
                for (k,v),(t,w) in zip(z['anios'],z['anios'][1:]):
                    if k[2:]!=t[:2]:continue
                    edad=2000+int(t[2:])-s['y']
                    if edad<6:continue
                    yield pid,z,(z['ev'],z['pool'],s['g'],edad),t,100*(v-w)/v
    # Usar como referencia solo cursos cerrados, para comparar temporadas completas.
    for pid,z,key,t,valor in cambios():
        if t<'2627':grupos[key][pid]=valor
    for pid,z,key,t,valor in cambios():
        if t!=z['anios'][-1][0] or t>='2627':continue
        muestra=[x for k,x in grupos[key].items() if k!=pid]
        if len(muestra)>=5:
            z['grupo']={'edad':key[-1],'n':len(muestra),'mediana':round(median(muestra),2),'cambio':round(valor,2)}

def juntas(filas,wr,anterior):
    # Misma operación que conv() de comunes.js, incluido Math.round.
    cache={x['hash']:x for x in anterior.get('juntas',[])}
    out=[]
    for z in filas:
        if z['pool']!='50m':continue
        ev=z['ev']
        w=wr.get(ev,{})
        if not w.get('25m') or not w.get('50m'):continue
        rows=[]
        for x in filas:
            if x['ev']!=ev:continue
            for fecha,t,c,k in x['marcas']:
                equiv=int(t*w['25m']/w[x['pool']]+0.5)
                rows.append([fecha,equiv,c,k,t,x['pool']])
        rows.sort()
        best={}
        for _,t,_,k,*_ in rows:best[k]=min(t,best.get(k,t))
        anios=sorted(best.items())
        facts={}
        if len(anios)>1:facts['H']=[t for _,t in anios]
        if len(rows)>1:
            facts['C']=[r[1] for r in rows[-5:]]
            facts['R']=[min(best.values()),rows[-1][1]]
        digest=hashlib.sha256(json.dumps([ev,rows]).encode()).hexdigest()
        row=dict(ev=ev,pool='jun',marcas=rows,anios=anios,datos=facts,hash=digest)
        ia=cache.get(digest,{}).get('ia')
        if ia in facts:row['ia']=ia
        out.append(row)
    return out
