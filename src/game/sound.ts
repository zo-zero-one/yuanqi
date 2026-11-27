import type { AntlerCue } from './antler'
import type { CartCue } from './cart'
import type { MirrorCue } from './mirrors'
import type { ForkCue } from './routes'
import type { BellCue } from './bell'
import type { ShuttleCue } from './shuttle'
import type { Effect, ElementId, FX, FieldCue, FormCue, FrontierCue, KilnCue, PlumeCue } from './types'

export type Cue = import('./ferry').FerryCue | AntlerCue | CartCue | KilnCue | PlumeCue | MirrorCue | ForkCue | FX | BellCue | ShuttleCue | FrontierCue | FieldCue | FormCue | 'click' | 'select' | 'win' | 'lose' | 'thump' | `${'invoke'|'impact'}-${ElementId}`
export function combatCue(f:Effect,element:ElementId):Cue|null {
  if(f.ferryCue)return f.ferryCue
  if(f.kind==='hit'&&(f.contact?.plume||f.contact?.kiln))return null
  if(f.kind==='blast'&&f.kilnCue)return f.kilnCue
  if(f.kind==='blast'&&f.plumeCue)return f.plumeCue
  if(f.antlerCue)return f.antlerCue
  if(f.cartCue)return f.cartCue
  if(f.mirrorCue)return f.mirrorCue
  if(f.lootModel)return 'equip'
  if(f.forkCue)return f.forkCue
  if(f.kind==='blast'&&f.bellCue)return f.bellCue
  if(f.kind==='blast'&&f.shuttleCue)return f.shuttleCue
  if(f.frontierCue)return f.frontierCue
  if(f.formCue)return f.formCue
  if(f.kind==='invoke'||f.kind==='impact')return `${f.kind}-${element}`
  if(f.contact?.tone==='guard')return null
  if(f.contact?.tone==='heavy')return 'thump'
  return f.cue??f.kind
}
let ctx: AudioContext | undefined, master: GainNode | undefined, muted = false, noise: AudioBuffer | undefined
const last: Partial<Record<Cue, number>> = {}
export function muteSound(value: boolean) { muted = value; if (ctx && master) master.gain.setTargetAtTime(value ? 0 : .34, ctx.currentTime, .035) }
export function unlockSound() {
  if (muted) return
  try {
    if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = .34; master.connect(ctx.destination) }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  } catch { return }
}
function note(f: number, end: number, duration: number, level: number, type: OscillatorType = 'sine', delay = 0) {
  if (!ctx || !master) return
  const t=ctx.currentTime+delay, osc=ctx.createOscillator(), env=ctx.createGain(); osc.type=type
  osc.frequency.setValueAtTime(f,t); osc.frequency.exponentialRampToValueAtTime(end,t+duration)
  env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(level,t+.009);env.gain.exponentialRampToValueAtTime(.0001,t+duration)
  osc.connect(env);env.connect(master);osc.start(t);osc.stop(t+duration+.01);osc.onended=()=>{osc.disconnect();env.disconnect()}
}
function rush(duration:number,freq:number,level:number) {
  if(!ctx||!master)return
  if(!noise){noise=ctx.createBuffer(1,ctx.sampleRate*.6,ctx.sampleRate);const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1}
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),t=ctx.currentTime;src.buffer=noise;filter.type='bandpass';filter.frequency.setValueAtTime(freq,t);filter.frequency.exponentialRampToValueAtTime(freq*.24,t+duration);filter.Q.value=.65;gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);src.connect(filter);filter.connect(gain);gain.connect(master);src.start();src.stop(t+duration);src.onended=()=>{src.disconnect();gain.disconnect();filter.disconnect()}
}
let kilnBeats=0
export function sound(c:Cue) {
  if(c==='kilnPlant')kilnBeats=0
  if(c==='kilnBeat')kilnBeats++
  if(muted||!ctx||ctx.state!=='running')return
  const t=ctx.currentTime;if(t-(last[c]??-10)<(c==='hit'?.085:c==='spawn'?.3:.045))return;last[c]=t
  switch(c){
    case 'ravenWind': note(154,88,.19,.13,'triangle');break
    case 'ravenRush': rush(.25,850,.24);break
    case 'ravenLand': note(188,67,.10,.15,'triangle');note(137,62,.11,.12,'triangle',.075);break
    case 'ravenFan': rush(.14,1700,.18);break
    case 'hookStrike': note(580,910,.085,.14,'triangle');note(740,310,.12,.08,'sine',.05);break
    case 'postBreak': note(155,42,.16,.23,'sawtooth');note(435,94,.10,.12,'triangle',.05);break
    case 'decoyCall': note(920,1180,.13,.13,'sine');note(860,680,.14,.09,'sine',.09);break
    case 'antlerFall': rush(.06,2400,.12);note(1170,770,.12,.10,'triangle');break
    case 'antlerCatch': note(690,860,.08,.16,'triangle');note(1300,1780,.11,.10,'sine',.045);break
    case 'antlerFire': rush(.065,2800,.19);note(490,182,.10,.14,'triangle');break
    case 'frostWeave': note(698,880,.13,.13,'triangle');note(1046,1318,.21,.11,'sine',.07);break
    case 'antlerHit': rush(.10,1400,.21);note(260,95,.10,.18,'triangle');break
    case 'waxCrack':rush(.07,1620,.22);note(293,112,.12,.16,'triangle');break
    case 'waxBreak':rush(.16,1280,.24);note(224,73,.21,.18,'triangle');note(132,62,.16,.13,'triangle',.055);break
    case 'fireflyScatter':note(930,1244,.12,.10);note(740,523,.23,.12,'sine',.07);break
    case 'fireflyHatch':note(622,698,.19,.13);note(830,932,.32,.12,'sine',.09);note(1108,1244,.36,.085,'sine',.17);break
    case 'kilnPlant':rush(.073,920,.17);note(211,98,.14,.19,'triangle');note(387,319,.12,.092,'sine',.033);break
    case 'kilnBeat':{
      const f=kilnBeats===2?494:392
      note(168,112,.067,.19,'triangle');note(f,f*.95,.24,.15);note(f*2.71,f*2.66,.135,.083,'sine',.011);break
    }
    case 'kilnDraw':rush(.23,2310,.30);note(814,329,.24,.106,'sine');note(1280,583,.16,.053,'triangle',.032);break
    case 'kilnClose':note(286,139,.10,.12,'triangle');note(238,104,.12,.14,'triangle',.033);note(165,68,.19,.19,'triangle',.072);break
    case 'kilnStrike':note(1543,1284,.072,.12,'triangle');note(2617,2420,.117,.083,'sine',.014);break
    case 'pin':rush(.052,740,.18);note(223,72,.095,.23,'triangle');note(638,472,.061,.075,'sine',.012);break
    case 'sweep':rush(.24,2460,.43);break
    case 'strike':note(1043,801,.088,.20,'triangle');note(2491,2072,.136,.13,'sine',.008);note(3143,2570,.079,.072,'sine',.017);break
    case 'fold':note(539,331,.070,.088,'triangle');note(312,190,.085,.10,'triangle',.068);break
    case 'collapse':rush(.078,3900,.24);note(1620,580,.088,.18,'triangle');note(2531,1890,.09,.09,'sine',.018);break
    case 'refract':note(111,41,.16,.32,'triangle');rush(.13,880,.25);note(1955,1510,.23,.21,'sine',.058);note(2840,2110,.18,.085,'triangle',.082);break
    case 'offAxis':note(417,312,.35,.13,'sine',.105);note(429,304,.37,.11,'sine',.105);break
    case 'husks':rush(.23,970,.39);note(153,54,.25,.28,'triangle');note(569,239,.14,.13,'sine',.038);break
    case 'wingbeat':rush(.36,790,.43);note(123,46,.37,.36,'triangle');note(261,87,.20,.16,'sine',.084);break
    case 'geode':note(811,742,.32,.20,'sine');note(1810,1470,.24,.12,'sine',.041);rush(.19,1670,.27);break
    case 'press':note(98,38,.36,.37,'triangle');rush(.32,670,.42);note(704,658,.31,.13,'sine',.082);break
    case 'swoop':rush(.21,3100,.31);note(570,170,.17,.16,'triangle');break
    case 'facet':note(1202,814,.21,.21,'sine');note(1624,1100,.15,.10,'sine',.04);break
    case 'plume':rush(.19,2800,.30);note(430,780,.16,.14,'triangle');break
    case 'shell':note(227,178,.16,.20,'triangle');note(584,477,.19,.14,'sine',.034);break
    case 'lens':note(1124,1633,.13,.16,'sine');note(1438,1110,.23,.13,'sine',.07);break
    case 'facetguard':rush(.20,1850,.31);note(382,104,.23,.22,'triangle');break
    case 'click':note(454,305,.075,.15,'triangle');break
    case 'select':case 'heal':note(550,550,.15,.16);note(825,825,.26,.16,'sine',.075);break
    case 'muzzle':rush(.086,2600,.43);note(445,120,.075,.24,'triangle');break
    case 'hit':rush(.08,1250,.42);note(170,60,.08,.21,'triangle');break
    case 'thump':note(148,49,.14,.31,'triangle');rush(.11,1600,.34);break
    case 'finisher':note(622,830,.085,.13,'triangle');note(1245,1050,.13,.085,'sine',.035);break
    case 'release':note(311,933,.095,.15,'triangle');note(622,196,.18,.12,'sine',.042);break
    case 'starAim':note(880,880,.13,.105);note(1320,1320,.17,.08,'sine',.042);break
    case 'starRain':note(1661,698,.095,.105);note(1245,466,.12,.10,'triangle',.028);break
    case 'recall':note(293,587,.14,.12,'triangle');note(587,294,.20,.12,'sine',.064);break
    case 'drop':note(932,921,.44,.17);note(2384,2297,.16,.073,'sine');note(1397,1385,.36,.105,'sine',.14);break
    case 'equip':note(466,462,.26,.15,'triangle');note(698,693,.34,.14,'sine',.072);note(932,928,.55,.15,'sine',.15);note(2384,2320,.16,.065,'sine',.15);break
    case 'plant':note(1397,1110,.09,.105);note(1046,1376,.14,.09,'sine',.105);note(349,346,.26,.075,'triangle',.11);break
    case 'burst':rush(.19,3400,.25);note(174,87,.26,.23,'triangle');note(698,684,.40,.17);note(1768,1690,.23,.081);note(932,920,.39,.13,'sine',.092);note(1397,1368,.44,.10,'sine',.16);break
    case 'shuttleDrop':note(1568,1480,.13,.093);note(1047,988,.29,.12,'triangle',.065);note(784,784,.34,.094,'sine',.17);break
    case 'shuttleFind':note(392,398,.23,.12,'triangle');note(587,590,.21,.12,'sine',.072);note(880,880,.34,.13,'sine',.15);note(1319,1317,.32,.065,'sine',.16);break
    case 'starPin':note(1760,1050,.052,.14,'triangle');note(784,782,.19,.105);break
    case 'starLink':note(294,588,.12,.14,'triangle');note(784,784,.27,.11,'sine',.073);note(1175,1175,.30,.083,'sine',.088);break
    case 'starCross':rush(.095,3100,.15);note(293,220,.105,.15,'triangle');note(465,1245,.27,.14,'sine',.025);note(932,1760,.18,.08,'triangle',.10);note(1175,1175,.20,.13,'sine',.397);note(1760,1755,.18,.076,'sine',.417);break
    case 'bloom':rush(.18,2800,.33);[523,784,1046].forEach((f,i)=>note(f,f*1.08,.21,.12,'sine',i*.036));break
    case 'prism':note(392,196,.26,.19,'triangle');[784,1175,1568].forEach((f,i)=>note(f,f*.98,.32,.12,'sine',i*.052));break
    case 'pollen':rush(.22,2100,.27);note(659,440,.23,.16,'triangle');note(988,660,.24,.10,'sine',.045);break
    case 'lattice':note(1109,554,.16,.13,'triangle');note(1661,830,.21,.11,'sine',.045);break
    case 'reversal':note(196,98,.23,.16);note(587,784,.16,.105,'triangle');note(1175,1568,.23,.085,'sine',.052);break
    case 'invoke-cinder':note(138,321,.39,.19,'triangle');note(415,618,.3,.11);break
    case 'impact-cinder':rush(.31,1920,.62);note(124,34,.39,.52);note(214,76,.17,.22,'triangle');break
    case 'invoke-rime':note(511,770,.23,.14);note(826,1030,.19,.13,'sine',.07);break
    case 'impact-rime':rush(.19,3100,.36);[1320,1680,2150].forEach((f,i)=>note(f,f*.73,.23,.15,'sine',i*.026));break
    case 'invoke-arc':note(345,905,.19,.12,'triangle');note(720,1330,.14,.08,'sine',.04);break
    case 'impact-arc':rush(.13,3050,.45);note(710,168,.11,.15,'sawtooth');note(130,55,.14,.23);break
    case 'kill':note(270,95,.17,.25,'triangle');rush(.12,2100,.35);break
    case 'dash':rush(.23,2900,.46);break
    case 'perfect':note(830,910,.19,.28);note(1320,1460,.33,.2,'sine',.06);break
    case 'nova':rush(.45,2200,.8);note(105,40,.48,.6);note(420,620,.36,.23,'triangle');break
    case 'ignition':note(132,37,.26,.48,'triangle');rush(.24,1650,.61);break
    case 'shatter':for(const [i,f] of [1010,1570,2130].entries())note(f,f*.68,.13,.14,'sine',i*.028);rush(.12,3900,.26);break
    case 'chain':note(385,960,.085,.15,'sawtooth');note(1480,420,.13,.13,'triangle',.046);break
    case 'parry':note(690,460,.12,.16,'square');note(1090,950,.15,.14,'sine');break
    case 'break':rush(.23,3100,.47);note(740,190,.21,.28,'triangle');break
    case 'beacon':[349,523,698,880].forEach((f,i)=>note(f,f,.42,.17,'sine',i*.08));break
    case 'hurt':note(125,44,.22,.5,'sawtooth');rush(.14,480,.35);break
    case 'blast':note(90,44,.24,.27);rush(.2,670,.45);break
    case 'spawn':note(115,145,.22,.12,'triangle');break
    case 'win':case 'clear': [392,494,587,784].forEach((f,i)=>note(f,f,.46,.2,'triangle',i*.095));break
    case 'lose':[330,294,220,165].forEach((f,i)=>note(f,f,.42,.19,'triangle',i*.14));break
  }
}

