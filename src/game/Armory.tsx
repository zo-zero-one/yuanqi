import { useId, useRef, useState, type CSSProperties } from 'react'
import { Anvil, ArrowRight, Check, Crosshair, Eclipse, Feather, Flame, Snowflake, Sparkles, Zap } from 'lucide-react'
import { ARMAMENTS, ELEMENTS } from './arsenal'
import { ARTS } from './skills'
import { BOW_SKILLS, WHEEL_SKILLS, FORMS, FORM_RULES, skillFor, weaponName } from './forms'
import type { BowSkill, ElementId, FrameId, WheelSkill } from './types'
import { BellCabinet } from './BellCabinet'
import { TrophyCabinet } from './TrophyCabinet'
import { FROST_WEAVE_HINT } from './antler'
import { charmVault } from './charmVault'
import { spoilsVault } from './spoilsVault'
import type { HuntTarget } from './huntTarget'
import './armory.css'

export const KIT_MARK = { cinder:Flame, rime:Snowflake, arc:Zap }
const codes = { cinder:'01 · EMBER', rime:'02 · RIME', arc:'03 · VOLT' }
function Plate({ id }: {id:ElementId}) {
  const arc=id==='arc', ice=id==='rime', metal=ice?'#a8d9dc':arc?'#ceb6e8':'#d99866'
  const wing=ice?'M-6 -13 -41 -32 -61 -60 -73 -77 -75 -41 -59 -12 -23 6 -4 4Z':arc?'M-4 -16 -33 -38 -50 -56 -70 -68 -61 -31 -42 -22 -30 -10 -51 -15 -70 -36 -62 -11 -24 9 -4 4Z':'M-4 -12 -30 -21 -64 -54 -72 -58 -62 -26 -33 -2 -4 7Z'
  return <svg className="ew-plate" viewBox="0 0 340 140" aria-hidden="true"><g fill="none" stroke="currentColor" opacity=".18"><path d="M12 21h37m-37-5v15m279 92h37m0-10v15M12 120h40m245-99h31"/><circle cx="170" cy="70" r="50" strokeDasharray="2 6"/><path d="M76 71h188" strokeDasharray="1 7"/></g><g transform="translate(163 71) rotate(54) scale(.71)"><path d="M-69 -55 0 40 69 -55" fill="none" stroke="#eee4cb" strokeWidth="1.5"/>{[-1,1].map(s=><g key={s} transform={`scale(${s} 1)`}><path d={wing} fill="#304247" stroke={metal} strokeWidth="2.5"/><path d="m-11 -9-26-13-25-26 24 33 27 14z" fill={metal}/>{ice&&<path d="m-46 -27 -7 -30 13 25z" fill="#c5fcfa"/>}{arc&&<path d="m-24 -9 -19 -11 9 8 -13 -3 23 13" fill="none" stroke="#e4b6ff" strokeWidth="2"/>}</g>)}<path d="M-3 -68 3 -68 9 -8 6 19 1 64 -9 71 -7 29 -12 12 -8 -9Z" fill="#69483b" stroke={metal} strokeWidth="2"/><path d="M0 -79 4 -65 2 17 -2 29 -4 -65Z" fill={metal}/><path d="m0 -20 8 14-8 16-8-16z" fill="#15282a" stroke={metal} strokeWidth="2.5"/><path d="m0 -12 3 7-3 7-3-7z" fill={metal}/><path d="m-6 33 8 4m-8 5 7 4m-8 6 7 4" stroke="#c0aa88" strokeWidth="2.5"/></g></svg>
}
const wheels = {
  cinder: {
    en:'SOLAR TALON', count:3, angle:-12, tip:'#ffe3a6', base:'#8c422d',
    edge:'M-17-32 Q-2-54 30-58 C20-49 17-43 17-38 Q37-41 52-54 C39-26 20-17 4-19 L-7-24Z',
    bevel:'M-12-31 Q7-46 24-52 L9-33 Q29-34 41-43 Q22-23 2-24Z',
    rune:'M-5-30 Q9-40 17-41 M3-29 Q11-33 15-33',
    action:'用飞出的主刃三次击中同一目标，引爆周围兽群。', hint:'把耐打的目标当引线，再横移，让回刃经过它身后的敌人。',
  },
  rime: {
    en:'GLACIAL IRIS', count:6, angle:0, tip:'#e3ffff', base:'#477f91',
    edge:'M-14-29 -18-42 -9-38 0-60 8-44 18-48 15-32 6-23 -5-23Z',
    bevel:'M-12-33 -6-32 0-55 2-35 14-44 10-33 2-27Z',
    rune:'M0-52 0-34 -5-28 M0-34 7-38',
    action:'飞出的主刃留下寒印、减缓敌人；贴近后用震荡碎冰。', hint:'先分头标记逼近的敌人，等它们聚到身边再按 E。',
  },
  arc: {
    en:'FULGUR ORBIT', count:4, angle:17, tip:'#f6ddff', base:'#695082',
    edge:'M-18-25 -21-39 1-49 -4-39 19-59 11-39 28-44 10-24 5-30 -5-22Z',
    bevel:'M-15-30 -16-36 -3-43 -8-32 12-50 4-34 20-39 8-28 7-33Z',
    rune:'M-11-30 0-36 -3-30 8-37',
    action:'闪避后，三秒内用主刃命中，让电弧跳向最多两个邻敌。', hint:'侧闪改变回刃的路径，再向聚在一起的敌人掷出带电主刃。',
  },
} as const

