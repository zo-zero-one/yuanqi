import { LINK, LINK_FINISHES, LINK_STYLES, type HuntLink, type LinkFinish, type LinkStyle } from './huntLink'
import { TRAINING_FOCUS, type Focus } from './training'

function focusEffect(focus:Focus) {
  return focus==='weapon' ? `收招伤害 +${LINK.weaponDamage}` : `武技冷却 −${LINK.skillRefund} 秒`
}

type Choices<K extends string> = {
  label:string; hint:string; entries:Record<K,{name:string;hint:string}>; value:K; onPick:(value:K)=>void
}

function ChoiceRow<K extends string>({label,hint,entries,value,onPick}:Choices<K>) {
  return <fieldset className="ew-link-choice"><legend>{label}</legend><p>{hint}</p>
    <div className="ew-finales">{(Object.keys(entries) as K[]).map(id=>
      <button type="button" key={id} data-link-option={id} aria-pressed={id===value} onClick={()=>onPick(id)}>
        <strong>{entries[id].name}</strong><small>{entries[id].hint}</small>
      </button>)}</div></fieldset>
}

export function StyleChoice({value,focus,onPick}:{value:LinkStyle;focus:Focus;onPick:(id:LinkStyle)=>void}) {
  return <ChoiceRow label="联携猎式" hint={`三秒内追中同一敌人。${TRAINING_FOCUS[focus].name} · ${focusEffect(focus)}。领取遗物时习得。`} entries={LINK_STYLES} value={value} onPick={onPick}/>
}

export function FinishChoice({value,style,onPick}:{value:LinkFinish;style:LinkStyle;onPick:(id:LinkFinish)=>void}) {
  return <ChoiceRow label={`${LINK_STYLES[style].name} · 终战收招`} hint="选一项叠加到现有猎式，随遗物带入终战。" entries={LINK_FINISHES} value={value} onPick={onPick}/>
}

export function linkSnapshot(link:HuntLink|undefined,time:number) {
  if (!link) return null
  return {style:link.style,finish:link.finish,uses:link.uses,left:Math.max(0,(link.mark?.until??0)-time),
    hit:link.last!==undefined && time-link.last<1.2}
}

type ActiveLink = NonNullable<ReturnType<typeof linkSnapshot>>

export function LinkStrip({link,focus}:{link:ActiveLink;focus:Focus}) {
  const draw=link.style==='drawFirst'
  const damage=(focus==='weapon'?LINK.weaponDamage:0)+(link.finish==='pursuit'?LINK.pursuitDamage:0)
  const result=link.finish==='escape'?'闪避就绪':damage ? `追伤 +${damage}` : `武技 −${LINK.skillRefund}s`
  const cue=link.left>0 ? (draw?'武技追印':'满蓄追印') : link.hit ? result : draw?'满蓄起手':'武技起手'
  return <div className="ew-kit-strip ew-link-strip" data-link-uses={link.uses} data-marked={link.left>0}>
    <b>{LINK_STYLES[link.style].name}</b><span>{cue}</span><small>{link.left>0?`${link.left.toFixed(1)} 秒`:`×${link.uses}`}</small>
  </div>
}

export function LinkRecap({link,focus,detail=false}:{link:ActiveLink;focus:Focus;detail?:boolean}) {
  return <p className="ew-fork-award" data-link-total={link.uses}><b>{LINK_STYLES[link.style].name}{link.finish && ' · '+LINK_FINISHES[link.finish].name}</b>
    {'　完成联携 '+link.uses+' 次'}{detail && <><br/>{LINK_STYLES[link.style].hint} 时限 {LINK.window} 秒。{focusEffect(focus)}。{link.finish && LINK_FINISHES[link.finish].hint}</>}
  </p>
}
