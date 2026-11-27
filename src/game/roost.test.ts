import { expect, test } from 'bun:test'
import { roostRefuge } from './routes'
import { chooseRelic, createRun, inside, step } from './sim'
import { blankInput, FIXED_STEP, LIMIT, type Input, type Mode, type State } from './types'

function tick(s:State, frames=1, input:Partial<Input>={}) {
  for (let i=0;i<frames;i++) step(s,{...blankInput(),...input},FIXED_STEP)
}
function nest(mode:Mode='nightmare') {
  const s=createRun(mode,37)
  s.phase='reward'; s.choices=['flint']; chooseRelic(s,'flint','nest')
  s.enemies=[]; s.wave=2; s.between=.001; tick(s)
  const [matron,guard]=s.enemies
  Object.assign(matron,{x:0,z:0,hp:matron.maxHp*.5,stun:0,cooldown:0,turn:1})
  Object.assign(guard,{x:5.8,z:0,stun:0,cooldown:1})
  Object.assign(s.player,{x:1.4,z:0,invul:0})
  return {s,matron,guard}
}

test('the existing guard locks one side at the enraged nightmare wingbeat and lands exactly with the ring',()=>{
  for (const side of [-1,1]) {
    const {s,guard}=nest()
    guard.x*=side; s.player.x*=side
    tick(s)
    const [ring,lane]=s.warnings
    expect(ring.roost?.lane).toBe(lane.id)
    expect([ring.pattern,lane.pattern,lane.owner]).toEqual(['wingbeat','swoop',guard.id])
    expect(ring.roost!.opening.x).toBeCloseTo(-side*1.7)
    expect(lane.total).toBeCloseTo(.952)
    expect(lane.time).toBe(ring.time)
    tick(s,56)
    expect(s.player.hp).toBe(s.player.maxHp)
    tick(s)
    expect(s.player.maxHp-s.player.hp).toBe(19)
    expect(guard.x).toBeCloseTo(0)
    expect(s.warnings).toHaveLength(0)
  }
})

test('walking across the inner ring while firing avoids the locked dive and keeps damaging the matron',()=>{
  const {s,matron}=nest()
  tick(s)
  const [ring,lane]=s.warnings
  const original=[lane.x,lane.z,lane.dx,lane.dz,lane.length]
  expect(inside(ring,s.player,.25)).toBe(false)
  expect(inside(lane,s.player,.25)).toBe(true)
  const hp=matron.hp
  tick(s,33,{mx:-1,fire:true})
  expect([lane.x,lane.z,lane.dx,lane.dz,lane.length]).toEqual(original)
  expect(s.player.x).toBeCloseTo(ring.roost!.opening.x,1)
  tick(s,24,{fire:true})
  expect(s.player.hp).toBe(s.player.maxHp)
  expect(matron.hp).toBeLessThan(hp)
})

test('a pulse from the threatened inner flank stops both attacks; a pulse by the distant guard stops only the dive',()=>{
  for (const inner of [false,true]) {
    const {s,guard}=nest()
    if (!inner) Object.assign(s.player,{x:6.2,z:0})
    tick(s); tick(s,1,{nova:true})
    expect(s.warnings.map(w=>w.pattern)).toEqual(inner?[]:['wingbeat'])
    expect(guard.hp).toBeGreaterThan(0)
    expect(guard.stun).toBeGreaterThan(0)
    tick(s,56)
    expect(s.player.maxHp-s.player.hp).toBe(inner?0:32)
  }
})

test('killing the guard before the wingbeat leaves the same inner position safe and awards the matron trophy only on her death',()=>{
  const {s,guard,matron}=nest()
  guard.hp=1
  Object.assign(s.player,{x:6.2,z:0})
  tick(s,1,{nova:true})
  expect(s.enemies).toEqual([matron])
  expect(s.warnings.map(w=>w.pattern)).toEqual(['wingbeat'])
  expect(s.kit.owned).toEqual([])
  tick(s,51,{mx:-1}); tick(s,6)
  expect(s.player.x).toBeCloseTo(1.4,1)
  expect(s.player.hp).toBe(s.player.maxHp)
  matron.hp=1; tick(s,20,{fire:true})
  expect(s.kit.owned).toEqual(['plume'])
})

