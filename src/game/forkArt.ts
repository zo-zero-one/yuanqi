import { Brush } from './art'
import type { Effect, Warning } from './types'
export type ForkShape='cocoon'|'plumage'|'rubble'|'spire'|'petalDust'
export interface ForkBrush{stamp:(id:ForkShape,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,pitch:number,roll:number,ink:string,alpha:number)=>void;glow:(x:number,y:number,z:number,r:number,ink:string,alpha:number)=>void}
const tau=Math.PI*2, sat=(x:number)=>Math.min(1,Math.max(0,x)), gold='#ffc76d', leaf='#80b8a3', light='#fff1b1', ice='#b8e7fc',violet='#bc9aef',stone='#807b94'
export function forkShape(id:ForkShape){const b=new Brush()
  if(id==='spire'){b.form([[-.04,.32,.27,0,0],[.31,.37,.33,0,0],[.77,.23,.21,.07,.03],[1.1,.012,.013,.18,.06]],['#688296','#b1cbe2','#f3faff'],5,.24);b.stick([-.20,.08,.07],[-.33,.51,.18],.12,.01,'#d2cbff',5)}
  if(id==='rubble')b.solid('rock',[0,.18,0],[.47,.29,.55],'#b6b7bc',[.17,.32,-.23]);
  if(id==='cocoon'){b.form([[-.5,.03,.04,0,0],[-.29,.35,.28,0,0],[.07,.41,.36,0,0],[.31,.23,.21,0,0],[.49,.03,.03,0,0]],['#9c774e','#f0c084','#ffe2a8','#b68557'],7,.34);b.ring([0,.09,0],.421,.364,.045,'#654f40',12)}
  if(id==='plumage'){b.form([[-.5,.027,.022,0,0],[-.16,.19,.07,.035,0],[.24,.156,.055,.1,0],[.64,.012,.012,.23,0]],['#88795b','#cbd7ad','#fff4c6'],4,.2);b.stick([0,-.50,.028],[.21,.54,.024],.026,.008,'#6d7460',4)}
  if(id==='petalDust')b.solid('rock',[0,0,0],[.51,.36,.44],'#f1d7a1',[.18,0,.24]);return b.bake()
}
export function paintForkTell(b:ForkBrush,w:Warning,motion:boolean){if(!['geode','husks','facet'].includes(w.pattern))return
  const u=sat(1-w.time/w.total),mineral=w.pattern!=='husks',n=mineral?3:1
  for(let j=0;j<n;j++){const a=j*tau/n+.28,r=n===1?0:w.radius*.24,h=motion?(1-u)*1.55+.38:.72;b.stamp(mineral?'spire':'cocoon',w.x+Math.sin(a)*r,h+j*.11,w.z+Math.cos(a)*r,.50,.66,.50,a,mineral?Math.PI:0,0,mineral?ice:gold,.46+u*.27)}
}
export function paintForkImpact(b:ForkBrush,f:Effect,motion:boolean){const k=f.forkCue;if(!k||f.life<=0||f.age>=f.life)return
  const real=sat(f.age/f.life),t=motion?real:.38,fade=1-real**2,up=Math.sin(Math.PI*t),r=f.size,a=f.angle??0,inner=f.inner??0,reach=f.reach??0
  const stamp=(shape:ForkShape,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,pitch:number,roll:number,ink:string)=>b.stamp(shape,x,y,z,Math.max(.008,w),Math.max(.008,h),Math.max(.008,d),yaw,pitch,roll,ink,fade)
  if(k==='wingbeat'||k==='plume'){const count=k==='wingbeat'?24:18;for(let j=0;j<count;j++){const angle=j*tau/count+f.id*.19,band=(j%3)/3,d=inner+(r-inner)*(.13+.74*t+.12*band),x=f.x+Math.sin(angle)*d,z=f.z+Math.cos(angle)*d;stamp('plumage',x,.21+up*(.75+band),z,.77+.2*band,1.25+.24*band,.94,angle,.85+.4*t,j%2?.19:-.19,j%3?gold:leaf);if(j%4===0)stamp('petalDust',x,.14+up*.37,z,.58,.44,.58,angle,0,0,gold)}return}
  if(k==='geode'||k==='facet'||k==='facetguard'){const n=k==='facet'?5:8;for(let j=0;j<n;j++){const angle=j*tau/n+f.id*.6,d=j?r*(.25+.46*(j%3)/2):0,h=(j?1.7:2.8)*(.35+.95*up)*Math.max(.34,1-.31*t);stamp('spire',f.x+Math.sin(angle)*d,.03,f.z+Math.cos(angle)*d,.94,h,.94,angle,-.19*up,-.18,j%2?ice:violet);const v=angle+.3;stamp('rubble',f.x+Math.sin(v)*r*(.38+.59*t),.12+up*.60,f.z+Math.cos(v)*r*(.38+.59*t),.46,.53,.41,v,t,.4,stone)}b.glow(f.x,.48,f.z,r*1.25,ice,fade*.62);return}
  if(k==='press'||k==='swoop'){const dx=Math.sin(a),dz=Math.cos(a),n=k==='press'?11:8;for(let j=0;j<n;j++){const q=(j+.5)/n,side=(j%2?1:-1)*r*.48,fwd=q*reach,x=f.x+dx*fwd+dz*side,z=f.z+dz*fwd-dx*side,beat=motion?sat((t*1.7-q*.52)*3):.85;stamp(k==='press'?'rubble':'plumage',x,.12+up*(k==='press'?.65:.89),z,k==='press'?1.20:.66,(k==='press'?.93:1.05)*(.3+beat),k==='press'?1.13:.68,a,beat*.6,side*.33,k==='press'?(j%2?stone:violet):(j%2?gold:leaf));if(k==='press'&&j%2===0)stamp('spire',x,.02,z,.58,.35+beat*1.26,.60,a,-.28,side*.26,ice)}return}
  if(k==='lens'){const to=f.to;if(!to)return;const dx=to.x-f.x,dz=to.z-f.z;for(let j=0;j<5;j++){const p=sat(t*1.7-j*.10);stamp('spire',f.x+dx*p,.7+.40*Math.sin(p*Math.PI),f.z+dz*p,.39,.75,.4,a,Math.PI/2,.12*j,j%2?ice:violet)}return}
  if(k==='shell'){for(let j=0;j<7;j++){const g=j*tau/7,radius=.62+.15*t;stamp('cocoon',f.x+Math.sin(g)*radius,.64+.16*(j%2),f.z+Math.cos(g)*radius,.56,.91,.32,g,0,.20, j%2?leaf:gold)}return}
  for(let j=0;j<14;j++){const g=j*tau/14+f.id*.24,d=r*(.16+.74*t)*(j%2?.85:1);stamp(j%3?'cocoon':'petalDust',f.x+Math.sin(g)*d,.32+up*(j%3?.98:1.45),f.z+Math.cos(g)*d,.44+.15*up,.55+.23*up,.42,g,t*2,j*.53,j%3?gold:leaf)}b.glow(f.x,.37,f.z,r*1.45,light,.66*fade)
}
