import { expect, test } from 'bun:test'
import { BELL, bellAim, entryTime, type BellLoadout } from './bell'
import { createRun, chooseRelic, step } from './sim'
import { blankInput, type ElementId, type FrameId, type Input, type Shot, type State } from './types'
const dt=1/60
function room(load:BellLoadout='worn',frame:FrameId='bow',kit:ElementId='cinder'){
  const s=createRun('hunt',29,kit,frame,load);s.player.x=s.player.z=0;s.landmark=s.beacon=null
  for(const [i,e] of s.enemies.entries())Object.assign(e,{x:9,z:8+i*.5,stun:90,cooldown:90,hp:500,maxHp:500})
  return s
}
function tick(s:State,n=1,i:Partial<Input>={}){for(let j=0;j<n;j++)step(s,{...blankInput(),...i},dt)}
function projectile(s:State,x:number,z:number,vx:number,vz:number,extra:Partial<Shot>={}){const sh:Shot={id:++s.serial,hostile:false,primary:true,x,z,vx,vz,ttl:1,damage:10,radius:.14,pierce:0,touched:[],...extra};s.shots.push(sh);return sh}
function plant(s:State){projectile(s,0,0,0,0,{hostile:true,primary:false,radius:.4});tick(s,1,{dash:true,mx:1})}
function seed(s:State,x=0,z=0){s.bell.seed={id:++s.serial,x,z,left:BELL.life}}
const fx=(s:State,what:string)=>s.fx.filter(f=>f.bellCue===what)

