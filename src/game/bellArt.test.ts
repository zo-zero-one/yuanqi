import { expect, test } from 'bun:test'
import { Object3D, Vector3 } from 'three'
import { bellShape, paintBellCue, paintBellFloor, paintBellSeed, paintWornBell, type BellBrush, type BellShape } from './bellArt'
import { BELL, burstBell, collectBell, dropBell, plantBell, type BellCue } from './bell'
import { createRun } from './sim'
import { combatCue } from './sound'
import type { Effect } from './types'

const at={x:4.25,z:-3.50}, cues:BellCue[]=['drop','equip','plant','burst']
const shapes:BellShape[]=['ray','leftWing','rightWing','pendant','seedPod','scale']
const signal=(bellCue:BellCue,u:number):Effect=>({kind:'blast',bellCue,...at,id:37,size:bellCue==='burst'?BELL.radius:1,life:.68,age:.68*u})
function capture(draw:(b:BellBrush)=>void){
  const stamps:Parameters<BellBrush['stamp']>[]=[],glows:Parameters<BellBrush['glow']>[]=[]
  draw({stamp:(...args)=>stamps.push(args),glow:(...args)=>glows.push(args)})
  return {stamps,glows}
}
type Marks=ReturnType<typeof capture>
const score=(f:Effect,motion:boolean)=>capture(b=>paintBellCue(b,f,motion))
const wing=(m:Marks)=>m.stamps.find(s=>s[0]==='rightWing')!
const transforms=(m:Marks)=>[...m.stamps,...m.glows].map(mark=>mark.slice(0,-1))

test('all six batched shapes have finite, bounded colored triangles; wing geometry mirrors without negative instance scales',()=>{
  const tips:number[][]=[]
  for(const id of shapes){
    const g=bellShape(id)
    try{
      const p=g.getAttribute('position'),c=g.getAttribute('color')
      expect(p.count%3).toBe(0);expect(p.count).toBeGreaterThanOrEqual(6);expect(p.count).toBeLessThan(1600);expect(c.count).toBe(p.count)
      expect([...p.array,...c.array,...g.getAttribute('normal').array].every(Number.isFinite)).toBe(true)
      expect(g.boundingSphere!.radius).toBeLessThan(1.6)
      if(id==='leftWing'||id==='rightWing'){
        g.computeBoundingBox();const box=g.boundingBox!;tips.push([box.min.x,box.max.x,box.min.z,box.max.z]);expect(box.max.z-box.min.z).toBeGreaterThan(1.3)
      }
    }finally{g.dispose()}
  }
  expect(tips[0][0]).toBeCloseTo(-tips[1][1]);expect(tips[0][1]).toBeCloseTo(-tips[1][0]);expect(tips[0].slice(2)).toEqual(tips[1].slice(2))
})

test('floor beam persists, wings open at the hinge, and a worn charm has no loot marker',()=>{
  const floor=(age:number,motion=true)=>capture(b=>paintBellFloor(b,Object.freeze({...at,age}),motion))
  const start=floor(0),open=floor(.48);expect(wing(start)[9]-wing(open)[9]).toBeGreaterThan(.7)
  for(const m of [start,open,floor(2000)]){
    const ray=m.stamps.find(s=>s[0]==='ray')!;expect(ray[5]).toBeGreaterThan(2);expect(ray[4]).toBeLessThan(.25)
    expect(m.stamps.some(s=>s[0]==='pendant')).toBe(true);expect(m.stamps.length+m.glows.length).toBeLessThan(14)
  }
  expect(floor(2000)).toEqual(floor(2000));expect(floor(0,false)).toEqual(floor(2000,false));expect(floor(0,false).stamps.length).toBeLessThan(start.stamps.length)
  const clasp=capture(b=>paintWornBell(b,at.x,.99,at.z,.37))
  expect(clasp.stamps.map(s=>s[0])).toEqual(['leftWing','rightWing','pendant']);expect(clasp.glows).toHaveLength(0)
  expect(clasp.stamps.every(s=>s[1]===at.x&&s[3]===at.z&&s[7]===.37&&s[4]<.5)).toBe(true)
})

test('seed follows its frozen remaining time, stays inside the hit target, and has a still honey/teal reduced-motion pose',()=>{
  const seed=(left:number,motion=true)=>capture(b=>paintBellSeed(b,Object.freeze({...at,left}),motion))
  const live=seed(2),still=seed(2,false);expect(live).toEqual(seed(2));expect(live).not.toEqual(seed(1.5));expect(still).toEqual(seed(.02,false))
  for(const m of [live,still]){
    expect(m.stamps[0][0]).toBe('seedPod');expect(m.stamps.slice(1).every(s=>s[0]==='scale')).toBe(true)
    expect(m.stamps.every(s=>Math.hypot(s[1]-at.x,s[3]-at.z)<BELL.hit)).toBe(true)
    expect(m.glows.every(g=>g[3]<1.4)).toBe(true);expect(new Set(m.glows.map(g=>g[4])).size).toBe(2)
  }
  expect(still.stamps.length).toBeLessThan(live.stamps.length)
})

