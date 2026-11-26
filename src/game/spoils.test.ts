import { expect, test } from 'bun:test'
import { awardSpoil, clearSpoilTemps, emptySpoils, newSpoils, spoilHit, spoilHurt, spoilNova, spoilPending, spoilPerfect, spoilRelease, tickSpoils, wearSpoil, type SpoilId, type SpoilsSave } from './spoils'
import { createSpoilsVault, SPOILS_KEY } from './spoilsVault'
import { LIMIT, blankInput, type Entity, type FrameId, type Input, type Shot } from './types'
import { createRun, step } from './sim'
import { gearResults } from './gearResults'
import { wearCharm } from './shuttle'
import { FORM_RULES } from './forms'

type Battle = Parameters<typeof spoilNova>[0]
const all: SpoilId[] = ['plume', 'shell', 'lens', 'facetguard']
function battle(active: SpoilId | null = null, save?: SpoilsSave): Battle {
  return { kit: newSpoils(save ?? (active ? { active, owned: all, clears: { nest: 2, vault: 2 } } : undefined)),
    phase: 'fight', relics: [], drops: [], enemies: [], fx: [], serial: 30,
    player: { x: 0, z: 0, hp: 100, maxHp: 100, angle: 0, invul: 0, dash: 0, dashCd: 0, dashMax: 1.8,
      dx: 0, dz: 1, cd: 0, riposte: 0, novaCd: 0, novaMax: 7, moving: false } }
}
function foe(id: number, x: number, z = 0): Entity {
  return { id, x, z, kind: 'hound', radius: .5, hp: 100, maxHp: 100, angle: 0, flash: 0, cooldown: 0, wind: 0, turn: 0,
    stun: 0, target: { x: 0, z: 0 }, heat: 0, chill: 0, elite: false, guard: 0, guardAngle: 0 }
}
function bolt(extra: Partial<Shot> = {}): Shot {
  return { id: 29, x: 0, z: 0, primary: true, hostile: false, flourish: 'release', vx: 20, vz: 0, ttl: 1, damage: 42, radius: .2, pierce: 2, touched: [], ...extra }
}
const hurt = (e: Entity, n: number) => { e.hp -= n }
const noHit = () => { throw Error('unexpected secondary hit') }
function shelf() {
  const data = new Map<string, string>(), reads: string[] = [], writes: string[] = []
  const storage = { getItem(k: string) { reads.push(k); return data.get(k) ?? null },
    setItem(k: string, v: string) { writes.push(k); data.set(k, v) } }
  return { data, reads, writes, storage, vault: createSpoilsVault(() => storage) }
}

test('independent boss ladder survives six runs; one new item or exactly three loose, uniquely identified embers per clear', () => {
  const { vault, data, storage } = shelf()
  const schedule = [['nest','plume'], ['vault','lens'], ['nest','shell'], ['nest',null], ['vault','facetguard'], ['vault',null]] as const
  for (const [route, expected] of schedule) {
    const before = vault.read(), s = battle(null, before)
    s.player.x = LIMIT; s.player.z = -LIMIT
    expect(s.kit).toMatchObject({ procs: 0, last: null, award: null, serial: 0, ready: 0 })
    awardSpoil(s, route)
    expect(s.kit).toMatchObject({ last: expected, award: { route, newlyGranted: expected }, serial: 1, active: 'plume' })
    expect(s.kit.clears[route]).toBe(before.clears[route] + 1)
    expect(s.drops).toHaveLength(expected ? 0 : 3)
    expect(new Set(s.drops.map(d => d.id)).size).toBe(s.drops.length)
    for (const d of s.drops) { expect(d.kind).toBe('ember'); expect(Math.max(Math.abs(d.x), Math.abs(d.z))).toBeLessThanOrEqual(LIMIT) }
    const saved = vault.record(route, s.kit.award!.newlyGranted)
    expect(saved).toEqual({ owned: s.kit.owned, active: s.kit.active, clears: s.kit.clears })
    expect(createSpoilsVault(() => storage).read()).toEqual(saved)
  }
  expect(vault.read().clears).toEqual({ nest: 3, vault: 3 }); expect(data.size).toBe(1)
})

