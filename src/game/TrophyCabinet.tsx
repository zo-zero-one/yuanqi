import { useState } from 'react'
import { ChevronRight, Gem } from 'lucide-react'
import { FORKS } from './routes'
import { SPOILS, TROPHIES, type SpoilId, type SpoilRoute } from './spoils'
import { spoilsVault } from './spoilsVault'
import './trophy-cabinet.css'

export const hunts = ['nest','vault'] as const
const styles: Record<SpoilId,string> = {plume:'完闪追震',shell:'近身护壳',lens:'横移折射',facetguard:'受创反击'}
export function TrophyCabinet() {
  const [s,set]=useState(spoilsVault.read)
  return <details className="ew-trophy-cab"><summary><Gem size={18}/><span>领主战利品 <small>独立装备槽 · 已收藏 {s.owned.length} / 4</small></span><ChevronRight size={15}/></summary><p>每位领主的前两胜各带回一件不同装备。第一件可当局试用；已有装备时，新发现只入藏。</p>
    {hunts.map(r=><section key={r} data-cab-route={r}><header><b>{FORKS[r].name}</b><small>{FORKS[r].boss} · 已讨伐 {s.clears[r]} 次</small></header><div className="ew-trophy-grid">{TROPHIES[r].map((id,i)=>{const item=SPOILS[id],owned=s.owned.includes(id),active=id===s.active;return <article key={id} data-trophy={id} data-equipped={active}><img src={`/art/codex-${id}.webp`} loading="lazy" width="512" height="512" alt=""/><div><small>{i===0?'首胜':'再胜'} · {styles[id]}</small><h3>{item.name}</h3><p>{item.rule}</p>{owned?<button type="button" onClick={()=>set(spoilsVault.wear(active?null:id))} aria-label={(active?'卸下':'佩戴')+item.name}>{active?'已佩戴 · 卸下':'佩戴此物'}</button>:<span>尚未寻获</span>}</div></article>})}</div></section>)}{spoilsVault.sessionOnly()&&<small>存储不可用，仅在本次会话保留。</small>}</details>
}
export function TrophyMenu({owned,active,wear}:{owned:SpoilId[];active:SpoilId|null;wear:(id:SpoilId|null)=>void}) {
  if(!owned.length)return null
  return <details className="ew-trophy-menu"><summary>战利品槽 · {active?SPOILS[active].name:'空槽'} <small>换装</small></summary><p>{active?SPOILS[active].rule:'选一件已收藏的领主装备。不替换随身护符。'}</p><div>{owned.map(id=><button type="button" key={id} data-field-trophy={id} aria-pressed={id===active} onClick={()=>wear(id===active?null:id)}>{id===active?'卸下':'试戴'}{SPOILS[id].name}</button>)}</div>{spoilsVault.sessionOnly()&&<small>选择仅在本次会话保留。</small>}</details>
}
export function TrophyStrip({id,ready}:{id:SpoilId|null;ready:number}){return id?<div className="ew-trophy-strip" data-worn-trophy={id}><Gem size={12}/><b>{SPOILS[id].name}</b><span>{ready>0?`${styles[id]} ${ready.toFixed(1)}s`:styles[id]}</span></div>:null}
export function HuntProfile({route}:{route:SpoilRoute}){const spec=FORKS[route];return <><img className="ew-fork-panorama" src={`/art/route-${route}.webp`} alt={`${spec.name}的实景模型`}/><div className="ew-eyebrow">第二地区 · {spec.tag}</div><h2 id="ew-dialog-title">{spec.name}</h2><p className="ew-lead">雾松清场后改走此路，讨伐{spec.boss}，再前往鹿王庭。</p><div className="ew-dossier"><span>地形与敌人</span><p>{route==='nest'?'蜜洼会拖慢追兵，却不影响猎人。小心掠翅侧绕后的俯冲；巢母投下的种荚会先后爆开，振翅时贴近内圈。':'站稳折光台可以加速蓄力，但执镜侍会在你脚下点名。仪主的晶柱依次落下，双列重压要走中缝。'}</p><span>值得再来的战利品</span><p>{TROPHIES[route].map(id=>`${SPOILS[id].name}（${styles[id]}）`).join(' → ')}。两件集齐后每胜额外三枚余烬。</p></div></>}
