import { FORM_RULES, PLUME } from './forms'
import { KILN } from './kiln'
import { trainedDamage, type Focus, type Training } from './training'
import type { BowSkill, FrameId, WheelSkill } from './types'

export const HEALTH_PER_LEVEL = 15
// Each of the three areas begins at its own expedition level.
export const runLevel = (stage:number) => stage + 1

export function directDamage(base:number, source:Focus, training:Training|undefined, level:number) {
  return trainedDamage(base,source,training) * (1 + (level-1) * .10)
}

type SkillSegment = { label:string; base:number; count:number }
const segments:Record<BowSkill|WheelSkill,readonly SkillSegment[]> = {
  starRain:[{label:'星雨',base:FORM_RULES.starDamage,count:2}],
  reversePlume:[{label:'扇扫',base:PLUME.damage,count:1}],
  recall:[{label:'回潮',base:FORM_RULES.recallDamage,count:1}],
  moonKiln:[
    {label:'炉缘',base:KILN.beatDamage,count:2},
    {label:'引月',base:KILN.drawDamage,count:1},
    {label:'合炉',base:KILN.closeDamage,count:1},
  ],
}

export function skillSegments(frame:FrameId, bow:BowSkill='starRain', wheel:WheelSkill='recall') {
  return segments[frame==='bow' ? bow : wheel]
}
