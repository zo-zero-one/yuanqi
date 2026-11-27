import { ARMAMENTS } from './arsenal'
import { FORM_RULES } from './forms'
import type { Training } from './training'
import { directDamage, HEALTH_PER_LEVEL, runLevel, skillSegments } from './runGrowth'
import { FIXED_STEP, type ElementId, type FrameId, type Player, type State } from './types'

export const EVERGREEN_HEALTH = 30
const DEPARTURE_HEAL = 18
export const FOXSTEP={cooldown:1.17,radius:2.85,damage:32} as const
type Health = Pick<Player, 'hp' | 'maxHp'>

const STANDARD_NOVA={radius:4.6,damage:54} as const
const SUN_NOVA={radius:6.4,damage:81} as const
export const novaStats=(relics:readonly string[])=>relics.includes('sun') ? SUN_NOVA : STANDARD_NOVA

export function weaponDamage(element:ElementId, training:Training|undefined, threaded:boolean, level:number) {
  return directDamage(ARMAMENTS[element].damage,'weapon',training,level) * (threaded ? 1.25 : 1)
}

export function primaryDamage(frame:FrameId, damage:number) {
  return damage * (frame==='wheel' ? FORM_RULES.wheelDamage : 1)
}

export const sideArrowDamage=(damage:number)=>damage*.55

export function shotCooldown(frame:FrameId, element:ElementId, flint:boolean) {
  return ARMAMENTS[element].interval * (frame==='wheel' ? 1.2 : 1) * (flint ? .70 : 1)
}

export function departureHealth(player:Health, relic:string):Health {
  const gain = HEALTH_PER_LEVEL + (relic==='root' ? EVERGREEN_HEALTH : 0)
  const maxHp = player.maxHp + gain
  return { hp:Math.min(maxHp, player.hp + gain + DEPARTURE_HEAL), maxHp }
}

export function levelPreview(s:State) {
  const level=runLevel(s.stage), next=level+1
  const hit=(lv:number)=>primaryDamage(s.frame,weaponDamage(s.element,s.training,s.relics.includes('thread'),lv))
  const skill=(base:number,lv:number)=>directDamage(base,'technique',s.training,lv)
  return {
    level, next, maxHp:[s.player.maxHp,s.player.maxHp+HEALTH_PER_LEVEL], hit:[hit(level),hit(next)],
    segments:skillSegments(s.frame,s.bowSkill,s.wheelSkill).map(({label,count,base})=>({
      label, count, before:skill(base,level), after:skill(base,next),
    })),
  }
}

export function relicPreview(s:State, relic:string) {
  const level=runLevel(s.stage)+1
  if (relic==='sun') return {kind:'nova' as const,before:novaStats(s.relics),after:SUN_NOVA}
  if (relic==='fox') return {kind:'dash' as const,before:s.player.dashMax,after:FOXSTEP}
  if (relic==='twin') {
    const base=weaponDamage(s.element,s.training,s.relics.includes('thread'),level)
    const side=sideArrowDamage(base)
    return {kind:'spread' as const,side,all:primaryDamage(s.frame,base)+2*side}
  }
  if (relic==='flint') {
    // Departure clears beacon haste. A held attack fires on the first ready simulation step.
    const interval=(flint:boolean)=>Math.ceil(shotCooldown(s.frame,s.element,flint)/FIXED_STEP)*FIXED_STEP
    return {kind:'cadence' as const,before:interval(s.relics.includes('flint')),after:interval(true)}
  }
  if (relic==='thread') {
    const hit = (threaded:boolean) => primaryDamage(s.frame,weaponDamage(s.element,s.training,threaded,level))
    return { kind:'weapon' as const, before:hit(s.relics.includes('thread')), after:hit(true) }
  }
  if (relic==='root') {
    const before = { hp:s.player.hp, maxHp:s.player.maxHp }
    const after = departureHealth(before,relic)
    return { kind:'health' as const, before, after, supply:after.hp-before.hp-EVERGREEN_HEALTH-HEALTH_PER_LEVEL }
  }
}
