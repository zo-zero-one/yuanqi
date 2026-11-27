import { expect, test } from 'bun:test'
import { addEntry, decodeBook, emptyBook } from './logbook'
import { chooseRelic, createRun } from './sim'
import { nextTraining, startingHealth, trainingRank } from './training'

test('settled ember thresholds set both starting HP values and cap at rank three',()=>{
  for(const [embers,hp] of [[0,100],[7,100],[8,110],[29,110],[30,120],[79,120],[80,130],[200,130]]){
    const rank=trainingRank(embers)
    const s=createRun('hunt',7,'cinder','bow',undefined,undefined,undefined,undefined,undefined,rank)
    expect([s.player.hp,s.player.maxHp]).toEqual([hp,hp])
    expect(s.enemies[0].hp).toBe(58)
    s.phase='reward';s.choices=['root']
    chooseRelic(s,'root')
    expect(s.player.maxHp).toBe(hp+30)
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
