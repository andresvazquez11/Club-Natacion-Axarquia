/* La selección es local y opcional. Todas las cifras proceden de las marcas. */
let lecturaDatos, secuenciaGrafica=0;
function lecturaFicha(s,app,params={}){
 const host=app.querySelector('[data-lectura]');
 if(!host)return;
 const sec=t=>secs(Math.abs(t)).replace('.',',')+' s';
 const tiempo=t=>fmt(t);
 const piscina=z=>z.pool.replace('m',' m');
 const marca=z=>Math.min(...z.cur.map(m=>m[1]));
 const lapso=k=>k.slice(0,2)+'/'+k.slice(2);
 const curso=z=>z.last[0]>=SEASON_NEW?'26/27':'25/26';
 const nom=z=>esc(z.ev)+' '+etiquetaPiscina(z.pool);
 const dif=t=>t===0?'mismo tiempo':difH(-t);
 function lineal(puntos,etiqueta){
  const n=puntos.length;
  if(n<2)return '';
  const uid='curva'+(++secuenciaGrafica),val=puntos.map(x=>x[1]),min=Math.min(...val),max=Math.max(...val);
  const ancho=Math.max(320,n*82),x=j=>32+j*(ancho-64)/(n-1),y=t=>alturaTiempo(t,min,max,25,90);
  const coords=val.map((t,j)=>x(j)+','+y(t)).join(' ');
  return `<div class="lect-graf"><svg data-recorrido="${n}" viewBox="0 0 ${ancho} 125" role="img" aria-label="${esc(etiqueta)}. ${esc(puntos.map(p=>p[0]+' '+tiempo(p[1])).join(', '))}">
  <defs><linearGradient id="${uid}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".36"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs>
  ${[25,58,91].map(a=>`<path d="M12 ${a}H${ancho-12}" stroke="var(--surf-bd)" stroke-dasharray="3 4"/>`).join('')}
  <polygon points="32,100 ${coords} ${ancho-32},100" fill="url(#${uid})"/><polyline points="${coords}" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linejoin="round" class="lect-line" pathLength="1"/>
  ${puntos.map(([k,t],j)=>`<g><circle cx="${x(j)}" cy="${y(t)}" r="${j===n-1?5:3.5}" stroke="var(--solid)" stroke-width="1.5" fill="${j===n-1?'var(--hl)':'currentColor'}"/>${j===0||j===n-1||n<=5?`<text x="${x(j)}" y="${y(t)-10}" class="lect-value">${tiempo(t)}</text><text x="${x(j)}" y="118">${esc(k)}</text>`:''}</g>`).join('')}</svg>
  <div class="lect-caption">${etiqueta} · Abajo = más rápido</div></div>`
 }
 function lectura(z,anual=false){
  const q=z.prev,t=z.last[1],f=z.cur[0][1],h=z.history.at(-1),d=q?q[1]-t:0;
  let titulo='',texto='',graf='',contexto='';
  const tr=z.splits.map(([a,b])=>a-b);
  if(tr.length>1&&!anual){
   const k=tr.indexOf(Math.max(...tr)),paso=parseInt(z.ev)/tr.length;
   const tramo=j=>j===0?'los primeros '+paso+' m':j===tr.length-1?'los últimos '+paso+' m':'el tramo del metro '+j*paso+' al '+(j+1)*paso;
   const mejor=tr[k],peor=Math.min(...tr),p=tr.indexOf(peor);
   if(mejor>0&&peor<0){
    titulo=Math.abs(d)<=10&&k===tr.length-1?'Un final más rápido, aunque el crono apenas cambió':'Ganó '+difH(-mejor)+' en '+tramo(k);
    if(d<-10&&k===tr.length-1)titulo='Un final más rápido pese al tiempo total';
    texto='En '+tramo(p)+' tardó '+difH(Math.abs(peor))+' respecto a la carrera anterior. En '+tramo(k)+' recortó '+difH(-Math.abs(mejor))+'.';
   }else if(d>0){
    titulo='Recortó '+difH(-Math.abs(d))+' en '+esc(z.ev);
    texto=mejor>0?'El '+Math.round(mejor*100/d)+' % de la mejora llegó en '+tramo(k)+', donde ganó '+difH(-Math.abs(mejor))+'.':'';
   }else{
    titulo=d===0?'Repitió el mismo tiempo':'La mayor diferencia estuvo en '+tramo(p);
    texto=d===0?'Los tiempos de cada tramo también coinciden.':'En '+tramo(p)+' tardó '+difH(Math.abs(peor))+' respecto a la vez anterior.';
   }
   const max=Math.max(...tr.map(Math.abs),1);
   graf='<div class="lect-bars">'+tr.map((v,j)=>`<div><span>${j*paso}–${(j+1)*paso} m</span><i><em style="width:${100*Math.abs(v)/max}%;background:var(--${v>=0?'good':'lab'})"></em></i><strong>${dif(v)}</strong></div>`).join('')+'</div>';
   if(tr.length>4)graf='<details><summary>Ver los '+tr.length+' tramos</summary>'+graf+'</details>';
   contexto='Frente al '+dfmt(q[0])+' · '+dif(d)+' en total';
  } else if(h&&(anual||!q||z.cur.length<3)){
   const delta=h[1]-marca(z);
   titulo=delta>0?'Ya superó su mejor tiempo de '+lapso(h[0]):delta===0?'Igualó su mejor tiempo de '+lapso(h[0]):'A '+difH(Math.abs(delta))+' de su mejor tiempo de '+lapso(h[0]);
   texto='En '+esc(z.ev)+' pasó de '+tiempo(h[1])+' en '+lapso(h[0])+' a '+tiempo(marca(z))+' en '+curso(z)+'. '+(delta>0?'Son '+difH(-Math.abs(delta))+'.':'Se comparan las mejores marcas de cada curso.');
   const primera=z.history.slice(-4)[0],largo=primera[1]-marca(z);
   if(z.history.length>=2&&largo>0){
    titulo=difH(-Math.abs(largo))+' desde '+lapso(primera[0]);
    texto='En '+esc(z.ev)+' pasó de '+tiempo(primera[1])+' a '+tiempo(marca(z))+'. '+(delta<0?'Este curso está a '+difH(Math.abs(delta))+' de su marca de '+lapso(h[0])+'.':delta===0?'Ya igualó su mejor tiempo de '+lapso(h[0])+'.':'Ha bajado '+difH(-Math.abs(delta))+' respecto a '+lapso(h[0])+'.');
   }
   graf=lineal([...z.history.slice(-4).map(([k,v])=>[lapso(k),v]),[curso(z),marca(z)]],'Mejor marca por temporada');
  } else if(q){
   const cambio=f-t;
   titulo=d>0?'Nadó '+difH(-d)+' más rápido que la vez anterior':d===0?'Dos carreras con el mismo tiempo':cambio>0?'Sigue '+difH(-cambio)+' por debajo de su primera marca':'A '+difH(t-Math.min(...z.marks.map(m=>m[1])))+' de su mejor registro reciente';
   texto='El '+dfmt(q[0])+' hizo '+tiempo(q[1])+' y el '+dfmt(z.last[0])+' marcó '+tiempo(t)+'.';
   if(z.cur.length>=3&&cambio>0&&d>0)texto+=' Desde el inicio del curso ha recortado '+difH(-Math.abs(cambio))+'.';
   graf=lineal(z.marks.slice(-5).map(x=>[dfmt(x[0]).slice(0,5),x[1]]),'Últimas marcas');
  }else{
   titulo='Una primera referencia en '+esc(z.ev);
   texto='El '+dfmt(z.last[0])+' registró '+tiempo(t)+' en piscina de '+piscina(z)+'. Cuando repita la prueba podremos medir su evolución.';
  }
  return `<div class="lect-event">${nom(z)} · ${dfmt(z.last[0])}</div><h2>${titulo}</h2><p>${texto}</p>${graf}${contexto?`<div class="lect-caption">${contexto}</div>`:''}`
 }
 function balance(G){
  const con=G.filter(x=>x.history.length),av=con.filter(z=>marca(z)<z.history.at(-1)[1]),cur=G.flatMap(z=>z.cur);
  const actual=G[0].last[0]>=SEASON_NEW?'2627':'2526',anterior=actual==='2627'?'2526':'2425';
  const base=con.filter(z=>z.history.at(-1)[0]===anterior),mejores=av.filter(z=>base.includes(z));
  const compara=base.length?base:con,ganan=base.length?mejores:av;
  const n=compara.length,m=ganan.length;
  const frase=n?(m?'Mejoró en '+m+' de '+n+(n===1?' prueba comparable':' pruebas comparables'):'Sus tiempos frente al curso anterior'):'Ha registrado '+cur.length+(cur.length===1?' carrera':' carreras');
  const orden=[...compara].sort((a,b)=>marca(a)/a.history.at(-1)[1]-marca(b)/b.history.at(-1)[1]);

  const resumen=orden.map(z=>{
   const t=z.history.at(-1)[1]-marca(z);
   return `<a class="ir-analisis" href="${enlaceLectura(s,z)}"><span>${nom(z)}</span><strong class="${t>0?'good':''}">${dif(t)} ›</strong></a>`
  });
  const lista=resumen.slice(0,3).join('')+(n>3?`<details><summary>Ver las otras ${n-3}</summary>${resumen.slice(3).join('')}</details>`:'');
  return `<div class="lect-total"><small>Temporada ${lapso(actual)}</small><b>${frase}</b>
  ${n?`<div class="lect-ticks" aria-hidden="true">${compara.map((_,j)=>'<i class="'+(j<m?'si':'')+'"></i>').join('')}</div>
  <p>Comparamos la mejor marca de cada prueba y piscina con ${base.length?'la de '+lapso(anterior):'su último curso con datos'}.</p><div class="lect-lista">${lista}</div>`:'<p>Aún no hay marcas de otro curso en estas mismas pruebas y piscinas.</p>'}</div>`
 }
 function jornada(G){
  const C=competicionesDe(s)[0];if(!C)return '';
  const pares=C.filas.filter(f=>f.ant!=null&&f.ant>0).sort((a,b)=>a.dif-b.dif);
  const n=pares.filter(f=>f.dif<0).length,b=pares[0];
  return `<div class="lect-total"><small>Última competición · ${dfmt(C.fecha)}</small><b>${n?n+(n===1?' mejora':' mejoras')+' en '+pares.length+' pruebas comparables':C.filas.length+(C.filas.length===1?' prueba nadada':' pruebas nadadas')}</b>
  <p>${b?(n?'En '+esc(b.e)+' recortó '+difH(-Math.abs(b.dif))+' respecto a su mejor marca anterior disponible en '+piscina(b)+'.':'En '+esc(b.e)+(b.dif===0?' igualó su mejor tiempo anterior.':' quedó a '+difH(Math.abs(b.dif))+' de su mejor marca anterior disponible en '+piscina(b)+'.')):'Faltan registros anteriores de esas pruebas en la misma piscina.'}</p>
  <a class="mas" href="${fichaHref(s,'resultados')}">Ver los resultados de la jornada ›</a></div>`
 }
 if(!lecturaDatos)lecturaDatos=fetch('lecturas.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>null);
 lecturaDatos.then(data=>{
  if(!host.isConnected)return;
  const a=data?.fichas?.[s.id];
  if(!a||data.fecha!==DATA.fecha){if(host.dataset.lectura!=='marcas')host.remove();return}
  const G=a.g;
  const modo=host.dataset.lectura;
  if(modo==='marcas'){marcasAnalizadas(s,host,a,params);return}
  if(!G.length){host.remove();return}
  const z=G[a.lead]||G[0],href=enlaceLectura(s,{ev:z.ev,pool:'jun'});
  host.innerHTML=`<article class="card lectura"><header><span>${ico('tendencia')} Lo más destacado</span><small>${a.ia?'Selección con IA':'Datos del club'}</small></header>
   <div class="lect-layout"><section><div data-historia>${lectura(z)}</div>
   <a class="mas" href="${href}">Analizar todas las pruebas en Marcas ›</a></section>
   <aside>${jornada(G)}${balance(G)}</aside></div></article>`;
  const hist=host.querySelector('[data-historia]');
  const zfull=a.todas.find(x=>x.ev===z.ev&&x.pool===z.pool);
  const items=hist.querySelectorAll('.lect-graf g');
  const esAnual=hist.querySelector('.lect-graf .lect-caption')?.textContent.includes('temporada');
  const histAnual=[...z.history.slice(-4),[z.last[0]>=SEASON_NEW?'2627':'2526',marca(z)]];
  items.forEach((g,j)=>{
   const [k,t]=histAnual[j]||[];
   const r=esAnual?zfull.marcas.find(x=>x[3]===k&&x[1]===t):z.marks.slice(-5)[j];
   if(!r)return;
   g.dataset.cmp=[r[0],r[2],z.ev].join('|');g.dataset.sid=s.id;g.dataset.marcaExacta=r[1];g.dataset.piscinaExacta=z.pool;
   g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',dfmt(r[0])+' · '+tiempo(r[1])+' · Ver competición');
   const dot=g.querySelector('circle');dot.insertAdjacentHTML('beforebegin',`<rect x="${Number(dot.getAttribute('cx'))-28}" y="0" width="56" height="125" fill="transparent"/>`);
  });
  hist.querySelector('.lect-graf svg')?.setAttribute('role','group');
  // La animación del trazo y de las barras empieza cuando el gráfico se ve de verdad (al menos la mitad), no al cargar la página: si está más abajo, no se perdía el efecto
  const animados=[...host.querySelectorAll('.lect-graf,.lect-bars')];
  if(animados.length&&'IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   animados.forEach(el=>el.classList.add('lect-espera'));
   const ver=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.remove('lect-espera');ver.unobserve(e.target)}}),{threshold:.6});
   animados.forEach(el=>ver.observe(el));
  }
  hist.querySelectorAll('h2,p,.lect-event,.lect-bars>div,.lect-caption').forEach(el=>{
    const a=document.createElement('a');a.href=enlaceLectura(s,z);a.className='lect-directo';a.setAttribute('aria-label','Análisis de '+z.ev+' · '+piscina(z));el.before(a);a.append(el)
  });
 })
}
/* Análisis histórico. Cada enlace conserva la prueba y la longitud de piscina. */
function enlaceLectura(s,z){
 return fichaHref(s,'marcas')+'?analisis='+encodeURIComponent(z.ev)+'&pl='+z.pool
}
function marcasAnalizadas(s,host,a,params){
 const lista=[...new Set(a.todas.map(x=>x.ev))].map(ev=>{
  const reales=a.todas.filter(x=>x.ev===ev);
  if(piscSolo())return reales.find(x=>x.pool===piscSolo())||{ev,pool:piscSolo(),sin:true};
  return a.juntas.find(x=>x.ev===ev)||reales[0];
 });
 const formato=t=>fmt(t);
 const secsTxt=t=>secs(Math.abs(t)).replace('.',',')+' s';
 const curso=k=>k.slice(0,2)+'/'+k.slice(2);
 const nombre=x=>x.pool==='jun'?esc(x.ev)+' · equivalente en 25 m':esc(x.ev)+' '+etiquetaPiscina(x.pool);
 const ev=params.analisis||params.ev;
 const i=lista.findIndex(x=>x.ev===ev);
 if(i<0){host.textContent='Sin registros para esta prueba.';return}
 host.innerHTML=`<article class="card lectura historial-cna">
 <button class="cerrar-lectura" aria-expanded="true"><span>${ico('tendencia')} Evolución por prueba</span><small data-tipo></small>⌃</button>
 <div class="lect-pisc">${piscSeg()}</div><div data-informe aria-live="polite"></div></article>`;
 host.querySelector('.cerrar-lectura').onclick=()=>location.hash=fichaHref(s,'marcas');
 const zona=host.querySelector('[data-informe]');
 function pintar(i){
  const z=lista[i];
  if(z.sin){
   host.querySelector('[data-tipo]').textContent='';
   zona.innerHTML='<p class="empty">Sin marcas de '+esc(z.ev)+' en '+piscinaTxt(z.pool)+'. Elige la vista combinada para ver su evolución.</p>';
   return;
  }
  const L=z.marcas,A=z.anios,n=A.length,mix=z.pool==='jun';
  const valor=r=>(r[5]==='50m'?'≈ ':'')+formato(r[1]);
  const real=r=>mix?etiquetaPiscina(r[5])+(r[5]==='50m'?' '+formato(r[4]):''):'';
  const leyenda=mix?'≈ Tiempo equivalente en 25 m. Toca el punto para ver la marca real.':'Toca una marca para ver la competición.';
  const rec=z.activo==null?null:a.g[z.activo];
  const mejor=A.reduce((x,y)=>x[1]<=y[1]?x:y);
  const ref=([k,t])=>L.find(x=>x[3]===k&&x[1]===t);
  const attr=r=>r?cmpAttr(s,r[0],r[2],z.ev)+` data-marca-exacta="${r[4]??r[1]}" data-piscina-exacta="${r[5]||z.pool}"`:'';
  const link=(r,txt,cls='')=>r?`<button class="lect-link ${cls}" ${attr(r)} title="${esc(r[2])} · ${dfmt(r[0])}">${txt}</button>`:txt;
  const tiempo=r=>link(r,valor(r));
  const anual=([k,t])=>tiempo(ref([k,t]));
  const fin=A.at(-1),ini=A[0],ultimo=L.at(-1),prev=L.at(-2);
  const variacion=(t)=>t===0?'el mismo tiempo':tDif(-t);
  const tramo=(j,p)=>j*p+'–'+(j+1)*p+' m';
  const foco=z.ia||(z.datos.P?'P':n>1?'H':prev?'C':'');
  let tit='',cuerpo='',detalle='';
  if(foco==='P'&&rec?.splits?.length){
   const d=rec.splits.map(x=>x[0]-x[1]),p=parseInt(z.ev)/d.length;
   const mayor=Math.max(...d.map(Math.abs)),j=d.findIndex(x=>Math.abs(x)===mayor);
   const v=rec.prev[1]-rec.last[1];
   tit=mayor?'La mayor diferencia estuvo entre los '+j*p+' y los '+(j+1)*p+' m':'Repitió los tiempos de cada tramo';
   cuerpo=`Pasó de ${tiempo(rec.prev)} a ${tiempo(rec.last)}. En total hizo ${variacion(v)}.`;
   detalle=`<details class="lect-datos" ${d.length<=4?'open':''}><summary>Cómo cambió cada tramo</summary>${d.map((v,k)=>`<div class="lect-fila"><span>${tramo(k,p)}</span>${link(rec.last,variacion(v))}</div>`).join('')}</details>`;
  }else if(foco==='C'&&prev){
   const dif=prev[1]-ultimo[1];
   tit=dif===0?'Dos tiempos iguales':difH(-dif)+' en la última comparación';
   cuerpo=`El ${dfmt(prev[0])} registró ${tiempo(prev)} y el ${dfmt(ultimo[0])}, ${tiempo(ultimo)}.`;
   if(prev[0]===ultimo[0]){tit='Dos marcas el mismo día';cuerpo=`El ${dfmt(ultimo[0])} registró ${tiempo(prev)} y ${tiempo(ultimo)}. La diferencia fue de ${secsTxt(dif)}.`}
  }else if(foco==='R'){
   const dif=ultimo[1]-mejor[1];
   tit=dif?'A '+difH(Math.abs(dif))+' de su mejor tiempo':'La última marca iguala su mejor registro';
   cuerpo=`Su mejor tiempo fue ${anual(mejor)} en ${curso(mejor[0])}. El ${dfmt(ultimo[0])} registró ${tiempo(ultimo)}.`;
   if(!dif&&L.filter(r=>r[1]===mejor[1]).length===1)tit='Su última marca es la mejor registrada';
   if(!dif&&mix&&ultimo[5]==='50m')tit='Su último tiempo, pasado a 25 m, es el más rápido';
  }else if(n>1){
   const d=ini[1]-fin[1];
   tit=d?variacion(d)+' entre '+curso(ini[0])+' y '+curso(fin[0]):'Misma mejor marca en ambos cursos';
   cuerpo=`Pasó de ${anual(ini)} a ${anual(fin)} en ${n} temporadas con marca.`;
   if(mejor[1]<fin[1])cuerpo+=` Su mejor tiempo sigue siendo ${anual(mejor)} de ${curso(mejor[0])}.`;
  }else{
   tit='Su primera referencia';
   cuerpo=`Registró ${tiempo(ultimo)} el ${dfmt(ultimo[0])}. Con otra carrera en esta piscina podremos comparar los tiempos.`;
  }
  if(foco==='C'&&n>1&&prev){
   const cambio=ini[1]-fin[1];
   detalle=`<details class="lect-datos"><summary>Últimas dos carreras · ${variacion(prev[1]-ultimo[1])}</summary><p>${cuerpo}</p></details>`;
   tit=cambio?variacion(cambio)+' desde '+curso(ini[0]):'La misma mejor marca en '+curso(ini[0])+' y '+curso(fin[0]);
   cuerpo=`Pasó de ${anual(ini)} a ${anual(fin)} al comparar las mejores marcas de ${curso(ini[0])} y ${curso(fin[0])}.`;
  }
  const inactiva=fin[0]!=='2627';
  // Una misma jornada puede incluir varias rondas. Para la regularidad cuenta una sola vez.
  const dias=[...new Map([...L].reverse().map(r=>[r[0],r])).values()].reverse();
  const mediana=rows=>[...rows].sort((a,b)=>a[1]-b[1])[1];
  const otros=[];
  const hallazgo=(title,text)=>otros.push(`<b>${title}</b><p>${text}</p>`);
  if(dias.length>=6){
   const rec=dias.slice(-3),ant=dias.slice(-6,-3),m=mediana(ant),u=mediana(rec),dif=m[1]-u[1];
   const rango=rows=>Math.max(...rows.map(x=>x[1]))-Math.min(...rows.map(x=>x[1]));
   if(dif>0)hallazgo('Su tiempo habitual bajó '+difH(-Math.abs(dif)),`La mediana pasó de ${tiempo(m)} a ${tiempo(u)} al comparar dos grupos de tres jornadas.`,[...ant,...rec]);
   if(rango(rec)<rango(ant))hallazgo('Ahora sus tiempos se parecen más',`Entre la mejor y la peor de las últimas tres jornadas hay ${secsTxt(rango(rec))} de diferencia. En las tres anteriores había ${secsTxt(rango(ant))}.`,[...ant,...rec]);
  }
  if(dias.length>=4){
   const anteriores=dias.slice(0,-3),record=anteriores.reduce((a,b)=>a[1]<b[1]?a:b);
   const recientes=dias.slice(-3),veces=recientes.filter(r=>r[1]<=record[1]).length;
   if(veces>=2)hallazgo('Lo que era su mejor marca ya se repite',`En ${veces} de sus últimas tres jornadas igualó o mejoró ${tiempo(record)}, el mejor tiempo que tenía antes de esas tres citas.`,[record,...recientes]);
  }
  if(n>1){
   const anterior=A.at(-2);
   if(anterior[0].slice(2)===fin[0].slice(0,2)){
    const limite=ultimo[0].slice(5),orden=fecha=>(fecha.slice(0,2)>='10'?'0':'1')+fecha;
    const hasta=L.filter(r=>r[3]===anterior[0]&&orden(r[0].slice(5))<=orden(limite)).sort((a,b)=>a[1]-b[1])[0];
    if(hasta)hallazgo('A la misma altura del curso',`Hasta el ${limite.slice(3)}/${limite.slice(0,2)} su mejor tiempo en ${curso(anterior[0])} era ${tiempo(hasta)}. En ${curso(fin[0])} hizo ${anual(fin)}, ${variacion(hasta[1]-fin[1])}.`,[hasta,ref(fin)]);
   }
   const larga=ini[1]-fin[1];
   if(n>=3&&larga>0&&!['H','C'].includes(foco))hallazgo('Ha recortado '+difH(-Math.abs(larga))+' desde '+curso(ini[0]),`Comparamos la mejor marca de ${curso(ini[0])} con la de ${curso(fin[0])}. Son ${(100*larga/ini[1]).toFixed(1).replace('.',',')} % menos.`,[ref(ini),ref(fin)]);
  }
  if(z.grupo){
   const c=z.grupo,frase=t=>t===0?'sin cambio':Math.abs(t).toFixed(1).replace('.',',')+' % '+(t>0?'menos':'más');
   hallazgo('Cómo cambian los tiempos a esa edad',`Entre ${curso(A.at(-2)[0])} y ${curso(fin[0])} hizo ${frase(c.cambio)}. En ${c.n} compañeros del mismo sexo que terminaron el curso con ${c.edad} años, el cambio central fue ${frase(c.mediana)}. Solo se comparan cursos completos, la misma prueba y piscina. Es una referencia del club, no una meta.`,[ref(A.at(-2)),ref(fin)]);
  }
  if(n>=2){
   const refAnt=ref(A.at(-2)),v=A.at(-2)[1]-fin[1];
   if(v>0&&!['H','C'].includes(foco))hallazgo('Mejoró '+difH(-Math.abs(v))+' desde '+curso(A.at(-2)[0]),'Mejores registros de las dos últimas temporadas con marca.',[refAnt,ref(fin)]);
  }
  const listaMarcas=L.slice().reverse().map(r=>link(r,`<span><small>${dfmt(r[0])} ${real(r)}</small>${esc(r[2])}</span><b>${valor(r)} ›</b>`,'lect-registro')).join('');
  host.querySelector('[data-tipo]').textContent=z.ia?'Análisis con IA':prev?'Datos del club':'Una marca';
  const prueba=s.ev.find(e=>e.e===ev),sk=params.sk==='c'?'c':'y',rk=prueba?.rk?.[sk];
  const puestos=rk&&Object.keys(rk).length?`<div class="puesto-prueba">
    <small>Ranking · ${esc(scopeLbl(s,sk))} · ${fmt(marcaRk(prueba).cs)} ${etiquetaPiscina(marcaRk(prueba).pool)}${prueba.posta?' (marca individual)':''}</small>
    <div>${LV.map(([nivel,label])=>{const r=rk[nivel];return r?`<button ${rkfAttr(s,ev,nivel,sk)}><span>${label}</span><b>${r[0]}º</b> de ${r[1]} ›</button>`:''}).join('')}</div></div>`:'';
  zona.innerHTML=`${puestos}<div class="lect-layout"><section>
    <div class="lect-event">${nombre(z)} · ${L.length} ${L.length===1?'marca':'marcas'}</div>
    ${inactiva?`<p class="lect-caption">Última temporada con marca · ${curso(fin[0])}</p>`:''}
    <h2>${tit}</h2><p>${cuerpo}</p>${detalle}
    <div class="lect-graph"></div><div data-tramos-cna></div>
    ${otros.length?'<div class="lect-otros"><small>Lo que revela el histórico</small>'+otros[0]+'</div>':''}
    <details class="lect-datos"><summary>Cómo se ha analizado</summary><p>${z.ia?'La IA eligió qué comparación destacar a partir de los tiempos de esta prueba. ':''}El club calcula las diferencias con las marcas registradas ${mix?'convertidas a 25 m':'en piscina de '+piscinaTxt(z.pool)}. Las temporadas sin tiempo se omiten. Datos del ${DATA.fecha}.</p>${mix?convNota(s.g,z.ev,(L.filter(r=>r[5]==='50m').at(-1)||[])[4]):''}</details>
    </section><aside><div class="lect-total"><small>Mejor marca por temporada</small>
    <div class="lect-lista">${A.slice().reverse().map(([k,t])=>link(ref([k,t]),`<span>${curso(k)} ${real(ref([k,t]))} ${t===mejor[1]?(mix&&ref([k,t])?.[5]==='50m'?' · Mejor calculado':' · ★ Mejor'):''}</span><strong>${valor(ref([k,t]))} ›</strong>`)).join('')}</div>
    <details class="lect-datos" ${n===1?'open':''}><summary>Todas las carreras (${L.length})</summary>${listaMarcas}</details></div></aside></div>`;
  function grafica(anualVista){
   const pts=anualVista?A.map(([k,t])=>[curso(k),t,ref([k,t])]):L.map(r=>[dfmt(r[0]),r[1],r]);
   const graf=zona.querySelector('.lect-graph');
   if(pts.length<2){graf.innerHTML='';return}
   const width=Math.max(200,graf.clientWidth),total=pts.length;
   const visibles=Math.min(total,Math.max(2,Math.floor(width/(mix?74:68))));
   const paso=width/visibles,size=paso*total,limite=total-visibles;
   const v=pts.map(x=>x[1]),mn=Math.min(...v),mx=Math.max(...v),uid='hist-'+(++secuenciaGrafica);
   const X=j=>(j+.5)*paso,Y=t=>alturaTiempo(t,mn,mx,34,112);
   const coords=pts.map(([,t],j)=>X(j)+','+Y(t)).join(' ');
   graf.innerHTML=`<div class="lect-nav">${n>1&&L.length>n?['Por temporada','Cada carrera'].map((l,k)=>`<button type="button" aria-pressed="${anualVista===(k===0)}" data-serie="${k}">${l}</button>`).join(''):`<b>${anualVista?'Mejor marca por temporada':'Cada carrera'}</b>`}</div>
    <div class="tramo-info"><span></span><b></b></div>
    <div class="lect-scroll lect-graf" tabindex="0" aria-label="Historial de ${esc(z.ev)}">
    <div style="width:${size}px;position:relative">
    <svg viewBox="0 0 ${size} 152" aria-label="Tiempos de ${esc(z.ev)} en ${mix?'equivalente de 25 m':piscinaTxt(z.pool)}">
    <defs><linearGradient id="${uid}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs>
    ${[34,73,112].map(y=>`<path d="M0 ${y}H${size}" stroke="var(--surf-bd)" stroke-dasharray="3 4"/>`).join('')}
    <polygon points="${X(0)},123 ${coords} ${X(total-1)},123" fill="url(#${uid})"/>
    <polyline points="${coords}" stroke="currentColor" fill="none" stroke-width="2.6" stroke-linejoin="round" class="trazo-cna"/>
    ${pts.map(([k,t,r],j)=>`<g ${attr(r)} tabindex="0" role="button" aria-label="${esc(k)} · ${valor(r)} · Ver competición">
    <rect x="${j*paso}" y="0" width="${paso}" height="152" fill="transparent"/><circle cx="${X(j)}" cy="${Y(t)}" r="5" stroke="var(--solid)" stroke-width="2" fill="${t===mn?'var(--hl)':'currentColor'}"/>
    <text x="${X(j)}" y="${Y(t)-13}" class="lect-value" style="font-size:${Math.min(13,paso/(valor(r).length*.65+1))}px">${valor(r)}</text><text x="${X(j)}" y="144" style="font-size:11px">${k}</text></g>`).join('')}

    </svg>
    ${limite?pts.map((_,j)=>`<i class="ancla-cna" style="left:${j*paso}px"></i>`).join(''):''}</div></div>
    ${limite?`<div class="recorre-cna"><button aria-label="Ver anteriores">‹</button>
     <div><svg viewBox="0 0 ${size} 152" preserveAspectRatio="none" aria-hidden="true"><polyline points="${coords}" stroke="currentColor" fill="none" stroke-width="1.7" vector-effect="non-scaling-stroke"/></svg>
     <i style="width:${100*visibles/total}%"></i><input aria-label="Recorrer historial" type="range" min="0" max="${limite}" value="${limite}"></div>
     <button aria-label="Ver siguientes">›</button></div>
     <div class="tramo-pie"><span>Desliza para ver más</span><button>Últimas ›</button></div>`:''}
    <div class="lect-caption">Abajo = más rápido · ${leyenda}</div>`;
   graf.querySelectorAll('[data-serie]').forEach(b=>b.onclick=()=>grafica(b.dataset.serie==='0'));
   const scroll=graf.querySelector('.lect-scroll'),info=graf.querySelector('.tramo-info');
   const rango=graf.querySelector('input'),botones=graf.querySelectorAll('.recorre-cna button');
   const ultimas=graf.querySelector('.tramo-pie button');
   const mover=j=>scroll.scrollLeft=j*paso;
   function actualizar(){
    const inicio=Math.min(limite,Math.max(0,Math.round(scroll.scrollLeft/paso))),fin=inicio+visibles-1;
    const d=v[inicio]-v[fin];
    info.firstChild.textContent=pts[inicio][0]+' – '+pts[fin][0];
    info.lastChild.textContent=variacion(d);
    info.lastChild.classList.toggle('good',d>0);
    if(!limite)return;
    rango.value=inicio;
    const texto=(inicio+1)+'–'+(fin+1)+' de '+total;
    rango.setAttribute('aria-valuetext',texto);
    rango.previousElementSibling.style.left=100*inicio/total+'%';
    botones[0].disabled=!inicio;
    botones[1].disabled=ultimas.disabled=inicio===limite;
    ultimas.textContent=inicio===limite?texto:'Últimas ›';
   }
   if(limite){
    botones[0].onclick=()=>mover(+rango.value-visibles+1);
    botones[1].onclick=()=>mover(+rango.value+visibles-1);
    ultimas.onclick=()=>mover(limite);
    rango.oninput=()=>mover(+rango.value);
    scroll.onscroll=actualizar;
    mover(limite);
   }
   actualizar();
   destelloCNA(graf.querySelector('.trazo-cna'),scroll);
  }
  const ajuste=new ResizeObserver(()=>{
   if(!zona.isConnected){ajuste.disconnect();return}
   if(grafAncho!==zona.querySelector('.lect-graph').clientWidth){
    grafAncho=zona.querySelector('.lect-graph').clientWidth;
    grafica(zona.querySelector('[data-serie="0"]')?.getAttribute('aria-pressed')==='true');
   }
  });
  let grafAncho=zona.querySelector('.lect-graph').clientWidth;
  ajuste.observe(zona.querySelector('.lect-graph'));
  window.addEventListener('hashchange',()=>ajuste.disconnect(),{once:true});
  grafica(false)
  tramosDePrueba(zona.querySelector("[data-tramos-cna]"),s,z.ev);
 }
 bindPisc(host);
 host.closest('#app')?.querySelectorAll('[data-pisc] button').forEach(b=>b.addEventListener('click',()=>{
  history.replaceState(null,'',enlaceLectura(s,{ev,pool:b.dataset.v==='jun'?'jun':b.dataset.v+'m'}));
 },{capture:true}));
 pintar(i);
}

