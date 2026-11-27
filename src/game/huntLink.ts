import type { Entity, Shot, State } from './types'

export const LINK = { window:3, weaponDamage:18, skillRefund:1.5, pursuitDamage:18 } as const
export const LINK_STYLES = {
  drawFirst: {name:'引弦',hint:'满蓄主击命中后，用武技击中同一敌人。'},
  skillFirst: {name:'回锋',hint:'武技命中后，蓄满松手追中同一敌人。'},
} as const
export const LINK_FINISHES = {
  pursuit: {name:'追斩',hint:`每次联携追加 ${LINK.pursuitDamage} 点伤害。`},
  escape: {name:'回身',hint:'每次联携使闪避立即就绪。'},
} as const
export type LinkStyle = keyof typeof LINK_STYLES
export type LinkFinish = keyof typeof LINK_FINISHES
export type HuntLink = {
  style: LinkStyle
  finish?: LinkFinish
  uses: number
  mark?: { target:number; until:number; after:number }
  last?: number
}

export function isLinkShot(shot:Shot) {
  return shot.primary && shot.flourish==='release' && shot.wheel!=='back'
}

// Called only at a real, unguarded contact. Delayed Q hits use their impact time.
export function linkContact(s:State,e:Entity,shot?:Shot) {
  const link=s.link
  if (!link || s.phase!=='fight' || e.hp<=0 || (shot && (!isLinkShot(shot)||shot.linkUsed))) return 0
  if (link.mark && link.mark.until<=s.elapsed) delete link.mark
  const opens=(link.style==='drawFirst')===!!shot
  if (opens) {
    if (!link.mark) {
      link.mark={target:e.id,until:s.elapsed+LINK.window,after:s.serial}
      if (shot) shot.linkUsed=true
    }
    return 0
  }
  if (!link.mark || link.mark.target!==e.id || (shot && shot.id<=link.mark.after)) return 0
  delete link.mark
  if (shot) shot.linkUsed=true
  link.uses++
  link.last=s.elapsed
  const skillFocus=s.training?.focus==='technique'
  if (skillFocus) s.technique.skillCd=Math.max(0,s.technique.skillCd-LINK.skillRefund)
  if (link.finish==='escape') s.player.dashCd=0
  return (skillFocus?0:LINK.weaponDamage)+(link.finish==='pursuit'?LINK.pursuitDamage:0)
}
