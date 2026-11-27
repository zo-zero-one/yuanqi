import { expect, test } from 'bun:test'
import { createRun, chooseRelic, step } from './sim'
import { blankInput, FIXED_STEP, type State, type V } from './types'
import { type BellLoadout } from './bell'
import { wearCharm } from './shuttle'

const routes=[
  {route:'nest',special:'resound',companion:'huskheart',charm:'bell',other:'shuttle'},
  {route:'vault',special:'reweave',companion:'mirrorstep',charm:'shuttle',other:'bell'},
] as const
type Territory=typeof routes[number]

function beforeRewards({route,charm}:Territory,gear:BellLoadout,other:BellLoadout,seed=102){
  const s=createRun('hunt',seed,'cinder','bow',charm==='bell'?gear:other,charm==='shuttle'?gear:other)
  s.phase='reward';s.choices=['flint']
  chooseRelic(s,'flint',route)
  s.enemies=[];s.wave=s.waves;s.between=0
  return s
}
const clear=(s:State)=>step(s,blankInput(),FIXED_STEP)

test('an unavailable specialty still listed on the screen cannot change gear, finish or reward',()=>{
  for(const t of routes){
    const s=beforeRewards(t,'stored','worn')
    clear(s)
    s[t.charm].owned=false
    s.link={style:'drawFirst',uses:2,finish:'pursuit'}
    const before=structuredClone(s)
    expect(chooseRelic(s,t.special,{route:t.route,finish:'escape'})).toBeUndefined()
    expect(s).toEqual(before)
  }
})

test('claiming resound lets one perfect dodge at the stag ignite two seeds',()=>{
  const t=routes[0], s=beforeRewards(t,'stored','worn')
  clear(s)
  chooseRelic(s,t.special)
  const stag=s.enemies.find(e=>e.kind==='stag')!
  const health=[stag.hp]
  let dodged=false
  for(let n=0;n<300 && s.bell.bursts<2;n++){
    const dash=!dodged && s.warnings.some(w=>w.pattern==='charge' && w.time<.16)
    const bursts=s.bell.bursts
    step(s,{...blankInput(),dash,mx:dash?1:0,fire:dodged},FIXED_STEP)
    if(dash)dodged=true
    if(s.bell.bursts>bursts)health.push(stag.hp)
  }
  expect(s.perfects).toBe(1)
  expect(health).toEqual([1150,1102,1070])
  expect(s.bell.seed).toBeNull()
})

test('claiming reweave carries the stag crossing into the next anchor',()=>{
  const t=routes[1], s=beforeRewards(t,'stored','worn')
  clear(s)
  chooseRelic(s,t.special)
  let knot:V|undefined
  for(let n=0;n<720;n++){
    const angle=n*FIXED_STEP*.8
    const dx=6.5*Math.sin(angle)-s.player.x, dz=6.5*Math.cos(angle)-s.player.z
    const distance=Math.hypot(dx,dz)||1
    step(s,{...blankInput(),mx:dx/distance,mz:dz/distance,fire:!knot && n%82<70,released:!knot && n%82===70},FIXED_STEP)
    if(!knot && s.shuttle.line?.knot)knot={...s.shuttle.line.knot}
    if(knot && !s.shuttle.line)break
  }
  expect(s.shuttle.crossings).toBe(1)
  expect(s.enemies.some(e=>e.kind==='stag' && e.hp>0)).toBe(true)
  expect(knot).toBeDefined()
  expect(s.shuttle.anchor).toMatchObject(knot!)
})
for(const t of routes){
  test(t.route+' replaces only the unavailable specialty with a distinct unowned basic',()=>{
    for(const seed of [1,21,102,928,0xffffffff]){
      const missing=beforeRewards(t,'unseen','worn',seed)
      const owned=beforeRewards(t,'stored','worn',seed)
      clear(missing);clear(owned)
      expect(owned.choices.slice(0,2)).toEqual([t.special,t.companion])
      expect(missing.choices.slice(1)).toEqual(owned.choices.slice(1))
      expect(missing.choices[0]).not.toBe(missing.choices[2])
      for(const i of [0,2])expect(['twin','thread','sun','fox','root']).toContain(missing.choices[i])
      expect(missing[t.charm].owned).toBe(false)
      const stale=structuredClone(missing)
      chooseRelic(missing,t.special)
      expect(missing).toEqual(stale)
      chooseRelic(missing,missing.choices[0])
      expect(missing.stage).toBe(2)
      expect(missing[t.other].worn).toBe(true)
    }
  })

  test(t.route+' credits a floor pickup before dealing the three cards',()=>{
    const s=beforeRewards(t,'unseen','worn')
    s[t.charm].floor={x:7,z:7,age:0}
    clear(s)
    expect(s[t.charm]).toMatchObject({owned:true,worn:false})
    expect(s.choices[0]).toBe(t.special)
  })

  test(t.route+' equips the needed charm and takes exactly one reward at departure',()=>{
    for(const [gear,other] of [['stored','worn'],['stored','stored'],['worn','stored']] as const){
      const s=beforeRewards(t,gear,other)
      clear(s)
      const rev=s.shuttle.revision,swapping=gear!=='worn'
      const result=chooseRelic(s,t.special)
      expect(result).toEqual({switchedCharm:swapping?t.charm:undefined})
      expect(s.shuttle.revision).toBe(rev+(swapping?1:0))
      expect([s[t.charm].worn,s[t.other].worn]).toEqual([true,false])
      if(other==='worn')expect(s[t.other].previouslyWorn).toBe(true)
      expect([s.stage,s.phase,s.player.maxHp]).toEqual([2,'fight',130])
      expect(s.relics).toEqual(['flint',t.special])
      const after=structuredClone(s)
      chooseRelic(s,t.special)
      expect(s).toEqual(after)
    }
  })

  test(t.route+' alternative rewards respect the slot as last worn on the reward screen',()=>{
    for(const slot of [t.charm,t.other,null]){
      const s=beforeRewards(t,'stored','worn')
      clear(s)
      const cards=[...s.choices]
      wearCharm(s,slot)
      expect(s.choices).toEqual(cards)
      const rev=s.shuttle.revision
      chooseRelic(s,t.companion)
      expect(s.shuttle.revision).toBe(rev)
      expect(s[t.other].worn).toBe(slot===t.other)
      expect(s[t.charm].worn).toBe(slot===t.charm)
      expect(s.relics.at(-1)).toBe(t.companion)
    }
  })
}