test('the four event scores are local, deterministic and finite, do not mutate the effect, and emit nothing past its lifetime',()=>{
  const signatures=new Set<string>()
  for(const k of cues){
    for(const u of [0,.02,.40,.98,1.2])for(const motion of [true,false]){
      const f=Object.freeze(signal(k,u)),m=score(f,motion);expect(m).toEqual(score(f,motion))
      if(u>=1){expect(m).toEqual({stamps:[],glows:[]});continue}
      expect(m.stamps.length).toBeGreaterThanOrEqual(3);expect(m.stamps.length+m.glows.length).toBeLessThan(30)
      for(const s of m.stamps){expect(s.slice(1,10).every(v=>typeof v==='number'&&Number.isFinite(v))).toBe(true);expect(s.slice(4,7).every(v=>typeof v==='number'&&v>0)).toBe(true);expect(s[11]).toBeGreaterThan(0);expect(s[11]).toBeLessThanOrEqual(1)}
      expect(m.glows.every(g=>Number.isFinite(g[0]+g[1]+g[2]+g[3]+g[5])&&g[3]<=2.2&&g[5]>0&&g[5]<=1)).toBe(true)
      if(motion&&u===.40)signatures.add(JSON.stringify(m))
    }
    for(const patch of [{age:-1},{life:0},{size:0},{bellCue:undefined},{age:.68},{kind:'hit' as const}])expect(score({...signal(k,.2),...patch},true)).toEqual({stamps:[],glows:[]})
  }
  expect(signatures.size).toBe(4)
})

test('reduced-motion cues keep the same geometry throughout and only fade; full burst unfolds and sheds moving scales',()=>{
  for(const k of cues){
    const early=score(signal(k,.02),false),late=score(signal(k,.97),false)
    expect(transforms(early)).toEqual(transforms(late));expect(early.stamps.length).toBeLessThan(score(signal(k,.02),true).stamps.length)
    expect(late.stamps.every(s=>s[11]<.06)).toBe(true);expect(late.glows.every(g=>g[5]<.06)).toBe(true)
  }
  const first=score(signal('burst',0),true),open=score(signal('burst',.37),true),end=score(signal('burst',.99),true)
  expect(wing(first)[9]-wing(open)[9]).toBeGreaterThan(.8);expect(wing(open)[4]).toBeGreaterThan(wing(first)[4]*1.8)
  expect(wing(open)[11]).toBeGreaterThan(.8);expect(wing(end)[11]).toBeLessThan(.02)
  const scale=(m:Marks)=>m.stamps.find(s=>s[0]==='scale')!;expect(Math.hypot(scale(open)[1]-scale(first)[1],scale(open)[3]-scale(first)[3])).toBeGreaterThan(1)
})

test('transformed eruption triangles stay inside the actual damage radius even on the last animation frames',()=>{
  const meshes=new Map(shapes.map(id=>[id,bellShape(id)])),obj=new Object3D(),p=new Vector3()
  try{
    for(const motion of [true,false]){
      let radius=0
      for(let i=0;i<32;i++)for(const [id,x,y,z,w,h,d,yaw,pitch,roll] of score(signal('burst',i/32),motion).stamps){
        obj.position.set(x,y,z);obj.rotation.set(pitch,yaw,roll,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix()
        const vertices=meshes.get(id)!.getAttribute('position')
        for(let j=0;j<vertices.count;j++){p.fromBufferAttribute(vertices,j).applyMatrix4(obj.matrix);radius=Math.max(radius,Math.hypot(p.x-at.x,p.z-at.z))}
      }
      expect(radius).toBeGreaterThan(BELL.radius*.8);expect(radius).toBeLessThanOrEqual(BELL.radius)
    }
  }finally{for(const g of meshes.values())g.dispose()}
})

test('combatCue selects a distinct bell score for each tagged blast and preserves untagged combat routing',()=>{
  for(const k of cues)expect(combatCue(signal(k,0),'cinder')).toBe(k)
  const f=signal('burst',0);delete f.bellCue
  expect(combatCue(f,'rime')).toBe('blast');expect(combatCue({...f,frontierCue:'bloom'},'rime')).toBe('bloom')
  expect(combatCue({...f,formCue:'reversal'},'rime')).toBe('reversal');expect(combatCue({...f,kind:'impact'},'rime')).toBe('impact-rime')
  expect(combatCue({...f,kind:'hit',contact:{tone:'guard',target:1,angle:0}},'arc')).toBeNull()
})

test('live rule events render at their own recorded anchors even after pickup, movement and seed removal',()=>{
  const s=createRun('hunt',29),moth=s.enemies.find(e=>e.kind==='moth')!
  Object.assign(moth,at);dropBell(s,moth)
  const seedAt={x:-6.5,z:3.75},equipAt={x:2,z:1.5}
  Object.assign(s.player,equipAt);collectBell(s);s.bell.origin=seedAt;plantBell(s);burstBell(s,()=>{})
  Object.assign(s.player,{x:9,z:-8});const before=JSON.stringify(s)
  const expected={drop:at,equip:equipAt,plant:seedAt,burst:seedAt},events=s.fx.filter(f=>f.bellCue)
  expect(events.map(f=>f.bellCue)).toEqual(cues);expect(s.bell.seed).toBeNull();expect(s.bell.floor).toBeNull()
  for(const f of events){
    const {x,z}=expected[f.bellCue!];expect(combatCue(f,s.element)).toBe(f.bellCue!)
    for(const motion of [true,false]){const [glow]=score(f,motion).glows;expect([glow[0],glow[2]]).toEqual([x,z])}
  }
  expect(JSON.stringify(s)).toBe(before)
})
