import { expect, test } from 'bun:test'
import { BELL_KEY, createBellVault } from './bellVault'

function fixture() {
  const data = new Map<string, string>([['emberward.log.v1', '{"runs":2}']])
  const shelf = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, val: string) => { data.set(key, val) } }
  return { data, shelf, vault: createBellVault(() => shelf) }
}

test('an unknown bell is preview-only; acquisition saves immediately without touching the old book', () => {
  const { vault, shelf, data } = fixture()
  expect(vault.read()).toBe('unseen'); expect(vault.wear(true)).toBe('unseen'); expect(shelf.getItem(BELL_KEY)).toBeNull()
  expect(vault.acquire()).toBe('worn'); expect(createBellVault(() => shelf).read()).toBe('worn')
  expect([...data.keys()].sort()).toEqual([BELL_KEY, 'emberward.log.v1'].sort()); expect(shelf.getItem('emberward.log.v1')).toBe('{"runs":2}')
})
test('stored stays stored across duplicate pickup and fresh vaults until explicitly re-equipped', () => {
  const { vault, shelf } = fixture(); vault.acquire(); expect(vault.wear(false)).toBe('stored')
  const reload = createBellVault(() => shelf); expect(reload.acquire()).toBe('stored'); expect(reload.wear(true)).toBe('worn'); expect(vault.read()).toBe('worn')
})
test('corrupt, primitive, unknown-version and invalid loadout data never unlock the bell or overwrite the book', () => {
  const { vault, data } = fixture()
  for (const raw of ['', '{', 'null', 'true', '[]', '"worn"', '{"loadout":"worn"}', '{"version":2,"loadout":"stored"}', '{"version":1,"loadout":true}', '{"version":1,"loadout":"ground"}']) {
    data.set(BELL_KEY, raw); expect(vault.read()).toBe('unseen'); expect(data.get(BELL_KEY)).toBe(raw)
  }
  expect(vault.acquire()).toBe('worn'); expect(data.get('emberward.log.v1')).toBe('{"runs":2}')
})
test('blocked storage getter retains acquisition and explicit outfit for this session', () => {
  const vault = createBellVault(() => { throw new Error('SecurityError') })
  expect(vault.read()).toBe('unseen'); expect(vault.acquire()).toBe('worn'); expect(vault.read()).toBe('worn')
  expect(vault.wear(false)).toBe('stored'); expect(vault.acquire()).toBe('stored'); expect(vault.sessionOnly()).toBe(true)
})
test('on quota failure retries use the newer in-memory choice, even if disk has stale data', () => {
  const { vault, shelf } = fixture(); vault.acquire(); let blocked = true
  const next = createBellVault(() => ({ getItem: shelf.getItem, setItem(k,v) { if (blocked) throw new Error('QuotaExceededError'); shelf.setItem(k,v) } }))
  expect(next.read()).toBe('worn'); expect(next.wear(false)).toBe('stored'); expect(next.read()).toBe('stored'); expect(next.sessionOnly()).toBe(true)
  blocked = false; expect(next.read()).toBe('stored'); expect(next.sessionOnly()).toBe(false); expect(vault.read()).toBe('stored')
})
