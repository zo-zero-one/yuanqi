import type { CSSProperties } from 'react'
import { Flame, Snowflake, Zap } from 'lucide-react'
import { ARTS, FOCUS_MAX } from './skills'
import { ARMAMENTS } from './arsenal'
import type { ElementId, State } from './types'
import './art-seal.css'

export function sealSnapshot(s: State) {
  const cast = s.art.cast
  const stage = cast ? cast.strokes.some(p => p.done) ? 'release' : 'wind' : s.art.focus >= FOCUS_MAX ? s.enemies.some(e => e.hp > 0) ? 'ready' : 'hold' : 'charging'
  return { stage, percent: Math.floor(100*s.art.focus/FOCUS_MAX), uses: s.art.uses } as const
}
type Seal = ReturnType<typeof sealSnapshot>
const labels = { charging: '猎意', ready: '就绪', hold: '等待目标', wind: '起势', release: '释放' }
const marks = { cinder: Flame, rime: Snowflake, arc: Zap }
export function ArtSeal({ element, seal, tap }: { element: ElementId; seal: Seal; tap: () => void }) {
  const art = ARTS[element], Icon = marks[element], ready = seal.stage === 'ready'
  const label = seal.stage === 'charging' ? `猎意 ${seal.percent}%` : labels[seal.stage]
  return <button type="button" className="ew-art-seal" data-control="ultimate" data-state={seal.stage} style={{'--seal-ink': ARMAMENTS[element].color} as CSSProperties} aria-disabled={!ready} aria-keyshortcuts="R" aria-label={`${art.name}，${label}`} title={`${art.name} · ${art.hint} 主箭命中或完美闪避积攒猎意。`} onClick={e => { if (e.detail === 0 && ready) tap() }}>
    <span className="ew-art-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><circle cx="20" cy="20" r="17" pathLength="100" strokeDasharray={`${seal.percent} 100`} transform="rotate(-90 20 20)"/></svg><Icon/></span>
    <span className="ew-art-type">猎印终式 <kbd>R</kbd></span><strong>{art.name}</strong><small>{label}</small>
  </button>
}
