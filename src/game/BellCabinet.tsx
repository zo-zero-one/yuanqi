import { Archive, MapPin } from 'lucide-react'
import { charmVault, loadoutOf, type CharmId } from './charmVault'
import { charmIds, charms } from './CharmDetails'
import { HuntMark, type HuntMarkProps } from './HuntMark'
import './bell.css'

export function BellCabinet({ cabinet, onWear, ...tracking }: HuntMarkProps & {
  cabinet: ReturnType<typeof charmVault.read>; onWear: (id: CharmId | null) => void
}) {
  return <div className="ew-charm-cabinet">
    <p className="ew-charm-slot">随身护符 · 一次只能佩戴一件</p>
    {charmIds.map((id, index) => {
      const item = charms[id], choice = loadoutOf(cabinet, id), worn = choice === 'worn', unseen = choice === 'unseen'
      const Icon = worn ? Archive : item.icon
      return <section key={id} className="ew-bell-cabinet" data-bell-vault={id === 'bell' ? choice : undefined} data-shuttle-vault={id === 'shuttle' ? choice : undefined} aria-label={`随身护符：${item.name}`}>
        <div className="ew-bell-portrait"><img src={item.art} width="640" height="640" alt=""/></div>
        <div className="ew-bell-entry"><span className="ew-bell-index">0{index + 1} <i/> {item.style}</span>
          <div className="ew-bell-heading"><h3>{item.name}</h3><span>{unseen ? '未寻获' : worn ? '已佩戴' : '已收存'}</span></div>
          <p>{item.rule}</p>
        </div>
        <div className="ew-bell-provenance"><MapPin size={14} aria-hidden="true"/><span>{item.source}{unseen && '。靠近拾取，清场自动收取。'}</span></div>
        {unseen ? <HuntMark id={id} {...tracking}/> : <button type="button" className="ew-bell-toggle" data-bell-toggle={id === 'bell' ? '' : undefined} data-shuttle-toggle={id === 'shuttle' ? '' : undefined} onClick={() => onWear(worn ? null : id)}><Icon size={15}/>{worn ? '摘下收存' : `佩戴${item.name}`}</button>}
      </section>
    })}
    {charmVault.sessionOnly() && <small className="ew-bell-local">本机存储不可用，选择仅在本次会话保留。</small>}
  </div>
}
