import { SPOILS, type SpoilId } from './spoils'
import type { HuntItem } from './huntTarget'
import type { State } from './types'

export type GearResult = { id: HuntItem; worn: boolean; count: number }

export function gearResults(s: State): GearResult[] {
  const rows: GearResult[] = []
  for (const id of ['bell', 'shuttle'] as const) {
    const charm = s[id]
    if (charm.worn || charm.previouslyWorn) {
      rows.push({ id, worn: charm.worn, count: id === 'bell' ? s.bell.bursts : s.shuttle.crossings })
    }
  }
  for (const id of Object.keys(SPOILS) as SpoilId[]) {
    const count = s.kit.uses[id]
    if (count !== undefined) rows.push({ id, worn: s.kit.active === id, count })
  }
  return rows.sort((a, b) => Number(b.worn) - Number(a.worn))
}
