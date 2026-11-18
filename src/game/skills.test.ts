import { expect, test } from 'bun:test'
import { createRun, chooseRelic, step } from './sim'
import { ARTS, FOCUS_MAX } from './skills'
import { blankInput, type ElementId, type Entity, type State } from './types'

const dt = 1/60
function room(element: ElementId = 'cinder') {
  const s = createRun('hunt', 42, element); Object.assign(s.player, {x:0,z:0})
  for (const [i,e] of s.enemies.entries()) Object.assign(e, { x:i*2,z:3,hp:500,maxHp:500,stun:90 })
  return s
}
function ticks(s:State, n:number){ for(let i=0;i<n;i++)step(s,blankInput(),dt) }
function use(s:State){ step(s,{...blankInput(),ultimate:true},dt) }
function bolt(s:State,e:Entity,primary=true){s.shots.push({id:++s.serial,hostile:false,x:e.x,z:e.z-.25,vx:0,vz:12,ttl:1,damage:25,radius:.1,pierce:0,touched:[],primary});step(s,blankInput(),dt)}

test('only unblocked primary damage actually dealt and perfect dodges build focus',()=>{
  const s=room(), [a,b]=s.enemies;a.elite=true;a.guardAngle=Math.PI
  bolt(s,a);bolt(s,b,false);expect(s.art.focus).toBe(0);bolt(s,b);expect(s.art.focus).toBe(9)
  b.hp=2;bolt(s,b);expect(s.art.focus).toBeCloseTo(9.72)
  s.shots.push({id:++s.serial,hostile:true,x:0,z:0,vx:0,vz:0,damage:20,ttl:1,radius:1,pierce:0,touched:[]})
  step(s,{...blankInput(),dash:true},dt);expect(s.art.focus).toBeCloseTo(29.72)
  s.art.focus=99;bolt(s,s.enemies[1]);expect(s.art.focus).toBe(FOCUS_MAX)
})
test('cinder locks ground at cast, hits the footprint once after windup, never charges itself',()=>{
  const s=room(),[a,b,c]=s.enemies;s.art.focus=100;use(s);expect(s.art.uses).toBe(1);expect(s.art.focus).toBe(0)
  const at={...s.art.cast!.strokes[0].at};a.z=-7;c.x=8;ticks(s,26);expect(b.hp).toBe(500);use(s);expect(s.art.uses).toBe(1)
  ticks(s,2);expect(b.hp).toBe(500-ARTS.cinder.damage);expect(a.hp).toBe(500);expect(c.hp).toBe(500);expect(at).toEqual({x:0,z:3})
  ticks(s,60);expect(b.hp).toBe(384);expect(s.art.cast).toBeNull();expect(s.art.focus).toBe(0)
})
test('rime fixes its origin and heading, checks width/ends and leaves a shatterable mark',()=>{
  const s=room('rime'),[a,b,c,d]=s.enemies;Object.assign(b,{x:1.3,z:8});Object.assign(c,{x:0,z:-3});Object.assign(d,{x:0,z:15});c.z=-4
  s.art.focus=100;use(s);s.player.x=5;ticks(s,21);expect([a.hp,b.hp,c.hp,d.hp]).toEqual([414,414,500,500]);expect(a.chill).toBeGreaterThan(2)
  s.player.x=0;step(s,{...blankInput(),nova:true},dt);expect(a.hp).toBe(318);expect(a.chill).toBe(0);expect(b.chill).toBeGreaterThan(0)
})
test('arc locks a stable route, follows moving targets, does not retarget dead locks or hit twice',()=>{
  const s=room('arc'),[a,b,c,d]=s.enemies;s.enemies=[d,c,b,a];b.x=3;c.x=6;d.x=9;s.art.focus=100;use(s)
  expect(s.art.cast!.strokes.map(p=>p.target)).toEqual([a.id,b.id,c.id]);a.z=-8;b.hp=0;ticks(s,16)
  expect(a.hp).toBe(420);expect(c.hp).toBe(500);expect(s.art.cast!.strokes[0].at.z).toBe(-8)
  ticks(s,24);expect(c.hp).toBe(420);expect(d.hp).toBe(500);expect(s.art.focus).toBe(0)
})
test('isolated arc delivers the concentrated strike, respecting shared kill and loot accounting',()=>{
  const s=room('arc'),[a]=s.enemies;s.enemies=[a];a.hp=130;s.art.focus=100;use(s);ticks(s,18)
  expect(s.kills).toBe(1);expect(s.stageKills).toBe(1);expect(s.drops.filter(d=>d.kind==='ember')).toHaveLength(1)
})
test('no energy, no targets, non-fight and zero dt do not spend; charge crosses rooms, casts do not',()=>{
  const s=room();use(s);expect(s.art).toEqual({focus:0,uses:0,cast:null});s.art.focus=100
  step(s,{...blankInput(),ultimate:true},0);expect(s.art.uses).toBe(0);const enemies=s.enemies;s.enemies=[];use(s);expect(s.art.focus).toBe(100)
  s.enemies=enemies;use(s);const age=s.art.cast!.age;s.phase='reward';use(s);expect(s.art.cast!.age).toBe(age)
  s.art.focus=37;s.choices=['fox'];chooseRelic(s,'fox');expect(s.art).toEqual({focus:37,uses:1,cast:null});expect(room().art.focus).toBe(0)
})