function MoonPlate({id}:{id:ElementId}) {
  const uid=useId(), blade=wheels[id], tint=ARMAMENTS[id].color
  return <svg className="ew-plate ew-wheel-plate" viewBox="0 0 340 140" aria-hidden="true">
    <defs><linearGradient id={uid} x1="0" y1="0" x2=".75" y2="1" gradientUnits="objectBoundingBox"><stop stopColor={blade.tip}/><stop offset=".32" stopColor={tint}/><stop offset=".59" stopColor={blade.base}/><stop offset="1" stopColor="#1b3036"/></linearGradient></defs>
    <g fill="none" stroke="currentColor" strokeWidth=".7" opacity=".43"><path d="M17 70h70m166 0h70M31 65v10m278-10v10" strokeDasharray="12 3 1 3"/><path d="M48 48h29l13 12h13m135 24h15l13 12h24"/><circle cx="48" cy="48" r="2"/><circle cx="290" cy="96" r="2"/></g>
    <g transform="translate(170 70)">
      <g fill="none" stroke="currentColor"><circle r="64" opacity=".27" strokeDasharray="1 4"/><circle r="61" opacity=".29" strokeDasharray="28 100"/>{[0,90,180,270].map(a=><path key={a} transform={`rotate(${a})`} d="m0-65 2-3-2-2-2 2z" fill="currentColor" stroke="none"/>)}</g>
      <circle r="28" fill="none" stroke="#0a191e" strokeWidth="12"/><circle r="32" fill="none" stroke={tint} strokeWidth="1.6"/>
      {Array.from({length:blade.count},(_,i)=><g key={i} transform={`rotate(${blade.angle+i*360/blade.count})`} strokeLinejoin="round">
        <path d={blade.edge} fill={`url(#${uid})`} stroke={blade.tip} strokeWidth="1.15"/><path d={blade.bevel} fill="#162b35" fillOpacity=".72"/>
        <path d={blade.rune} fill="none" stroke={blade.tip} strokeWidth="1.1"/><path d="m-3-26 3-3 3 3-3 3z" fill={tint}/>
      </g>)}
      <g fill="none" stroke={tint}><circle r="21.5" strokeWidth="2"/><circle r="18.5" opacity=".65" strokeDasharray="2 4"/></g>
      <g fill={blade.tip} stroke={tint} strokeWidth="1">{id==='cinder'?<path d="M6-11C3-6-1-5 1-1c2-1 4-3 5-6 5 9 2 15-5 17-7-1-10-6-8-11 0 4 2 5 3 5-2-7 3-11 10-15Z"/>:id==='rime'?<path d="m0-13 6 12-6 13-6-13z M-12-1l6-2v4z M12-1 6 1v-4z"/>:<path d="m7-13-13 14h6l-6 12L8-3H2Z"/>}</g>
    </g>
  </svg>
}