/* Dónde estaba en pantalla la fila de prueba que se acaba de tocar: al abrirse, queda en ese mismo sitio y el análisis se despliega hacia abajo (sin saltar) */
let FILA_TOCADA=null;
function prepararFilas(app,s,p){
 const ev=p.analisis||p.ev,base=fichaHref(s,'marcas'),otras=app.querySelector('[data-otras]');
 if(!otras)return;
 const filas=[...app.querySelectorAll('section [data-fila]')];
 const volver=app.dataset.ultimaFila;
 app.dataset.ultimaFila=ev||'';
 function configurar(f){
  const nombre=f.dataset.fila,abierta=nombre===ev;
  const destino=abierta?base:base+'?ev='+encodeURIComponent(nombre);
  f.setAttribute('aria-expanded',String(abierta));
  f.addEventListener('click',()=>{FILA_TOCADA={n:nombre,top:f.getBoundingClientRect().top,t:Date.now()}},{capture:true});
  if(f.tagName==='A')f.href=destino;
  else{
   f.onclick=()=>location.hash=destino;
   f.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();f.click()}};
  }
  if(abierta){
   const e=s.ev.find(x=>x.e===ev);
   const html=`<div class="informe-fila"><div data-lectura="marcas">Cargando evolución…</div>
    ${e?`<details class="mas-prueba" open><summary>Parciales, comparación y ranking</summary>
     <div class="pr-acc"><a class="chip" href="#comparar?ids=${s.id}&ev=${encodeURIComponent(ev)}">Comparar esta prueba</a>
     <a class="chip" href="${fichaHref(s,'ranking')}?rev=${encodeURIComponent(ev)}">Rivales y ranking</a>
     <a class="chip" href="${fichaHref(s,'evolucion')}?hev=${encodeURIComponent(ev)}">Por temporadas</a></div>
     <div data-parc-host></div></details>`:''}
    <a class="mas" href="${base}">Cerrar evolución y volver a las marcas ↑</a></div>`;
   f.insertAdjacentHTML('afterend',f.tagName==='TR'?`<tr class="fila-detalle"><td colspan="8">${html}</td></tr>`:html);
   if(e)pintarParcFicha(app,s,ev,p.c);
  }
  if(abierta||(!ev&&volver===nombre))requestAnimationFrame(()=>{
   if(!f.isConnected)return;
   const tabs=app.querySelector('.ficha-tabs');
   const top=(parseFloat(getComputedStyle(tabs).top)||58)+tabs.offsetHeight+12;
   let quiero=top;      // sin toque previo (llega por un enlace): la fila justo bajo las pestañas
   if(FILA_TOCADA&&FILA_TOCADA.n===nombre&&Date.now()-FILA_TOCADA.t<4000)      // tocada en la lista: se queda donde estaba, sin pasar de las pestañas ni del 40 % de la pantalla
    quiero=Math.min(Math.max(FILA_TOCADA.top,top),Math.max(top,innerHeight*0.4));
   FILA_TOCADA=null;
   window.scrollBy(0,f.getBoundingClientRect().top-quiero);
   if(!ev)f.focus({preventScroll:true});
  });
 }
 filas.forEach(configurar);
 if(!lecturaDatos)lecturaDatos=fetch('lecturas.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>null);
 lecturaDatos.then(data=>{
  if(!otras.isConnected)return;
  const a=data?.fichas?.[s.id];
  if(!a||data.fecha!==DATA.fecha){
   const e=s.ev.find(x=>x.e===ev),host=app.querySelector('[data-lectura]');
   if(host&&e)host.innerHTML=evolucionHTML(s,e);
   return;
  }
  const nombres=[...new Set(a.todas.map(x=>x.ev))].filter(n=>!filas.some(f=>f.dataset.fila===n));
  if(!nombres.length)return;
  otras.innerHTML=`<details class="card mas-prueba" ${nombres.includes(ev||volver)?'open':''}><summary>Otras pruebas del historial (${nombres.length})</summary>
   ${nombres.map(n=>`<a class="fam-fila" data-fila="${esc(n)}"><b>${esc(n)}</b><span>Ver evolución ›</span></a>`).join('')}</details>`;
  otras.querySelectorAll('[data-fila]').forEach(configurar);
  if(nombres.includes(ev))marcasAnalizadas(s,otras.querySelector('[data-lectura]'),a,p);
 });
}

