"""Indicadores verificables. El modelo solo elige índices, sin recibir nombres."""
from collections import defaultdict, Counter
import json, hashlib, urllib.request

def relatos(d,h,prev,ia=False):
    curso=d['historia'][-1]['t']
    activos={pid for pid,t in h.items() if 'AXARQ' in t.get(curso,{}).get('club','').upper()}
    # Comparamos temporadas cerradas. El tamaño de la lista puede variar.
    cambios=[]
    for pid,temps in h.items():
        if pid not in activos:continue
        provas=defaultdict(list)
        for t,datos in sorted(temps.items()):
            if t>=curso or 'AXARQ' not in datos['club'].upper():continue
            for ev,x in datos['ev'].items():
                r=x['rk'].get('es')
                if r and r[1]>=50:provas[ev].append([t,*r])
        for ev,l in provas.items():
            if len(l)<2 or l[-1][0]!=d['historia'][-2]['t']:continue
            a,b=l[0],l[-1]
            salto=a[1]/a[2]-b[1]/b[2]
            if a[1]-b[1]>=30 and salto>.12 and b[1]<=30:
                cambios.append((salto,dict(pid=pid,ev=ev,antes=a,fin=b,cursos=len(l))))
    top=[]
    for _,x in sorted(cambios,key=lambda z:-z[0]):
        if not any(w['pid']==x['pid'] for w in top):top.append(x)
        if len(top)>=5:break
    grupos=defaultdict(list)
    for key,filas in d['recs'].items():
        g,cat,ev,pl=key.split('|')
        if not filas:continue
        r=filas[0]
        if len(r[2])!=10:continue
        grupos[g+'|'+cat+'|'+pl].append(dict(pid=str(r[0]),ev=ev,fecha=r[2],t=r[1],activo=str(r[0]) in activos,n=len(filas)))
    # Para cada ranking elegimos entre una marca longeva, un líder activo y el margen más estrecho.
    opciones={};res={}
    for k,L in grupos.items():
        g,cat,pl=k.split('|')
        aptos=[x for x in L if x['n']>=3]
        if not aptos:continue
        vie=max(aptos,key=lambda x:(-int(x['fecha'][:4]),x['n']))
        cand={'vigencia':vie}
        act=[x for x in aptos if x['activo']]
        if act:cand['actual']=max(act,key=lambda x:x['fecha'])
        def margen(x):return d['recs']['|'.join([g,cat,x['ev'],pl])][1][1]-x['t']
        cand['duelo']=min(aptos,key=margen)
        res[k]=cand
        opciones[k]={tipo:[x['fecha'][:4],x['activo'],margen(x),x['n']] for tipo,x in cand.items()}
    if top:opciones['progreso']={str(i):[x['antes'][1:],x['fin'][1:],x['cursos']] for i,x in enumerate(top)}
    firma=hashlib.sha256(json.dumps(opciones,sort_keys=True).encode()).hexdigest()
    elegidos=prev.get('ia',{}) if prev.get('firma')==firma else {}
    pendientes=[k for k in opciones if k not in elegidos]
    if ia:
        for i in range(0,len(pendientes),10):
            keys=pendientes[i:i+10]
            datos={str(j):opciones[k] for j,k in enumerate(keys)}
            prompt='Elige la historia más interesante de cada grupo para familias de natación. Cada opción muestra año de la marca, si sigue compitiendo, margen en centésimas y tamaño de la lista. Prioriza marcas antiguas, márgenes de 5 centésimas o menos o líderes que siguen activos. Para opciones numéricas elige la mejor progresión nacional comparando puesto y total antes, puesto y total después y número de temporadas. Devuelve una clave por grupo. '+json.dumps(datos)
            schema={'type':'object','properties':{j:{'type':'string','enum':list(v)} for j,v in datos.items()},'required':list(datos)}
            body=dict(model='llama3.2:3b',prompt=prompt,format=schema,stream=False,options=dict(temperature=0,num_predict=250))
            try:
                req=urllib.request.Request('http://127.0.0.1:11434/api/generate',json.dumps(body).encode(),{'Content-Type':'application/json'})
                with urllib.request.urlopen(req,timeout=100) as r:val=json.loads(json.load(r)['response'])
                for j,k in enumerate(keys):
                    if val.get(str(j)) in opciones[k]:elegidos[k]=val[str(j)]
            except Exception:break
    selec={k:dict(v[elegidos.get(k,'vigencia')],tipo=elegidos.get(k,'vigencia')) for k,v in res.items()}
    iz=int(elegidos.get('progreso',0))
    if top:top.insert(0,top.pop(iz))
    return dict(firma=firma,ia=elegidos,pendiente=len(elegidos)<len(opciones),grupos=selec,progreso=top,activos=sorted(activos),curso=curso)
