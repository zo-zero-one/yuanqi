import { expect, test } from 'bun:test'
import { chooseRelic, createRun, step } from './sim'
import { blankInput, FIXED_STEP, type Entity, type FrameId, type State } from './types'
import { hasMistFinds, MIST_FINDS, type MistId } from './mistRelics'

const idle=blankInput()
function tick(s:State,n:number,input=idle) {
  for(let i=0;i<n;i++)step(s,input,FIXED_STEP)
}
function take(id:MistId,frame:FrameId='bow') {
  const s=createRun('hunt',21,'arc',frame)
  expect(hasMistFinds(s)).toBe(false)
  s.enemies=[]
  tick(s,1)
  expect(hasMistFinds(s)).toBe(true)
  const spot=MIST_FINDS.find(f=>f.id===id)!
  Object.assign(s.player,{x:spot.x,z:spot.z+1.2})
  tick(s,8,{...idle,mz:-1})
  expect(s.mistGear?.id).toBe(id)
  expect(s.relics).toEqual([id])
  tick(s,75)
  expect(s.wave).toBe(2)
  expect(hasMistFinds(s)).toBe(false)
  return s
}
function ordinary(s:State,target:Entity) {
  s.player.cd=0
  step(s,{...idle,fire:true,aim:target},FIXED_STEP)
  tick(s,28)
}
function stationary(e:Entity,x:number,z:number) {
  Object.assign(e,{x,z,stun:60,wind:0,guard:60})
}

for(const frame of ['bow','wheel'] as const) {
  test(frame+' binds a real nest escort and matron, shares actual lost health once',()=>{
    const s=take('twinBell',frame)
    s.phase='reward';s.choices=['flint'];chooseRelic(s,'flint','nest')
    s.wave=2;s.enemies=[];s.between=0;tick(s,1)
    const matron=s.enemies.find(e=>e.kind==='matron')!,skate=s.enemies.find(e=>e.kind==='skate')!
    stationary(matron,0,-2);stationary(skate,3,2)
    ordinary(s,matron);ordinary(s,skate)
    expect(s.mistGear).toMatchObject({id:'twinBell',first:matron.id,second:skate.id})
    // Let returning blades finish before measuring the next attack.
    tick(s,90)
    const bossBefore=matron.hp
    skate.hp=4
    ordinary(s,skate)
    expect(skate.hp).toBe(0)
    expect(bossBefore-matron.hp).toBeCloseTo(1.4)
    expect(s.stageKills).toBe(1)
    expect(s.mistGear).toEqual({id:'twinBell',first:matron.id})
    expect(createRun().mistGear).toBeUndefined()
  })
  test(frame+' caps nails separately on each enemy and cashes them only on actual Q impact',()=>{
    const s=take('rendNail',frame),[target,other]=s.enemies
    s.enemies=[target,other]
    Object.assign(s.player,{x:0,z:0})
    stationary(target,0,-2);stationary(other,6,0)
    target.hp=target.maxHp=500
    for(let i=0;i<4;i++)ordinary(s,target)
    ordinary(s,other)
    expect([target.nails,other.nails]).toEqual([3,1])
    tick(s,90)
    const control=structuredClone(s)
    delete control.enemies[0].nails
    for(const run of [s,control]) {
      tick(run,1,{...idle,skill:true})
      tick(run,40)
    }
    expect(control.enemies[0].hp-target.hp).toBeCloseTo(27)
    expect(target.nails).toBeUndefined()
    expect(other.nails).toBe(1)
  })
}

test('walking past the two finds selects only one, and an unclaimed offer expires at departure',()=>{
  const s=take('twinBell')
  Object.assign(s.player,{x:2.6,z:1.1})
  tick(s,8,{...idle,mz:-1})
  expect(s.relics).toEqual(['twinBell'])
  const skip=createRun('hunt',22)
  skip.enemies=[];tick(skip,70)
  expect(skip.wave).toBe(2)
  expect(hasMistFinds(skip)).toBe(true)
  skip.enemies=[];tick(skip,45)
  expect(skip.phase).toBe('reward')
  expect(skip.mistGear).toBeUndefined()
  expect(hasMistFinds(skip)).toBe(false)
})
