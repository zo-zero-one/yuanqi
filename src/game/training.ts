export const TRAINING_MARKS = [0, 8, 30, 80] as const
export type Rank = 0 | 1 | 2 | 3

export function trainingRank(embers:number):Rank {
  if (!Number.isFinite(embers)) return 0
  if (embers>=TRAINING_MARKS[3]) return 3
  if (embers>=TRAINING_MARKS[2]) return 2
  return embers>=TRAINING_MARKS[1] ? 1 : 0
}

export const startingHealth=(rank:Rank)=>100+10*rank

export function nextTraining(embers:number) {
  const next=TRAINING_MARKS[trainingRank(embers)+1]
  return next===undefined ? '三阶已满' : `再结算 ${next-embers} 余烬升阶`
}

export type Focus = 'weapon' | 'technique'
export type Training = { rank: Rank; focus: Focus }
export const TRAINING_FOCUS = {
  weapon: { name:'兵刃专精', perRank:5 },
  technique: { name:'武技专精', perRank:8 },
} as const
export const asFocus=(v:unknown):Focus=>v==='technique'?'technique':'weapon'

export function trainedDamage(base:number,source:Focus,training?:Training) {
  if (!training || training.focus!==source) return base
  return base*(1+training.rank*TRAINING_FOCUS[source].perRank/100)
}
