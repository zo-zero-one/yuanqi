import { FROST_HUNT } from './frostHunt'
import { primaryDamage, weaponDamage } from './relicGrowth'
import { enemyHealth, enemyHit, finalBossStats, regionalStats, type RegionalFoe } from './enemyStats'
import { routeOpponents, type OpponentPreview } from './routes'
import { skillFor, weaponName } from './forms'
import { directDamage, skillSegments } from './runGrowth'
import { nextTraining, startingHealth, trainingRank, TRAINING_FOCUS, TRAINING_MARKS, type Focus } from './training'
import type { BowSkill, ElementId, FrameId, Mode, WheelSkill } from './types'

type Props = { embers:number; focus:Focus; onTrain:(focus:Focus)=>void; frame:FrameId; element:ElementId; bowSkill:BowSkill; wheelSkill:WheelSkill; mode:Mode }
const format=(n:number)=>Number(n.toFixed(2)).toString()

function regionalRow(name:string,kind:RegionalFoe,stage:number,move:string,elite=false) {
  return {name,kind,stage,move,elite,damage:regionalStats(kind,stage,elite).damage}
}

function EnemyTable({mode}:{mode:Mode}) {
  const rows:(OpponentPreview & {stage:number})[]=[
    regionalRow('雾松影狼','hound',0,'冲锋'),
    regionalRow('雾松咒灵','hex',0,'咒灵弹'),
    regionalRow('雾松棘铃蛾','moth',0,'粉环'),
    regionalRow('第二区影狼','hound',1,'冲锋'),
    regionalRow('祭坛咒灵','hex',1,'咒灵弹'),
    regionalRow('巢穴棘铃蛾','moth',1,'粉环'),
    regionalRow('第二区织星司','weaver',1,'裁线'),
    regionalRow('第二区岩卫','brute',1,'重砸'),
    regionalRow('祭坛精英盾卫','brute',1,'重砸',true),
    ...[...routeOpponents.nest,...routeOpponents.vault].map(foe=>({...foe,stage:1})),
    {name:'霜冠鹿王',kind:'stag',stage:2,move:'冲锋',damage:finalBossStats.stag.charge},
    {name:'鹿王霜影',kind:'frostShade',stage:2,move:'侧射',damage:FROST_HUNT.sideDamage},
    {name:'渡火鸦',kind:'raven',stage:2,move:'掠袭',damage:finalBossStats.raven.rush},
  ]
  return <table className="ew-training-foes">
    <caption>{mode==='hunt'?'标准':'梦魇'}敌方强度</caption>
    <thead><tr><th scope="col">敌人</th><th scope="col">生命</th><th scope="col">招式</th><th scope="col">无减伤命中</th></tr></thead>
    <tbody>{rows.map(({name,move,kind,stage,elite,damage})=>
      <tr key={name}><th scope="row">{name}</th><td>{enemyHealth(kind,stage,mode,elite)}</td><td>{move}</td><td>{enemyHit(damage,mode)}</td></tr>
    )}</tbody>
  </table>
}

export function TrainingPanel({embers,focus,onTrain,frame,element,bowSkill,wheelSkill,mode}:Props) {
  const rank=trainingRank(embers), training={rank,focus}
  const hit=primaryDamage(frame,weaponDamage(element,training,false,1))
  const technique=skillFor(frame,bowSkill,wheelSkill)
  const move=skillSegments(frame,bowSkill,wheelSkill).map(({label,base,count})=>
    `${label} ${format(directDamage(base,'technique',training,1))}${count>1 ? ' × '+count : ''}`).join('，')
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
    <EnemyTable mode={mode}/>
  </section>
}