// Se utilizan únicamente pasos cronometrados. Las equivalencias de piscina no sirven para parciales.
function tramosDePrueba(host,s,ev,solo=piscSolo()){
 cargarParciales().then(P=>{
  if(!host.isConnected)return;
  const grupos=new Map(),dist=parseInt(ev);
  for(const x of P.n?.[s.id]||[]){
   if(x[2]!==ev)continue;
   const c=P.c?.[x[0]],r=gParcCarrera(x[5],dist);
   if(!c||!r||!['25m','50m'].includes(c[3])||x[5].at(-1)!==x[4]||(solo&&solo!==c[3]))continue;
   const key=c[3]+' · '+r.paso+' m';
   if(!grupos.has(key))grupos.set(key,[]);
   const lista=grupos.get(key);
   if(!lista.some(y=>y.id===x[0]&&y.t===x[4]&&y.d===x[1]))
    lista.push({...r,d:x[1],t:x[4],id:x[0],nom:c[0],pool:c[3]});
  }
  const series=[...grupos.values()].map(l=>l.sort((a,b)=>a.d.localeCompare(b.d)))
   .sort((a,b)=>Number(b.length>1)-Number(a.length>1)||b.at(-1).d.localeCompare(a.at(-1).d));
  if(!series.length)return;
  const n=t=>fmt(t),dif=t=>!t?'Igual':difH(t);
  const enlace=(r,txt)=>`<button class="lect-link" ${cmpAttr(s,r.d,r.nom,ev)} data-marca-exacta="${r.t}" data-piscina-exacta="${r.pool}" title="${esc(r.nom)} · ${dfmt(r.d)}">${txt}</button>`;
  // Una misma posición de la carrera siempre se compara con esa posición.
  function historia(l){
   const b=l.at(-1),a=l.at(-2),paso=b.paso;
   const titulo=`<div class="tr-cab">${ico('crono')} ${esc(ev)} ${etiquetaPiscina(b.pool)}</div>`;
   if(!a)return `<section class="cna-tramos">${titulo}<p>El ${enlace(b,dfmt(b.d))} completó los últimos ${paso} m en ${enlace(b,n(b.sp.at(-1)))}. Cuando nade otra carrera de esta prueba con tiempos por tramo, saldrá aquí su <b>carrera ideal</b>: la suma de su mejor tiempo en cada tramo.</p></section>`;
   const d=b.t-a.t,final=b.sp.at(-1)-a.sp.at(-1);
   const segundos=t=>tSeg(t);
   const titular=Math.abs(d)<=10&&final<0?'Casi el mismo tiempo, mejor final':
    d===0?'Repitió el tiempo final':d<0?'Bajó '+difH(d)+' en la última carrera':'Tardó '+difH(d)+' en la última carrera';
   const primero=b.sp[0]-a.sp[0];
   const cambio=t=>t?dif(t):'el mismo tiempo';
   const frase=b.sp.length===2?`En los primeros ${paso} m tardó ${cambio(primero)} y en los últimos ${paso} m, ${cambio(final)}.`:
    `En los últimos ${paso} m tardó ${cambio(final)} respecto a la carrera anterior.`;
   const mitad=r=>r.sp.slice(0,r.sp.length/2).reduce((x,y)=>x+y,0);
   const pares=b.sp.length%2===0;
   const suma=xs=>xs.reduce((x,y)=>x+y,0);
   // Tendencia por mitades: promedio del primer bloque frente al del último.
   const tam=Math.floor(l.length/2),media=(lista,fn)=>suma(lista.map(fn))/lista.length;
   const delta=fn=>Math.round(media(l.slice(-tam),fn)-media(l.slice(0,tam),fn));
   const iz=delta(mitad),der=delta(r=>r.t-mitad(r));
   const origen=iz===der?(iz<0?'Mejoró por igual en ambas mitades':'Las dos mitades cambiaron por igual'):
    Math.min(iz,der)<0?'La mayor mejora estuvo en la '+(iz<der?'primera':'segunda')+' mitad':'El tiempo aumentó más en la '+(iz>der?'primera':'segunda')+' mitad';
   const ganadores=b.sp.map((_,k)=>l.reduce((r,x)=>x.sp[k]<r.sp[k]?x:r));
   const ideal=suma(ganadores.map((r,k)=>r.sp[k])),mejor=l.reduce((r,x)=>x.t<r.t?x:r);
   const mejorCierre=l.reduce((r,x)=>x.sp.at(-1)<r.sp.at(-1)?x:r);
   const tendencia=mejorCierre===b?'Fue su mejor cierre de estas carreras.':`Su cierre más rápido fue el ${enlace(mejorCierre,dfmt(mejorCierre.d))}, en ${enlace(mejorCierre,n(mejorCierre.sp.at(-1)))}.`;
   const periodo=tam===1?'De la primera a la última':'Media de las '+tam+' primeras frente a las '+tam+' últimas';
   const historiaLarga=l.length>2&&pares;
   const misma=ganadores.every(r=>r===mejor)||ideal===mejor.t;
   return `<section class="cna-tramos">${titulo}
    <h3>${titular}</h3>
    <p>${frase}${Math.abs(d)<=10&&final<0&&d?' La diferencia final fue de solo '+segundos(d)+'.':''}</p>
    <div class="tr-citas">${enlace(a,dfmt(a.d)+' · '+n(a.t))} → ${enlace(b,dfmt(b.d)+' · '+n(b.t))}</div>
    ${historiaLarga?`<div class="tr-bloque"><b>¿Qué cambió en las ${l.length} carreras?</b>
    <p>${periodo}, ${origen.toLowerCase()}. ${tendencia}</p>
    <div class="tr-mitad"><span>Primeros ${dist/2} m</span><b class="${iz<0?'good':''}">${cambio(iz)}</b></div>
    <div class="tr-mitad"><span>Últimos ${dist/2} m</span><b class="${der<0?'good':''}">${cambio(der)}</b></div></div>`:''}
    <div class="tr-bloque"><b>Carrera ideal</b><strong>${n(ideal)}</strong>
    <p>${misma?'El '+enlace(mejor,dfmt(mejor.d))+' ya hizo todos sus mejores tramos en la misma carrera.':'Sumando el mejor tiempo de cada tramo, habría hecho '+difH(ideal-mejor.t)+' respecto a su mejor carrera de este grupo ('+enlace(mejor,n(mejor.t))+').'}</p>
    ${ganadores.length>4?'<details><summary>Ver los '+ganadores.length+' tramos</summary>':''}${ganadores.map((r,k)=>`<div class="tr-ideal"><span>${k*paso}–${(k+1)*paso} m</span>${misma?'':enlace(r,dfmt(r.d))}${enlace(r,n(r.sp[k]))}</div>`).join('')}
    ${ganadores.length>4?'</details>':''}<small>Suma teórica de tiempos reales. No es una predicción.</small></div></section>`;
  }
  host.innerHTML=series.map(historia).join('');
 });
}