const scores = [
  { beat: .38, root: 146.83, path: [0,7,-1,12,3,-1,10,-1,0,-1,7,5,3,-1,-1,10] },
  { beat: .34, root: 138.59, path: [0,-1,7,8,-1,3,-1,12,0,7,-1,3,-1,10,8,-1] },
  { beat: .245, root: 130.81, path: [0,-1,7,3,0,10,7,-1,0,3,5,7,0,10,8,7] },
]
let scoreBus: GainNode | undefined, lastRoom=-1, nextBeat=0, beatNumber=0
function voice(bus:GainNode,t:number,hz:number,life:number,peak:number,wave:OscillatorType,drop=1){
  if(!ctx)return
  const osc=ctx.createOscillator(), env=ctx.createGain();osc.type=wave;osc.frequency.setValueAtTime(hz,t);if(drop!==1)osc.frequency.exponentialRampToValueAtTime(hz*drop,t+life)
  env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(peak,t+Math.min(.035,life/5));env.gain.exponentialRampToValueAtTime(.0001,t+life);osc.connect(env);env.connect(bus);osc.start(t);osc.stop(t+life+.01);osc.onended=()=>{osc.disconnect();env.disconnect()}
}
export function quietScore(){
  if(ctx&&scoreBus){const old=scoreBus;old.gain.setTargetAtTime(0,ctx.currentTime,.035);setTimeout(()=>old.disconnect(),210)}
  scoreBus=undefined;lastRoom=-1
}
export function scoreFrame(room:number){
  if(!ctx||!master||muted||ctx.state!=='running'){if(scoreBus)quietScore();return}
  if(lastRoom!==room||!scoreBus){quietScore();scoreBus=ctx.createGain();scoreBus.gain.value=.58;scoreBus.connect(master);nextBeat=ctx.currentTime+.12;beatNumber=0;lastRoom=room}
  const score=scores[room];if(nextBeat<ctx.currentTime)nextBeat=ctx.currentTime+.025
  while(nextBeat<=ctx.currentTime+.19){
    const b=beatNumber%16,phrase=Math.floor(beatNumber/16)%4,root=score.root*2**([0,-2,-5,0][phrase]/12),n=score.path[b],t=nextBeat
    if(n>=0){const hz=root*2**(n/12);voice(scoreBus,t,hz*2,room===2?.33:.72,.105,'triangle');voice(scoreBus,t+.012,hz*4,.26,.032,'sine');if(room===1&&b%3===0)voice(scoreBus,t+.17,hz*3,.72,.035,'sine')}
    if(b===0||b===8){voice(scoreBus,t,root*.5,score.beat*6.8,.14,'sine');voice(scoreBus,t+.04,root*.75,score.beat*5.3,.045,'triangle')}
    if(room===2&&b%4===0)voice(scoreBus,t,93,.24,b%8===0?.26:.16,'sine',.48)
    nextBeat+=score.beat;beatNumber++
  }
}
