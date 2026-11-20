import { PLUME as P } from './forms'
import type { Entity, PlumeCue, State, V } from './types'

const cos=Math.cos(P.halfAngle),sin=Math.sin(P.halfAngle),eps=1e-9
export function touchesFan(origin:V,angle:number,target:V,r:number){
  const x=target.x-origin.x,z=target.z-origin.z,c=Math.cos(angle),s=Math.sin(angle)
  const front=x*s+z*c,side=Math.abs(x*c-z*s)
  if(front>=0 && side*cos<=front*sin) return Math.hypot(front,side)<=P.radius+r+eps
  const t=Math.max(0,Math.min(P.radius,front*cos+side*sin))
  return Math.hypot(front-t*cos,side-t*sin)<=r+eps
}
const life={pin:.34,sweep:.44,strike:.36,fold:.36} as const
function cue(s:State,plumeCue:PlumeCue,p:V,size:number,angle:number){
  s.fx.push({id:++s.serial,kind:'blast',plumeCue,x:p.x,z:p.z,age:0,life:life[plumeCue],size,angle})
}
export function plantPlume(s:State){
  if(s.technique.plume || !s.enemies.some(e=>e.hp>0))return
  const p=s.player;s.technique.plume={x:p.x,z:p.z,left:P.life};cue(s,'pin',p,1,p.angle)
}
export function resolvePlume(s:State,dt:number,hit:(e:Entity,n:number)=>void){
  const a=s.technique.plume;if(!a)return
  const p=s.player,dx=a.x-p.x,dz=a.z-p.z,angle=Math.atan2(dx,dz)
  if(!s.enemies.some(e=>e.hp>0)){delete s.technique.plume;return}
  if(Math.hypot(dx,dz)+eps>=P.travel){
    delete s.technique.plume;cue(s,'sweep',p,P.radius,angle)
    for(const e of s.enemies)if(e.hp>0&&touchesFan(p,angle,e,e.radius)){hit(e,P.damage);cue(s,'strike',e,e.radius,angle)}
  }else if((a.left-=dt)<=eps){delete s.technique.plume;cue(s,'fold',a,1,angle)}
}
