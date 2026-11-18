import type { ArtStroke, Entity, State, V } from './types'

export const FOCUS_MAX = 100
export const ARTS = {
  cinder: { name: '坠日', en: 'SUNFALL', hint: '锁定最近敌人脚下，短暂蓄势后陨火轰击该处。把兽群引到一起。', wind: .48, radius: 3.8, damage: 116 },
  rime: { name: '霜脊', en: 'RIME SPINE', hint: '沿最近敌人的方向穿出一列霜棘，留下寒印，可用震荡碎冰。', wind: .34, radius: 1.45, damage: 86 },
  arc: { name: '巡雷', en: 'STORM RELAY', hint: '锁住最多三个相邻目标，依次落雷。只有一个目标时，单雷更重。', wind: .26, radius: .82, damage: 80 },
} as const
export const RIME_LENGTH = 13, ARC_GAP = 6.2, ARC_BEAT = .19, ART_TAIL = .52
const copy = (p: V): V => ({ x: p.x, z: p.z })
const gap = (a: V, b: V) => Math.hypot(a.x-b.x, a.z-b.z)
type Strike = (e: Entity, damage: number, angle: number) => void
type Cue = (kind: 'invoke' | 'impact', at: V, size: number) => void

function nearest(pool: Entity[], from: V, limit = Infinity, used: number[] = []) {
  let best: Entity | undefined, distance = limit
  for (const e of pool) {
    if (e.hp <= 0 || used.includes(e.id)) continue
    const d = gap(e, from)
    if (d < distance || (d === distance && (!best || e.id < best.id))) { best = e; distance = d }
  }
  return best
}
export function gainFocus(s: State, points: number) {
  s.art.focus = Math.min(FOCUS_MAX, s.art.focus + Math.max(0, points))
}
export function startArt(s: State, cue: Cue) {
  if (s.phase !== 'fight' || s.art.cast || s.art.focus < FOCUS_MAX) return false
  const first = nearest(s.enemies, s.player)
  if (!first) return false
  const element = s.element, spec = ARTS[element], origin = copy(s.player)
  const angle = gap(first, origin) > .001 ? Math.atan2(first.x-origin.x, first.z-origin.z) : s.player.angle
  const end = { x: origin.x + RIME_LENGTH*Math.sin(angle), z: origin.z + RIME_LENGTH*Math.cos(angle) }
  const strokes: ArtStroke[] = [{ at: element === 'rime' ? end : copy(first), due: spec.wind, done: false }]
  if (element === 'arc') {
    let e = first; const used = [e.id]; strokes[0].target = e.id
    while (strokes.length < 3) {
      const next = nearest(s.enemies, e, ARC_GAP, used)
      if (!next) break
      strokes.push({ at: copy(next), target: next.id, due: spec.wind + ARC_BEAT*strokes.length, done: false })
      e = next; used.push(e.id)
    }
  }
  s.art.cast = { element, origin, angle, strokes, age: 0 }; s.art.focus = 0; s.art.uses++
  cue('invoke', origin, 1); return true
}
export function tickArt(s: State, dt: number, strike: Strike, cue: Cue) {
  const cast = s.art.cast
  if (!cast || s.phase !== 'fight') return
  const { element, origin, angle, strokes } = cast, spec = ARTS[element]
  cast.age += dt
  for (const stroke of strokes) {
    if (stroke.done) continue
    const tether = element === 'arc' ? s.enemies.find(e => e.id === stroke.target && e.hp > 0) : undefined
    if (tether) { stroke.at.x = tether.x; stroke.at.z = tether.z }
    if (cast.age + 1e-8 < stroke.due) continue
    stroke.done = true
    if (element === 'arc' && !tether) { stroke.missed = true; continue }
    cue('impact', element === 'rime' ? origin : stroke.at, spec.radius)
    for (const e of s.enemies) {
      if (e.hp <= 0) continue
      if (element === 'arc' && e !== tether) continue
      if (element === 'cinder' && gap(e, stroke.at) > spec.radius + e.radius) continue
      if (element === 'rime') {
        const x = e.x-origin.x, z = e.z-origin.z, forward = x*Math.sin(angle)+z*Math.cos(angle), side = x*Math.cos(angle)-z*Math.sin(angle)
        if (Math.hypot(Math.max(-forward,0,forward-RIME_LENGTH), Math.max(0,Math.abs(side)-spec.radius)) > e.radius) continue
        e.chill = 2.4
      }
      const push = element === 'cinder' && gap(e, stroke.at) > .001 ? Math.atan2(e.x-stroke.at.x,e.z-stroke.at.z) : angle
      strike(e, element === 'arc' && strokes.length === 1 ? 132 : spec.damage, push)
    }
  }
  if (cast.age >= strokes[strokes.length-1].due + ART_TAIL) s.art.cast = null
}
