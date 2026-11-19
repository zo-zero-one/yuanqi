import { expect, test } from 'bun:test'
import { BELL_KEY } from './bellVault'
import { CHARM_KEY, createCharmVault } from './charmVault'

function fixture(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed))
  const shelf = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value) } }
  return { data, shelf, vault: createCharmVault(() => shelf) }
}
const v2 = (bell: boolean, shuttle: boolean, active: 'bell' | 'shuttle' | null) => JSON.stringify({ version: 2, owned: { bell, shuttle }, active })

test('migrates legacy worn and stored bells into the single-slot v2 shelf without changing the old book', () => {
  for (const [loadout, active] of [['worn', 'bell'], ['stored', null]] as const) {
    const { data, shelf, vault } = fixture({ [BELL_KEY]: JSON.stringify({ version: 1, loadout }), 'emberward.log.v1': '{"runs":2}' })
    const state = vault.read()
    expect(state).toEqual({ version: 2, owned: { bell: true, shuttle: false }, active })
    expect(data.get(CHARM_KEY)).toBe(v2(true, false, active))
    expect(data.get('emberward.log.v1')).toBe('{"runs":2}')
    expect(createCharmVault(() => shelf).read()).toEqual(state)
  }
})

test('first pickup wears into an empty slot, but a second charm is only collected', () => {
  const { vault } = fixture()
  expect(vault.acquire('bell').active).toBe('bell')
  expect(vault.acquire('shuttle')).toEqual({ version: 2, owned: { bell: true, shuttle: true }, active: 'bell' })
  expect(vault.wear('shuttle').active).toBe('shuttle')
  expect(vault.read().owned).toEqual({ bell: true, shuttle: true })
})

test('exclusive wear can be cleared and switched both ways; unseen charms cannot be worn', () => {
  const { vault } = fixture()
  expect(vault.wear('shuttle').active).toBeNull()
  vault.acquire('bell'); vault.acquire('shuttle')
  expect(vault.wear('shuttle').active).toBe('shuttle')
  expect(vault.wear(null).active).toBeNull()
  expect(vault.wear('bell').active).toBe('bell')
  expect(vault.read().owned).toEqual({ bell: true, shuttle: true })
})

test('corrupt, malformed and unknown-version data never unlocks a charm or overwrites the old book on read', () => {
  const { data, vault } = fixture({ 'emberward.log.v1': '{"runs":2}' })
  for (const raw of ['{', 'null', 'true', '[]', '"worn"', '{"version":3,"owned":{"bell":true,"shuttle":true},"active":"shuttle"}', '{"version":2,"owned":{"bell":"yes","shuttle":true},"active":"shuttle"}']) {
    data.set(CHARM_KEY, raw)
    expect(vault.read().owned).toEqual({ bell: false, shuttle: false })
    expect(data.get(CHARM_KEY)).toBe(raw)
  }
  expect(data.get('emberward.log.v1')).toBe('{"runs":2}')
})

test('blocked storage keeps pickups and active selection in this session, then retries the pending changes', () => {
  const { data, shelf } = fixture()
  let blocked = true
  const vault = createCharmVault(() => ({ getItem: shelf.getItem, setItem(key, value) { if (blocked) throw new Error('QuotaExceededError'); shelf.setItem(key, value) } }))
  expect(vault.acquire('shuttle').active).toBe('shuttle')
  expect(vault.acquire('bell').owned).toEqual({ bell: true, shuttle: true })
  expect(vault.wear('bell').active).toBe('bell')
  expect(vault.sessionOnly()).toBe(true)
  blocked = false
  expect(vault.read()).toEqual({ version: 2, owned: { bell: true, shuttle: true }, active: 'bell' })
  expect(data.get(CHARM_KEY)).toBe(v2(true, true, 'bell'))
  expect(vault.sessionOnly()).toBe(false)
})

test('a legacy acquisition is persisted as canonical v2 even if the old bell shelf remains', () => {
  const { data, vault } = fixture({ [BELL_KEY]: '{"version":1,"loadout":"stored"}' })
  expect(vault.acquire('shuttle')).toEqual({ version: 2, owned: { bell: true, shuttle: true }, active: 'shuttle' })
  expect(data.get(CHARM_KEY)).toBe(v2(true, true, 'shuttle'))
  expect(data.get(BELL_KEY)).toBe('{"version":1,"loadout":"stored"}')
})

test('invalid or unowned selection cannot equip a charm; intact v2 flags take precedence over stale v1', () => {
  const { data, vault } = fixture({ [BELL_KEY]: '{"version":1,"loadout":"worn"}' })
  for (const active of ['unknown', 'bell', ['shuttle', 'bell']]) {
    data.set(CHARM_KEY, JSON.stringify({ version: 2, owned: { bell: false, shuttle: true }, active }))
    expect(vault.read()).toEqual({ version: 2, owned: { bell: false, shuttle: true }, active: null })
  }
  expect(vault.acquire('shuttle').active).toBeNull()
  expect(vault.wear('bell').active).toBeNull()
})

test('a denied storage getter still supports session play; recovery merges pickups with existing gear', () => {
  const { shelf } = fixture({ [CHARM_KEY]: v2(true, false, 'bell') })
  let blocked = true
  const vault = createCharmVault(() => { if (blocked) throw Error('SecurityError'); return shelf })
  expect(vault.read().active).toBeNull()
  expect(vault.acquire('shuttle').active).toBe('shuttle')
  expect(vault.sessionOnly()).toBe(true)
  blocked = false
  expect(vault.read()).toEqual({ version: 2, owned: { bell: true, shuttle: true }, active: 'bell' })
  expect(vault.sessionOnly()).toBe(false)
})
