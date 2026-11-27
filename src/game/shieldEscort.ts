import { primaryRadius } from './forms'
import { entryTime } from './bell'
import type { Entity, State } from './types'

export type ShieldEscort = {
  guard:number
  caster:number
  phase:'forming'|'casting'|'released'|'cut'|'stopped'|'slain'
}

export function holdingFormation(s:State,e:Entity) {
  const pair=s.escort
  if (!pair || (pair.phase!=='forming' && pair.phase!=='casting')) return false
  return (e.id===pair.guard && e.guard===0) || e.id===pair.caster
}

// Auto-aim only helps the charged release during this cast. The projectile still travels normally.
export function exposedCaster(s:State) {
  const pair=s.escort
  if (pair?.phase!=='casting') return
  const caster=s.enemies.find(e=>e.id===pair.caster && e.hp>0)
  if (!caster) return
  const guard=s.enemies.find(e=>e.id===pair.guard && e.hp>0 && e.guard===0)
  if (guard) {
    const shotRadius=primaryRadius(s.frame,s.player.riposte>0,'release')
    if (entryTime(s.player,caster,guard,guard.radius+shotRadius)<entryTime(s.player,caster,caster,caster.radius+shotRadius)) return
  }
  return caster
}
