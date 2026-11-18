import type {Mode,State} from './types'
export interface Entry { date:number; mode:Mode; won:boolean; stage:number; kills:number; time:number; embers:number; perfects:number; relics:string[] }
export interface Book { runs:number; wins:number; embers:number; fastest:number; entries:Entry[] }
const key='emberward.log.v1'
export function emptyBook():Book{return{runs:0,wins:0,embers:0,fastest:0,entries:[]}}
export function loadBook():Book{try{const a=JSON.parse(localStorage.getItem(key)??'null');return a&&Array.isArray(a.entries)&&['runs','wins','embers','fastest'].every(k=>Number.isFinite(a[k]))?a:emptyBook()}catch{return emptyBook()}}
export function addEntry(book:Book,s:State):Book{if(s.phase!=='won'&&s.phase!=='lost')return book;const won=s.phase==='won',entry={date:Date.now(),mode:s.mode,won,stage:s.stage,kills:s.kills,time:s.elapsed,embers:s.embers,perfects:s.perfects,relics:[...s.relics]};const next={runs:book.runs+1,wins:book.wins+Number(won),embers:book.embers+s.embers,fastest:won&&(!book.fastest||s.elapsed<book.fastest)?s.elapsed:book.fastest,entries:[entry,...book.entries].slice(0,25)};try{localStorage.setItem(key,JSON.stringify(next))}catch{}return next}
export function duration(n:number){return `${Math.floor(n/60)}:${String(Math.floor(n)%60).padStart(2,'0')}`}
export function pref(k:string,fallback:string){try{return localStorage.getItem('emberward.'+k)??fallback}catch{return fallback}}
export function savePref(k:string,v:string){try{localStorage.setItem('emberward.'+k,v)}catch{}}
