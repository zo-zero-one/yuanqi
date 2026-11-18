import { describe, expect, test } from 'bun:test'
import { ARMAMENTS, ELEMENTS, asElement, chillSpeed } from './arsenal'
import { createRun, step } from './sim'
import { blankInput, type ElementId, type Entity, type State } from './types'
const dt=1/60
function fixture(element:ElementId) {
  const s=createRun('hunt',41,element);s.player.x=0;s.player.z=0
  for(const [i,e] of s.enemies.entries())Object.assign(e,{x:[0,2,6,10][i],z:2,hp:500,maxHp:500,stun:100})
  return s
}
function bolt(s:State,e:Entity,primary=true){s.shots.push({id:++s.serial,x:e.x,z:e.z,vx:0,vz:0,hostile:false,ttl:1,damage:1,radius:.1,pierce:0,touched:[],primary});step(s,blankInput(),dt)}
describe('三相猎装 / actions and reactions',()=>{
  test('default and invalid saved loadouts use cinder; each has a distinct cadence',()=>{expect(asElement('obsolete')).toBe('cinder');expect(createRun('hunt',1).element).toBe('cinder');expect(new Set(ELEMENTS.map(k=>ARMAMENTS[k].interval)).size).toBe(3)})
  test('three primary hits detonate on the third target hit, never on side bolts or by secondary damage',()=>{const s=fixture('cinder'),[a,b,c]=s.enemies;bolt(s,a);bolt(s,a,false);bolt(s,b);bolt(s,a);expect(a.heat).toBe(2);expect(b.heat).toBe(1);const before=b.hp;bolt(s,a);expect(a.heat).toBe(0);expect(b.hp).toBe(before-33);expect(b.heat).toBe(1);expect(c.hp).toBe(500);expect(s.mastery.procs).toBe(1);expect(s.fx.filter(f=>f.cue==='ignition')).toHaveLength(1)})
  test('rime mark slows normal enemies, is weaker on the boss, and shatters once only inside nova',()=>{const s=fixture('rime'),[a,b,c]=s.enemies;bolt(s,c);bolt(s,a);bolt(s,b,false);expect(chillSpeed(a)).toBe(.55);expect(chillSpeed({...a,kind:'stag'})).toBe(.82);expect(b.chill).toBe(0);const hp=a.hp;step(s,{...blankInput(),nova:true},dt);expect(a.hp).toBe(hp-54-42);expect(a.chill).toBe(0);expect(c.chill).toBeGreaterThan(0);expect(s.mastery.procs).toBe(1);for(let i=0;i<160;i++)step(s,blankInput(),dt);expect(chillSpeed(c)).toBe(1)})
  test('an accepted dash primes arc; no side bolt consumes the charge; chain visits two distinct neighbors',()=>{const s=fixture('arc'),[a,b,c,d]=s.enemies;step(s,{...blankInput(),dash:true,mx:1},dt);bolt(s,a,false);expect(s.arcReady).toBeGreaterThan(0);bolt(s,a);expect(s.arcReady).toBe(0);expect(b.hp).toBe(468);expect(c.hp).toBe(477);expect(d.hp).toBe(500);expect(s.mastery.procs).toBe(1);expect(s.fx.filter(f=>f.cue==='chain'&&f.to)).toHaveLength(2);bolt(s,a);expect(s.mastery.procs).toBe(1)})
  test('an isolated arc target receives the discharge; expired charges do not trigger',()=>{const s=fixture('arc'),a=s.enemies[0];s.enemies=[a];s.arcReady=.5;bolt(s,a);expect(a.hp).toBe(478);s.arcReady=.001;bolt(s,a);expect(a.hp).toBe(477);expect(s.mastery.procs).toBe(1)})
  test('side bolts stay secondary; flint, thread and riposte compose for every kit',()=>{for(const k of ELEMENTS){const s=fixture(k);s.relics=['flint','thread','twin'];s.player.riposte=3;step(s,{...blankInput(),aim:{x:0,z:-5},fire:true},dt);const [main,...side]=s.shots;expect(main.damage).toBe(ARMAMENTS[k].damage*1.25*3);expect(main.pierce).toBe(3);expect(main.primary).toBe(true);expect(side).toHaveLength(2);expect(side.some(b=>b.primary||b.charged)).toBe(false);expect(s.player.cd).toBeCloseTo(ARMAMENTS[k].interval*.7)}})
})
