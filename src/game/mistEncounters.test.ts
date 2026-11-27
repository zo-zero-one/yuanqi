import { expect, test } from 'bun:test'
import { chooseRelic, createRun, inside, scatteredMothTracks, step } from './sim'
import { mistBrief, mistFormations, mistScouting } from './mistEncounters'
import { hasMistFinds, MIST_FINDS } from './mistRelics'
import { blankInput, FIXED_STEP, type Mode, type State, type V } from './types'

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

test('the seed fixes all three approaches independently of the weapon and difficulty',()=>{
  for(const seed of [0,1,2,0x80000000,0xffffffff]){
    const first=createRun('hunt',seed)
    const replay=createRun('nightmare',seed,'arc','wheel')
    expect(replay.mistFormation??'classic').toBe(first.mistFormation??'classic')
    expect(replay.seed).toBe(first.seed)
    expect(first.enemies.map(e=>e.kind)).toEqual(['hound','hound','hex','moth'])
  }
  expect([0,1,2].map(seed=>createRun('hunt',seed).mistFormation)).toEqual([undefined,'wolves','beacon'])
})

test('focusing the western hex opens a full heal before the opposite volley arrives',()=>{
  for(const clear of [true,false]){
    const s=createRun('hunt',23)
    s.enemies=[];s.player.x=-8.2;s.player.hp=60
    while(s.wave===1)tick(s,1)
    const [guard,west,east]=s.enemies
    expect([guard.kind,guard.elite,west.kind,east.kind]).toEqual(['brute',false,'hex','hex'])
    let frames=0
    while(!s.beacon!.lit && frames<200){
      tick(s,1,{...idle,skill:clear && frames===0,fire:clear && west.hp>0,aim:west,
        mx:frames>39 && s.player.x<-6.65?1:0})
      frames++
    }
    expect(west.hp===0).toBe(clear)
    expect(east.hp).toBe(east.maxHp)
    expect(s.mastery.beacons).toBe(1)
    expect(s.surge).toBe(6)
    expect(s.player.hp).toBe(clear?78:65)
    expect(mistBrief(s)?.hint).toBe('青焰灯台已点亮')
  }
})

test('a lamp earned during the opening stays spent when the two hexes enter',()=>{
  const s=createRun('hunt',23)
  const lamp=s.beacon!
  Object.assign(s.player,{x:lamp.x,z:lamp.z,hp:60})
  tick(s,121)
  expect(lamp.lit).toBe(true)
  s.enemies=[]
  tick(s,1)
  expect(mistBrief(s)).toMatchObject({id:'beacon',hint:'青焰灯台已点亮'})
  while(s.wave===1)tick(s,1)
  const healed=s.player.hp
  tick(s,121)
  expect(s.mastery.beacons).toBe(1)
  expect(s.beacon).toBe(lamp)
  expect(s.player.hp).toBeLessThanOrEqual(healed)
  expect(s.surge).toBeLessThan(6-2)
})

for(const mode of ['hunt','nightmare'] as const){
  test(mode+' clears all three Mistpine encounters for nine embers, one level and three reward cards',()=>{
    for(const [seed,find] of [[21,undefined],[22,MIST_FINDS[0]],[23,MIST_FINDS[1]]] as const){
      const s=createRun(mode,seed,'cinder',seed===23?'wheel':'bow')
      for(let n=0;n<3000 && s.phase==='fight';n++){
        const p=s.player, at=find && hasMistFinds(s) ? find : {x:6.6*Math.sin(s.elapsed*.65),z:6.6*Math.cos(s.elapsed*.65)}
        const dx=at.x-p.x,dz=at.z-p.z,len=Math.hypot(dx,dz)||1
        step(s,{...idle,mx:dx/len,mz:dz/len,fire:n%78<64,released:n%78===64,pressed:n%78===0,
          skill:n%49===0,nova:s.enemies.some(e=>Math.hypot(e.x-p.x,e.z-p.z)<4.1),
          dash:s.warnings.some(w=>w.time<.13&&inside(w,p,.2))},FIXED_STEP)
      }
      expect(s.phase).toBe('reward')
      expect([s.wave,s.stageKills,s.embers,new Set(s.choices).size]).toEqual([2,9,9,3])
      expect(s.mistGear?.id??'skipped').toBe(find?.id??'skipped')
      const upgrade=find?.id==='twinBell'?'bellRelay':find?'nailBreak':undefined
      if(upgrade)expect(s.choices).toContain(upgrade)
      const reward=upgrade??s.choices.find(id=>id!=='root')!
      chooseRelic(s,reward)
      expect([s.phase,s.stage,s.player.maxHp]).toEqual(['fight',1,115])
      expect(mistBrief(s)).toBeUndefined()
    }
  })
}

function equipAtEntry(seed:number,find:typeof MIST_FINDS[number],stand:V){
  const s=createRun('hunt',seed)
  s.enemies=[]
  while(s.wave===1){
    const at=s.mistGear?stand:find,dx=at.x-s.player.x,dz=at.z-s.player.z
    const len=Math.max(.1,Math.hypot(dx,dz))
    tick(s,1,{...idle,mx:dx/len,mz:dz/len})
  }
  expect(s.mistGear?.id).toBe(find.id)
  return s
}
function shootOnce(s:State,target:V){
  tick(s,1,{...idle,fire:true,aim:target})
  tick(s,29)
}

test('the field bell links the two wolf wings or the two hexes from the lamp flank',()=>{
  const bell=MIST_FINDS[0]
  for(const seed of [22,23]){
    const s=equipAtEntry(seed,bell,seed===22?bell:{x:-4.5,z:1.5})
    const [a,b]=s.enemies.filter(e=>e.kind===(seed===22?'hound':'hex'))
    shootOnce(s,a);shootOnce(s,b)
    expect(s.mistGear).toEqual({id:'twinBell',first:a.id,second:b.id})
    const before=b.hp
    shootOnce(s,a)
    expect(before-b.hp).toBeCloseTo(21*.35)
  }
})

test('three nails on the lamp guard add 27 damage when the first star lands',()=>{
  const nail=MIST_FINDS[1],s=equipAtEntry(23,nail,nail)
  const guard=s.enemies.find(e=>e.kind==='brute')!
  for(let n=0;n<3;n++)shootOnce(s,guard)
  expect(guard.nails).toBe(3)
  const before=guard.hp
  tick(s,1,{...idle,skill:true})
  tick(s,25)
  expect(guard.nails).toBeUndefined()
  expect(before-guard.hp).toBe(26+27)
})
