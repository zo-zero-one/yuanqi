import { recordSpoilUse } from './spoils'
import type { Shot, State, V } from './types'

export const TIDEHOOK = { window: 2, damage: 24 } as const
export type HookLock = { revision: number; origin: V }
export type HookOpening = { enemy: number; until: number; id: number }

// Capture the hunter at lock-on, so walking into a previously empty lane cannot earn a counter.
export function markLane(s: State, from: V, to: V, width: number): HookLock | undefined {
  if (s.kit.active !== 'tidehook' || s.player.dash > 0) return
  const dx=to.x-from.x, dz=to.z-from.z, length=Math.hypot(dx,dz)
  if (!length) return
  const x=s.player.x-from.x, z=s.player.z-from.z
  const along=(x*dx+z*dz)/length
  if (along < 0 || along > length || Math.abs(x*dz-z*dx)/length > width+.25) return
  return {revision:s.kit.revision, origin:{x:s.player.x,z:s.player.z}}
}

export function clearLane(s: State, mark: HookLock | undefined, from: V, to: V, width: number, enemy: number) {
  if (!mark || mark.revision !== s.kit.revision || s.kit.active !== 'tidehook' || s.phase !== 'fight') return
  const dx=to.x-from.x, dz=to.z-from.z, length=Math.hypot(dx,dz)
  if (!length) return
  const side=((s.player.x-from.x)*dz-(s.player.z-from.z)*dx)/length
  const moved=((s.player.x-mark.origin.x)*dz-(s.player.z-mark.origin.z)*dx)/length
  if (Math.abs(side)<=width+.25 || Math.abs(moved)<.5 || s.kit.opening) return
  s.kit.opening={enemy,until:s.elapsed+TIDEHOOK.window,id:++s.serial}
}

export function abandonHook(s: State) {
  if (s.kit.active !== 'tidehook') return
  s.kit.revision++
  delete s.kit.opening
}

export function hookDamage(s: State, shot: Shot, enemy: number) {
  const opening=s.kit.opening
  if (!opening || shot.hookOpening!==opening.id || opening.enemy!==enemy || !shot.primary || opening.until<=s.elapsed) return 0
  delete s.kit.opening
  recordSpoilUse(s.kit,'tidehook')
  return TIDEHOOK.damage
}
