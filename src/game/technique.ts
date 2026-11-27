import { plantKiln } from './kiln'
import { plantPlume } from './plume'
import { skillFor, FORM_RULES as R } from './forms'
import type { Entity, FormCue, Input, Shot, State, V } from './types'

type Signal = (cue:FormCue, at:V, size:number, angle?:number)=>void
type Damage = (target:Entity, amount:number, interrupt?:boolean)=>void
export function returnWheel(b:Shot) {
  if(b.wheel!=='out')return
  b.wheel='back'; b.touched=[]; b.damage*=R.returnScale/(b.charged?3:1); b.primary=false; b.charged=false; b.pierce=12; b.ttl=1.45
}
export function steerWheel(b:Shot,p:V,dt:number) {
  if(b.wheel!=='back')return false
  const dx=p.x-b.x,dz=p.z-b.z,d=Math.hypot(dx,dz),speed=26
  const v=Math.min(speed,d/dt); b.vx=v*dx/(d||1); b.vz=v*dz/(d||1)
  return d<=speed*dt+.18
}
export function aimAt(s:State,aim?:V|null) {
  let t=aim
  if(!t){let best=Infinity;for(const e of s.enemies){const d=Math.hypot(e.x-s.player.x,e.z-s.player.z);if(e.hp>0&&d<best){best=d;t=e}}}
  return t&&Math.hypot(t.x-s.player.x,t.z-s.player.z)>.01?Math.atan2(t.x-s.player.x,t.z-s.player.z):s.player.angle
}
function area(s:State,at:V,r:number,n:number,hit:Damage,interrupt=false) {
  for(const e of s.enemies)if(e.hp>0&&Math.hypot(e.x-at.x,e.z-at.z)<=r+e.radius)hit(e,n,interrupt)
}
export function tickTechnique(s:State,i:Input,dt:number,hit:Damage,emit:Signal) {
  const t=s.technique,p=s.player
  t.window=Math.max(0,t.window-dt); if(!t.window)t.beat=0
  t.buffer=i.pressed ? .14 : Math.max(0,t.buffer-dt)
  if(i.pressed)t.bufferAim=i.aim?{...i.aim}:undefined
  if(!t.buffer)t.bufferAim=undefined
  t.skillCd=Math.max(0,t.skillCd-dt)
  const heavy=!!i.released&&t.held>=R.charge&&p.dash<=0
  t.held=!i.fire||i.released||p.dash>0?0:Math.min(R.charge,t.held+dt)
  if(i.skill&&!t.kiln&&(p.riposte>0||(t.skillCd<=0&&!t.plume))){
    const target=s.enemies.filter(e=>e.hp>0).reduce<Entity|undefined>((a,b)=>!a||Math.hypot(b.x-p.x,b.z-p.z)<Math.hypot(a.x-p.x,a.z-p.z)?b:a,undefined)
    const kiln=s.frame==='wheel'&&s.wheelSkill==='moonKiln'
    if((s.frame==='wheel'&&!kiln)||target){
      t.skillCd=skillFor(s.frame,s.bowSkill,s.wheelSkill).cd
      if(p.riposte>0){p.riposte=0;emit('reversal',p,R.reverseRadius,p.angle);area(s,p,R.reverseRadius,49,hit,true)}
      if(kiln){
        const live=target&&target.hp>0?target:s.enemies.filter(e=>e.hp>0).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
        if(live)plantKiln(s,live)
      }else if(s.frame==='bow'&&s.bowSkill==='reversePlume')plantPlume(s)
      else if(s.frame==='bow'&&target){const at={x:target.x,z:target.z};t.stars.push({...at,time:.27,beat:0});emit('starAim',at,R.starRadius)}
      else if(s.frame==='wheel'){for(const b of s.shots)returnWheel(b);emit('recall',p,R.recallRadius,p.angle);area(s,p,R.recallRadius,R.recallDamage,hit)}
    }
  }
  for(const mark of t.stars){mark.time-=dt;if(mark.time<=1e-8){emit('starRain',mark,R.starRadius);area(s,mark,R.starRadius,R.starDamage,hit);mark.time+=.27;mark.beat++}}
  t.stars=t.stars.filter(m=>m.beat<2)
  return heavy
}
export function nextBeat(s:State){
  const t=s.technique
  if(t.buffer<=0)return false
  t.buffer=0;t.beat++;t.window=R.window
  if(t.beat<3)return false
  t.beat=0;t.window=0;return true
}
