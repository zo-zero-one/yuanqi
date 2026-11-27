import { Crosshair, Diamond, Flower2, Flame, ShieldHalf, Snowflake, Zap } from 'lucide-react'
import { cartResults, CART_LENGTH, roostSwarm } from './cart'
import { ARMAMENTS } from './arsenal'
import { FORM_RULES, weaponName } from './forms'
import { exposedCaster } from './shieldEscort'
import { FIELD } from './field'
import { routeGround } from './routes'
import { claspHint } from './prismClasp'
import { prismRails, orderResult } from './prismOrder'
import { LANDMARKS } from './landmarks'
import type { State } from './types'
import './field-hud.css'

const kitMark={cinder:Flame,rime:Snowflake,arc:Zap}
const short={cinder:'三箭引爆',rime:'寒印＋震荡',arc:'闪避充电'}
const directions=['北','东北','东','东南','南','西南','西','西北']
export const heading=(dx:number,dz:number)=>directions[(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))+8)%8]
export function fieldSnapshot(s:State){
  const b=s.beacon, guard=s.enemies.find(e=>e.elite&&e.hp>0),dx=b?b.x-s.player.x:0,dz=b?b.z-s.player.z:0, distance=Math.hypot(dx,dz)
  const m=s.landmark, tell=s.warnings.filter(w=>w.pattern==='pollen'||w.pattern==='lattice').sort((a,b)=>a.time-b.time)[0]?.pattern
  const device=m?{kind:m.kind,phase:m.phase,source:m.source,dir:heading(m.x-s.player.x,m.z-s.player.z)}:null
  const terrain=s.stage!==1||s.route==='classic'?null:s.route==='nest'?(s.enemies.some(e=>e.hp>0&&routeGround('nest',e.x,e.z)==='resin')?'resin':null):routeGround('vault',s.player.x,s.player.z)==='glass'?(s.terrainTone>=.35?'focused':'glass'):null
  const field=s.mirror, latest=field?.posts.filter(p=>p.broken).sort((a,b)=>b.at-a.at)[0],seal=s.warnings.find(w=>w.sealSide)?.sealSide, lordAlive=field&&s.enemies.some(e=>e.id===field.lord&&e.hp>0)
  const mirror=field?{left:field.posts[0].broken,right:field.posts[1].broken,window:lordAlive&&field.until>s.elapsed,seal,cause:latest&&s.elapsed-latest.at<2.4?latest.broken:null,lordAlive}:null
  const swarm=roostSwarm(s)
  const fireflies=swarm && {phase:swarm.phase,remaining:swarm.remaining,
    dir:heading(swarm.at.x-s.player.x,swarm.at.z-s.player.z),range:Math.round(Math.hypot(swarm.at.x-s.player.x,swarm.at.z-s.player.z))}
  const cart=s.cartOrder ? {
    defense:s.cart?.defense && s.elapsed-s.cart.defense.at<.9 ? s.cart.defense : undefined,
    status:s.cartOrder, moving:!!s.cart?.moving, shell:s.cart?.shell,
    progress:Math.round(100*(s.cart?.distance??0)/CART_LENGTH),
    dir:s.cart?heading(s.cart.x-s.player.x,s.cart.z-s.player.z):'',
    range:s.cart?Math.round(Math.hypot(s.cart.x-s.player.x,s.cart.z-s.player.z)):0,
    leg:(s.cart?.distance??0)<CART_LENGTH/2?1:2,
  } : null
  const o=s.prismOrder
  const prism=o && m && s.stage===1 && s.wave===2 ? {
    rail:o.rail, phase:o.phase, result:orderResult(o), dir:heading(m.x-s.player.x,m.z-s.player.z),
    range:Math.round(Math.hypot(m.x-s.player.x,m.z-s.player.z)), primed:m.phase==='primed',
  } : null
  const escort=s.escort && {phase:s.escort.phase,exposed:!!exposedCaster(s),charged:s.technique.held>=FORM_RULES.charge,
    shield:!guard?'已倒':guard.guard>0?'已破':'持盾'}
  const flank=s.warnings.find(w=>w.flankSide!==undefined)?.flankSide
  return {escort,flank,fireflies,clasp:claspHint(s),claspUses:s.prismClasp?.uses,prism,cart,mirror,tell,terrain,device,frame:s.frame,element:s.element,procs:s.mastery.procs,breaks:s.mastery.breaks,beacons:s.mastery.beacons,charge:s.arcReady,surge:s.surge,guard:guard?guard.guard:null,
    lamp:b?{lit:b.lit,progress:Math.round(b.progress*100),near:distance<=b.radius,dir:heading(dx,dz)}:null}
}
export type Tactics=ReturnType<typeof fieldSnapshot>
export function LoadoutStrip({f}:{f:Tactics}){const Icon=kitMark[f.element];return <div className="ew-kit-strip" style={{color:ARMAMENTS[f.element].color}}><Icon aria-hidden="true"/><b>{weaponName(f.frame,f.element)}</b><small>{f.charge>0?`已充电 ${f.charge.toFixed(1)}s`:f.frame==='wheel'&&f.element==='cinder'?'三击引爆':short[f.element]}</small></div>}
function DeviceNote({m}:{m:NonNullable<Tactics['device']>}){
  const bloom=m.kind==='bloom',Icon=bloom?Flower2:Diamond
  return <div className="ew-device-line" data-landmark={m.kind} data-phase={m.phase} data-source={m.source??undefined}><Icon aria-hidden="true"/><b>{LANDMARKS[m.kind].name}{m.phase==='ready'&&` · ${m.dir}`}</b><small>{m.phase==='ready'?(bloom?'闪避穿花':'震荡敲响'):m.phase==='primed'?(m.source==='enemy'?'借敌招 · 蓄势':'已触发 · 蓄势'):m.source==='enemy'?'借招已释放':'本波已用'}</small></div>
}
function EscortNote({pair,flank}:{pair:Tactics['escort'];flank:Tactics['flank']}) {
  const wing=flank===-1?'左狼先扑':flank===1?'右狼先扑':''
  if (!pair) return wing ? <div className="ew-shield-line">{wing} · 避开扑线</div> : null
  const route=flank===-1?'向右绕盾':'向左绕盾'
  const castHint=wing?route+' · 斜走出十字':'斜走出十字 · 绕盾找后排'
  const hints={
    forming:wing?route+' · 蓄力等裁线':'前卫挡箭 · 蓄力等裁线',
    casting:pair.exposed?(pair.charged?'后排已露 · 松手断咏':'后排已露 · 蓄满再松手'):castHint,
    cut:'满蓄断咏',stopped:'裁线已中断',released:'首道裁线已落',slain:'织星司已倒',
  }
  return <div data-escort={pair.phase} data-pounce={flank} data-exposed={pair.exposed} data-escort-shield={pair.shield} className="ew-escort-note">
    <div className="ew-shield-line"><ShieldHalf aria-hidden="true"/><b>盾卫护阵</b><small>{wing || '前卫'+pair.shield}</small></div>
    <span>{hints[pair.phase]}</span>
  </div>
}
export function FieldNotes({f}:{f:Tactics}){const b=f.lamp,m=f.mirror,c=f.cart
  if (f.clasp) return <div className="ew-tactics" data-clasp-uses={f.claspUses}>
    <div className="ew-device-line"><Diamond aria-hidden="true"/><b>折星扣</b><small>回转 {f.claspUses} 次</small></div>
    <div className="ew-mirror-hint">{f.clasp}</div>
  </div>
  const prism=f.prism
  if (prism) return <div className="ew-tactics" data-prism-order={prism.phase} data-rail={prism.rail??'none'}>
    <div className="ew-device-line"><Diamond/><b>{prism.phase==='fired'?prism.result:'转棱截阵'}</b>
      <small>{prism.phase==='fired'?'本波已用':prism.rail?prismRails[prism.rail].name:'待选轨'}</small></div>
    {prism.phase==='aim'&&<div className="ew-mirror-hint">{prism.primed?'星轨蓄势':prism.rail?'近棱震荡放轨':'西座横轨 · 东座斜轨'}　·　棱镜{prism.dir} {prism.range} 米</div>}
  </div>
  if (c && c.shell!==undefined) return <div className="ew-tactics" data-cart={c.status} data-moving={c.moving} data-shell={c.shell} data-progress={c.progress} data-defense={c.defense?.kind}>
    <div className="ew-device-line"><Flower2 aria-hidden="true"/><b>{c.status==='active'?(c.moving?'萤车随行':'萤车 · '+c.dir+' '+c.range+'米'):c.status==='accepted'?'护送萤车':cartResults[c.status]}</b><small>车壳 {c.shell}/2</small></div>
    <div className="ew-mirror-hint">{c.status==='active' ? (c.defense?.kind==='intercept'?'俯冲已截停':c.defense?.kind==='miss'?'掠翅擦过车侧':'清场前送达') : c.status==='delivered'?'幼萤飞往巢穴东侧':'继续狩猎'}　·　林道 {c.leg}/2 · {c.progress}%</div>
  </div>
  const swarm=f.fireflies
  const swarmNote=swarm && <div className="ew-device-line" data-fireflies={swarm.phase}>
    <Flower2 aria-hidden="true"/><b>{swarm.phase==='staggered'?'掠翅失衡':swarm.phase==='spent'?'幼萤已散':'幼萤群'}</b>
    <small>{swarm.phase==='staggered'?`可追击 ${swarm.remaining.toFixed(1)} 秒`:swarm.phase==='lined'?'扑线穿群 · 横移':swarm.phase==='ready'?`${swarm.dir} ${swarm.range}米 · 引掠翅穿群`:''}</small>
  </div>
  if(m)return <div className="ew-tactics" data-mirror-field="" data-left={m.left??'intact'} data-right={m.right??'intact'} data-window={!!m.window}><div className="ew-device-line"><Diamond aria-hidden="true"/><b>{m.window?'仪主失衡 · 蓄力反击':m.cause==='nova'?'震荡拆镜 · 侧翼已开':m.cause==='press'?'借压碎镜':!m.lordAlive?'仪主已倒 · 清除守卫':m.seal?`${m.seal<0?'左':'右'}翼封锁 · 走中缝`:'碎镜围猎'}</b><small>左{m.left?'碎':'◇'} · 右{m.right?'碎':'◇'}</small></div><div className="ew-mirror-hint">{!m.lordAlive?'镜台不阻挡清场':f.terrain==='focused'?'折光台 · 蓄力加快':b?.near&&!b.lit?`守住灯圈 · ${b.progress}%`:'近台震荡拆镜 / 诱双轨压镜'}</div></div>;return <div className="ew-tactics">{swarmNote}{b&&<div className={'ew-beacon-line'+(b.lit?' is-lit':'')} data-beacon={b.lit?'lit':b.near?'inside':'away'}><Crosshair aria-hidden="true"/><b>{b.lit?'灯台已燃':b.near?'守住灯圈':`青焰灯台 · ${b.dir}`}</b><small>{f.surge>0?`疾射 ${Math.ceil(f.surge)}s`:b.lit?'已领取':b.near||b.progress>0?b.progress+'%':'可选'}</small>{!b.lit&&<i style={{width:b.progress+'%'}}/>}</div>}<EscortNote pair={f.escort} flank={f.flank}/>
    {!f.escort && f.guard!==null&&<div className="ew-shield-line"><ShieldHalf aria-hidden="true"/><b>{f.guard>0?'盾面已破':'盾誓岩卫'}</b><small>{f.guard>0?`${f.guard.toFixed(1)}s`:'绕侧 / 震荡'}</small></div>}{f.device&&<DeviceNote m={f.device}/>} {f.terrain&&<div className="ew-device-line" data-ground={f.terrain}><Diamond aria-hidden="true"/><b>{f.terrain==='resin'?'蜜洼缠足':'折光台'}</b><small>{f.terrain==='resin'?'追兵减速':f.terrain==='focused'?'蓄力加快':'站稳聚光'}</small></div>}</div>}
export const encounterTip=`青焰灯台是可选目标。敌人尚在时守圈 ${FIELD.dwell} 秒：恢复 ${FIELD.heal} 生命、获得 ${FIELD.surge} 秒疾射。盾誓岩卫只挡正面；绕侧、贴近震荡或烬返普攻都能应对。`
