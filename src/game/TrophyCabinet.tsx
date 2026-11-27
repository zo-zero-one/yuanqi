import { useState } from 'react'
import { ChevronRight, Gem } from 'lucide-react'
import { FORKS } from './routes'
import { SPOILS, TROPHIES, type FinaleItem, type SpoilId, type SpoilRoute } from './spoils'
import { spoilsVault } from './spoilsVault'
import { HuntMark, type HuntMarkProps } from './HuntMark'
import './trophy-cabinet.css'

export const hunts = ['nest','vault'] as const
const styles: Record<SpoilId,string> = {tidehook:'横避追击',whistle:'完闪引敌',plume:'完闪追震',shell:'近身护壳',lens:'横移折射',facetguard:'受创反击',antler:'蓄满落角'}
export function TrophyCabinet({ cabinet: s, onWear, expanded = false, ...tracking }: HuntMarkProps & {
  expanded?: boolean; cabinet: ReturnType<typeof spoilsVault.read>; onWear: (id: SpoilId | null) => void
}) {
  const [initiallyOpen] = useState(() => expanded || (tracking.target !== null && Object.hasOwn(SPOILS, tracking.target)))
  function card(id: SpoilId, i: number) {
    const item = SPOILS[id], owned = s.owned.includes(id), active = id === s.active
    return <article key={id} data-trophy={id} data-equipped={active}>
      <img src={`/art/codex-${id}.webp`} loading="lazy" width="512" height="512" alt=""/>
      <div><small>{i===0?'首胜':'再胜'} · {styles[id]}</small><h3>{item.name}</h3><p>{item.rule}</p>
        {owned?<button type="button" onClick={()=>onWear(active?null:id)} aria-label={(active?'卸下':'佩戴')+item.name}>{active?'已佩戴 · 卸下':'佩戴此物'}</button>:<HuntMark id={id} {...tracking}/>}</div>
    </article>
  }
  return <details className="ew-trophy-cab" open={initiallyOpen}><summary><Gem size={18}/><span>领主战利品 <small>独立装备槽 · 已收藏 {s.owned.length} / {Object.keys(SPOILS).length}</small></span><ChevronRight size={15}/></summary><p>巢母和仪主前两胜各有一件装备。鹿王首胜得霜角扣，渡火鸦首胜得余羽哨，再胜得回潮钩，可在胜利时直接试装。</p>
    {hunts.map(r=><section key={r} data-cab-route={r}><header><b>{FORKS[r].name}</b><small>{FORKS[r].boss} · 已讨伐 {s.clears[r]} 次</small></header><div className="ew-trophy-grid">{TROPHIES[r].map(card)}</div></section>)}
    <section data-cab-route="stag"><header><b>鹿王庭</b><small>霜冠鹿王 · 首胜</small></header><div className="ew-trophy-grid">{card('antler',0)}</div></section>
    <section data-cab-route="ferry"><header><b>灰烬渡口</b><small>渡火鸦 · 首胜与再胜</small></header><div className="ew-trophy-grid">{card('whistle',0)}{card('tidehook',1)}</div></section>
    {spoilsVault.sessionOnly()&&<small>存储不可用，仅在本次会话保留。</small>}</details>
}
export function TrophyMenu({owned,active,wear}:{owned:SpoilId[];active:SpoilId|null;wear:(id:SpoilId|null)=>void}) {
  if(!owned.length)return null
  return <details className="ew-trophy-menu"><summary>战利品槽 · {active?SPOILS[active].name:'空槽'} <small>换装</small></summary><p>{active?SPOILS[active].rule:'选一件已收藏的领主装备。不替换随身护符。'}</p><div>{owned.map(id=><button type="button" key={id} data-field-trophy={id} aria-pressed={id===active} onClick={()=>wear(id===active?null:id)}>{id===active?'卸下':'试戴'}{SPOILS[id].name}</button>)}</div>{spoilsVault.sessionOnly()&&<small>选择仅在本次会话保留。</small>}</details>
}
export function TrophyStrip({id,ready,hint,phase}:{id:SpoilId|null;ready:number;hint:string;phase?:string}){return id?<div className="ew-trophy-strip" data-worn-trophy={id} data-antler={phase}><Gem size={12}/><b>{SPOILS[id].name}</b><span>{hint || (ready>0?`${styles[id]} ${ready.toFixed(1)}s`:styles[id])}</span></div>:null}
export function HuntProfile({route}:{route:SpoilRoute}){const spec=FORKS[route];return <><img className="ew-fork-panorama" src={`/art/route-${route}.webp`} alt={`${spec.name}的实景模型`}/><div className="ew-eyebrow">第二地区 · {spec.tag}</div><h2 id="ew-dialog-title">{spec.name}</h2><p className="ew-lead">雾松清场后改走此路，讨伐{spec.boss}，再选择远征终点。</p><div className="ew-dossier"><span>地形与敌人</span><p>{route==='nest'?'蜜洼会拖慢追兵，却不影响猎人。小心掠翅侧绕后的俯冲；巢母投下的种荚会先后爆开，振翅时贴近内圈。':'站稳折光台可以加速蓄力，但执镜侍会在你脚下点名。仪主的晶柱依次落下，双列重压要走中缝。'}</p><span>值得再来的战利品</span><p>{TROPHIES[route].map(id=>`${SPOILS[id].name}（${styles[id]}）`).join(' → ')}。两件集齐后每胜额外三枚余烬。</p></div></>}

export function FinalePrize({id,active,equip,again,leave}:{
  id:FinaleItem;
  active:SpoilId|null; equip:()=>void; again:()=>void; leave:()=>void
}) {
  return <section className="ew-stag-prize" data-stag-prize={id==='antler'?'':undefined} data-prize={id}>
    <div className="ew-stag-item"><img src={`/art/codex-${id}.webp`} alt=""/>
      <div><small>{id==='antler'?'鹿王首胜':id==='whistle'?'渡火鸦首胜':'渡火鸦再胜'} · 已收藏{spoilsVault.sessionOnly()?'（仅本次会话）':''}</small><h3>{SPOILS[id].name}</h3><p>{SPOILS[id].rule}</p>{id==='antler'&&<p>旧渡口已开。下次清完第二区，可循芦絮去猎渡火鸦。</p>}</div>
    </div>
    <p className="ew-stag-current">当前战利品 <b>{active?SPOILS[active].name:'未佩戴'}</b>{active&&<> · {SPOILS[active].rule}</>}</p>
    <div className="ew-stag-actions"><button onClick={equip}>装备{SPOILS[id].name}并再出猎</button><button onClick={again}>沿用原装备再出猎</button><button onClick={leave}>返回营地</button></div>
  </section>
}