test('a repeated victory never equips from storage; a new discovery only auto-equips into an empty trophy slot', () => {
  const s = battle(); expect(wearSpoil(s, 'lens')).toBe(false)
  awardSpoil(s, 'nest'); awardSpoil(s, 'nest'); wearSpoil(s, null); awardSpoil(s, 'nest')
  expect(s.kit).toMatchObject({ last: 'shell', active: null, award: { route: 'nest', newlyGranted: null }, serial: 3 })
  awardSpoil(s, 'vault'); expect(s.kit.active).toBe('lens'); expect(s.relics).toEqual([])
  s.phase = 'reward'; expect(wearSpoil(s, 'plume')).toBe(true)
  s.phase = 'won'; expect(wearSpoil(s, null)).toBe(false)
  expect(s.kit).toMatchObject({ last: 'lens', serial: 4, active: 'plume' })
})

test('plume pays the annulus only: no double hit in normal or sun nova, no dead targets, one charge per perfect', () => {
  for (const sun of [false,true]) {
    const s = battle('plume'), base = sun ? 6.4 : 4.6
    if (sun) s.relics.push('sun')
    const inside = foe(1, base + .49), edge = foe(2, base + .5), outer = foe(3, base + 3.3), past = foe(4, base + 3.31), dead = foe(5, base + 1)
    dead.hp = 0; s.enemies = [inside, edge, outer, past, dead]
    spoilNova(s, noHit); spoilPerfect(s); spoilPerfect(s); spoilNova(s, hurt); spoilNova(s, noHit)
    expect(s.enemies.map(e => e.hp)).toEqual([100, 70, 70, 100, 0]); expect(s.kit.procs).toBe(1)
    expect(s.fx).toHaveLength(1); expect(s.fx[0]).toMatchObject({ kind: 'blast', forkCue: 'plume', inner: base, size: base + 2.8 })
    spoilPerfect(s); tickSpoils(s, 0); s.phase = 'reward'; tickSpoils(s, 9); expect(s.kit.ready).toBe(4)
    s.phase = 'fight'; tickSpoils(s, 4); spoilNova(s, noHit); expect(s.kit.ready).toBe(0)
  }
})

test('shell only builds on a live nova contact, never stacks or refreshes, and absorbs one real blow before difficulty scaling', () => {
  const s = battle('shell'), far = foe(1, 6), dead = foe(2, 1); dead.hp = 0; s.enemies = [far, dead]
  spoilNova(s, noHit); expect(spoilHurt(s, 24)).toBe(24)
  s.relics.push('sun'); spoilNova(s, noHit); expect(s.kit.ready).toBe(6)
  tickSpoils(s, 2); spoilNova(s, noHit); expect(s.kit.ready).toBe(4)
  s.player.invul = .2; expect(spoilHurt(s, 20)).toBe(20); s.player.invul = 0
  expect(spoilHurt(s, 0)).toBe(0); expect(s.kit.ready).toBe(4)
  expect(spoilHurt(s, 20)).toBe(10); expect(spoilHurt(s, 20)).toBe(20)
  spoilNova(s, noHit); expect(spoilHurt(s, 40)).toBe(28); expect(s.kit.procs).toBe(2)
  spoilNova(s, noHit); tickSpoils(s, 6); expect(spoilHurt(s, 12)).toBe(12)
})

test('facetguard requires an actual damaging blow, not a dodge or a perfect; its near-field nova pays once even after repeated blows', () => {
  const s = battle('facetguard'), near = foe(1, 3.7), past = foe(2, 3.71); s.enemies = [near, past]
  s.player.dash = .2; spoilHurt(s, 18); s.player.dash = 0; spoilPerfect(s); spoilHurt(s, 0); spoilNova(s, noHit)
  s.player.invul = .6; spoilHurt(s, 18); s.player.invul = 0; spoilNova(s, noHit)
  expect(spoilHurt(s, 18)).toBe(18); tickSpoils(s, 6); expect(spoilHurt(s, 15)).toBe(15); expect(s.kit.ready).toBe(8)
  spoilNova(s, hurt); spoilNova(s, noHit); expect([near.hp, past.hp, s.kit.procs]).toEqual([64, 100, 1])
  expect(s.fx[0]).toMatchObject({ forkCue: 'facetguard', size: 3.2 })
  spoilHurt(s, 10); tickSpoils(s, 8); spoilNova(s, noHit)
})

