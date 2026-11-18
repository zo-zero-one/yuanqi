import type { FX } from './types'

type Cue = FX | 'click' | 'select' | 'win' | 'lose'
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
export function sound(c:Cue) {
  if(muted||!ctx||ctx.state!=='running')return
  const t=ctx.currentTime;if(t-(last[c]??-10)<(c==='hit'?.085:c==='spawn'?.3:.045))return;last[c]=t
  switch(c){
    case 'click':note(454,305,.075,.15,'triangle');break
    case 'select':case 'heal':note(550,550,.15,.16);note(825,825,.26,.16,'sine',.075);break
    case 'muzzle':rush(.086,2600,.43);note(445,120,.075,.24,'triangle');break
    case 'hit':rush(.08,1250,.42);note(170,60,.08,.21,'triangle');break
    case 'kill':note(270,95,.17,.25,'triangle');rush(.12,2100,.35);break
    case 'dash':rush(.23,2900,.46);break
    case 'perfect':note(830,910,.19,.28);note(1320,1460,.33,.2,'sine',.06);break
    case 'nova':rush(.45,2200,.8);note(105,40,.48,.6);note(420,620,.36,.23,'triangle');break
    case 'hurt':note(125,44,.22,.5,'sawtooth');rush(.14,480,.35);break
    case 'blast':note(90,44,.24,.27);rush(.2,670,.45);break
    case 'spawn':note(115,145,.22,.12,'triangle');break
    case 'win':case 'clear': [392,494,587,784].forEach((f,i)=>note(f,f,.46,.2,'triangle',i*.095));break
    case 'lose':[330,294,220,165].forEach((f,i)=>note(f,f,.42,.19,'triangle',i*.14));break
  }
}
