import type { BellLoadout } from './bell'

type Shelf = Pick<Storage, 'getItem' | 'setItem'>
export const BELL_KEY = 'emberward.bell.v1'

function decode(raw: string | null): BellLoadout {
  if (!raw) return 'unseen'
  try {
    const entry: unknown = JSON.parse(raw)
    if (entry && typeof entry === 'object' && 'version' in entry && entry.version === 1 && 'loadout' in entry && (entry.loadout === 'worn' || entry.loadout === 'stored')) return entry.loadout
  } catch {}
  return 'unseen'
}

export function createBellVault(shelf: () => Shelf = () => window.localStorage) {
  let current: BellLoadout = 'unseen', pending = false, unavailable = false
  function persist() {
    try {
      shelf().setItem(BELL_KEY, JSON.stringify({ version: 1, loadout: current }))
      pending = unavailable = false
    } catch { pending = unavailable = true }
    return current
  }
  function read() {
    if (pending) return persist()
    try { current = decode(shelf().getItem(BELL_KEY)); unavailable = false }
    catch { unavailable = true }
    return current
  }
  function set(next: 'worn' | 'stored') { current = next; return persist() }
  return {
    read,
    acquire() { const previous = read(); return previous === 'unseen' ? set('worn') : previous },
    wear(worn: boolean) {
      const previous = read(), next = worn ? 'worn' : 'stored'
      return previous === 'unseen' || previous === next ? previous : set(next)
    },
    sessionOnly: () => unavailable,
  }
}

export const bellVault = createBellVault()
