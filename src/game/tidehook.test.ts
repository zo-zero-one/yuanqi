import { expect, test } from 'bun:test'
import { addEntry, decodeBook, emptyBook } from './logbook'
import { createRun, step } from './sim'
import { createSpoilsVault } from './spoilsVault'
import { wearSpoil } from './spoils'
import { moveRaven } from './ferry'
import { clearLane, hookDamage, markLane } from './tidehook'
import { gearResults } from './gearResults'
import { blankInput, type FrameId, type Input } from './types'
import { huntingStep, targetRoutes } from './huntTarget'

function encounter(frame: FrameId='bow') {
  const s = createRun('hunt',31,'cinder',frame)
  s.kit.owned.push('tidehook')
  wearSpoil(s,'tidehook')
  const wolf=s.enemies[0]
  s.enemies=[wolf]
  Object.assign(wolf,{x:0,z:-3.2,stun:0,cooldown:0,hp:150,maxHp:150})
  Object.assign(s.player,{x:0,z:0})
  const tick=(n:number,input:Partial<Input>={})=>{
    for (let i=0;i<n;i++) step(s,{...blankInput(),...input},1/60)
  }
  tick(1)
  expect(s.warnings[0]?.pattern).toBe('charge')
  return {s,wolf,tick}
}

for (const frame of ['bow','wheel'] as const) {
  test(frame+' can walk out of a hound charge and earn exactly one return hit',()=>{
    const {s,wolf,tick}=encounter(frame)
    tick(35,{mx:1})
    expect(s.kit.opening?.enemy).toBe(wolf.id)
    expect(s.kit.uses.tidehook).toBe(0)
    tick(1,{pressed:true,fire:true,aim:wolf})
    tick(55)
    expect(wolf.hp).toBeLessThan(120)
    expect(s.kit.opening).toBeUndefined()
    expect(gearResults(s)).toContainEqual({id:'tidehook',worn:true,count:1})
  })
}

test('a dash, getting hit, interrupting the charge or removing the hook cannot earn a mark',()=>{
  for (const choice of ['dash','hit','interrupt','remove']) {
    const {s,tick}=encounter()
    if (choice==='remove') { wearSpoil(s,null); wearSpoil(s,'tidehook') }
    tick(1,{mx:choice==='hit'?0:1,dash:choice==='dash',nova:choice==='interrupt'})
    tick(35,{mx:choice==='hit'?0:1})
    expect(s.kit.opening).toBeUndefined()
    expect(s.kit.uses.tidehook).toBe(0)
  }
})

test('the opening belongs to one attacker and requires a fresh primary shot before expiry',()=>{
  const {s,wolf,tick}=encounter()
  tick(1,{pressed:true,fire:true,aim:{x:8,z:1}})
  const old={...s.shots.find(sh=>sh.primary)!}
  tick(35,{mx:1})
  const opening=s.kit.opening!
  expect(opening.enemy).toBe(wolf.id)
  expect(hookDamage(s,old,wolf.id)).toBe(0)
  const fresh={...old,hookOpening:opening.id}
  expect(hookDamage(s,fresh,wolf.id+1)).toBe(0)
  expect(hookDamage(s,{...fresh,primary:false},wolf.id)).toBe(0)
  wolf.cooldown=6
  tick(121)
  expect(hookDamage(s,fresh,wolf.id)).toBe(0)
})

test('legacy ferry records recover both prizes, including when only the first victory is provable',()=>{
  const s=createRun()
  s.stage=2;s.ferry=true;s.phase='won'
  const once=addEntry(emptyBook(),s), twice=addEntry(once,s)
  const legacy=(book:typeof once,entries=book.entries)=>decodeBook(JSON.stringify({...book,ferryWins:undefined,entries}))
  expect(legacy(once,[]).ferryWins).toBe(1)
  expect(legacy(twice).ferryWins).toBe(2)
  expect(decodeBook(JSON.stringify({...twice,entries:[]})).ferryWins).toBe(2)
  s.phase='lost'
  expect(addEntry(twice,s).ferryWins).toBe(2)
  const shelf=new Map<string,string>()
  const vault=createSpoilsVault(()=>({getItem:k=>shelf.get(k)??null,setItem:(k,v)=>{shelf.set(k,v)}}))
  vault.grantFinale('whistle');vault.wear('whistle')
  vault.grantFinale('tidehook');vault.grantFinale('tidehook')
  expect(vault.read().active).toBe('whistle')
  expect(vault.read().owned).toEqual(['whistle','tidehook'])
  expect(targetRoutes('tidehook')).toEqual([])
  expect(huntingStep('tidehook',['antler','whistle'])).toContain('再胜')
})

test('a clipped flight that never reaches the hunter cannot offer a counter',()=>{
  const {s,wolf}=encounter()
  const from={x:0,z:-3},to={x:0,z:-1}
  expect(markLane(s,from,to,.95)).toBeUndefined()
  s.player.z=-2
  const mark=markLane(s,from,to,.95)!
  s.player.z=1 // Escaping beyond the tip along its axis gives no sidestep.
  clearLane(s,mark,from,to,.95,wolf.id)
  expect(s.kit.opening).toBeUndefined()
})

test('walking out of an actual raven pass marks its body after the sweep ends',()=>{
  const {s,wolf:bird}=encounter()
  Object.assign(bird,{kind:'raven',x:0,z:-6})
  s.player.z=2
  const tick=(n:number)=>{
    for(let i=0;i<n;i++)moveRaven(s,bird,s.player,1/60,()=>{},()=>{})
  }
  tick(1)
  expect(s.raven?.hookLock).toBeDefined()
  s.player.x=3
  tick(54+29)
  expect(s.kit.opening).toBeUndefined()
  tick(1)
  expect(s.raven?.phase).toBe('perch')
  expect(s.kit.opening?.enemy).toBe(bird.id)
})

test('one eligible primary hit adds exactly 24 damage and consumes the opening',()=>{
  const {s,wolf,tick}=encounter()
  tick(35,{mx:1})
  tick(1,{pressed:true,fire:true,aim:wolf})
  const shot=s.shots.find(sh=>sh.primary)!
  expect(shot.hookOpening).toBe(s.kit.opening!.id)
  const initial=wolf.hp, base=shot.damage
  tick(19)
  expect(initial-wolf.hp).toBe(base+24)
  expect(hookDamage(s,shot,wolf.id)).toBe(0)
})
