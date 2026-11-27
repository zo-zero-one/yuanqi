import { expect, test } from 'bun:test'
import { chooseRelic, createRun, step } from './sim'
import { blankInput, FIXED_STEP, type Entity, type Mode, type State, type Warning } from './types'

type Opponent = 'mistWolf' | 'wolf' | 'weaver' | 'brute' | 'guard'
function encounter(foe:Opponent,mode:Mode,threaded=false) {
  const s=createRun(mode,21)
  if (foe!=='mistWolf') {
    const relic=threaded?'thread':'flint'
    s.phase='reward';s.choices=[relic]
    chooseRelic(s,relic,foe==='brute'?'vault':'classic')
  }
  const kind=foe==='mistWolf'||foe==='wolf'?'hound':foe==='guard'?'brute':foe
  const enemy=s.enemies.find(e=>e.kind===kind && e.elite===(foe==='guard'))!
  s.enemies=[enemy];s.warnings=[];delete s.escort
  Object.assign(enemy,{x:0,z:0,cooldown:0,stun:0,wind:0})
  Object.assign(s.player,{x:0,z:2,invul:0})
  return {s,enemy}
}

// Hold fire on an isolated target, with its unshielded side facing the hunter.
function ordinaryArrows(s:State,enemy:Entity) {
  Object.assign(enemy,{x:0,z:0,stun:100,guardAngle:Math.PI})
  Object.assign(s.player,{x:0,z:2})
  let fired=0
  for(let n=0;n<1200 && enemy.hp>0;n++) {
    step(s,{...blankInput(),fire:true,aim:enemy},FIXED_STEP)
    if(s.fx.some(f=>f.kind==='muzzle' && f.age===0)) fired++
  }
  expect(enemy.hp).toBe(0)
  return fired
}

const opponents:Opponent[]=['mistWolf','wolf','weaver','brute','guard']
for (const mode of ['hunt','nightmare'] as const) {
  test(mode+': region and shield identity set actual spawn health, ordinary fire-bow kills and unmitigated hits',()=>{
    const nightmare=mode==='nightmare'
    const health=nightmare?[77,95,132,211,253]:[58,72,100,160,192]
    const arrows=nightmare?[3,4,5,8,9]:[3,3,4,6,7]
    const damage=nightmare?[19,22,29,38,44]:[13,15,20,26,30]
    for (const [i,foe] of opponents.entries()) {
      const {s,enemy}=encounter(foe,mode)
      expect([enemy.hp,enemy.maxHp]).toEqual([health[i],health[i]])
      expect(ordinaryArrows(s,enemy)).toBe(arrows[i])

      const duel=encounter(foe,mode).s
      const initial=duel.player.hp
      for (let n=0;n<200 && duel.player.hp===initial;n++) step(duel,blankInput(),FIXED_STEP)
      expect(initial-duel.player.hp).toBe(damage[i])
    }
  })
}

test('piercing core crosses the nightmare shrine wolf threshold on the third ordinary arrow',()=>{
  const {s,enemy}=encounter('wolf','nightmare',true)
  enemy.stun=100
  for (let i=0;i<3;i++) {
    step(s,{...blankInput(),fire:true,aim:enemy},FIXED_STEP)
    for(let n=0;n<20;n++)step(s,blankInput(),FIXED_STEP)
    if(i<2)expect(enemy.hp).toBeCloseTo(95-(i+1)*28.875)
  }
  expect(enemy.hp).toBe(0)
  expect(s.mastery.procs).toBe(1)
})

function rangedDuel(kind:'hex'|'moth',mode:Mode,stage:number,relic='flint') {
  const s=createRun(mode,21)
  if(stage===1) {
    s.phase='reward';s.choices=[relic]
    chooseRelic(s,relic,kind==='hex'?'classic':'nest')
  }
  const enemy=s.enemies.find(e=>e.kind===kind)!
  s.enemies=[enemy];s.warnings=[];delete s.escort
  s.landmark=null
  Object.assign(enemy,{x:0,z:0,cooldown:0,stun:0})
  Object.assign(s.player,{x:0,z:4,invul:0})
  return {s,enemy}
}

for(const mode of ['hunt','nightmare'] as const) {
  const samples=mode==='hunt' ? [
    {kind:'hex',stage:0,hp:72,hit:13,lethal:8,arrows:3},
    {kind:'moth',stage:0,hp:61,hit:15,lethal:7,arrows:3},
    {kind:'hex',stage:1,hp:88,hit:17,lethal:7,arrows:4,core:3},
    {kind:'moth',stage:1,hp:82,hit:18,lethal:7,arrows:3,core:3},
  ] as const : [
    {kind:'hex',stage:0,hp:95,hit:19,lethal:6,arrows:4},
    {kind:'moth',stage:0,hp:81,hit:22,lethal:5,arrows:3},
    {kind:'hex',stage:1,hp:116,hit:25,lethal:5,arrows:5,core:4},
    {kind:'moth',stage:1,hp:108,hit:26,lethal:5,arrows:4,core:4},
  ] as const
  for(const sample of samples) {
    const {kind,stage,hp,hit,lethal,arrows}=sample
    test(`${mode} stage ${stage} ${kind}: spawn, fire-bow kill and repeated unmitigated hits`,()=>{
      const {s,enemy}=rangedDuel(kind,mode,stage)
      expect([enemy.hp,enemy.maxHp]).toEqual([hp,hp])
      expect(ordinaryArrows(s,enemy)).toBe(arrows)
      if('core' in sample) {
        const core=rangedDuel(kind,mode,stage,'thread')
        expect(ordinaryArrows(core.s,core.enemy)).toBe(sample.core)
      }

      const duel=rangedDuel(kind,mode,stage).s
      const full=stage===0?100:115
      step(duel,blankInput(),FIXED_STEP)
      expect(duel.warnings[0]?.pattern).toBe(kind==='hex'?'volley':'pollen')
      if(kind==='hex') {
        for(let n=0;n<60 && !duel.shots.some(sh=>sh.hostile);n++)step(duel,blankInput(),FIXED_STEP)
        expect(duel.shots.some(sh=>sh.hostile)).toBe(true)
      }
      expect(duel.player.hp).toBe(full)
      for(let hits=1;hits<=lethal;hits++) {
        const before=duel.player.hp
        for(let n=0;n<300 && duel.player.hp===before;n++)step(duel,blankInput(),FIXED_STEP)
        expect(duel.player.hp).toBe(Math.max(0,full-hits*hit))
      }
      expect(duel.phase).toBe('lost')
    })
  }
}