test('lens reflects the first legal full release contact to exactly one living different target; nearest wins, ties use stable id', () => {
  for (const wheel of [undefined, 'out'] as const) {
    const s = battle('lens'), origin = foe(1, 2), nearest = foe(2, 2, 4.5), tie = foe(3, 2, -4.5), far = foe(4, 6.51), dead = foe(5, 2.1)
    dead.hp = origin.hp = 0; s.enemies = [tie, dead, origin, far, nearest]
    const sh = bolt({ wheel }); spoilRelease(s, sh); expect(spoilPending(s, sh)).toBe(true)
    spoilHit(s, sh, origin, (e,n) => { hurt(e,n); spoilHit(s, sh, e, noHit) }); spoilHit(s, sh, tie, noHit); expect(spoilPending(s, sh)).toBe(false)
    expect([nearest.hp, tie.hp, far.hp, origin.hp, dead.hp]).toEqual([76, 100, 100, 0, 0]); expect(s.kit.procs).toBe(1)
    nearest.z = -9; expect(s.fx[0]).toMatchObject({ forkCue: 'lens', x: 2, z: 0, to: { x: 2, z: 4.5 }, angle: 0, reach: 4.5 })
  }
})

test('no reflection from ordinary ripostes, finishers, side bolts, hostile shots, return or later piercing contacts after a lonely first hit', () => {
  const s = battle('lens'), a = foe(1,0), b = foe(2, 4.51); s.enemies = [a,b]
  for (const mod of [{ charged: true, flourish: undefined }, { flourish: 'finisher' }, { primary: false }, { hostile: true }, { wheel: 'back' }] as const) {
    const sh = bolt(mod); spoilRelease(s, sh); expect(spoilPending(s, sh)).toBe(false); spoilHit(s, sh, a, noHit)
  }
  const back = bolt({ wheel: 'out' }); spoilRelease(s, back); back.wheel = 'back'; spoilHit(s, back, a, noHit)
  const sh = bolt(); spoilRelease(s, sh); spoilHit(s, sh, a, noHit); b.x = 2; spoilHit(s, sh, b, noHit)
  expect(s.kit.procs).toBe(0); expect(s.fx).toHaveLength(0)
})

test('swap and stage cleanup invalidate outstanding releases and stored charges; same-item wear leaves them intact', () => {
  const s = battle('lens'), a = foe(1,0), b = foe(2,2); s.enemies = [a,b]
  const old = bolt(); spoilRelease(s, old); wearSpoil(s, 'lens'); expect(spoilPending(s, old)).toBe(true)
  wearSpoil(s, 'facetguard'); spoilHurt(s, 18); wearSpoil(s, 'lens'); expect(s.kit.ready).toBe(0)
  spoilRelease(s, old); spoilHit(s, old, a, noHit)
  const unclean = bolt(); spoilRelease(s, unclean); clearSpoilTemps(s); spoilHit(s, unclean, a, noHit)
  const fresh = bolt(); spoilRelease(s, fresh); spoilHit(s, fresh, a, hurt); expect(b.hp).toBe(76)
  wearSpoil(s, 'plume'); spoilPerfect(s); clearSpoilTemps(s); spoilNova(s, noHit)
  expect(s.kit).toMatchObject({ active: 'plume', owned: all, procs: 1, serial: 0, clears: { nest: 2, vault: 2 } })
})

test('vault only reads and writes its own versioned key, never writes on ordinary reads, and never exposes mutable save references', () => {
  const { storage, data, reads, writes, vault } = shelf(); data.set('emberward.charms.v2','unchanged'); data.set('emberward.log.v1','unchanged')
  const prior = vault.read(); prior.clears.nest = 9; expect(writes).toEqual([])
  vault.record('nest', 'plume'); vault.record('vault', 'lens'); vault.wear('shell'); vault.wear(null); vault.record('nest', null)
  const saved = vault.read(); expect(saved).toEqual({ owned: ['plume','lens'], active: null, clears: { nest: 2, vault: 1 } })
  const runtime = newSpoils(saved); runtime.owned.pop(); runtime.clears.nest = 99; expect(saved.clears.nest).toBe(2); expect(saved.owned).toHaveLength(2)
  saved.owned.pop(); expect(createSpoilsVault(() => storage).read().owned).toEqual(['plume', 'lens'])
  const payload = JSON.parse(data.get(SPOILS_KEY)!); expect(Object.keys(payload).sort()).toEqual(['active', 'clears', 'owned', 'version']); expect(payload.version).toBe(1)
  expect(new Set([...reads,...writes])).toEqual(new Set([SPOILS_KEY])); expect(writes).toHaveLength(4)
})

