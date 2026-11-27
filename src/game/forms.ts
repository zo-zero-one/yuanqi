import { ARMAMENTS } from './arsenal'
import { KILN } from './kiln'
import type { BowSkill, ElementId, FrameId, Shot, Technique, WheelSkill } from './types'

export const FORMS = {
  bow: {name:'猎弩', skill:'星雨钉阵', skillHint:'在最近敌人脚下钉下星标，延迟落下两阵星雨。', cd:4.8},
  wheel: {name:'镜月环刃', skill:'镜轮回潮', skillHint:'震击身边的敌人，立即收回所有飞出的环刃。横移可改变回程路线。', cd:3.8},
} as const
export const BOW_SKILLS = {
  starRain:{...FORMS.bow,short:'星雨'},
  reversePlume:{skill:'回翎扇阵',short:'回翎',skillHint:'按一次 Q 在脚下落翎，2.5 秒内移开 3 米，羽扇会朝旧落点回扫。把追兵引进扇面；站着不动只会收翎。',cd:4.8},
} as const
export const WHEEL_SKILLS={
  recall:{...FORMS.wheel,short:'回潮'},
  moonKiln:{skill:'悬月铸轮',short:'架炉',skillHint:'向最近敌人架炉，炉缘两拍可蓄印。再按 Q 引月切回你的位置；不收轮则三瓣合拢，击打炉心。',cd:KILN.cd},
} as const
export const asWheelSkill=(value:unknown):WheelSkill=>value==='moonKiln'?'moonKiln':'recall'
export const skillFor=(frame:FrameId,bowSkill:BowSkill='starRain',wheelSkill:WheelSkill='recall')=>frame==='wheel'?WHEEL_SKILLS[wheelSkill]:BOW_SKILLS[bowSkill]
export const asBowSkill=(value:unknown):BowSkill=>value==='reversePlume'?'reversePlume':'starRain'
export const PLUME={life:2.5,travel:3,radius:4.5,halfAngle:50*Math.PI/180,damage:46} as const
const wheels:Record<ElementId,string>={cinder:'焰纹月轮',rime:'霜棱月轮',arc:'鸣雷月轮'}
export const weaponName=(frame:FrameId,element:ElementId)=>frame==='wheel'?wheels[element]:ARMAMENTS[element].name
export const asFrame=(raw:unknown):FrameId=>raw==='wheel'?'wheel':'bow'
export function primaryRadius(frame:FrameId,counter:boolean,flourish?:Shot['flourish'],antler=false) {
  return (frame==='wheel'?.31:counter?.33:.14)+(antler?.1:0)+(flourish?.1:0)
}
export function isReleasedPrimary(shot:Shot) {
  return shot.primary && shot.flourish==='release' && shot.wheel!=='back'
}
export const FORM_RULES={wheelDamage:.86,starDamage:26,recallDamage:36,charge:.85,window:.78,starRadius:2.8,recallRadius:3.4,reverseRadius:4.2,wheelRange:9,returnScale:.45} as const
export const newTechnique=():Technique=>({held:0,beat:0,window:0,buffer:0,skillCd:0,stars:[]})