export function Armory({current,currentFrame,currentBowSkill,currentWheelSkill,equip,cancel,target,onMark}:{target:HuntTarget;onMark:(id:HuntTarget)=>void;current:ElementId;currentFrame:FrameId;currentBowSkill:BowSkill;currentWheelSkill:WheelSkill;equip:(id:ElementId,frame:FrameId,bow:BowSkill,wheel:WheelSkill)=>void;cancel:()=>void}) {
  const [id,setId]=useState(current), [frame,setFrame]=useState(currentFrame), [bowSkill,setBowSkill]=useState(currentBowSkill), [wheelSkill,setWheelSkill]=useState(currentWheelSkill)
  const cabinets = useRef<HTMLDivElement>(null)
  function showCabinets() {
    cabinets.current?.focus({ preventScroll: true })
    cabinets.current?.scrollIntoView({ block: 'start' })
  }
  const kit=ARMAMENTS[id], spec=frame==='bow'?kit:wheels[id], form=skillFor(frame,bowSkill,wheelSkill), name=weaponName(frame,id), Mark=KIT_MARK[id]
  const sameWeapon=current===id&&currentFrame===frame, sameSkill=frame==='wheel'?currentWheelSkill===wheelSkill:currentBowSkill===bowSkill
  const kiln=frame==='wheel'&&wheelSkill==='moonKiln'
  return <div className="ew-armory" style={{'--kit':kit.color} as CSSProperties}>
    <div className="ew-eyebrow"><i/> HUNTER’S WORKSHOP</div><h2 id="ew-dialog-title">猎装工坊</h2>
    <p className="ew-lead">先试选武器、元素与武技，确认装备后才更换。护符与战利品可在藏柜摘戴或追踪。</p>
    <button type="button" className="ew-cabinet-link" onClick={showCabinets}>查看藏柜与寻猎目标 ↓</button>
    <div className="ew-forge-frames" role="group" aria-label="选择武器形态">{(['bow','wheel'] as const).map(k=>{const Icon=k==='bow'?Crosshair:Eclipse;return <button type="button" key={k} data-frame-choice={k} aria-pressed={frame===k} onClick={()=>setFrame(k)}><Icon size={17} aria-hidden="true"/>{FORMS[k].name}</button>})}</div>
    <div className="ew-forge-list" role="group" aria-label="选择猎装">{ELEMENTS.map(k=>{const M=KIT_MARK[k];return <button type="button" key={k} aria-pressed={id===k} onClick={()=>setId(k)} data-kit={k}><M size={17}/><span>{weaponName(frame,k)}</span>{currentFrame===frame&&current===k&&<Check size={12} aria-label="已装备"/>}</button>})}</div>
    <div className="ew-forge-blueprint"><small>FIELD ARMOURY <i>/</i> {codes[id]}</small>{frame==='bow'?<Plate id={id}/>:<MoonPlate id={id}/>}<span>{spec.en}</span></div>
    <div className="ew-forge-spec"><Mark size={20}/><h3>{name}</h3><strong>{kit.role}</strong></div>
    <p className="ew-kit-rule">{spec.action}</p><p className="ew-kit-tip">猎人笔记　{spec.hint}</p>
    <section className="ew-forge-skill" aria-label="武器武技">
      <div className="ew-skill-heading"><b>Q · 武器武技</b><small>{frame==='bow'?'猎弩三系通用':'环刃专用'}</small></div>
      {frame==='bow'&&<div className="ew-skill-choices" role="group" aria-label="选择猎弩武技">{(Object.keys(BOW_SKILLS) as BowSkill[]).map(key=>{const Icon=key==='starRain'?Sparkles:Feather;return <button key={key} type="button" data-bow-skill={key} aria-pressed={key===bowSkill} onClick={()=>setBowSkill(key)}><Icon size={16} aria-hidden="true"/>{BOW_SKILLS[key].skill}</button>})}</div>}
      {frame==='wheel'&&<div className="ew-skill-choices" role="group" aria-label="选择环刃武技">{(Object.keys(WHEEL_SKILLS) as WheelSkill[]).map(key=>{const Icon=key==='recall'?Eclipse:Anvil;return <button key={key} type="button" data-wheel-skill={key} aria-pressed={key===wheelSkill} onClick={()=>setWheelSkill(key)}><Icon size={16} aria-hidden="true"/>{WHEEL_SKILLS[key].skill}</button>})}</div>}
      {kiln?<figure className="ew-plume-plate ew-kiln-plate">
        <img src="/art/moon-kiln.webp" width="864" height="576" alt="悬月铸轮猎具原画：三瓣黑陶炉颚、银月刃与琥珀炉印"/>
        <figcaption><small>猎具图版 · 03</small><strong>引月或合炉</strong><p>{form.skillHint}</p></figcaption>
      </figure>:frame==='bow'&&bowSkill==='reversePlume'?<figure className="ew-plume-plate">
        <img src="/art/reverse-plume.webp" width="864" height="576" alt="左侧是闭合的铜翎，右侧是同件猎具展开的青釉羽扇"/>
        <figcaption><small>猎具图版 · 02</small><strong>落翎与回扫</strong><p>{form.skillHint}</p></figcaption>
      </figure>:<p className="ew-skill-note">{frame==='wheel'&&<b>{form.skill}　</b>}{form.skillHint}</p>}
    </section>
    <dl className="ew-forge-moves" aria-label="出招手记">
      <dt>点按</dt><dd>跟着射速点按，出手间隔不超过 {FORM_RULES.window} 秒，第三拍打出收招。</dd>
      <dt>长按</dt><dd>按住连射满 {FORM_RULES.charge} 秒，松手{frame==='bow'?'追加蓄力箭':'追加蓄力掷轮'}。</dd>
      {kiln&&<><dt>炉印</dt><dd>每拍轮缘只要命中就亮一印，最多两印。炉印越多，引月切回的路径越宽。</dd><dt>收招</dt><dd>等按钮变为「回收」，再按 Q 引月；若敌人在炉心，就不按，等它合炉。</dd></>}
      <dt>烬返</dt><dd>完美闪避后，普攻三倍贯穿；或先按 Q，无视冷却，追加一圈震击打断蓄力。两者择一。{kiln&&'有炉时 Q 只管收轮，不消耗烬返。'}</dd>
      <dt>满印</dt><dd><b>R · {ARTS[id].name}</b>　{ARTS[id].hint}</dd>
    </dl>
    <div className="ew-forge-actions"><button type="button" onClick={cancel}>取消预览</button><button type="button" className="ew-forge-equip" onClick={()=>equip(id,frame,bowSkill,wheelSkill)}><Anvil size={17}/>{sameWeapon?(sameSkill?'保持装备，返回营地':'装备'+form.skill):'装备'+name}<ArrowRight size={16}/></button></div>
    <div className="ew-forge-cabinets" ref={cabinets} tabIndex={-1} aria-label="猎装藏柜">
      <GearCabinets target={target} onMark={onMark}/>
    </div>
  </div>
}

export function GearCabinets({ target, onMark, expanded = false }: {
  target: HuntTarget; onMark: (id: HuntTarget) => void; expanded?: boolean
}) {
  const [charms, setCharms] = useState(charmVault.read), [spoils, setSpoils] = useState(spoilsVault.read)
  const tracking = { target, onMark, owned: spoils.owned, charm: charms.active, trophy: spoils.active }
  return <>
    {charms.active==='shuttle' && spoils.active==='antler' && <p className="ew-hunt-note"><strong>星角回步</strong>　{FROST_WEAVE_HINT}</p>}
    <BellCabinet {...tracking} cabinet={charms} onWear={id=>setCharms(charmVault.wear(id))}/>
    <TrophyCabinet expanded={expanded} {...tracking} cabinet={spoils} onWear={id=>setSpoils(spoilsVault.wear(id))}/>
  </>
}
