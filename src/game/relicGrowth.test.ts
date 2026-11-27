import { expect, test } from 'bun:test'
import { levelPreview, relicPreview } from './relicGrowth'
import { chooseRelic, createRun, step } from './sim'
import type { Training } from './training'
import { blankInput, type ElementId, type FrameId } from './types'

function mistpineReward(frame:FrameId='bow',element:ElementId='cinder',training?:Training) {
  const s=createRun('nightmare',21,element,frame,undefined,undefined,undefined,undefined,undefined,training)
  s.phase='reward'
  s.choices=['thread','root','flint']
  return s
}

test('the same pulse stance breaks the shrine shield and reaches the casting weaver only with Pocket Sun',()=>{
  for (const relic of ['flint','sun']) {
    const s=mistpineReward('bow','rime',{rank:3,focus:'technique'})
    s.choices=['sun','flint','fox']
    const preview=relicPreview(s,'sun')
    if (preview?.kind!=='nova') throw new Error('Missing nova preview')
    expect(preview.before).toEqual({radius:4.6,damage:54})
    expect(preview.after).toEqual({radius:6.4,damage:81})
    chooseRelic(s,relic)
    const [guard,weaver]=s.enemies
    for (let n=0;n<84;n++) step(s,{...blankInput(),mz:n<25?-1:0},1/60)
    expect(s.escort?.phase).toBe('casting')
    step(s,{...blankInput(),nova:true},1/60)
    const wave=relic==='sun'?preview.after:preview.before
    expect(s.fx.find(f=>f.kind==='nova')?.size).toBe(wave.radius)
    expect(guard.guard).toBeGreaterThan(0)
    expect(guard.maxHp-guard.hp).toBe(wave.damage)
    expect(weaver.maxHp-weaver.hp).toBe(relic==='sun'?wave.damage:0)
    expect(s.escort?.phase).toBe(relic==='sun'?'stopped':'casting')
  }
})

test('the card predicts one ordinary shrine wolf hit with and without the threader, for every loadout',()=>{
  const trainings:(Training|undefined)[]=[undefined]
  for (const rank of [0,1,2,3] as const) for (const focus of ['weapon','technique'] as const)
    trainings.push({rank,focus})
  for (const training of trainings) for (const frame of ['bow','wheel'] as const)
    for (const element of ['cinder','rime','arc'] as const) for (const relic of ['flint','thread']) {
      const s=mistpineReward(frame,element,training)
      const preview=relicPreview(s,'thread')
      if (preview?.kind!=='weapon') throw new Error('Missing primary damage preview')
      chooseRelic(s,relic)
      const wolf=s.enemies.find(e=>e.kind==='hound')!
      s.player.x=wolf.x
      for (let i=0;i<32 && wolf.hp===wolf.maxHp;i++)
        step(s,{...blankInput(),pressed:i===0,fire:i===0,aim:wolf},1/60)
      expect(wolf.maxHp-wolf.hp).toBeCloseTo(relic==='thread'?preview.after:preview.before,9)
      expect(preview.after).toBeCloseTo(preview.before*1.25,9)
    }
})

test('evergreen previews both health values after the relic and capped travel heal at either reward',()=>{
  for (const first of [true,false]) for (const missing of [0,7,18,42]) {
    const s=mistpineReward('wheel','rime',{rank:3,focus:'technique'})
    if (!first) {
      chooseRelic(s,'flint')
      s.phase='reward';s.choices=['root','thread','sun']
    }
    s.player.hp-=missing
    const preview=relicPreview(s,'root')
    if (preview?.kind!=='health') throw new Error('Missing health preview')
    const supply=Math.min(18,missing)
    const cap=first ? 130 : 145
    expect(preview.before).toEqual({hp:cap-missing,maxHp:cap})
    expect(preview.after).toEqual({hp:cap+45-missing+supply,maxHp:cap+45})
    expect(preview.supply).toBe(supply)
    chooseRelic(s,'root')
    expect(s.player).toMatchObject(preview.after)
  }
})

test('reading all offers leaves the run intact and taking another relic adds just the level and travel heal',()=>{
  const s=mistpineReward()
  s.player.hp=59
  const saved=structuredClone(s)
  levelPreview(s)
  for (const choice of s.choices) relicPreview(s,choice)
  expect(relicPreview(s,'resound')).toBeUndefined()
  expect(s).toEqual(saved)
  chooseRelic(s,'flint')
  expect(s.player).toMatchObject({hp:92,maxHp:115})
})

