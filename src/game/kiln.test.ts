import { expect, test } from 'bun:test'
import { createRun, step, chooseRelic } from './sim'
import { KILN as K, kilnEdge, kilnPath } from './kiln'
import { blankInput, type Input, type State } from './types'

const dt=1/60, zero={x:0,z:0}
function trial(){
  const s=createRun('hunt',32,'cinder','wheel','unseen','unseen',undefined,'starRain','moonKiln');Object.assign(s.player,zero)
  s.enemies.forEach((e,i)=>Object.assign(e,{x:[6,7,8.8,9][i],z:[0,1,0,8][i],hp:200,maxHp:200,stun:99,radius:.3}));return s
}
const tk=(s:State,n=1,i:Partial<Input>={})=>{for(let j=0;j<n;j++)step(s,{...blankInput(),...i},dt)}
const q=(s:State)=>tk(s,1,{skill:true}), hp=(s:State)=>s.enemies.map(e=>e.hp), cues=(s:State,k:string)=>s.fx.filter(f=>f.kilnCue===k)

test('an unoccupied furnace targets the closest live enemy, clamps range and does not consume empty casts or ordinary flying blades',()=>{
  const s=trial(),blade={id:99,x:0,z:-2,vx:0,vz:-18,ttl:1,damage:16,radius:.31,touched:[],hostile:false,primary:true,wheel:'out' as const,pierce:2};s.shots.push(blade)
  for(const e of s.enemies)e.x+=2;q(s);expect(s.technique.kiln).toMatchObject({x:6,z:0,seals:0,beats:0});expect(blade.wheel).toBe('out');expect(s.technique.skillCd).toBe(K.cd);expect(cues(s,'kilnPlant')).toHaveLength(1)
  s.enemies[0].x=-9;tk(s,2);expect(s.technique.kiln?.x).toBe(6)
  const empty=trial();empty.enemies=[];empty.player.riposte=2;q(empty);expect(empty.technique.skillCd).toBe(0);expect(empty.player.riposte).toBeGreaterThan(0);expect(empty.technique.kiln).toBeUndefined()
})
test('annular beats leave the core hollow, each mark counts hits not bodies, charged close refreshes only nova',()=>{
  const s=trial();q(s);s.player.novaCd=6;s.player.dashCd=5;tk(s,31);expect(hp(s)).toEqual([200,200,200,200]);tk(s);expect(hp(s)).toEqual([200,188,188,200]);expect(s.technique.kiln?.seals).toBe(1)
  tk(s,36);expect(hp(s)).toEqual([200,176,176,200]);expect(s.technique.kiln?.seals).toBe(2);tk(s,57);expect(hp(s)).toEqual([152,128,176,200]);expect(s.kilnBook).toEqual({doubleCut:false,fullSeal:true});expect(s.player.novaCd).toBe(0);expect(s.player.dashCd).toBeGreaterThan(0);expect(cues(s,'kilnDraw')).toHaveLength(0);expect(s.technique.kiln).toBeUndefined()
  s.technique.skillCd=0;s.player.novaCd=6;q(s);tk(s,125);expect(s.player.novaCd).toBeGreaterThan(3)
})
test('post-movement recall freezes a finite capsule and widens only on earned seals; double cut pays dash once',()=>{
  const s=trial();q(s);tk(s,68);s.player.z=3;s.player.dashCd=5;s.player.novaCd=6
  const [a,b,c,d]=s.enemies;Object.assign(b,{x:3,z:1.5});Object.assign(c,{x:1,z:-2});Object.assign(d,{x:8,z:-1});tk(s,1,{skill:true,mx:1});expect(cues(s,'kilnDraw')[0]).toMatchObject({x:6,z:0,size:1.05,value:2,to:{x:s.player.x,z:3}});expect(a.hp).toBe(164);expect(b.hp).toBe(140);expect(c.hp).toBe(176);expect(d.hp).toBe(200);expect(s.player.dashCd).toBe(0);expect(s.player.novaCd).toBeGreaterThan(0);expect(s.kilnBook?.doubleCut).toBe(true)
  tk(s,100);expect(cues(s,'kilnClose')).toHaveLength(0);s.technique.skillCd=0;q(s);s.player.dashCd=5;tk(s,12);a.x=b.x;a.z=b.z;const hpBefore=[a.hp,b.hp];q(s);expect([a.hp,b.hp]).toEqual(hpBefore.map(n=>n-K.drawDamage));expect(s.player.dashCd).toBeGreaterThan(4)
})
test('grazing circles: both annular edges, capsule body and endcaps including a zero-length return',()=>{
  for(const [x,hit] of [[.8,true],[.799,false],[3.3,true],[3.301,false]] as const)expect(kilnEdge(zero,{x,z:0},.3)).toBe(hit)
  for(const [x,z,hit] of [[2,.85,true],[2,.851,false],[4.85,0,true],[4.851,0,false],[-.85,0,true],[-.851,0,false]] as const)expect(kilnPath(zero,{x:4,z:0},{x,z},K.width,.3)).toBe(hit)
  expect(kilnPath(zero,zero,{x:.85,z:0},K.width,.3)).toBe(true);expect(kilnPath(zero,zero,{x:.851,z:0},K.width,.3)).toBe(false)
})
test('early Q neither recasts nor resets the timer; recall wins exactly at a beat or close and preserves a counter',()=>{
  for(const due of [K.first,K.second,K.end]){const s=trial();q(s);q(s);expect(s.technique.kiln?.age).toBeCloseTo(2*dt);tk(s,Math.round(due/dt)-3);const before=hp(s);s.player.riposte=2;q(s);expect(s.technique.kiln).toBeUndefined();expect(s.fx.some(f=>f.formCue==='reversal')).toBe(false);expect(s.player.riposte).toBeGreaterThan(1.9);expect(cues(s,'kilnDraw')).toHaveLength(1);expect(cues(s,'kilnClose')).toHaveLength(0);expect(hp(s)[0]).toBe(before[0]-K.drawDamage);expect(hp(s)[2]).toBe(before[2]);expect(s.technique.skillCd).toBeCloseTo(5-due+dt)}
})
test('first-Q counter can clear the field without planting or aim at the next survivor; wheel defaults stay inert',()=>{
  for(const survive of [false,true]){const s=trial();const first=s.enemies[0],far=s.enemies[1];Object.assign(first,{x:1,hp:20});if(!survive)s.enemies=[first];s.player.riposte=2;s.technique.skillCd=4;q(s);expect(s.player.riposte).toBe(0);expect(cues(s,'kilnPlant')).toHaveLength(+survive);if(survive)expect(s.technique.kiln?.z).toBeCloseTo(6*far.z/Math.hypot(far.x,far.z))}
  for(const frame of ['bow','wheel'] as const){const s=createRun('hunt',32,'arc',frame,'unseen','unseen',undefined,'reversePlume',frame==='wheel'?'recall':'moonKiln');q(s);expect('kilnBook' in s).toBe(false);expect('wheelSkill' in s).toBe(false);expect(s.technique.kiln).toBeUndefined();expect(s.fx.some(f=>frame==='wheel'?f.formCue==='recall':f.plumeCue==='pin')).toBe(true)}
})
test('empty finishes do not award or proc element/charm/art; counter-independent technique kills still use real drops',()=>{
  for(const draw of [true,false]){const s=trial();q(s);for(const e of s.enemies)Object.assign(e,{x:-10,z:-8});s.shuttle.worn=true;s.bell.worn=true;s.player.dashCd=5;s.player.novaCd=6;tk(s,70);expect(s.technique.kiln?.seals).toBe(0);if(draw)q(s);else tk(s,55);expect(s.kilnBook).toEqual({doubleCut:false,fullSeal:false});expect(cues(s,'kilnStrike')).toHaveLength(0);expect(hp(s)).toEqual([200,200,200,200]);expect(s.mastery.procs+s.art.focus+s.kit.procs+s.bell.bursts).toBe(0);expect(s.player.novaCd*s.player.dashCd).toBeGreaterThan(0)}
  const s=trial();s.enemies[0].hp=36;s.enemies[0].kind='moth';q(s);tk(s,12);q(s);expect(s.kills).toBe(1);expect(s.bell.floor).not.toBeNull();expect(s.drops.filter(d=>d.kind==='ember')).toHaveLength(1);expect(s.fx.filter(f=>f.contact?.kiln)).toHaveLength(1);expect(s.art.focus+s.mastery.procs).toBe(0)
})
test('kills, wave transitions, death and retries remove the furnace, but only a new run resets the book',()=>{
  const s=trial();q(s);const age=s.technique.kiln!.age;step(s,{...blankInput(),skill:true},0);expect(s.technique.kiln!.age).toBe(age);s.kilnBook!.doubleCut=true;s.enemies=[];tk(s);expect(s.technique.kiln).toBeUndefined();tk(s,70);expect(s.wave).toBe(2);s.enemies=[];tk(s,40);expect(s.phase).toBe('reward');chooseRelic(s,s.choices[0],'vault',true);expect(s.kilnBook?.doubleCut).toBe(true);q(s);expect(s.technique.kiln).toBeDefined();s.player.invul=0;s.shots.push({id:++s.serial,x:s.player.x,z:s.player.z,vx:0,vz:0,ttl:1,damage:999,radius:.5,touched:[],hostile:true,pierce:0});tk(s);expect(s.phase).toBe('lost');expect(s.technique.kiln).toBeUndefined();expect(trial().kilnBook).toEqual({doubleCut:false,fullSeal:false})
})