test('corrupt JSON, foreign schema, unknown trophy or invalid counters cannot unlock gear; non-owned active selection is cleared', () => {
  const { data, writes, vault } = shelf(), valid = { version: 1, owned: ['plume'], active: 'plume', clears: { nest: 1, vault: 0 } }
  for (const raw of ['{','null','[]', ...[{ ...valid, version: 2 }, { ...valid, owned: ['constructor'] },
    { ...valid, clears: { nest: -1, vault: 1 } }, { ...valid, clears: { nest: 1.2, vault: 0 } }, { ...valid, clears: {} }].map(x => JSON.stringify(x))]) {
    data.set(SPOILS_KEY, raw); expect(vault.read()).toEqual(emptySpoils()); expect(data.get(SPOILS_KEY)).toBe(raw)
  }
  data.set(SPOILS_KEY, JSON.stringify({ ...valid, owned: ['plume','plume'], active: 'shell' }))
  expect(vault.read()).toEqual({ owned: ['plume'], active: null, clears: { nest: 1, vault: 0 } }); expect(writes).toHaveLength(0)
})

test('blocked getter keeps a session loadout; recovery replays clears once against existing progress without replacing gear', () => {
  const { storage, vault: other } = shelf(); other.record('vault', 'lens'); let blocked = true
  const vault = createSpoilsVault(() => { if (blocked) throw Error('SecurityError'); return storage })
  expect(vault.read()).toEqual(emptySpoils()); vault.record('nest','plume'); vault.record('nest','shell'); vault.wear('shell')
  expect(vault.sessionOnly()).toBe(true); expect(vault.read().active).toBe('shell'); other.record('vault','facetguard')
  blocked = false; const saved = vault.read(); expect(saved).toEqual({ owned: ['lens','facetguard','plume','shell'], active: 'shell', clears: { nest: 2, vault: 2 } })
  expect(vault.sessionOnly()).toBe(false); expect(vault.read()).toEqual(saved); expect(other.read()).toEqual(saved)
})

test('write-only quota failure preserves disk progress and does not recount clears across repeated reads/retries', () => {
  const { storage, vault: other } = shelf(); other.record('nest', 'plume'); let quota = true
  const vault = createSpoilsVault(() => ({ getItem: storage.getItem, setItem(k,v) { if (quota) throw Error('quota'); storage.setItem(k,v) } }))
  expect(vault.record('nest','shell')).toMatchObject({ owned: ['plume','shell'], active: 'plume', clears: { nest: 2, vault: 0 } })
  vault.wear(null); vault.record('nest',null); expect(vault.read().clears.nest).toBe(3); expect(vault.read().clears.nest).toBe(3)
  other.record('vault','lens'); quota = false; expect(vault.read()).toMatchObject({ owned: ['plume','lens','shell'], active: null, clears: { nest: 3, vault: 1 } }); expect(vault.read().clears.nest).toBe(3)
})

function encounter(active: SpoilId, enemies: Entity[], frame: FrameId = 'bow') {
  const s = createRun('hunt', 19, 'rime', frame, 'worn', 'stored', { active, owned: all, clears: { nest: 2, vault: 2 } })
  s.enemies = enemies; s.player.x = s.player.z = 0; s.fx = []; s.landmark = null; s.beacon = null
  for (const e of enemies) e.stun = 60
  return s
}
function advance(s: ReturnType<typeof encounter>, count: number, input: Partial<Input> = {}) {
  for (let i = 0; i < count; i++) step(s, { ...blankInput(), ...input }, 1 / 60)
}
function incoming(s: ReturnType<typeof encounter>, n: number) {
  s.shots.push(bolt({ id: ++s.serial, x: s.player.x, z: s.player.z, vx: 0, vz: 0, hostile: true, primary: false, damage: n, flourish: undefined }))
  advance(s, 1)
}

