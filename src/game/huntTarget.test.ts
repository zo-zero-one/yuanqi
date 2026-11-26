import { expect, test } from 'bun:test'
import { createHuntTarget, HUNT_KEY, huntingStep, pairingHint, targetRoutes } from './huntTarget'

test('route markers include both sources of the shuttle and distinguish shared stages', () => {
  expect(targetRoutes('bell')).toEqual([])
  expect(targetRoutes('antler')).toEqual([])
  expect(targetRoutes('shuttle')).toEqual(['classic', 'vault'])
  for (const id of ['plume', 'shell'] as const) expect(targetRoutes(id)).toEqual(['nest'])
  for (const id of ['lens', 'facetguard'] as const) expect(targetRoutes(id)).toEqual(['vault'])
})

test('missing first prizes are shown in actual grant order, per territory', () => {
  expect(huntingStep('shell', ['lens'])).toContain('本趟先获蜕羽披扣，再胜获蜜壳心甲')
  expect(huntingStep('facetguard', ['plume'])).toContain('本趟先获折曜目镜，再胜获碎镜肩铠')
  expect(huntingStep('shell', ['plume'])).toContain('本趟获胜即可入藏')
  expect(huntingStep('facetguard', ['lens'])).toContain('本趟获胜即可入藏')
})

test('pairing distinguishes worn slots from full-release synergies', () => {
  expect(pairingHint('shuttle', 'bell', 'antler')).toContain('换下棘羽铃。星织梭配霜角扣')
  expect(pairingHint('antler', 'shuttle', 'lens')).toContain('换下折曜目镜。星织梭配霜角扣')
  expect(pairingHint('lens', null, 'antler')).toContain('换下霜角扣')
})

test('reload, cancellation, another tab replacing the mark and a prerequisite award', () => {
  const data = new Map([[HUNT_KEY, 'toString']])
  const shelf = () => ({ getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v) } })
  const a = createHuntTarget(shelf), b = createHuntTarget(shelf)
  expect(a.read()).toBeNull()
  a.mark('shell')
  expect(b.read()).toBe('shell')
  expect(a.found('plume')).toBe(false)
  expect(a.read()).toBe('shell')
  b.mark('shuttle')
  expect(a.found('shell')).toBe(false)
  expect(a.read()).toBe('shuttle')
  expect(a.found('shuttle')).toBe(true)
  expect(a.found('shuttle')).toBe(false)
  expect(b.read()).toBeNull()
  a.mark('bell'); b.mark(null)
  expect(a.read()).toBeNull()
})

test('session choices survive denied storage and replay conditional completions on recovery', () => {
  let unavailable = true, raw: string | null = null
  const log = createHuntTarget(() => {
    if (unavailable) throw Error('SecurityError')
    return { getItem: () => raw, setItem: (_k, v) => { raw = v } }
  })
  log.mark('lens')
  expect(log.read()).toBe('lens')
  unavailable = false
  expect(log.read()).toBe('lens')
  expect<string | null>(raw).toBe('lens')
  unavailable = true
  expect(log.found('lens')).toBe(true)
  raw = 'shuttle'
  unavailable = false
  expect(log.read()).toBe('shuttle')
})

test('quota failure retains the selected goal and a matching completion', () => {
  const raw = 'plume'
  const log = createHuntTarget(() => ({ getItem: () => raw, setItem: () => { throw Error('QuotaExceededError') } }))
  log.mark('shell')
  expect(log.read()).toBe('shell')
  expect(log.found('shell')).toBe(true)
  expect(log.read()).toBeNull()
  expect(raw).toBe('plume')
})
