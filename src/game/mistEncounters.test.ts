import { expect, test } from 'bun:test'
import { createRun, scatteredMothTracks, step } from './sim'
import { mistBrief, mistFormations, mistScouting } from './mistEncounters'
import { hasMistFinds } from './mistRelics'
import { blankInput, FIXED_STEP, type Mode, type State } from './types'

const idle=blankInput()
function tick(s:State,frames:number,input=idle){
  for(let n=0;n<frames;n++)step(s,input,FIXED_STEP)
}

test('scouts precede a find even underfoot and have no combat targets',()=>{
  const s=createRun('hunt',22)
  expect(mistBrief(s)).toBeUndefined()
  s.enemies=[]
  Object.assign(s.player,{x:-2.6,z:0})
  tick(s,1)
  expect(mistBrief(s)?.name).toBe('狼群过林')
  expect(hasMistFinds(s)).toBe(false)
  tick(s,5,{...idle,mx:1})
  expect(s.mistGear).toBeUndefined()
  tick(s,24)
  expect(hasMistFinds(s)).toBe(true)
  expect(s.enemies).toHaveLength(0)
  const skip=structuredClone(s)
  tick(s,1,{...idle,mx:-1})
  expect(s.mistGear?.id).toBe('twinBell')
  for(const run of [s,skip]){
    while(run.wave===1)tick(run,1)
    expect(mistScouting(run)).toBe(false)
    expect(run.enemies.map(({kind,x,z})=>({kind,x,z}))).toEqual(mistFormations.wolves.map(({kind,x,z})=>({kind,x,z})))
    expect(run.stageTotal).toBe(9)
  }
  expect(hasMistFinds(skip)).toBe(true)
})

test('scattered moth silhouettes match actual entry positions without drawing world RNG',()=>{
  const s=createRun('hunt',102)
  s.enemies=[];tick(s,30)
  expect(mistBrief(s)?.id).toBe('classic')
  const before=s.seed,tracks=scatteredMothTracks(s)
  expect(s.seed).toBe(before)
  while(s.wave===1)tick(s,1)
  expect(s.enemies.filter(e=>e.kind==='moth').map(({x,z})=>({x,z}))).toEqual(tracks)
})

function lure(mode:Mode){
  const s=createRun(mode,22)
  s.enemies=[]
  for(let n=0;n<300;n++){
    step(s,{...idle,mx:s.player.x<3.8?1:0},FIXED_STEP)
    if(s.warnings.some(w=>w.pattern==='pollen'))return s
  }
  throw new Error('no pollen warning')
}

for(const mode of ['hunt','nightmare'] as const){
  test(mode+' wolves converge on the flower and take its actual pollen-triggered blast',()=>{
    const s=lure(mode), wolves=s.enemies.filter(e=>e.kind==='hound')
    const interrupted=structuredClone(s)
    tick(interrupted,1,{...idle,nova:true})
    expect(interrupted.warnings.some(w=>w.pattern==='pollen')).toBe(false)
    tick(interrupted,110)
    expect(interrupted.landmark?.phase).toBe('ready')
    tick(s,110)
    expect(s.landmark).toMatchObject({phase:'spent',source:'enemy'})
    expect(wolves.map(e=>e.hp)).toEqual(mode==='hunt'?[0,0,0]:[5,5,5])
  })
}
