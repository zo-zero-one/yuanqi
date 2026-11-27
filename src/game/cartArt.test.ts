import { test, expect } from 'bun:test'
import { cartBudget, cartShape, paintCart, paintRoostSwarm, paintCartCue, type CartPart, type CartBrush } from './cartArt'
import { FIREFLIES, startCart, type CartCue } from './cart'
import { combatCue } from './sound'
import type { Effect } from './types'

test('all cart parts have finite coloured surfaces and fit the batch budget on a double strike',()=>{
  const batch=new Map<CartPart,number>()
  const brush:CartBrush={stamp:part=>batch.set(part,(batch.get(part)??0)+1),ring(){},glow(){}}
  const cart={...startCart(),shell:0}
  for(const motion of [false,true]){
    batch.clear()
    paintCart(brush,cart,'broken',0,motion)
    for(const cartCue of ['waxCrack','waxBreak'] as CartCue[]){
      const fx:Effect={...cart,cartCue,id:10,kind:'blast',age:.2,life:.74,size:.72}
      paintCartCue(brush,fx,motion)
      expect(combatCue(fx,'arc')).toBe(cartCue)
    }
    expect(batch.has('eggs')).toBe(false)
    expect(batch.get('panel')).toBe(2)
    for(const [part,count] of batch)expect(count).toBeLessThanOrEqual(cartBudget[part])
  }
  for(const id of Object.keys(cartBudget) as CartPart[]){
    const g=cartShape(id)
    expect(g.getAttribute('position').count).toBeGreaterThan(0)
    expect(g.getAttribute('color').count).toBe(g.getAttribute('position').count)
    expect(Number.isFinite(g.boundingSphere?.radius)).toBe(true)
    g.dispose()
  }
})

test('delivered cargo keeps its eggs and releases moths; a swinging near miss releases no wax',()=>{
  const visible:CartPart[]=[]
  const brush:CartBrush={stamp:part=>visible.push(part),ring(){},glow(){}}
  paintCart(brush,startCart(),'delivered',2,false)
  expect(visible).toContain('eggs')
  expect(visible.filter(x=>x==='moth')).toHaveLength(2)
  const fx:Effect={id:9,kind:'blast',x:0,z:0,size:.72,life:1,age:.2}
  paintCartCue(brush,fx,true);expect(visible).not.toContain('wax')
  fx.cartCue='fireflyHatch'
  paintCartCue(brush,fx,true)
  expect(visible.filter(x=>x==='moth')).toHaveLength(7)
  expect(combatCue(fx,'cinder')).toBe('fireflyHatch')
})

test('the swarm footprint matches the trigger and its moths move to the landed guard only during recovery',()=>{
  for(const motion of [false,true]){
    const parts:CartPart[]=[],rings:number[][]=[],moths:number[][]=[]
    const brush:CartBrush={stamp:(part,x,_y,z)=>{parts.push(part);moths.push([x,z])},
      ring:(x,z,r)=>rings.push([x,z,r]),glow(){}}
    for(const phase of ['ready','lined'] as const){
      paintRoostSwarm(brush,{phase,at:FIREFLIES,remaining:0},1,motion)
      expect(rings.pop()).toEqual([FIREFLIES.x,FIREFLIES.z,FIREFLIES.radius])
      expect(moths).toHaveLength(3)
      expect(moths.every(([x,z])=>Math.hypot(x-FIREFLIES.x,z-FIREFLIES.z)<FIREFLIES.radius)).toBe(true)
      parts.length=moths.length=0
    }
    const guard={x:-2,z:2}
    paintRoostSwarm(brush,{phase:'staggered',at:guard,remaining:1.4},1,motion)
    expect(moths.every(([x,z])=>Math.hypot(x-guard.x,z-guard.z)<.5)).toBe(true)
    const fx:Effect={id:9,kind:'blast',cartCue:'fireflyScatter',...FIREFLIES,size:FIREFLIES.radius,age:.1,life:.74}
    paintCartCue(brush,fx,motion)
    expect(parts.filter(k=>k==='moth')).toHaveLength(cartBudget.moth)
    expect(combatCue(fx,'arc')).toBe('fireflyScatter')
    parts.length=0
    paintRoostSwarm(brush,{phase:'spent',at:guard,remaining:0},3,motion)
    expect(parts).toHaveLength(0)
    expect(rings).toHaveLength(0)
  }
})
