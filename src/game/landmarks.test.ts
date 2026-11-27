import { expect, test } from 'bun:test'
import { createRun, chooseRelic, step } from './sim'
import { LANDMARKS, landmarkFor, landmarkHits } from './landmarks'
import { paintLandmark, paintDischarge } from './landmarkArt'
import { paintFrontier } from './frontierArt'
import { combatCue } from './sound'
import { blankInput, type State, type Effect } from './types'
import type { FormBrush } from './formMotion'

const dt=1/60
function ticks(s:State,n:number){for(let i=0;i<n;i++)step(s,blankInput(),dt)}
function next(s:State){s.phase='reward';s.choices=['thread'];chooseRelic(s,'thread')}
function still(s:State){for(const e of s.enemies)Object.assign(e,{stun:60,x:9,z:-7,hp:250,maxHp:250})}

test('a real dash brushes the flower; walking, an empty wave or a rejected dash cannot arm it',()=>{
  const s=createRun('hunt',14);still(s);const b=s.landmark!;Object.assign(s.player,{x:b.x,z:b.z,dashCd:1});step(s,{...blankInput(),dash:true,mx:1},dt);expect(b.phase).toBe('ready')
  step(s,{...blankInput(),mx:1},dt);expect(b.phase).toBe('ready');s.player.x=0;s.player.dashCd=0;step(s,{...blankInput(),dash:true,mx:1},dt);ticks(s,12);expect(b.phase).toBe('primed');expect(b.left).toBeGreaterThan(0)
  const empty=createRun();empty.enemies=[];empty.player.x=b.x;step(empty,{...blankInput(),dash:true,mx:1},dt);expect(empty.landmark?.phase).toBe('ready')
})
test('flower waits, cancels a cast and awards one real kill, without self-damage, focus or reactivation',()=>{
  const s=createRun('hunt',23),b=s.landmark!;still(s);const [a,e]=s.enemies;Object.assign(a,{x:b.x,z:b.z,hp:60});Object.assign(e,{x:b.x,z:b.z+2,wind:2});s.warnings.push({id:++s.serial,owner:e.id,x:0,z:0,dx:0,dz:1,shape:'disc',pattern:'slam',damage:22,time:2,total:2,length:0,radius:2,dodged:false});Object.assign(s.player,{x:b.x,z:b.z})
  step(s,{...blankInput(),dash:true,mx:1},dt);ticks(s,20);expect(a.hp).toBe(60);const time=b.left;s.phase='reward';ticks(s,90);expect(b.left).toBe(time);s.phase='fight';ticks(s,20)
  expect(b.phase).toBe('spent');expect([s.kills,e.hp,s.player.hp,s.art.focus,s.mastery.procs]).toEqual([1,178,100,0,0]);expect(s.warnings).toHaveLength(0);expect(s.drops.filter(d=>d.kind==='ember').length+s.embers).toBe(1)
  s.player.x=b.x;s.player.dashCd=0;step(s,{...blankInput(),dash:true,mx:1},dt);ticks(s,60);expect(e.hp).toBe(178)
})
test('prism accepts an actual nova in range, including sun relic, not raw input; its two rays hit at resolution',()=>{
  const s=createRun('hunt',24);next(s);still(s);const m=s.landmark!,dx=Math.sin(m.angle),dz=Math.cos(m.angle);Object.assign(s.player,{x:m.x+5.6,z:m.z});const [a,b,c]=s.enemies
  for(const [e,k] of [[a,6],[b,-6]] as const)Object.assign(e,{x:m.x+k*dx,z:m.z+k*dz});Object.assign(c,{x:m.x+3*dz,z:m.z-3*dx});expect(landmarkHits(m,c)).toBe(false)
  step(s,{...blankInput(),nova:true},dt);expect(m.phase).toBe('ready');s.relics.push('sun');step(s,{...blankInput(),nova:true},dt);expect(m.phase).toBe('ready');s.player.novaCd=0;step(s,{...blankInput(),nova:true},dt);expect(m.phase).toBe('primed')
  const before=[a.hp,b.hp,c.hp];ticks(s,32);expect([a.hp,b.hp,c.hp]).toEqual([before[0]-86,before[1]-86,before[2]]);expect(s.fx.filter(f=>f.frontierCue==='prism')).toHaveLength(1);expect(m.phase).toBe('spent')
})
test('a new wave recharges the device; a new region replaces it, the court has none',()=>{
  const s=createRun(),old=s.landmark!;old.phase='spent';s.enemies=[];s.between=.005;step(s,blankInput(),dt);expect([s.wave,s.landmark?.kind,s.landmark?.phase]).toEqual([2,'bloom','ready']);expect(old).not.toBe(s.landmark)
  next(s);expect(s.landmark?.kind).toBe('prism');next(s);expect(s.landmark).toBeNull();expect(s.enemies.map(e=>e.kind)).toEqual(['stag'])
})
test('all four frontier scores have distinct finite and bounded marks, dedicated audio and no simulation writes',()=>{
  const marks:unknown[][]=[],brush:FormBrush={shard:(...p)=>marks.push(['shard',...p]),ring:(...p)=>marks.push(['ring',...p]),glow:(...p)=>marks.push(['glow',...p]),mesh:(...p)=>marks.push(['mesh',...p])},signatures=new Set<string>()
  for(const k of ['pollen','lattice','bloom','prism'] as const){const f:Effect={x:1,z:2,kind:'blast',frontierCue:k,id:2,age:.24,life:.6,size:k==='bloom'||k==='prism'?LANDMARKS[k].reach:4.7};const orig=JSON.stringify(f)
    for(const motion of [true,false]){marks.length=0;if(k==='bloom'||k==='prism')paintDischarge(brush,f,motion);else paintFrontier(brush,f,motion);expect(marks.length).toBeGreaterThan(7);expect(marks.length).toBeLessThan(48);expect(marks.flat().every(v=>typeof v!=='number'||Number.isFinite(v))).toBe(true)}
    signatures.add(JSON.stringify(marks));expect(combatCue(f,'arc')).toBe(k);expect(JSON.stringify(f)).toBe(orig)
  }
  expect(signatures.size).toBe(4);for(const i of [0,1]){const m=landmarkFor(i)!;for(const phase of ['ready','primed','spent'] as const){m.phase=phase;const before=JSON.stringify(m);marks.length=0;paintLandmark(brush,m,1,false);expect(marks.length).toBeGreaterThan(0);expect(JSON.stringify(m)).toBe(before)}}
})

