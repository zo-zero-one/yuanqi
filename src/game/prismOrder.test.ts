import { expect, test } from 'bun:test'
import { chooseRelic, createRun, step } from './sim'
import { LANDMARKS, strikePrism } from './landmarks'
import { orderResult, prismRails, type Rail } from './prismOrder'
import { blankInput, type Input, type Mode, type State } from './types'

function frames(s:State,n:number,input:Partial<Input>={}) {
  for(let i=0;i<n;i++) step(s,{...blankInput(),...input},1/60)
}
function encounter(rail: Rail, mode:Mode='hunt') {
  const s=createRun(mode,11)
  s.phase='reward'
  s.choices=['flint']
  chooseRelic(s,'flint',{route:'classic',commission:'prism'})
  expect(s.prismOrder?.phase).toBe('accepted')
  s.player.x=LANDMARKS.prism.x+prismRails[rail].offset
  s.player.z=LANDMARKS.prism.z
  s.enemies=[]; s.between=.001
  frames(s,1)
  return s
}

test('settlement distinguishes not reached, not fired, skipped and a spent miss',()=>{
  const order=encounter('diagonal').prismOrder!
  for(const [phase,label] of [['accepted','尚未进入截阵波次'],['aim','尚未放轨'],['skipped','清场时未放轨'],['fired','未截住双狼或裁线']] as const)
    expect(orderResult({...order,phase})).toBe(label)
  expect(orderResult({...order,phase:'fired',wolves:1,interrupted:true})).toBe('截住一狼，打断裁线')
})

for (const mode of ['hunt','nightmare'] as const) {
  test(mode+' · both counterplays work with the same wave, weapon and normal collision path',()=>{
    const pack=encounter('crosswise',mode), back=encounter('diagonal',mode)
    const formation=(s:State)=>s.enemies.map(e=>[e.kind,e.x,e.z,e.hp,e.cooldown])
    expect(formation(pack)).toEqual(formation(back))
    frames(pack,158)
    frames(pack,1,{nova:true})
    frames(pack,26)
    expect(pack.prismOrder).toMatchObject({phase:'fired',wolves:2,interrupted:false})
    expect(pack.enemies.some(e=>e.kind==='weaver' && e.hp>0)).toBe(true)
    expect(orderResult(pack.prismOrder!)).toBe('截住双狼')
    frames(back,107)
    expect(back.warnings.some(w=>w.pattern==='lattice')).toBe(true)
    frames(back,1,{nova:true})
    frames(back,26)
    expect(back.prismOrder).toMatchObject({phase:'fired',wolves:0,interrupted:true})
    expect(back.enemies.filter(e=>e.kind==='hound' && e.hp>0)).toHaveLength(2)
    expect(back.warnings.some(w=>w.pattern==='lattice')).toBe(false)
  })
}

test('early discharge misses the pair; a primed track is fixed and cannot fire twice',()=>{
  const s=encounter('crosswise')
  frames(s,2)
  frames(s,1,{nova:true})
  const angle=s.landmark!.angle
  s.player.x=LANDMARKS.prism.x+prismRails.diagonal.offset
  frames(s,26)
  expect(s.landmark!.angle).toBe(angle)
  expect(s.prismOrder).toMatchObject({phase:'fired',wolves:0,interrupted:false})
  strikePrism(s,6.4)
  expect(s.landmark!.phase).toBe('spent')
})

test('a locked enemy cross still damages a stationary hunter and cannot spend the chosen track',()=>{
  const s=encounter('crosswise')
  frames(s,116)
  const hp=s.player.hp
  expect(s.warnings.some(w=>w.pattern==='lattice')).toBe(true)
  frames(s,60)
  expect(s.player.hp).toBeLessThan(hp)
  expect(s.landmark!.phase).toBe('ready')
})

test('an unselected pad or cooling nova cannot discharge; clearing the wave closes the order',()=>{
  const s=encounter('crosswise')
  s.player.x=LANDMARKS.prism.x
  frames(s,1,{nova:true})
  expect(s.landmark!.phase).toBe('ready')
  s.player.x+=prismRails.diagonal.offset
  frames(s,1,{nova:true})
  expect(s.prismOrder!.rail).toBe('diagonal')
  expect(s.landmark!.phase).toBe('ready')
  s.enemies=[];s.between=.001
  frames(s,1)
  expect(s.wave).toBe(3)
  expect(s.prismOrder!.phase).toBe('skipped')
})
