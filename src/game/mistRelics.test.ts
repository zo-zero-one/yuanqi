import { expect, test } from 'bun:test'
import { chooseRelic, createRun, inside, step } from './sim'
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
  tick(s,30)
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

function reward(id:MistId) {
  const s=take(id)
  s.player.hp=30
  s.enemies=[];tick(s,45)
  expect(s.phase).toBe('reward')
  expect(new Set(s.choices).size).toBe(3)
  expect(s.choices).toContain('root')
  return s
}

test('specialization uses one normal reward slot and cannot be claimed along with a healing relic',()=>{
  for(const [id,upgrade,wrong] of [['twinBell','bellRelay','nailBreak'],['rendNail','nailBreak','bellRelay']] as const) {
    const s=reward(id)
    expect(s.choices).toContain(upgrade)
    chooseRelic(s,wrong)
    expect(s.phase).toBe('reward')
    chooseRelic(s,'root','nest')
    chooseRelic(s,upgrade,'nest')
    expect(s.player.maxHp).toBe(145)
    expect(s.relics).toEqual([id,'root'])
    expect(s.mistGear).toEqual({id})
    s.wave=s.waves;s.enemies=[];tick(s,45)
    expect(s.choices).not.toContain(upgrade)
    expect(s.choices).not.toContain(wrong)
  }
})

for(const gap of [3,5.2])test('a broken upgraded bell searches within five metres: '+gap,()=>{
  const s=reward('twinBell')
  chooseRelic(s,'bellRelay','nest')
  const [a,b,c,d]=s.enemies
  stationary(a,0,-3);stationary(b,3,2)
  stationary(c,3,2+gap);stationary(d,6,8)
  ordinary(s,a);ordinary(s,b)
  expect(s.mistGear).toMatchObject({first:a.id,second:b.id})
  b.hp=1
  ordinary(s,b)
  expect(s.mistGear).toEqual(gap<=5?{id:'twinBell',first:a.id,second:c.id}:{id:'twinBell',first:a.id})
  const before=c.hp
  ordinary(s,a)
  expect(before-c.hp).toBeCloseTo(gap<=5?15.4*.35:0)
})

test('lethal echo removes both endpoints without creating an unrelated pair or extra kills',()=>{
  const s=reward('twinBell')
  chooseRelic(s,'bellRelay','nest')
  const [a,b,c]=s.enemies
  stationary(a,0,-3);stationary(b,3,2);stationary(c,4,2)
  ordinary(s,a);ordinary(s,b)
  a.hp=10;b.hp=3
  ordinary(s,a)
  expect([a.hp,b.hp,s.stageKills]).toEqual([0,0,2])
  expect(s.mistGear).toEqual({id:'twinBell'})
})

test('only a three-nail extraction with the upgrade cuts an active ordinary cast',()=>{
  for(const [upgrade,count,kind,elite,stops] of [
    [true,3,'hex',false,true],[true,2,'hex',false,false],[false,3,'hex',false,false],
    [true,3,'brute',true,false],[true,3,'stag',false,false],
  ] as const){
    const s=reward('rendNail')
    chooseRelic(s,upgrade?'nailBreak':'root','classic')
    const e=s.enemies[0];s.enemies=[e]
    Object.assign(e,{kind,elite,x:0,z:0,nails:count,hp:500,maxHp:500,stun:0,wind:2})
    s.warnings=[{id:++s.serial,owner:e.id,x:0,z:0,dx:0,dz:1,shape:'lane',pattern:'volley',radius:.4,length:13,time:2,total:2,damage:17,dodged:false}]
    tick(s,1,{...idle,skill:true})
    tick(s,18)
    expect(e.hp).toBeCloseTo(500-28.6-count*9)
    expect(e.nails).toBeUndefined()
    expect(s.warnings.some(w=>w.owner===e.id)).toBe(!stops)
  }
})

