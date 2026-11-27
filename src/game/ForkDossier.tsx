import type { MistId } from './mistRelics'
import { Check, Compass } from 'lucide-react'
import { enemyHealth, enemyHit } from './enemyStats'
import { FORKS, routeOpponents, type RouteId } from './routes'
import { SPOILS, TROPHIES, type SpoilId } from './spoils'
import { huntingStep, itemArt, itemName, pairingHint, targetRoutes, type HuntTarget } from './huntTarget'
import type { CharmId } from './charmVault'
import './fork-ui.css'

export const trails = ['classic', 'nest', 'vault'] as const
const pictures = { classic:'/art/chapter-2.webp', nest:'/art/route-nest.webp', vault:'/art/route-vault.webp' }
export function nextPrize(route:RouteId, owned:readonly SpoilId[]) {
  if(route==='classic') return '星织梭 · 基础遗物'
  const id=TROPHIES[route].find(x=>!owned.includes(x))
  return id ? `下件 · ${SPOILS[id].name}` : '已集齐 · 额外 3 余烬'
}
type Props = {
  mistGear?:MistId; nightmare:boolean; selected: RouteId; owned: readonly SpoilId[]; onPick: (r: RouteId) => void
  contract: boolean; onToggle: () => void
  target: HuntTarget; charm: CharmId | null; trophy: SpoilId | null
}
export function ForkDossier({mistGear, nightmare, selected, owned, onPick, contract, onToggle, target, charm, trophy}: Props) {
  const spec = FORKS[selected], markedRoutes = target ? targetRoutes(target) : []
  const commission = selected==='classic' ? '转棱截阵' : selected==='nest' ? '护送萤车' : '碎镜围猎'
  const mode=nightmare?'nightmare':'hunt'
  const nestHint=selected==='nest' && nightmare ? '巢母半血后振翅时，掠翅会封内圈一侧。走向青色落脚点，或用震荡打断。提前击倒掠翅也能拆散合击。' : spec.line
  return <section className="ew-fork-dossier" aria-label="第二地区路线">
    <header><Compass size={16}/><b>选择去向</b><small>领取下方遗物后出发</small></header>
    <div className="ew-fork-options" role="group" aria-label="选择第二地区">
      {trails.map(id => <button type="button" key={id} data-fork={id} aria-pressed={id===selected} onClick={()=>onPick(id)}>
        <img alt="" src={pictures[id]}/>
        {markedRoutes.includes(id) && <b className="ew-marked-route">寻猎目标</b>}
        <span><small>{id==='classic'?'经典路线':FORKS[id].tag}</small><strong>{FORKS[id].name}</strong><em>{nextPrize(id,owned)}</em></span>
        {id===selected && <Check aria-hidden="true"/>}
      </button>)}
    </div>
    {target && <aside className="ew-fork-target" aria-label="寻猎目标">
      <img src={itemArt(target)} width="48" height="48" alt=""/>
      <div><strong>{itemName(target)}</strong><span>{huntingStep(target, owned)}</span><p>{pairingHint(target, charm, trophy)}</p></div>
    </aside>}
    <div className="ew-fork-opponents" aria-live="polite">
      <ul aria-label="路线敌方强度">{routeOpponents[selected].map(({kind,name,move,damage,elite})=>
        <li key={kind}><b>{name}</b> {enemyHealth(kind,1,mode,elite)} 生命 · {move} {enemyHit(damage,mode)} 伤害</li>
      )}</ul>
      <p>{selected==='classic'?(nightmare?'首波盾卫护阵。先手狼压低身子，首扑能打断蓄力。可从另一翼绕盾，满蓄打断织星司。':'绕侧击破盾誓，前往第三地区。'):nestHint}</p>
      {mistGear && <p data-mist-route={mistGear}>{mistGear==='twinBell'
        ? {classic:'双生铃可连住前排影狼与后排织星司。',nest:'巢母与掠翅同场。连住两者，打护卫也会伤到巢母。',vault:'仪主和执镜侍同场。可借铃线同时消耗两者。'}[selected]
        : {classic:'绕开盾面给施法者留钉。带断咏钉头时，三钉齐拔可断裁线。',nest:'巢母与掠翅可分别留钉，近身武技命中两者即可一同拔钉。',vault:'执镜侍起手落晶时，断咏钉头可用满钉打断。'}[selected]}</p>}
    </div>
    <button type="button" className="ew-mirror-contract" data-contract={selected} aria-label={'接受'+commission} aria-pressed={contract} onClick={onToggle}>
      <span aria-hidden="true">{contract?'◆':'◇'}</span><span><strong>{commission}</strong><small>{selected==='classic'?'第二波 · 横轨截双狼或斜轨断咏，可择折星扣':selected==='nest'?'清场前送达萤卵，巢母战可引掠翅穿过萤群':'领主战改变，掉落不变'}</small></span><b>{contract?'已接受 · 可撤回':'接受委托'}</b>
    </button>
  </section>
}
