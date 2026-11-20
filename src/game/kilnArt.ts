import { MeshStandardMaterial } from 'three'
import { Brush, TAU, type Pt } from './art'
import { KILN } from './kiln'
import type { Effect, Technique, V } from './types'

export const kilnBudget = { hearth:2, jaw:6, moon:18, lens:4, tile:60, clinker:24, splinter:112 } as const
export type KilnShape = keyof typeof kilnBudget
export type KilnBrush = (id:KilnShape,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,pitch:number,roll:number,tint:string,alpha:number)=>void
const clay='#333640', slip='#50525e', soot='#24262e', fracture='#99756a', bronze='#ac8969'
const pewter='#78898f', silver='#babeb9', edge='#ddd9c6', bare='#ffffff'
const sat=(n:number)=>Math.min(1,Math.max(0,n)), ease=(n:number)=>{const u=sat(n);return u*u*(3-2*u)}
const polar=(a:number,r:number,y:number):Pt=>[Math.sin(a)*r,y,Math.cos(a)*r]

function turned(b:Brush,x:number,z:number,profile:readonly (readonly [number,number,string])[],n:number){
  for(let k=1;k<profile.length;k++){
    const [r0,h0]=profile[k-1],[r1,h1,color]=profile[k]
    const p=(i:number,r:number,y:number):Pt=>[x+r*Math.sin(i*TAU/n),y,z+r*Math.cos(i*TAU/n)]
    for(let i=0;i<n;i++)b.quad(p(i,r0,h0),p(i+1,r0,h0),p(i+1,r1,h1),p(i,r1,h1),color,.97+.045*Math.cos(i*2.3))
  }
}
function hearth(b:Brush){
  turned(b,0,0,[[.44,.04,soot],[.76,.04,soot],[.80,.14,slip],[.72,.21,clay],[.85,.37,clay],[.88,.43,bronze],[.73,.47,slip],[.48,.34,clay],[.40,.13,soot],[.44,.04,soot]],24)
  for(let j=0;j<3;j++){
    const a=j*TAU/3+Math.PI
    b.stick(polar(a,.56,.22),polar(a,1.03,.26),.20,.14,clay,6)
    b.stick(polar(a,.70,.31),polar(a,.98,.35),.074,.07,bronze,6)
    b.solid('box',polar(a,.99,.13),[.44,.19,.32],soot,[0,a,0])
  }
  for(const x of [-.42,.42]){
    turned(b,x,.76,[[.17,.30,clay],[.245,.44,clay],[.25,.53,slip],[.21,.57,bronze],[.155,.53,pewter],[.14,.45,soot]],10)
  }
}
function jaw(b:Brush){
  const rows=[[0,.15,0,0],[.16,.34,-.015,.015],[.42,.43,-.025,.025],[.70,.36,.015,.075],[.91,.23,.09,.11],[1.07,.065,.156,.14],[1.10,.012,.169,.16]]
  const section=([z,w,x,y]:number[]):Pt[]=>[[-1,0],[-.80,.115],[-.27,.19],[.56,.15],[1,.035],[.72,-.092],[-.67,-.105]].map(([k,l])=>[x+k*w,y+l*Math.min(1,w/.20),z])
  const sections=rows.map(section),colors=[slip,'#775145','#ce8746','#bba078',soot,'#745e59',soot]
  for(let j=1;j<sections.length;j++){
    const p=sections[j-1],q=sections[j]
    for(let i=0;i<p.length;i++){const k=(i+1)%p.length;b.quad(p[i],q[i],q[k],p[k],j===5&&i===3?fracture:colors[i],.94+.07*Math.cos(j*2+i))}
    if(j<5)b.stick(p[2],q[2],j===1?.015:.023,.020,bronze,5)
  }
  for(const [p,reverse] of [[sections[0],true],[sections.at(-1)!,false]] as const){for(let i=1;i<p.length-1;i++)b.tri(p[0],p[reverse?i:i+1],p[reverse?i+1:i],clay)}
  b.stick([-.35,.01,.09],[.35,.01,.09],.087,.087,pewter,8)
  for(const s of [-1,1])b.solid('gem',[s*.346,.01,.09],[.054,.103,.103],bronze)
}
function moon(b:Brush){
  const sections:Pt[][]=[]
  for(let i=0;i<=20;i++){
    const a=Math.PI*(i/20-.5),t=Math.cos(a),thick=.035+.52*t,lip=1-thick,h=.018+.125*t
    const p=(r:number,y:number)=>polar(a,r,y)
    sections.push([p(lip,-h*.22),p(lip+.08*thick,h*.34),p(lip+.27*thick,h*(i%2?.78:1)),p(lip+.57*thick,h*(i%2?.75:.60)),p(1-.11*thick,h*.23),p(1,0),p(1-.27*thick,-h*.61),p(lip+.21*thick,-h*.67)])
  }
  const metal=[pewter,'#89979c','#a6adac','#bcbcb4',edge,'#8d9696','#65727c','#545f69']
  for(let j=0;j<20;j++){
    const p=sections[j],q=sections[j+1]
    for(let i=0;i<p.length;i++){const k=(i+1)%p.length;b.tri(p[i],p[k],q[k],metal[i],1-.06*((i+j)%3));b.tri(p[i],q[k],q[i],metal[i],1-.04*((2*i+j)%3))}
  }
  for(const [p,reverse] of [[sections[0],false],[sections[20],true]] as const){for(let i=1;i<p.length-1;i++)b.tri(p[0],p[reverse?i:i+1],p[reverse?i+1:i],silver)}
}
function tile(b:Brush){
  const n=6
  for(let j=0;j<n;j++){
    const section=(i:number)=>{const a=(i/n-.5)*.39,bevel=i===0||i===n?.032:0;return [polar(a,.89+bevel,.02),polar(a,.90+bevel,.13),polar(a,.94,.18),polar(a,.986-bevel,.13),polar(a,1-bevel,.03),polar(a,.986-bevel,0)]}
    const p=section(j),q=section(j+1),colors=[clay,pewter,j===1||j===4?bronze:silver,slip,soot,soot]
    for(let i=0;i<6;i++){const k=(i+1)%6;b.quad(p[i],p[k],q[k],q[i],colors[i])}
    if(!j||j===n-1){const end=j?q:p;for(let i=1;i<5;i++)b.tri(end[0],end[j?i:i+1],end[j?i+1:i],clay)}
  }
}
export function kilnShape(id:KilnShape){
  const b=new Brush()
  switch(id){
    case 'hearth':hearth(b);break
    case 'jaw':jaw(b);break
    case 'moon':moon(b);break
    case 'tile':tile(b);break
    case 'lens':
      b.form([[-.06,.11,.11,0,0],[0,.17,.17,0,0],[.095,.135,.13,0,.006],[.14,.064,.06,-.014,.018]],['#a65927','#efaa4d','#ffce77'],9,.2)
      b.solid('gem',[-.038,.135,.021],[.051,.017,.078],'#ffe3a0',[0,-.48,0]);break
    case 'clinker':
      b.form([[-.19,.27,.25,0,0],[.01,.42,.39,0,0],[.12,.31,.35,.045,0],[.22,.12,.16,.085,.08]],[soot,slip,fracture],5,.32);break
    case 'splinter':
      b.form([[-.42,.044,.046,.09,-.08],[-.11,.235,.138,0,0],[.14,.185,.15,-.02,.05],[.52,.027,.03,-.12,.115]],['#a4582c','#e99b41','#ffca6a'],5,.43);break
  }
  return b.bake()
}
export function kilnMaterial(surface:'clay'|'silver'|'amber'){
  const m=new MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:surface==='clay'?.81:surface==='silver'?.46:.28,metalness:surface==='silver'?.44:.05})
  const glaze=surface==='silver'?'outgoingLight += diffuseColor.rgb * (0.72 + 0.25 * abs(normal.y));':surface==='amber'?'outgoingLight += diffuseColor.rgb * 1.28;':'outgoingLight += diffuseColor.rgb * smoothstep(0.035, 0.24, diffuseColor.r-diffuseColor.b) * 0.74;'
  m.customProgramCacheKey=()=>`moon-kiln-${surface}`
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 brushFx; varying float kilnAlpha;').replace('#include <begin_vertex>','#include <begin_vertex>\nkilnAlpha=brushFx.x;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float kilnAlpha;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=kilnAlpha;').replace('#include <opaque_fragment>',glaze+'\n#include <opaque_fragment>')
  };return m
}

