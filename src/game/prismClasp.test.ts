import { expect, test } from 'bun:test'
import { chooseRelic, createRun, step } from './sim'
import { blankInput, type Entity, type FrameId, type Input, type State } from './types'
import type { PrismOrder } from './prismOrder'
import { FORM_RULES } from './forms'
import { returnWheel } from './technique'

const dt=1/60
function tick(s:State,n=1,input:Partial<Input>={}) {
  for(let i=0;i<n;i++) step(s,{...blankInput(),...input},dt)
}
function reward(order?: Partial<PrismOrder>) {
  const s=createRun('hunt',17)
  s.phase='reward'; s.choices=['root']
  chooseRelic(s,'root',{route:'classic',commission:order?'prism':undefined})
  if (order) Object.assign(s.prismOrder!,order)
  s.wave=s.waves; s.enemies=[]; s.between=0
  tick(s)
  return s
}
function arena(frame:FrameId='bow') {
  const s=reward({phase:'fired',interrupted:true})
  s.frame=frame
  chooseRelic(s,'prismClasp')
  const e=s.enemies[0]
  Object.assign(s.player,{x:0,z:0})
  Object.assign(e,{x:0,z:-4,hp:1500,maxHp:1500,stun:20,cooldown:20})
  return {s,e}
}
function cast(s:State,e:Entity) {
  s.warnings.push({id:++s.serial,owner:e.id,x:e.x,z:e.z,shape:'disc',pattern:'slam',
    radius:2,length:0,dx:0,dz:1,time:1,total:1,damage:20,dodged:false})
}
function interrupt(s:State,e:Entity) {
  cast(s,e); tick(s,1,{nova:true})
  expect(s.prismClasp!.opening!.targets).toContain(e.id)
  expect(s.warnings.some(w=>w.owner===e.id)).toBe(false)
}
function release(s:State,aim?:Entity) {
  s.technique.held=FORM_RULES.charge
  tick(s,1,{released:true,aim:aim??null})
}
test('only a completed objective offers the clasp among three unique second rewards',()=>{
  for(const order of [undefined,{phase:'accepted'},{phase:'skipped'},{phase:'fired',wolves:1},
      {phase:'fired',wolves:2},{phase:'fired',interrupted:true}] as const) {
    const s=reward(order)
    expect(new Set(s.choices).size).toBe(3)
    expect(s.choices).toHaveLength(3)
    const earned=order?.phase==='fired' && (s.prismOrder!.wolves>=2 || s.prismOrder!.interrupted)
    expect(s.choices.includes('prismClasp')).toBe(earned)
    expect(s.prismClasp).toBeUndefined()
    if(earned) {
      chooseRelic(s,s.choices.find(id=>id!=='prismClasp')!)
      expect(s.stage).toBe(2)
      expect(s.prismClasp).toBeUndefined()
    }
  }
})
for (const frame of ['bow','wheel'] as const) {
  test(frame+' refunds exactly two seconds on a fresh full release hitting the interrupted enemy',()=>{
    const {s,e}=arena(frame)
    interrupt(s,e)
    tick(s,60,{fire:true})
    expect(s.prismClasp!.uses).toBe(0)
    expect(s.technique.held).toBe(FORM_RULES.charge)
    const before=s.player.novaCd
    tick(s,1,{released:true})
    expect(s.prismClasp!.uses).toBe(0)
    tick(s,20)
    expect(s.prismClasp!.uses).toBe(1)
    expect(s.player.novaCd).toBeCloseTo(before-21*dt-2,7)
    release(s);tick(s,16)
    expect(s.prismClasp!.uses).toBe(1)
  })
}
test('empty pulse, an independent seal and an interrupted enemy killed by the pulse give no opening',()=>{
  for(const scenario of ['idle','outside','seal','killed']){
    const {s,e}=arena()
    if(scenario!=='idle')cast(s,e)
    if(scenario==='outside')e.x=8
    if(scenario==='seal')s.warnings[0].sealSide=-1
    if(scenario==='killed')e.hp=30
    tick(s,1,{nova:true});expect(s.prismClasp!.opening).toBeUndefined()
  }
})
test('unrelated enemies, frontal guard, returns and expired windows do not refund',()=>{
  for (const scenario of ['other','guard','return','expired','ready']) {
    const {s,e}=arena(scenario==='return'?'wheel':'bow')
    interrupt(s,e)
    let target=e
    if(scenario==='other') {
      target={...e,id:++s.serial,x:3,z:0};s.enemies.push(target)
    }
    if(scenario==='guard')Object.assign(e,{elite:true,guard:0,guardAngle:0})
    if(scenario==='expired')tick(s,181)
    if(scenario==='ready')s.player.novaCd=0
    release(s,target)
    if(scenario==='return') {
      const shot=s.shots.find(sh=>sh.wheel==='out')!
      shot.z=e.z-2
      returnWheel(shot)
    }
    const hp=target.hp
    tick(s,24)
    expect(target.hp).toBeLessThan(hp)
    expect(s.prismClasp!.uses).toBe(0)
  }
})
test('a release already in flight cannot borrow a later interrupt, even after a first interrupt',()=>{
  for(const startWithWindow of [false,true]){
    const {s,e}=arena()
    if(startWithWindow)interrupt(s,e)
    release(s)
    expect(s.shots).toHaveLength(1)
    s.player.novaCd=0
    interrupt(s,e)
    const hp=e.hp
    tick(s,16)
    expect(e.hp).toBeLessThan(hp)
    expect(s.prismClasp!.uses).toBe(0)
  }
})
test('one nova interrupting two enemies gives a piercing release one refund',()=>{
  const {s,e}=arena()
  const second={...e,id:++s.serial,z:e.z-.7}
  s.enemies.push(second)
  cast(s,second);interrupt(s,e)
  expect(s.prismClasp!.opening!.targets).toEqual([e.id,second.id])
  release(s)
  const hp=second.hp
  tick(s,20)
  expect(second.hp).toBeLessThan(hp)
  expect(s.prismClasp!.uses).toBe(1)
})
test('interruptible raven wind and fan grant a window, flight and grounded recovery do not',()=>{
  for(const phase of ['wind','fan','fly','perch'] as const){
    const {s,e}=arena()
    e.kind='raven';s.ferry=true
    s.raven={phase,left:.8,from:{x:0,z:-4},to:{x:0,z:2},double:true,second:false,touched:false}
    tick(s,1,{nova:true})
    expect(!!s.prismClasp!.opening).toBe(phase==='wind'||phase==='fan')
  }
})
