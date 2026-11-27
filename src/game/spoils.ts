import type { AntlerState } from './antler'
import { novaStats } from './relicGrowth'
import { LIMIT, type Effect, type Entity, type Shot, type State, type V } from './types'

export type SpoilId = 'plume' | 'shell' | 'lens' | 'facetguard' | 'antler' | 'whistle' | 'tidehook'
export type FinaleItem = 'antler' | 'whistle' | 'tidehook'
export type SpoilRoute = 'nest' | 'vault'
export const TROPHIES: Record<SpoilRoute, readonly SpoilId[]> = { nest: ['plume', 'shell'], vault: ['lens', 'facetguard'] }
export const SPOILS: Record<SpoilId, { name: string; rule: string; source: string }> = {
  tidehook: { name:'回潮钩', source:'渡火鸦 · 再胜', rule:'步行横移躲开影狼或鹿王的冲锋、掠翅俯冲或渡火鸦掠袭。两秒内出手并用主击命中原敌，追加 24 伤害。' },
  whistle: { name:'余羽哨', source:'渡火鸦 · 首胜', rule:'完美闪避在起跳处留下灰羽诱饵，引开附近一名正在追击的影狼或普通岩卫，最多持续 2 秒。' },
  antler: { name: '霜角扣', source: '霜冠鹿王 · 首胜', rule: '蓄满松手命中，在敌人身侧打落一枚霜角。3 秒内靠近拾起，再点一次主击就打出重击。' },
  plume: { name: '蜕羽披扣', source: '琥珀巢母 · 首胜', rule: '完美闪避后 4 秒内震荡，飞羽扫过震荡圈外 2.8 米，对外圈敌人造成 30 伤害。' },
  shell: { name: '蜜壳心甲', source: '琥珀巢母 · 第二胜', rule: '震荡命中敌人，结成一层持续 6 秒的蜜壳。下次受击减伤一半，最多抵挡 12 点基础伤害。' },
  lens: { name: '折曜目镜', source: '碎曜仪主 · 首胜', rule: '蓄满松手的主击首次命中时，向目标 4.5 米内最近的另一名敌人折射，造成 24 伤害。回程不触发。' },
  facetguard: { name: '碎镜肩铠', source: '碎曜仪主 · 第二胜', rule: '真正受伤后，肩铠存下冲击 8 秒。下次震荡震碎晶片，对身边 3.2 米内敌人追加 36 伤害；受击本身不减伤。' },
}
export const SPOIL_RULES = {
  plume: { life: 4, width: 2.8, damage: 30 }, shell: { life: 6, ratio: .5, cap: 12 },
  lens: { range: 4.5, damage: 24 }, facetguard: { life: 8, radius: 3.2, damage: 36 },
} as const

export type SpoilsSave = { owned: SpoilId[]; active: SpoilId | null; clears: Record<SpoilRoute, number> }
export type SpoilsState = SpoilsSave & {
  serial: number; last: SpoilId | null; award: { route: SpoilRoute; newlyGranted: SpoilId | null } | null
  decoy?: import('./whistle').Decoy
  opening?: import('./tidehook').HookOpening
  frostWeaves?: number
  antler?: AntlerState
  uses: Partial<Record<SpoilId, number>>
  procs: number; ready: number; revision: number
}
type Battle = Pick<State, 'kit' | 'player' | 'enemies' | 'phase' | 'serial' | 'drops' | 'relics' | 'fx'>
type LensShot = Shot & { lensStamp?: number; lensSpent?: boolean }
type Hit = (e: Entity, n: number) => void

export const emptySpoils = (): SpoilsSave => ({ owned: [], active: null, clears: { nest: 0, vault: 0 } })
const validCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const isId = (v: unknown): v is SpoilId => typeof v === 'string' && Object.hasOwn(SPOILS, v)
export function copySpoils(v: unknown): SpoilsSave {
  if (!v || typeof v !== 'object' || !('owned' in v) || !Array.isArray(v.owned) || !v.owned.every(isId)
      || !('clears' in v) || !v.clears || typeof v.clears !== 'object' || !('nest' in v.clears) || !('vault' in v.clears)
      || !validCount(v.clears.nest) || !validCount(v.clears.vault)) return emptySpoils()
  const owned = [...new Set<SpoilId>(v.owned)]
  return { owned, active: 'active' in v && isId(v.active) && owned.includes(v.active) ? v.active : null,
    clears: { nest: v.clears.nest, vault: v.clears.vault } }
}
export function newSpoils(snapshot?: SpoilsSave): SpoilsState {
  const saved = copySpoils(snapshot)
  return { ...saved, uses: saved.active ? { [saved.active]: 0 } : {}, serial: 0, last: null, award: null, procs: 0, ready: 0, revision: 0 }
}
export function recordSpoilUse(kit: SpoilsState, id: SpoilId) {
  kit.uses[id] = (kit.uses[id] ?? 0) + 1
  kit.procs++
}
export function clearSpoilTemps(s: Battle) { delete s.kit.antler; delete s.kit.decoy; delete s.kit.opening; s.kit.ready = 0; s.kit.revision++ }
export function wearSpoil(s: Battle, id: SpoilId | null): boolean {
  if ((s.phase !== 'fight' && s.phase !== 'reward') || (id !== null && !s.kit.owned.includes(id))) return false
  if (s.kit.active !== id) {
    clearSpoilTemps(s); s.kit.active = id
    if (id) s.kit.uses[id] ??= 0
  }
  return true
}
export function awardSpoil(s: Battle, route: SpoilRoute): void {
  const k = s.kit, grant = TROPHIES[route].find(id => !k.owned.includes(id)) ?? null
  k.clears[route] = Math.min(Number.MAX_SAFE_INTEGER, k.clears[route] + 1)
  k.serial++; k.award = { route, newlyGranted: grant }
  if (grant !== null) {
    k.owned.push(grant); k.last = grant
    const at=s.enemies.find(e=>e.hp<=0&&e.kind===(route==='nest'?'matron':'orrery'))??s.player
    s.fx.push({id:++s.serial,kind:'blast',x:at.x,z:at.z,age:0,life:.82,size:1,lootModel:grant})
    if (k.active === null) wearSpoil(s, grant)
    return
  }
  const boss = route === 'nest' ? 'matron' : 'orrery'
  const at = s.enemies.find(e => e.kind === boss && e.hp <= 0) ?? s.player
  const clamp = (n: number) => Math.min(LIMIT, Math.max(-LIMIT, n))
  for (let j = 0; j < 3; j++) {
    const a = j * Math.PI * 2 / 3
    s.drops.push({ id: ++s.serial, kind: 'ember', age: 0, x: clamp(at.x + .65 * Math.sin(a)), z: clamp(at.z + .65 * Math.cos(a)) })
  }
}

