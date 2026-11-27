import type { Entity, Shot, State, V } from './types'

export const MIST_FINDS = [
  {id:'twinBell',name:'双生铃',x:-2.6,z:0},
  {id:'rendNail',name:'裂甲钉',x:2.6,z:0},
] as const
export type MistId = typeof MIST_FINDS[number]['id']
export type MistGear = {id:'twinBell'; first?:number; second?:number} | {id:'rendNail'}
export const MIST = {pickup:.85, echo:.35, maxNails:3, nailDamage:9} as const

export function hasMistFinds(s:State) {
  return s.stage===0 && s.phase==='fight' && !s.mistGear &&
    (s.wave===1 ? s.enemies.length===0 : s.wave===2 && s.enemies.length>0)
}

export function collectMistFind(s:State,from:V) {
  if(!hasMistFinds(s))return
  const p=s.player
  for(const find of MIST_FINDS) {
    if(Math.hypot(from.x-find.x,from.z-find.z)<=MIST.pickup || Math.hypot(p.x-find.x,p.z-find.z)>MIST.pickup)continue
    s.mistGear={id:find.id}
    s.relics.push(find.id)
    return
  }
}

export function markMistTarget(s:State,e:Entity,sh:Shot) {
  const gear=s.mistGear
  if(!gear || !sh.primary || e.hp<=0)return
  if(gear.id==='rendNail') {
    if(!sh.charged && !sh.antlerShot && sh.flourish!=='release')
      e.nails=Math.min(MIST.maxNails,(e.nails??0)+1)
  } else if(gear.first===undefined || !s.enemies.some(enemy=>enemy.id===gear.first && enemy.hp>0)) {
    gear.first=e.id
    delete gear.second
  } else if(gear.first!==e.id && gear.second===undefined)gear.second=e.id
}

export function bellPartner(s:State,e:Entity) {
  const gear=s.mistGear
  if(gear?.id!=='twinBell' || gear.second===undefined)return
  const id=gear.first===e.id?gear.second:gear.second===e.id?gear.first:undefined
  return s.enemies.find(other=>other.id===id && other.hp>0)
}

export function settleBell(s:State) {
  const gear=s.mistGear
  if(gear?.id!=='twinBell' || gear.first===undefined)return
  if(!s.enemies.some(e=>e.id===gear.first && e.hp>0)) {
    gear.first=gear.second
    delete gear.second
  }
  if(!s.enemies.some(e=>e.id===gear.first && e.hp>0))delete gear.first
  if(gear.second!==undefined && !s.enemies.some(e=>e.id===gear.second && e.hp>0))delete gear.second
}