test('a find appearing underfoot waits for movement and is collectible on the next step',()=>{
  const s=createRun()
  Object.assign(s.player,{x:MIST_FINDS[0].x,z:MIST_FINDS[0].z})
  s.enemies=[];tick(s,30)
  expect(s.mistGear).toBeUndefined()
  tick(s,1,{...idle,mx:1})
  expect(s.mistGear?.id).toBe('twinBell')
})

test('a nightmare shrine weaver lives through the same three arrows and first Q, but only the upgraded nails cancel its lattice',()=>{
  for(const upgrade of [true,false]) {
    const s=createRun('nightmare',21,'arc')
    s.enemies=[];tick(s,30)
    Object.assign(s.player,{x:MIST_FINDS[1].x,z:1.2})
    tick(s,8,{...idle,mz:-1})
    tick(s,70)
    s.player.hp=30;s.enemies=[];tick(s,45)
    chooseRelic(s,upgrade?'nailBreak':'root','classic')
    const weaver=s.enemies.find(e=>e.kind==='weaver')!
    expect(weaver.hp).toBe(132)
    s.enemies=[weaver];s.warnings=[];delete s.escort
    stationary(weaver,0,-2)
    for(let i=0;i<3;i++)ordinary(s,weaver)
    expect(weaver.hp).toBeCloseTo(85.8)
    expect(weaver.nails).toBe(3)
    weaver.stun=0;weaver.cooldown=0;tick(s,1)
    expect(s.warnings[0]?.pattern).toBe('lattice')
    tick(s,1,{...idle,skill:true});tick(s,18)
    expect(weaver.hp).toBeCloseTo(30.2)
    expect(s.warnings.some(w=>w.pattern==='lattice')).toBe(!upgrade)
  }
})

test('a shielded hit cannot mark, plant nails or echo to the second endpoint',()=>{
  for(const id of ['twinBell','rendNail'] as const) {
    const s=reward(id)
    chooseRelic(s,'root','classic')
    const [guard,caster]=s.enemies;s.enemies=[guard,caster]
    stationary(guard,0,-2);stationary(caster,3,2)
    ordinary(s,caster)
    guard.guard=0;guard.guardAngle=0
    const before=caster.hp
    ordinary(s,guard)
    expect(caster.hp).toBe(before)
    expect(guard.nails).toBeUndefined()
    if(id==='twinBell'){
      expect(s.mistGear).toEqual({id,first:caster.id})
      guard.guard=10
      ordinary(s,guard)
      const linked=caster.hp
      guard.guard=0
      ordinary(s,guard)
      expect(caster.hp).toBe(linked)
    }
  }
})

for(const mode of ['hunt','nightmare'] as const) {
  test(mode+' expeditions can equip and upgrade each find, win and start fresh with either weapon',()=>{
    for(const frame of ['bow','wheel'] as const)for(const find of MIST_FINDS){
      const s=createRun(mode,102,'cinder',frame)
      const upgrade=find.id==='twinBell'?'bellRelay':'nailBreak'
      for(let n=0;n<18000 && s.phase!=='won' && s.phase!=='lost';n++) {
        if(s.phase==='reward'){
          const choice=s.stage===0?upgrade:s.choices.at(-1)!
          chooseRelic(s,choice,find.id==='twinBell'?'nest':'classic')
          continue
        }
        const seek=hasMistFinds(s),p=s.player,t=s.elapsed*.65
        const x=(seek?find.x:6.6*Math.sin(t))-p.x,z=(seek?find.z:6.6*Math.cos(t))-p.z
        const len=Math.hypot(x,z)||1
        step(s,{...idle,mx:x/len,mz:z/len,fire:n%78<64,released:n%78===64,pressed:n%78===0,
          skill:n%49===0,nova:s.enemies.some(e=>Math.hypot(e.x-p.x,e.z-p.z)<4.1),
          dash:s.warnings.some(w=>w.time<.13&&inside(w,p,.2))},FIXED_STEP)
      }
      expect(s.phase).toBe('won')
      expect(s.relics).toContain(find.id)
      expect(s.relics).toContain(upgrade)
      expect(createRun(mode,102,'cinder',frame).relics).toHaveLength(0)
    }
  })
}
