import { ARMAMENTS } from './arsenal'
import type { ElementId, FrameId, Technique } from './types'

export const FORMS = {
  bow: {name:'猎弩', skill:'星雨钉阵', skillHint:'在最近敌人脚下钉下星标，延迟落下两阵星雨。', cd:4.8},
  wheel: {name:'镜月环刃', skill:'镜轮回潮', skillHint:'震击身边的敌人，立即收回所有飞出的环刃。横移可改变回程路线。', cd:3.8},
} as const
const wheels:Record<ElementId,string>={cinder:'焰纹月轮',rime:'霜棱月轮',arc:'鸣雷月轮'}
export const weaponName=(frame:FrameId,element:ElementId)=>frame==='wheel'?wheels[element]:ARMAMENTS[element].name
export const asFrame=(raw:unknown):FrameId=>raw==='wheel'?'wheel':'bow'
export const FORM_RULES={charge:.85,window:.78,starRadius:2.8,recallRadius:3.4,reverseRadius:4.2,wheelRange:9,returnScale:.45} as const
export const newTechnique=():Technique=>({held:0,beat:0,window:0,buffer:0,skillCd:0,stars:[]})