test('a resolving enemy cast can be baited onto its local landmark; the player can leave before impact',()=>{
  for(const kind of ['moth','weaver'] as const){
    const s=createRun('hunt',71);if(kind==='weaver')next(s);const m=s.landmark!,e=s.enemies.find(e=>e.kind===kind)!;s.enemies=[e]
    Object.assign(e,{x:m.x-3.6,z:m.z,cooldown:0,stun:0,hp:250,maxHp:250});Object.assign(s.player,{x:m.x,z:m.z,invul:0});ticks(s,1)
    expect(m.phase).toBe('ready');expect(s.warnings).toHaveLength(1);Object.assign(s.player,{x:10,z:10});ticks(s,69)
    expect([m.phase,m.source,s.player.hp]).toEqual(['primed','enemy',s.player.maxHp]);ticks(s,40);expect(m.phase).toBe('spent');expect(s.fx.filter(f=>f.frontierCue===m.kind)).toHaveLength(1)
  }
})
test('the quiet center, diagonal gaps and an interrupted cast never spend a ready device',()=>{
  for(const kind of ['moth','weaver'] as const){for(const interrupt of [false,true]){
    const s=createRun('hunt',71);if(kind==='weaver')next(s);const m=s.landmark!,e=s.enemies.find(e=>e.kind===kind)!;s.enemies=[e]
    Object.assign(e,{x:m.x-(interrupt?3:1),z:m.z,cooldown:0,stun:0});Object.assign(s.player,{x:m.x+1.4,z:m.z+1.4});ticks(s,1);expect(s.warnings).toHaveLength(1)
    if(interrupt){e.hp=1;const a=s.warnings[0];s.shots.push({id:++s.serial,x:e.x,z:e.z,vx:0,vz:0,damage:3,ttl:1,radius:.2,touched:[],primary:true,hostile:false,pierce:0});ticks(s,1);expect(s.warnings.some(w=>w.id===a.id)).toBe(false)}
    ticks(s,80);expect([m.phase,m.source]).toEqual(['ready',null])
  }}
})
