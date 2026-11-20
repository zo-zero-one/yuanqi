import { expect, test } from 'bun:test'
import { equipped, equippedBowSkill, equippedFrame, saveLoadout } from './logbook'

type Shelf=Pick<Storage,'getItem'|'setItem'>
function withShelf(get:()=>Shelf,run:()=>void){
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get})
  try{run()}finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
}
const journal='emberward.log.v1', preference='emberward.bowSkill'
const legacy=JSON.stringify({runs:1,wins:0,embers:0,fastest:0,entries:[]})
function fixture(){
  const data=new Map([[journal,legacy]])
  const shelf:Shelf={getItem:key=>data.get(key)??null,setItem:(key,value)=>{data.set(key,value)}}
  return {data,shelf}
}

test('absent or unknown bow preference falls back to star rain without repairing storage',()=>{
  const {data,shelf}=fixture()
  withShelf(()=>shelf,()=>{
    expect(equippedBowSkill()).toBe('starRain');expect(data.has(preference)).toBe(false)
    for(const bad of ['','null','wheel','future','constructor']){
      data.set(preference,bad);expect(equippedBowSkill()).toBe('starRain');expect(data.get(preference)).toBe(bad)
    }
    expect(data.get(journal)).toBe(legacy)
  })
})

test('confirming a bow stores its Q separately; a wheel never commits the hidden bow preview',()=>{
  const {data,shelf}=fixture()
  withShelf(()=>shelf,()=>{
    expect(saveLoadout('arc','wheel','reversePlume')).toBe(true);expect(data.has(preference)).toBe(false)
    expect(saveLoadout('cinder','bow','reversePlume')).toBe(true);expect(data.get(preference)).toBe('reversePlume')
    expect(saveLoadout('rime','wheel','starRain')).toBe(true)
    expect([equipped(),equippedFrame(),equippedBowSkill()]).toEqual(['rime','wheel','reversePlume'])
    expect(saveLoadout('arc','bow',equippedBowSkill())).toBe(true);expect(equippedBowSkill()).toBe('reversePlume')
    expect(saveLoadout('arc','bow','starRain')).toBe(true);expect(data.get(preference)).toBe('starRain')
    expect(data.get(journal)).toBe(legacy)
  })
})

test('a blocked storage getter falls back to star rain and reports the confirm as page-only',()=>{
  withShelf(()=>{throw new Error('SecurityError')},()=>{
    expect(equippedBowSkill()).toBe('starRain');expect(saveLoadout('arc','bow','reversePlume')).toBe(false)
  })
})

test('a read-only preference reports a failed write and leaves the prior preference and journal intact',()=>{
  const {data,shelf}=fixture();data.set(preference,'reversePlume')
  withShelf(()=>({...shelf,setItem(key,value){if(key===preference)throw new Error('QuotaExceededError');shelf.setItem(key,value)}}),()=>{
    expect(equippedBowSkill()).toBe('reversePlume');expect(saveLoadout('rime','bow','starRain')).toBe(false)
    expect(data.get(preference)).toBe('reversePlume');expect(data.get(journal)).toBe(legacy)
  })
})
