import type { Foe, State, V } from './types'

type Arrival = V & {kind:Foe; cooldown:number}
const wolves = [
  {kind:'hound',x:-4.3,z:3.7,cooldown:1.25},
  {kind:'hound',x:9.4,z:3.8,cooldown:1.7},
  {kind:'hound',x:-2.5,z:-4.6,cooldown:2},
  {kind:'moth',x:4.1,z:-1.65,cooldown:1.7},
  {kind:'brute',x:-7.8,z:-7.7,cooldown:2.6},
] as const satisfies readonly Arrival[]

const beacon = [
  {kind:'brute',x:-2.6,z:-.8,cooldown:3.35},
  {kind:'hex',x:-8.8,z:-2.1,cooldown:1.2},
  {kind:'hex',x:.6,z:5.7,cooldown:2.65},
  {kind:'hound',x:8.8,z:-6.4,cooldown:1.4},
  {kind:'moth',x:8.6,z:7.4,cooldown:2},
] as const satisfies readonly Arrival[]

export const mistFormations = {wolves,beacon}
export type MistFormation = keyof typeof mistFormations

export function formationForSeed(seed:number):MistFormation|undefined {
  const folded=(seed ^ (seed >>> 16)) >>> 0
  return ([undefined,'wolves','beacon'] as const)[folded%3]
}

export function mistScouting(s:State) {
  return s.phase==='fight' && s.stage===0 && s.wave===1 && s.enemies.length===0
}

export function mistBrief(s:State) {
  if(!mistScouting(s) && !(s.phase==='fight' && s.stage===0 && s.wave===2 && s.enemies.length>0))return
  const preview=s.wave===1
  if(s.mistFormation==='wolves'){
    const canLure=preview || (s.landmark?.phase==='ready' && s.enemies.some(e=>e.kind==='moth') && s.enemies.some(e=>e.kind==='hound'))
    return {id:'wolves',name:'狼群过林',hint:canLure?'引狼到花边，等蛾放粉环':undefined}
  }
  if(s.mistFormation==='beacon'){
    let hint='入圈守灯可回血'
    if(s.beacon?.lit)hint='青焰灯台已点亮'
    else if(preview || s.enemies.filter(e=>e.kind==='hex').length===2)hint='清掉一侧咒灵，入圈守灯'
    return {id:'beacon',name:'咒灵围灯',hint}
  }
  return {id:'classic',name:'棘羽散阵',hint:preview?'两只棘铃蛾分头入场':undefined}
}
