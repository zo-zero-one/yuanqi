import { expect, test } from 'bun:test'
import { chooseRelic, createRun, step } from './sim'
import { blankInput } from './types'
import { interruptRaven, moveRaven, ravenLanding } from './ferry'

function terminal(unlocked=true) {
  const s=createRun('hunt',341)
  if(unlocked)s.kit.owned.push('antler')
  s.stage=1; s.phase='reward'; s.choices=['root']
  chooseRelic(s,'root','classic',false,false,true)
  return s
}
const ticks=(s:ReturnType<typeof terminal>,n:number)=>{for(let i=0;i<n;i++)step(s,blankInput(),1/60)}
test('only a prior stag win opens the ferry at the second relic',()=>{
  expect(terminal(false).enemies[0].kind).toBe('stag')
  const s=terminal()
  expect(s.enemies.map(e=>e.kind)).toEqual(['raven'])
  expect(s.stage).toBe(2);expect(s.route).toBe('classic')
  expect(s.player.maxHp).toBe(130); expect(s.stageTotal).toBe(1)
})
test('clipped flight keeps its heading and turns back into the arena near a corner',()=>{
  expect(ravenLanding({x:0,z:-6},{x:0,z:2})).toEqual({x:0,z:4})
  const p=ravenLanding({x:7,z:8},{x:9,z:10})
  expect(Math.abs(p.x)).toBeLessThan(7);expect(Math.abs(p.z)).toBeLessThan(8)
})
test('the moving body hits only on contact, once per pass; landing is safe',()=>{
  const s=terminal(),hp=s.player.hp
  ticks(s,60);expect(s.raven?.phase).toBe('wind')
  ticks(s,29);expect(s.player.hp).toBe(hp)
  ticks(s,24);expect(s.raven?.phase).toBe('fly')
  ticks(s,10);expect(s.player.hp).toBe(hp-22)
  ticks(s,65);expect(s.raven?.phase).toBe('perch');expect(s.player.hp).toBe(hp-22)
})
test('a dodge crossing the moving bird counts once; a late crossing behind it is safe',()=>{
  const s=terminal(),e=s.enemies[0],hp=s.player.hp
  ticks(s,121)
  expect(s.raven?.phase).toBe('perch')
  s.player.hp=hp;s.player.invul=0
  e.x=0;e.z=0
  s.player.x=0;s.player.z=.3
  s.raven={phase:'fly',left:.5,from:{x:0,z:0},to:{x:0,z:8},second:false,double:false,touched:false}
  step(s,{...blankInput(),dash:true,mx:1},1/60)
  ticks(s,5);expect(s.perfects).toBe(1);expect(s.player.hp).toBe(hp)
  s.player.z=-1;s.player.x=0;ticks(s,26)
  expect(s.player.hp).toBe(hp)
})
test('low health relocks once and landing after interrupting flight opens a full counter',()=>{
  const s=terminal(),e=s.enemies[0]
  e.hp=e.maxHp*.5
  const tick=(n:number)=>{for(let i=0;i<n;i++)moveRaven(s,e,s.player,1/60,()=>{},()=>{})}
  tick(1+54+30)
  expect(s.raven).toMatchObject({second:true,phase:'wind'})
  tick(45);expect(s.raven?.phase).toBe('fly')
  interruptRaven(s.raven!);tick(30)
  expect(s.raven).toMatchObject({phase:'perch',left:1.5})
  s.phase='lost';const at=s.raven?.left;ticks(s,10);expect(s.raven?.left).toBe(at)
})
