import { Bell, BellRing, Sprout } from 'lucide-react'
import { BELL, type BellLoadout } from './bell'
import type { State } from './types'
import './bell.css'

const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
export function bellSnapshot(s: State) {
  const b = s.bell, f = b.floor
  const state: BellLoadout | 'ground' | 'seed' = b.seed ? 'seed' : f ? 'ground' : b.worn ? 'worn' : b.owned ? 'stored' : 'unseen'
  const direction = f ? directions[(8 + Math.round(Math.atan2(f.x - s.player.x, s.player.z - f.z) / (Math.PI / 4))) % 8] : ''
  return { state, direction, left: b.seed?.left ?? 0, bursts: b.bursts }
}
type Reading = ReturnType<typeof bellSnapshot>
const instruction = `完美闪避后，萤种在起点停留 ${BELL.life} 秒。主箭或飞出的主刃穿种引爆，只伤半径 ${BELL.radius} 米内的敌人。`

export function BellStrip({bell, burst}: {bell: Reading; burst: boolean}) {
  const {state, left, direction, bursts} = bell, seed = state === 'seed'
  const Icon = seed ? Sprout : state === 'ground' || burst ? BellRing : Bell
  const status = seed ? `穿种 ${left.toFixed(1)}s` : state === 'ground' ? `${direction} · 拾取` : state === 'stored' ? '已收存' : state === 'unseen' ? '未寻获' : burst ? `引爆 ×${bursts}` : '已佩戴'
  return <div className="ew-bell-strip" data-bell-state={state} data-bell-bursts={bursts} title={state === 'ground' ? '靠近拾取棘羽铃；清场也会自动收取。' : instruction}>
    <Icon aria-hidden="true"/><b>{seed ? '萤种' : '棘羽铃'}</b><small>{status}</small>
    {seed && <i aria-hidden="true" style={{width: `${100 * left / BELL.life}%`}}/>}
  </div>
}
export function BellPickup({sessionOnly}: {sessionOnly: boolean}) {
  return <aside className="ew-bell-pickup" role="status">
    <img src="/art/thornwing-bell.webp" width="640" height="640" alt=""/>
    <div><small>寻获护符 · {sessionOnly ? '本次会话保留' : '已收入收藏'}</small><strong>棘羽铃已佩戴</strong><p>完美闪避留种，主攻击穿种引爆。</p></div>
  </aside>
}
export function BellNote({bell}: {bell: Reading}) {
  const text = bell.state === 'unseen' ? '雾松哨境的首只棘铃蛾会掉落此物。' : bell.state === 'ground' ? `铃在${bell.direction}方。靠近即可佩戴，清场也会自动收取。` : bell.state === 'stored' ? '已收存。本局不留萤种，可回工坊重新佩戴。' : `${instruction} 距萤种不超过 ${BELL.autoRange} 米且能炸到敌人时，J 或触屏射击优先瞄种；鼠标左键仍瞄向指针。`
  return <p className="ew-bell-note"><Bell size={14} aria-hidden="true"/><span><b>棘羽铃</b>　{text}</span></p>
}
