import {expect,test} from 'bun:test'
import {createRun} from './sim'
import {addEntry,emptyBook,equipped,loadBook} from './logbook'
test('old records stay old, malformed rows do not poison the archive, unknown kits fall back',()=>{
 const old={date:1,mode:'hunt',won:true,stage:2,kills:26,time:88,embers:4,perfects:1,relics:[]};const data:Record<string,string>={'emberward.log.v1':JSON.stringify({runs:2,wins:1,embers:4,fastest:88,entries:[{...old,stage:99},old]}),'emberward.element':'future'}
 const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>data[k]??null,setItem:(k:string,v:string)=>{data[k]=v}}});try{expect(equipped()).toBe('cinder');expect(loadBook().entries).toHaveLength(1);expect(loadBook().entries[0].mastery).toBeUndefined();expect(loadBook().entries[0].arts).toBeUndefined();const s=createRun('hunt',3,'arc');s.art.uses=2;const base=loadBook();expect(addEntry(base,s)).toBe(base);s.phase='won';s.mastery.procs=4;addEntry(base,s);s.mastery.procs=0;expect(loadBook().entries[0]).toMatchObject({element:'arc',arts:2,mastery:{procs:4,beacons:0,breaks:0}});expect(loadBook().runs).toBe(3)}finally{if(prior)Object.defineProperty(globalThis,'localStorage',prior);else Reflect.deleteProperty(globalThis,'localStorage')}
})
test('no storage required for an active run',()=>{const book=emptyBook();expect(addEntry(book,createRun('hunt',3))).toBe(book)})
