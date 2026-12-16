'use strict';
let datos=null, perfil=null, lectura=Promise.resolve(), revision=0;
function invalidar(){
  perfil=null;
  document.querySelector('#bGuardar').classList.add('hide');document.querySelector('#bDescarga').classList.add('hide');
  document.querySelector('#estado').textContent='';
}
async function proponer(file,id){
 const aviso=document.querySelector('#avisoAuto');
 aviso.textContent='Buscando el pitido en el móvil…';
 let ac;
 try{
  if(file.size>128*1024*1024||V.duration>300)throw Error();
  ac=new (window.AudioContext||window.webkitAudioContext)();
  const audio=await ac.decodeAudioData(await file.arrayBuffer());
  if(id!==revision)return;
  const mezcla=new Float32Array(Math.min(audio.length,audio.sampleRate*41));
  for(let c=0;c<audio.numberOfChannels;c++){
   const canal=audio.getChannelData(c);
   for(let j=0;j<mezcla.length;j++)mezcla[j]+=canal[j]/audio.numberOfChannels;
  }
  const candidatos=buscarSalida(mezcla,audio.sampleRate,V.duration-SEL.f.t/100);
  aviso.dataset.senales=JSON.stringify(candidatos);
  if(candidatos.length!==1){
   aviso.textContent=candidatos.length?'Hay varios pitidos. Elige la salida.':'No se distingue un pitido claro. Marca la salida.';
   return;
  }
  SALIDA=candidatos[0].seg;
  V.pause();V.currentTime=SALIDA;info();
  aviso.textContent='Posible pitido en '+f2(SALIDA)+' s. Comprueba la llegada antes de guardar.';
 }catch(e){if(id===revision)aviso.textContent='No he podido leer el pitido. Marca la salida en el vídeo.'}
 finally{if(ac)ac.close().catch(()=>{})}
}
document.querySelector('#seguir').onclick=async function(){
 actualizar(); if(this.disabled)return; V.pause(); $('#zona').inert=true;
 const id=++revision,estado=document.querySelector('#tipoAnalisis');
 this.disabled=true;
 estado.textContent='Analizando en Modal… Mantén la pantalla encendida.';
 try{
  const resp=await fetch(API+'/procesar',{method:'POST',headers:{'X-Codigo':codigo,Consentimiento:'si',Inicio:String(SALIDA),Duracion:String(SEL.f.t/100)},body:document.querySelector('#file').files[0]});
  if(!resp.ok)throw Error();
  const r=await resp.json();if(revision!==id)return;
  datos={...r,id:CID,serie:SEL.s,calle:SEL.f.calle,tiempo:SEL.f.t,dist:SEL.p.dist};
  invalidar();sincronizar();
 }catch(e){if(id===revision)estado.textContent='No se pudo seguir al nadador. Puedes crear el vídeo con los resultados oficiales.'}
 finally{limpiar();await saldo(codigo).catch(()=>{});$('#zona').inert=false;actualizar()}
};
function sincronizar(){
  perfil=null;
  const avisoTipo=document.querySelector('#tipoAnalisis');
  avisoTipo.textContent=SALIDA==null?'':'Vídeo con cronómetro, resultados y repetición. Posiciones estimadas por tiempos.';
  const a=datos;
  if(!a || !SEL || SALIDA==null || a.id!==CID || a.serie!==SEL.s || a.calle!==SEL.f.calle ||
     a.tiempo!==SEL.f.t || a.dist!==SEL.p.dist)return;
  const t=a.inicio+ a.turn/a.hz-SALIDA, fin=a.tiempo/100;
  if(t<1||t>fin-1||Math.abs(SALIDA-a.inicio)>1.5)return;
  const tramos=[], topes=[0,t,fin];
  for(let parte=0;parte<2;parte++){
    const t0=topes[parte],t1=topes[parte+1],dir=parte?-1:1;
    const ts=[t0],pesos=[];
    // Desplazamiento horizontal compensado. Suavizamos los ciclos de brazada
    // sin mezclar el sentido de ida y vuelta. El giro queda anclado a 25 m.
    for(let i=0;i<a.points.length-1;i++){
      const s=a.inicio+i/a.hz-SALIDA;
      if(s<t0||s>=t1)continue;
      pesos.push(dir*(a.points[i+1][0]-a.points[i][0]-a.camera[i])*a.hz);
      ts.push(Math.min(t1,s+1/a.hz));
    }
    if(!pesos.length)return;
    ts[ts.length-1]=t1;
    const media=pesos.reduce((x,y)=>x+y,0)/pesos.length;
    if(!(media>0))return;
    const sum=[0];
    pesos.forEach((v,i)=>{
      const local=pesos.slice(Math.max(0,i-2),i+3);
      const vel=local.reduce((x,y)=>x+y,0)/local.length;
      const peso=Math.max(.08,Math.min(2.4,vel/media));
      sum.push(sum[i]+peso*(ts[i+1]-ts[i]));
    });
    tramos.push({ts,metros:sum.map(s=>a.dist/2*(parte+s/sum[sum.length-1]))});
  }
  perfil={a,t,tramos};
  avisoTipo.textContent='Seguimiento disponible. La barra usa el movimiento del vídeo. El viraje y los metros son estimados.';
}
function interpolar(xs,ys,x){
  let lo=0,hi=xs.length-1;
  if(x<=xs[0])return ys[0]; if(x>=xs[hi])return ys[hi];
  while(hi-lo>1){const k=(hi+lo)>>1;if(xs[k]<=x)lo=k;else hi=k;}
  return ys[lo]+(ys[hi]-ys[lo])*(x-xs[lo])/(xs[hi]-xs[lo]);
}
function posicion(t){
  if(!perfil)return null;
  const {a}=perfil,q=(t+SALIDA-a.inicio)*a.hz;
  if(q<0||q>a.points.length-1||t>a.tiempo/100)return null;
  const i=Math.floor(q),j=Math.min(i+1,a.points.length-1);
  return a.points[i].map((x,k)=>x+(q-i)*(a.points[j][k]-x));
}
const escudo=new Image();escudo.src='../logo_cna.png';
const mar='#06152a', banda='#102945', oro='#ffdc35', hielo='#edf7ff', celeste='#57e1ff', gris='#adc6df';
function medidas(){
  const vertical=VW<VH;
  const vw=vertical?760:1080,vh=vertical?Math.min(1500,Math.round(vw*VH/VW/2)*2):608;
  const vx=vertical?0:328, vy=94;
  return {vertical,vx,vy,vw,vh,W:vertical?760:1440,H:vy+vh+(vertical?570:198)};
}
function ilustrar(c,m,clock,rep=false){
  const {W,H,vx,vy,vw,vh,vertical}=m, f=SEL.f, dist=SEL.p.dist;
  const fin=f.t/100,t=Math.max(0,Math.min(clock,fin)),final=clock>=fin;
  const a=perfil?.a, b=distEn(f,dist,t), rival=RIVALES.find(o=>o!==f&&o.t>0&&!o.estado);
  const nombre=o=>o.n.split(' ')[0];
  const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const txt=(x,y,str,size,col=hielo,max=400,align='left')=>T(c,str,x,y,'bold '+size+'px Arial',col,align,max);
  const calle=(x,y,num,col)=>{txt(x,y,'calle',13,col);txt(x+34,y,String(num),18,col)};
  c.save();c.textBaseline='middle';
  box(0,0,W,vy,mar);box(0,vy,vx,vh,mar);box(vx+vw,vy,W-vx-vw,vh,mar);
  box(0,vy+vh,W,H-vy-vh,mar);
  if(escudo.naturalWidth)c.drawImage(escudo,20,14,64,64);
  txt(100,28,vertical?SEL.p.nombre+'  ·  Serie '+SEL.s:(a?.lugar||'C.N. Axarquía')+'   /   '+(a?.fecha||FECHA),17,celeste,410);
  txt(100,64,f.n,vertical?26:33,hielo,400);
  if(!vertical){
    txt(538,28,TIT,17,gris,552);
    txt(538,64,SEL.p.nombre+'   ·   Serie '+SEL.s+'   ·   Calle '+f.calle,23,hielo,560);
  }
  txt(W-305,49,final?'META':'RELOJ',16,gris,80);
  txt(W-26,49,fmtS(t)+' s',44,final?oro:hielo,210,'right');
  const top=vertical?vy+vh+8:vy, ancho=vertical?W-32:296;
  box(16,top,ancho,vertical?362:608,banda);
  txt(30,top+22,final?'RESULTADOS FAN':clock>0?'ORDEN ESTIMADO':'SERIE '+SEL.s,16,celeste);
  txt(ancho,top+22,final?'TIEMPO':'DIF. (s)',14,gris,85,'right');
  let filas=filasEn(t);
  if(clock<=0)filas.sort((a,b)=>a.f.calle-b.f.calle);
  else if(!final)filas.sort((a,b)=>(b.d||0)-(a.d||0));
  const rh=Math.min(54,(vertical?260:398)/filas.length);
  filas.forEach((r,i)=>{
    const y=top+44+(i+.5)*rh,col=r.sel?mar:hielo;
    box(23,y-rh/2,ancho-14,rh-3,r.sel?oro:'#0a1e35');
    txt(32,y,clock>0&&r.ok?String(i+1):'·',16,col);
    calle(58,y,r.f.calle,r.sel?mar:celeste);
    txt(118,y,vertical?r.f.n:nombre(r.f),17,col,ancho-200);
    const value=!r.ok?'—':final?fmtT(r.f.t):clock<=0?'—':r.sel?(i===0?'LÍDER':'REF.'):(r.tg>0?'+':r.tg<0?'−':'')+f1(r.tg);
    txt(ancho,y-(final&&!r.sel&&r.ok?7:0),value,16,col,86,'right');
    if(final&&!r.sel&&r.ok)txt(ancho,y+10,((r.f.t-f.t)>0?'+':'')+fmtS((r.f.t-f.t)/100)+' s',12,gris,89,'right');
  });
  const stat=top+(vertical?330:494);
  if(a?.strokes){
    const cnt=a.strokes.filter(v=>v<=t+SALIDA).length,ida=a.strokes.filter(v=>v<=perfil.t+SALIDA).length;
    txt(34,stat-11,'BRAZADAS EST.',15,celeste);
    txt(34,stat+13,Math.min(ida,cnt)+' ida   /   '+Math.max(0,cnt-ida)+' vuelta',16);
    txt(ancho-6,stat,String(cnt),36,oro,70,'right');
  }
  const sx=vertical?420:34,sy=vertical?stat:top+571;
  txt(sx,sy-13,'MEDIA DE CARRERA',14,gris);
  txt(sx,sy+12,f2(dist/fin)+' m/s     '+f2(3.6*dist/fin)+' km/h',19,celeste);
  const pos=posicion(clock);
  if(pos&&!rep){
    const x=Math.max(vx+90,Math.min(vx+vw-90,vx+vw*pos[0])),y=vy+vh*pos[1];
    box(x-88,y-92,176,36,oro);calle(x-78,y-74,f.calle,mar);txt(x-16,y-74,nombre(f),19,mar,98);
    box(x-1,y-56,3,34,oro);c.fillStyle=oro;c.beginPath();c.moveTo(x-7,y-23);c.lineTo(x+7,y-23);c.lineTo(x,y-12);c.fill();
  }
  const rank=1+RIVALES.filter(o=>o.t>0&&!o.estado&&o.t<f.t).length;
  const aviso=rep?'REPETICIÓN   /   × 0,5':final?rank+'.º DE SERIE'+(a?.previa?'    ·    '+(a.previa>f.t?'Mejora de ':'Sobre marca previa  ')+f2((f.t-a.previa)/100)+' s':''):
    perfil&&Math.abs(t-perfil.t)<1.3?'VIRAJE    /    25 m en ≈ '+fmtS(perfil.t)+' s':a?.previa&&clock<0?'MEJOR MARCA PREVIA    '+fmtT(a.previa)+' s':'';
  if(aviso){box(vx+14,vy+14,460,43,mar);txt(vx+30,vy+36,aviso,19,oro,430);}
  const y=H-178,an=W-32;
  box(16,y,an,162,banda);
  const right=vertical?W-166:W-352, left=vertical?187:235;
  txt(34,y+24,'PROGRESO ESTIMADO',15,gris);
  for(let k=1;k<=10;k++)if(!vertical||k%2===0)txt(left+(right-left)*k/10,y+24,String(dist*k/10)+' m',13,gris,55,'center');
  const lista=[f];if(rival)lista.push(rival);if(a?.previa)lista.push(null);
  lista.forEach((o,j)=>{
    const yy=y+55+j*40,color=j===0?oro:o?hielo:celeste;
    if(o){calle(35,yy,o.calle,color);txt(96,yy,nombre(o),16,color,left-105);}
    else {txt(35,yy-8,'Mejor marca previa',14,celeste);txt(35,yy+9,fmtT(a.previa)+' s',15,celeste);}
    const metros=o?distEn(o,dist,Math.max(0,clock)):Math.min(dist,Math.max(0,clock)*dist*100/a.previa);
    box(left,yy-3,right-left,6,'#315270');box(left,yy-3,(right-left)*metros/dist,6,color);
    for(let k=1;k<10;k++)box(left+(right-left)*k/10,yy-6,1,13,gris);
    c.beginPath();c.arc(left+(right-left)*metros/dist,yy,6,0,Math.PI*2);c.fillStyle=color;c.fill();
    txt(right+74,yy,f1(metros)+' m',15,color,72,'right');
  });
  if(rival&&!vertical){
    const ref=Math.min(t,rival.t/100),dm=distEn(f,dist,ref)-distEn(rival,dist,ref);
    const ds=final?(rival.t-f.t)/100:filas.find(r=>r.f===rival)?.tg||0;
    box(W-260,y+8,236,146,mar);
    txt(W-142,y+32,(ds>=0?'VENTAJA':'RETRASO')+(final?' FINAL':' EST.')+' · calle '+rival.calle,15,gris,230,'center');
    txt(W-142,y+80,(final?f2(ds):f1(ds))+' s',36,oro,220,'center');
    txt(W-142,y+126,'≈ '+f1(dm)+' m'+(final?' al tocar':''),19,hielo,220,'center');
  }
  c.restore();
}
function resumen(c,m,still){
  const {W,H}=m,f=SEL.f,a=perfil?.a;
  ilustrar(c,m,f.t/100+.001);
  c.save();
  c.fillStyle=mar;c.fillRect(m.vx,m.vy,m.vw,m.vh);
  const x=m.vx+38,y=m.vy+m.vh-140;
  if(still)c.drawImage(still,m.vx,m.vy,m.vw,m.vh);
  c.fillStyle='#06152aee';c.fillRect(m.vx,y-30,m.vw,170);
  T(c,'RESULTADO OFICIAL   /   '+SEL.p.nombre+'   ·   calle '+f.calle,x,y+12,'bold 21px Arial',celeste);
  T(c,fmtT(f.t)+' s',x,y+84,'bold 60px Arial',oro);
  if(a?.previa){
    T(c,'Mejor marca previa     '+fmtT(a.previa)+' s',x+310,y+54,'bold 21px Arial',hielo);
    T(c,(a.previa>f.t?'Mejora de ':'Diferencia de ')+f2((a.previa-f.t)/100)+' s   /   '+f2(100*(a.previa-f.t)/a.previa)+' %',x+310,y+92,'bold 22px Arial',oro);
  }
  c.restore();
}
function miniatura(ancho){
  const c=document.createElement('canvas');c.width=ancho;c.height=Math.round(ancho*VH/VW);
  c.getContext('2d').drawImage(V,0,0,c.width,c.height);return c;
}
