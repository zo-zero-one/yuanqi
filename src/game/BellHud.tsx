import { Bell, BellRing, Orbit, Sprout } from 'lucide-react'
import { BELL, type BellLoadout } from './bell'
import { charms } from './CharmDetails'
import type { CharmId } from './charmVault'
import type { State, V } from './types'
import './bell.css'

const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
const bearing = (p: V, f: V | null) => f ? directions[(8 + Math.round(Math.atan2(f.x - p.x, p.z - f.z) / (Math.PI / 4))) % 8] : ''
export function bellSnapshot(s: State) {
  const b = s.bell
  const state: BellLoadout | 'ground' | 'seed' = b.seed ? 'seed' : b.floor ? 'ground' : b.worn ? 'worn' : b.owned ? 'stored' : 'unseen'
  return { state, owned: b.owned, worn: b.worn, direction: bearing(s.player, b.floor), left: b.seed?.left ?? 0, bursts: b.bursts }
}
export function shuttleSnapshot(s: State) {
  const g = s.shuttle
  const state: BellLoadout | 'ground' | 'anchor' | 'line' = g.line ? 'line' : g.anchor ? 'anchor' : g.floor ? 'ground' : g.worn ? 'worn' : g.owned ? 'stored' : 'unseen'
  return { state, owned: g.owned, worn: g.worn, direction: bearing(s.player, g.floor), left: g.line?.left ?? g.anchor?.left ?? 0, crossings: g.crossings }
}
type Readings = { bell: ReturnType<typeof bellSnapshot>; shuttle: ReturnType<typeof shuttleSnapshot> }
function displayShuttle({ bell, shuttle }: Readings) {
  return shuttle.state === 'ground' || (bell.state !== 'ground' && (shuttle.worn || (!bell.owned && shuttle.owned)))
}
export function CharmStrip({ bell, shuttle, burst }: Readings & { burst: boolean }) {
  const {state, left, direction, bursts} = bell, seed = state === 'seed'
  const Icon = seed ? Sprout : state === 'ground' || burst ? BellRing : Bell
  const status = seed ? `穿种 ${left.toFixed(1)}s` : state === 'ground' ? `${direction} · 拾取` : state === 'stored' ? '已收存' : state === 'unseen' ? '未寻获' : burst ? `引爆 ×${bursts}` : '已佩戴'
  const g = shuttle, line = g.state === 'line', anchor = g.state === 'anchor', show = displayShuttle({ bell, shuttle })
  const threadStatus = line ? `${g.left.toFixed(1)}s · 越线 ${g.crossings}` : anchor ? `再钉 ${g.left.toFixed(1)}s` : g.state === 'ground' ? `${g.direction} · 拾取` : g.worn ? '蓄满松手' : g.owned ? '已收存' : '未寻获'
  return <><div hidden={show} className="ew-bell-strip" data-bell-state={state} data-bell-bursts={bursts} title={state === 'ground' ? '靠近拾取棘羽铃；清场也会自动收取。' : charms.bell.rule}>
    <Icon aria-hidden="true"/><b>{seed ? '萤种' : '棘羽铃'}</b><small>{status}</small>
    {seed && <i aria-hidden="true" style={{width: `${100 * left / BELL.life}%`}}/>}
  </div><div hidden={!show} className="ew-bell-strip ew-shuttle-strip" data-shuttle-state={g.state} data-shuttle-crossings={g.crossings} title={g.state === 'ground' ? '靠近拾取星织梭；清场也会自动收取。' : charms.shuttle.rule}>
    <Orbit aria-hidden="true"/><b>{anchor ? '星点' : line ? '星线' : '星织梭'}</b><small>{threadStatus}</small>
    {(line || anchor) && <i aria-hidden="true" style={{width: `${100 * g.left / (line ? 6 : 7)}%`}}/>}
  </div></>
}
export function CharmPickup({ id, worn, sessionOnly, screen, tracked }: { id: CharmId; tracked?: boolean; worn: boolean; sessionOnly: boolean; screen: string }) {
  const item = charms[id], action = `试戴${item.name}`
  const hint = worn ? (id === 'bell' ? '完美闪避留种，主攻击穿种引爆。' : '两次分别蓄满松手，横移换点命中架线。') : screen === 'fight' ? `右上角暂停 →「${action}」。` : screen === 'pause' || screen === 'reward' ? `点本页「${action}」即可换装。` : `可在猎装工坊佩戴${item.name}。`
  return <aside className="ew-bell-pickup" role="status"><img src={item.art} width="640" height="640" alt=""/>
    <div><small>{tracked ? '寻猎完成' : '寻获护符'} · {sessionOnly ? '本次会话保留' : '已收入收藏'}</small><strong>{item.name}{worn ? '已佩戴' : '已收存'}</strong><p>{hint}</p></div>
  </aside>
}
export function CharmNote({ bell, shuttle }: Readings) {
  const id = displayShuttle({ bell, shuttle }) ? 'shuttle' : 'bell', gear = id === 'bell' ? bell : shuttle
  const item = charms[id], Icon = item.icon
  const text = gear.state === 'unseen' ? `${item.source}掉落。` : gear.state === 'ground' ? `在${gear.direction}方。靠近拾取，清场也会自动收取。` : gear.state === 'stored' ? `已收存。点「试戴${item.name}」可在本局佩戴。` : id === 'shuttle' ? item.rule : `${item.rule} 距萤种不超过 ${BELL.autoRange} 米且能炸到敌人时，J 或触屏射击优先瞄种；鼠标仍瞄向指针。`
  return <p className="ew-bell-note"><Icon size={14} aria-hidden="true"/><span><b>{item.name}</b>　{text}</span></p>
}
