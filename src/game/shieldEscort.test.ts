import { expect, test } from 'bun:test'
import { chooseRelic, createRun, inside, step } from './sim'
import { exposedCaster } from './shieldEscort'
import { blankInput, type FrameId, type Input, type Mode, type State } from './types'
import type { RouteId } from './routes'

const dt=1/60
function ticks(s:State,n:number,input:Partial<Input>={}) {
  for (let i=0;i<n;i++) step(s,{...blankInput(),...input},dt)
}
function shrine(frame:FrameId='bow',mode:Mode='nightmare',route:RouteId='classic') {
  const s=createRun(mode,21,'cinder',frame)
  s.phase='reward';s.choices=['flint']
  chooseRelic(s,'flint',{route,style:'drawFirst'})
  return s
}

test('only the nightmare shrine opener forms the pair and both enemies occupy ordinary drop slots',()=>{
  for (const route of ['nest','classic','vault'] as const) for (const mode of ['hunt','nightmare'] as const) {
    const s=shrine('bow',mode,route)
    if (mode!=='nightmare'||route!=='classic'){expect(s.escort).toBeUndefined();continue}
    expect(s.enemies.map(e=>e.kind)).toEqual(['brute','weaver','hound','hound','hex'])
    expect(s.stageTotal).toBe(16)
    expect(s.escort).toMatchObject({guard:s.enemies[0].id,caster:s.enemies[1].id,phase:'forming'})
    expect(s.enemies[0].elite).toBe(true)
    expect(s.enemies.some(e=>e.reinforcement)).toBe(false)
    s.enemies=[];ticks(s,65)
    expect(s.wave).toBe(2);expect(s.escort).toBeUndefined()
  }
})

test('the shield holds its angle for the first cast, its cross stays at the lock and later casts use normal timing',()=>{
  const s=shrine(),[guard,caster]=s.enemies
  ticks(s,80)
  const w=s.warnings.find(w=>w.owner===caster.id)!
  const at={x:w.x,z:w.z},angle=guard.guardAngle
  expect(w.total).toBeCloseTo(2.04)
  expect(exposedCaster(s)).toBeUndefined()
  ticks(s,52,{mx:1,mz:-1})
  expect(w).toMatchObject(at)
  expect(guard.guardAngle).toBe(angle)
  expect(exposedCaster(s)?.id).toBe(caster.id)
  ticks(s,70)
  expect(s.escort?.phase).toBe('released')
  expect(exposedCaster(s)).toBeUndefined()
  caster.cooldown=0;ticks(s,3)
  expect(s.warnings.find(w=>w.owner===caster.id)?.total).toBeCloseTo(1.12*.85)
})

for (const frame of ['bow','wheel'] as const) {
  test(frame+' full releases hit the physical shield from the front and interrupt from the flank',()=>{
    for (const flank of [false,true]) {
      const s=shrine(frame),[guard,caster]=s.enemies
      ticks(s,80,{fire:true})
      ticks(s,50,{fire:true,mx:flank?1:0,mz:flank?-1:0})
      ticks(s,1,{released:true});ticks(s,30)
      expect(s.escort?.phase).toBe(flank?'cut':'casting')
      expect(s.warnings.some(w=>w.owner===caster.id)).toBe(!flank)
      if (flank) {
        expect(caster.hp).toBeLessThan(caster.maxHp)
        expect(s.link?.mark?.target).toBe(caster.id)
      } else {
        expect(guard.hp).toBeLessThan(guard.maxHp)
        expect(caster.hp).toBe(caster.maxHp)
      }
    }
  })
}

test('manual aim can miss the exposed caster; ordinary primary hits and the returning wheel do not cut',()=>{
  for (const kind of ['miss','basic','return']) {
    const s=shrine('wheel'),caster=s.enemies[1]
    ticks(s,80);s.player.x=5
    expect(exposedCaster(s)?.id).toBe(caster.id)
    if (kind==='miss') {
      ticks(s,52,{fire:true});ticks(s,1,{released:true,aim:{x:9,z:8}})
    } else {
      s.shots.push({id:++s.serial,x:caster.x,z:caster.z,vx:1,vz:0,damage:7,radius:.2,
        touched:[],ttl:1,pierce:0,hostile:false,primary:kind==='basic',
        ...(kind==='return'?{wheel:'back' as const,flourish:'release' as const}:{})})
    }
    ticks(s,12)
    expect(s.escort?.phase).toBe('casting')
    if (kind!=='miss') expect(caster.hp).toBe(caster.maxHp-7)
  }
})

