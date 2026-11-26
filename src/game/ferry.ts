import { clearLane, markLane, type HookLock } from './tidehook'
import type { Entity, State, V } from './types'

export const FERRY = {
  name: '灰烬渡口', en: 'THE ASH FERRY', tag: '渡口',
  line: '看芦絮认落点，侧移避开渡火鸦的飞路。',
} as const
export const RAVEN = { wind: .9, secondWind: .75, flight: .5, recover: 1.5, fan: .8, walk: .65, width: .95 }
export type FerryCue = 'ravenWind'|'ravenRush'|'ravenLand'|'ravenFan'|'decoyCall'|'postBreak'|'hookStrike'
export function ferryCue(s:State,at:V,cue:FerryCue) {
  s.fx.push({id:++s.serial,kind:'blast',x:at.x,z:at.z,size:1,age:0,life:.36,ferryCue:cue})
}
export type MooringPost = V & { broken: boolean }
export function mooringPosts(): MooringPost[] {
  return [{ x: 3.4, z: 3, broken: false }, { x: -4.8, z: -1.5, broken: false }]
}
export const SNAG_RECOVERY = 2.65
export type RavenPhase = 'wind' | 'fly' | 'perch' | 'fan' | 'walk'
export type RavenMove = {
  phase: RavenPhase; left: number; from: V; to: V; double: boolean; second: boolean; touched: boolean; fouled?: true; hookLock?: HookLock
}
export const ravenTells: Record<RavenPhase, string> = {
  wind: '伏翼锁向 · 横走出带', fly: '贴地掠袭 · 穿过鸦尾',
  perch: '双爪收翅 · 反击', fan: '单翼掸灰 · 留意羽隙', walk: '渡火鸦换位',
}
const position = ({x,z}:V):V => ({x,z})
export function ravenLanding(from:V, hunter:V):V {
  let dx = hunter.x-from.x, dz = hunter.z-from.z
  const d = Math.hypot(dx,dz)
  let length = Math.min(11,d+2)
  if (d > .001) {
    dx /= d; dz /= d
    if (dx) length = Math.min(length, ((dx>0?8.5:-8.5)-from.x)/dx)
    if (dz) length = Math.min(length, ((dz>0?8.5:-8.5)-from.z)/dz)
  }
  if (d < .001 || length < 4) {
    const center = Math.hypot(from.x,from.z)
    dx = center ? -from.x/center : 0
    dz = center ? -from.z/center : 1
    length = 6
  }
  return {x:from.x+dx*length, z:from.z+dz*length}
}
function lock(s:State,e:Entity,double:boolean,second:boolean):RavenMove {
  ferryCue(s,e,'ravenWind')
  const from = position(e), to = ravenLanding(from,s.player)
  e.angle = Math.atan2(to.x-from.x,to.z-from.z)
  return { phase:'wind', left:(second?RAVEN.secondWind:RAVEN.wind)*(s.mode==='nightmare'?.85:1),
    from,to,double,second,touched:false, ...(s.kit.active==='tidehook'?{hookLock:markLane(s,from,to,RAVEN.width)}:{}) }
}
function perch(m:RavenMove) { m.phase='perch'; m.left=RAVEN.recover }
export function interruptRaven(m:RavenMove) {
  delete m.hookLock
  if (m.phase==='wind'||m.phase==='fan') perch(m)
  else if (m.phase==='fly') m.double=false
  else if (m.phase==='perch') m.left=Math.max(m.left,.45)
}
// Closest approach during this fixed step with both bodies in motion.
function crossesBird(a:V,b:V,prev:V,hunter:V, padding=.25) {
  const x=a.x-prev.x, z=a.z-prev.z
  const dx=b.x-hunter.x-x, dz=b.z-hunter.z-z
  const u=Math.max(0,Math.min(1,-(x*dx+z*dz)/(dx*dx+dz*dz||1)))
  return Math.hypot(x+u*dx,z+u*dz)<=RAVEN.width+padding
}
export function moveRaven(s:State,e:Entity,prev:V,dt:number,hit:()=>void,feather:(angle:number)=>void) {
  const m=s.raven
  if (!m) { s.raven=lock(s,e,e.hp<=e.maxHp*.5,false); return }
  m.left=Math.max(0,m.left-dt)
  if (m.phase==='fly') {
    const a=position(e), u=1-m.left/RAVEN.flight
    e.x=m.from.x+(m.to.x-m.from.x)*u; e.z=m.from.z+(m.to.z-m.from.z)*u
    for (const post of s.moorings ?? []) {
      if (!post.broken && crossesBird(a,e,post,post,.32)) {
        post.broken = true
        m.fouled = true
        ferryCue(s,post,'postBreak')
      }
    }
    if (!m.touched && crossesBird(a,e,prev,s.player)) { m.touched=true; hit() }
    if (s.phase!=='fight') return
  } else if (m.phase==='walk') {
    const d=Math.hypot(e.x,e.z), stride=Math.min(d,dt*1.8*(e.chill>0?.82:1))
    if (d) { e.x-=stride*e.x/d; e.z-=stride*e.z/d }
  }
  if (m.left>1e-8) return
  switch (m.phase) {
    case 'wind': ferryCue(s,e,'ravenRush'); m.phase='fly'; m.left=RAVEN.flight; break
    case 'fly':
      if (!m.touched && m.hookLock) clearLane(s,m.hookLock,m.from,m.to,RAVEN.width,e.id)
      if (m.double && !m.second && !m.fouled) s.raven=lock(s,e,true,true)
      else { perch(m); if (m.fouled) m.left=SNAG_RECOVERY; ferryCue(s,e,'ravenLand') }
      break
    case 'perch':
      m.phase='fan'; m.left=RAVEN.fan*(s.mode==='nightmare'?.85:1)
      e.angle=Math.atan2(s.player.x-e.x,s.player.z-e.z); break
    case 'fan':
      ferryCue(s,e,'ravenFan')
      for(const offset of [-1,0,1]) feather(e.angle+offset*Math.PI/10)
      m.phase='walk'; m.left=RAVEN.walk; break
    case 'walk':
      s.shots=s.shots.filter(shot=>!shot.ravenFeather)
      s.raven=lock(s,e,e.hp<=e.maxHp*.5,false); break
  }
}