function rim(b:KilnBrush,at:V,r:number,y:number,n:number,offset:number,tint:string,alpha:number,height=1){
  for(let i=0;i<n;i++)b('tile',at.x,y,at.z,r,height,r,offset+i*TAU/n,0,0,tint,alpha)
}
function furnace(b:KilnBrush,at:V,seals:number,scale:number,opening:number,y:number,alpha:number){
  const {x,z}=at
  b('hearth',x,y,z,scale,scale,scale,0,0,0,bare,alpha)
  for(let j=0;j<3;j++){
    const a=j*TAU/3,heel=1.04*scale
    b('jaw',x-heel*Math.sin(a),y+.31*scale,z-heel*Math.cos(a),scale,scale,scale,a,opening+.045*j,0,bare,alpha)
  }
  for(let i=0;i<2;i++)b('lens',x+(i?1:-1)*.42*scale,y+.548*scale,z+.76*scale,scale,scale,scale,0,0,0,i<seals?bare:'#504048',alpha)
}
export function paintKiln(b:KilnBrush,k:NonNullable<Technique['kiln']>,motion:boolean){
  if(k.age<0||k.age>=KILN.end)return
  const set=motion?1-ease(k.age/.14):0,after=k.beats>0?k.age-(k.beats===1?KILN.first:KILN.second):-1
  const knock=motion&&after>=0&&after<.22?Math.sin(after/.22*Math.PI)*(1-after/.22):0
  const coil=ease((k.age-KILN.second)/(KILN.end-KILN.second))
  furnace(b,k,k.seals,1,-2.20+.23*knock+(motion?.27*coil:k.beats>=2?.27:0),.29*set,1)
  for(let i=0;i<3;i++){
    const a=i*TAU/3+.46+(motion?.29*coil:0),r=.75,h=.84+.22*i+.25*knock+.29*set
    b('moon',k.x+Math.sin(a)*r,h,k.z+Math.cos(a)*r,.76,.99,.66,a,-.24,.11,bare,.99)
  }
  if(k.beats<2){rim(b,k,KILN.outer,.056,9,0,'#8e9392',.53,.52);rim(b,k,KILN.inner/.889,.056,6,.31,'#949498',.58,.52)}
  else rim(b,k,KILN.core,.056,9,0,'#bfa78b',.68,.56)
}
function drawMoon(b:KilnBrush,f:Effect,u:number,motion:boolean,alpha:number){
  if(!f.to)return
  const dx=f.to.x-f.x,dz=f.to.z-f.z,len=Math.hypot(dx,dz),w=f.size
  if(len===0){for(const yaw of [0,Math.PI])b('moon',f.x,.77,f.z,w,1.4,w,yaw,0,0,bare,alpha);return}
  const yaw=Math.atan2(dx,dz),depth=Math.min(len*.48,w*.92),stops=Math.min(6,Math.max(1,Math.ceil(len/(w*2.4))))
  const stamp=(t:number,height:number,tint:string,weight:number,d:number)=>{
    const along=(len-d)*t/len
    b('moon',f.x+dx*along,height,f.z+dz*along,w,1.35,d,yaw,0,0,tint,alpha*weight)
  }
  for(let i=0;i<stops;i++){const t=i/stops;stamp(t,.16+.06*t,'#b7d2ce',.57+.14*t,Math.min(depth,len/(2*stops)))}
  stamp(1,.28,'#d6d9c8',.66,depth)
  stamp(motion?ease(u/.80):1,.83,bare,1,depth)
}
export function paintKilnCue(b:KilnBrush,f:Effect,motion:boolean,beats=1){
  if(f.kind!=='blast'||!f.kilnCue||f.age<0||f.age>=f.life||f.size<=0)return
  const u=f.age/f.life,alpha=1-ease((u-.63)/.37),r=f.size
  switch(f.kilnCue){
    case 'kilnPlant':{
      if(!f.to)return
      const t=motion?ease(u/.68):1,a=Math.atan2(f.x-f.to.x,f.z-f.to.z),size=Math.min(r,.70)
      b('moon',f.to.x+(f.x-f.to.x)*t,(motion?.88+.58*Math.sin(Math.PI*t):.94),f.to.z+(f.z-f.to.z)*t,size,1.04,size*.74,a,-.44,0,'#c3bcac',alpha*.83)
      return
    }
    case 'kilnBeat':{
      const inner=f.inner??KILN.inner;if(inner>=r||inner<0)return
      const t=motion?u:.42,lift=Math.sin(t*Math.PI),second=beats===2,az=.12+(second?Math.PI/3:0),span=r-inner
      if(r*.889>=inner)rim(b,f,r,.12+.13*lift,12,az,'#c7cfcb',alpha*.91,.92)
      if(inner>0&&inner/.889<=r)rim(b,f,inner/.889,.11,9,az+.22,'#b5a99b',alpha*.83,.77)
      for(let i=0;i<3;i++){
        const a=az+i*TAU/3,d=inner+span*.45,h=.18+(motion?.44*(1-ease(t/.18))+.22*lift:.12)
        b('moon',f.x+Math.sin(a)*d,h+.08*i,f.z+Math.cos(a)*d,span*.54,1.30,span*.55,a,0,0,second?'#d1c2ae':'#c4ced1',alpha*.88)
      }
      for(let i=0;i<(motion?12:6);i++){
        const a=az+i*TAU/(motion?12:6),d=inner+(r-inner)*(.45+.27*t+.065*Math.cos(i*7)),s=Math.min((r-inner)*.29,.33)
        b('clinker',f.x+Math.sin(a)*d,.21+lift*(.24+.16*(i%3)),f.z+Math.cos(a)*d,s*1.2,s,s*1.38,a,-.65*t,.24+i%3*.31,bare,alpha)
      }return
    }
    case 'kilnDraw':drawMoon(b,f,u,motion,alpha);return
    case 'kilnClose':{
      const t=motion?ease(u/.54):1
      rim(b,f,r,.075,12,0,'#baab99',alpha*.79,.80)
      furnace(b,f,f.value??0,r/KILN.core,-1.93+1.91*t,0,alpha)
      for(let j=0;j<3;j++){
        const a=j*TAU/3+.46,d=(.64-.48*t)*r
        b('moon',f.x+Math.sin(a)*d,.54+.35*(1-t)+.095*j,f.z+Math.cos(a)*d,r*(.31-.14*t),1,r*.19,a+Math.PI,-.20,0,'#d5caba',alpha)
      }return
    }
    case 'kilnStrike':{
      const t=motion?u:.42,n=motion?6:3,heading=f.angle??f.id*2.4
      for(let j=0;j<n;j++){
        const a=heading+(j%2?1:-1)*(.37+.41*j),d=r*(.28+.64*t),size=.24+.052*(j%3)
        b('splinter',f.x+Math.sin(a)*d,.54+r*.95+.32*Math.sin(Math.PI*t)+.12*(j%3),f.z+Math.cos(a)*d,size,size*1.42,size,a,.46+t,.31*j,bare,alpha)
      }return
    }
  }
}
