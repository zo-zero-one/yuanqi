import { Crosshair, Flame, ShieldHalf, Snowflake, Zap } from 'lucide-react'
import { ARMAMENTS } from './arsenal'
import { weaponName } from './forms'
import { FIELD } from './field'
import type { State } from './types'
import './field-hud.css'

const kitMark={cinder:Flame,rime:Snowflake,arc:Zap}
const short={cinder:'三箭引爆',rime:'寒印＋震荡',arc:'闪避充电'}
const directions=['北','东北','东','东南','南','西南','西','西北']
export function fieldSnapshot(s:State){
  const b=s.beacon, guard=s.enemies.find(e=>e.elite&&e.hp>0),dx=b?b.x-s.player.x:0,dz=b?b.z-s.player.z:0, distance=Math.hypot(dx,dz)
  return {frame:s.frame,element:s.element,procs:s.mastery.procs,breaks:s.mastery.breaks,beacons:s.mastery.beacons,charge:s.arcReady,surge:s.surge,guard:guard?guard.guard:null,
    lamp:b?{lit:b.lit,progress:Math.round(b.progress*100),near:distance<=b.radius,dir:directions[(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))+8)%8]}:null}
}
export type Tactics=ReturnType<typeof fieldSnapshot>
export function LoadoutStrip({f}:{f:Tactics}){const Icon=kitMark[f.element];return <div className="ew-kit-strip" style={{color:ARMAMENTS[f.element].color}}><Icon aria-hidden="true"/><b>{weaponName(f.frame,f.element)}</b><small>{f.charge>0?`已充电 ${f.charge.toFixed(1)}s`:f.frame==='wheel'&&f.element==='cinder'?'三击引爆':short[f.element]}</small></div>}
export function FieldNotes({f}:{f:Tactics}){const b=f.lamp;return <div className="ew-tactics">{b&&<div className={'ew-beacon-line'+(b.lit?' is-lit':'')} data-beacon={b.lit?'lit':b.near?'inside':'away'}><Crosshair aria-hidden="true"/><b>{b.lit?'灯台已燃':b.near?'守住灯圈':`青焰灯台 · ${b.dir}`}</b><small>{f.surge>0?`疾射 ${Math.ceil(f.surge)}s`:b.lit?'已领取':b.near||b.progress>0?b.progress+'%':'可选'}</small>{!b.lit&&<i style={{width:b.progress+'%'}}/>}</div>}{f.guard!==null&&<div className="ew-shield-line"><ShieldHalf aria-hidden="true"/><b>{f.guard>0?'盾面已破':'盾誓岩卫'}</b><small>{f.guard>0?`${f.guard.toFixed(1)}s`:'绕侧 / 震荡'}</small></div>}</div>}
export const encounterTip=`青焰灯台是可选目标。敌人尚在时守圈 ${FIELD.dwell} 秒：恢复 ${FIELD.heal} 生命、获得 ${FIELD.surge} 秒疾射。盾誓岩卫只挡正面；绕侧、贴近震荡或烬返普攻都能应对。`
