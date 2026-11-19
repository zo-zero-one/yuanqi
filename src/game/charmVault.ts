import type { BellLoadout } from './bell'
import { BELL_KEY } from './bellVault'

export const CHARM_KEY = 'emberward.charms.v2'
export type CharmId = 'bell' | 'shuttle'
type Slot = CharmId | null
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>
type Cabinet = { version: 2; owned: Record<CharmId, boolean>; active: Slot }
type Action = { kind: 'acquire'; id: CharmId } | { kind: 'wear'; id: Slot }
const empty = (): Cabinet => ({ version: 2, owned: { bell: false, shuttle: false }, active: null })

export function loadoutOf(cabinet: Cabinet, id: CharmId): BellLoadout {
  return cabinet.active === id ? 'worn' : cabinet.owned[id] ? 'stored' : 'unseen'
}
function parse(raw: string | null): unknown {
  try { return raw === null ? null : JSON.parse(raw) } catch { return null }
}
function fromDisk(storage: StoragePort): { cabinet: Cabinet; migrate?: boolean } {
  const raw = storage.getItem(CHARM_KEY)
  if (raw === null) {
    const old = parse(storage.getItem(BELL_KEY))
    if (old && typeof old === 'object' && 'version' in old && old.version === 1 && 'loadout' in old && (old.loadout === 'stored' || old.loadout === 'worn')) {
      return { cabinet: { version: 2, owned: { bell: true, shuttle: false }, active: old.loadout === 'worn' ? 'bell' : null }, migrate: true }
    }
  } else {
    const data = parse(raw)
    if (data && typeof data === 'object' && 'version' in data && data.version === 2 && 'owned' in data && data.owned && typeof data.owned === 'object') {
      const flags = data.owned
      if ('bell' in flags && typeof flags.bell === 'boolean' && 'shuttle' in flags && typeof flags.shuttle === 'boolean') {
        const owned = { bell: flags.bell, shuttle: flags.shuttle }
        const active = 'active' in data && (data.active === 'bell' || data.active === 'shuttle') && owned[data.active] ? data.active : null
        return { cabinet: { version: 2, owned, active } }
      }
    }
  }
  return { cabinet: empty() }
}
function apply(c: Cabinet, action: Action): Cabinet {
  const { id } = action
  if (action.kind === 'acquire') {
    return c.owned[action.id] ? c : { ...c, owned: { ...c.owned, [action.id]: true }, active: c.active ?? action.id }
  }
  return c.active === id || (id !== null && !c.owned[id]) ? c : { ...c, active: id }
}
export function createCharmVault(shelf: () => StoragePort = () => window.localStorage) {
  let current = empty(), unavailable = false
  const pending: Action[] = []
  function update(action?: Action) {
    if (action) pending.push(action)
    try {
      const storage = shelf(), { cabinet, migrate } = fromDisk(storage)
      current = pending.reduce(apply, cabinet)
      if (migrate || current !== cabinet) storage.setItem(CHARM_KEY, JSON.stringify(current))
      pending.length = 0
      unavailable = false
    } catch {
      if (action) current = apply(current, action)
      unavailable = true
    }
    return current
  }
  return {
    read: () => update(),
    acquire: (id: CharmId) => update({ kind: 'acquire', id }),
    wear: (id: Slot) => update({ kind: 'wear', id }),
    sessionOnly: () => unavailable,
  }
}
export const charmVault = createCharmVault()
