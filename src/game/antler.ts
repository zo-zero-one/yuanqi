import { entryTime } from './bell'
import { LIMIT, type Entity, type Shot, type State, type V } from './types'

export const ANTLER = { offset: 1.8, life: 3, radius: .75 } as const
export type AntlerState =
  | { phase: 'fallen'; x: number; z: number; origin: V; life: number }
  | { phase: 'loaded'; tap: boolean }
export type AntlerCue = 'antlerFall' | 'antlerCatch' | 'antlerFire' | 'antlerHit' | 'frostWeave'

export function antlerCue(s: State, cue: AntlerCue, at: V, to?: V) {
  s.fx.push({ id: ++s.serial, kind: 'blast', antlerCue: cue, x: at.x, z: at.z,
    age: 0, life: .32, size: 1, to })
}

function landing(e: V, shot: Shot): V {
  const speed = Math.hypot(shot.vx, shot.vz) || 1
  for (const side of [1, -1]) {
    const x = e.x - side * ANTLER.offset * shot.vz / speed
    const z = e.z + side * ANTLER.offset * shot.vx / speed
    if (Math.abs(x) <= LIMIT && Math.abs(z) <= LIMIT) return { x, z }
  }
  const inward = ANTLER.offset / (Math.hypot(e.x, e.z) || 1)
  return { x: e.x * (1 - inward), z: e.z * (1 - inward) }
}

export function antlerPending(s: State, shot: Shot) {
  return s.phase === 'fight' && s.kit.active === 'antler' && shot.antlerStamp === s.kit.revision
    && shot.primary && shot.flourish === 'release' && shot.wheel !== 'back'
}

export function shedAntler(s: State, shot: Shot, e: Entity) {
  if (!antlerPending(s, shot)) return
  delete shot.antlerStamp
  if (s.kit.antler) return
  const at = landing(e, shot), origin = { x: e.x, z: e.z }
  s.kit.antler = { phase: 'fallen', ...at, origin, life: ANTLER.life }
  antlerCue(s, 'antlerFall', origin, at)
}

export function collectAntler(s: State, from: V, dt: number) {
  const piece = s.kit.antler
  if (piece?.phase !== 'fallen') return
  const contact = entryTime(from, s.player, piece, ANTLER.radius)
  if (Number.isFinite(contact) && contact * dt <= piece.life + 1e-9) {
    s.kit.antler = { phase: 'loaded', tap: false }
    antlerCue(s, 'antlerCatch', piece)
    return
  }
  piece.life -= dt
  if (piece.life < 1e-8) delete s.kit.antler
}

export const FROST_WEAVE_HINT = '拾角后引敌越过星线，用角扣重击命中带星结的敌人，立即回满闪避。每条线限一次。'

export function openFrostLine(s: State) {
  const line = s.shuttle.line
  if (s.shuttle.worn && s.kit.active === 'antler' && line?.frost &&
      !line.frost.spent && line.frost.revision === s.kit.revision && line.left > 0) return line
}

// For J and touch only. Explicit mouse aim is resolved by the caller.
export function frostAim(s: State): Entity | undefined {
  const line = openFrostLine(s)
  if (!line) return
  let nearest: Entity | undefined, best = Infinity
  for (const e of s.enemies) {
    if (e.hp <= 0 || !line.tripped.has(e.id)) continue
    const d = Math.hypot(e.x - s.player.x, e.z - s.player.z)
    if (d < best) { nearest = e; best = d }
  }
  return nearest
}

export function strikeFrostLine(s: State, shot: Shot, enemy: Entity) {
  const line = openFrostLine(s)
  if (s.phase !== 'fight' || !line?.frost || line.frost.id !== shot.frostLine ||
      !shot.antlerShot || !shot.primary || shot.wheel === 'back' || !line.tripped.has(enemy.id)) return false
  line.frost.spent = true
  s.player.dashCd = 0
  s.kit.frostWeaves = (s.kit.frostWeaves ?? 0) + 1
  return true
}