test('live shell and facetguard use genuine nova and hostile damage, not invulnerability, focus or the charm slot', () => {
  const victim = foe(80, 1), reserve = foe(81, 9); victim.hp = 1
  const s = encounter('shell', [victim, reserve]); s.mode = 'nightmare'
  advance(s, 1, { nova: true }); expect(victim.hp).toBe(0); expect(s.kit.ready).toBe(6)
  incoming(s, 20); expect(s.player.hp).toBe(85); expect(s.kit.procs).toBe(1)
  expect(wearSpoil(s, 'facetguard')).toBe(true); incoming(s, 20); expect(s.kit.ready).toBe(0)
  advance(s, 39); incoming(s, 20); expect(s.player.hp).toBe(56); expect(s.kit.ready).toBe(8)
  reserve.x = 2; s.player.novaCd = 0; advance(s, 1, { nova: true }); expect(reserve.hp).toBe(10)
  expect(s.kit.uses).toEqual({ shell: 1, facetguard: 1 }); expect(s.kit.procs).toBe(2); expect(s.bell.worn).toBe(true); expect(s.shuttle.worn).toBe(false); expect(s.art.focus).toBe(0)
})

test('a real perfect dodge primes the feather ring, without replacing bell seed or granting focus for the secondary', () => {
  const inner = foe(80, 1), outer = foe(81, 7), s = encounter('plume', [inner, outer]); s.player.angle = 0
  incoming(s, 6); expect(s.kit.ready).toBe(0); advance(s, 39)
  s.shots.push(bolt({ id: ++s.serial, x: 0, z: .3, vx: 0, vz: 0, hostile: true, primary: false, flourish: undefined }))
  advance(s, 1, { dash: true }); expect(s.perfects).toBe(1); expect(s.kit.ready).toBe(4); expect(s.bell.seed).not.toBeNull()
  advance(s, 1, { nova: true }); expect([inner.hp, outer.hp]).toEqual([46, 70]); expect(s.kit.procs).toBe(1); expect(s.art.focus).toBe(20)
})

test('full-release integration: only the bow or outbound wheel primary earns focus and chill; a blocked release never reflects', () => {
  for (const frame of ['bow', 'wheel'] as const) for (const shield of [false, true]) {
    const direct = foe(80, 3), other = foe(81, 3, 2), s = encounter('lens', [direct, other], frame)
    direct.elite = shield; direct.guardAngle = -Math.PI / 2; s.technique.held = FORM_RULES.charge
    advance(s, 1, { released: true, aim: direct }); advance(s, 10)
    expect(s.kit.procs).toBe(shield ? 0 : 1); expect(other.hp).toBe(shield ? 100 : 76); expect(other.chill).toBe(0)
    expect(s.art.focus).toBeCloseTo(shield ? 0 : (100 - direct.hp) * .36, 5); expect(s.mastery.procs).toBe(0)
  }
})

test('same-step piercing release reflects from the first physical contact even when enemies are stored far-first', () => {
  const near = foe(80, 2.25, .50), far = foe(81, 2.33, -.55), s = encounter('lens', [far, near])
  s.technique.held = FORM_RULES.charge; advance(s, 1, { released: true, aim: { x: 8, z: 0 } }); advance(s, 4)
  expect(s.fx.find(f => f.forkCue === 'lens')).toMatchObject({ x: near.x, z: near.z, to: { x: far.x, z: far.z } })
})

for (const [route, boss, pair] of [['nest', 'matron', ['plume','shell']], ['vault', 'orrery', ['lens','facetguard']]] as const) {
  test(`${route}: two simultaneous killing shots give one boss receipt; repeat embers lie at the boss and settle only once`, () => {
    const { vault } = shelf()
    for (const grant of [...pair, null]) {
      const s = createRun('hunt', 73, 'cinder', 'bow', 'worn', 'stored', vault.read())
      s.stage = 1; s.route = route; s.wave = s.waves
      const target = foe(80, 8, -5); target.kind = boss; target.hp = 1; target.stun = 60; s.enemies = [target]
      for (let i = 0; i < 2; i++) s.shots.push(bolt({ id: ++s.serial, x: target.x, z: target.z, vx: 0, vz: 0, flourish: undefined }))
      advance(s, 1)
      expect(s.kit.award).toEqual({ route, newlyGranted: grant }); expect(s.kit.serial).toBe(1); expect(s.kills).toBe(1)
      const loose = grant === null ? 4 : 1
      expect(s.embers).toBe(0); expect(s.drops).toHaveLength(loose)
      for (const d of s.drops) expect(Math.hypot(d.x - target.x, d.z - target.z)).toBeLessThan(.66)
      vault.record(route, s.kit.award!.newlyGranted)
      advance(s, 48); expect(s.phase).toBe('reward'); expect(s.kit.serial).toBe(1); expect(s.embers).toBe(loose)
      expect(s.bell.worn).toBe(true); expect(s.kit.active).toBe(pair[0]); expect(s.choices).toHaveLength(3)
    }
    expect(vault.read().clears[route]).toBe(3)
  })
}

