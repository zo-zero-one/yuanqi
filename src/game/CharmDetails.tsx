import { Bell, Orbit } from 'lucide-react'
import { BELL } from './bell'
import type { CharmId } from './charmVault'

export const charms = {
  bell: { name: '棘羽铃', style: '近身反打', art: '/art/thornwing-bell.webp', icon: Bell, source: '雾松哨境 · 首只棘铃蛾', rule: `完美闪避后，萤种在起点停留 ${BELL.life} 秒。主箭或飞出的主刃穿种引爆，只伤半径 ${BELL.radius} 米内的敌人。` },
  shuttle: { name: '星织梭', style: '侧翼架线', art: '/art/starweave-shuttle.webp', icon: Orbit, source: '沉星祭坛 · 首只织星司 · 稀有护符', rule: '蓄满松手命中，钉下星点。7 秒内横移换角度，再蓄满松手，命中相隔至少 1.4 米的另一处。星线维持 6 秒，每名越线敌人受 52 点伤害一次。' },
} as const
export const charmIds = ['bell', 'shuttle'] as const

type Gear = { owned: boolean; worn: boolean }
export function CharmMenu({ bell, shuttle, tryOn }: { bell: Gear; shuttle: Gear; tryOn: (id: CharmId) => void }) {
  const gear = { bell, shuttle }, active = charmIds.find(id => gear[id].worn)
  if (!bell.owned && !shuttle.owned) return null
  return <section className="ew-charm-menu" aria-label="随身护符">
    <span role="status">护符槽 · <b>{active ? charms[active].name : '空'}</b></span>
    {charmIds.filter(id => gear[id].owned && !gear[id].worn).map(id => <button type="button" key={id} data-try-bell={id === 'bell' ? '' : undefined} data-try-shuttle={id === 'shuttle' ? '' : undefined} onClick={() => tryOn(id)}>试戴{charms[id].name}</button>)}
  </section>
}
