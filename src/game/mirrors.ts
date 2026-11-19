import type { Entity, State, V, Warning } from './types'

export const MIRROR = { radius: .70, alert: 3.25, seal: 2.25, window: 1.65 } as const
export type MirrorSide = -1 | 1
export type MirrorCause = 'nova' | 'press'
export type MirrorPost = V & { side: MirrorSide; guard: number; broken: MirrorCause | null; at: number }
export type MirrorField = { posts: MirrorPost[]; lord: number; until: number; cast: number }
export type MirrorCue = 'collapse' | 'refract' | 'offAxis'
export function postFor(side: MirrorSide, guard: number): MirrorPost {
  return { side, guard, x: side * 5.6, z: 1, broken: null, at: -1 }
}
export const throat = (p: MirrorPost): V => ({ x: p.x + p.side * 2.15, z: p.z })
export const inWatch = (p: MirrorPost, v: V) => Math.hypot(p.x-v.x,p.z-v.z) <= MIRROR.alert

type Rail = V & { dx: number; dz: number; length: number; radius: number }
export function touchesRail(w: Rail, p: V, radius: number) {
  const x=p.x-w.x,z=p.z-w.z,u=x*w.dx+z*w.dz,v=Math.abs(x*w.dz-z*w.dx)
  return Math.hypot(Math.max(0,-u,u-w.length),Math.max(0,v-w.radius)) <= radius+1e-8
}
export function cutsGap(lane: Rail, peer: V, seal: V, r: number) {
  const offset=Math.hypot(lane.x-peer.x,lane.z-peer.z)/2
  return touchesRail({...lane,x:(lane.x+peer.x)/2,z:(lane.z+peer.z)/2,radius:Math.max(0,offset-lane.radius)},seal,r+.25)
}
export function sideSeal(s: State, guard: Entity) {
  const field=s.mirror, p=field?.posts.find(p=>p.guard===guard.id)
  if(!field || !p || p.broken || !inWatch(p,s.player) || !s.enemies.some(e=>e.id===field.lord&&e.hp>0) || s.warnings.some(w=>w.sealSide))return
  const site=throat(p),lanes=s.warnings.filter(w=>w.pattern==='press'&&w.owner===field.lord)
  if(lanes.length===2 && cutsGap(lanes[0],lanes[1],site,MIRROR.seal))return
  return { ...site, side:p.side }
}
function fracture(s: State,p: MirrorPost,cause: MirrorCause,angle: number) {
  p.broken=cause;p.at=s.elapsed
  s.fx.push({id:++s.serial,kind:'blast',mirrorCue:cause==='nova'?'collapse':'refract',x:p.x,z:p.z,angle,age:0,life:cause==='nova'?.42:.63,size:MIRROR.radius})
}
export function pulseMirrors(s: State,r: number) {
  if(!s.mirror || !s.enemies.some(e=>e.id===s.mirror!.lord&&e.hp>0))return
  for(const p of s.mirror.posts)if(!p.broken&&Math.hypot(s.player.x-p.x,s.player.z-p.z)<=r+MIRROR.radius)fracture(s,p,'nova',Math.atan2(p.x-s.player.x,p.z-s.player.z))
}
export function pressMirrors(s: State,w: Warning,lord: Entity) {
  const f=s.mirror
  if(!f || s.phase!=='fight' || lord.hp<=0 || lord.id!==f.lord || w.pattern!=='press' || w.time>0 || w.cast===undefined)return
  const before=f.posts.filter(p=>!p.broken&&touchesRail(w,p,MIRROR.radius))
  for(const p of before)fracture(s,p,'press',Math.atan2(w.dx,w.dz))
  if(!before.length || f.cast===w.cast)return
  f.cast=w.cast;f.until=s.elapsed+MIRROR.window;lord.stun=Math.max(lord.stun,MIRROR.window)
  s.fx.push({id:++s.serial,kind:'blast',mirrorCue:'offAxis',x:lord.x,z:lord.z,angle:lord.angle,age:0,life:.55,size:lord.radius})
}
export function clearMirrors(s: State) {
  s.mirrorOrder=false;s.mirror=null;s.fx=s.fx.filter(f=>!f.mirrorCue);s.warnings=s.warnings.filter(w=>!w.sealSide&&w.cast===undefined)
}
