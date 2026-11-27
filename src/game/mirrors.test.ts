import {expect,test} from 'bun:test'
import {chooseRelic,createRun,inside,step} from './sim'
import {blankInput,type State,type Warning,type Mode} from './types'
import {territoryStats} from './enemyStats'
import {MIRROR,cutsGap,throat,touchesRail} from './mirrors'
import type {RouteId} from './routes'
import {newSpoils, wearSpoil} from './spoils'
import {FORM_RULES} from './forms'
const dt=1/60
function room(order=true,mode:Mode='hunt',route:RouteId='vault') {
  const s=createRun(mode,2003);s.phase='reward';s.choices=['flint'];chooseRelic(s,'flint',route,order);return s
}
function last(order=true,mode:Mode='hunt') {
  const s=room(order,mode);while(s.wave<3){s.enemies=[];s.between=.001;step(s,blankInput(),dt)}return s
}
function rail(s:State,x:number,time=.001,cast=87):Warning {
  return {id:++s.serial,x,z:-2,dx:0,dz:1,length:8,radius:.94,owner:s.mirror!.lord,time,total:1.18,shape:'lane',pattern:'press',damage:territoryStats.orrery.press,dodged:false,cast}
}
function foe(s:State,id:number){return s.enemies.find(e=>e.id===id)!}
test('only contracting vault changes the third wave; unchanged seeds and ordinary opening waves on all modes',()=>{
  for(const mode of ['hunt','nightmare'] as const){for(const r of ['classic','nest'] as const)expect(room(true,mode,r)).toEqual(room(false,mode,r));const n=room(false,mode),c=room(true,mode);expect(n.enemies).toEqual(c.enemies);expect(n.seed).toBe(c.seed);for(const s of [n,c]){s.enemies=[];s.between=.001;step(s,blankInput(),dt)}expect(c.enemies).toEqual(n.enemies);expect(c.mirror).toBeNull();const l=last(true,mode),o=last(false,mode);expect(l.stageTotal).toBe(12);expect(o.stageTotal).toBe(11);expect(l.enemies.map(e=>e.kind)).toEqual(['orrery','cantor','cantor']);expect(l.enemies[0].maxHp).toBe(o.enemies[0].maxHp);expect(o.mirror).toBeNull()}
})
test('disc against oriented finite rail: ends, corners, inside edges and low-health walkable middle',()=>{
  const r={x:-2.5,z:-2,dx:0,dz:1,length:10,radius:1.16};for(const [x,z,hit] of [[-2.5,8.7,true],[-2.5,8.71,false],[-.64,3,true],[-.63,3,false],[-.8,8.55,false],[0,3,false]] as const)expect(touchesRail(r,{x,z},MIRROR.radius)).toBe(hit)
  const a=.73,rot=(x:number,z:number)=>({x:x*Math.cos(a)+z*Math.sin(a),z:z*Math.cos(a)-x*Math.sin(a)});expect(touchesRail({...r,...rot(r.x,r.z),dx:Math.sin(a),dz:Math.cos(a)},rot(0,3),.7)).toBe(false)
  expect(cutsGap(r,{x:2.5,z:-2},{x:0,z:3},2)).toBe(true);expect(cutsGap(r,{x:2.5,z:-2},{x:7,z:3},2)).toBe(false)
})
test('manual pulse takes precedence on its own post; a different rail may stagger once, and red still hurts',()=>{
  for(const manual of [true,false]){const s=last(),f=s.mirror!,[a,b]=f.posts;s.player.x=a.x;s.player.z=a.z;s.player.invul=0;s.warnings=[rail(s,a.x),rail(s,b.x)];step(s,{...blankInput(),nova:manual},dt);expect(f.posts.map(p=>p.broken)).toEqual([manual?'nova':'press','press']);expect(s.player.maxHp-s.player.hp).toBe(30);expect(foe(s,f.lord).stun).toBeGreaterThan(.85);expect(s.fx.filter(e=>e.mirrorCue==='offAxis')).toHaveLength(1);expect(new Set(s.fx.filter(e=>e.mirrorCue).map(e=>e.id)).size).toBe(3);expect(s.kills).toBe(0);expect(s.art.focus).toBe(0);const old=f.until;s.warnings=[rail(s,b.x)];step(s,blankInput(),dt);expect(f.until).toBe(old)}
})
test('pending, cancelled or dead-owner rails never break a mirror, pause never advances a warning',()=>{
  const s=last(),f=s.mirror!,p=f.posts[0],l=foe(s,f.lord);s.warnings=[rail(s,p.x,.75)];const freeze=JSON.stringify(s);step(s,blankInput(),0);expect(JSON.stringify(s)).toBe(freeze);step(s,blankInput(),dt);expect(p.broken).toBeNull();Object.assign(s.player,{x:l.x,z:l.z});step(s,{...blankInput(),nova:true},dt);expect(s.warnings).toHaveLength(0);expect(p.broken).toBeNull();s.warnings=[rail(s,p.x)];l.hp=0;step(s,blankInput(),dt);expect(p.broken).toBeNull()
})
test('guard commits one flank instead of foot mark; breaking the mirror leaves the lock, next cast returns to feet',()=>{
  const s=last(),f=s.mirror!,p=f.posts[0],g=foe(s,p.guard);Object.assign(s.player,{x:p.x+.3,z:p.z});Object.assign(g,{stun:0,cooldown:0});step(s,blankInput(),dt);const w=s.warnings.find(w=>w.owner===g.id)!;expect(w.sealSide).toBe(-1);expect([w.x,w.z,w.radius]).toEqual([throat(p).x,throat(p).z,MIRROR.seal]);expect(s.warnings.filter(w=>w.owner===g.id)).toHaveLength(1)
  const b=f.posts[1],right=foe(s,b.guard);Object.assign(s.player,{x:b.x,z:b.z});Object.assign(right,{stun:0,cooldown:0});step(s,blankInput(),dt);expect(s.warnings.filter(w=>w.sealSide)).toHaveLength(1)
  Object.assign(s.player,{x:p.x,z:p.z});step(s,{...blankInput(),nova:true},dt);expect(p.broken).toBe('nova');expect(s.warnings.includes(w)).toBe(true);Object.assign(s.player,throat(p),{invul:0});w.time=.001;step(s,blankInput(),dt);expect(s.player.maxHp-s.player.hp).toBe(18);Object.assign(g,{wind:0,stun:0,cooldown:0});step(s,blankInput(),dt);const foot=s.warnings.find(m=>m.owner===g.id)!;expect(foot.sealSide).toBeUndefined();expect([foot.x,foot.z]).toEqual([s.player.x,s.player.z]);expect(foot.radius).toBe(1.65)
})
test('boss death stops new contracts, both guards count; no extra drops, no need to break either mirror',()=>{
  const s=last(),f=s.mirror!,l=foe(s,f.lord),g=foe(s,f.posts[1].guard);Object.assign(s.player,{x:l.x,z:l.z});l.hp=1;step(s,{...blankInput(),nova:true},dt);expect(s.kit.serial).toBe(1);expect(s.phase).toBe('fight');expect(s.drops.filter(d=>d.kind==='ember')).toHaveLength(1);Object.assign(s.player,{x:g.x,z:g.z,novaCd:0});Object.assign(g,{hp:1,cooldown:0,stun:0});step(s,{...blankInput(),nova:true},dt);expect(s.kills).toBe(2);expect(s.drops.filter(d=>d.kind==='ember')).toHaveLength(1);expect(f.posts.every(p=>!p.broken)).toBe(true);const other=s.enemies[0];Object.assign(s.player,{x:other.x,z:other.z,novaCd:0});other.hp=1;step(s,{...blankInput(),nova:true},dt);for(let i=0;i<40;i++)step(s,blankInput(),dt);expect([s.phase,s.embers,s.kit.serial,s.mirror,s.mirrorOrder]).toEqual(['reward',2,1,null,false]);chooseRelic(s,s.choices[0]);expect(s.enemies[0].kind).toBe('stag');expect(s.fx.some(f=>f.mirrorCue)).toBe(false)
})
test('empty trophy slot at departure: both weapons can finish the commission on hunt and nightmare without adding rewards',()=>{
  for(const mode of ['hunt','nightmare'] as const)for(const frame of ['bow','wheel'] as const){const s=createRun(mode,102,'cinder',frame);let claims=0,seen=false;for(let n=0;n<18000&&s.phase!=='won'&&s.phase!=='lost';n++){
    if(s.phase==='reward'){chooseRelic(s,s.stage===0?s.choices.find(k=>['twin','flint','thread'].includes(k))??s.choices[0]:'mirrorstep','vault',true);claims++;continue}
    const p=s.player,t=s.elapsed*.65,x=Math.sin(t)*6.6-p.x,z=Math.cos(t)*6.6-p.z,d=Math.hypot(x,z)||1;if(s.mirror&&s.kit.serial===0){seen=true;expect(s.kit.active).toBeNull()}
    step(s,{...blankInput(),mx:x/d,mz:z/d,fire:n%78<64,released:n%78===64,nova:s.enemies.some(e=>Math.hypot(e.x-p.x,e.z-p.z)<4.1),skill:n%49===0,dash:s.warnings.some(w=>w.time<.13&&inside(w,p,.2))},dt)
  }expect([mode,frame,s.phase,seen,claims,s.kills,s.kit.serial]).toEqual([mode,frame,'won',true,2,22,1])}
})

