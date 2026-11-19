import { describe, expect, test } from 'bun:test'
import { createRun, step, chooseRelic, inside, RELICS } from './sim'
import { blankInput, LIMIT, type State } from './types'
const dt=1/60
function pilot(s:State, wieldWheel=false) {
  let mark=0
  for(let tick=0;tick<60*300;tick++) {
    if(s.phase==='won'||s.phase==='lost')break
    if(s.phase==='reward') { chooseRelic(s,s.choices.find(k=>['twin','thread','flint'].includes(k))??s.choices[0]);mark++;continue }
    const p=s.player,a=s.elapsed*.65,r=6.6,tx=Math.sin(a)*r,tz=Math.cos(a)*r;const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz)||1
    step(s,{...blankInput(),mx:dx/d,mz:dz/d,fire:!wieldWheel||tick%76<64,pressed:wieldWheel&&tick%76===0,released:wieldWheel&&tick%76===64,skill:wieldWheel&&tick%53===0,nova:s.enemies.some(e=>Math.hypot(e.x-p.x,e.z-p.z)<4.1),dash:s.warnings.some(w=>w.time<.13&&inside(w,p,.2))},dt)
  }
  return mark
}
describe('逐烬 / encounter rules',()=>{
 test('same run, same inputs, same outcome; other seeds change spawns',()=>{const a=createRun('hunt',74),b=createRun('hunt',74);expect(a).toEqual(b);expect(a.enemies).not.toEqual(createRun('hunt',9).enemies);for(let i=0;i<240;i++){const k={...blankInput(),fire:true,mx:1};step(a,k,dt);step(b,k,dt)}expect(a).toEqual(b)})
 test('movement respects bounds and diagonal normalization; dash has cooldown',()=>{const s=createRun('hunt',1);const p=s.player;step(s,{...blankInput(),mx:1,mz:1},dt);expect(Math.hypot(p.x,p.z-2)).toBeCloseTo(5.65*dt);step(s,{...blankInput(),dash:true,mx:1},dt);expect(p.dashCd).toBeGreaterThan(1);const cd=p.dashCd;step(s,{...blankInput(),dash:true,mx:1},dt);expect(p.dashCd).toBeLessThan(cd);for(let i=0;i<180;i++)step(s,{...blankInput(),mx:1},dt);expect(p.x).toBe(LIMIT)})
 test('interrupt cancels telegraph; perfect dodge refreshes nova',()=>{const s=createRun('hunt',7),p=s.player,e=s.enemies[0];Object.assign(e,{x:0,z:p.z+1,stun:0,wind:.5});const w={id:9999,x:p.x,z:p.z,owner:e.id,shape:'disc' as const,pattern:'slam' as const,radius:2,length:0,dx:1,dz:0,time:.12,total:.7,damage:20,dodged:false};s.warnings=[w];p.novaCd=5;step(s,{...blankInput(),dash:true,mx:1},dt);expect(p.novaCd).toBe(0);expect(s.perfects).toBe(1);step(s,{...blankInput(),nova:true},dt);expect(s.warnings.filter(w=>w.owner===e.id)).toHaveLength(0);expect(p.hp).toBe(100);expect(e.hp).toBeLessThan(e.maxHp)})
 test('perfect dodge charges exactly one larger piercing counterbolt',()=>{const s=createRun('hunt',8),p=s.player;const shot={id:99,hostile:true,x:p.x,z:p.z,vx:0,vz:0,ttl:1,damage:18,radius:.23,pierce:0,touched:[]};s.shots.push(shot);step(s,{...blankInput(),dash:true,mx:1},dt);expect(p.hp).toBe(100);expect(p.riposte).toBe(3);for(let i=0;i<14;i++)step(s,blankInput(),dt);step(s,{...blankInput(),fire:true},dt);const bolt=s.shots.find(b=>b.charged);expect(bolt?.damage).toBe(63);expect(bolt?.pierce).toBe(2);expect(p.riposte).toBe(0);for(let i=0;i<19;i++)step(s,{...blankInput(),fire:true},dt);expect(s.shots.some(b=>!b.hostile&&!b.charged&&b.damage===21)).toBe(true)})
 test('relic selection validates ids, consumes once and starts new room',()=>{const s=createRun('hunt',52);s.phase='reward';s.choices=['twin','root','fox'];chooseRelic(s,'bogus');expect(s.stage).toBe(0);chooseRelic(s,'root');chooseRelic(s,'root');expect(s.stage).toBe(1);expect(s.player.maxHp).toBe(130);expect(s.relics).toEqual(['root']);expect(Object.keys(RELICS)).toHaveLength(10)})
 test('standing still can lose, and a finished run freezes',()=>{const s=createRun('nightmare',1);for(let i=0;i<60*100&&s.phase==='fight';i++)step(s,blankInput(),dt);expect(s.phase).toBe('lost');expect(s.player.hp).toBe(0);const t=s.elapsed;step(s,blankInput(),dt);expect(s.elapsed).toBe(t)})
 test('normal mode is completable by real actions through every room and boss',()=>{for(const seed of [22,71,102]){const s=createRun('hunt',seed);expect(pilot(s)).toBe(2);expect(s.phase).toBe('won');expect(s.kills).toBe(26);expect(s.embers).toBe(s.kills);expect(s.relics).toHaveLength(2);expect(s.elapsed).toBeGreaterThan(30);expect(s.elapsed).toBeLessThan(300)}})
})
test('all three moonwheels can clear the campaign with moving recalls and long-release attacks, without an ultimate',()=>{for(const k of ['cinder','rime','arc'] as const)for(const seed of [22,71,102]){const s=createRun('hunt',seed,k,'wheel');expect(pilot(s,true)).toBe(2);expect([s.phase,s.kills,s.art.uses]).toEqual(['won',26,0])}})
