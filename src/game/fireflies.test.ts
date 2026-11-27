import { expect, test } from 'bun:test'
import { FIREFLIES, crossesFireflies, roostSwarm, type CartResult } from './cart'
import { chooseRelic, createRun, step } from './sim'
import { blankInput, FIXED_STEP, type Input, type Mode, type State } from './types'

function tick(s:State,frames=1,input:Partial<Input>={}){
  for(let i=0;i<frames;i++)step(s,{...blankInput(),...input},FIXED_STEP)
}

function roost(result:CartResult|undefined,mode:Mode='hunt',bell=false){
  const s=createRun(mode,102,'arc')
  if(bell){
    s.enemies=[]
    Object.assign(s.player,{x:-2.6,z:0})
    tick(s,30);tick(s,1,{mx:1})
    expect(s.mistGear?.id).toBe('twinBell')
  }
  s.phase='reward';s.choices=['flint']
  chooseRelic(s,'flint','nest',false,result!==undefined)
  s.enemies=[];s.between=.001;tick(s)
  if(result==='delivered'){
    for(const e of s.enemies)e.stun=10
    for(let n=0;n<241;n++){
      Object.assign(s.player,{x:s.cart!.x,z:s.cart!.z})
      tick(s)
    }
  }else if(result==='broken'){
    // Both dives land on the same cart before the wave ends.
    const skates=s.enemies.filter(e=>e.kind==='skate')
    for(const e of skates)Object.assign(e,{x:s.cart!.x,z:s.cart!.z-3,stun:0,cooldown:0})
    Object.assign(s.player,{x:-9,z:9})
    tick(s,53)
  }
  s.enemies=[];s.between=.001;tick(s)
  expect([s.wave,s.cartOrder]).toEqual([3,result])
  const [matron,guard]=s.enemies
  Object.assign(matron,{x:1,z:-6,stun:12})
  Object.assign(guard,{x:FIREFLIES.x-3,z:FIREFLIES.z,stun:0,cooldown:0})
  Object.assign(s.player,{x:FIREFLIES.x+.7,z:FIREFLIES.z,invul:0})
  return {s,guard,matron}
}

test('only a delivered cart brings a swarm to the existing boss guard',()=>{
  for(const result of [undefined,'late','broken','delivered'] as const){
    const {s,guard}=roost(result)
    expect(s.enemies.map(e=>e.kind)).toEqual(['matron','skate'])
    if(result==='delivered')expect(guard.fireflies).toBe('waiting')
    else expect(guard.fireflies).toBeUndefined()
    expect(s.cart).toBeUndefined()
  }
})

for(const mode of ['hunt','nightmare'] as const){
  test(mode+' crossing is spent only on landing; leaving the lock avoids damage independently',()=>{
    for(const evade of [false,true]){
      const {s,guard}=roost('delivered',mode)
      tick(s)
      const w=s.warnings.find(w=>w.owner===guard.id)!
      expect(crossesFireflies(w)).toBe(true)
      expect(guard.fireflies).toBe('waiting')
      const hp=s.player.hp, ticks=Math.ceil(w.time/FIXED_STEP)
      tick(s,ticks-1,{mz:evade?1:0})
      expect(guard.fireflies).toBe('waiting')
      tick(s)
      expect(guard.stun).toBe(FIREFLIES.recovery)
      expect(s.fx.filter(f=>f.cartCue==='fireflyScatter')).toHaveLength(1)
      expect(guard.x).toBeCloseTo(w.x+w.dx*w.length)
      expect(guard.hp).toBe(guard.maxHp)
      expect(hp-s.player.hp).toBe(evade?0:mode==='hunt'?15:22)
      const spent=guard.fireflies
      if(typeof spent!=='object')throw new Error('the dive did not scatter the swarm')
      tick(s,60)
      expect(guard.stun).toBeCloseTo(.8)
      expect(s.warnings.some(next=>next.owner===guard.id)).toBe(false)
      Object.assign(s.player,{x:FIREFLIES.x-1.8,z:FIREFLIES.z})
      for(let n=0;n<155 && !s.warnings.some(next=>next.owner===guard.id);n++)tick(s)
      const second=s.warnings.find(next=>next.owner===guard.id)!
      expect(crossesFireflies(second)).toBe(true)
      tick(s,Math.ceil(second.time/FIXED_STEP))
      expect(guard.stun).toBe(.37)
      expect(guard.fireflies).toEqual(spent)
    }
  })
}

