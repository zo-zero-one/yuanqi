import { expect, test } from 'bun:test'
import { chooseRelic, createRun, step } from './sim'
import { blankInput, FIXED_STEP } from './types'

type Volley = { rank:0|1; relic:'flint'|'thread'; starRain?:boolean; lateSwitch?:boolean; seed?:number }

function guardFirst({rank,relic,starRain=false,lateSwitch=false,seed=9}:Volley) {
  const s=createRun('nightmare',seed,'cinder','bow',undefined,undefined,undefined,undefined,undefined,{rank,focus:'weapon'})
  s.phase='reward'; s.choices=[relic]; chooseRelic(s,relic,'nest')
  // Isolate the third wave. The simulation spawns both enemies at full health with its own timers.
  s.enemies=[]; s.wave=2; s.between=0; step(s,blankInput(),FIXED_STEP)
  const [matron,guard]=s.enemies
  expect([matron.kind,matron.hp,guard.kind,guard.hp]).toEqual(['matron',842,'skate',99])
  const guardHealth:number[]=[]
  let guardDown=0, phaseAt=0, skillAt=0, lockAt=0, lockedRadius=0, lockHealth=0
  let extraArrow=lateSwitch
  for(let frame=1;frame<=600;frame++) {
    const alive=guard.hp>0
    const hp=guard.hp
    const serial=s.serial
    const skill=starRain && !alive && !skillAt && s.warnings.some(w=>w.pattern==='husks')
    if(skill)skillAt=frame
    step(s,{...blankInput(),fire:true,aim:alive||extraArrow?guard:matron,skill},FIXED_STEP)
    if(alive && guard.hp<hp)guardHealth.push(guard.hp)
    if(!alive && extraArrow && s.fx.some(f=>f.kind==='muzzle' && f.id>serial))extraArrow=false
    if(!guardDown && guard.hp===0)guardDown=frame
    if(!phaseAt && matron.hp<matron.maxHp*.52)phaseAt=frame
    const ring=s.warnings.find(w=>w.pattern==='wingbeat')
    if(ring && !lockAt) {
      lockAt=frame; lockedRadius=ring.radius; lockHealth=matron.hp
      expect(ring.roost).toBeUndefined()
    }
    if(lockAt && phaseAt && guardDown) return {guardHealth,guardDown,phaseAt,skillAt,lockAt,lockedRadius,lockHealth}
  }
  throw new Error('The guard, phase transition and first wingbeat did not all resolve')
}

test('at level two, springs still take four hits on the guard and either core kills on the third ignition',()=>{
  for(const rank of [0,1] as const) {
    const spring=guardFirst({rank,relic:'flint'})
    const core=guardFirst({rank,relic:'thread'})
    const hit=21*1.1*(rank===1 ? 1.05 : 1)
    expect(spring.guardHealth).toHaveLength(4)
    expect(spring.guardHealth[2]).toBeCloseTo(99-3*hit-18)
    expect(core.guardHealth[0]).toBeCloseTo(99-hit*1.25)
    expect(core.guardHealth[1]).toBeCloseTo(99-2*hit*1.25)
    expect(core.guardHealth).toHaveLength(3)
    expect(core.guardHealth[2]).toBe(0)
    expect(core.phaseAt).toBeGreaterThan(core.lockAt)
    expect(core.lockedRadius).toBe(6.7)
  }
})

test('the level-two bow and star rain can cross the phase threshold before the first wingbeat',()=>{
  const base=guardFirst({rank:0,relic:'thread',starRain:true})
  const trained=guardFirst({rank:1,relic:'thread',starRain:true})
  const late=guardFirst({rank:0,relic:'thread',starRain:true,lateSwitch:true})
  expect(trained.guardDown).toBe(base.guardDown)
  expect(late.skillAt).toBe(base.skillAt)
  expect(late.lockAt).toBe(base.lockAt)
  expect(trained.lockHealth).toBeLessThan(base.lockHealth)
  expect(base.phaseAt).toBeLessThan(base.lockAt)
  expect(late.phaseAt).toBeGreaterThan(late.lockAt)
  expect([base.lockedRadius,trained.lockedRadius,late.lockedRadius]).toEqual([7.35,7.35,6.7])
})

test('at an earlier first cast, rank still matters for the locked radius',()=>{
  for(const rank of [0,1] as const) {
    const early=guardFirst({rank,relic:'thread',starRain:true,seed:1})
    expect(early.skillAt).toBeGreaterThan(0)
    expect(early.phaseAt<early.lockAt).toBe(rank===1)
    expect(early.lockedRadius).toBe(rank===1?7.35:6.7)
  }
})
