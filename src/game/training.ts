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