test('鹿王累计胜绩补领与重复同步不占槽、不记支线讨伐，支持存储恢复', () => {
  const {storage, vault} = shelf()
  vault.record('vault','lens')
  let offline = true
  const v = createSpoilsVault(() => ({
    getItem: storage.getItem, setItem(k,value) { if(offline) throw Error('quota'); storage.setItem(k,value) }
  }))
  expect(v.recognizeWins(0).owned).toEqual(['lens'])
  expect(v.recognizeWins(28).owned).toEqual(['lens','antler'])
  expect(v.sessionOnly()).toBe(true)
  offline = false
  expect(v.recognizeWins(28)).toEqual({owned:['lens','antler'],active:'lens',clears:{nest:0,vault:1}})
  v.wear(null)
  expect(v.recognizeWins(29).active).toBeNull()
})

function antlerRun(frame:FrameId='bow') {
  const s = encounter('antler',[foe(80,3),foe(81,7)],frame)
  s.kit.owned.push('antler')
  wearSpoil(s,'antler')
  return s
}

test('两种主击自然满蓄才打落一片，击杀可落角，普通烬返、盾面及换装在途均无效', () => {
  for (const frame of ['bow','wheel'] as const) {
    for (const kind of ['normal','guard','riposte','swap','kill'] as const) {
      const s = antlerRun(frame), target = s.enemies[0]
      target.elite=kind==='guard'; target.guardAngle=-Math.PI/2
      if(kind==='kill')target.hp=1
      if(kind==='riposte')s.player.riposte=3
      s.technique.held=FORM_RULES.charge
      advance(s,1,{released:kind!=='riposte',pressed:kind==='riposte',fire:kind==='riposte',aim:target})
      if(kind==='swap'){wearSpoil(s,null);wearSpoil(s,'antler')}
      advance(s,23)
      expect(s.fx.filter(f=>f.antlerCue==='antlerFall').length).toBeLessThanOrEqual(1)
      if(kind==='normal'||kind==='kill'){
        expect(s.kit.antler).toMatchObject({phase:'fallen',x:3})
        if(s.kit.antler?.phase==='fallen')expect(s.kit.antler.z).toBeCloseTo(1.8)
      }
      else expect(s.kit.antler).toBeUndefined()
    }
  }
})

test('已扣的角能留过连射与烬返，主动第三拍用一枚角，一发奖励不能产角、补壳或布点', () => {
  for(const frame of ['bow','wheel'] as const) {
    const s=antlerRun(frame)
    s.relics.push('huskheart')
    s.shuttle.worn=true; s.kit.antler={phase:'loaded',tap:false}
    advance(s,1,{fire:true})
    expect(s.kit.antler?.phase).toBe('loaded')
    s.player.cd=0;s.player.riposte=2
    advance(s,1,{fire:true,pressed:true})
    expect(s.shots.at(-1)?.charged).toBe(true)
    expect(s.kit.antler?.phase).toBe('loaded')
    s.shots=[];s.player.cd=0;s.technique.beat=2;s.technique.window=.5
    advance(s,1,{fire:true,pressed:true,aim:s.enemies[0]})
    const shot=s.shots[0]
    expect(shot.antlerShot).toBe(true);expect(shot.flourish).toBeUndefined()
    expect(shot.shuttleStamp).toBeUndefined();expect(s.technique.beat).toBe(0)
    expect(s.kit.antler).toBeUndefined()
    advance(s,12)
    expect(s.kit.uses.antler).toBe(1);expect(s.kit.procs).toBe(1);expect(s.honeyWard).toBe(false);expect(s.kit.antler).toBeUndefined()
    expect(s.art.focus).toBeGreaterThan(0)
  }
})

