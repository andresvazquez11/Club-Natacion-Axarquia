'use strict';
// Ventanas Hann de 50 ms, desplazadas 20 ms. Evaluación de tonos de 900 a 3600 Hz.
function buscarSalida(samples,rate,limite){
 const N=600,win=Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
 const buf=new Float64Array(N),power=new Float64Array(185);
 const co=Array.from(power,(_,j)=>2*Math.cos(2*Math.PI*j/N));
 const peaks=[],scale=rate/12000;
 for(let f=0;f<=Math.min(limite+.85,40)*50;f++){
  if((f*240+N)*scale>=samples.length)break;
  for(let i=0;i<N;i++)buf[i]=samples[Math.floor((f*240+i)*scale)]*win[i];
  let total=0,j=45;
  for(let k=42;k<184;k++){
   let x=0,y=0;
   for(let i=0;i<N;i++){const t=buf[i]+co[k]*x-y;y=x;x=t}
   const e=x*x+y*y-co[k]*x*y;power[k]=e;total+=e;
   if(k>=45&&k<=180&&e>power[j])j=k;
  }
  peaks.push({j,p:(power[j-1]+power[j]+power[j+1])/(total+1e-8),e:power[j]});
 }
 const out=[];
 for(let i=0;i<peaks.length;i++){
  const a=peaks[i];
  if(a.p<.28||a.e<.003||i/50>limite)continue;
  let k=i+1,sum=a.p;
  while(k<peaks.length&&Math.abs(peaks[k].j-a.j)<=1&&peaks[k].p>.17){sum+=peaks[k].p;k++}
  const dur=(k-i)*.02,concentracion=sum/(k-i);
  if(a.j>=60&&dur>=.12&&dur<=.85&&concentracion>=.33)out.push({seg:i/50+.015,hz:a.j*20,dur,concentracion});
  i=k-1;
 }
 return out;
}
