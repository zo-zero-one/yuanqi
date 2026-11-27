import type { Beacon, Entity, Shot, State } from './types'
import type { Signal } from './arsenal'

export const FIELD = { radius:2.1, dwell:2, decay:.16, heal:18, surge:6, cadence:.72, guardTime:4, guardRate:.96, guardHalfAngle:Math.PI*.35, chip:.2 } as const
const lamps = [{x:-4.8,z:1.8},{x:4.8,z:-2.2}] as const
export function beaconFor(stage:number):Beacon|null {
  const at=lamps[stage];return at?{...at,radius:FIELD.radius,progress:0,lit:false}:null
}
export function updateBeacon(s:State,dt:number,signal:Signal) {
  const b=s.beacon;if(!b||b.lit||s.phase!=='fight'||!s.enemies.some(e=>e.hp>0))return
  if(Math.hypot(s.player.x-b.x,s.player.z-b.z)>b.radius){b.progress=Math.max(0,b.progress-dt*FIELD.decay);return}
  b.progress=Math.min(1,b.progress+dt/FIELD.dwell);if(b.progress<1-1e-8)return
  b.progress=1;b.lit=true;s.mastery.beacons++;s.surge=FIELD.surge;s.player.hp=Math.min(s.player.maxHp,s.player.hp+FIELD.heal);signal('beacon',b,b.radius)
}
export function turnGuard(e:Entity,s:State,dt:number) {
  if(!e.elite)return
  if(e.guard>0){e.guard=Math.max(0,e.guard-dt);return}
  if(e.wind>0||e.stun>0||(s.escort?.phase==='casting' && s.escort.guard===e.id))return
  const to=Math.atan2(s.player.x-e.x,s.player.z-e.z),delta=Math.atan2(Math.sin(to-e.guardAngle),Math.cos(to-e.guardAngle)),max=FIELD.guardRate*dt
  e.guardAngle+=Math.max(-max,Math.min(max,delta))
}
export function guarded(e:Entity,shot:Shot) {
  if(!e.elite||e.guard>0)return false
  const speed=Math.hypot(shot.vx,shot.vz);if(speed<.001)return false
  return -(Math.sin(e.guardAngle)*shot.vx+Math.cos(e.guardAngle)*shot.vz)/speed>=Math.cos(FIELD.guardHalfAngle)
}
export function breakGuard(s:State,e:Entity,signal:Signal) {
  if(!e.elite||e.guard>0||e.hp<=0)return
  e.guard=FIELD.guardTime;e.wind=0;e.stun=Math.max(e.stun,.4);s.warnings=s.warnings.filter(w=>w.owner!==e.id)
  s.mastery.breaks++;signal('break',e,1.8)
}