test('Foxstep burns at takeoff once, including a wolf at the edge, and never along the dash path',()=>{
  for (const relic of ['flint','fox']) for (const inside of [false,true]) {
    const s=mistpineReward('wheel','rime',{rank:3,focus:'weapon'})
    s.choices=['fox','flint','sun']
    const preview=relicPreview(s,'fox')
    if (preview?.kind!=='dash') throw new Error('Missing dash preview')
    expect(preview.before).toBe(1.8)
    expect(preview.after).toEqual({cooldown:1.17,radius:2.85,damage:32})
    chooseRelic(s,relic)
    const wolf=s.enemies.find(e=>e.kind==='hound')!
    s.player.x=wolf.x;s.player.z=wolf.z+preview.after.radius+wolf.radius+(inside?-.01:.01)
    const start={x:s.player.x,z:s.player.z}
    step(s,{...blankInput(),dash:true,mz:inside?1:-1},1/60)
    const burn=s.fx.find(f=>f.kind==='nova')
    if (relic==='fox') expect(burn).toMatchObject({...start,size:preview.after.radius})
    else expect(burn).toBeUndefined()
    const loss=relic==='fox' && inside ? preview.after.damage : 0
    expect(wolf.maxHp-wolf.hp).toBe(loss)
    for (let n=0;n<20;n++) step(s,blankInput(),1/60)
    expect(wolf.maxHp-wolf.hp).toBe(loss)
  }
})

test('after either reward, early dash input does nothing and the next ready dash restarts the previewed cooldown',()=>{
  for (const first of [true,false]) for (const relic of ['root','fox']) {
    const s=mistpineReward()
    if (!first) {chooseRelic(s,'flint');s.phase='reward'}
    s.choices=['fox','root','sun']
    const preview=relicPreview(s,'fox')
    if (preview?.kind!=='dash') throw new Error('Missing dash preview')
    chooseRelic(s,relic)
    const cooldown=relic==='fox'?preview.after.cooldown:preview.before
    step(s,{...blankInput(),dash:true,mz:1},1/60)
    expect(s.player.dashCd).toBe(cooldown)
    let next=0
    for(let n=1;n<120;n++){
      step(s,{...blankInput(),dash:true,mz:1},1/60)
      if(s.fx.some(f=>f.kind==='dash'&&f.age===0)){next=n;break}
    }
    expect(next/60).toBeGreaterThanOrEqual(cooldown)
    expect(next/60).toBeLessThanOrEqual(cooldown+1/60+1e-9)
    expect(s.player.dashCd).toBe(cooldown)
  }
})

test('flintspring shows the actual gap between consecutive held shots after leaving a lit beacon',()=>{
  for (const frame of ['bow','wheel'] as const) for (const element of ['cinder','rime','arc'] as const)
    for (const relic of ['root','flint']) {
      const s=mistpineReward(frame,element)
      s.surge=4
      const preview=relicPreview(s,'flint')
      if (preview?.kind!=='cadence') throw new Error('Missing cadence preview')
      chooseRelic(s,relic)
      expect(s.surge).toBe(0)
      const fired:number[]=[]
      for (let n=0;n<120 && fired.length<4;n++) {
        step(s,{...blankInput(),fire:true,aim:{x:0,z:10}},1/60)
        if (s.fx.some(f=>f.kind==='muzzle' && f.age===0)) fired.push(n)
      }
      expect(fired).toHaveLength(4)
      for (let i=1;i<fired.length;i++)
        expect((fired[i]-fired[i-1])/60).toBeCloseTo(relic==='flint'?preview.after:preview.before,9)
    }
})

test('one ordinary shot hits the stag with just the primary at range and both side arrows up close',()=>{
  for (const frame of ['bow','wheel'] as const) for (const element of ['cinder','rime','arc'] as const)
    for (const focus of ['weapon','technique'] as const) for (const threaded of [false,true]) for (const near of [false,true]) {
      const s=mistpineReward(frame,element,{rank:2,focus})
      chooseRelic(s,threaded?'thread':'root')
      s.phase='reward';s.choices=['twin','flint','fox']
      const preview=relicPreview(s,'twin')
      if (preview?.kind!=='spread') throw new Error('Missing side arrow preview')
      chooseRelic(s,'twin')
      const stag=s.enemies[0]
      expect(stag.kind).toBe('stag')
      if (near) s.player.z=stag.z+3
      for (let n=0;n<28;n++) step(s,{...blankInput(),pressed:n===0,fire:n===0,aim:stag},1/60)
      const hits=s.fx.filter(f=>f.kind==='hit' && f.contact?.target===stag.id)
      expect(hits).toHaveLength(near?3:1)
      expect(stag.maxHp-stag.hp).toBeCloseTo(near?preview.all:preview.all-2*preview.side,9)
      const base={cinder:21,rime:32,arc:14}[element]*(focus==='weapon'?1.1:1)*(threaded?1.25:1)
      expect(preview.side).toBeCloseTo(base*1.2*.55,9)
    }
})
