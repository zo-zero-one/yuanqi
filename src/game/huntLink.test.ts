import { expect, test } from 'bun:test'
import { chooseRelic, createRun, step } from './sim'
import { FORM_RULES } from './forms'
import { returnWheel } from './technique'
import { blankInput, type Entity, type FrameId, type Input, type State } from './types'
import type { LinkFinish, LinkStyle } from './huntLink'
import type { Focus } from './training'

function frames(s:State,n:number,i:Partial<Input>={}) {
  for(let j=0;j<n;j++) step(s,{...blankInput(),...i},1/60)
}
function trial(style:LinkStyle,frame:FrameId='bow',focus:Focus='weapon',finish?:LinkFinish) {
  const s=createRun('hunt',61,'rime',frame,undefined,undefined,undefined,undefined,undefined,{rank:0,focus})
  s.phase='reward';s.choices=['flint'];chooseRelic(s,'flint',{route:'classic',style})
  if(finish) {
    s.phase='reward';s.choices=['sun'];chooseRelic(s,'sun',{route:'classic',finish})
  }
  s.enemies=s.enemies.slice(0,1)
  const e=s.enemies[0]
  Object.assign(e,{x:0,z:2.9,elite:false,stun:90,hp:1000,maxHp:1000})
  s.player.x=s.player.z=0
  return {s,e}
}
function release(s:State,target?:Entity) {
  s.technique.held=FORM_RULES.charge
  frames(s,1,{released:true,aim:target??null})
}
function q(s:State) {frames(s,1,{skill:true})}

test('each stance and finish commit with a real reward, survive route selection, and reset next hunt',()=>{
  const s=createRun();s.phase='reward';s.choices=['flint']
  chooseRelic(s,'root',{route:'nest',style:'drawFirst'})
  expect(s.link).toBeUndefined()
  chooseRelic(s,'flint',{route:'nest',style:'skillFirst',finish:'pursuit'})
  expect(s.link).toEqual({style:'skillFirst',uses:0})
  s.phase='reward';s.choices=['sun'];chooseRelic(s,'sun',{route:'classic',style:'drawFirst',finish:'escape'})
  expect(s.link).toEqual({style:'skillFirst',finish:'escape',uses:0})
  expect(s.route).toBe('nest')
  expect(createRun().link).toBeUndefined()
})
for(const frame of ['bow','wheel'] as const) {
  test(frame+': actual hit order matters and a multi-hit Q pays only once per mark',()=>{
    for(const style of ['drawFirst','skillFirst'] as const) {
      const {s,e}=trial(style,frame,'weapon','pursuit')
      if(style==='drawFirst') { release(s);frames(s,12);expect(s.link?.mark?.target).toBe(e.id);q(s) }
      else { q(s);frames(s,34);expect(s.link?.mark?.target).toBe(e.id);release(s) }
      frames(s,45)
      expect(s.link?.uses).toBe(1)
      const base=frame==='bow'?32*1.8+52:32*1.8*.86+36
      const wheelReturn=frame==='wheel'?32*1.8*.86*FORM_RULES.returnScale:0
      expect(e.hp).toBeCloseTo(1000-(base+wheelReturn)*1.2-36)
    }
  })
}
test('zero-rank technique focus refunds actual Q time and escape refreshes only on completion',()=>{
  const {s}=trial('drawFirst','wheel','technique','escape')
  release(s);frames(s,14)
  s.player.dashCd=1.2
  q(s)
  expect(s.link?.uses).toBe(1)
  expect(s.technique.skillCd).toBeCloseTo(3.8-1.5)
  expect(s.player.dashCd).toBe(0)
})
test('a frontal shield rejects both an opener and a finisher; walking behind it works',()=>{
  for(const style of ['drawFirst','skillFirst'] as const) {
    const {s,e}=trial(style)
    Object.assign(e,{elite:true,guard:0,guardAngle:Math.PI})
    if(style==='skillFirst'){q(s);frames(s,34)}
    release(s);frames(s,12);expect(s.link?.uses).toBe(0)
    expect(!!s.link?.mark).toBe(style==='skillFirst')
    s.player.z=5.8
    release(s);frames(s,12)
    if(style==='drawFirst'){q(s);frames(s,35)}
    expect(s.link?.uses).toBe(1)
  }
})
test('another enemy, an old shot, ordinary fire, and a returning wheel cannot complete a mark',()=>{
  for(const scenario of ['other','stale','basic','return']){
    const {s,e}=trial('skillFirst','wheel')
    const other={...e,id:++s.serial,x:4,z:0};s.enemies.push(other)
    if(scenario==='stale')release(s)
    q(s)
    expect(s.link?.mark?.target).toBe(e.id)
    if(scenario==='other')release(s,other)
    if(scenario==='basic')frames(s,1,{fire:true,pressed:true})
    if(scenario==='return'){release(s);const blade=s.shots.find(b=>b.wheel==='out')!;blade.z=5;returnWheel(blade)}
    frames(s,32)
    expect(s.link?.uses).toBe(0)
    expect(s.link?.mark?.target).toBe(e.id)
  }
})
test('repeated hits cannot extend a mark; expiry, death and wave clear discard it',()=>{
  const {s,e}=trial('drawFirst')
  release(s);frames(s,12);const until=s.link!.mark!.until
  release(s);frames(s,12);expect(s.link!.mark!.until).toBe(until)
  frames(s,181);q(s);frames(s,34);expect(s.link?.uses).toBe(0)
  release(s);frames(s,12);e.hp=1;frames(s,1,{pressed:true,fire:true});frames(s,22)
  expect(s.link?.mark).toBeUndefined()
})
test('the second impact of a preplaced star rain can finish a mark applied after the first',()=>{
  const {s,e}=trial('drawFirst')
  q(s);frames(s,16);expect(e.hp).toBeCloseTo(1000-26*1.1)
  release(s);frames(s,22)
  expect(s.link?.uses).toBe(1)
  expect(e.hp).toBeCloseTo(1000-(52+32*1.8)*1.1-18)
})

test('taking the next reward keeps completed links and clears the previous hit feedback',()=>{
  const {s}=trial('drawFirst','wheel')
  release(s);frames(s,12);q(s)
  expect(s.link?.last).toBeDefined()
  s.phase='reward';s.choices=['sun']
  chooseRelic(s,'sun',{route:'classic',finish:'escape'})
  expect(s.link).toEqual({style:'drawFirst',uses:1,finish:'escape'})
})

test('回翎只有实际的换位回扫才收招，落翎和站定收翎都不结算',()=>{
  for (const reposition of [false,true]) {
    const {s,e}=trial('drawFirst')
    s.bowSkill='reversePlume'
    e.x=1;e.z=0
    release(s);frames(s,12);q(s)
    expect(s.link?.mark?.target).toBe(e.id)
    if (reposition) frames(s,34,{mx:1})
    else frames(s,151)
    expect(s.link?.uses).toBe(reposition?1:0)
  }
})

test('铸轮架炉时不挂印，只有引月命中后打出的满蓄去程才完成回锋',()=>{
  const {s,e}=trial('skillFirst','wheel','technique','escape')
  s.wheelSkill='moonKiln'
  q(s);frames(s,15)
  expect(s.link?.mark).toBeUndefined()
  q(s)
  expect(s.link?.mark?.target).toBe(e.id)
  const cd=s.technique.skillCd
  s.player.dashCd=1
  release(s);frames(s,10)
  expect(s.link?.uses).toBe(1)
  expect(s.player.dashCd).toBe(0)
  expect(s.technique.skillCd).toBeCloseTo(cd-11/60-1.5)
})
