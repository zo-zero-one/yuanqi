import type { Foe, Mode } from './types'

type RegionalFoe = 'hound' | 'weaver' | 'brute'
type CombatStats = { health:number; damage:number }

// Unmitigated standard-difficulty stats for the charge, lattice and slam respectively.
const mistpine:Record<RegionalFoe,CombatStats> = {
  hound:{health:58,damage:13}, weaver:{health:82,damage:17}, brute:{health:145,damage:24},
}
const midlands:Record<RegionalFoe,CombatStats> = {
  hound:{health:72,damage:15}, weaver:{health:100,damage:20}, brute:{health:160,damage:26},
}
const shrineGuard:CombatStats = {health:192,damage:30}

export function regionalStats(kind:RegionalFoe,stage:number,elite=false) {
  if (stage!==1) return mistpine[kind]
  return kind==='brute' && elite ? shrineGuard : midlands[kind]
}

export const finalBossStats = {
  stag:{health:1150,charge:34,slam:23,outerSlam:20,volley:18},
  raven:{health:960,rush:24,feather:12},
} as const

const baseHealth:Record<Exclude<Foe,RegionalFoe>,number> = {
  raven:finalBossStats.raven.health, skate:68, cantor:84, matron:580, orrery:640, hex:72, stag:finalBossStats.stag.health, moth:61,
}

export function enemyHealth(kind:Foe,stage:number,mode:Mode,elite=false) {
  const health=kind==='hound' || kind==='weaver' || kind==='brute'
    ? regionalStats(kind,stage,elite).health
    : baseHealth[kind]*(stage===1?1.1:1)
  return Math.round(health*(mode==='nightmare'?1.32:1))
}

export const enemyHit=(damage:number,mode:Mode)=>Math.round(damage*(mode==='nightmare'?1.45:1))
