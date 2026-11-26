import { Check, Compass } from 'lucide-react'
import { FORKS, type RouteId } from './routes'
import { SPOILS, TROPHIES, type SpoilId } from './spoils'
import './fork-ui.css'

export const trails = ['classic', 'nest', 'vault'] as const
const pictures = { classic:'/art/chapter-2.webp', nest:'/art/route-nest.webp', vault:'/art/route-vault.webp' }
export function nextPrize(route:RouteId, owned:readonly SpoilId[]) {
  if(route==='classic') return '星织梭 · 基础遗物'
  const id=TROPHIES[route].find(x=>!owned.includes(x))
  return id ? `下件 · ${SPOILS[id].name}` : '已集齐 · 额外 3 余烬'
}
export function ForkDossier({selected,owned,onPick,contract,onToggle}:{selected:RouteId;owned:readonly SpoilId[];onPick:(r:RouteId)=>void;contract:boolean;onToggle:()=>void}) {
  const spec=FORKS[selected]
  const commission=selected==='nest'?'护送萤车':'碎镜围猎'
  return <section className="ew-fork-dossier" aria-label="第二地区路线"><header><Compass size={16}/><b>选择去向</b><small>领取下方遗物后出发</small></header><div className="ew-fork-options" role="group" aria-label="选择第二地区">{trails.map(id=><button type="button" key={id} data-fork={id} aria-pressed={id===selected} onClick={()=>onPick(id)}><img alt="" src={pictures[id]}/><span><small>{id==='classic'?'经典路线':FORKS[id].tag}</small><strong>{FORKS[id].name}</strong><em>{nextPrize(id,owned)}</em></span>{id===selected&&<Check aria-hidden="true"/>}</button>)}</div><p aria-live="polite"><b>{spec.boss}</b> · {selected==='classic'?'绕侧击破盾誓，沿旧路进入鹿王庭。':spec.line}</p>{selected!=='classic'&&<button type="button" className="ew-mirror-contract" data-contract={selected} aria-label={'接受'+commission} aria-pressed={contract} onClick={onToggle}><span aria-hidden="true">{contract?'◆':'◇'}</span><span><strong>{commission}</strong><small>{selected==='nest'?'第二波 · 清场前护送萤卵':'领主战改变，掉落不变'}</small></span><b>{contract?'已接受 · 可撤回':'接受委托'}</b></button>}</section>
}
