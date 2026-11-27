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

test('a held fire bow needs four hits with springs at either rank; the trained piercing core kills on its third ignition',()=>{
  for(const rank of [0,1] as const) {
    const spring=guardFirst({rank,relic:'flint'})
    const core=guardFirst({rank,relic:'thread'})
    expect(spring.guardHealth).toHaveLength(4)
    expect(spring.guardHealth[2]).toBeCloseTo(rank===0?18:14.85)
    expect(core.guardHealth[0]).toBeCloseTo(rank===0?72.75:71.4375)
    expect(core.guardHealth[1]).toBeCloseTo(rank===0?46.5:43.875)
    expect(core.guardHealth).toHaveLength(rank===0?4:3)
    expect(core.guardHealth[2]).toBeCloseTo(rank===0?2.25:0)
    expect(core.phaseAt).toBeGreaterThan(core.lockAt)
    expect(core.lockedRadius).toBe(6.7)
  }
})

test('redirecting the saved arrow with star rain changes which wingbeat actually locks',()=>{
  const base=guardFirst({rank:0,relic:'thread',starRain:true})
  const trained=guardFirst({rank:1,relic:'thread',starRain:true})
  const late=guardFirst({rank:1,relic:'thread',starRain:true,lateSwitch:true})
  expect(trained.guardDown).toBeLessThan(base.guardDown)
  expect([base.skillAt,trained.skillAt,late.skillAt]).toEqual([97,97,97])
  expect([base.lockAt,trained.lockAt,late.lockAt]).toEqual([248,248,248])
  expect([base.phaseAt,trained.phaseAt,late.phaseAt]).toEqual([275,240,257])
  expect([base.lockedRadius,trained.lockedRadius,late.lockedRadius]).toEqual([6.7,7.35,6.7])
  expect(base.lockHealth).toBeCloseTo(473.5)
  expect(trained.lockHealth).toBeCloseTo(432.8125)
  expect(late.lockHealth).toBeCloseTo(460.375)
})

test('an earlier first wingbeat can still lock its regular radius at both ranks with the same play',()=>{
  for(const rank of [0,1] as const) {
    const early=guardFirst({rank,relic:'thread',starRain:true,seed:1})
    expect(early.skillAt).toBeGreaterThan(0)
    expect(early.phaseAt).toBeGreaterThan(early.lockAt)
    expect(early.lockedRadius).toBe(6.7)
  }
})
