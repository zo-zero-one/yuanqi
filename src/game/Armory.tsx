import { useState, type CSSProperties } from 'react'
import { Anvil, ArrowRight, Check, Flame, Snowflake, Zap } from 'lucide-react'
import { ARMAMENTS, ELEMENTS } from './arsenal'
import { ARTS } from './skills'
import type { ElementId } from './types'
import './armory.css'

export const KIT_MARK = { cinder:Flame, rime:Snowflake, arc:Zap }
const codes = { cinder:'01 · EMBER', rime:'02 · RIME', arc:'03 · VOLT' }
function Plate({ id }: {id:ElementId}) {
  const arc=id==='arc', ice=id==='rime', metal=ice?'#a8d9dc':arc?'#ceb6e8':'#d99866'
  const wing=ice?'M-6 -13 -41 -32 -61 -60 -73 -77 -75 -41 -59 -12 -23 6 -4 4Z':arc?'M-4 -16 -33 -38 -50 -56 -70 -68 -61 -31 -42 -22 -30 -10 -51 -15 -70 -36 -62 -11 -24 9 -4 4Z':'M-4 -12 -30 -21 -64 -54 -72 -58 -62 -26 -33 -2 -4 7Z'
  return <svg className="ew-plate" viewBox="0 0 340 140" aria-hidden="true"><g fill="none" stroke="currentColor" opacity=".18"><path d="M12 21h37m-37-5v15m279 92h37m0-10v15M12 120h40m245-99h31"/><circle cx="170" cy="70" r="50" strokeDasharray="2 6"/><path d="M76 71h188" strokeDasharray="1 7"/></g><g transform="translate(163 71) rotate(54) scale(.71)"><path d="M-69 -55 0 40 69 -55" fill="none" stroke="#eee4cb" strokeWidth="1.5"/>{[-1,1].map(s=><g key={s} transform={`scale(${s} 1)`}><path d={wing} fill="#304247" stroke={metal} strokeWidth="2.5"/><path d="m-11 -9-26-13-25-26 24 33 27 14z" fill={metal}/>{ice&&<path d="m-46 -27 -7 -30 13 25z" fill="#c5fcfa"/>}{arc&&<path d="m-24 -9 -19 -11 9 8 -13 -3 23 13" fill="none" stroke="#e4b6ff" strokeWidth="2"/>}</g>)}<path d="M-3 -68 3 -68 9 -8 6 19 1 64 -9 71 -7 29 -12 12 -8 -9Z" fill="#69483b" stroke={metal} strokeWidth="2"/><path d="M0 -79 4 -65 2 17 -2 29 -4 -65Z" fill={metal}/><path d="m0 -20 8 14-8 16-8-16z" fill="#15282a" stroke={metal} strokeWidth="2.5"/><path d="m0 -12 3 7-3 7-3-7z" fill={metal}/><path d="m-6 33 8 4m-8 5 7 4m-8 6 7 4" stroke="#c0aa88" strokeWidth="2.5"/></g></svg>
}
export function Armory({current,equip}:{current:ElementId;equip:(id:ElementId)=>void}){
  const [id,set]=useState(current),kit=ARMAMENTS[id],Mark=KIT_MARK[id]
  return <div className="ew-armory" style={{'--kit':kit.color} as CSSProperties}><div className="ew-eyebrow"><i/> HUNTER’S WORKSHOP</div><h2 id="ew-dialog-title">猎装工坊</h2><p className="ew-lead">三把弩，三种出手时机。点选查看，整备后从营地出征。</p><div className="ew-forge-list" role="group" aria-label="选择猎装">{ELEMENTS.map(k=>{const M=KIT_MARK[k];return <button type="button" key={k} aria-pressed={id===k} onClick={()=>set(k)} data-kit={k}><M size={17}/><span>{ARMAMENTS[k].name}</span>{current===k&&<Check size={12} aria-label="已装备"/>}</button>})}</div><div className="ew-forge-blueprint"><small>FIELD ARMOURY <i>/</i> {codes[id]}</small><Plate id={id}/><span>{kit.en}</span></div><div className="ew-forge-spec"><Mark size={20}/><h3>{kit.name}</h3><strong>{kit.role}</strong></div><p className="ew-kit-rule">{kit.action}</p><p className="ew-kit-tip">猎人笔记　{kit.hint}</p><p className="ew-kit-rule"><b>R · {ARTS[id].name}</b>　{ARTS[id].hint}</p><button className="ew-forge-equip" onClick={()=>equip(id)}><Anvil size={17}/>{current===id?'保持装备，返回营地':'装备'+kit.name}<ArrowRight size={16}/></button></div>
}
