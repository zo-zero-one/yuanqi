import type { Landmark } from './landmarks'
import type { V } from './types'

export type Rail = 'crosswise' | 'diagonal'
export type PrismOrder = {
  phase: 'accepted' | 'aim' | 'fired' | 'skipped'
  rail: Rail | null
  wolves: number
  interrupted: boolean
}
export const prismRails = {
  crosswise: { offset: -1.65, angle: Math.PI/2, name: '横轨' },
  diagonal: { offset: 1.65, angle: Math.PI*2/3, name: '斜轨' },
} as const
export const plateRadius = 1.05
export const rails: readonly Rail[] = ['crosswise','diagonal']

export function selectRail(order: PrismOrder, prism: Landmark, hunter: V) {
  if (order.phase!=='aim' || prism.phase!=='ready') return
  for (const rail of rails) {
    const spec=prismRails[rail]
    if (Math.hypot(hunter.x-prism.x-spec.offset, hunter.z-prism.z)<=plateRadius) {
      order.rail=rail
      prism.angle=spec.angle
      return
    }
  }
}

export function orderResult(order: PrismOrder) {
  if (order.wolves>=2 && order.interrupted) return '截住双狼，打断裁线'
  if (order.wolves>=2) return '截住双狼'
  if (order.interrupted) return order.wolves===1 ? '截住一狼，打断裁线' : '打断裁线'
  if (order.phase==='accepted') return '尚未进入截阵波次'
  if (order.phase==='aim') return '尚未放轨'
  if (order.phase==='skipped') return '清场时未放轨'
  return order.wolves===1 ? '仅截住一狼' : '未截住双狼或裁线'
}
