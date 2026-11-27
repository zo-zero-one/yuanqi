import type { Entity, Shot, State } from './types'
import { novaStats } from './relicGrowth'

export const CLASP = { window:3, refund:2 }
type Opening = { pulse:number; until:number; targets:number[] }
export type PrismClasp = { uses:number; opening?:Opening; lastHit?:number }

export function novaRadius(s:State) { return novaStats(s.relics).radius }

export function windingUp(s:State,e:Entity) {
  if (e.kind==='raven') return s.raven?.phase==='wind' || s.raven?.phase==='fan'
  return s.warnings.some(w=>w.owner===e.id && w.time>0 && !w.sealSide)
}

export function recordInterrupt(s:State,pulse:number,target:number) {
  const clasp=s.prismClasp
  if (!clasp) return
  const opening=clasp.opening ??= {pulse,until:s.elapsed+CLASP.window,targets:[]}
  opening.targets.push(target)
}

export function claspHit(s:State,shot:Shot,target:number) {
  const clasp=s.prismClasp, opening=clasp?.opening
  if (!clasp || !opening || opening.pulse!==shot.claspPulse || s.elapsed>=opening.until ||
      !shot.primary || shot.flourish!=='release' || shot.wheel==='back' ||
      !opening.targets.includes(target) || s.player.novaCd<=0) return
  s.player.novaCd=Math.max(0,s.player.novaCd-CLASP.refund)
  clasp.uses++
  clasp.lastHit=s.elapsed
  delete clasp.opening
}

export function claspHint(s:State) {
  const clasp=s.prismClasp
  if (!clasp) return null
  if (clasp.opening) return '打断成功 · 蓄满松手追击'
  if (clasp.lastHit!==undefined && s.elapsed-clasp.lastHit<1.6) return '追击命中 · 震荡回转'
  const r=novaRadius(s)
  if (s.player.novaCd===0 && s.enemies.some(e=>e.hp>0 && Math.hypot(e.x-s.player.x,e.z-s.player.z)<r+e.radius && windingUp(s,e)))
    return '敌招起手 · 震荡可打断'
  return '等敌招起手再震荡'
}
