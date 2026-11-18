import { asElement } from './arsenal'
import { asFrame, weaponName } from './forms'
import type { ElementId, FrameId, Mastery, Mode, State } from './types'

export interface Entry { date:number; mode:Mode; won:boolean; stage:number; kills:number; time:number; embers:number; perfects:number; relics:string[]; element?:ElementId; frame?:FrameId; unknownFrame?:true; mastery?:Mastery; arts?:number }
export interface Book { runs:number; wins:number; embers:number; fastest:number; entries:Entry[] }
const key='emberward.log.v1'
const nonneg=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0
const validFrame=(x:unknown):x is FrameId=>x==='bow'||x==='wheel'
export function emptyBook():Book{return{runs:0,wins:0,embers:0,fastest:0,entries:[]}}
export function entryWeapon(r:Entry){return !r.element?'旧版记录':r.unknownFrame?'未知武装':weaponName(r.frame??'bow',r.element)}
function entry(x:unknown):Entry|null {
  if(!x||typeof x!=='object')return null
  const r=x as Record<string,unknown>
  if(!nonneg(r.stage)||!Number.isInteger(r.stage)||r.stage>2||!(r.mode==='hunt'||r.mode==='nightmare')||typeof r.won!=='boolean'||!['date','kills','time','embers','perfects'].every(k=>nonneg(r[k]))||!Array.isArray(r.relics))return null
  const m=r.mastery as Partial<Mastery>|null
  const frame=validFrame(r.frame)?r.frame:undefined
  return {...r,frame,unknownFrame:!frame&&(r.frame!==undefined||r.unknownFrame===true)?true:undefined,
    arts:nonneg(r.arts)&&Number.isInteger(r.arts)?r.arts:undefined,element:r.element==='cinder'||r.element==='rime'||r.element==='arc'?r.element:undefined,
    mastery:m&&nonneg(m.procs)&&nonneg(m.beacons)&&nonneg(m.breaks)?{procs:m.procs,beacons:m.beacons,breaks:m.breaks}:undefined,
    relics:r.relics.filter((v):v is string=>typeof v==='string')} as Entry
}
export function decodeBook(raw:string|null):Book {
  try {
    const a=JSON.parse(raw??'null');if(!a||!Array.isArray(a.entries)||!['runs','wins','embers','fastest'].every(k=>nonneg(a[k])))return emptyBook()
    return {runs:a.runs,wins:a.wins,embers:a.embers,fastest:a.fastest,entries:a.entries.map(entry).filter(Boolean).slice(0,25)}
  } catch{return emptyBook()}
}
export function loadBook():Book{try{return decodeBook(localStorage.getItem(key))}catch{return emptyBook()}}
export function addEntry(book:Book,s:State):Book {
  if(s.phase!=='won'&&s.phase!=='lost')return book
  const won=s.phase==='won',row:Entry={date:Date.now(),mode:s.mode,won,stage:s.stage,kills:s.kills,time:s.elapsed,embers:s.embers,perfects:s.perfects,relics:[...s.relics],element:s.element,frame:s.frame,arts:s.art.uses,mastery:{...s.mastery}}
  const next={runs:book.runs+1,wins:book.wins+Number(won),embers:book.embers+s.embers,fastest:won&&(!book.fastest||s.elapsed<book.fastest)?s.elapsed:book.fastest,entries:[row,...book.entries].slice(0,25)}
  try{localStorage.setItem(key,JSON.stringify(next))}catch{}return next
}
export function duration(n:number){return `${Math.floor(n/60)}:${String(Math.floor(n)%60).padStart(2,'0')}`}
export function pref(k:string,fallback:string){try{return localStorage.getItem('emberward.'+k)??fallback}catch{return fallback}}
export function savePref(k:string,v:string){try{localStorage.setItem('emberward.'+k,v)}catch{}}
export function equipped(){return asElement(pref('element','cinder'))}
export function equippedFrame(){return asFrame(pref('frame','bow'))}