test('a pulse that hits only the guard frees the front and leaves the cross live; reaching the caster cancels it',()=>{
  for(const close of [false,true]) {
    const s=shrine(),[guard,caster]=s.enemies
    ticks(s,80)
    s.player.z=close?-3.5:0
    ticks(s,1,{nova:true})
    expect(guard.guard).toBeGreaterThan(3.9)
    expect(s.escort?.phase).toBe(close?'stopped':'casting')
    expect(s.warnings.some(w=>w.owner===caster.id)).toBe(!close)
    if(!close)expect(exposedCaster(s)?.id).toBe(caster.id)
  }
})

test('the first real caster death grants the shuttle, and a loss or a fresh hunt clears the pair',()=>{
  const s=shrine(),caster=s.enemies[1]
  s.player.z=caster.z;caster.hp=1;ticks(s,1,{nova:true})
  expect(s.escort?.phase).toBe('slain')
  expect(s.kills).toBe(1);expect(s.shuttle.floor).toBeTruthy()
  ticks(s,16);expect(s.shuttle.owned).toBe(true)
  s.player.hp=1;s.player.invul=0
  s.shots.push({id:++s.serial,x:s.player.x,z:s.player.z,vx:0,vz:0,damage:2,hostile:true,pierce:0,ttl:1,radius:.3,touched:[]})
  ticks(s,1);expect(s.phase).toBe('lost');expect(s.escort).toBeUndefined()
  expect(createRun('nightmare').escort).toBeUndefined()
})

test('same fire bow and flintspring, first 3.6 seconds: first casualty, first cross and actual health spent',()=>{
  for (const plan of ['front','flank','break']) {
    const s=shrine(),caster=s.enemies[1]
    let first:string|undefined,damage=0
    for(let n=0;n<216;n++) {
      const input={...blankInput(),fire:true}
      if (plan==='flank' && n>=78) {
        input.mx=1;input.mz=-1
        if (n===130) {input.fire=false;input.released=true}
        if (n>130) input.aim=caster
      }
      if (plan==='break') {
        if(n<19) input.mz=-1
        input.nova=n===80
        if(n>=182 && n<202){input.mx=1;input.mz=1;input.dash=n===182}
      }
      const live=s.enemies.slice(),hp=s.player.hp
      step(s,input,dt)
      damage+=Math.max(0,hp-s.player.hp)
      first??=live.find(e=>e.hp===0)?.kind
    }
    expect([first,s.escort?.phase,damage]).toEqual(plan==='front'?['hound','released',25]:
      plan==='flank'?['weaver','cut',19]:['brute','released',19])
  }
})

test('all twelve nightmare shrine weapon, element and Q combinations can finish the normal expedition',()=>{
  for(const element of ['cinder','rime','arc'] as const) for(const frame of ['bow','wheel'] as const) for(const alternate of [false,true]) {
    const s=createRun('nightmare',102,element,frame,'unseen','unseen',undefined,
      frame==='bow'&&alternate?'reversePlume':'starRain',frame==='wheel'&&alternate?'moonKiln':'recall')
    let seen=false
    for(let n=0;n<10800 && (s.phase==='fight'||s.phase==='reward');n++) {
      if (s.phase==='reward') {
        const relic=s.choices.find(k=>['twin','flint','thread'].includes(k))??s.choices[0]
        chooseRelic(s,relic,{route:'classic',style:'drawFirst',finish:'pursuit'})
        continue
      }
      seen||=!!s.escort
      const p=s.player,x=Math.sin(s.elapsed*.65)*6.6-p.x,z=Math.cos(s.elapsed*.65)*6.6-p.z,d=Math.hypot(x,z)||1
      step(s,{...blankInput(),mx:x/d,mz:z/d,fire:n%78<64,released:n%78===64,pressed:n%78===0,skill:n%49===0,
        nova:s.enemies.some(e=>Math.hypot(e.x-p.x,e.z-p.z)<4.1),dash:s.warnings.some(w=>w.time<.13&&inside(w,p,.2))},dt)
    }
    expect([seen,s.phase,s.kills,s.relics.length]).toEqual([true,'won',26,2])
  }
})

test('killing the shield before the ritual restores a solo cast, and a late heavy hit cannot undo a landed cross',()=>{
  const solo=shrine(),[guard,caster]=solo.enemies
  guard.hp=1;solo.player.z=0;ticks(solo,1,{nova:true});ticks(solo,80)
  expect(solo.escort).toBeUndefined()
  expect(solo.warnings.find(w=>w.owner===caster.id)?.total).toBeCloseTo(1.12*.85)

  const late=shrine(),target=late.enemies[1]
  ticks(late,80)
  const cross=late.warnings.find(w=>w.owner===target.id)!
  cross.time=dt
  late.shots.push({id:++late.serial,x:target.x,z:target.z,vx:1,vz:0,damage:9,radius:.24,
    touched:[],ttl:1,pierce:0,hostile:false,primary:true,flourish:'release'})
  ticks(late,1)
  expect(late.player.hp).toBe(75);expect(target.hp).toBe(target.maxHp-9)
  expect(late.escort?.phase).toBe('released')
})
