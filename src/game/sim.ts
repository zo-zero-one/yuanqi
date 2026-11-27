import { formationForSeed, mistFormations } from './mistEncounters'
import { FROST_HUNT, inFrostVolley, liveShade, releaseFrostVolley, shadeFoothold, type FrostVolley } from './frostHunt'
import { abandonHook, clearLane, hookDamage, markLane } from './tidehook'
import { ferryCue, mooringPosts } from './ferry'
import { leaveDecoy, followDecoy } from './whistle'
import { interruptRaven, moveRaven } from './ferry'
import { asElement, chillSpeed, onPrimary, shatter, type Signal } from './arsenal'
import type { Contact, Effect, ElementId, FieldCue } from './types'
import { LIMIT, type Drop, type Entity, type Foe, type FX, type Input, type Mode, type Shot, type State, type V, type Warning } from './types'

import { gainFocus, startArt, tickArt } from './skills'
import type { BowSkill, WheelSkill } from './types'
import { resolveKiln } from './kiln'
import { resolvePlume } from './plume'
import { asBowSkill, asFrame, isReleasedPrimary, primaryRadius, FORM_RULES, newTechnique } from './forms'
import { aimAt, nextBeat, returnWheel, steerWheel, tickTechnique } from './technique'
import type { FormCue, FrameId } from './types'
import { FIELD, beaconFor, updateBeacon, turnGuard, guarded, breakGuard } from './field'
import { BROODS, frontierCast, inCross } from './frontier'
import { borrowCast, brushBloom, landmarkFor, strikePrism, tickLandmark } from './landmarks'
import { bellAim, burstBell, collectBell, dropBell, entryTime, newBell, plantBell, seedContact, tickBell, type BellLoadout } from './bell'

import { clearThread, collectShuttle, dropShuttle, newShuttle, pinContact, tickShuttle, tripThread, wearCharm, type CharmId } from './shuttle'

import { MIRROR, postFor, pulseMirrors, pressMirrors, clearMirrors, sideSeal, cutsGap } from './mirrors'
import { landRoostDive, interceptCartDive, moveCart, settleCart, skateTarget, startCart, strikeCart } from './cart'
import { FORKS, forkCast, isLord, routeWaves, routeGround, type RouteId } from './routes'
import { antlerCue, antlerPending, collectAntler, frostAim, openFrostLine, shedAntler, strikeFrostLine } from './antler'
import { newSpoils, recordSpoilUse, awardSpoil, clearSpoilTemps, spoilHurt, spoilHit, spoilPending, spoilNova, spoilPerfect, spoilRelease, tickSpoils, type SpoilsSave } from './spoils'

import { linkContact, LINK_STYLES, LINK_FINISHES, type LinkStyle, type LinkFinish } from './huntLink'
import { enemyHealth, enemyHit, finalBossStats, regionalStats, territoryStats } from './enemyStats'
import { startingHealth, type Training } from './training'
import { directDamage, runLevel } from './runGrowth'
import { departureHealth, EVERGREEN_HEALTH, FOXSTEP, novaStats, primaryDamage, shotCooldown, sideArrowDamage, weaponDamage } from './relicGrowth'
import { CLASP, claspHit, recordInterrupt, windingUp } from './prismClasp'
import { exposedCaster, holdingFormation } from './shieldEscort'
import { MIST, bellPartner, collectMistFind, hasMistFinds, markMistTarget, offerMistUpgrade, settleBell } from './mistRelics'
import { selectRail } from './prismOrder'

type Relic = { charm?:CharmId; name: string; en: string; desc: string; icon: 'split' | 'pierce' | 'rapid' | 'nova' | 'dash' | 'heart' }
export const RELICS: Record<string, Relic> = {
  twinBell:{name:'双生铃',en:'TWIN BELLS',desc:`雾松首波后拾取。主击先后命中两个活敌即可连铃。随后打伤其中一只，另一只受到其实收伤害的 ${MIST.echo*100}%。`,icon:'split'},
  rendNail:{name:'裂甲钉',en:'RENDING NAIL',desc:`雾松首波后拾取。普通主箭或去程主轮在每个敌人身上最多留三枚钉。武技命中时一次拔出，每钉追加 ${MIST.nailDamage} 伤害。`,icon:'pierce'},
  bellRelay:{name:'续响铃舌',en:'RELAY CLAPPER',desc:`强化双生铃。一端倒下时，将铃线接到倒地点 ${MIST.relayRange} 米内最近的另一只活敌，保留仍在战斗的一端。`,icon:'split'},
  nailBreak:{name:'断咏钉头',en:'SPELLBREAKER',desc:'强化裂甲钉。武技一次拔出三枚钉时，打断普通敌人正在准备的招式。对精英和首领仍造成拔钉伤害。',icon:'pierce'},
  prismClasp:{name:'折星扣',en:'PRISM CLASP',desc:`转棱截阵成功后可选。震荡打断起手后 ${CLASP.window} 秒内，蓄满松手的主箭或去程环刃命中原敌，本次震荡冷却缩短 ${CLASP.refund} 秒。每次震荡限一次。`,icon:'nova'},
  resound:{charm:'bell',name:'复鸣',en:'AFTERCHIME',desc:'穿种引爆后留下第二枚萤种；再以主击穿过可引爆一次。不会连生。需佩棘羽铃。',icon:'split'},
  huskheart:{name:'蜜囊',en:'HONEYCOMB',desc:'入手时获得一层蜜壳；蓄满松手的主击命中也能补壳。下一次实际受伤最多减免 10 点，不叠层。',icon:'heart'},
  reweave:{charm:'shuttle',name:'续织',en:'STAR KNOT',desc:'星线首次被敌人越过时记下交点。线自然消散后，交点成为下一条线的第一个钉点。需佩星织梭。',icon:'pierce'},
  mirrorstep:{name:'镜步',en:'MIRRORSTEP',desc:'完美闪避时使武技冷却归零。可以先打出烬返主击，再施放普通武技。',icon:'dash'},
  twin: { name: '双生箭羽', en: 'TWIN FLETCHING', desc: '出手时向两侧各射出一箭。贴近同一敌人，可让侧箭与主击一同命中。', icon: 'split' },
  thread: { name: '贯星弩芯', en: 'STARTHREADER', desc: '武器直击伤害提高 25%，出手时可多贯穿一个目标。', icon: 'pierce' },
  flint: { name: '燧火机簧', en: 'FLINTSPRING', desc: '射击冷却缩短 30%。按住射击即可连续出手。', icon: 'rapid' },
  sun: { name: '小小太阳', en: 'POCKET SUN', desc: '余火震荡半径从 4.6 扩至 6.4，伤害提高 50%。', icon: 'nova' },
  fox: { name: '狐影披扣', en: 'FOXSTEP', desc: '闪避冷却缩短 35%。起步时迸出一圈余焰，灼伤身边的追兵。', icon: 'dash' },
  root: { name: '常青心木', en: 'EVERGREEN', desc: `生命和上限各加 ${EVERGREEN_HEALTH}。此后每拾取一枚余烬再恢复 2 生命。`, icon: 'heart' },
}

