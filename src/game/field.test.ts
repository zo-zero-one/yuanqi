import { describe, expect, test } from 'bun:test'
import { blankInput, type State } from './types'
import { createRun, chooseRelic, step } from './sim'
import { FIELD, turnGuard } from './field'
import { ELEMENTS, ARMAMENTS } from './arsenal'
const dt=1/60
function ticks(s:State,n:number){for(let i=0;i<n;i++)step(s,blankInput(),dt)}
function reward(s:State){s.phase='reward';s.choices=['twin'];chooseRelic(s,'twin')}
function duel(){const s=createRun('hunt',27);reward(s);const e=s.enemies.find(m=>m.elite)!;s.enemies=[e];Object.assign(e,{x:0,z:0,hp:1000,maxHp:1000,guardAngle:0,stun:90});Object.assign(s.player,{x:0,z:2});return {s,e}}
function arrow(s:State,front:boolean,charged=false){s.shots.push({id:++s.serial,x:0,z:front?.96:-.96,vx:0,vz:front?-16:16,damage:25,ttl:1,radius:.14,touched:[],primary:true,charged,hostile:false,pierce:2});step(s,blankInput(),dt)}
describe('战场互动 / real fixed-step encounters',()=>{
  test('two seconds on the active pad earns one heal and a temporary cadence buff; partial progress decays outside',()=>{
    const s=createRun('hunt',12);const b=s.beacon!;for(const e of s.enemies)e.stun=100
    Object.assign(s.player,{hp:51,x:b.x,z:b.z});ticks(s,60);expect(b.progress).toBeCloseTo(.5)
    s.player.x+=4;ticks(s,60);expect(b.progress).toBeCloseTo(.34);s.player.x=b.x;ticks(s,79);expect(b.lit).toBe(false);ticks(s,1)
    expect(b.lit).toBe(true);expect(s.player.hp).toBe(69);expect(s.mastery.beacons).toBe(1);expect(s.surge).toBe(FIELD.surge)
    step(s,{...blankInput(),fire:true},dt);expect(s.player.cd).toBeCloseTo(ARMAMENTS.cinder.interval*FIELD.cadence);ticks(s,365);expect(s.surge).toBe(0);expect(s.player.hp).toBe(69);expect(s.mastery.beacons).toBe(1)
  })
  test('no charge while in menus or between waves; no lamp in the court; recovery never exceeds max HP',()=>{
    const s=createRun();let b=s.beacon!;Object.assign(s.player,{x:b.x,z:b.z});s.phase='reward';ticks(s,140);expect(b.progress).toBe(0);s.phase='fight';s.enemies=[];s.between=5;ticks(s,120);expect(b.progress).toBe(0)
    reward(s);b=s.beacon!;expect(b.x).toBeGreaterThan(0);for(const e of s.enemies)e.stun=100;Object.assign(s.player,{hp:s.player.maxHp-2,x:b.x,z:b.z});ticks(s,120);expect(s.player.hp).toBe(s.player.maxHp);expect(s.mastery.beacons).toBe(1);reward(s);expect(s.surge).toBe(0);expect(s.beacon).toBeNull();expect(s.mastery.beacons).toBe(1)
  })
  test('one shield brute in shrine opener: front chips and stops penetration; flank bypasses and primes fire',()=>{
    const s0=createRun();expect(s0.enemies.some(e=>e.elite)).toBe(false);reward(s0);expect(s0.enemies.filter(e=>e.elite).map(e=>e.kind)).toEqual(['brute']);const {s,e}=duel()
    arrow(s,true);expect(e.hp).toBe(995);expect(e.heat).toBe(0);expect(s.shots).toHaveLength(0);expect(s.fx.some(f=>f.cue==='parry')).toBe(true);arrow(s,false);expect(e.hp).toBe(970);expect(e.heat).toBe(1)
  })
  test('a counterbolt or nova breaks the shield, cancels its windup, and repeated hits do not extend the window',()=>{
    const {s,e}=duel();e.wind=1;s.warnings.push({id:999,owner:e.id,x:0,z:0,radius:3.45,shape:'disc',pattern:'slam',dx:0,dz:1,length:0,total:1,time:1,damage:24,dodged:false});arrow(s,true,true)
    expect(e.hp).toBe(975);expect(e.guard).toBe(4);expect(s.warnings).toHaveLength(0);expect(s.mastery.breaks).toBe(1);step(s,{...blankInput(),nova:true},dt);expect(s.mastery.breaks).toBe(1);ticks(s,245);expect(e.guard).toBe(0);s.player.novaCd=0;step(s,{...blankInput(),nova:true},dt);expect(s.mastery.breaks).toBe(2)
  })
  test('shield rotates slowly via the shortest arc and locks while telegraphing',()=>{const {s,e}=duel();e.stun=0;e.guardAngle=Math.PI-.04;Object.assign(s.player,{x:-.4,z:-4});turnGuard(e,s,.05);expect(e.guardAngle).toBeGreaterThan(Math.PI-.04);expect(e.guardAngle).toBeLessThanOrEqual(Math.PI-.04+FIELD.guardRate*.05);e.wind=1;const a=e.guardAngle;turnGuard(e,s,.05);expect(e.guardAngle).toBe(a)})
  test('every loadout can finish two rooms and the boss without activating any beacon',()=>{
    for(const element of ELEMENTS)for(const seed of [22,71,102]){const s=createRun('hunt',seed,element);let picks=0
      for(let tick=0;tick<60*180;tick++){
        if(s.phase==='won'||s.phase==='lost')break
        if(s.phase==='reward'){chooseRelic(s,s.choices.find(k=>['twin','thread','flint'].includes(k))??s.choices[0]);picks++;continue}
        const a=s.elapsed*.65,p=s.player,dx=7.6*Math.sin(a)-p.x,dz=7.6*Math.cos(a)-p.z,d=Math.hypot(dx,dz)||1
        step(s,{...blankInput(),mx:dx/d,mz:dz/d,fire:true,nova:s.enemies.some(e=>Math.hypot(e.x-p.x,e.z-p.z)<4.1)},dt)
      }
      expect([s.phase,picks,s.kills,s.mastery.beacons]).toEqual(['won',2,26,0])
    }
  })
})
