import { expect, test } from 'bun:test'
import { chooseRelic, createRun, step } from './sim'
import { blankInput, type Warning } from './types'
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

function swoop(owner: number, x: number, z: number): Warning {
  return {id:1000+owner, owner, x,z, dx:0,dz:1, shape:'lane',pattern:'swoop',
    radius:.71,length:5,time:dt,total:.75,damage:13,dodged:false}
}

test('a skate commits its nearer target at windup; movement after lock cannot rotate the lane',()=>{
  for (const nearHunter of [true,false]) {
    const s=secondWave(), c=s.cart!, skate=s.enemies[0]
    Object.assign(skate,{x:c.x,z:c.z-4,stun:0,cooldown:0})
    Object.assign(s.player,{x:c.x+1,z:nearHunter?c.z-3:c.z+3})
    step(s,blankInput(),dt)
    const w=s.warnings.find(w=>w.owner===skate.id)!
    expect(w.cartTarget).toBe(nearHunter?'hunter':'cart')
    const line=[w.dx,w.dz,w.length]
    s.player.x+=6
    step(s,blankInput(),dt)
    expect([w.dx,w.dz,w.length]).toEqual(line)
  }
})

test('physical lane contact chips once, a miss stays silent, player invulnerability cannot protect cargo',()=>{
  for(const [gap,contact] of [[1.429,true],[1.431,false]] as const) {
    const s=secondWave(),c=s.cart!,skate=s.enemies[0]
    s.player.invul=1;Object.assign(s.player,{x:c.x,z:c.z})
    // Keep the cart moving toward the edge being tested.
    s.warnings=[swoop(skate.id,c.x+2*dt+gap,c.z-2)]
    step(s,blankInput(),dt)
    expect(c.shell).toBe(contact?1:2)
    expect(c.defense?.kind ?? 'none').toBe(contact?'none':'miss')
    expect(s.fx.filter(f=>f.cartCue==='waxCrack')).toHaveLength(contact?1:0)
    step(s,blankInput(),dt);expect(c.shell).toBe(contact?1:2)
  }
})

test('landing takes priority at the destination; two attackers can break the cart but not twice',()=>{
  const s=secondWave(), c=s.cart!
  Object.assign(c,{x:1,z:-2+.01,distance:CART_LENGTH-.01})
  Object.assign(s.player,{x:c.x,z:c.z,invul:1})
  s.warnings=s.enemies.filter(e=>e.kind==='skate').map(e=>swoop(e.id,c.x,c.z-2))
  step(s,blankInput(),dt)
  expect(s.cartOrder).toBe('broken')
  expect(s.fx.flatMap(f=>f.cartCue?[f.cartCue]:[])).toEqual(['waxCrack','waxBreak'])
  s.enemies=[];step(s,blankInput(),dt)
  expect(s.cartOrder).toBe('broken')
})

test('interrupting the owner before impact, a dead owner, and a paused clock all spare the shell',()=>{
  for(const action of ['interrupt','dead','pause']){
    const s=secondWave(),c=s.cart!,e=s.enemies[0]
    Object.assign(e,{x:c.x+.4,z:c.z-1})
    Object.assign(s.player,{x:c.x,z:c.z})
    s.warnings=[swoop(e.id,c.x,c.z-2)]
    if(action==='dead')e.hp=0
    step(s,{...blankInput(),nova:action==='interrupt'},action==='pause'?0:dt)
    expect(c.shell).toBe(2)
    expect(c.defense?.kind ?? 'none').toBe(action==='interrupt'?'intercept':'none')
    expect(s.fx.some(f=>f.cartCue)).toBe(false)
    expect(s.warnings.length).toBe(action==='pause'?1:0)
  }
})