test('角片落在墙内，暂停停表，越过可拾，最后一敌优先清除、不会折算余烬', () => {
  const s=antlerRun()
  s.player.x=8;s.player.z=LIMIT;s.enemies[0].x=10;s.enemies[0].z=LIMIT
  s.technique.held=FORM_RULES.charge
  advance(s,1,{released:true,aim:s.enemies[0]});advance(s,6)
  const piece=s.kit.antler
  expect(piece?.phase).toBe('fallen')
  if(piece?.phase!=='fallen')throw Error('missing antler')
  expect(piece.z).toBeCloseTo(LIMIT-1.8)
  const life=piece.life;step(s,blankInput(),0);expect(piece.life).toBe(life)
  s.player.x=piece.x-.80;s.player.z=piece.z
  advance(s,1,{mx:1,dash:true})
  expect(s.kit.antler?.phase).toBe('loaded')
  s.enemies=[];advance(s,1);expect(s.kit.antler).toBeUndefined();expect(s.embers).toBe(0)
})

test('拾角前已按下的缓存留住角，拾角后再按并按住可跨越射击冷却，挥空也耗角', () => {
  const s=antlerRun()
  s.kit.antler={phase:'fallen',x:0,z:0,origin:{x:0,z:0},life:1}
  s.player.cd=.08
  advance(s,1,{fire:true,pressed:true})
  advance(s,7,{fire:true})
  expect(s.kit.antler).toMatchObject({phase:'loaded'})
  expect(s.shots.some(sh=>sh.antlerShot)).toBe(false)
  advance(s,1,{released:true})
  s.player.cd=.27
  advance(s,1,{fire:true,pressed:true,aim:{x:-10,z:0}})
  advance(s,17,{fire:true,aim:{x:-10,z:0}})
  expect(s.shots.some(sh=>sh.antlerShot)).toBe(true)
  advance(s,80);expect(s.kit.procs).toBe(0);expect(s.kit.antler).toBeUndefined()
})

test('拾角按触达时刻和剩余寿命判定，空放震荡不会代替拾角', () => {
  const s=antlerRun()
  s.kit.antler={phase:'fallen',x:.84,z:0,origin:{x:0,z:0},life:.001}
  advance(s,1,{dash:true,mx:1})
  expect(s.kit.antler).toBeUndefined()
  s.kit.antler={phase:'fallen',x:-8,z:-8,origin:{x:-7,z:-7},life:.5}
  advance(s,1,{nova:true})
  expect(s.kit.antler.phase).toBe('fallen')
  wearSpoil(s,null)
  expect(s.kit.antler).toBeUndefined()
})

test('复盘只列本局佩戴过的装备，保留零次和换下记录，重试重新计数', () => {
  const s = createRun('hunt', 431, 'cinder', 'bow', 'worn', 'stored', {
    active: 'antler', owned: ['antler','shell','lens'], clears:{nest:0,vault:0}
  })
  expect(gearResults(s)).toEqual([{id:'bell',worn:true,count:0},{id:'antler',worn:true,count:0}])
  wearCharm(s, 'shuttle'); wearSpoil(s, 'shell')
  const near = foe(600, s.player.x+.5, s.player.z)
  s.enemies = [near]
  spoilNova(s, noHit); spoilHurt(s, 20)
  clearSpoilTemps(s)
  expect(gearResults(s)).toEqual([
    {id:'shuttle',worn:true,count:0},{id:'shell',worn:true,count:1},
    {id:'bell',worn:false,count:0},{id:'antler',worn:false,count:0},
  ])
  expect(s.kit.procs).toBe(1)
  wearSpoil(s, 'antler'); wearCharm(s, 'bell'); wearSpoil(s, null)
  expect(gearResults(s).find(row=>row.id==='shell')).toEqual({id:'shell',worn:false,count:1})
  const retry = createRun('hunt', 431, 'cinder', 'bow', 'stored', 'worn', s.kit)
  expect(gearResults(retry)).toEqual([{id:'shuttle',worn:true,count:0}])
})

test('已发霜角射弹在换装后贯穿两敌，只给原角扣记录一次命中', () => {
  for (const frame of ['bow','wheel'] as const) {
    const s = antlerRun(frame)
    const targets = s.enemies.map(e=>e.hp)
    s.kit.antler = {phase:'loaded',tap:false}
    advance(s,1,{fire:true,pressed:true,aim:s.enemies[0]})
    expect(s.shots[0].antlerShot).toBe(true)
    expect(wearSpoil(s,'lens')).toBe(true)
    advance(s,32)
    expect(s.enemies.every((e,i)=>e.hp < targets[i])).toBe(true)
    expect(s.kit.uses).toEqual({antler:1,lens:0})
    expect(s.kit.procs).toBe(1)
  }
})
