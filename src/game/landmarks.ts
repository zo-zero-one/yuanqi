import type { Entity, State, V, Warning } from './types'

export type Landmark = V & { kind:'bloom'|'prism'; angle:number; phase:'ready'|'primed'|'spent'; source:'hunter'|'enemy'|null; left:number }
export const LANDMARKS = {
  bloom:{name:'爆萤花',x:3.8,z:2,angle:0,touch:1.1,delay:.58,reach:4.15,width:0,damage:72},
  prism:{name:'折星棱镜',x:-3.6,z:2.4,angle:Math.PI*2/3,touch:0,delay:.42,reach:8.8,width:.96,damage:86},
} as const

export function landmarkFor(stage:number):Landmark|null {
  const kind=stage===0?'bloom':stage===1?'prism':null
  if(!kind)return null
  const {x,z,angle}=LANDMARKS[kind];return {kind,x,z,angle,phase:'ready',source:null,left:0}
}
function prime(s:State,k:Landmark['kind'],source:'hunter'|'enemy'='hunter'){
  const m=s.landmark;if(!m||m.kind!==k||m.phase!=='ready'||s.phase!=='fight'||!s.enemies.some(e=>e.hp>0))return
  m.phase='primed';m.source=source;m.left=LANDMARKS[k].delay
}
export function brushBloom(s:State,ox:number,oz:number){
  const m=s.landmark;if(!m||m.kind!=='bloom'||m.phase!=='ready'||s.player.dash<=0)return
  const dx=s.player.x-ox,dz=s.player.z-oz,l2=dx*dx+dz*dz
  if(l2<1e-10)return
  const t=Math.min(1,Math.max(0,((m.x-ox)*dx+(m.z-oz)*dz)/l2))
  if(Math.hypot(m.x-ox-t*dx,m.z-oz-t*dz)<=LANDMARKS.bloom.touch)prime(s,'bloom')
}
export function strikePrism(s:State,novaRadius:number){
  if (s.prismOrder?.phase==='aim' && !s.prismOrder.rail) return
  const m=s.landmark;if(m&&m.kind==='prism'&&Math.hypot(m.x-s.player.x,m.z-s.player.z)<=novaRadius)prime(s,'prism')
}
export function borrowCast(s:State,w:Warning,contains:(w:Warning,p:V)=>boolean){
  const m=s.landmark;if(s.prismOrder?.phase==='aim'||!m||m.phase!=='ready'||!contains(w,m))return
  if((m.kind==='bloom'&&w.pattern==='pollen')||(m.kind==='prism'&&w.pattern==='lattice'))prime(s,m.kind,'enemy')
}
export function landmarkHits(m:Landmark,e:Entity){
  const c=LANDMARKS[m.kind],x=e.x-m.x,z=e.z-m.z
  if(m.kind==='bloom')return Math.hypot(x,z)<=c.reach+e.radius
  const dx=Math.sin(m.angle),dz=Math.cos(m.angle)
  return Math.abs(x*dx+z*dz)<=c.reach+e.radius && Math.abs(x*dz-z*dx)<=c.width+e.radius
}
export function tickLandmark(s:State,dt:number,hit:(e:Entity,n:number)=>void){
  const m=s.landmark;if(s.phase!=='fight'||dt<=0||!m||m.phase!=='primed')return
  m.left=Math.max(0,m.left-dt);if(m.left>1e-8)return
  m.left=0;m.phase='spent';const c=LANDMARKS[m.kind]
  s.fx.push({id:++s.serial,x:m.x,z:m.z,kind:'blast',frontierCue:m.kind,angle:m.angle,life:.68,age:0,size:c.reach})
  const order=s.prismOrder?.phase==='aim' ? s.prismOrder : null
  if (order) order.phase='fired'
  for (const e of s.enemies) {
    if (e.hp<=0 || !landmarkHits(m,e)) continue
    const cast=order && e.kind==='weaver' && s.warnings.find(w=>w.owner===e.id && w.pattern==='lattice' && w.time>0)
    hit(e,c.damage)
    if (order) {
      if (e.kind==='hound') order.wolves++
      if (cast && !s.warnings.includes(cast)) order.interrupted=true
    }
  }
}