test('a borrowed window lasts through a full release; armed lens needs live guard contact, not a mirror fracture',()=>{
  for(const gap of [4.45,4.55]){const s=last(),f=s.mirror!,right=f.posts[1],g=foe(s,right.guard),other=foe(s,f.posts[0].guard),p=s.player,l=foe(s,f.lord)
    s.kit=newSpoils({owned:['lens'],active:null,clears:{nest:0,vault:1}});const charm=s.bell.worn;expect(wearSpoil(s,'lens')).toBe(true);expect(s.bell.worn).toBe(charm)
    Object.assign(g,{x:2.8,z:4,hp:490,maxHp:490,stun:10});Object.assign(other,{x:2.8+gap,z:4,hp:490,maxHp:490,stun:10});Object.assign(p,{x:2.8,z:8});s.warnings=[rail(s,right.x)];step(s,blankInput(),dt);expect(right.broken).toBe('press');expect(s.kit.procs).toBe(0)
    const hp=other.hp;for(let n=0;n<Math.ceil(FORM_RULES.charge/dt)+2;n++)step(s,{...blankInput(),aim:g,fire:true},dt);expect(s.technique.held).toBe(FORM_RULES.charge);expect(s.kit.procs).toBe(0);expect(l.stun).toBeGreaterThan(.4)
    step(s,{...blankInput(),aim:g,released:true},dt);for(let n=0;n<11;n++)step(s,blankInput(),dt);expect(s.fx.some(e=>e.formCue==='release')).toBe(true);expect(s.kit.procs).toBe(gap<4.5?1:0);expect(hp-other.hp).toBe(gap<4.5?24:0);expect(l.stun).toBeGreaterThan(0)
  }
})
test('failure clears the contract and freezing cannot replay mirror events; third victory still pays only three extra embers',()=>{
 const s=last(),f=s.mirror!;s.player.hp=1;s.player.invul=0;s.warnings=[rail(s,s.player.x)];step(s,blankInput(),dt);expect([s.phase,s.mirror,s.mirrorOrder,s.kit.serial]).toEqual(['lost',null,false,0]);expect(s.fx.some(e=>e.mirrorCue)).toBe(false);expect(f.posts.every(v=>!v.broken)).toBe(true);const end=JSON.stringify(s);step(s,{...blankInput(),nova:true},dt);expect(JSON.stringify(s)).toBe(end)
 for(const order of [false,true]){const r=last(order);r.kit=newSpoils({owned:['lens','facetguard'],active:'facetguard',clears:{nest:0,vault:2}});for(const e of [...r.enemies]){if(e.hp<=0)continue;Object.assign(e,{hp:1});Object.assign(r.player,{x:e.x,z:e.z,novaCd:0});step(r,{...blankInput(),nova:true},dt)}for(let n=0;n<48;n++)step(r,blankInput(),dt);expect([r.embers,r.kit.serial,r.kit.clears.vault,r.kit.award?.newlyGranted,r.kit.active]).toEqual([5,1,3,null,'facetguard'])}
})