test('a stunned or already diving guard keeps its own recovery or lock, and ordinary wingbeats and seedpods never call it',()=>{
  for (const scenario of ['stun','diving','hunt','threshold','pods','wave','route'] as const) {
    const {s,guard,matron}=nest(scenario==='hunt'?'hunt':'nightmare')
    if (scenario==='stun') guard.stun=.5
    if (scenario==='diving') { matron.cooldown=1.2; guard.cooldown=0; tick(s); matron.cooldown=0 }
    if (scenario==='threshold') matron.hp=matron.maxHp*.52
    if (scenario==='pods') matron.turn=2
    if (scenario==='wave') s.wave=2
    if (scenario==='route') s.route='classic'
    const old=s.warnings[0]
    tick(s)
    expect(s.warnings.some(w=>!!w.roost)).toBe(false)
    expect(s.warnings.filter(w=>w.pattern==='swoop').length).toBe(scenario==='diving'?1:0)
    if (old) expect(s.warnings[0]).toBe(old)
  }
})

test('the guard finishes an already locked dive if the matron alone is interrupted',()=>{
  const {s,guard}=nest()
  guard.x=7.5
  tick(s); tick(s,1,{nova:true})
  expect(s.warnings.map(w=>w.pattern)).toEqual(['swoop'])
  tick(s,56)
  expect(s.player.maxHp-s.player.hp).toBe(19)
})

test('the indicated foothold stays on the board and outside both hitboxes near edges, corners and overlapping starts',()=>{
  for (const x of [-LIMIT,-LIMIT+.5,0,LIMIT-.5,LIMIT]) for (const z of [-LIMIT,0,LIMIT]) {
    for (const radius of [0,1.1,1.3,5]) for (let i=0;i<8;i++) {
      const {s,matron,guard}=nest()
      Object.assign(matron,{x,z})
      guard.x=Math.max(-LIMIT,Math.min(LIMIT,x+radius*Math.cos(i*Math.PI/4)))
      guard.z=Math.max(-LIMIT,Math.min(LIMIT,z+radius*Math.sin(i*Math.PI/4)))
      tick(s)
      const [ring,lane]=s.warnings, opening=ring.roost!.opening
      expect(Math.max(Math.abs(opening.x),Math.abs(opening.z))).toBeLessThanOrEqual(LIMIT)
      expect(inside(ring,opening,.45)||inside(lane,opening,.45)).toBe(false)
      expect(lane.length).toBeGreaterThan(.45)
    }
  }
})

test('the shared HUD and ground marker expire if either caster is killed during the lock',()=>{
  for (const target of ['guard','matron'] as const) {
    const {s,guard,matron}=nest()
    const victim=target==='guard'?guard:matron
    victim.hp=1
    Object.assign(s.player,{x:victim.x,z:-1})
    tick(s)
    expect(roostRefuge(s.warnings)?.opening).toEqual(s.warnings[0].roost!.opening)
    tick(s,6,{fire:true,aim:{x:victim.x,z:0}})
    expect(s.warnings.map(w=>w.pattern)).toEqual([target==='guard'?'wingbeat':'swoop'])
    expect(roostRefuge(s.warnings)).toBeUndefined()
  }
})

test('a free guard saves an ordinary dive that would still be recovering at the next enraged wingbeat',()=>{
  const {s,guard,matron}=nest()
  guard.cooldown=0; matron.cooldown=.5
  tick(s,29)
  expect(s.warnings).toHaveLength(0)
  tick(s,2)
  expect(roostRefuge(s.warnings)).toBeDefined()
})
