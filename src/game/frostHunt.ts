import { LIMIT, type Entity, type State, type V, type Warning } from './types'

export type FrostVolley = 'crown' | 'shade'
export const FROST_HUNT = { health:130, sideDamage:14, range:6.7*4.6, speed:6.7, radius:.23, muzzle:.54 } as const

// Choose the flank with more room, even when the stag is against a wall.
export function shadeFoothold(stag:V,angle:number):V {
  const bound=(n:number)=>Math.max(1-LIMIT,Math.min(LIMIT-1,n))
  const flank=(side:number)=>({x:bound(stag.x+side*5.4*Math.cos(angle)),z:bound(stag.z-side*5.4*Math.sin(angle))})
  const left=flank(-1),right=flank(1)
  return Math.hypot(left.x-stag.x,left.z-stag.z)>=Math.hypot(right.x-stag.x,right.z-stag.z)?left:right
}

type Cast = V & Pick<Warning,'dx'|'dz'|'length'|'radius'>
export function frostRays(w:Cast,volley:FrostVolley) {
  const center=Math.atan2(w.dx,w.dz)
  const offsets=volley==='crown'?[-2,-1,0,1,2]:[-1.5,-.5,.5,1.5]
  return offsets.map(offset=>{
    const angle=center+offset*.205,dx=Math.sin(angle),dz=Math.cos(angle)
    return {x:w.x+FROST_HUNT.muzzle*dx,z:w.z+FROST_HUNT.muzzle*dz,dx,dz,angle}
  })
}

export function inFrostVolley(w:Cast,volley:FrostVolley,p:V,pad:number) {
  return frostRays(w,volley).some(ray=>{
    const x=p.x-ray.x,z=p.z-ray.z
    const along=Math.max(0,Math.min(w.length,x*ray.dx+z*ray.dz))
    return Math.hypot(x-along*ray.dx,z-along*ray.dz)<=w.radius+pad
  })
}

export function releaseFrostVolley(s:State,w:Warning,volley:FrostVolley) {
  for(const ray of frostRays(w,volley)){
    s.shots.push({id:++s.serial,x:ray.x,z:ray.z,hostile:true,frostVolley:volley,
      vx:ray.dx*FROST_HUNT.speed,vz:ray.dz*FROST_HUNT.speed,ttl:w.length/FROST_HUNT.speed,
      radius:w.radius,damage:w.damage,pierce:0,touched:[]})
  }
}

export function liveShade(s:State):Entity|undefined {
  if(s.frostShadeId!==undefined)return s.enemies.find(e=>e.id===s.frostShadeId && e.hp>0)
}
