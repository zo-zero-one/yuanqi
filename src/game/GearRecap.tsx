import { Archive, ChevronRight } from 'lucide-react'
import { itemArt, itemName, type HuntItem } from './huntTarget'
import type { GearResult } from './gearResults'
import './gear-recap.css'

const effects: Record<HuntItem, [label: string, hint: string]> = {
  bell: ['萤种引爆', '完美闪避后，回身用主击穿过萤种。'],
  shuttle: ['星线越线', '横移后再次蓄满命中，再把追兵引过星线。'],
  plume: ['羽震命中', '完美闪避后震荡，让外圈飞羽扫到敌人。'],
  shell: ['蜜壳抵伤', '贴近敌人震荡结壳，护壳能挡下次受击。'],
  lens: ['折射命中', '等两名敌人靠近，再蓄满打中其中一名。'],
  facetguard: ['碎晶命中', '受伤后引敌近身，再震荡震碎晶片。'],
  tidehook: ['横避追击','引影狼锁定后横走出带，再回身射中它。'],
  whistle: ['成功引敌','完闪时，让另一只正在追击的影狼靠近起点。'],
  antler: ['角扣重击命中', '蓄满命中后绕侧拾角，再点一次主击。'],
}

export function GearRecap({ rows, weaves, openCabinet }: { weaves: number; rows: GearResult[]; openCabinet: () => void }) {
  return <section className="ew-gear-recap" aria-labelledby="ew-recap-title">
    <header><h3 id="ew-recap-title">配装复盘</h3>
      <button type="button" onClick={openCabinet}><Archive size={15}/>前往藏柜<ChevronRight size={14}/></button>
    </header>
    {rows.length ? <ul>{rows.map(({ id, worn, count }) => {
      const [label, hint] = effects[id]
      return <li key={id} data-gear-result={id}>
        <img src={itemArt(id)} width="48" height="48" alt=""/>
        <div><strong>{itemName(id)}</strong>{!worn && <small>本局已换下</small>}
          <p>{label}</p></div>
        <b>{count}<span> 次</span></b>
        {count === 0 && worn && <p className="ew-recap-hint">{hint}</p>}
      </li>
    })}</ul> : <p className="ew-recap-empty">此役未佩戴护符或战利品。去藏柜可以标记想找的装备。</p>}
    {weaves > 0 && <p className="ew-weave-result">星角回步 · 成功追击 <b>{weaves}</b> 次</p>}
  </section>
}
