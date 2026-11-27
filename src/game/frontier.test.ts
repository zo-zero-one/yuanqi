import { expect, test } from 'bun:test'
import { createRun, chooseRelic, inside, step } from './sim'
import { blankInput, type Mode, type State } from './types'
import { BROODS } from './frontier'
import { sculpt } from './art'

const dt=1/60
function tick(s:State,n:number){for(let i=0;i<n;i++)step(s,blankInput(),dt)}
function duel(kind:'moth'|'weaver',mode:Mode='hunt'){
  const s=createRun(mode,55);if(kind==='weaver'){s.phase='reward';s.choices=['thread'];chooseRelic(s,'thread')}
  const e=s.enemies.find(e=>e.kind===kind)!;s.enemies=[e];s.warnings=[];Object.assign(e,{x:0,z:0,stun:0,cooldown:0});Object.assign(s.player,{x:0,z:4,invul:0});tick(s,1)
  return {s,e,w:s.warnings[0]}
}
test('the pollen ring has two safe sides and hits only once in the band',()=>{
  for(const [z,damaged] of [[0,false],[2,false],[3.5,true],[5.5,false]] as const){const {s,w}=duel('moth');expect(w.shape).toBe('ring');expect(inside(w,{x:0,z},.25)).toBe(damaged);s.player.z=z;tick(s,75);expect(s.player.hp).toBe(damaged?85:100);expect(s.fx.filter(f=>f.frontierCue==='pollen')).toHaveLength(1)}
})
test('the lattice locks at cast time, has diagonal exits and does not hit twice at its intersection',()=>{
  for(const [x,z,damaged] of [[0,4,true],[3,4,true],[0,7,true],[2,6,false],[0,10,false]] as const){const {s,w}=duel('weaver');expect([w.shape,w.x,w.z]).toEqual(['cross',0,4]);Object.assign(s.player,{x,z});expect(inside(w,s.player,.25)).toBe(damaged);tick(s,75);expect(s.player.maxHp-s.player.hp).toBe(damaged?20:0);expect(s.fx.filter(f=>f.frontierCue==='lattice')).toHaveLength(1)}
})
test('both casts respect interrupt, owner death, dash counter and nightmare timing',()=>{
  for(const k of ['moth','weaver'] as const){const {s}=duel(k);step(s,{...blankInput(),nova:true},dt);expect(s.warnings).toHaveLength(0);tick(s,80);expect(s.player.hp).toBe(s.player.maxHp)
    const dead=duel(k);dead.e.hp=1;step(dead.s,{...blankInput(),nova:true},dt);expect(dead.s.kills).toBe(1);expect(dead.s.warnings).toHaveLength(0)
    const nm=duel(k,'nightmare');expect(nm.w.total).toBeCloseTo(BROODS[k].wind*.85);nm.w.time=.09;step(nm.s,{...blankInput(),dash:true,mx:1},dt);expect(nm.s.perfects).toBe(1);expect(nm.s.player.hp).toBe(nm.s.player.maxHp)
  }
})
test('both enemy silhouettes have four nonempty animatable parts and distinct proportions',()=>{
  const radii=[];for(const k of ['moth','weaver'] as const){const g=sculpt(k);expect(g.length).toBe(4);for(const p of g){expect(p.attributes.position.count).toBeGreaterThan(6);expect(p.boundingSphere?.radius).toBeGreaterThan(0);p.dispose()}radii.push(g[1].boundingSphere!.radius)}expect(radii[0]).not.toBe(radii[1])
})
