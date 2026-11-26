import { ferryCue } from './ferry'
import { routeGround } from './routes'
import { recordSpoilUse } from './spoils'
import type { Entity, State, V } from './types'

export type Decoy = V & { left:number; target:number|null; used:boolean }
export function leaveDecoy(s:State) {
  const origin=s.bell.origin
  if (s.kit.active!=='whistle' || !origin || s.kit.decoy) return
  let target:Entity|undefined, best=6
  for(const e of s.enemies) {
    if ((e.kind!=='hound' && e.kind!=='brute') || e.elite || e.hp<=0 || e.wind>0 || e.stun>0) continue
    const distance=Math.hypot(e.x-origin.x,e.z-origin.z)
    if(distance<best || (distance===best && (!target || e.id<target.id))) {
      best=distance; target=e
    }
  }
  ferryCue(s,origin,'decoyCall')
  s.kit.decoy={...origin,left:2,target:target?.id??null,used:false}
}
export function followDecoy(s:State,e:Entity,dt:number) {
  const d=s.kit.decoy
  if (!d || d.target!==e.id) return false
  const dx=d.x-e.x,dz=d.z-e.z,dist=Math.hypot(dx,dz)
  const speed=(e.kind==='hound'?2.85:1.64)*(e.chill>0?.55:1)*(s.mode==='nightmare'?1.1:1)
  const inResin=s.stage===1 && s.route==='nest' && routeGround('nest',e.x,e.z)==='resin'
  const travel=Math.min(dist,speed*dt*(inResin?.56:1))
  if (dist>0) { e.angle=Math.atan2(dx,dz); e.x+=travel*dx/dist; e.z+=travel*dz/dist }
  if (!d.used) { recordSpoilUse(s.kit,'whistle'); d.used=true }
  if (dist-travel<=.75) { delete s.kit.decoy; e.cooldown=Math.max(e.cooldown,.18) }
  return true
}
