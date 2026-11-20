import { expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { skillFor } from './forms'
import { KILN } from './kiln'
import { KilnBookPanel, KilnMark, kilnSnapshot, skillAction } from './KilnHud'
import { addEntry, equipped, equippedBowSkill, equippedFrame, equippedWheelSkill, loadBook, saveLoadout } from './logbook'
import { createRun, step } from './sim'
import { blankInput } from './types'

const journal='emberward.log.v1', wheel='emberward.wheelSkill', bow='emberward.bowSkill'
const legacy=JSON.stringify({runs:1,wins:0,embers:3,fastest:0,entries:[{date:1,mode:'hunt',won:false,stage:0,kills:2,time:8,embers:3,perfects:0,relics:[]}]})
type Shelf=Pick<Storage,'getItem'|'setItem'>
function withStorage(get:()=>Shelf,run:()=>void){
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get})
  try{run()}finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else Reflect.deleteProperty(globalThis,'localStorage')}
}
function fixture(){
  const data=new Map([[journal,legacy],[bow,'reversePlume'],['emberward.frame','wheel']])
  const storage:Shelf={getItem:k=>data.get(k)??null,setItem:(k,v)=>{data.set(k,v)}}
  return {data,storage}
}
const newKiln=()=>createRun('hunt',42,'arc','wheel','unseen','unseen',undefined,'reversePlume','moonKiln')

test('old wheel loadouts and invalid Q values read as recall without repairing any keys',()=>{
  const {data,storage}=fixture(),original=[...data]
  withStorage(()=>storage,()=>{
    expect(equippedWheelSkill()).toBe('recall');expect(loadBook().entries[0]?.kills).toBe(2)
    expect(equippedBowSkill()).toBe('reversePlume');expect([...data]).toEqual(original)
    for(const corrupt of ['','"moonKiln"','reversePlume','null','constructor','future']){
      data.set(wheel,corrupt);expect(equippedWheelSkill()).toBe('recall');expect(data.get(wheel)).toBe(corrupt)
    }
    expect(data.get(journal)).toBe(legacy)
  })
})

test('confirming only commits the visible form’s Q; all elements share it and legacy three-argument calls preserve it',()=>{
  const {data,storage}=fixture()
  withStorage(()=>storage,()=>{
    for(const element of ['cinder','rime','arc'] as const){
      expect(saveLoadout(element,'wheel','starRain','moonKiln')).toBe(true)
      expect([equipped(),equippedFrame(),equippedWheelSkill(),equippedBowSkill()]).toEqual([element,'wheel','moonKiln','reversePlume'])
    }
    expect(saveLoadout('rime','bow','starRain','recall')).toBe(true)
    expect([equippedFrame(),equippedWheelSkill(),equippedBowSkill()]).toEqual(['bow','moonKiln','starRain'])
    expect(saveLoadout('arc','wheel','reversePlume')).toBe(true);expect(data.get(wheel)).toBe('moonKiln')
    expect(saveLoadout('arc','wheel','reversePlume','recall')).toBe(true)
    expect([data.get(wheel),data.get(bow),data.get(journal)]).toEqual(['recall','starRain',legacy])
  })
})

test('blocked and read-only storage cannot turn a preview into a persistent choice',()=>{
  withStorage(()=>{throw new Error('SecurityError')},()=>{
    expect(equippedWheelSkill()).toBe('recall');expect(equippedBowSkill()).toBe('starRain')
    expect(saveLoadout('rime','wheel','starRain','moonKiln')).toBe(false)
  })
  const {data,storage}=fixture();data.set(wheel,'moonKiln')
  withStorage(()=>({...storage,setItem(k,v){if(k===wheel)throw new Error('QuotaExceededError');storage.setItem(k,v)}}),()=>{
    expect(saveLoadout('arc','wheel','starRain','recall')).toBe(false)
    expect(equippedWheelSkill()).toBe('moonKiln');expect(data.get(journal)).toBe(legacy)
  })
})

test('the field journal never serializes a furnace or its book; retry starts a fresh book with the confirmed skill',()=>{
  const {data,storage}=fixture()
  withStorage(()=>storage,()=>{
    saveLoadout('arc','wheel','reversePlume','moonKiln')
    const retry=()=>createRun('hunt',42,equipped(),equippedFrame(),'unseen','unseen',undefined,equippedBowSkill(),equippedWheelSkill())
    const s=retry();step(s,{...blankInput(),skill:true},1/60);s.kilnBook!.fullSeal=true
    const prev=loadBook();expect(addEntry(prev,s)).toBe(prev);expect(data.get(journal)).toBe(legacy)
    s.phase='lost';addEntry(prev,s);expect(JSON.parse(data.get(journal)!).runs).toBe(2)
    expect(data.get(journal)).not.toMatch(/kiln|doubleCut|fullSeal|wheelSkill/i)
    const next=retry();expect(next.wheelSkill).toBe('moonKiln');expect(next.kilnBook).toEqual({doubleCut:false,fullSeal:false});expect(next.technique.kiln).toBeUndefined()
  })
})

test('Q stays arming before 0.20 s, then shows recall before riposte or cooldown, including the exact fixed-step boundary',()=>{
  const s=newKiln(),tech=skillFor(s.frame,s.bowSkill,s.wheelSkill)
  const action=()=>skillAction(kilnSnapshot(s),s.technique.skillCd,s.player.riposte,tech)
  expect(action().state).toBe('ready');step(s,{...blankInput(),skill:true},1/60)
  s.player.riposte=2
  for(let n=1;n<Math.round(KILN.ready*60);n++){
    expect(action().state).toBe('arming');expect(action().ariaText).toContain('暂不能回收');step(s,blankInput(),1/60)
  }
  expect(s.technique.skillCd).toBeGreaterThan(0);expect(action()).toMatchObject({state:'recast',label:'回收',cd:0})
  expect(action().ariaText).not.toMatch(/冷却|震断/)
  step(s,{...blankInput(),skill:true},1/60);expect(s.fx.some(f=>f.kilnCue==='kilnDraw')).toBe(true)
  expect(action().state).toBe('counter');s.player.riposte=0;expect(action().state).toBe('cooling')
})

test('paused book is a snapshot, marks both conditions independently, and idle HUD has no false seals',()=>{
  const s=newKiln(),snap=kilnSnapshot(s);s.kilnBook!.doubleCut=true
  const panel=()=>renderToStaticMarkup(createElement(KilnBookPanel,{book:kilnSnapshot(s).book!}))
  expect(snap.book?.doubleCut).toBe(false)
  expect(panel()).toMatch(/data-kiln-book="1\/2"/);expect(panel()).toMatch(/data-complete="true"><dt>一轮双截/);expect(panel()).toMatch(/data-complete="false"><dt>双印合炉/)
  s.kilnBook!.fullSeal=true;expect(panel()).toContain('data-kiln-book="2/2"')
  const mark=renderToStaticMarkup(createElement(KilnMark,{book:s.kilnBook!,event:'kilnClose'}))
  expect(mark).toContain('data-kiln-event="kilnClose"');expect(mark).not.toContain('data-kiln-seals')
})
