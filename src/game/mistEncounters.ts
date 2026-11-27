import type { Foe, State, V } from './types'

type Arrival = V & {kind:Foe; cooldown:number}
const wolves = [
  {kind:'hound',x:-4.3,z:3.7,cooldown:1.25},
  {kind:'hound',x:9.4,z:3.8,cooldown:1.7},
  {kind:'hound',x:-2.5,z:-4.6,cooldown:2},
  {kind:'moth',x:4.1,z:-1.65,cooldown:1.7},
  {kind:'brute',x:-7.8,z:-7.7,cooldown:2.6},
] as const satisfies readonly Arrival[]

export const mistFormations = {wolves}
export type MistFormation = keyof typeof mistFormations

export function formationForSeed(seed:number):MistFormation|undefined {
  const folded=(seed ^ (seed >>> 16)) >>> 0
  if(folded%3===1)return 'wolves'
}

export function mistScouting(s:State) {
  return s.phase==='fight' && s.stage===0 && s.wave===1 && s.enemies.length===0
}

export function mistBrief(s:State) {
  if(!mistScouting(s) && !(s.phase==='fight' && s.stage===0 && s.wave===2 && s.enemies.length>0))return
  if(s.mistFormation==='wolves')return {id:'wolves',name:'狼群过林',hint:'引狼到花边，等蛾放粉环'}
  return {id:'classic',name:'棘羽散阵',hint:'两只棘铃蛾分头入场'}
}
