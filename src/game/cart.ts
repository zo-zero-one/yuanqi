import { touchesRail } from './mirrors'
import type { Entity, State, V, Warning } from './types'

export const FIREFLIES = {x:7.2,z:-.8,radius:1.05,recovery:1.8} as const
export const CART_HIT_RADIUS = .72
export type CartCue = 'waxCrack' | 'waxBreak' | 'fireflyHatch' | 'fireflyScatter'
export const CART_RADIUS = 2.5
export const CART_PATH = [{ x: -3, z: 2 }, { x: 1, z: 2 }, { x: 1, z: -2 }] as const
const legLength = 4
export const CART_LENGTH = legLength * 2
export type CartResult = 'delivered' | 'broken' | 'late'
export type Cart = V & {
  distance: number
  moving: boolean
  shell: number
  defense?: { kind:'intercept' | 'miss'; at:number }
}

export function cartPosition(distance: number): V {
  const leg = distance < legLength ? 0 : 1
  const start = CART_PATH[leg], end = CART_PATH[leg + 1]
  const fraction = (distance - leg * legLength) / legLength
  return { x: start.x + (end.x - start.x) * fraction, z: start.z + (end.z - start.z) * fraction }
}

export function startCart(): Cart {
  return { ...CART_PATH[0], distance: 0, moving: false, shell: 2 }
}

export function moveCart(s: State, dt: number) {
  const c = s.cart
  if (!c || s.cartOrder !== 'active') return
  c.moving = Math.hypot(s.player.x - c.x, s.player.z - c.z) <= CART_RADIUS
  if (c.moving) {
    c.distance = Math.min(CART_LENGTH, c.distance + dt * CART_LENGTH / 4)
    Object.assign(c, cartPosition(c.distance))
  }
}

// The AI approaches a target continuously but commits its warning only once.
export function skateTarget(s: State, e: Entity): V {
  const c=s.cart, p=s.player
  if (!c || s.cartOrder!=='active' || e.kind!=='skate') return p
  return Math.hypot(e.x-c.x,e.z-c.z) < Math.hypot(e.x-p.x,e.z-p.z) ? c : p
}

function signalCart(s: State, c: V, cartCue: CartCue, angle: number) {
  s.fx.push({ id:++s.serial, kind:'blast', cartCue, angle, age:0,
    life:cartCue==='fireflyHatch'?1.05:.74, size:cartCue==='fireflyScatter'?FIREFLIES.radius:CART_HIT_RADIUS, x:c.x, z:c.z })
}

export function interceptCartDive(s:State, owner:number) {
  const c=s.cart
  if (!c || s.cartOrder!=='active') return
  const incoming=s.warnings.find(w=>w.owner===owner && w.pattern==='swoop' && w.time>0 && touchesRail(w,c,CART_HIT_RADIUS))
  if (incoming) c.defense={kind:'intercept',at:s.elapsed}
}

export function strikeCart(s: State, w: Warning) {
  const c=s.cart
  if (!c || s.phase!=='fight' || s.cartOrder!=='active') return
  if (!touchesRail(w,c,CART_HIT_RADIUS)) {
    if (touchesRail(w,c,CART_HIT_RADIUS+.9)) c.defense={kind:'miss',at:s.elapsed}
    return
  }
  delete c.defense
  c.shell--
  if (!c.shell) {
    c.moving=false
    s.cartOrder='broken'
  }
  signalCart(s,c,c.shell?'waxCrack':'waxBreak',Math.atan2(w.dx,w.dz))
}

// Only a landed dive can spend the swarm. Its outline and the lock preview use this same rail.
export function crossesFireflies(w:Warning) {
  return w.pattern==='swoop' && touchesRail(w,FIREFLIES,FIREFLIES.radius)
}

export function landRoostDive(s:State,guard:Entity,w:Warning) {
  if(guard.fireflies==='waiting' && crossesFireflies(w)){
    guard.fireflies={until:s.elapsed+FIREFLIES.recovery}
    guard.stun=FIREFLIES.recovery
    signalCart(s,FIREFLIES,'fireflyScatter',Math.atan2(w.dx,w.dz))
  }else guard.stun=.37
}

export type RoostSwarm = {phase:'ready'|'lined'|'staggered'|'spent';at:V;remaining:number}
export function roostSwarm(s:State):RoostSwarm|undefined {
  if(s.phase!=='fight' || s.stage!==1 || s.wave!==3 || s.cartOrder!=='delivered')return
  const guard=s.enemies.find(e=>e.fireflies && e.hp>0)
  if(!guard?.fireflies)return
  if(guard.fireflies==='waiting'){
    const crossing=s.warnings.some(w=>w.owner===guard.id && crossesFireflies(w))
    return {phase:crossing?'lined':'ready',at:FIREFLIES,remaining:0}
  }
  const remaining=Math.max(0,guard.fireflies.until-s.elapsed)
  return {phase:remaining>1e-8?'staggered':'spent',at:guard,remaining}
}

export function settleCart(s: State) {
  const c = s.cart
  if (!c || s.cartOrder !== 'active' || s.phase !== 'fight') return
  if (c.distance === CART_LENGTH) {
    s.cartOrder = 'delivered'
    signalCart(s,c,'fireflyHatch',0)
  }
  else if (!s.enemies.length) s.cartOrder = 'late'
  if (s.cartOrder !== 'active') c.moving = false
}

export const cartResults: Record<CartResult, string> = {
  delivered: '萤卵已送达', broken: '车壳破裂 · 萤车失守', late: '清场时未送达',
}
