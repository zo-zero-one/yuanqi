import { expect, test } from 'bun:test'
import { addEntry, decodeBook, emptyBook, loadBook, settleEntry } from './logbook'
import { chooseRelic, createRun, step } from './sim'
import { blankInput, type BowSkill, type FrameId, type Input, type State, type WheelSkill } from './types'
import { levelPreview } from './relicGrowth'
import { runLevel } from './runGrowth'
import { enemyHealth } from './enemyHealth'
import { nextTraining, type Focus, startingHealth, trainingRank } from './training'

test('settled ember thresholds set both starting HP values and cap at rank three',()=>{
  for(const [embers,hp] of [[0,100],[7,100],[8,110],[29,110],[30,120],[79,120],[80,130],[200,130]]){
    const rank=trainingRank(embers)
    const s=createRun('hunt',7,'cinder','bow',undefined,undefined,undefined,undefined,undefined,{rank,focus:'weapon'})
    expect([s.player.hp,s.player.maxHp]).toEqual([hp,hp])
    expect(s.enemies[0].hp).toBe(58)
    s.phase='reward';s.choices=['root']
    chooseRelic(s,'root')
    expect(s.player.maxHp).toBe(hp+15+30)
  }
  expect(nextTraining(7)).toContain('1 余烬')
  expect(nextTraining(80)).toBe('三阶已满')
})
test('defeat banks the run, abandoning it does not; old aggregate survives journal rotation',()=>{
  const s=createRun();s.embers=8
  expect(addEntry(emptyBook(),s).embers).toBe(0)
  s.phase='lost'
  const settled=addEntry(emptyBook(),s)
  expect(trainingRank(settled.embers)).toBe(1)
  const old=decodeBook(JSON.stringify({...settled,entries:[],embers:90}))
  expect(startingHealth(trainingRank(old.embers))).toBe(130)
})

function fight(focus:Focus,frame:FrameId='bow',bow:BowSkill='starRain',wheel:WheelSkill='recall',level=1) {
  const s=createRun('hunt',29,'cinder',frame,undefined,undefined,undefined,bow,wheel,{rank:2,focus})
  for(const relic of ['flint','fox'].slice(0,level-1)){
    s.phase='reward';s.choices=[relic];chooseRelic(s,relic)
  }
  s.player.x=s.player.z=0
  s.enemies=s.enemies.slice(0,1)
  Object.assign(s.enemies[0],{x:0,z:2.8,hp:1000,maxHp:1000,elite:false,stun:90})
  return s
}
function tick(s:State,n:number,input:Partial<Input>={}) {
  for(let i=0;i<n;i++)step(s,{...blankInput(),...input},1/60)
}