function finale(mode:Mode,ferry:boolean) {
  const s=createRun(mode,21)
  s.kit.owned.push('antler')
  s.phase='reward';s.choices=['flint'];chooseRelic(s,'flint')
  s.phase='reward';s.choices=['sun'];chooseRelic(s,'sun',{route:'classic',ferry})
  return s
}

for (const mode of ['hunt','nightmare'] as const) {
  test(mode+': level-three fire-bow kill counts and opening boss hits match their final-area profiles',()=>{
    for(const ferry of [false,true]) {
      const s=finale(mode,ferry),boss=s.enemies[0]
      const nightmare=mode==='nightmare'
      expect(boss.kind).toBe(ferry?'raven':'stag')
      expect(boss.maxHp).toBe(ferry?(nightmare?1267:960):(nightmare?1518:1150))
      expect(ordinaryArrows(s,boss)).toBe(ferry?(nightmare?41:31):(nightmare?49:38))

      const duel=finale(mode,ferry)
      expect(duel.player.hp).toBe(130)
      for(let n=0;n<300 && duel.player.hp===130;n++)step(duel,blankInput(),FIXED_STEP)
      const impact=130-duel.player.hp
      expect(impact).toBe(ferry?(nightmare?35:24):(nightmare?49:34))
      expect(Math.ceil(130/impact)).toBe(ferry?(nightmare?4:6):(nightmare?3:4))
    }
  })
}

type TerritoryFoe = 'matron' | 'skate' | 'orrery' | 'cantor'
function territoryDuel(kind:TerritoryFoe,mode:Mode,relic='flint') {
  const s=createRun(mode,21)
  s.phase='reward';s.choices=[relic]
  chooseRelic(s,relic,kind==='matron'||kind==='skate'?'nest':'vault')
  s.enemies=[];s.wave=2;s.between=0;step(s,blankInput(),FIXED_STEP)
  const enemy=s.enemies.find(e=>e.kind===kind)!
  s.enemies=[enemy]
  return {s,enemy}
}

for (const mode of ['hunt','nightmare'] as const) {
  test(mode+': level-two fire bow against each side-route boss and its escort, with and without a piercing core',()=>{
    const samples=mode==='hunt'
      ? [['matron',638,23,19],['skate',75,3,3],['orrery',737,26,22],['cantor',97,4,3]] as const
      : [['matron',842,30,25],['skate',99,4,3],['orrery',973,34,29],['cantor',128,5,4]] as const
    for(const [kind,health,normal,core] of samples) for(const relic of ['flint','thread']) {
      const {s,enemy}=territoryDuel(kind,mode,relic)
      expect(s.player.maxHp).toBe(115)
      expect([enemy.hp,enemy.maxHp]).toEqual([health,health])
      expect(ordinaryArrows(s,enemy)).toBe(relic==='thread'?core:normal)
    }
  })

  test(mode+': all six territory moves deal their own damage on contact',()=>{
    const attacks:readonly [TerritoryFoe,Warning['pattern'],number,number][]=[
      ['skate','swoop',15,22], ['cantor','facet',18,26],
      ['matron','husks',18,26], ['matron','wingbeat',26,38],
      ['orrery','geode',20,29], ['orrery','press',30,44],
    ]
    for(const [kind,pattern,normal,nightmare] of attacks) {
      const {s,enemy}=territoryDuel(kind,mode)
      Object.assign(enemy,{x:0,z:0,stun:0,cooldown:0,turn:pattern==='wingbeat'||pattern==='press'?1:0})
      Object.assign(s.player,{x:0,z:4,invul:0})
      step(s,blankInput(),FIXED_STEP)
      const w=s.warnings.find(w=>w.pattern===pattern)!
      expect(w.owner).toBe(enemy.id)
      if(w.shape==='disc') Object.assign(s.player,{x:w.x,z:w.z})
      if(w.shape==='lane') Object.assign(s.player,{x:w.x+w.dx*w.length/2,z:w.z+w.dz*w.length/2})
      for(let n=0;n<90 && s.player.hp===115;n++)step(s,blankInput(),FIXED_STEP)
      expect(115-s.player.hp).toBe(mode==='hunt'?normal:nightmare)
    }
  })
}