const rooms: Foe[][][] = [
  [['hound','hound','hex','moth'],['moth','hex','brute','hound','moth']],
  [['brute','weaver','hound','hound','hex'],['hex','brute','hound','weaver','hound'],['brute','hound','weaver','brute','hound','hex']],
  [['stag']],
]
const radius: Record<Foe,number> = { frostShade:.72,raven:1.05,skate:.56,cantor:.58,matron:1.18,orrery:1.13,hound: .52, hex: .57, brute: .84, stag: 1.17, moth: .57, weaver: .62 }
const clamp = (n:number) => Math.max(-LIMIT, Math.min(LIMIT,n))
const dist = (a:V,b:V) => Math.hypot(a.x-b.x,a.z-b.z)
const id = (s:State) => ++s.serial
const has = (s:State,k:string) => s.relics.includes(k)
function random(s:Pick<State,'seed'>) { s.seed = (Math.imul(s.seed,1664525) + 1013904223) >>> 0; return s.seed / 4294967296 }
function effect(s:State,kind:FX,at:V,size=1,value?:number,life=.44) { const fx:Effect={id:id(s),x:at.x,z:at.z,kind,size,value,life,age:0};s.fx.push(fx);return fx }
function signal(s:State,cue:FieldCue,at:V,size:number,to?:V) {
  const life=cue==='beacon'?.95:cue==='chain'?.32:cue==='parry'?.27:.54
  s.fx.push({id:id(s),kind:'blast',cue,x:at.x,z:at.z,size,life,age:0,...(to?{to:{x:to.x,z:to.z}}:{})})
}
const formSignal=(s:State)=>(cue:FormCue,at:V,size:number,angle?:number)=>{const f=effect(s,'blast',at,size,undefined,cue==='starAim'?.27:cue==='reversal'?.52:.38);f.formCue=cue;f.angle=angle}
const emitter=(s:State):Signal=>(cue,at,size,to)=>signal(s,cue,at,size,to)
const sum = (i:number) => rooms[i].reduce((a,w)=>a+w.length,0)
const spawnCooldown=(rng:Pick<State,'seed'>)=>.85+random(rng)*.8
function scatterPoint(rng:Pick<State,'seed'>,player:V,bias:number,index:number,count:number):V {
  const a=bias+index*2*Math.PI/count+(random(rng)-.5)*.35
  const x=clamp(Math.sin(a)*(8.7+random(rng)*1.7)),z=clamp(Math.cos(a)*(8.7+random(rng)*1.7))
  return dist(player,{x,z})<5.3 ? {x:-x,z:-z} : {x,z}
}
export function scatteredMothTracks(s:State):V[] {
  const rng={seed:s.seed}, bias=random(rng)*Math.PI*2, kinds=rooms[0][1]
  const tracks:V[]=[]
  kinds.forEach((kind,j)=>{
    const at=scatterPoint(rng,s.player,bias,j,kinds.length)
    spawnCooldown(rng)
    if(kind==='moth')tracks.push(at)
  })
  return tracks
}
function spawn(s:State,kind:Foe,x:number,z:number,elite=false) {
  const maxHp = enemyHealth(kind,s.stage,s.mode,elite)
  const e: Entity = { id:id(s),kind,x,z,heat:0,chill:0,elite,guard:0,guardAngle:Math.atan2(s.player.x-x,s.player.z-z),hp:maxHp,maxHp,angle:Math.atan2(s.player.x-x,s.player.z-z),radius:radius[kind],cooldown:spawnCooldown(s),flash:0,wind:0,turn:0,stun:.5,target:{x:s.player.x,z:s.player.z} }
  s.enemies.push(e); effect(s,'spawn',e,e.radius*1.6,undefined,.6);return e
}
function wave(s:State) {
  if (s.stage===2 && s.ferry) {
    s.landmark=null
    s.wave++; spawn(s,'raven',0,-6.6); s.between=-1; return
  }
  if (s.escort) delete s.escort
  if (s.cart) delete s.cart
  s.landmark=landmarkFor(s.stage===1&&s.route==='nest'?0:s.stage)
  const waves=s.stage===1&&s.route!=='classic'?routeWaves[s.route]:rooms[s.stage]
  const kinds=waves[s.wave++]; const bias=random(s)*Math.PI*2
  if (s.stage===0 && s.wave===2 && s.mistFormation) {
    for(const at of mistFormations[s.mistFormation])spawn(s,at.kind,at.x,at.z).cooldown=at.cooldown
    s.between=-1
    return
  }
  if (s.cartOrder === 'accepted' && s.route === 'nest' && s.stage === 1 && s.wave === 2) {
    s.cart = startCart()
    s.cartOrder = 'active'
  }
  if(s.mirrorOrder&&s.stage===1&&s.route==='vault'&&s.wave===3){
    const lord=spawn(s,'orrery',0,-6.6)
    const posts=([-1,1] as const).map(side=>{const p=postFor(side,0),g=spawn(s,'cantor',p.x,p.z-1.7);p.guard=g.id;g.cooldown=side<0?.85:2.05;g.reinforcement=side===1;return p})
    s.mirror={lord:lord.id,posts,cast:-1,until:0};s.between=-1;return
  }
  if (s.mode==='nightmare' && s.stage===1 && s.route==='classic' && s.wave===1) {
    const guard=spawn(s,'brute',0,-3.9,true)
    const caster=spawn(s,'weaver',0,-6.65)
    caster.cooldown=1.25
    s.escort={guard:guard.id,caster:caster.id,phase:'forming'}
    const side=bias<Math.PI?-1:1
    const lead=spawn(s,'hound',side*3,-5.4)
    const reserve=spawn(s,'hound',-side*8.4,-6.5)
    lead.angle=0
    const pounce=warn(s,lead,'lane','charge',lead,.70,7.25,2.32,regionalStats('hound',s.stage).damage,lead.angle)
    pounce.flankSide=side
    lead.cooldown=pounce.total+1.6
    reserve.prowlAt=s.elapsed+pounce.total+.3
    spawn(s,'hex',6.8,-9)
    s.between=-1
    return
  }
  if (s.prismOrder && s.stage===1 && s.route==='classic') {
    if (s.wave===2) {
      s.prismOrder.phase='aim'
      // The pair approaches across the horizontal track; the caster starts on the diagonal.
      spawn(s,'hound',4.9,5.55)
      spawn(s,'hound',6.7,5.75)
      spawn(s,'weaver',3.42,-1.65).cooldown=1.72
      spawn(s,'brute',-8.4,-7.6)
      spawn(s,'hex',8.1,-7.4)
      s.between=-1
      return
    }
    if (s.wave===3 && s.prismOrder.phase==='aim') s.prismOrder.phase='skipped'
  }
  kinds.forEach((kind,j)=>{
    if(kind==='stag'||kind==='matron'||kind==='orrery') return spawn(s,kind,0,-6.6)
    const {x,z}=scatterPoint(s,s.player,bias,j,kinds.length)
    const enemy=spawn(s,kind,x,z,s.stage===1&&s.wave===1&&j===0&&kind==='brute')
    if(kind==='skate' && s.stage===1 && s.route==='nest' && s.wave===3 && s.cartOrder==='delivered')
      enemy.fireflies='waiting'
  })
  s.between=-1
}
export function createRun(mode:Mode='hunt',seed=(Math.random()*2**32)>>>0,element:ElementId='cinder',frame:FrameId='bow',bellLoadout:BellLoadout='unseen',shuttleLoadout:BellLoadout='unseen',spoils?:SpoilsSave,bowSkill:BowSkill='starRain',wheelSkill:WheelSkill='recall',training?:Training):State {
  const health=startingHealth(training?.rank??0)
  const s:State={...(training ? {training:{...training}} : {}),...(frame==='wheel'&&wheelSkill==='moonKiln'?{wheelSkill,kilnBook:{doubleCut:false,fullSeal:false}}:{}),bowSkill:asBowSkill(bowSkill),mirrorOrder:false,mirror:null,aidKills:0,route:'classic',terrainTone:0,honeyWard:false,kit:newSpoils(spoils), shuttle:newShuttle(bellLoadout==='worn'&&shuttleLoadout==='worn'?'stored':shuttleLoadout),bell:newBell(bellLoadout),landmark:null,frame:asFrame(frame),technique:newTechnique(),art:{focus:0,uses:0,cast:null},element:asElement(element),mastery:{procs:0,beacons:0,breaks:0},beacon:beaconFor(0),surge:0,arcReady:0,phase:'fight',mode,stage:0,wave:0,waves:rooms[0].length,stageTotal:sum(0),stageKills:0,kills:0,embers:0,elapsed:0,between:0,stagger:0,seed,serial:0,
    player:{x:0,z:2,hp:health,maxHp:health,angle:Math.PI,invul:0,dash:0,dashCd:0,dashMax:1.8,dx:0,dz:-1,cd:0,riposte:0,novaCd:0,novaMax:7,moving:false},enemies:[],shots:[],warnings:[],drops:[],fx:[],relics:[],choices:[],combo:0,comboTime:0,bestCombo:0,perfects:0 }
  const formation=formationForSeed(seed)
  if(formation)s.mistFormation=formation
  wave(s);return s
}
function shoot(s:State,at:V,a:number,speed:number,damage:number,hostile:boolean,pierce=0,charged=false,primary=false) {
  const dx=Math.sin(a),dz=Math.cos(a)
  const sh:Shot={id:id(s),hostile,x:at.x+dx*.54,z:at.z+dz*.54,vx:dx*speed,vz:dz*speed,damage,radius:hostile?.23:charged?.33:.14,ttl:hostile?4.6:1.35,pierce,touched:[],charged,primary};s.shots.push(sh);return sh
}
function attack(s:State,i:Input,flourish?:Shot['flourish'], antler = false) {
  const p=s.player,wheel=s.frame==='wheel'
  const opening=s.kit.opening
  const target=opening && s.enemies.find(e=>e.id===opening.enemy && e.hp>0)
  p.angle=aimAt(s,i.aim ?? target ?? (flourish==='release' ? exposedCaster(s) : undefined) ?? (antler ? frostAim(s) : bellAim(s)))
  const threaded=has(s,'thread'),charged=p.riposte>0,damage=weaponDamage(s.element,s.training,threaded,runLevel(s.stage)),pierce=threaded?1:0
  const fullPower = antler || flourish === 'release'
  const heavyShot = antler || !!flourish
  const mult = charged ? 3 : fullPower ? 1.8 : flourish === 'finisher' ? 1.45 : 1
  const main=shoot(s,p,p.angle,wheel?18:charged||heavyShot?31:23,primaryDamage(s.frame,damage*mult),false,pierce+(charged?2:heavyShot?1:0)+(wheel?2:0),charged,true)
  if (flourish==='release' && s.prismClasp?.opening) main.claspPulse=s.prismClasp.opening.pulse
  if (s.kit.opening) main.hookOpening=s.kit.opening.id
  if (antler) {
    delete s.kit.antler
    main.antlerShot = true
    const weave = openFrostLine(s)?.frost
    if (weave) main.frostLine = weave.id
    antlerCue(s, 'antlerFire', p)
  }
  if (flourish === 'release' && s.kit.active === 'antler') main.antlerStamp = s.kit.revision
  if(flourish==='release'&&s.shuttle.worn)main.shuttleStamp=s.shuttle.revision
  if(wheel){main.wheel='out';main.travel=0}
  main.radius=primaryRadius(s.frame,charged,flourish,antler)
  if(flourish){main.flourish=flourish;formSignal(s)(flourish,p,flourish==='release'?1.7:1.3,p.angle)}
  if(flourish==='release')spoilRelease(s,main)
  p.riposte=0
  if(has(s,'twin')) for(const sign of [-1,1]) shoot(s,p,p.angle+sign*.17,23,sideArrowDamage(damage),false,pierce)
  effect(s,'muzzle',p,.65,undefined,.13).angle=p.angle
  p.cd=shotCooldown(s.frame,s.element,has(s,'flint'))*(s.surge>0?FIELD.cadence:1)
}
function hurtEnemy(s:State,e:Entity,damage:number,interrupt=false,angle=Math.atan2(e.x-s.player.x,e.z-s.player.z),tone:Contact['tone']=damage>=50?'heavy':'light',source?:'plume'|'kiln') {
  const other=tone==='guard'?undefined:bellPartner(s,e)
  const lost=Math.min(damage,e.hp)
  applyEnemyHit(s,e,damage,interrupt,angle,tone,source)
  if(other && lost>0){
    applyEnemyHit(s,other,lost*MIST.echo)
    const pulse=effect(s,'blast',e,1,undefined,.24)
    pulse.mistCue='echo';pulse.to={x:other.x,z:other.z}
  }
  if(e.hp===0 || other?.hp===0)settleBell(s)
}
function applyEnemyHit(s:State,e:Entity,damage:number,interrupt=false,angle=Math.atan2(e.x-s.player.x,e.z-s.player.z),tone:Contact['tone']=damage>=50?'heavy':'light',source?:'plume'|'kiln') {
  if(e.hp<=0)return
  e.hp=Math.max(0,e.hp-damage);e.flash=tone==='guard'?.04:.12;effect(s,'hit',e,e.radius,Math.round(damage),.49).contact={target:e.id,angle,tone,...(source?{[source]:true}:{})}
  if (s.escort?.caster===e.id) {
    if (s.escort.phase==='casting' && (interrupt || e.hp===0)) s.escort.phase='stopped'
    else if (s.escort.phase==='forming' && e.hp===0) s.escort.phase='slain'
  }
  if (s.cart && e.kind==='skate' && (interrupt || e.hp===0)) interceptCartDive(s,e.id)
  if(interrupt && e.kind==='raven' && s.raven) interruptRaven(s.raven)
  else if(interrupt) {
    s.warnings=s.warnings.filter(w=>w.owner!==e.id||w.sealSide)
    const recovery=typeof e.fireflies==='object'?e.stun:0
    const bossStun=e.kind==='stag'||e.kind==='matron'||e.kind==='orrery'
    e.stun=Math.max(recovery,s.mirror?.lord===e.id?s.mirror.until-s.elapsed:0,bossStun?.45:.85)
    e.wind=0;e.cooldown=Math.max(e.cooldown,1.15)
  }
  if(e.hp>0)return
  if(s.link?.mark?.target===e.id) delete s.link.mark
  if(s.kit.opening?.enemy===e.id) delete s.kit.opening
  if (e.kind==='raven') { delete s.raven; s.shots=s.shots.filter(shot=>!shot.ravenFeather) }
  s.warnings=s.warnings.filter(w=>w.owner!==e.id||w.sealSide);effect(s,'kill',e,e.radius*1.7,undefined,.55)
  if(e.kind==='frostShade')return
  if(e.kind==='stag'){
    const shade=liveShade(s)
    if(shade)shade.hp=0
    s.warnings=[]
    // A projectile already queued in this step cannot outlive the court victory.
    for(const sh of s.shots)if(sh.hostile)sh.ttl=0
  }
  s.kills++;s.stageKills++;s.comboTime=3.75;s.combo++;s.bestCombo=Math.max(s.bestCombo,s.combo)
  if(e.kind==='matron'&&s.stage===1&&s.route==='nest')awardSpoil(s,'nest');if(e.kind==='orrery'&&s.stage===1&&s.route==='vault')awardSpoil(s,'vault')
  if(e.reinforcement){s.aidKills++;return}
  dropBell(s,e);dropShuttle(s,e)
  s.drops.push({id:id(s),kind:'ember',x:e.x,z:e.z,age:0})
  if(e.kind==='brute'||((s.kills-s.aidKills)%5===0&&s.player.hp<85)) s.drops.push({id:id(s),kind:'heart',x:clamp(e.x+.48),z:e.z,age:0})
}
function nova(s:State) {
  const p=s.player,{radius:r,damage}=novaStats(s.relics)
  p.novaCd=p.novaMax
  const pulse=effect(s,'nova',p,r,undefined,.56).id
  if (s.prismClasp) delete s.prismClasp.opening
  pulseMirrors(s,r)
  spoilNova(s,(e,n)=>hurtEnemy(s,e,n,false,undefined,'heavy'));strikePrism(s,r)
  for(const e of s.enemies)if(dist(p,e)<r+e.radius){
    const casting=s.prismClasp && e.hp>0 && windingUp(s,e)
    breakGuard(s,e,emitter(s))
    shatter(s,e,(target,n)=>hurtEnemy(s,target,n),emitter(s))
    hurtEnemy(s,e,damage,true)
    if (casting && e.hp>0 && !windingUp(s,e)) recordInterrupt(s,pulse,e.id)
  }
  s.shots=s.shots.filter(k=>!k.hostile||dist(p,k)>r)
}
function perfect(s:State) { if(s.stagger>0)return; s.stagger=.45;s.perfects++;leaveDecoy(s);spoilPerfect(s);if(has(s,'mirrorstep'))s.technique.skillCd=0;plantBell(s);gainFocus(s,20);s.player.novaCd=0;s.player.riposte=3;s.player.cd=0;effect(s,'perfect',s.player,2.4,undefined,.75) }
function hurtPlayer(s:State,amount:number,breakDraw=false) {
  const p=s.player;if(p.dash>0){perfect(s);return}if(p.invul>0)return
  if(s.honeyWard){amount=Math.max(1,amount-10);s.honeyWard=false}
  abandonHook(s)
  const damage=enemyHit(spoilHurt(s,amount),s.mode);p.hp=Math.max(0,p.hp-damage);p.invul=.62;s.combo=0;s.comboTime=0
  const hit=effect(s,'hurt',p,1.3,damage,.48)
  if (breakDraw && damage>0 && p.hp>0 && s.technique.held>0) {
    s.technique.held=0
    hit.brokeDraw=true
  }
  if(p.hp===0){s.phase='lost';delete s.escort;delete s.raven;delete s.cart;delete s.cartOrder;clearMirrors(s);clearSpoilTemps(s);s.terrainTone=0;clearThread(s);s.bell.seed=null;s.bell.origin=null;s.art.cast=null;s.technique=newTechnique()}
}
export function inside(w:Pick<Warning,'shape'|'x'|'z'|'radius'|'inner'|'length'|'dx'|'dz'|'frostVolley'>,p:V,pad=0) {
  if(w.frostVolley)return inFrostVolley(w,w.frostVolley,p,pad)
  if(w.shape==='cross')return inCross(w,p,w.dx,w.dz,w.length/2,w.radius,pad)
  if(w.shape==='ring'){const d=dist(w,p);return d>=(w.inner??0)-pad&&d<=w.radius+pad}
  if(w.shape==='disc')return dist(w,p)<=w.radius+pad
  const x=p.x-w.x,z=p.z-w.z,along=x*w.dx+z*w.dz
  return along>=-pad&&along<=w.length+pad&&Math.abs(x*w.dz-z*w.dx)<=w.radius+pad
}
function warn(s:State,e:Entity,shape:Warning['shape'],pattern:Warning['pattern'],at:V,r:number,len:number,t:number,damage:number,a=e.angle,inner?:number) {
  const total=t*(s.mode==='nightmare'?.85:1);e.wind=Math.max(e.wind,total)
  const w:Warning={id:id(s),x:at.x,z:at.z,owner:e.id,shape,pattern,dx:Math.sin(a),dz:Math.cos(a),radius:r,length:len,inner,time:total,total,damage,dodged:false};s.warnings.push(w)
  if (s.kit.active==='tidehook' && (pattern==='charge' || pattern==='swoop')) {
    w.hookLock=markLane(s,w,{x:w.x+w.dx*len,z:w.z+w.dz*len},r)
  }
  return w
}
const nightmareRoost=(s:State)=>s.mode==='nightmare' && s.stage===1 && s.route==='nest' && s.wave===3
function callRoostGuard(s:State,ring:Warning,wind:number) {
  const guard=s.enemies.find(e=>e.kind==='skate' && e.hp>0 && e.stun<=0 && e.wind<=0)
  if (!guard || s.warnings.some(w=>w.owner===guard.id)) return

  // Check eight footholds inside the ring, including when the matron is against a wall.
  const footholds:V[]=[]
  for (let i=0;i<8;i++) {
    const angle=i*Math.PI/4
    const x=ring.x+1.7*Math.sin(angle), z=ring.z+1.7*Math.cos(angle)
    if (Math.abs(x)<=LIMIT && Math.abs(z)<=LIMIT) footholds.push({x,z})
  }
  // A guard crowded onto the matron flies out to a flank instead of diving in place.
  const end=dist(guard,ring)>=1.2 ? ring : footholds.reduce((a,b)=>dist(guard,a)<dist(guard,b)?a:b)
  const angle=Math.atan2(end.x-guard.x,end.z-guard.z)
  const lane={shape:'lane' as const,x:guard.x,z:guard.z,dx:Math.sin(angle),dz:Math.cos(angle),radius:.71,length:dist(guard,end)}
  const middle={x:(guard.x+end.x)/2,z:(guard.z+end.z)/2}
  const open=footholds.filter(p=>!inside(lane,p,.45))
  if (!open.length) return
  const opening=open.reduce((a,b)=>dist(middle,a)>dist(middle,b)?a:b)
  const flight=warn(s,guard,'lane','swoop',guard,lane.radius,lane.length,wind,territoryStats.skate.swoop,angle)
  guard.angle=angle
  guard.target={x:end.x,z:end.z}
  guard.cooldown=flight.total+2.1
  ring.roost={lane:flight.id,opening}
}
function castCourtVolley(s:State,stag:Entity,p:V) {
  const cast=(owner:Entity,volley:FrostVolley,wind:number,damage:number)=>{
    owner.angle=Math.atan2(p.x-owner.x,p.z-owner.z)
    warn(s,owner,'lane','volley',owner,FROST_HUNT.radius,FROST_HUNT.range,wind,damage).frostVolley=volley
  }
  cast(stag,'crown',.9,finalBossStats.stag.volley)
  if(s.stage!==2 || s.ferry || stag.hp>stag.maxHp*.5)return
  let shade=liveShade(s)
  if(s.frostShadeId===undefined){
    const at=shadeFoothold(stag,stag.angle)
    shade=spawn(s,'frostShade',at.x,at.z)
    shade.stun=0
    s.frostShadeId=shade.id
    const birth=effect(s,'blast',stag,1,undefined,.48)
    birth.frostBirth=true;birth.to=at
  }
  if(shade && shade.stun<=0 && shade.wind<=0)cast(shade,'shade',1.35,FROST_HUNT.sideDamage)
}
function act(s:State,e:Entity,d:number,p:V) {
  e.angle=Math.atan2(p.x-e.x,p.z-e.z);e.target={x:p.x,z:p.z}
  if(e.kind==='skate'||e.kind==='cantor'||e.kind==='matron'||e.kind==='orrery'){
    const aim = s.cart && p===s.cart ? {x:p.x+.32*Math.cos(e.angle),z:p.z-.32*Math.sin(e.angle)} : p
    const moves=forkCast(e.kind,e,aim,e.turn,e.hp/e.maxHp<.52);if(!moves.length)return
    if (e.kind==='skate' && nightmareRoost(s)) {
      const matron=s.enemies.find(lord=>lord.kind==='matron' && lord.hp>0 && lord.hp<lord.maxHp*.52)
      // Save the dive if its windup and landing recovery would overlap her next wingbeat.
      if (matron && matron.turn%2===1 && matron.stun<=0 && matron.cooldown<=1.05) {
        e.cooldown=matron.cooldown
        return
      }
    }
    const seal=s.mirror&&e.kind==='cantor'?sideSeal(s,e):null
    const press=s.mirror&&moves[0].pattern==='press',cast=s.serial+1
    if(press && s.warnings.some(w=>w.sealSide&&cutsGap({...moves[0],dx:Math.sin(moves[0].angle),dz:Math.cos(moves[0].angle)},moves[1],w,w.radius)))return
    for(const c of moves){const w=warn(s,e,c.shape,c.pattern,seal??c,seal?MIRROR.seal:c.radius,c.length,c.wind,c.damage,c.angle,c.inner);if(s.cartOrder==='active'&&c.pattern==='swoop')w.cartTarget=p===s.cart?'cart':'hunter';if(seal)w.sealSide=seal.side;if(press)w.cast=cast
      if(c.pattern==='wingbeat' && nightmareRoost(s) && e.hp<e.maxHp*.52) callRoostGuard(s,w,c.wind)
    }
    e.cooldown=(e.kind==='matron'||e.kind==='orrery')?(e.hp/e.maxHp<.52?1.86:2.52):e.kind==='skate'?2.1:2.7;e.turn++;return
  }
  if(e.kind==='hound') { if(d>4.5)return;warn(s,e,'lane','charge',e,.62,Math.min(d+1.25,5.6),.57,regionalStats(e.kind,s.stage).damage);e.cooldown=1.6 }
  else if(e.kind==='brute') { if(d>3.5)return;warn(s,e,'disc','slam',e,3.45,0,.92,regionalStats(e.kind,s.stage,e.elite).damage);e.cooldown=2.25 }
  else if(e.kind==='hex') { if(d>12)return;warn(s,e,'lane','volley',e,.36,13,.82,regionalStats(e.kind,s.stage).damage);e.cooldown=2.85 }
  else if(e.kind==='moth'||e.kind==='weaver'){
    const c=frontierCast(e,p,d,s.stage);if(!c)return
    const pair=s.escort
    const pairedCast=pair?.phase==='forming' && pair.caster===e.id
    const opening=pairedCast && s.enemies.some(guard=>guard.id===pair.guard && guard.hp>0)
    if (opening) pair.phase='casting'
    else if (pairedCast) delete s.escort
    warn(s,e,c.shape,c.pattern,c,c.radius,c.length,opening?2.4:c.wind,c.damage,c.angle,c.inner);e.cooldown=BROODS[e.kind].rest
  }
  else {
    const damage=finalBossStats.stag
    const f=e.hp/e.maxHp<.52,turn=e.turn%3
    if(turn===0) { warn(s,e,'lane','charge',e,1.22,Math.min(d+2,15.5),f?.75:1.02,damage.charge) }
    else if(turn===1) {
      warn(s,e,'disc','slam',p,f?3.2:2.65,0,.95,damage.slam)
      if(f)for(const sign of [-1,1])warn(s,e,'disc','slam',{x:clamp(p.x+sign*3.3),z:clamp(p.z+sign*1.3)},2.15,0,1.22,damage.outerSlam)
    }else castCourtVolley(s,e,p)
    e.cooldown=f?1.85:2.45
  }
  e.turn++
}
function driveEnemies(s:State,dt:number,previous:V) {
  for(const e of s.enemies) {
    if(e.hp<=0)continue;turnGuard(e,s,dt);e.chill=Math.max(0,e.chill-dt);e.flash=Math.max(0,e.flash-dt);e.stun=Math.max(0,e.stun-dt);e.wind=Math.max(0,e.wind-dt);e.cooldown=Math.max(0,e.cooldown-dt)
    if (e.prowlAt!==undefined) {
      if (s.elapsed<e.prowlAt && s.kit.decoy?.target!==e.id) continue
      delete e.prowlAt
    }
    if(e.kind==='frostShade'||e.stun>0||e.wind>0)continue
    if (e.kind==='raven') {
      moveRaven(s,e,previous,dt,()=>hurtPlayer(s,finalBossStats.raven.rush),angle=>{
        shoot(s,e,angle,6,finalBossStats.raven.feather,true).ravenFeather=true
      })
      continue
    }
    if (s.kit.decoy && followDecoy(s,e,dt)) continue
    const p=s.cart ? skateTarget(s,e) : s.player
    const d=Math.max(.01,dist(e,p)),dx=(p.x-e.x)/d,dz=(p.z-e.z)/d;e.angle=Math.atan2(dx,dz)
    let speed=e.kind==='hound'?2.85:e.kind==='moth'?(d>3.3?2.7:0):e.kind==='weaver'?(d>7?1.8:d<4?-1:0):e.kind==='hex'?(d>7.5?1.95:d<5?-1.4:0):e.kind==='stag'?(d>4?1.8:0):1.64
    if(e.kind==='skate')speed=d>2.5?2.8:1.4;else if(e.kind==='cantor')speed=d>6?2:d<3?-1.1:0;else if(e.kind==='matron')speed=d>3?1.75:.6;else if(e.kind==='orrery')speed=d>6?1.45:.35
    if(s.stage===1&&s.route==='nest'&&routeGround('nest',e.x,e.z)==='resin')speed*=.56
    speed*=chillSpeed(e); if(s.mode==='nightmare')speed*=1.1
    if(e.cooldown===0)act(s,e,d,p)
    if(e.wind>0 || (holdingFormation(s,e) && d<=12))continue
    const sidestep=e.kind==='skate'?Math.sin(s.elapsed*1.15+e.id)*1.25:e.kind==='hex'?Math.sin(s.elapsed*.9+e.id)*.8:0
    e.x=clamp(e.x+(dx*speed+dz*sidestep)*dt);e.z=clamp(e.z+(dz*speed-dx*sidestep)*dt)
  }
  for(let a=0;a<s.enemies.length;a++)for(let b=a+1;b<s.enemies.length;b++){
    const u=s.enemies[a],v=s.enemies[b],d=dist(u,v),min=(u.radius+v.radius)*.88
    if(d>=min||d<.001)continue;const f=Math.min(1,dt*9)*(min-d)/d,dx=(u.x-v.x)*f,dz=(u.z-v.z)*f
    if(!u.wind && u.kind!=='frostShade'){u.x=clamp(u.x+dx);u.z=clamp(u.z+dz)}if(!v.wind && v.kind!=='frostShade'){v.x=clamp(v.x-dx);v.z=clamp(v.z-dz)}
  }
}
function resolveWarnings(s:State,dt:number) {
  for(const w of [...s.warnings]) {
    w.time-=dt
    if(!w.frostVolley&&!w.dodged&&s.player.dash>0&&w.time<.21&&inside(w,s.player,.35)){w.dodged=true;perfect(s)}
    if(w.time>0)continue
    if(w.sealSide){if(inside(w,s.player,.25))hurtPlayer(s,w.damage);const f=effect(s,'blast',w,w.radius,undefined,.56);f.forkCue='facet';continue}
    const e=s.enemies.find(o=>o.id===w.owner&&o.hp>0);if(!e)continue
    if(w.pattern==='volley'){
      if(w.frostVolley)releaseFrostVolley(s,w,w.frostVolley)
      else shoot(s,e,Math.atan2(w.dx,w.dz),6.1,w.damage,true)
    }else{
      if(inside(w,s.player,.25))hurtPlayer(s,w.damage,w.flankSide!==undefined)
      else if (w.hookLock) clearLane(s,w.hookLock,w,{x:w.x+w.dx*w.length,z:w.z+w.dz*w.length},w.radius,e.id)
      if(w.pattern==='swoop'||w.pattern==='facet'||w.pattern==='husks'||w.pattern==='wingbeat'||w.pattern==='geode'||w.pattern==='press'){
        const f=effect(s,'blast',w,w.radius,undefined,.72);f.forkCue=w.pattern;f.angle=Math.atan2(w.dx,w.dz);f.reach=w.length;f.inner=w.inner
        if(w.pattern==='press')pressMirrors(s,w,e)
        if(w.pattern==='swoop'){
          if(s.cart)strikeCart(s,w)
          e.x=clamp(w.x+w.dx*w.length);e.z=clamp(w.z+w.dz*w.length)
          landRoostDive(s,e,w)
        }
      }else if(w.pattern==='charge'){e.x=clamp(w.x+w.dx*w.length);e.z=clamp(w.z+w.dz*w.length);e.stun=.37;effect(s,'blast',e,e.radius*1.55,undefined,.34)}
      else if(w.pattern==='pollen'||w.pattern==='lattice'){
        if (w.pattern==='lattice' && s.escort?.caster===e.id && s.escort.phase==='casting') s.escort.phase='released'
        borrowCast(s,w,inside)
        const f=effect(s,'blast',w,w.shape==='ring'?w.radius:w.length/2,undefined,.46);f.frontierCue=w.pattern;f.angle=Math.atan2(w.dx,w.dz)
      }else effect(s,'blast',w,w.radius,undefined,.38)
    }
  }
  s.warnings=s.warnings.filter(w=>w.time>0)
}
function advanceShots(s:State,dt:number) {
  for(const sh of s.shots){
    if(sh.ttl<=0)continue
    const travel=sh.frostVolley?Math.min(dt,sh.ttl):dt
    const caught=steerWheel(sh,s.player,dt);sh.ttl-=dt; const ox=sh.x,oz=sh.z;sh.x+=sh.vx*travel;sh.z+=sh.vz*travel
    const hit=(p:V,r:number)=>{ const dx=sh.x-ox,dz=sh.z-oz,t=Math.min(1,Math.max(0,((p.x-ox)*dx+(p.z-oz)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(ox+t*dx-p.x,oz+t*dz-p.z)<=r+sh.radius }
    if(sh.hostile) { if(hit(s.player,.38)){hurtPlayer(s,sh.damage);sh.ttl=0} }
    else {
      const from={x:ox,z:oz};let seedAt=seedContact(s,sh,from)
      const crossed=(Number.isFinite(seedAt)||(s.mistGear?.id==='twinBell'&&sh.primary)||(s.link&&isReleasedPrimary(sh))||(sh.shuttleStamp!==undefined&&!sh.pinSpent)||spoilPending(s,sh)||antlerPending(s,sh))?s.enemies.map(e=>({e,t:entryTime(from,sh,e,sh.radius+e.radius)})).filter(c=>Number.isFinite(c.t)).sort((a,b)=>a.t-b.t):null
      const ignite=()=>{burstBell(s,(e,n)=>hurtEnemy(s,e,n));seedAt=Infinity}
      let stopped=false
      for(let j=0;j<(crossed??s.enemies).length;j++){
      const e=crossed?crossed[j].e:s.enemies[j];if(crossed&&seedAt<crossed[j].t)ignite()
      if(e.hp<=0||sh.touched.includes(e.id)||(!crossed&&!hit(e,e.radius)))continue
      sh.touched.push(e.id)
      if(sh.charged&&sh.primary)breakGuard(s,e,emitter(s))
      const heading=Math.atan2(sh.vx,sh.vz)
      if(guarded(e,sh)){signal(s,'parry',e,1.1);hurtEnemy(s,e,Math.max(1,Math.round(sh.damage*FIELD.chip)),false,heading,'guard');if(sh.wheel==='out'){returnWheel(sh);sh.touched.push(e.id)}else sh.ttl=0;stopped=true;break}
      if(sh.shuttleStamp!==undefined&&crossed){const t=crossed[j].t;pinContact(s,sh,{x:ox+t*(sh.x-ox),z:oz+t*(sh.z-oz)})}
      if(sh.claspPulse!==undefined)claspHit(s,sh,e.id)
      if(has(s,'huskheart')&&sh.primary&&sh.flourish==='release'&&sh.wheel!=='back')s.honeyWard=true
      shedAntler(s,sh,e)
      if (sh.antlerShot && sh.primary) {
        if (sh.touched.length === 1) recordSpoilUse(s.kit, 'antler')
        antlerCue(s, strikeFrostLine(s, sh, e) ? 'frostWeave' : 'antlerHit', e)
      }
      spoilHit(s,sh,e,(v,n)=>hurtEnemy(s,v,n,false,undefined,'heavy'))
      if(sh.primary)gainFocus(s,Math.min(e.hp,sh.damage)*.36)
      const bonus=hookDamage(s,sh,e.id)
      if (bonus) ferryCue(s,e,'hookStrike')
      const linked=s.link && isReleasedPrimary(sh) ? linkContact(s,e,sh) : 0
      const pair=s.escort
      const cut=pair?.phase==='casting' && pair.caster===e.id && isReleasedPrimary(sh)
      if (cut) pair.phase='cut'
      hurtEnemy(s,e,sh.damage+bonus+linked,cut,heading,bonus||sh.charged||sh.flourish||sh.antlerShot||sh.damage>=50?'heavy':'light');markMistTarget(s,e,sh);if(sh.primary)onPrimary(s,e,(target,n)=>hurtEnemy(s,target,n),emitter(s))
      if(sh.pierce--<=0){if(sh.wheel==='out')returnWheel(sh);else sh.ttl=0;stopped=true;break}
      }
      if(!stopped&&Number.isFinite(seedAt))ignite()
    }
    if(sh.wheel==='out'){sh.travel=(sh.travel??0)+Math.hypot(sh.x-ox,sh.z-oz);if(sh.travel>=FORM_RULES.wheelRange||Math.max(Math.abs(sh.x),Math.abs(sh.z))>LIMIT+1)returnWheel(sh)}
    if(caught||(!sh.wheel&&Math.max(Math.abs(sh.x),Math.abs(sh.z))>LIMIT+2.5))sh.ttl=0
  }
  s.shots=s.shots.filter(k=>k.ttl>0)
}
function pick(s:State,d:Drop) { const p=s.player;if(d.kind==='heart'){p.hp=Math.min(p.maxHp,p.hp+14);effect(s,'heal',p,1,14)}else{s.embers++;p.novaCd=Math.max(0,p.novaCd-.72);if(has(s,'root'))p.hp=Math.min(p.maxHp,p.hp+2)} }
function clear(s:State) {
  if(s.mirrorOrder)clearMirrors(s)
  collectBell(s);collectShuttle(s);clearSpoilTemps(s);s.terrainTone=0;clearThread(s);s.bell.seed=s.bell.origin=null
  for(const d of s.drops)pick(s,d);s.drops=[];s.shots=[];s.warnings=[];effect(s,'clear',s.player,3)
  s.technique=newTechnique();s.art.cast=null;s.phase=s.stage===2?'won':'reward'
  if(s.phase==='reward'){
    const available=['twin','thread','flint','sun','fox','root'].filter(k=>!has(s,k));s.choices=[]
    if(s.stage===1&&s.route!=='classic')s.choices=s.route==='nest'?['resound','huskheart']:['reweave','mirrorstep']
    const order=s.prismOrder
    if(s.stage===1 && s.route==='classic' && order?.phase==='fired' && (order.wolves>=2 || order.interrupted))
      s.choices.push('prismClasp')
    const drawBasic=()=>available.splice(Math.floor(random(s)*available.length),1)[0]
    while(s.choices.length<3)s.choices.push(drawBasic())
    // Draw the usual third card first, then replace an unusable specialty in its own slot.
    const charm=RELICS[s.choices[0]].charm
    if(charm && !s[charm].owned)s.choices[0]=drawBasic()
    offerMistUpgrade(s)
  }
}
type Departure = { route:RouteId; style?:LinkStyle; finish?:LinkFinish; commission?:'prism'|'mirrors'|'cart'; ferry?:boolean; moorings?:boolean }
export function chooseRelic(s:State,k:string,destination:RouteId|Departure='classic',mirrorOrder=false, cartOrder=false, ferry=false, mooringOrder=false) {
  const route=typeof destination==='string' ? destination : destination.route
  if (typeof destination==='object') {
    mirrorOrder=destination.commission==='mirrors'
    cartOrder=destination.commission==='cart'
    ferry=!!destination.ferry
    mooringOrder=!!destination.moorings
  }
  if(s.phase!=='reward'||!s.choices.includes(k)||!Object.hasOwn(FORKS,route))return
  const required=RELICS[k]?.charm
  const switchedCharm=required && !s[required].worn ? required : undefined
  if(required && !wearCharm(s,required))return
  if (typeof destination==='object') {
    if (s.stage===0 && destination.style && Object.hasOwn(LINK_STYLES,destination.style))
      s.link={style:destination.style,uses:0}
    if (s.stage===1 && s.link && destination.finish && Object.hasOwn(LINK_FINISHES,destination.finish))
      s.link.finish=destination.finish
  }
  // A hit in the previous area used that area's finisher.
  if (s.link) delete s.link.last
  if(s.stage===0){s.route=route;s.mirrorOrder=route==='vault'&&mirrorOrder}
  if (s.stage===0 && route==='classic' && typeof destination==='object' && destination.commission==='prism')
    s.prismOrder={phase:'accepted',rail:null,wolves:0,interrupted:false}
  if (s.stage === 0 && route === 'nest' && cartOrder) s.cartOrder = 'accepted'
  if (s.stage === 1 && s.cartOrder) delete s.cartOrder
  if (s.stage===1 && ferry && s.kit.owned.includes('antler')) {
    s.ferry=true
    if (mooringOrder && s.kit.owned.includes('whistle')) s.moorings = mooringPosts()
  }
  if(k==='prismClasp')s.prismClasp={uses:0}
  if(k==='huskheart')s.honeyWard=true
  s.relics.push(k);const p=s.player
  Object.assign(p,departureHealth(p,k))
  if(k==='fox')p.dashMax=FOXSTEP.cooldown
  p.x=0;p.z=2;p.dash=p.dashCd=p.novaCd=p.cd=p.riposte=0;p.invul=.8;p.moving=false;p.angle=Math.PI
  s.stage++;clearThread(s);s.bell.seed=s.bell.origin=null;s.technique=newTechnique();s.art.cast=null;s.beacon=beaconFor(s.stage);s.arcReady=0;s.surge=0;s.wave=0;const next=s.stage===1&&s.route!=='classic'?routeWaves[s.route]:rooms[s.stage];s.waves=next.length;s.stageTotal=next.reduce((a,w)=>a+w.length,0)+(s.stage===1&&s.mirrorOrder?1:0);s.stageKills=0;s.between=0;s.choices=[];s.enemies=[];s.fx=[];s.combo=0;s.comboTime=0;s.phase='fight';wave(s)
  return {switchedCharm}
}
export function step(s:State,i:Input,dt:number) {
  if(s.phase!=='fight'||!(dt>0))return;dt=Math.min(dt,.05)
  const p=s.player;s.elapsed+=dt;s.arcReady=Math.max(0,s.arcReady-dt);s.surge=Math.max(0,s.surge-dt);s.comboTime=Math.max(0,s.comboTime-dt);if(!s.comboTime)s.combo=0
  s.stagger=Math.max(0,s.stagger-dt);for(const f of s.fx)f.age+=dt;s.fx=s.fx.filter(f=>f.age<f.life)
  p.riposte=Math.max(0,p.riposte-dt);p.invul=Math.max(0,p.invul-dt);p.dashCd=Math.max(0,p.dashCd-dt);p.novaCd=Math.max(0,p.novaCd-dt);p.cd=Math.max(0,p.cd-dt)
  if (s.link?.mark && s.link.mark.until<=s.elapsed) delete s.link.mark
  if (s.prismClasp?.opening && s.prismClasp.opening.until<=s.elapsed) delete s.prismClasp.opening
  if (s.kit.opening && s.kit.opening.until<=s.elapsed) delete s.kit.opening
  const len=Math.hypot(i.mx,i.mz),mx=i.mx/Math.max(1,len),mz=i.mz/Math.max(1,len);p.moving=len>.06
  if(i.dash&&p.dashCd===0){
    abandonHook(s);s.bell.origin={x:p.x,z:p.z};if(s.element==='arc')s.arcReady=3
    p.dx=p.moving?mx/len*Math.max(1,len):Math.sin(p.angle);p.dz=p.moving?mz/len*Math.max(1,len):Math.cos(p.angle)
    p.dash=.21;p.invul=.25;p.dashCd=p.dashMax;effect(s,'dash',p,1.45,undefined,.32)
    if(has(s,'fox')){
      effect(s,'nova',p,FOXSTEP.radius,undefined,.32)
      for(const e of s.enemies)if(dist(e,p)<FOXSTEP.radius+e.radius)hurtEnemy(s,e,FOXSTEP.damage)
    }
  }
  if(s.kit.decoy && (s.kit.decoy.left-=dt)<=1e-8)delete s.kit.decoy
  tickSpoils(s,dt);tickBell(s,dt);tickShuttle(s,dt)
  s.terrainTone=s.stage===1&&s.route==='vault'&&!p.moving&&p.dash<=0&&routeGround('vault',p.x,p.z)==='glass'?Math.min(.36,s.terrainTone+dt):0
  if(i.ultimate||s.art.cast){const cue=(kind:'invoke'|'impact',at:V,size:number)=>effect(s,kind,at,size,undefined,kind==='invoke'?.3:.38);if(i.ultimate)startArt(s,cue);tickArt(s,dt,(e,n,angle)=>hurtEnemy(s,e,n,false,angle,'heavy'),cue)}
  if(s.terrainTone>=.35&&i.fire&&!i.released)s.technique.held=Math.min(FORM_RULES.charge,s.technique.held+dt*.65)
  const beforeFlight = s.ferry ? {x:p.x,z:p.z} : p
  const fallenFrom = s.kit.antler?.phase === 'fallen' ? { x: p.x, z: p.z } : null
  const loaded = s.kit.antler?.phase === 'loaded' ? s.kit.antler : null
  if (loaded && i.pressed) loaded.tap = true
  const recastKiln=!!(i.skill&&s.technique.kiln)
  const skillHit = (e:Entity,n:number,interrupt=false,source?:'plume'|'kiln')=>{
    const nails=e.nails??0
    const sever=nails===MIST.maxNails && has(s,'nailBreak') && !e.elite && !isLord(e.kind) && windingUp(s,e)
    if(nails){
      delete e.nails
      effect(s,'blast',e,nails,undefined,.32).mistCue='extract'
    }
    hurtEnemy(s,e,directDamage(n,'technique',s.training,runLevel(s.stage))+linkContact(s,e)+nails*MIST.nailDamage,interrupt||sever,undefined,source==='kiln'?'light':'heavy',source)
  }
  const heavy=tickTechnique(s,i,dt,skillHit,formSignal(s))
  if(s.prismOrder?.phase==='aim' && s.landmark) selectRail(s.prismOrder,s.landmark,p)
  if(i.nova&&p.novaCd===0)nova(s)
  const mistFrom=hasMistFinds(s)?{x:p.x,z:p.z}:undefined
  if(p.dash>0){const ox=p.x,oz=p.z;p.x=clamp(p.x+p.dx*18*dt);p.z=clamp(p.z+p.dz*18*dt);brushBloom(s,ox,oz)}else{
    p.x=clamp(p.x+mx*5.65*dt);p.z=clamp(p.z+mz*5.65*dt)
    if(heavy){s.technique.buffer=s.technique.beat=s.technique.window=0;attack(s,i,'release')}
    else if ((i.fire || s.technique.buffer > 0) && p.cd === 0) {
      const antler = !!loaded?.tap && p.riposte <= 0
      if (loaded) loaded.tap = false
      const finisher = nextBeat(s)
      attack(s, i.aim || !s.technique.bufferAim ? i : {...i, aim:s.technique.bufferAim},
        finisher && !antler ? 'finisher' : undefined, antler)
    } else if(i.aim)p.angle=Math.atan2(i.aim.x-p.x,i.aim.z-p.z);else if(p.moving&&!i.fire)p.angle=Math.atan2(mx,mz)
  }
  if(mistFrom)collectMistFind(s,mistFrom)
  if (loaded && !i.fire && s.technique.buffer <= 0) loaded.tap = false
  if(s.technique.kiln)resolveKiln(s,dt,recastKiln,(e,n)=>skillHit(e,n,false,'kiln'))
  if(s.technique.plume)resolvePlume(s,dt,(e,n)=>skillHit(e,n,false,'plume'))
  if (s.cart) moveCart(s, dt)
  tickLandmark(s,dt,(e,n)=>hurtEnemy(s,e,n,true,undefined,'heavy'));driveEnemies(s,dt,beforeFlight);resolveWarnings(s,dt);tripThread(s,(e,n)=>hurtEnemy(s,e,n,false,undefined,'heavy'));advanceShots(s,dt);p.dash=Math.max(0,p.dash-dt)
  s.enemies=s.enemies.filter(e=>e.hp>0)
  const clasp=s.prismClasp, opening=clasp?.opening
  if (clasp && opening && (s.phase!=='fight' || !s.enemies.some(e=>opening.targets.includes(e.id)))) delete clasp.opening
  if (s.enemies.length === 0 || s.phase !== 'fight') {
    if (s.link) delete s.link.mark
    delete s.kit.antler
    delete s.kit.decoy
    if (s.kit.active === 'antler' && s.between < 0) {
      for (const shot of s.shots) delete shot.antlerStamp
      s.fx = s.fx.filter(f => f.antlerCue !== 'antlerFall')
    }
  } else if (fallenFrom) collectAntler(s, fallenFrom, dt)
  if (s.cart) settleCart(s)
  updateBeacon(s,dt,emitter(s))
  const remain:Drop[]=[];for(const d of s.drops){d.age+=dt;let r=dist(d,p);if(r<4.15&&d.age>.16){const t=Math.min(1,dt*8);d.x+=(p.x-d.x)*t;d.z+=(p.z-d.z)*t;r=dist(d,p)}if(r<.6&&d.age>.14)pick(s,d);else remain.push(d)}s.drops=remain
  if(s.phase==='fight'&&s.enemies.length===0){if(s.technique.kiln)delete s.technique.kiln;if(s.technique.plume)delete s.technique.plume;if(s.between<0)s.between=s.wave>=s.waves?.55:1.05;s.between-=dt;if(s.between<=0){if(s.wave<s.waves)wave(s);else clear(s)}}
}
