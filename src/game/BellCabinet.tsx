import { useState } from 'react'
import { Archive, BellRing, MapPin } from 'lucide-react'
import { bellVault } from './bellVault'
import { BELL } from './bell'
import './bell.css'

export function BellCabinet() {
  const [choice, setChoice] = useState(bellVault.read)
  const unseen = choice === 'unseen', worn = choice === 'worn'
  return <section className="ew-bell-cabinet" data-bell-vault={choice} aria-label="随身护符：棘羽铃">
    <div className="ew-bell-portrait"><img src="/art/thornwing-bell.webp" width="640" height="640" alt="金边蛾翼托起铜铃，铃下悬着一粒琥珀色萤种"/></div>
    <div className="ew-bell-entry"><span className="ew-bell-index">随身护符 <i/> 01</span>
      <div className="ew-bell-heading"><h3>棘羽铃</h3><span>{unseen ? '未寻获' : worn ? '已佩戴' : '已收存'}</span></div>
      <p>完美闪避后，萤种在起点停留 {BELL.life} 秒。主箭或飞出的主刃穿种引爆，只伤半径 {BELL.radius} 米内的敌人。</p>
    </div>
    <div className="ew-bell-provenance"><MapPin size={14} aria-hidden="true"/><span>雾松哨境 · 首只棘铃蛾{unseen && '必掉。靠近拾取，清场自动收取。'}</span></div>
    {!unseen && <button type="button" className="ew-bell-toggle" data-bell-toggle="" onClick={() => setChoice(bellVault.wear(!worn))}>{worn ? <Archive size={15}/> : <BellRing size={15}/>} {worn ? '摘下收存' : '佩戴棘羽铃'}</button>}
    {bellVault.sessionOnly() && <small className="ew-bell-local">本机存储不可用，选择仅在本次会话保留。</small>}
  </section>
}
