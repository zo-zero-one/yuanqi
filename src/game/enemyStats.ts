import { FROST_HUNT } from './frostHunt'
import type { Foe, Mode } from './types'

export type RegionalFoe = 'hound' | 'hex' | 'moth' | 'weaver' | 'brute'
type CombatStats = { health:number; damage:number }

// Standard difficulty, before armor or other mitigation.
const mistpine:Record<RegionalFoe,CombatStats> = {
  hound:{health:58,damage:13}, weaver:{health:82,damage:17}, brute:{health:145,damage:24},
  hex:{health:72,damage:13}, moth:{health:61,damage:15},
}
const midlands:Record<RegionalFoe,CombatStats> = {
  hound:{health:72,damage:15}, weaver:{health:100,damage:20}, brute:{health:160,damage:26},
  hex:{health:88,damage:17}, moth:{health:82,damage:18},
}
const shrineGuard:CombatStats = {health:192,damage:30}

export function regionalStats(kind:RegionalFoe,stage:number,elite=false) {
  if (stage!==1) return mistpine[kind]
  return kind==='brute' && elite ? shrineGuard : midlands[kind]
}

// Territory health is the species base, before the existing area and difficulty multipliers.
export const territoryStats = {
  skate:{baseHealth:68,swoop:15},
  cantor:{baseHealth:88,facet:18},
  matron:{baseHealth:580,husks:18,wingbeat:26},
  orrery:{baseHealth:670,geode:20,press:30},
} as const

export const finalBossStats = {
  stag:{health:1150,charge:34,slam:23,outerSlam:20,volley:18},
  raven:{health:960,rush:24,feather:12},
} as const

const baseHealth:Record<Exclude<Foe,RegionalFoe>,number> = {
  skate:territoryStats.skate.baseHealth, cantor:territoryStats.cantor.baseHealth,
  matron:territoryStats.matron.baseHealth, orrery:territoryStats.orrery.baseHealth,
  frostShade:FROST_HUNT.health, raven:finalBossStats.raven.health, stag:finalBossStats.stag.health,
}

function isRegionalFoe(kind:Foe):kind is RegionalFoe {
  return Object.hasOwn(mistpine,kind)
}

export function enemyHealth(kind:Foe,stage:number,mode:Mode,elite=false) {
  const health=isRegionalFoe(kind)
    ? regionalStats(kind,stage,elite).health
    : baseHealth[kind]*(stage===1?1.1:1)
  return Math.round(health*(mode==='nightmare'?1.32:1))
}

export const enemyHit=(damage:number,mode:Mode)=>Math.round(damage*(mode==='nightmare'?1.45:1))
