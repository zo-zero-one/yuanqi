import { test, expect } from 'bun:test'
import { cartBudget, cartShape, paintCart, paintCartCue, type CartPart, type CartBrush } from './cartArt'
import { startCart, type CartCue } from './cart'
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