test('fresh first moth guarantees one bell, independent of the killing blow; no other foe or repeat with either owned loadout',()=>{
  for(const load of ['unseen','stored','worn'] as const){const s=room(load),[h,, ,m]=s.enemies;Object.assign(h,{x:1,z:0,hp:1});tick(s,1,{nova:true});expect(s.bell.floor).toBeNull();Object.assign(m,{x:0,z:4,hp:1});projectile(s,0,3,0,35);tick(s,3);expect(!!s.bell.floor).toBe(load==='unseen');expect(s.kills).toBe(2)
    if(load==='unseen'){const first={...s.bell.floor!};const m2={...m,id:++s.serial,x:5,z:0,hp:1};s.enemies.push(m2);projectile(s,4,0,50,0);tick(s,4);expect(s.bell.floor).toMatchObject({x:first.x,z:first.z});expect(fx(s,'drop')).toHaveLength(1);s.player.z=4;tick(s,18);expect(s.bell).toMatchObject({floor:null,owned:true,worn:true});expect(fx(s,'equip')).toHaveLength(1)} }
})
test('area clear collects a distant bell without pushing a fourth choice or counting it as embers; room change clears old seeds',()=>{
  const s=room('unseen'),m=s.enemies[3];s.enemies=[m];s.wave=s.waves;Object.assign(m,{x:8,z:0,hp:1});projectile(s,7,0,42,0);tick(s,50);expect(s.phase).toBe('reward');expect(s.bell).toMatchObject({owned:true,worn:true,floor:null});expect(s.embers).toBe(1);expect(s.choices).toHaveLength(3);seed(s);chooseRelic(s,s.choices[0]);expect(s.bell.seed).toBeNull();expect(s.bell.worn).toBe(true);expect(s.relics).toHaveLength(1)
})
test('only an actual perfect dodge with equipped bell plants a seed at takeoff, not the landing point; ordinary dodge and stored bell do nothing',()=>{
  for(const load of ['unseen','stored','worn'] as const){const s=room(load);plant(s);expect(s.perfects).toBe(1);expect(s.player.x).toBeGreaterThan(0);if(load==='worn'){expect(s.bell.seed).toMatchObject({x:0,z:0,left:BELL.life});expect(fx(s,'plant')).toHaveLength(1);tick(s);expect(s.bell.seed!.left).toBeLessThan(BELL.life)}else expect(s.bell.seed).toBeNull()}
  const normal=room();tick(normal,1,{dash:true,mx:1});expect(normal.bell.seed).toBeNull()
})
test('fresh trigger supersedes the old seed; pause freezes lifetime, timeout never detonates, terminal states freeze',()=>{
  const s=room();seed(s,7,5);const old=s.bell.seed!.id;plant(s);expect(s.bell.seed!.id).toBeGreaterThan(old);const start=s.bell.seed!.left;step(s,blankInput(),0);expect(s.bell.seed!.left).toBe(start);tick(s,241);expect(s.bell.seed).toBeNull();expect(s.bell.bursts).toBe(0)
  const dead=room();seed(dead);dead.player.hp=1;projectile(dead,0,0,0,0,{hostile:true});tick(dead);expect(dead.phase).toBe('lost');expect(dead.bell.seed).toBeNull();const t=dead.elapsed;tick(dead,60);expect(dead.elapsed).toBe(t)
})
test('after a real dodge, a single auto strike can retrace the seed and burst nearby enemies with all six builds; manual aim still wins',()=>{
  for(const frame of ['bow','wheel'] as const)for(const kit of ['cinder','rime','arc'] as const){const s=room('worn',frame,kit),e=s.enemies[0];Object.assign(e,{x:0,z:2.9});plant(s);tick(s,15);expect(bellAim(s)).toBe(s.bell.seed!);const focus=s.art.focus;tick(s,1,{pressed:true,fire:true});tick(s,16);expect(s.bell.seed).toBeNull();expect(e.hp).toBe(500-BELL.damage);expect(s.bell.bursts).toBe(1);expect(s.art.focus).toBe(focus);expect(s.mastery.procs).toBe(0);expect(fx(s,'burst')).toHaveLength(1);expect(s.player.hp).toBe(100)}
  const s=room();plant(s);tick(s,15);Object.assign(s.enemies[0],{x:0,z:2.9});tick(s,1,{fire:true,aim:{x:10,z:0}});tick(s,12);expect(s.bell.seed).not.toBeNull();expect(s.bell.bursts).toBe(0);s.player.x=10;expect(bellAim(s)).toBeUndefined();s.player.x=0;s.enemies=[];expect(bellAim(s)).toBeUndefined()
})
test('hostile bolts, secondary arrows, return legs, already in-flight shots, Q and E cannot ignite; the outgoing primary does not get consumed',()=>{
  const s=room();s.player.x=-8;const old=projectile(s,-1,0,100,0);seed(s);expect(old.id).toBeLessThan(s.bell.seed!.id);projectile(s,-1,0,100,0,{hostile:true});projectile(s,-1,0,100,0,{primary:false});projectile(s,.2,0,0,0,{wheel:'back',primary:false});tick(s,1,{nova:true,skill:true});expect(s.bell.bursts).toBe(0);const bolt=projectile(s,-1,0,100,0);tick(s);expect(s.bell.bursts).toBe(1);expect(s.shots.includes(bolt)).toBe(true);expect(bolt.pierce).toBe(0);tick(s,8);expect(s.bell.bursts).toBe(1)
})
test('swept order: a nonpiercing shot stops at an enemy BEFORE a seed; a piercing bolt crosses it; blast range counts enemy radius',()=>{
  for(const pierce of [0,1]){const s=room(),[block,near,far]=s.enemies;seed(s);Object.assign(block,{x:-1.6,z:0});Object.assign(near,{x:0,z:BELL.radius+near.radius-.01});Object.assign(far,{x:0,z:BELL.radius+far.radius+.01});projectile(s,-4,0,450,0,{pierce});tick(s);expect(s.bell.bursts).toBe(pierce);expect(block.hp).toBe(490-pierce*48);expect(near.hp).toBe(500-pierce*48);expect(far.hp).toBe(500)}
  const at={x:0,z:0};expect(entryTime(at,at,at,1)).toBe(0);expect(entryTime({x:2,z:2},{x:2,z:2},at,1)).toBe(Infinity)
})
