import { FROST_WEAVE_HINT } from './antler'
import { charms } from './CharmDetails'
import { charmVault, type CharmId } from './charmVault'
import { FORKS, type RouteId } from './routes'
import { SPOILS, TROPHIES, type SpoilId } from './spoils'
import { spoilsVault } from './spoilsVault'
import { STAGES } from './types'

export type HuntItem = CharmId | SpoilId
export type HuntTarget = HuntItem | null
export const HUNT_KEY = 'emberward.hunt-target.v1'
const isCharm = (id: HuntItem): id is CharmId => id === 'bell' || id === 'shuttle'
export const itemName = (id: HuntItem) => isCharm(id) ? charms[id].name : SPOILS[id].name
export const itemArt = (id: HuntItem) => isCharm(id) ? charms[id].art : `/art/codex-${id}.webp`

function territory(id: Exclude<SpoilId, 'antler'|'whistle'|'tidehook'>) {
  return TROPHIES.nest.includes(id) ? 'nest' : 'vault'
}

export function targetRoutes(id: HuntItem): readonly RouteId[] {
  if (id === 'shuttle') return ['classic', 'vault']
  if (id === 'bell' || id === 'antler' || id === 'whistle' || id === 'tidehook') return []
  return [territory(id)]
}

export function targetSource(id: HuntItem) {
  if (id === 'bell') return charms.bell.source
  if (id === 'shuttle') return charms.shuttle.source
  if (id === 'tidehook') return '灰烬渡口 · 渡火鸦再胜'
  if (id === 'whistle') return '灰烬渡口 · 渡火鸦首胜'
  if (id === 'antler') return `${STAGES[2].name} · 霜冠鹿王`
  const area = FORKS[territory(id)]
  return `${area.name} · ${area.boss}`
}

export function huntingStep(id: HuntItem, owned: readonly SpoilId[]) {
  if (id === 'tidehook') return !owned.includes('antler')?'先击败鹿王开启渡口，再两次讨伐渡火鸦。':owned.includes('whistle')?'任选第二地区，清场后选渡口，再胜获回潮钩。':'去渡口首胜获余羽哨，再胜获回潮钩。'
  if (id === 'whistle') return owned.includes('antler')?'任选第二地区，清场后选灰烬渡口，击败渡火鸦。':'先击败霜冠鹿王，下次出猎即可改走渡口。'
  if (id === 'antler') return '三条路都通往鹿王庭，击败霜冠鹿王即可入藏。'
  if (isCharm(id)) return `${targetSource(id)}。击败后靠近拾取，清场也会收取。`
  const route = territory(id)
  const next = TROPHIES[route].find(prize => !owned.includes(prize))
  return next && next !== id
    ? `${targetSource(id)}。本趟先获${itemName(next)}，再胜获${itemName(id)}。`
    : `${targetSource(id)}。本趟获胜即可入藏。`
}

const fieldUse: Record<HuntItem, string> = {
  tidehook:'横走避过冲锋，两秒内回身主击命中原敌。',
  whistle:'完闪留下一只灰羽诱饵，使另一名追兵转身。',
  bell: '贴近追兵完美闪避，再回身射穿留下的萤种。',
  shuttle: '蓄满松手命中后横移，再蓄满命中另一处，引追兵穿线。',
  plume: '完美闪避后立刻震荡，飞羽能扫到圈外的追兵。',
  shell: '贴近敌人震荡取得蜜壳，再顶着下一击换位。',
  lens: '等两名敌人靠近，蓄满打中一名，让折射追击另一名。',
  facetguard: '受创后引敌贴近，再用震荡打出存下的碎晶。',
  antler: '蓄满命中后绕到敌人身侧拾角，再点一次主击打重击。',
}

export function pairingHint(id: HuntItem, charm: CharmId | null, trophy: SpoilId | null) {
  const other = isCharm(id) ? trophy : charm
  let tactic = fieldUse[id]
  if ((id === 'shuttle' && other === 'antler') || (id === 'antler' && other === 'shuttle'))
    tactic = '星织梭配霜角扣，自然蓄满命中可同时钉星点、打落霜角。' + FROST_WEAVE_HINT
  if ((id === 'shuttle' && other === 'lens') || (id === 'lens' && other === 'shuttle'))
    tactic = '星织梭配折曜目镜，蓄满命中钉下星点，还能折射附近的另一名敌人。'
  if ((id === 'bell' && other === 'plume') || (id === 'plume' && other === 'bell'))
    tactic = '棘羽铃配蜕羽披扣，完美闪避后先震荡扫外圈，再回身穿种炸近敌。'
  const worn = isCharm(id) ? charm : trophy
  return worn && worn !== id ? `试戴时换下${itemName(worn)}。${tactic}` : tactic
}

type Change = { mark: HuntTarget } | { found: HuntItem }
const apply = (current: HuntTarget, change: Change) => 'mark' in change ? change.mark : current === change.found ? null : current
type Shelf = Pick<Storage, 'getItem' | 'setItem'>
export function createHuntTarget(shelf: () => Shelf = () => window.localStorage) {
  let current: HuntTarget = null
  const pending: Change[] = []
  function update(change?: Change) {
    let storage: Shelf, saved: HuntTarget
    try {
      storage = shelf()
      const raw = storage.getItem(HUNT_KEY)
      saved = raw && (Object.hasOwn(charms, raw) || Object.hasOwn(SPOILS, raw)) ? raw as HuntItem : null
      current = pending.reduce(apply, saved)
    } catch {
      const matched = !!change && 'found' in change && current === change.found
      if (change) { pending.push(change); current = apply(current, change) }
      return { current, matched }
    }
    const matched = !!change && 'found' in change && current === change.found
    if (change) { pending.push(change); current = apply(current, change) }
    try {
      if (current !== saved) storage.setItem(HUNT_KEY, current ?? '')
      pending.length = 0
    } catch { /* Replay the pending changes when storage becomes writable. */ }
    return { current, matched }
  }
  return {
    read: () => update().current,
    mark: (id: HuntTarget) => update({ mark: id }).current,
    found: (id: HuntItem) => update({ found: id }).matched,
  }
}
export const huntTarget = createHuntTarget()

export function currentTarget() {
  const id = huntTarget.read()
  if (id && (isCharm(id) ? charmVault.read().owned[id] : spoilsVault.read().owned.includes(id))) {
    huntTarget.found(id)
    return huntTarget.read()
  }
  return id
}
