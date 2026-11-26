import { expect, test } from 'bun:test'
import { chooseRelic, createRun, step } from './sim'
import { blankInput } from './types'
import { CART_LENGTH, CART_RADIUS } from './cart'

const dt=1/60
function secondWave(accepted=true) {
  const s=createRun('hunt',102)
  s.phase='reward'; s.choices=['flint']
  chooseRelic(s,'flint','nest',false,accepted)
  expect(s.cart).toBeUndefined()
  s.enemies=[]; s.between=.001; step(s,blankInput(),dt)
  return s
}

test('only an explicit nest commission creates a cart and keeps the five original enemies',()=>{
  const ordinary=secondWave(false), ordered=secondWave()
  expect(ordered.cartOrder).toBe('active')
  expect(ordinary.cartOrder).toBeUndefined()
  expect(ordinary.enemies).toEqual(ordered.enemies)
  expect(ordered.enemies).toHaveLength(5)
  expect(ordinary.seed).toBe(ordered.seed)
})

test('walking away preserves distance, returning rounds the corner, arriving registers once',()=>{
  const s=secondWave(), c=s.cart!
  s.enemies.forEach(e=>e.stun=20)
  for(let n=0;n<120;n++){s.player.x=c.x; s.player.z=c.z; step(s,blankInput(),dt)}
  const traveled=c.distance
  s.player.x+=CART_RADIUS+1
  step(s,blankInput(),dt)
  expect(c.distance).toBe(traveled)
  expect(c.moving).toBe(false)
  for(let n=0;n<300;n++){s.player.x=c.x; s.player.z=c.z; step(s,blankInput(),dt)}
  expect(s.cartOrder).toBe('delivered')
  expect(c.distance).toBeCloseTo(CART_LENGTH)
  expect([c.x,c.z]).toEqual([1,-2])
})

test('clearing early ends escort and starts the ordinary lord wave; next run starts fresh',()=>{
  const s=secondWave()
  s.enemies=[]
  step(s,blankInput(),0); expect(s.cartOrder).toBe('active')
  step(s,blankInput(),dt); expect(s.cartOrder).toBe('late')
  for(let i=0;i<66;i++)step(s,blankInput(),dt)
  expect(s.wave).toBe(3); expect(s.cart).toBeUndefined()
  expect(s.enemies.map(e=>e.kind)).toEqual(['matron','skate'])
  expect(s.kit.serial).toBe(0)
  expect(createRun().cartOrder).toBeUndefined()
})