const distance = (a: V, b: V) => Math.hypot(a.x - b.x, a.z - b.z)
function cue(s: Battle, forkCue: Exclude<SpoilId, FinaleItem>, p: V, size: number, extras: { inner?: number; to?: V; angle?: number; reach?: number } = {}) {
  const f: Effect = { id: ++s.serial, kind: 'blast', forkCue, x: p.x, z: p.z, size, age: 0, life: .42, ...extras }
  s.fx.push(f)
}
export function tickSpoils(s: Battle, dt: number) {
  if (s.phase !== 'fight' || !(dt > 0)) return
  const left = s.kit.ready - dt
  s.kit.ready = left > 1e-8 ? left : 0
}
export function spoilPerfect(s: Battle) {
  if (s.phase === 'fight' && s.kit.active === 'plume') s.kit.ready = SPOIL_RULES.plume.life
}
export function spoilNova(s: Battle, hit: Hit) {
  if (s.phase !== 'fight') return
  const k = s.kit, p = s.player, id = k.active
  if (id === null || id === 'lens' || id === 'antler' || id === 'whistle' || id === 'tidehook') return
  const base = novaStats(s.relics).radius
  if (id === 'shell') {
    if (!k.ready && s.enemies.some(e => e.hp > 0 && distance(p, e) < base + e.radius)) {
      k.ready = SPOIL_RULES.shell.life; cue(s, id, p, 1.1)
    }
    return
  }
  if (k.ready <= 0) return
  k.ready = 0
  const outer = id === 'plume' ? base + SPOIL_RULES.plume.width : SPOIL_RULES.facetguard.radius
  cue(s, id, p, outer, id === 'plume' ? { inner: base } : {})
  let landed = false
  for (const e of s.enemies) {
    if (e.hp <= 0) continue
    const d = distance(p, e)
    if (d > outer + e.radius || (id === 'plume' && d < base + e.radius)) continue
    landed = true; hit(e, SPOIL_RULES[id].damage)
  }
  if (landed) recordSpoilUse(k, id)
}
export function spoilHurt(s: Battle, amount: number): number {
  const k = s.kit, p = s.player
  if (s.phase !== 'fight' || p.invul > 0 || p.dash > 0 || !(amount > 0) || !Number.isFinite(amount)) return amount
  if (k.active === 'facetguard') k.ready = SPOIL_RULES.facetguard.life
  if (k.active !== 'shell' || k.ready <= 0) return amount
  k.ready = 0; recordSpoilUse(k, 'shell'); cue(s, 'shell', p, 1.55)
  return amount - Math.min(amount * SPOIL_RULES.shell.ratio, SPOIL_RULES.shell.cap)
}
const fullRelease = (sh: Shot) => sh.primary && !sh.hostile && sh.wheel !== 'back' && sh.flourish === 'release'
export function spoilRelease(s: Battle, sh: LensShot) {
  if (s.phase === 'fight' && s.kit.active === 'lens' && fullRelease(sh) && sh.lensStamp === undefined) sh.lensStamp = s.kit.revision
}
export function spoilPending(s: Battle, sh: LensShot): boolean {
  return s.phase === 'fight' && s.kit.active === 'lens' && sh.lensStamp === s.kit.revision && !sh.lensSpent && !!fullRelease(sh)
}
export function spoilHit(s: Battle, sh: LensShot, e: Entity, hit: Hit) {
  if (!spoilPending(s, sh)) return
  sh.lensSpent = true
  let next: Entity | undefined, best: number = SPOIL_RULES.lens.range
  for (const other of s.enemies) {
    if (other.id === e.id || other.hp <= 0) continue
    const d = distance(e, other)
    if (d < best || (d === best && (!next || other.id < next.id))) { best = d; next = other }
  }
  if (!next) return
  const to = { x: next.x, z: next.z }
  recordSpoilUse(s.kit, 'lens'); cue(s, 'lens', e, .45, { to, reach: best, angle: Math.atan2(to.x - e.x, to.z - e.z) })
  hit(next, SPOIL_RULES.lens.damage)
}
