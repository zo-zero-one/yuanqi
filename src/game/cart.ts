import type { State, V } from './types'

export const CART_RADIUS = 2.5
export const CART_PATH = [{ x: -3, z: 2 }, { x: 1, z: 2 }, { x: 1, z: -2 }] as const
const legLength = 4
export const CART_LENGTH = legLength * 2
export type CartResult = 'delivered' | 'broken' | 'late'
export type Cart = V & { distance: number; moving: boolean; shell: number }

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

export function settleCart(s: State) {
  const c = s.cart
  if (!c || s.cartOrder !== 'active' || s.phase !== 'fight') return
  if (c.distance === CART_LENGTH) s.cartOrder = 'delivered'
  else if (!s.enemies.length) s.cartOrder = 'late'
  if (s.cartOrder !== 'active') c.moving = false
}

export const cartResults: Record<CartResult, string> = {
  delivered: '萤卵已送达', broken: '车壳破裂 · 萤车失守', late: '清场时未送达',
}
