import json,collections,statistics as st
C=json.load(open('comparar.json'));S=['1314','1415','1516','1617','1718','1819','1920','2021','2122','2223','2324','2425','2526','2627']
# pares: (sexo, prueba, piscina, edad al final) -> [(prev, next, temporada_next, id)]
P=collections.defaultdict(list)
for i,t in C['t'].items():
    _,_,g,y,*_=C['d'][i]
    for a,b in zip(S,S[1:-1]):
        if a in t and b in t:
            for ev in set(t[a])&set(t[b]):
                for k,pl in ((0,'25m'),(1,'50m')):
                    if t[a][ev][k] and t[b][ev][k]: P[g,ev,pl,2000+int(b[2:])-y].append((t[a][ev][k],t[b][ev][k],b,i))
def est(key,prev,target,cur=None,hasta='9999',tol=.03,mn=40):
    base=[x for x in P[key] if x[2]<hasta]
    for w in (.015,.025,.04,.06):
        n=[x for x in base if abs(x[0]/prev-1)<=w and (cur is None or cur>=prev or x[1]<=cur)]
        if len(n)>=mn: break
    if len(n)<mn: return None
    return sum(x[1]<=target for x in n)/len(n),len(n)
# prueba a ciegas: predecir 25-26 solo con lo anterior; objetivo = 1..8 % mejor que la marca previa

H=json.load(open('historial.json')); D={str(s['id']):s for s in json.load(open('../DATA.json'))['swimmers']}
def bb(L,lim):
    o={}
    for m in L:
        if m[0]<=lim: k=(m[1],m[3]); o[k]=min(o.get(k,9**9),m[2])
    return o
def casos(ss):
    out=[]
    for i,T in H['temps'].items():
        for a,s in zip(S,S[1:]):
            if s not in ss or a not in T or s not in T: continue
            A=bb(T[a]['m'],'9');cur=bb(T[s]['m'],'20'+s[:2]+'-12-22');fin=bb(T[s]['m'],'9')
            for k in A:
                if k not in fin: continue
                for m in (.99,.97,.95,.93,.9,.87):
                    if cur.get(k,9**9)<=A[k]*m: continue
                    r=est((D[i]['g'],k[0],k[1],2000+int(s[2:])-D[i]['y']),A[k],A[k]*m,cur=cur.get(k),hasta=s)
                    if r: out.append((r[0],fin[k]<=A[k]*m,i))
    return out
X=[0,.1,.2,.35,.5,.65,.8,.9,1.0001]
def fit(c):
    pts=[(0,0)]
    for a,b in zip(X,X[1:]):
        q=[x for x in c if a<=x[0]<b]
        if q: pts.append((st.mean(x[0] for x in q),max(pts[-1][1],st.mean(x[1] for x in q))))
    pts.append((1,pts[-1][1])); return pts
def cal(p,pts):
    for (a,u),(b,v) in zip(pts,pts[1:]):
        if a<=p<=b: return u+(v-u)*((p-a)/(b-a) if b>a else 0)
tr=casos({'2122','2223','2324','2425'});te=casos({'2526'})
f=fit(tr);print(len(tr),len(te),[(round(a,2),round(b,2)) for a,b in f])
b=collections.defaultdict(list)
for p,y,i in te: q=cal(p,f); b[min(4,int(q*5))].append((q,y))
for k in sorted(b): print(k*20,len(b[k]),'previsto',round(100*st.mean(x[0] for x in b[k])),'real',round(100*st.mean(x[1] for x in b[k])))
F=fit(tr+te);json.dump(F,open('../cal.json','w'));print('final',[(round(a,3),round(b,3)) for a,b in F], len({i for *_,i in tr+te}))
