import type { Entity, Kiln, KilnCue, State, V } from './types'

export const KILN={range:6,inner:1.1,outer:3,first:.55,second:1.15,ready:.20,end:2.10,core:2.2,width:.55,perSeal:.25,beatDamage:12,drawDamage:36,closeDamage:48,cd:5} as const
const eps=1e-9, times=[KILN.first,KILN.second] as const
const life:Record<KilnCue,number>={kilnPlant:.38,kilnBeat:.38,kilnDraw:.48,kilnClose:.50,kilnStrike:.27}
const dist=(a:V,b:V)=>Math.hypot(a.x-b.x,a.z-b.z)
type Hit=(e:Entity,n:number)=>void
function cue(s:State,kilnCue:KilnCue,at:V,size:number,seals:number,to?:V,inner?:number){
  s.fx.push({id:++s.serial,kind:'blast',x:at.x,z:at.z,age:0,life:life[kilnCue],kilnCue,size,value:seals,...(to?{to:{x:to.x,z:to.z},angle:Math.atan2(to.x-at.x,to.z-at.z)}:{}),...(inner!==undefined?{inner}:{})})
}
export function kilnEdge(a:V,e:V,r:number){const d=dist(a,e);return d+r+eps>=KILN.inner&&d<=KILN.outer+r+eps}
export function kilnPath(a:V,b:V,e:V,width:number,r:number){
  const dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz
  const t=len===0?0:Math.max(0,Math.min(1,((e.x-a.x)*dx+(e.z-a.z)*dz)/len))
  return Math.hypot(e.x-a.x-t*dx,e.z-a.z-t*dz)<=width+r+eps
}
export function plantKiln(s:State,at:Entity){
  if(at.hp<=0||s.technique.kiln)return
  const p=s.player,d=dist(p,at),t=d>0?Math.min(1,KILN.range/d):0
  const a:Kiln={x:p.x+(at.x-p.x)*t,z:p.z+(at.z-p.z)*t,age:0,beats:0,seals:0}
  s.technique.kiln=a;cue(s,'kilnPlant',a,KILN.outer,0,p,KILN.inner)
}
function strike(s:State,targets:Entity[],n:number,seals:number,hit:Hit){for(const e of targets){hit(e,n);cue(s,'kilnStrike',e,e.radius,seals)}}
export function resolveKiln(s:State,dt:number,recast:boolean,hit:Hit){
  const t=s.technique,a=t.kiln;if(!a)return
  const live=s.enemies.filter(e=>e.hp>0);if(!live.length){delete t.kiln;return}
  a.age+=dt
  if(recast&&a.age+eps>=KILN.ready){
    delete t.kiln
    const width=KILN.width+a.seals*KILN.perSeal,targets=live.filter(e=>kilnPath(a,s.player,e,width,e.radius))
    cue(s,'kilnDraw',a,width,a.seals,s.player);strike(s,targets,KILN.drawDamage,a.seals,hit)
    if(s.kilnBook&&!s.kilnBook.doubleCut&&targets.length>=2){s.kilnBook.doubleCut=true;s.player.dashCd=0}return
  }
  while(a.beats<times.length&&a.age+eps>=times[a.beats]){
    a.beats++;const targets=live.filter(e=>e.hp>0&&kilnEdge(a,e,e.radius))
    if(targets.length)a.seals++;cue(s,'kilnBeat',a,KILN.outer,a.seals,undefined,KILN.inner);strike(s,targets,KILN.beatDamage,a.seals,hit)
  }
  if(a.age+eps>=KILN.end){
    delete t.kiln;const targets=live.filter(e=>e.hp>0&&dist(a,e)<=KILN.core+e.radius+eps)
    cue(s,'kilnClose',a,KILN.core,a.seals);strike(s,targets,KILN.closeDamage,a.seals,hit)
    if(s.kilnBook&&!s.kilnBook.fullSeal&&a.seals===2&&targets.length){s.kilnBook.fullSeal=true;s.player.novaCd=0}
  }
}
