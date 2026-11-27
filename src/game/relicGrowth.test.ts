import { expect, test } from 'bun:test'
import { relicPreview } from './relicGrowth'
import { chooseRelic, createRun, step } from './sim'
import type { Training } from './training'
import { blankInput, type ElementId, type FrameId } from './types'

function mistpineReward(frame:FrameId='bow',element:ElementId='cinder',training?:Training) {
  const s=createRun('nightmare',21,element,frame,undefined,undefined,undefined,undefined,undefined,training)
  s.phase='reward'
  s.choices=['thread','root','flint']
  return s
}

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
    expect(preview.before).toEqual({hp:130-missing,maxHp:130})
    expect(preview.after).toEqual({hp:160-missing+supply,maxHp:160})
    expect(preview.supply).toBe(supply)
    chooseRelic(s,'root')
    expect(s.player).toMatchObject(preview.after)
  }
})

test('reading all offers leaves the run intact and taking another relic only heals travel damage',()=>{
  const s=mistpineReward()
  s.player.hp=59
  const saved=structuredClone(s)
  for (const choice of s.choices) relicPreview(s,choice)
  expect(relicPreview(s,'fox')).toBeUndefined()
  expect(s).toEqual(saved)
  chooseRelic(s,'flint')
  expect(s.player).toMatchObject({hp:77,maxHp:100})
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