test('two marks of weapon training: bolt and outbound/return wheel inherit one bonus; third-hit explosion stays fixed',()=>{
  for(const frame of ['bow','wheel'] as const) {
    for(const focus of ['weapon','technique'] as const){
      const s=fight(focus,frame),e=s.enemies[0]
      const base=21*(focus==='weapon'?1.1:1)*(frame==='wheel'?.86:1)
      e.heat=2
      tick(s,1,{pressed:true,fire:true})
      tick(s,12)
      expect(e.hp).toBeCloseTo(1000-base-18)
      tick(s,60)
      expect(e.hp).toBeCloseTo(1000-base-18-(frame==='wheel'?base*.45:0))
    }
  }
})
test('Q training covers both star impacts, fan sweep, recall pulse, kiln ring and core; no extra application per target',()=>{
  for(const focus of ['weapon','technique'] as const) for(const level of [1,2,3]) {
    const mult=(focus==='technique'?1.16:1)*(1+(level-1)*.1)
    const stars=fight(focus,'bow',undefined,undefined,level)
    tick(stars,1,{skill:true});tick(stars,40)
    expect(stars.enemies[0].hp).toBeCloseTo(1000-52*mult)
    const fan=fight(focus,'bow','reversePlume',undefined,level)
    fan.enemies[0].z=0
    tick(fan,1,{skill:true});tick(fan,33,{mx:1})
    expect(fan.enemies[0].hp).toBeCloseTo(1000-46*mult)
    const recall=fight(focus,'wheel',undefined,undefined,level)
    tick(recall,1,{skill:true})
    expect(recall.enemies[0].hp).toBeCloseTo(1000-36*mult)
    const kiln=fight(focus,'wheel',undefined,'moonKiln',level)
    tick(kiln,1,{skill:true})
    const e=kiln.enemies[0];e.x=1.6
    tick(kiln,127)
    expect(e.hp).toBeCloseTo(1000-(12*2+48)*mult)
    const draw=fight(focus,'wheel',undefined,'moonKiln',level)
    tick(draw,1,{skill:true});tick(draw,13);tick(draw,1,{skill:true})
    expect(draw.enemies[0].hp).toBeCloseTo(1000-36*mult)
  }
})
test('weapon and Q training do not increase nova or hunter art damage',()=>{
  for(const focus of ['weapon','technique'] as const) {
    const s=fight(focus,'bow',undefined,undefined,3),e=s.enemies[0]
    tick(s,1,{nova:true})
    expect(e.hp).toBe(946)
    s.art.focus=100;e.stun=20
    tick(s,1,{ultimate:true});tick(s,40)
    expect(e.hp).toBe(830)
  }
})
test('regional and nightmare stats stay independent of the hunter rank',()=>{
  expect(enemyHealth('hound',0,'hunt')).toBe(58)
  expect(enemyHealth('hound',1,'hunt')).toBe(64)
  expect(enemyHealth('brute',1,'hunt')).toBe(160)
  expect(enemyHealth('stag',2,'hunt')).toBe(1150)
  expect(enemyHealth('stag',2,'nightmare')).toBe(1518)
})

test('two separate results started from the same journal both count toward the next rank', async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const data=new Map<string,string>()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>data.set(key,value),
  }})
  try {
    const first=createRun(),second=createRun()
    first.phase='lost';first.embers=8
    second.phase='won';second.embers=26
    await Promise.all([settleEntry(emptyBook(),first),settleEntry(emptyBook(),second)])
    expect(loadBook()).toMatchObject({runs:2,wins:1,embers:34})
    expect(trainingRank(loadBook().embers)).toBe(2)
  } finally {
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})


test('each valid departure grants one level with carried gear, including on a new untrained run',()=>{
  const s=createRun()
  s.phase='reward';s.choices=['thread']
  s.player.hp=60
  const first=levelPreview(s)
  expect(first.maxHp).toEqual([100,115])
  expect(first.hit[0]).toBe(21)
  expect(first.hit[1]).toBeCloseTo(23.1)
  expect(first.segments[0].after).toBeCloseTo(28.6)
  chooseRelic(s,'root')
  expect(s.player.hp).toBe(60)
  chooseRelic(s,'thread','vault')
  chooseRelic(s,'thread','vault')
  expect(runLevel(s.stage)).toBe(2)
  expect(s.player).toMatchObject({hp:93,maxHp:115})
  s.phase='reward';s.choices=['root']
  const second=levelPreview(s)
  expect(second.maxHp).toEqual([115,130])
  expect(second.hit[0]).toBeCloseTo(28.875)
  expect(second.hit[1]).toBeCloseTo(31.5)
  expect(second.segments[0].after).toBeCloseTo(31.2)
  chooseRelic(s,'root')
  expect(runLevel(s.stage)).toBe(3)
  expect(s.player).toMatchObject({hp:156,maxHp:160})
  step(s,{...blankInput(),fire:true},1/60)
  expect(s.shots.find(shot=>shot.primary)?.damage).toBeCloseTo(second.hit[1])
  const fresh=createRun()
  expect(runLevel(fresh.stage)).toBe(1)
  expect(fresh.player).toMatchObject({hp:100,maxHp:100})
  expect(fresh.relics).toEqual([])
})
