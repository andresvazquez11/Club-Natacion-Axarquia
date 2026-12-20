/* Acciones de la ficha. Cada herramienta vive junto al dato que explica. */
const extrasCNA = [
 ['tendencia','Progreso por prueba'], ['carriles','Comparar dos carreras'], null,
 ['crono','Comparar tramos'], ['barras','¿Dónde destaca?'], ['medalla','Logros y crónicas'],
 ['historia','Vídeo de temporada'], ['crono','Calcular ritmos']
];
function extrasFicha(sub){
 const secciones={
   ultima:[1], avance:[0],
   resultados:[1,3], marcas:[0,7], evolucion:[5,6], progreso:[0,4],
   ranking:[4]
 };
 const ids=secciones[sub];
 if(!ids)return '';
 return `<div class="acciones-ficha ${sub==='ultima'||sub==='avance'?'dentro':'card'}">${ids.map(j=>{
   const [ic,label]=extrasCNA[j];
   return `<button type="button" class="mas" data-extra="${j}" aria-haspopup="dialog">${ico(ic)}<span>${label}</span> ›</button>`
 }).join('')}</div>`;
}
function espacioCNA(s,app,params={}){
 let root=document.createElement('section');
 const all=competicionesDe(s).flatMap(c=>c.filas).sort((a,b)=>a.fecha.localeCompare(b.fecha));
 if(!all.length){app.querySelectorAll('.acciones-ficha').forEach(x=>x.remove());return}
 const actual=all.filter(f=>f.fecha>=SEASON_NEW), last=all.at(-1), temporada=tempDe(last.fecha);
 const races=actual.length?actual:all.filter(f=>tempDe(f.fecha)===temporada);
 const total=competicionesDe(s).filter(c=>tempDe(c.fecha)===temporada).length, metros=races.reduce((a,f)=>a+parseInt(f.e),0);
 const best=a=>Math.min(...a.map(x=>x.t)), promedio=a=>a.reduce((x,y)=>x+y,0)/a.length;
 const diff=x=>(x>0?'+':x<0?'−':'')+secs(x)+' s';
 const grupos=[];
 for(const f of races){
  let g=grupos.find(g=>g.e===f.e&&g.pool===f.pool);
  if(!g){g={e:f.e,pool:f.pool,filas:[],hist:all.filter(x=>x.e===f.e&&x.pool===f.pool)};grupos.push(g)}
  g.filas.push(f);
 }
 for(const g of grupos){
  g.ini=g.filas[0].t;g.top=best(g.filas);g.delta=g.filas.length>1?100*(1-g.top/g.ini):null;
 }
 grupos.sort((a,b)=>(b.delta??-1)-(a.delta??-1));
 const rep=grupos.filter(x=>x.delta!==null),mej=rep.filter(x=>x.delta>0),pools=[...new Set(grupos.map(g=>g.pool))];
 const ct=CTOS.filter(c=>ctosDe(s,c.amb).includes(c)&&(c.ins||c.d1)>=dirHoy()).flatMap(c=>(filasCto(s,c)?.rows||[]).map(r=>({...r,c})));
 const logros=new Set(ct.filter(r=>r.nivel).map(r=>r.ev)).size;
 const nombres=extrasCNA.map(x=>x?.[1]);
 let periodo=0,referencia=1,i=0,tab=-1,anim=0,frame=0,parc=null;
 const opt=(a,k)=>a.map((v,j)=>`<option value="${j}" ${k===j?'selected':''}>${esc(v)}</option>`).join('');
 const boton=(j,t=nombres[j])=>`<button data-tab="${j}" aria-pressed="${tab===j}">${t}</button>`;
 const row=(a,b)=>`<div class="pzrow"><span>${a}</span><b>${b}</b></div>`;
 function progress(g){
 const destino=f=>cmpAttr(s,f.fecha,f.comp,g.e)+` data-marca-exacta="${f.t}" data-piscina-exacta="${g.pool}"`;
 const serie=x=>periodo===0?x.filas:periodo===1?x.hist.filter(f=>tempDe(f.fecha)==='2526'):x.hist;
 const lista=serie(g),h=lista.map(x=>x.t),min=Math.min(...h),max=Math.max(...h),ancho=Math.max(340,h.length*82),X=j=>20+j*(ancho-40)/Math.max(1,h.length-1),Y=t=>alturaTiempo(t,min,max,20,105);
 const line=(a,col,ds='')=>`<polyline points="${a.map((t,j)=>X(j)+','+Y(t)).join(' ')}" fill="none" stroke="${col}" stroke-width="2.6" stroke-dasharray="${ds}"/>`;
 const med=h.map((_,j)=>{const a=h.slice(Math.max(0,j-4),j+1).sort((a,b)=>a-b);return promedio([a[Math.floor((a.length-1)/2)],a[Math.floor(a.length/2)]])});
 return `<label>Intervalo<select id="pperiod">${opt(['Temporada '+tLbl(temporada),'25/26 · registros disponibles','Todo el registro reciente'],periodo)}</select></label><p>Primera marca y mejor registro del intervalo en la misma piscina. Única indica que solo hay un tiempo. Toca una celda para ver la serie.</p>
 <div class="pzgrid">${pools.map(pl=>{const L=grupos.filter(x=>x.pool===pl),ds=[...new Set(L.map(x=>parseInt(x.e)))].sort((a,b)=>a-b);
 return `<table><caption>Piscina ${etiquetaPiscina(pl)}</caption><tr><th>Estilo</th>${ds.map(d=>'<th>'+d+'</th>').join('')}</tr>${STROKES.map(st=>'<tr><th>'+st+'</th>'+ds.map(d=>{const x=L.find(x=>x.e===d+' '+st),f=x?serie(x):[],delta=f.length>1?100*(1-best(f)/f[0].t):null;return '<td>'+(f.length?`<button data-g="${grupos.indexOf(x)}" class="${delta>0?'plus':''}">${delta===null?'Única':delta.toFixed(1)+'%'}</button>`:'—')+'</td>'}).join('')+'</tr>').join('')}</table>`}).join('')}</div>
 <h3>${g.e} ${etiquetaPiscina(g.pool)}</h3>${h.length>1?`<svg data-recorrido="${h.length}" viewBox="0 0 ${ancho} 125" role="img" aria-label="Evolución, más rápido abajo">${line(h,'var(--link)')+line(h.map((_,j)=>Math.min(...h.slice(0,j+1))),'var(--hl)','6 3')+line(med,'var(--good)','2 4')}${h.map((t,j)=>`<g ${destino(lista[j])} tabindex="0" role="button" aria-label="${dfmt(lista[j].fecha)} · ${fmt(t)}"><circle cx="${X(j)}" cy="${Y(t)}" r="10" fill="transparent"/><circle cx="${X(j)}" cy="${Y(t)}" r="4" fill="var(--link)"/></g>`).join('')}</svg><p>Abajo = más rápido · Azul, tiempo real. Dorado, mejor acumulada. Verde, mediana móvil de hasta cinco carreras.</p>`:h.length?'Una marca disponible.':'Sin marcas para el intervalo seleccionado.'}
 ${lista.map(f=>`<button style="width:100%;text-align:left" ${destino(f)}>${row(dfmt(f.fecha)+' · '+esc(f.comp),fmt(f.t))}</button>`).join('')}${boton(1,'Comparar dos carreras ›')}`
 }
 function splits(g){
 return (parc?.n?.[s.id]||[]).filter(x=>x[2]===g.e&&parc.c[x[0]]?.[3]===g.pool&&gParcCarrera(x[5],parseInt(g.e))&&x[5].at(-1)===x[4]).sort((a,b)=>a[1].localeCompare(b[1]))
 }
 function objetivo(g){return objPriv(s.id)[g.e+'|'+g.pool]||null}
 function lanes(g){
 const arr=[],add=(n,t,d)=>{if(!t)return;const x=splits(g).find(x=>x[1]===d&&x[4]===t);arr.push({n,t,a:x?x[5]:[t]})};
 const last=g.filas.at(-1),anterior=g.hist.filter(f=>f.fecha<last.fecha).at(-1);
 add('Última · '+dfmt(last.fecha),last.t,last.fecha);
 if(anterior)add('Anterior · '+dfmt(anterior.fecha),anterior.t,anterior.fecha);
 const ref=g.hist.find(f=>f.t===best(g.hist));
 if(!arr.some(a=>a.t===ref.t))add('Mejor del registro reciente',ref.t,ref.fecha);
 add('Objetivo personal',objetivo(g));
 for(const amb of ['an','es']){
 const r=ct.find(x=>x.ev===g.e&&x.c.amb===amb&&x.min[g.pool]?.A);
 if(r)add('Mínima A · '+r.c.nombre,r.min[g.pool].A)
 }
 return arr
 }
 const segundos=t=>secs(Math.abs(t)).replace('.',',')+' s';

 const par=g=>{const a=lanes(g);return [a[0],a[referencia]||a[1]].filter(Boolean)};
 function race(g){
 const a=par(g), opciones=lanes(g).slice(1);
 if(a.length<2)return '<p>Solo hay una marca en esta piscina. Elige otra prueba o añade un tiempo objetivo para compararlo con tu marca.</p>'+boton(7,'Fijar un objetivo');
 const delta=a[0].t-a[1].t;
 return `<label>Comparar la última carrera con<select id="contra">${opt(opciones.map(x=>x.n+' · '+fmt(x.t)),a[1]===undefined?0:Math.min(referencia-1,opciones.length-1))}</select></label>
 <div class="lectura"><b>${delta===0?'Mismo tiempo en las dos calles':'La última carrera fue '+segundos(delta)+(delta<0?' más rápida':' más lenta')}</b><p>Pulsa «Ver carrera». Los dos puntos salen juntos. El que llega antes a la derecha marca el mejor tiempo.</p></div>
 ${a.map(({n,t},idx)=>row(esc(n),fmt(t))+'<div class="pzlane calle'+idx+'"><i></i></div>').join('')}
 <div class="pzbordes"><span>Salida</span><span>Meta · ${parseInt(g.e)} m</span></div>
 <input aria-label="Instante de la carrera" type="range" min="0" max="1000" value="0" id="pztime"><button id="pplay">Ver carrera</button> <output id="pzout"></output>
 <p>Simulación de 10 segundos. ${a.every(x=>x.a.length>1)?'Los pasos por cada tramo son reales. Entre ellos se estima la posición.':'Faltan tiempos intermedios. El movimiento es aproximado y solo los tiempos finales permiten comparar el resultado.'}</p>
 ${compatible(g)?boton(3,'Ver dónde cambió el tiempo ›'):''}`
 }
 function play(g,v){
 const select=v.querySelector('#contra');if(!select)return;
 select.onchange=()=>{referencia=+select.value+1;show(1)};
 const a=par(g),max=Math.max(...a.map(x=>x.t)),bar=v.querySelector('#pztime'),b=v.querySelector('#pplay');
 function paint(){
 const t=max*bar.value/1000;v.querySelector('#pzout').textContent=fmt(Math.round(t));
 v.querySelectorAll('.pzlane i').forEach((el,j)=>{const l=a[j].a,k=l.findIndex(x=>x>t),base=l[k-1]||0;el.style.left=95*(k<0?1:(k+(t-base)/(l[k]-base))/l.length)+'%'})
 }
 function stop(){cancelAnimationFrame(anim);anim=0;b.textContent=+bar.value===1000?'Volver a ver':+bar.value?'Continuar':'Ver carrera'}
 bar.oninput=()=>{stop();paint()};
 b.onclick=()=>{if(anim)return stop();if(+bar.value===1000)bar.value=0;
 const start=performance.now()-bar.value*10;b.textContent='Pausa';
 function draw(now){bar.value=Math.min(1000,(now-start)/10);paint();if(+bar.value<1000&&v.isConnected)anim=requestAnimationFrame(draw);else stop()}anim=requestAnimationFrame(draw)}
 paint()
 }
 function compatible(g){
 const [x,y]=par(g);
 return y&&x.a.length>1&&x.a.length===y.a.length
 }
 function tramos(g){
  return hayPar(g)?'<div class="lectura" data-duelo-modal></div>':
    '<p>Se necesitan dos carreras de la misma prueba y piscina con tiempos tomados a las mismas distancias.</p>'+boton(1,'Ver tiempos finales');
 }
 function hayPar(g){
  const filas=splits(g);
  return filas.some((a,i)=>filas.slice(i+1).some(b=>a[5].length===b[5].length));
 }
 function perfil(){
 const puestos=s.ev.map(e=>({e,r:e.rk?.y?.an})).filter(x=>x.r?.[1]>0).sort((a,b)=>a.r[0]/a.r[1]-b.r[0]/b.r[1]);
 const x=puestos[0],g=mej[0];
 const cards=[];
 if(x)cards.push(['Su mejor puesto en proporción al grupo',x.e.e,`Ocupa el puesto ${x.r[0]} de ${x.r[1]} en Andalucía entre los de su año.`]);
 if(g)cards.push(['Donde más ha mejorado',g.e+' · '+g.pool,`Pasó de ${fmt(g.ini)} a ${fmt(g.top)}. Recortó ${segundos(g.ini-g.top)} (${g.delta.toFixed(1).replace('.',',')} %) desde su primera marca de la temporada.`]);
 const r=rep.filter(x=>x.filas.length>=3).map(x=>({...x,rango:Math.max(...x.filas.map(f=>f.t))-x.top})).sort((a,b)=>a.rango/a.top-b.rango/b.top)[0];
 if(r)cards.push(['Resultados más regulares',r.e+' · '+r.pool,`En ${r.filas.length} carreras, la diferencia entre el tiempo más rápido y el más lento fue de ${segundos(r.rango)}.`]);
 return '<p>Temporada '+tLbl(temporada)+' · Datos del '+DATA.fecha+'</p>'+cards.map(([n,t,u])=>`<div class="lectura"><small>${n}</small><h3>${esc(t.split(' · ')[0])} ${etiquetaPiscina(t.split(' · ')[1])}</h3><p>${u}</p></div>`).join('')+(!g?'<p>Aún no hay una mejora registrada entre carreras de la misma prueba y piscina.</p>':'')+boton(0,'Ver progreso por prueba ›');
 }
 const sitios=[...new Set(races.map(f=>f.lugar).filter(x=>x&&x!=='Provincia'))];
 const puntos={'Malaga':[-4.42,36.72],'Marbella':[-4.88,36.51],'Torre Del Mar':[-4.09,36.74],'Dos Hermanas':[-5.92,37.28],'Los Barrios':[-5.49,36.18],'Madrid':[-3.70,40.42]};
 function pasaporte(){
 const count=races.filter(f=>f.pb).length,rels=(FAM_RELV.get(String(s.id))||[]).filter(R=>tempDe(R.rel.fecha)===temporada);
 return `<p>${tLbl(temporada)} · ${races.length} participaciones individuales registradas</p>
 ${[['Primera competición',total,1],['Mínima en una prueba',logros,1],['Pruebas en piscina larga',races.filter(f=>f.pool==='50m').length,1],['Cuatro estilos',new Set(races.map(f=>f.e.split(' ')[1]).filter(x=>x!=='Estilos')).size,4],['Relevos registrados',rels.length,1],['Diez mejoras',count,10],['Cien participaciones',races.length,100]].map(([n,x,t])=>row(n,x>=t?'✓ Conseguido':x+' / '+t)).join('')}
 <h3>Localidades visitadas</h3><p>Esquema geográfico aproximado · solo sedes identificadas. Selecciona un lugar para ver las marcas.</p>
 ${sitios.length?`<div class="pzmap">${sitios.map((n,j)=>{const p=puntos[n];return p?`<button data-city="${j}" style="left:${12+(p[0]+6)*32}%;bottom:${10+(p[1]-36)*18}%">${j+1}</button>`:''}).join('')}</div>
 ${sitios.map((n,j)=>`<button data-city="${j}">${j+1} · ${esc(n)}</button>`).join('')}<div id="pzcity"></div>`:'Sedes pendientes de confirmar.'}
 <h3>Crónicas</h3>${competicionesDe(s).filter(c=>tempDe(c.fecha)===temporada).map(c=>{const m=c.filas.filter(f=>f.pb).sort((a,b)=>a.dif-b.dif);return `<details><summary>${dfmt(c.fecha)} · ${esc(c.comp)}</summary><p>${c.filas.length} participaciones y ${m.length} mejoras sobre registros anteriores de la misma piscina. ${m.length?'Mayor avance en '+m[0].e+' · '+secs(m[0].dif)+' s.':''}</p>${c.filas.map(f=>row(esc(f.e)+' '+etiquetaPiscina(f.pool),fmt(f.t))).join('')}</details>`}).join('')}`
 }
 const slides=[[total,'competiciones'],[metros.toLocaleString('es-ES'),'metros individuales'],[races.length,'participaciones'],[races.filter(f=>f.pb).length,'mejoras registradas'],[sitios.length,'localidades identificadas'],[mej.length?mej[0].delta.toFixed(1)+' %':'★',mej.length?'de mejora en '+mej[0].e:'Cada carrera cuenta']];
 function replay(){
 return `<canvas id="pstory" width="810" height="1440"></canvas><div class="pzfeat"><button data-next="-1">Anterior</button><button data-next="1">Siguiente</button></div><label><input type="checkbox" id="pname"> Incluir iniciales</label> <button id="pdownload">Guardar imagen</button> <button id="pvideo">Guardar vídeo</button>`
 }
 function story(v){
 const c=v.querySelector('canvas'),x=c.getContext('2d'),[n,t]=slides[frame],grad=x.createLinearGradient(0,0,810,1440);grad.addColorStop(0,'#051936');grad.addColorStop(1,'#006d98');x.fillStyle=grad;x.fillRect(0,0,810,1440);
 for(let j=0;j<6;j++){x.fillStyle=j<=frame?'#ffda48':'#547798';x.fillRect(50+j*120,48,108,8)}
 for(let j=0;j<11;j++){x.strokeStyle='#50d7f466';x.lineWidth=7;x.beginPath();x.moveTo(0,900+32*j);x.bezierCurveTo(320,1250+j*30,490,700+j*32,810,940+j*32);x.stroke()}
 const text=(a,y,size,col='white')=>{x.fillStyle=col;x.font='bold '+size+'px Arial';x.fillText(a,52,y,705)};
 text('CNA   /   REPLAY   '+tLbl(temporada),154,44);text(v.querySelector('#pname').checked?iniciales(s.n):'MI TEMPORADA',390,38);text(n,660,190,'#ffda48');text(t,750,52);text('Club Natación Axarquía',1360,42);
 v.querySelector('#pdownload').onclick=()=>{const a=document.createElement('a');a.download='CNA-replay-'+(frame+1)+'.png';a.href=c.toDataURL();a.click()}
 }
 function ritmo(g){
 return `<p>Objetivo privado de esta piscina. Referencias orientativas para revisar con el entrenador.</p><label>Tiempo (min:seg.cc)<input id="pgoal" value="${fmt(objetivo(g)||g.top)}"></label><label>Reparto<select id="pmodel">${opt(['Uniforme','Segunda mitad un 2 % más rápida que la media','Últimos parciales','Pesos personalizados'],0)}</select></label><div id="pweights"></div><button id="psave">Guardar objetivo</button><button id="pdel">Borrar</button><div id="pcalc" aria-live="polite"></div>`
 }
 function calc(g,v){
 const q=id=>v.querySelector('#'+id),m=q('pmodel'),a=splits(g).at(-1),d=parseInt(g.e),n=d<=50?2:d/50;
 function run(){
 const t=parseCs(q('pgoal').value),z=q('pcalc');if(!t){z.textContent='Revisa el tiempo.';return false}
 let w=Array.from({length:n},(_,j)=>+m.value===1?(j<n/2?1.02:.98):1);
 if(+m.value===2){if(!a){z.textContent='Sin parciales completos.';return false}w=gParcCarrera(a[5],d).sp}
 if(+m.value===3)w=[...v.querySelectorAll('#pweights input')].map(e=>Number(e.value));
 if(w.some(x=>!Number.isFinite(x)||x<=0)){z.textContent='Usa valores positivos.';return false}
 let prev=0,sum=0;z.innerHTML=w.map((x,j)=>{sum+=x;const time=Math.round(t*sum/w.reduce((a,b)=>a+b)),r=row((j+1)*d/w.length+' m · '+fmt(time-prev),fmt(time));prev=time;return r}).join('');return t
 }
 m.onchange=()=>{q('pweights').innerHTML=+m.value===3?Array.from({length:n},(_,j)=>`<label>Peso ${j+1}<input type="number" value="1" min="0.01" step=".01"></label>`).join(''):'';run()};
 q('pweights').oninput=q('pgoal').oninput=run;q('psave').onclick=()=>{const t=run();if(t){objFijar(s.id,g.e,g.pool,t);q('pcalc').insertAdjacentHTML('afterbegin','Objetivo guardado en este dispositivo.')}};q('pdel').onclick=()=>{objFijar(s.id,g.e,g.pool,0);show(7)};run()
 }
 function show(j){
 cancelAnimationFrame(anim);anim=0;tab=j;
 const v=root.querySelector('#pzview'),g=grupos[i];
 root.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.tab===j));
 if(j<0){closeEvo();return}
 const disponibles=grupos.map((x,k)=>({x,k})).filter(({x})=>j!==3||hayPar(x));
 const elegir=[0,1,3,7].includes(j)&&disponibles.length&&(![1,3].includes(j)||parc);
 const opciones=disponibles.map(({x,k})=>`<option value="${k}" ${k===i?'selected':''}>${esc(x.e)} · ${piscinaTxt(x.pool)}</option>`).join('');
 const cuerpo=[1,3].includes(j)&&!parc?'Buscando carreras comparables…':[progress,race,null,tramos,perfil,pasaporte,replay,ritmo][j](g);
 v.innerHTML=`<div class="pztitle"><h3 id="titulo-extra">${ico(extrasCNA[j][0])}${nombres[j]}</h3><button class="close" data-tab="-1">Cerrar ✕</button></div>${j===3&&elegir?`<div class="elige-tramos">${disponibles.map(({x,k})=>`<button data-grupo="${k}" aria-pressed="${k===i}">${esc(x.e)} · ${piscinaTxt(x.pool)}</button>`).join('')}</div>`:elegir?`<label>Prueba y piscina<select id="pgroup">${opciones}</select></label>`:''}${cuerpo}`;
 v.querySelectorAll('[data-grupo]').forEach(b=>b.onclick=()=>{i=+b.dataset.grupo;show(3)});
 if(j===3&&v.querySelector('[data-duelo-modal]'))tramosDePrueba(v.querySelector('[data-duelo-modal]'),s,g.e,g.pool);
 if(j===0)v.querySelector('#pperiod').onchange=e=>{periodo=+e.target.value;show(0)};const select=v.querySelector('#pgroup');if(select)select.onchange=()=>{i=+select.value;referencia=1;show(j)};
 if(j===5&&!root.dataset.rels){root.dataset.rels='1';famCargarRelevos(s).then(()=>{if(tab===5)show(5)}).catch(()=>{})}
 if(j===1)play(g,v);if(j===7)calc(g,v);if(j===6){story(v);
 const vb=v.querySelector('#pvideo'),canvas=v.querySelector('canvas');
 vb.hidden=!window.MediaRecorder||!canvas.captureStream;
 vb.onclick=()=>{
 const stream=canvas.captureStream(24),chunks=[],rec=new MediaRecorder(stream);
 const checked=v.querySelector('#pname');checked.disabled=true;
 v.querySelectorAll('button').forEach(b=>b.disabled=true);
 rec.ondataavailable=e=>chunks.push(e.data);
 rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(!canvas.isConnected)return;
 const a=document.createElement('a');a.download='CNA-Temporada.'+(rec.mimeType.includes('mp4')?'mp4':'webm');a.href=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 v.querySelectorAll('button').forEach(b=>b.disabled=false);checked.disabled=false;vb.textContent='Guardar vídeo'};
 rec.start();const start=performance.now();
 function paint(t){const elapsed=Math.max(0,t-start);if(!canvas.isConnected||elapsed>=12000){rec.stop();return}
 frame=Math.floor(elapsed/2000);story(v);vb.textContent='Preparando '+(frame+1)+' / 6';
 const ctx=canvas.getContext('2d');ctx.fillStyle='#ffda48';ctx.fillRect(52,1390,700*elapsed/12000,7);requestAnimationFrame(paint)}
 requestAnimationFrame(paint)
 };
 v.querySelector('#pname').onchange=()=>story(v)}
 }
 function accion(ev){
 const b=ev.target.closest('button');if(!b)return;const d=b.dataset;

 if(d.tab!==undefined){if(+d.tab===1)referencia=1;show(+d.tab);if(tab>=0)document.getElementById('modal').scrollTop=0}
 if(d.g!==undefined){i=+d.g;show(0);root.querySelector(".pzgrid + h3")?.scrollIntoView({block:"center"})}

 if(d.city!==undefined)root.querySelector('#pzcity').innerHTML=races.filter(f=>f.lugar===sitios[d.city]).map(f=>row(dfmt(f.fecha)+' · '+f.e,fmt(f.t))).join('');
 if(d.next){frame=(frame+slides.length+Number(d.next))%slides.length;story(root)}
 };

 function abrir(j,trigger){
  const ev=params.ev||params.rev;
  const ult=competicionesDe(s)[0]?.filas||[];
  const idx=grupos.findIndex(x=>ev?x.e===ev:j===1&&ult.some(f=>f.e===x.e&&f.pool===x.pool));
  referencia=1;i=idx<0?0:idx;
  if(j===1&&!ev&&!trigger.closest('#res-ultima')&&grupos[i].hist.length<2){const m=grupos.findIndex(x=>x.hist.length>=2);if(m>=0)i=m}
  function preferirParciales(){
   if(j===3){const k=grupos.findIndex(hayPar);if(k>=0&&!hayPar(grupos[i]))i=k;return}
   if((j===1&&!ev&&!trigger.closest('#res-ultima'))&&!compatible(grupos[i])){
    const k=grupos.findIndex(compatible);if(k>=0)i=k
   }
  }
  if(parc)preferirParciales();
  abrirVentana(()=>{
   const modal=abrirModal(),box=modal.querySelector('.box');
   box.innerHTML='<section id="espacio"><div id="pzview"></div></section>';
   root=box.firstElementChild;
   root.onclick=accion;
   modal.setAttribute('aria-labelledby','titulo-extra');
   modal.finExtra=()=>{
    cancelAnimationFrame(anim);
    tab=-1;root.remove();modal.removeAttribute('aria-labelledby');
    if(trigger.isConnected)trigger.focus({preventScroll:true});
   };
   show(j);

   root.querySelector('.close').focus({preventScroll:true});
   const original=root;
   if([0,1,3,4,7].includes(j)&&!parc)fetch('parciales.json').then(r=>r.json()).then(p=>{
     parc=p;
     if(!original.isConnected)return;
     if(tab===j)preferirParciales();
     if([1,3].includes(tab)&&!anim)show(tab)
   }).catch(()=>{parc={};if(original.isConnected&&[1,3].includes(tab))show(tab)});
  });
 }
 app.querySelectorAll('[data-extra]').forEach(b=>b.onclick=()=>abrir(+b.dataset.extra,b));
}
