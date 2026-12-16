"""Informe reproducible. Solo se envían a Ollama local indicadores deportivos sin identificadores."""
from analisis_pruebas import ampliar,completar,contexto,juntas
import json,sys,hashlib,urllib.request,collections,statistics,os
from pathlib import Path
base=Path(__file__).resolve().parents[1]
def leer(f):return json.loads((base/f).read_text())
d=json.JSONDecoder().raw_decode((base/'club.html').read_text().split('const DATA = ')[1])[0]
P=leer('parciales.json')
H=leer('historial.json')['temps']
def series(s):
 pid=str(s['id'])
 parc={(x[2],P['c'][str(x[0])][3],x[1],x[4]):x[5] for x in P['n'].get(pid,[]) if x[5] and x[5][-1]==x[4] and len(x[5])>1 and all(b>a for a,b in zip([0]+x[5],x[5]))}
 rows=collections.defaultdict(list)
 for e in s['ev']:
  for x in e['h']:
   if not x[8] and x[1]>0:rows[e['e'],x[2]].append([x[0],x[1],x[3]])
 if not rows:return []
 last=max(z[0] for L in rows.values() for z in L)
 inicio='2026-09-01' if last>='2026-09-01' else '2025-09-01'
 out=[]
 for (ev,pl),L in rows.items():
  L.sort()
  cur=[x for x in L if x[0]>=inicio]
  if not cur:continue
  hist=[[k,t['ev'][ev]['pl'][pl]] for k,t in sorted(H.get(pid,{}).items()) if pl in t.get('ev',{}).get(ev,{}).get('pl',{}) and k<('2627' if inicio[3]=='6' else '2526')]
  a=cur[-1];previous=[x for x in L if x[0]<a[0]]
  before=previous[-1] if previous else None
  z={'ev':ev,'pool':pl,'marks':L,'cur':cur,'history':hist,'last':a,'prev':before,'recent':a[0]==last,'splits':[]}
  if before:
   x,y=[parc.get((ev,pl,m[0],m[1])) for m in (before,a)]
   if x and y and len(x)==len(y) and int(ev.split()[0])%len(x)==0:
    z['splits']=[[b-a,d-c] for a,b,c,d in zip([0]+x,x,[0]+y,y)]
  out.append(z)
 return sorted(out,key=lambda z:(bool(z['splits']),len(z['cur'])>1,z['recent'],bool(z['prev']),len(z['history']),len(z['marks'])),reverse=True)
def scorecard(z):
 t=z['last'][1];p=z['prev'];c=z['cur'];h=z['history']
 f={'actual':t,'veces':len(c),'ultima_jornada':z['recent']}
 if p:f['mejora_ultima']=p[1]-t
 if len(c)>1:f['mejora_desde_inicio']=c[0][1]-t
 if h:f['mejora_vs_mejor_curso_anterior']=h[-1][1]-min(x[1] for x in c)
 if z['splits']:f['ganancia_por_tramo']=[x-y for x,y in z['splits']]
 return f
def infer(facts):
 choices=[str(j) for j in range(len(facts))]
 schema={'type':'object','properties':{'prueba':{'type':'string','enum':choices},'enfoque':{'type':'string','enum':['tramos','evolucion','regularidad','historia','debut']}},'required':['prueba','enfoque']}
 prompt='Eres analista de natación. Elige UNA prueba que permita a una familia entender mejor un cambio real. Valora progresos consistentes, mejoras de final pese a peor tiempo total y avances entre temporadas. Si hay parciales significativos, prioriza tramos. Evita primeras marcas si tienes comparaciones. Tiempos en centésimas. Ganancia positiva = más rápido. Devuelve índice y enfoque. '+json.dumps(dict(enumerate(facts)),ensure_ascii=False)
 payload={'model':'llama3.2:3b','prompt':prompt,'format':schema,'stream':False,'options':{'temperature':0,'num_predict':45,'num_ctx':2048}}
 req=urllib.request.Request('http://127.0.0.1:11434/api/generate',json.dumps(payload).encode(),{'Content-Type':'application/json'})
 with urllib.request.urlopen(req,timeout=90) as r: ans=json.loads(json.load(r)['response'])
 return int(ans['prueba']),ans['enfoque']
cache=base/'lecturas.json'
from relatos import relatos
anterior=leer('lecturas.json') if cache.exists() else {}
old=anterior.get('fichas',{})
obj={'fecha':d['fecha'],'fichas':{}}
for s in d['swimmers']:
 g=series(s);pid=str(s['id'])
 todas=ampliar(s,H.get(pid,{}),g,old.get(pid,{}))
 if not todas:continue
 facts=[scorecard(x) for x in g]
 sig=hashlib.sha256(json.dumps(facts).encode()).hexdigest()
 row={'curso':'2627' if any(z['last'][0]>='2026-09-01' for z in g) else '2526','g':g,'sig':sig,'lead':0,'todas':todas}
 if old.get(pid,{}).get('sig')==sig and old[pid].get('ia') and old[pid]['ia']!='debut' and (not any(z['splits'] for z in g) or g[old[pid]['lead']]['splits']):row.update({k:old[pid][k] for k in ('lead','ia')})
 if row.get('ia'):row['ia']='llama3.2:3b'
 row['juntas']=juntas(todas,d['wr'][s['g']],old.get(pid,{}))
 obj['fichas'][pid]=row
contexto(obj,d["swimmers"])
obj['club']=relatos(d,H,anterior.get('club',{}),'--ia' in sys.argv)
def write():
 tmp=cache.with_suffix('.tmp');tmp.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')));tmp.replace(cache)
write()
if '--ia' in sys.argv:
 for n,row in enumerate(obj['fichas'].values()):
  if row.get('ia') or not any(z['prev'] or z['history'] for z in row['g']):continue
  try:
   ids=[k for k,x in enumerate(row['g']) if x['splits']] or [k for k,x in enumerate(row['g']) if x['prev'] or x['history']]
   index,angle=infer([scorecard(row['g'][k]) for k in ids[:10]])
   j=ids[index]
   if not(row['g'][j]['prev'] or row['g'][j]['history']):continue
   row.update(lead=j,ia='llama3.2:3b')
   if n%10==0:print(n,flush=True);write()
  except Exception as e:print(type(e).__name__,flush=True);break
 write()
completar(obj,'--ia' in sys.argv,write)
print('Fichas',len(obj['fichas']),'IA',sum(bool(v.get('ia')) for v in obj['fichas'].values()))
