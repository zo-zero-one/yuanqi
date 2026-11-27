import { copySpoils, emptySpoils, TROPHIES, type FinaleItem, type SpoilId, type SpoilRoute, type SpoilsSave } from './spoils'

export type { SpoilsSave } from './spoils'
export const SPOILS_KEY = 'emberward.spoils.v1'
type Shelf = Pick<Storage, 'getItem' | 'setItem'>
type Change = { type: 'prize'; id: FinaleItem } | { type: 'wear'; id: SpoilId | null } | { type: 'clear'; route: SpoilRoute; grant: SpoilId | null }

function readSave(raw: string | null): SpoilsSave {
  if (raw !== null) {
    try {
      const data = JSON.parse(raw)
      if (data?.version === 1) return copySpoils(data)
    } catch { /* Invalid JSON is not a storage outage. */ }
  }
  return emptySpoils()
}
function apply(save: SpoilsSave, change: Change): SpoilsSave {
  if (change.type === 'prize') {
    return save.owned.includes(change.id) ? save : { ...save, owned: [...save.owned, change.id] }
  }
  if (change.type === 'wear') {
    const id = change.id
    return save.active === id || (id !== null && !save.owned.includes(id)) ? save : { ...save, active: id }
  }
  const { route, grant } = change
  const found = grant !== null && TROPHIES[route].includes(grant) && !save.owned.includes(grant)
  return { owned: found ? [...save.owned, grant] : save.owned, active: found ? save.active ?? grant : save.active,
    clears: { ...save.clears, [route]: Math.min(Number.MAX_SAFE_INTEGER, save.clears[route] + 1) } }
}
export function createSpoilsVault(shelf: () => Shelf = () => window.localStorage) {
  let current = emptySpoils(), sessionOnly = false
  const pending: Change[] = []
  function enqueue(change?: Change) {
    if (!change) return
    const next = apply(current, change)
    if (next !== current) { pending.push(change); current = next }
  }
  function update(change?: Change): SpoilsSave {
    let storage: Shelf, disk: SpoilsSave
    try { storage = shelf(); disk = readSave(storage.getItem(SPOILS_KEY)) } catch {
      enqueue(change); sessionOnly = true; return copySpoils(current)
    }
    current = pending.reduce(apply, disk)
    enqueue(change)
    try {
      if (pending.length && current !== disk) storage.setItem(SPOILS_KEY, JSON.stringify({ version: 1, ...current }))
      pending.length = 0; sessionOnly = false
    } catch { sessionOnly = true }
    return copySpoils(current)
  }
  return {
    read: () => update(),
    recognizeWins: (wins: number) => update(wins > 0 ? { type: 'prize', id:'antler' } : undefined),
    grantFinale: (id:FinaleItem) => update({type:'prize',id}),
    record: (route: SpoilRoute, newlyGranted: SpoilId | null) => update({ type: 'clear', route, grant: newlyGranted }),
    wear: (id: SpoilId | null) => update({ type: 'wear', id }),
    sessionOnly: () => sessionOnly,
  }
}
export const spoilsVault = createSpoilsVault()
