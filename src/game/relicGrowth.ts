import { ARMAMENTS } from './arsenal'
import { FORM_RULES } from './forms'
import { trainedDamage, type Training } from './training'
import type { ElementId, FrameId, Player, State } from './types'

export const EVERGREEN_HEALTH = 30
const DEPARTURE_HEAL = 18
type Health = Pick<Player, 'hp' | 'maxHp'>

export function weaponDamage(element:ElementId, training:Training|undefined, threaded:boolean) {
  return trainedDamage(ARMAMENTS[element].damage,'weapon',training) * (threaded ? 1.25 : 1)
}

export function primaryDamage(frame:FrameId, damage:number) {
  return damage * (frame==='wheel' ? FORM_RULES.wheelDamage : 1)
}

export function departureHealth(player:Health, relic:string):Health {
  const gain = relic==='root' ? EVERGREEN_HEALTH : 0
  const maxHp = player.maxHp + gain
  return { hp:Math.min(maxHp, player.hp + gain + DEPARTURE_HEAL), maxHp }
}

export function relicPreview(s:State, relic:string) {
  if (relic==='thread') {
    const hit = (threaded:boolean) => primaryDamage(s.frame,weaponDamage(s.element,s.training,threaded))
    return { kind:'weapon' as const, before:hit(s.relics.includes('thread')), after:hit(true) }
  }
  if (relic==='root') {
    const before = { hp:s.player.hp, maxHp:s.player.maxHp }
    const after = departureHealth(before,relic)
    return { kind:'health' as const, before, after, supply:after.hp-before.hp-EVERGREEN_HEALTH }
  }
}
