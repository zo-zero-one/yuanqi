import { ARMAMENTS } from './arsenal'
import { enemyHealth } from './enemyHealth'
import { FORM_RULES, PLUME, skillFor, weaponName } from './forms'
import { KILN } from './kiln'
import { nextTraining, startingHealth, trainedDamage, trainingRank, TRAINING_FOCUS, TRAINING_MARKS, type Focus } from './training'
import type { BowSkill, ElementId, FrameId, Mode, WheelSkill } from './types'

type Props = { embers:number; focus:Focus; onTrain:(focus:Focus)=>void; frame:FrameId; element:ElementId; bowSkill:BowSkill; wheelSkill:WheelSkill; mode:Mode }
const format=(n:number)=>Number(n.toFixed(2)).toString()

export function TrainingPanel({embers,focus,onTrain,frame,element,bowSkill,wheelSkill,mode}:Props) {
  const rank=trainingRank(embers), training={rank,focus}
  const hit=trainedDamage(ARMAMENTS[element].damage,'weapon',training)*(frame==='wheel'?FORM_RULES.wheelDamage:1)
  const skill=(n:number)=>format(trainedDamage(n,'technique',training))
  const technique=skillFor(frame,bowSkill,wheelSkill)
  let move=skill(FORM_RULES.recallDamage)+' 范围伤害'
  if (frame==='bow') move=bowSkill==='starRain' ? skill(FORM_RULES.starDamage)+' × 2 段' : skill(PLUME.damage)+' 扇扫'
  else if (wheelSkill==='moonKiln') move=`炉缘 ${skill(KILN.beatDamage)} × 2，引月 ${skill(KILN.drawDamage)}，合炉 ${skill(KILN.closeDamage)}`
  return <section className="ew-training">
    <h2 id="ew-dialog-title">猎人修习</h2>
    <p data-training-rank={rank}>当前 {rank} 阶　·　出征生命 <strong>{startingHealth(rank)}</strong></p>
    <p>已结算 {embers} 余烬　·　{nextTraining(embers)}</p>
    <ol className="ew-training-marks" aria-label="修习里程">{TRAINING_MARKS.map(mark=>
      <li key={mark} aria-current={rank===trainingRank(mark)?'step':undefined}><b>{mark} 余烬</b><small>{startingHealth(trainingRank(mark))} 生命</small></li>)}</ol>
    <fieldset><legend>出征专精</legend>{(['weapon','technique'] as const).map(id=>
      <label key={id}><input type="radio" name="training-focus" value={id} checked={focus===id} onChange={()=>onTrain(id)}/>
        <b>{TRAINING_FOCUS[id].name}</b><span>每阶 +{TRAINING_FOCUS[id].perRank}%</span></label>)}</fieldset>
    <dl className="ew-training-loadout" aria-live="polite">
      <dt>{weaponName(frame,element)} · {frame==='bow'?'主箭':'去程'}</dt><dd>{format(hit)} 伤害</dd>
      <dt>{technique.skill}</dt><dd>{move}</dd>
    </dl>
    <p className="ew-lead">出征前可自由换修。兵刃强化箭与环刃，武技强化 Q 的直接命中。雾松清场后，两种专精分别让联携追加伤害或缩短武技冷却。余烬在胜利或失利时结算，主动回营会放弃本趟所得。</p>
    <p className="ew-training-foes">{mode==='hunt'?'标准':'梦魇'}敌方生命　<span>雾松影狼 {enemyHealth('hound',0,mode)}</span> · <span>祭坛盾卫 {enemyHealth('brute',1,mode)}</span> · <span>鹿王 {enemyHealth('stag',2,mode)}</span></p>
  </section>
}