test('outside the finite lane, an interrupted lock, and a frozen clock all preserve the swarm',()=>{
  for(const action of ['miss','interrupt','pause'] as const){
    const {s,guard}=roost('delivered')
    if(action==='miss'){
      s.player.z+=2;guard.z+=2
    }
    tick(s)
    const w=s.warnings.find(w=>w.owner===guard.id)!
    expect(crossesFireflies(w)).toBe(action!=='miss')
    if(action==='pause'){
      step(s,blankInput(),0)
      expect(s.warnings).toContain(w)
    }else{
      tick(s,1,{nova:action==='interrupt'})
      tick(s,45)
      expect(s.warnings).not.toContain(w)
    }
    expect(guard.fireflies).toBe('waiting')
    if(action==='miss')expect(guard.stun).toBeGreaterThan(0)
  }
})

test('the swarm radius counts a grazing wing but excludes a line ending short',()=>{
  const {s,guard}=roost('delivered')
  tick(s)
  const w=s.warnings.find(w=>w.owner===guard.id)!
  for(const [gap,hit] of [[-.001,true],[.001,false]] as const){
    expect(crossesFireflies({...w,z:FIREFLIES.z+FIREFLIES.radius+w.radius+gap})).toBe(hit)
    expect(crossesFireflies({...w,length:FIREFLIES.x-w.x-FIREFLIES.radius+gap})).toBe(!hit)
  }
})

test('a linked guard can be shot during recovery to hurt the matron, or left behind',()=>{
  const {s,guard,matron}=roost('delivered','hunt',true)
  guard.stun=2
  for(const target of [matron,guard]){
    tick(s,1,{fire:true,aim:target})
    tick(s,32)
  }
  expect(s.mistGear).toEqual({id:'twinBell',first:matron.id,second:guard.id})
  for(let n=0;n<90 && !s.warnings.some(w=>w.owner===guard.id);n++)tick(s)
  const dive=s.warnings.find(w=>w.owner===guard.id)!
  tick(s,Math.ceil(dive.time/FIXED_STEP),{mz:1})
  expect(guard.stun).toBe(FIREFLIES.recovery)
  const flee=structuredClone(s),before=[guard.hp,matron.hp]
  tick(s,1,{fire:true,aim:guard});tick(s,30)
  const loss=before[0]-guard.hp
  expect(loss).toBeGreaterThan(0)
  expect(before[1]-matron.hp).toBeCloseTo(loss*.35)
  tick(flee,75,{mz:1})
  expect(flee.player.z-s.player.z).toBeGreaterThan(6)
  expect(flee.enemies.map(e=>e.hp)).toEqual([before[1],before[0]])
  expect(flee.enemies[1].stun).toBeGreaterThan(0)
})

test('an interrupt during the opening cannot shorten the existing firefly recovery',()=>{
  const {s,guard}=roost('delivered')
  tick(s)
  tick(s,Math.ceil(s.warnings[0].time/FIXED_STEP))
  const before=guard.stun
  tick(s,1,{nova:true})
  expect(guard.hp).toBeGreaterThan(0)
  expect(guard.stun).toBeCloseTo(before-FIXED_STEP,6)
})

test('a nightmare joint dive can scatter the swarm while the wingbeat still lands',()=>{
  const {s,guard,matron}=roost('delivered','nightmare')
  Object.assign(matron,{x:FIREFLIES.x+.6,z:FIREFLIES.z,hp:matron.maxHp*.5,stun:0,turn:1,cooldown:0})
  Object.assign(s.player,{x:matron.x,z:matron.z+4})
  tick(s)
  const ring=s.warnings.find(w=>w.pattern==='wingbeat')!
  const dive=s.warnings.find(w=>w.id===ring.roost?.lane)!
  expect(crossesFireflies(dive)).toBe(true)
  const hp=s.player.hp
  tick(s,Math.ceil(dive.time/FIXED_STEP))
  expect(hp-s.player.hp).toBe(38)
  expect(guard.stun).toBe(FIREFLIES.recovery)
  expect(matron.stun).toBe(0)
})

test('killing the diving guard removes the unused swarm without spending it or changing the boss prize',()=>{
  const {s,guard,matron}=roost('delivered')
  tick(s)
  expect(roostSwarm(s)?.phase).toBe('lined')
  guard.hp=1
  tick(s,30,{fire:true,aim:guard})
  expect(s.enemies).toEqual([matron])
  expect(s.warnings.some(w=>w.owner===guard.id)).toBe(false)
  expect(roostSwarm(s)).toBeUndefined()
  expect(s.fx.some(f=>f.cartCue==='fireflyScatter')).toBe(false)
  expect(s.kit.owned).toHaveLength(0)
  matron.hp=1
  tick(s,120,{fire:true,aim:matron})
  expect(s.phase).toBe('reward')
  expect(s.kit.owned).toEqual(['plume'])
  chooseRelic(s,'huskheart')
  expect(s.stage).toBe(2)
  expect(roostSwarm(s)).toBeUndefined()
  expect(roostSwarm(createRun())).toBeUndefined()
})
