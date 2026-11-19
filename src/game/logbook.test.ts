import { expect, test } from 'bun:test'
import { asElement } from './arsenal'
import { asFrame } from './forms'
import { addEntry, decodeBook, emptyBook, entryWeapon } from './logbook'
import { createRun, step } from './sim'
import { blankInput } from './types'

const old={date:1,mode:'hunt',won:true,stage:2,kills:26,time:88,embers:4,perfects:1,relics:[]}

test('missing and unrecognized frames preserve old journal data without inventing weapons or counters',()=>{
  const entries=[{...old,stage:99},old,{...old,element:'rime'},{...old,element:'arc',frame:'unreleased',arts:-2,mastery:{procs:3}},{...old,element:'future',frame:'wheel'}]
  const book=decodeBook(JSON.stringify({runs:4,wins:4,embers:16,fastest:88,entries}))
  expect(book.entries).toHaveLength(4)
  for(const parsed of [book,decodeBook(JSON.stringify(book))]) {
    expect(parsed.entries.map(entryWeapon)).toEqual(['旧版记录','霜棘重弩','未知武装','旧版记录'])
    expect(parsed.entries.map(r=>r.frame)).toEqual([undefined,undefined,undefined,'wheel'])
    for(const row of parsed.entries){expect(row.arts).toBeUndefined();expect(row.mastery).toBeUndefined()}
  }
  expect(asElement('future')).toBe('cinder')
  for(const stored of [null,undefined,'unreleased',''])expect(asFrame(stored)).toBe('bow')
  expect(createRun('hunt',3,'rime').frame).toBe('bow')
})

test('a finished moonwheel hunt round-trips with its element; retry keeps the loadout, not its combat state',()=>{
  const run=createRun('nightmare',21,'arc','wheel'),book=emptyBook(),dt=1/60
  expect(addEntry(book,run)).toBe(book)
  step(run,{...blankInput(),fire:true,pressed:true},dt)
  for(let i=0;i<60*100&&run.phase==='fight';i++)step(run,blankInput(),dt)
  expect(run.phase).toBe('lost')
  const saved=addEntry(book,run),loaded=decodeBook(JSON.stringify(saved)),row=loaded.entries[0]
  expect(loaded.runs).toBe(1);expect(row).toMatchObject({element:'arc',frame:'wheel',won:false,time:run.elapsed,arts:run.art.uses,mastery:run.mastery})
  expect(entryWeapon(row)).toBe('鸣雷月轮')
  expect(saved.entries[0].mastery).not.toBe(run.mastery)
  const retry=createRun(row.mode,22,row.element,row.frame)
  expect(retry).toMatchObject({frame:'wheel',element:'arc',phase:'fight',elapsed:0,art:{uses:0,focus:0},technique:{held:0,beat:0,window:0,skillCd:0,stars:[]}})
  expect(addEntry(loaded,retry)).toBe(loaded)
})

test('new bow entries keep the original names and recorded counters',()=>{
  const run=createRun('hunt',3,'arc');run.phase='won';run.art.uses=2;run.mastery.procs=4
  const book=addEntry(emptyBook(),run);run.mastery.procs=0
  const row=decodeBook(JSON.stringify(book)).entries[0]
  expect(row).toMatchObject({element:'arc',frame:'bow',arts:2,mastery:{procs:4,beacons:0,breaks:0}})
  expect(entryWeapon(row)).toBe('引雷快弩')
})

test('route receipts describe actual trips without putting a route or fake finds onto legacy entries',()=>{
  const s=createRun('hunt',22);s.phase='lost';expect(addEntry(emptyBook(),s).entries[0].hunt).toBeUndefined()
  s.stage=1;s.route='vault';s.kit.serial=1;s.kit.last='lens';s.kit.procs=2
  const b=addEntry(emptyBook(),s);const row=decodeBook(JSON.stringify(b)).entries[0];expect(row.hunt).toEqual({route:'vault',lord:true,find:'lens',used:2})
  expect(decodeBook(JSON.stringify({...b,entries:[old,{...old,hunt:{route:'bad',used:0,lord:true}},{...old,hunt:{route:'nest',used:0,lord:false,find:'future'}}]})).entries.map(x=>x.hunt)).toEqual([undefined,undefined,{route:'nest',lord:false,used:0,find:undefined}])
})
