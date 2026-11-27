import { entryTime } from './bell'
import type { Entity, Shot, State, V } from './types'

export const MIST_FINDS = [
  {id:'twinBell',name:'双生铃',x:-2.6,z:0},
  {id:'rendNail',name:'裂甲钉',x:2.6,z:0},
] as const
export type MistId = typeof MIST_FINDS[number]['id']
export type MistGear = {id:'twinBell'; first?:number; second?:number} | {id:'rendNail'}
export const MIST = {pickup:.85, echo:.35, maxNails:3, nailDamage:9, relayRange:5} as const

// The tracks appear on the last kill, then the two finds materialize.
const findsAppearWith = .6
export function hasMistFinds(s:State) {
  return s.stage===0 && s.phase==='fight' && !s.mistGear &&
    (s.wave===1 ? s.enemies.length===0 && s.between>=0 && s.between<=findsAppearWith : s.wave===2 && s.enemies.length>0)
}

export function collectMistFind(s:State,from:V) {
  const p=s.player
  if(!hasMistFinds(s) || (from.x===p.x && from.z===p.z))return
  for(const find of MIST_FINDS) {
    if(!Number.isFinite(entryTime(from,p,find,MIST.pickup)))continue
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
  const first=s.enemies.find(e=>e.id===gear.first)
  const second=s.enemies.find(e=>e.id===gear.second)
  if(first && first.hp>0 && (!second || second.hp>0))return

  const survivor=first && first.hp>0?first:second && second.hp>0?second:undefined
  const fallen=survivor===first?second:first
  delete gear.second
  if(!survivor) {
    delete gear.first
    return
  }
  gear.first=survivor.id
  if(!fallen || !s.relics.includes('bellRelay'))return
  let nearest:Entity|undefined
  let distance:number=MIST.relayRange
  for(const e of s.enemies) {
    if(e.hp<=0 || e===survivor)continue
    const d=Math.hypot(e.x-fallen.x,e.z-fallen.z)
    if(d<distance || (d===distance && (!nearest || e.id<nearest.id))) {
      nearest=e
      distance=d
    }
  }
  if(nearest)gear.second=nearest.id
}

// Preserve the regular draw and its seed; the specialization takes one of its three slots.
export function offerMistUpgrade(s:State) {
  if(s.stage!==0 || !s.mistGear)return
  s.choices[2]=s.mistGear.id==='twinBell'?'bellRelay':'nailBreak'
  if(s.player.hp<=s.player.maxHp/2 && !s.choices.includes('root'))s.choices[1]='root'
}
