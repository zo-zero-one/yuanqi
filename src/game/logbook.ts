import { asElement } from './arsenal'
import { asBowSkill, asFrame, asWheelSkill, weaponName } from './forms'
import type { BowSkill, ElementId, FrameId, Mastery, Mode, State, WheelSkill } from './types'

import { FORKS, type RouteId } from './routes'
import { SPOILS, type SpoilId } from './spoils'

type HuntRecord = { route:RouteId; lord:boolean; find?:SpoilId; used:number }
function huntRecord(x:unknown):HuntRecord|undefined {
  if(!x || typeof x!=='object')return
  const v=x as Record<string,unknown>
  if((v.route!=='nest'&&v.route!=='vault'&&v.route!=='classic')||typeof v.lord!=='boolean'||!Number.isSafeInteger(v.used)||Number(v.used)<0)return
  return {route:v.route,lord:v.lord,used:Number(v.used),find:typeof v.find==='string'&&Object.hasOwn(SPOILS,v.find)?v.find as SpoilId:undefined}
}
export function huntLabel(h:HuntRecord){return [FORKS[h.route].name,h.lord&&'领主已讨伐',h.find&&`获${SPOILS[h.find].name}`,h.used>0&&`战利品触发 ${h.used} 次`].filter(Boolean).join(' · ')}
export interface Entry { ferry?:true; date:number; mode:Mode; won:boolean; stage:number; kills:number; time:number; embers:number; perfects:number; relics:string[]; element?:ElementId; frame?:FrameId; unknownFrame?:true; mastery?:Mastery; arts?:number; hunt?:HuntRecord }
export interface Book { courtWon:boolean; ferryWon:boolean; ferryWins:number; runs:number; wins:number; embers:number; fastest:number; entries:Entry[] }
export const BOOK_KEY='emberward.log.v1'
const nonneg=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0
const validFrame=(x:unknown):x is FrameId=>x==='bow'||x==='wheel'
export function emptyBook():Book{return{courtWon:false,ferryWon:false,ferryWins:0,runs:0,wins:0,embers:0,fastest:0,entries:[]}}
export function entryWeapon(r:Entry){return !r.element?'旧版记录':r.unknownFrame?'未知武装':weaponName(r.frame??'bow',r.element)}
function entry(x:unknown):Entry|null {
  if(!x||typeof x!=='object')return null
  const r=x as Record<string,unknown>
  if(!nonneg(r.stage)||!Number.isInteger(r.stage)||r.stage>2||!(r.mode==='hunt'||r.mode==='nightmare')||typeof r.won!=='boolean'||!['date','kills','time','embers','perfects'].every(k=>nonneg(r[k]))||!Array.isArray(r.relics))return null
  const m=r.mastery as Partial<Mastery>|null
  const frame=validFrame(r.frame)?r.frame:undefined
  return {...r,ferry:r.ferry===true&&r.stage===2?true:undefined,hunt:huntRecord(r.hunt),frame,unknownFrame:!frame&&(r.frame!==undefined||r.unknownFrame===true)?true:undefined,
    arts:nonneg(r.arts)&&Number.isInteger(r.arts)?r.arts:undefined,element:r.element==='cinder'||r.element==='rime'||r.element==='arc'?r.element:undefined,
    mastery:m&&nonneg(m.procs)&&nonneg(m.beacons)&&nonneg(m.breaks)?{procs:m.procs,beacons:m.beacons,breaks:m.breaks}:undefined,
    relics:r.relics.filter((v):v is string=>typeof v==='string')} as Entry
}
export function decodeBook(raw:string|null):Book {
  try {
    const a=JSON.parse(raw??'null');if(!a||!Array.isArray(a.entries)||!['runs','wins','embers','fastest'].every(k=>nonneg(a[k])))return emptyBook()
    const entries: Entry[] = a.entries.map(entry).filter(Boolean).slice(0,25)
    const ferryWins = Math.max(Number(a.ferryWon===true), entries.filter(e=>e.won && e.ferry).length,
      Number.isSafeInteger(a.ferryWins) && a.ferryWins>=0 && a.ferryWins<=a.wins ? a.ferryWins : 0)
    return {courtWon:typeof a.courtWon==='boolean'?a.courtWon:a.wins>0,ferryWon:ferryWins>0,ferryWins,runs:a.runs,wins:a.wins,embers:a.embers,fastest:a.fastest,entries}
  } catch{return emptyBook()}
}
export function loadBook():Book{try{return decodeBook(localStorage.getItem(BOOK_KEY))}catch{return emptyBook()}}
export function addEntry(book:Book,s:State):Book {
  if(s.phase!=='won'&&s.phase!=='lost')return book
  const won=s.phase==='won',row:Entry={...(s.ferry?{ferry:true as const}:{}),date:Date.now(),mode:s.mode,won,stage:s.stage,kills:s.kills,time:s.elapsed,embers:s.embers,perfects:s.perfects,relics:[...s.relics],hunt:s.stage>0?{route:s.route,lord:s.kit.serial>0,find:s.kit.last??undefined,used:s.kit.procs}:undefined,element:s.element,frame:s.frame,arts:s.art.uses,mastery:{...s.mastery}}
  const next={ferryWins:book.ferryWins+Number(won&&!!s.ferry),courtWon:book.courtWon||(won&&!s.ferry),ferryWon:book.ferryWon||(won&&!!s.ferry),runs:book.runs+1,wins:book.wins+Number(won),embers:book.embers+s.embers,fastest:won&&(!book.fastest||s.elapsed<book.fastest)?s.elapsed:book.fastest,entries:[row,...book.entries].slice(0,25)}
  try{localStorage.setItem(BOOK_KEY,JSON.stringify(next))}catch{}return next
}
// Two open camp tabs may finish hunts against the same old journal.
export async function settleEntry(local:Book,s:State):Promise<Book> {
  const record=()=>{
    const stored=loadBook()
    return addEntry(stored.runs>local.runs ? stored : local,s)
  }
  try {
    if (globalThis.navigator?.locks) return await navigator.locks.request(BOOK_KEY,record)
  } catch (error) {
    if (!(error instanceof DOMException && error.name==='SecurityError')) throw error
  }
  return record()
}
export function duration(n:number){return `${Math.floor(n/60)}:${String(Math.floor(n)%60).padStart(2,'0')}`}
export function pref(k:string,fallback:string){try{return localStorage.getItem('emberward.'+k)??fallback}catch{return fallback}}
export function savePref(k:string,v:string){try{localStorage.setItem('emberward.'+k,v);return true}catch{return false}}
export function equipped(){return asElement(pref('element','cinder'))}
export function equippedFrame(){return asFrame(pref('frame','bow'))}
export function equippedBowSkill(){return asBowSkill(pref('bowSkill','starRain'))}
export function equippedWheelSkill(){return asWheelSkill(pref('wheelSkill','recall'))}
export function saveLoadout(element:ElementId,frame:FrameId,bowSkill:BowSkill,wheelSkill?:WheelSkill){
  const savedElement=savePref('element',element), savedFrame=savePref('frame',frame)
  if(frame==='bow')return savePref('bowSkill',bowSkill)&&savedElement&&savedFrame
  const savedWheel=wheelSkill===undefined||savePref('wheelSkill',wheelSkill)
  return savedElement&&savedFrame&&savedWheel
}
