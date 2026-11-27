import { mistBrief } from './mistEncounters'
import { liveShade } from './frostHunt'
import { MIST_FINDS, hasMistFinds } from './mistRelics'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, AudioLines, Check, ChevronsRight, Clock3, Crosshair, Flame, GitFork, Heart, MousePointer2, Pause, Play as PlayIcon, RotateCcw, Sparkles, Swords, VolumeX, Wind, Zap } from 'lucide-react'
import { createRun, step, chooseRelic, RELICS } from './sim'
import { levelPreview, relicPreview } from './relicGrowth'
import { runLevel } from './runGrowth'
import { WorldView } from './view'
import { combatCue, quietScore, scoreFrame, sound, type Cue } from './sound'
import { blankInput, FIXED_STEP as fixed, STAGES, type BowSkill, type WheelSkill, type FieldCue, type FormCue, type PlumeCue, type FrameId, type ElementId, type Mode, type Phase, type State } from './types'
import { FieldNotes, LoadoutStrip, fieldSnapshot, encounterTip, heading } from './FieldHud'
import { ARMAMENTS } from './arsenal'
import { CharmNote, CharmPickup, CharmStrip, bellSnapshot, shuttleSnapshot } from './BellHud'
import { charms, CharmMenu } from './CharmDetails'
import { charmVault, loadoutOf, type CharmId } from './charmVault'
import { wearCharm } from './shuttle'
import { FinalePrize, TrophyMenu, TrophyStrip } from './TrophyCabinet'
import { wearSpoil, type FinaleItem, type SpoilId } from './spoils'
import { FORKS, forkPatterns, roostRefuge, isLord, routeStage, type RouteId } from './routes'
import { SPOILS } from './spoils'
import { spoilsVault } from './spoilsVault'
import { cartResults, type CartResult } from './cart'
import { frostAim, FROST_WEAVE_HINT } from './antler'
import { GearRecap } from './GearRecap'
import { gearResults } from './gearResults'
import { FinishChoice, LinkRecap, LinkStrip, StyleChoice, linkSnapshot } from './LinkPanel'
import type { LinkFinish, LinkStyle } from './huntLink'
import { ForkDossier } from './ForkDossier'
import { orderResult } from './prismOrder'
import { FERRY, ravenTells } from './ferry'
import { itemName, huntingStep, targetRoutes, type HuntItem, type HuntTarget } from './huntTarget'
const forkTells:Record<string,string>={husks:'种荚 · 离开落点',wingbeat:'羽潮 · 贴身进内圈',swoop:'俯冲 · 横向闪避',facet:'落晶 · 离开脚下',geode:'晶印 · 横移避让',press:'双轨 · 穿过中缝'}
import { ArtSeal, sealSnapshot } from './ArtSeal'
import { ARTS, FOCUS_MAX } from './skills'
import { FORM_RULES, skillFor, weaponName } from './forms'
import { KilnBookPanel, KilnMark, kilnPhase, kilnSnapshot, skillAction, type KilnFlash } from './KilnHud'
type FormFlash=FormCue|PlumeCue
const formNames:Record<FormFlash,string>={finisher:'第三拍 · 破律',release:'满弦 · 释击',starAim:'星雨钉阵',starRain:'星雨落击',recall:'镜轮回潮',reversal:'烬返 · 逆潮震断',pin:'已落翎 · 移开回扫',sweep:'回翎 · 挥空',strike:'回翎 · 击中',fold:'收翎 · 未回扫'}
const reactionNames: Record<FieldCue,string> = {ignition:'三纹爆燃',shatter:'寒印击碎',chain:'雷弧放电',beacon:'青焰已燃',parry:'正面格挡 · 绕侧或震荡',break:'盾面击破'}
import './play.css'

import { nextTraining, startingHealth, trainingRank, type Training, type Focus } from './training'

type Props = { bankedEmbers:number; trainingFocus:Focus; target: HuntTarget; onFound: (id: HuntItem) => boolean; mode: Mode; element: ElementId; frame?:FrameId; bowSkill:BowSkill; wheelSkill:WheelSkill; onExit: (destination?: 'cabinet') => void; onFinish: (s: State) => Promise<FinaleItem | null>; muted: boolean; onMute: () => void }
type Skill = 'attack' | 'dash' | 'nova' | 'ultimate' | 'skill'
type Screen = Phase | 'pause' | 'error'
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (n: number) => `${pad(Math.floor(n / 60))}:${pad(Math.floor(n) % 60)}`
const percent = (n: number, max: number) => 100 * Math.max(0, Math.min(1, n / (max || 1)))
const modeLabel = (m: Mode) => m === 'hunt' ? '狩猎' : '梦魇'
const hotkeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'KeyJ', 'Space', 'KeyE', 'KeyR', 'KeyQ'])
const relicIcons = { split: GitFork, pierce: ArrowUpRight, rapid: ChevronsRight, nova: Sparkles, dash: Wind, heart: Heart }

function snapshot(s: State, screen: Screen, intro: boolean, loot: string, perfect: boolean, hurt: boolean, waiting: boolean) {
  const p = s.player, boss = s.enemies.find(e => isLord(e.kind) && e.hp>0)
  const shade=liveShade(s)
  const splitCrown=boss?.kind==='stag' && s.frostShadeId!==undefined
  const shadeHealth=shade && {hp:Math.ceil(shade.hp),max:shade.maxHp,casting:s.warnings.some(w=>w.frostVolley==='shade')}
  const nightmareMatron=boss?.kind==='matron' && s.mode==='nightmare'
  const guard=nightmareMatron ? s.enemies.find(e=>e.kind==='skate' && e.hp>0) : undefined
  const wingbeat=nightmareMatron ? s.warnings.find(w=>w.pattern==='wingbeat' && w.owner===boss.id) : undefined
  const refuge=roostRefuge(s.warnings)
  const lock=refuge?.ring ?? s.warnings.filter(w=>forkPatterns.has(w.pattern)).sort((a,b)=>a.time-b.time)[0],tell=lock?.pattern
  const piece = s.kit.antler
  const hookLocked=s.kit.active==='tidehook' && (
    s.warnings.some(w=>w.hookLock?.revision===s.kit.revision) ||
    (s.raven?.phase==='wind' && s.raven.hookLock?.revision===s.kit.revision))
  const hookHint=s.kit.opening?'横避成功 · 追击青光目标':hookLocked?'冲线锁定 · 横走出带':''
  const decoyHint=s.kit.decoy ? (s.kit.decoy.used?'追兵已转向':s.kit.decoy.target===null?'灰羽落下 · 无追兵':'诱饵已落') : ''
  const antlerHint = piece?.phase === 'fallen'
    ? `${heading(piece.x-p.x,piece.z-p.z)} · 拾角 ${piece.life.toFixed(1)}s`
    : piece?.phase === 'loaded' ? (frostAim(s) ? '星结已现 · 点按追击' : '角已扣好 · 点按重击') : ''
  const recap = screen === 'won' || screen === 'lost' ? gearResults(s) : null
  const mistFinds=hasMistFinds(s)?MIST_FINDS.map(({id,name,x,z})=>({id,name,
    direction:heading(x-p.x,z-p.z),meters:Math.round(Math.hypot(x-p.x,z-p.z))})):null
  return { splitCrown,shadeHealth,mistBrief:mistBrief(s),mistFinds,mistGear:s.mistGear?.id,guardHealth:guard && {hp:Math.ceil(guard.hp),max:guard.maxHp}, wingbeatRadius:wingbeat?.radius,
    recap, link:linkSnapshot(s.link,s.elapsed), focus:s.training?.focus??'weapon', pendingStyle:'drawFirst' as LinkStyle, pendingFinish:'pursuit' as LinkFinish, prismResult:s.prismOrder && orderResult(s.prismOrder), ferry:!!s.ferry, pendingFerry:false, pendingMoorings:false, brokenPosts:s.moorings?.filter(post=>post.broken).length, snagged:s.raven?.phase==='perch' && s.raven.fouled, raven:s.raven?.phase, secondPass:s.raven?.second, frostWeaves:s.kit.frostWeaves ?? 0, completed:null as HuntTarget, finalePrize:null as FinaleItem | null, antlerHint:hookHint||decoyHint||antlerHint, antlerPhase:piece?.phase, bowSkill:s.bowSkill, wheelSkill:s.wheelSkill, kiln:kilnSnapshot(s), kilnEvent:undefined as KilnFlash|undefined, route:s.route, contract:s.mirrorOrder, pendingContract:false, pending:'classic' as RouteId, owned:[...s.kit.owned], active:s.kit.active, ready:s.kit.ready, award:s.kit.award, tell, roostSide:refuge && heading(refuge.opening.x-refuge.ring.x,refuge.opening.z-refuge.ring.z), cartTarget:lock?.cartTarget, sealSide:lock?.sealSide, bell:bellSnapshot(s), shuttle:shuttleSnapshot(s), pickup:null as CharmId|null, bellBurst:false, beat:s.technique.beat, hold:s.technique.held, skillCd:s.technique.skillCd, formEvent:'' as FormFlash|'', seal: sealSnapshot(s), field: fieldSnapshot(s), reaction:'', screen, stage: s.stage, wave: s.wave, waves: s.waves, total: s.stageTotal, slain: s.stageKills, between: s.between >= 0,
    hp: Math.ceil(p.hp), maxHp: p.maxHp, dash: p.dashCd, dashMax: p.dashMax, nova: p.novaCd, novaMax: p.novaMax,
    time: clock(s.elapsed), kills: s.kills, embers: s.embers, best: s.bestCombo, combo: s.combo, perfects: s.perfects,
    upgrade: screen==='reward' ? levelPreview(s) : null,
    choices: s.choices.map(id=>({id,preview:relicPreview(s,id)})), relics: [...s.relics], boss: boss && { name:boss.kind==='raven'?'渡火鸦':boss.kind==='stag'?'霜冠鹿王':FORKS[s.route].boss, en:boss.kind==='raven'?'CINDER RAVEN':boss.kind==='matron'?'AMBER MATRON':boss.kind==='orrery'?'SHATTERED ORRERY':'FROSTCROWN', hp: Math.ceil(boss.hp), max: boss.maxHp }, intro:intro&&!s.raven, perfect, hurt, loot, waiting, riposte: p.riposte }
}
type Hud = ReturnType<typeof snapshot>

class PlayLoop {
  readonly run: State
  private scene: WorldView | null = null
  private canvas = document.createElement('canvas')
  private events = new AbortController()
  private size: ResizeObserver | null = null
  private frame = 0
  private previous = 0
  private debt = 0
  private lastDraw = 0
  private nextDraw = 0
  private lastHud = 0
  private paused = false
  private failed = false
  private ended = false
  private completed: HuntTarget = null
  private finalePrize: FinaleItem | null = null
  private antlerHitUntil = 0
  private frostWeaveUntil = 0
  private hookHitUntil = 0
  private whistleUses = 0
  private whistleTurnUntil = 0
  private gone = false
  private keys = new Set<string>()
  private mouse: number | null = null
  private attack: number | null = null
  private stick: number | null = null
  private stickX = 0
  private stickZ = 0
  private stickBox: DOMRect | null = null
  private stickNode: HTMLElement | null = null
  private mx = 0
  private my = 0
  private firstShot: 'manual' | 'auto' | null = null
  private manualRelease=false
  private lastForm:FormFlash|''=''
  private formUntil=0
  private lastKiln?:KilnFlash
  private kilnUntil=0
  private shownKilnPhase:ReturnType<typeof kilnPhase>='idle'
  private input = blankInput()
  private fxSeen = -1
  private played: Partial<Record<Cue, number>> = {}
  private reaction = ''
  private reactionUntil = 0
  private pickup: CharmId | null = null
  private pickupUntil = 0
  private bellBurstUntil = 0
  private lootText = ''
  private lootUntil = 0
  private perfectUntil = 0
  private hurtUntil = 0
  private waiting = true
  private introUntil = 3.3
  private mooringOrder = false
  private ferry = false
  private style:LinkStyle
  private linkFinish:LinkFinish='pursuit'
  private contract = false
  private destination:RouteId = 'classic'

  constructor(private root: HTMLElement, mount: HTMLElement, mode: Mode, element: ElementId, frame:FrameId, bowSkill:BowSkill, wheelSkill:WheelSkill, training:Training, private publish: (h: Hud) => void, private finish: Props['onFinish'], private onFound: Props['onFound']) {
    this.style=training.focus==='technique'?'skillFirst':'drawFirst'
    const cabinet = charmVault.read()
    this.run = createRun(mode, undefined, element, frame, loadoutOf(cabinet, 'bell'), loadoutOf(cabinet, 'shuttle'), spoilsVault.read(), bowSkill, wheelSkill,training)
    this.canvas.setAttribute('aria-label', '逐烬，三维森林战场')
    this.canvas.dataset.control = 'world'
    mount.appendChild(this.canvas)
  }
  private get screen(): Screen { return this.failed ? 'error' : this.paused ? 'pause' : this.run.phase }
  private sync() {
    const t = this.run.elapsed
    const h=snapshot(this.run, this.screen, t < this.introUntil, t < this.lootUntil ? this.lootText : '', t < this.perfectUntil, t < this.hurtUntil, this.waiting)
    this.shownKilnPhase=h.kiln.phase
    const uses = this.run.kit.uses.whistle ?? 0
    if (uses > this.whistleUses) this.whistleTurnUntil = t + 1
    this.whistleUses = uses
    if (h.active==='tidehook' && !h.antlerHint && t<this.hookHitUntil) h.antlerHint='回潮追击 · 命中'
    if (h.active === 'whistle' && !h.antlerHint && t < this.whistleTurnUntil) h.antlerHint = '追兵已转向'
    if(t<this.kilnUntil && (h.kiln.phase!=='idle'||this.lastKiln==='kilnDraw'||this.lastKiln==='kilnClose'))h.kilnEvent=this.lastKiln
    if (h.active === 'antler' && !h.antlerHint && t < this.antlerHitUntil) h.antlerHint = '角扣重击 · 命中'
    if (h.active === 'antler' && !h.antlerPhase && t < this.frostWeaveUntil)
      h.antlerHint = h.dash > 0 ? '星角回步 · 命中' : '星角回步 · 命中，闪避就绪'
    h.completed = this.completed
    h.finalePrize = this.finalePrize
    h.pendingStyle=this.style
    h.pendingFinish=this.linkFinish
    h.pendingMoorings=this.mooringOrder;h.pendingFerry=this.ferry;h.pending=this.destination;h.pendingContract=this.contract
    h.pickup = t < this.pickupUntil ? this.pickup : null; h.bellBurst = t < this.bellBurstUntil
    h.reaction=t<this.reactionUntil?this.reaction:'';h.formEvent=t<this.formUntil?this.lastForm:'';this.publish(h)
  }
  start() {
    const opts = { signal: this.events.signal }
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.fail() }, opts)
    try { this.scene = new WorldView(this.canvas) } catch { this.fail(); return }
    if (!this.draw(0)) return
    window.addEventListener('keydown', this.keyDown, opts)
    window.addEventListener('keyup', this.keyUp, opts)
    window.addEventListener('blur', this.blur, opts)
    document.addEventListener('visibilitychange', this.visibility, opts)
    this.root.addEventListener('pointerdown', this.pointerDown, opts)
    window.addEventListener('pointermove', this.pointerMove, opts)
    window.addEventListener('pointerup', this.pointerUp, opts)
    window.addEventListener('pointercancel', this.cancel, opts)
    this.root.addEventListener('lostpointercapture', this.cancel, opts)
    this.canvas.addEventListener('contextmenu', e => e.preventDefault(), opts)
    if (typeof ResizeObserver !== 'undefined') {
      this.size = new ResizeObserver(() => { if (!this.gone && !this.failed && (this.screen !== 'fight' || this.waiting)) this.draw(0) })
      this.size.observe(this.root)
    }
    this.paused = document.hidden
    this.sync()
    if (!this.paused) { this.focus(); this.wake() }
  }
  private focus() { this.root.focus({ preventScroll: true }) }
  private stop() { quietScore(); cancelAnimationFrame(this.frame); this.frame = this.previous = this.debt = this.lastDraw = this.nextDraw = this.lastHud = 0 }
  private engage() { if (this.waiting && this.screen === 'fight') { this.waiting = false; this.introUntil = 1.4; this.sync(); this.wake() } }
  private wake() { if (!this.waiting && !this.frame && !this.gone && this.screen === 'fight') this.frame = requestAnimationFrame(this.tick) }
  private fail() { if (this.gone || this.failed) return; this.failed = true; this.stop(); this.clear(); this.sync() }
  private draw(dt: number) {
    try { this.scene?.draw(this.run, dt); return true } catch { this.fail(); return false }
  }
  private clear() {
    this.keys.clear(); this.firstShot = null; this.manualRelease=false; this.run.technique.held=this.run.technique.buffer=0; this.run.technique.bufferAim=undefined; this.mouse = this.attack = this.stick = null
    this.stickX = this.stickZ = 0; this.stickBox = null
    this.stickNode?.style.removeProperty('--sx'); this.stickNode?.style.removeProperty('--sy'); this.stickNode = null
    this.input = blankInput()
    delete this.root.dataset.firing
  }
  togglePause() {
    if (this.gone || this.failed || this.ended) return
    if (this.paused) {
      if (document.hidden) return
      this.paused = false; this.clear(); this.sync(); this.wake()
      if (this.screen === 'fight') this.focus()
    } else { this.paused = true; this.stop(); this.clear(); this.sync() }
  }
  tryCharm(id: CharmId) {
    if (this.gone || (this.screen !== 'pause' && this.screen !== 'reward') || !wearCharm(this.run, id)) return
    charmVault.wear(id); sound('select'); this.pickup = null; this.bellBurstUntil = 0
    if (this.draw(0)) this.sync()
  }
  tryTrophy(id:SpoilId|null) {
    if(this.gone || (this.screen!=='pause'&&this.screen!=='reward') || !wearSpoil(this.run,id))return
    this.hookHitUntil = this.whistleTurnUntil = 0
    spoilsVault.wear(id); sound('select'); if(this.draw(0))this.sync()
  }
  selectRoute(route:RouteId) {
    if(this.gone || this.screen!=='reward' || this.run.stage!==0)return
    if(route!==this.destination)this.contract=false
    this.destination=route; sound('click'); this.sync()
  }
  toggleContract() {
    if(this.gone||this.screen!=='reward'||this.run.stage!==0)return
    this.contract=!this.contract;sound('click');this.sync()
  }
  selectStyle(style:LinkStyle) {
    if (this.screen!=='reward' || this.run.stage!==0) return
    this.style=style
    sound('click'); this.sync()
  }
  selectLinkFinish(finish:LinkFinish) {
    if (this.screen!=='reward' || this.run.stage!==1) return
    this.linkFinish=finish
    sound('click'); this.sync()
  }
  selectFinale(ferry:boolean) {
    if (this.screen!=='reward' || this.run.stage!==1 || !this.run.kit.owned.includes('antler')) return
    if (!ferry) this.mooringOrder=false
    this.ferry=ferry; sound('click'); this.sync()
  }
  toggleMoorings() {
    if (this.screen!=='reward' || this.run.stage!==1 || !this.ferry || !this.run.kit.owned.includes('whistle')) return
    this.mooringOrder=!this.mooringOrder
    this.sync()
  }
  choose(id: string) {
    if (this.gone || this.screen !== 'reward' || !this.run.choices.includes(id)) return
    const commissions = {classic:'prism',vault:'mirrors',nest:'cart'} as const
    const claimed=chooseRelic(this.run,id,{route:this.destination,commission:this.contract?commissions[this.destination]:undefined,
      style:this.style,finish:this.linkFinish,ferry:this.ferry,moorings:this.mooringOrder})
    if(!claimed)return
    if(claimed.switchedCharm)charmVault.wear(claimed.switchedCharm)
    sound('select'); this.introUntil = this.run.elapsed + 2.6
    this.hookHitUntil = this.whistleTurnUntil = 0
    this.perfectUntil = this.hurtUntil = this.lootUntil = this.reactionUntil = this.formUntil = this.kilnUntil = this.pickupUntil = this.bellBurstUntil = 0; this.clear()
    if (!this.draw(0)) return
    this.sync(); this.focus(); this.wake()
  }
  tap(skill: Skill) {
    if (this.gone || this.screen !== 'fight') return
    if (skill === 'ultimate' && (this.run.art.focus < FOCUS_MAX || this.run.art.cast || !this.run.enemies.some(e => e.hp > 0))) return
    this.engage()
    if (skill === 'attack') { this.firstShot = 'auto'; this.input.pressed=true }
    else this.input[skill] = true
  }
  private blur = () => { this.clear(); if (this.screen === 'fight' || this.screen === 'reward') this.togglePause() }
  private visibility = () => { if (document.hidden) this.blur() }
  private firing() { return this.keys.has('KeyJ') || this.mouse!==null || this.attack!==null }
  private release(manual:boolean) { if(!this.firing()){this.input.released=true;this.manualRelease=manual} }
  private cancel = (e:PointerEvent) => this.endPointer(e,true)
  private keyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    if (e.key === 'Escape' && ['fight', 'reward', 'pause'].includes(this.screen)) {
      e.preventDefault(); if (!e.repeat) this.togglePause(); return
    }
    if (this.screen === 'reward' && /^[1-3]$/.test(e.key)) { e.preventDefault(); if (!e.repeat) this.choose(this.run.choices[Number(e.key) - 1]); return }
    if (this.screen !== 'fight' || !hotkeys.has(e.code)) return
    if (e.code === 'Space' && e.target instanceof Element && e.target.closest('button')) return
    e.preventDefault(); if (e.repeat || this.keys.has(e.code)) return
    this.keys.add(e.code)
    if (e.code === 'KeyR') { this.tap('ultimate'); return }
    if (e.code === 'KeyQ') { this.tap('skill'); return }
    this.engage()
    if (e.code === 'Space') this.tap('dash')
    if (e.code === 'KeyE') this.tap('nova')
    if (e.code === 'KeyJ' && this.attack===null && this.mouse===null) this.tap('attack')
  }
  private keyUp = (e: KeyboardEvent) => { if(this.keys.delete(e.code)&&e.code==='KeyJ')this.release(false) }
  private pointerDown = (e: PointerEvent) => {
    if (this.screen !== 'fight' || !(e.target instanceof Element)) return
    if (e.pointerType === 'touch') this.root.dataset.touch = 'true'
    const target = e.target.closest<HTMLElement>('[data-control]'), kind = target?.dataset.control
    if (!target || e.button !== 0) return
    if (kind === 'world' && e.pointerType !== 'touch' && this.mouse === null) {
      if(!this.firing()){this.firstShot='manual';this.input.pressed=true}; this.mouse = e.pointerId; this.mx = e.clientX; this.my = e.clientY
    } else if (kind === 'stick' && this.stick === null) {
      this.stick = e.pointerId; this.stickNode = target; this.stickBox = target.getBoundingClientRect(); this.moveStick(e)
    } else if (kind === 'attack' && this.attack === null) {
      if(!this.firing())this.tap('attack'); this.attack = e.pointerId; this.root.dataset.firing = 'true'
    } else if (kind === 'ultimate') { e.preventDefault(); this.focus(); this.tap('ultimate'); return }
    else if (kind === 'dash' || kind === 'nova' || kind === 'skill') this.tap(kind)
    else if (kind === 'world') { this.focus(); return } else return
    e.preventDefault(); this.focus(); this.engage()
    try { target.setPointerCapture(e.pointerId) } catch { /* The window release listener also handles uncaptured pointers. */ }
  }
  private moveStick(e: PointerEvent) {
    const r = this.stickBox; if (!r) return
    const dx = (e.clientX - r.left - r.width / 2), dz = (e.clientY - r.top - r.height / 2)
    const reach = Math.max(1, Math.min(r.height, r.width) * .34), d = Math.max(reach, Math.hypot(dx, dz))
    this.stickX = dx / d; this.stickZ = dz / d
    this.stickNode?.style.setProperty('--sx', `${reach * this.stickX}px`); this.stickNode?.style.setProperty('--sy', `${reach * this.stickZ}px`)
  }
  private pointerMove = (e: PointerEvent) => {
    if (e.pointerId === this.mouse) { this.mx = e.clientX; this.my = e.clientY; if (!(e.buttons & 1)) this.cancel(e) }
    if (e.pointerId === this.stick) this.moveStick(e)
  }
  private pointerUp = (e:PointerEvent) => this.endPointer(e,false)
  private endPointer(e:PointerEvent,cancelled:boolean) {
    const manual=e.pointerId===this.mouse, shot=manual||e.pointerId===this.attack
    if(manual){this.mx=e.clientX;this.my=e.clientY;this.mouse=null}
    if(e.pointerId===this.attack){this.attack=null;delete this.root.dataset.firing}
    if(shot){if(!cancelled)this.release(manual);else if(!this.firing()){this.firstShot=null;this.manualRelease=false;this.input.released=this.input.pressed=false;this.run.technique.held=this.run.technique.buffer=0}}
    if (e.pointerId === this.stick) {
      this.stick = null; this.stickX = this.stickZ = 0; this.stickBox = null
      this.stickNode?.style.removeProperty('--sx'); this.stickNode?.style.removeProperty('--sy'); this.stickNode = null
    }
  }
  private poll() {
    const held = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b))
    this.input.mx = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + this.stickX
    this.input.mz = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp') + this.stickZ
    const manual = this.mouse !== null || this.firstShot === 'manual'
    this.input.aim = manual || this.manualRelease ? this.scene!.aim(this.mx, this.my) : null
    this.input.fire = (manual && this.input.aim !== null) || this.firstShot === 'auto' || this.keys.has('KeyJ') || this.attack !== null
  }
  private feedback(oldEmbers: number, oldHp: number) {
    const s = this.run
    if (s.elapsed<this.introUntil && (s.escort || s.link?.mark || s.warnings.some(w=>s.link || s.prismClasp || w.pattern==='pollen' || w.pattern==='lattice' || forkPatterns.has(w.pattern)))) {
      this.introUntil=s.elapsed
    }
    let high = this.fxSeen
    let form:FormCue|undefined, plume:PlumeCue|undefined
    for (const f of s.fx) {
      if (f.id <= this.fxSeen) continue
      high = Math.max(high, f.id)
      if(f.formCue && form!=='reversal')form=f.formCue
      if(f.plumeCue && plume!=='strike')plume=f.plumeCue
      if(f.kilnCue && f.kilnCue!=='kilnStrike'){if(f.kilnCue==='kilnPlant')this.introUntil=Math.min(this.introUntil,s.elapsed);this.lastKiln=f.kilnCue;this.kilnUntil=s.elapsed+.9;this.lastHud=-Infinity}
      if (f.antlerCue === 'frostWeave') this.frostWeaveUntil = s.elapsed + 1.3
      if (f.ferryCue==='hookStrike') { this.hookHitUntil=s.elapsed+1; this.lastHud=-Infinity }
      if (f.antlerCue === 'antlerHit') this.antlerHitUntil = s.elapsed + .85
      if (f.antlerCue) { this.introUntil = Math.min(this.introUntil,s.elapsed); this.lastHud = -Infinity }
      if (f.bellCue === 'burst') this.bellBurstUntil = s.elapsed + 1.3
      const cue=combatCue(f,s.element)
      if (cue && !(cue === 'clear' && s.phase === 'won') && s.elapsed - (this.played[cue] ?? -1) > .07) { this.played[cue] = s.elapsed; sound(cue) }
      if(f.cue){this.reaction=reactionNames[f.cue];this.reactionUntil=s.elapsed+1.25}
      if (f.brokeDraw) { this.reaction='首扑命中 · 蓄力中断'; this.reactionUntil=s.elapsed+1.25; this.lastHud=-Infinity }
      if (f.kind === 'perfect') this.perfectUntil = s.elapsed + 1.1
      if (f.kind === 'hurt') this.hurtUntil = s.elapsed + .3
    }
    const flash=form==='reversal'?form:plume??form
    if(flash && (flash==='reversal'||this.lastForm!=='reversal'||s.elapsed>=this.formUntil)){this.lastForm=flash;this.formUntil=s.elapsed+.85}
    this.fxSeen = high
    if (s.embers > oldEmbers || s.player.hp > oldHp) {
      this.lootText = [s.embers > oldEmbers && `余烬 +${s.embers - oldEmbers}`, s.player.hp > oldHp && `生命 +${Math.round(s.player.hp - oldHp)}`].filter(Boolean).join('　')
      this.lootUntil = s.elapsed + 1.35
    }
  }
  private found(id: HuntItem) {
    if (this.onFound(id)) this.completed = id
  }
  private collect(id: CharmId) {
    charmVault.acquire(id); this.found(id); this.pickup = id; this.pickupUntil = this.run.elapsed + 4
  }
  private async settle() {
    this.finalePrize=await this.finish(this.run)
    if (this.gone) return
    if (this.finalePrize) this.found(this.finalePrize)
    this.sync()
  }
  private tick = (now: number) => {
    this.frame = 0
    if (this.gone || this.screen !== 'fight') return
    const dt = this.previous ? Math.min(.1, Math.max(0, (now - this.previous) / 1000)) : 0
    this.previous = now; this.debt = Math.min(this.debt + dt, fixed * 6)
    if (this.debt + 1e-9 >= fixed) {
      try { this.poll() } catch { this.fail(); return }
      while (this.debt + 1e-9 >= fixed && this.run.phase === 'fight') {
        const oldEmbers = this.run.embers, oldHp = this.run.player.hp, hadBell = this.run.bell.owned, hadShuttle = this.run.shuttle.owned
        const serial=this.run.kit.serial
        step(this.run, this.input, fixed)
        const award=this.run.kit.award
        if (award && this.run.kit.serial !== serial) {
          spoilsVault.record(award.route, award.newlyGranted)
          if (award.newlyGranted) this.found(award.newlyGranted)
        }
        if (!hadBell && this.run.bell.owned) this.collect('bell')
        if (!hadShuttle && this.run.shuttle.owned) this.collect('shuttle')
        this.feedback(oldEmbers, oldHp)
        this.input.dash = this.input.nova = this.input.ultimate = this.input.skill = this.input.pressed = this.input.released = false
        if(this.manualRelease&&this.mouse===null)this.input.aim=null;this.manualRelease=false
        if (this.firstShot) { this.firstShot = null; if (this.mouse === null) this.input.aim = null; this.input.fire = (this.mouse !== null && this.input.aim !== null) || this.keys.has('KeyJ') || this.attack !== null }
        this.debt -= fixed
      }
    }
    const transition = this.run.phase !== 'fight'
    if (!transition) scoreFrame(this.run.stage)
    if (transition || now + .4 >= this.nextDraw) {
      const sinceDraw = this.lastDraw ? Math.min(.1, (now - this.lastDraw) / 1000) : dt
      const period = fixed * 1000
      this.nextDraw = !this.nextDraw || now - this.nextDraw > period * 2 ? now + period : this.nextDraw + period
      this.lastDraw = now
      const drawn = this.draw(sinceDraw)
      if (!drawn && !transition) return
    }
    if (transition) {
      this.stop(); this.clear()
      if (!this.ended && (this.run.phase === 'won' || this.run.phase === 'lost')) {
        this.ended = true; sound(this.run.phase === 'won' ? 'win' : 'lose'); void this.settle(); return
      }
      this.sync()
      return
    }
    if (now - this.lastHud >= 1000 / 12 || this.shownKilnPhase!==kilnPhase(this.run.technique.kiln)) { this.lastHud = now; this.sync() }
    this.wake()
  }
  dispose() {
    this.gone = true; this.stop(); this.events.abort(); this.size?.disconnect(); this.clear()
    try { this.scene?.dispose() } finally { this.canvas.remove(); this.scene = null }
  }
}

function Crest() {
  return <svg className="ew-crest" viewBox="0 0 44 52" fill="none" aria-hidden="true"><path d="M22 1 41 12v24L22 51 3 36V12Z" fill="currentColor"/><path d="m22 6 15 9v19L22 45 7 34V15Z" stroke="#f0c186" strokeOpacity=".57"/><path d="m10 18 11 6-2-12 8 12 7-5-7 12-6 8 1-11Z" fill="#ffe7bc"/></svg>
}
function RelicIcon({ id }: { id: string }) { const Icon = relicIcons[RELICS[id].icon]; return <Icon aria-hidden="true"/> }
const damageNumber=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2})

function LevelReward({growth,frame,skill}:{growth:ReturnType<typeof levelPreview>; frame:FrameId; skill:string}) {
  const pair=(from:number,to:number)=>`${damageNumber.format(from)} → ${damageNumber.format(to)}`
  return <section className="ew-level-reward" aria-label="本局升级">
    <h3>本局升级　{growth.level} → {growth.next} 级</h3>
    <p>按已携装备计算，领取遗物时生效。</p>
    <dl>
      <div><dt>最大生命</dt><dd>{pair(growth.maxHp[0],growth.maxHp[1])}</dd></div>
      <div><dt>{frame==='bow'?'普通主箭':'环刃去程'}</dt><dd>{pair(growth.hit[0],growth.hit[1])}</dd></div>
      {growth.segments.map(({label,count,before,after})=><div key={label}>
        <dt>{skill}{growth.segments.length>1 && ' · '+label}{count>1 && ` · 每段 ×${count}`}</dt>
        <dd>{pair(before,after)}</dd>
      </div>)}
    </dl>
  </section>
}

function RewardCard({choice,frame,index,activeCharm,onChoose}:{
  choice:Hud['choices'][number]; frame:FrameId; index:number; activeCharm?:CharmId|null; onChoose:(id:string)=>void
}) {
  const {id,preview}=choice, relic=RELICS[id]
  let claim='携行此物'
  if(activeCharm!==undefined){
    if(relic.charm && activeCharm!==relic.charm){
      claim=(activeCharm?'换佩':'佩戴')+charms[relic.charm].name+'并领取'
    }else claim=activeCharm?'保留'+charms[activeCharm].name+'并领取':'护符槽留空 · 领取'
  }
  return <button type="button" onClick={()=>onChoose(id)} className="ew-field-card">
    <span className="ew-field-card-top"><RelicIcon id={id}/><kbd>0{index+1}</kbd></span>
    <strong>{relic.name}</strong><small>{relic.en}</small>
    <p>{relic.desc}
      {preview?.kind==='nova' && <span className="ew-relic-change">
        <span>震荡半径</span><b>{preview.before.radius} → {preview.after.radius} 米</b>
        <small>直接伤害 {preview.before.damage} → {preview.after.damage}</small>
      </span>}
      {preview?.kind==='dash' && <span className="ew-relic-change">
        <span>闪避冷却</span><b>{preview.before} → {preview.after.cooldown} 秒</b>
        <small>起点余焰 · 半径 {preview.after.radius} 米 · {preview.after.damage} 伤害</small>
      </span>}
      {preview?.kind==='weapon' && <span className="ew-relic-change">
        <span>{frame==='bow'?'普通主箭伤害':'环刃去程伤害'}</span>
        <b>{damageNumber.format(preview.before)} → {damageNumber.format(preview.after)}</b>
      </span>}
      {preview?.kind==='cadence' && <span className="ew-relic-change">
        <span>普通连射间隔</span>
        <b>{Math.round(preview.before*1000)} → {Math.round(preview.after*1000)} 毫秒</b>
      </span>}
      {preview?.kind==='spread' && <span className="ew-relic-change">
        <span>单支侧箭伤害</span><b>{damageNumber.format(preview.side)}</b>
        <small>{frame==='bow'?'普通主箭':'去程环刃'}与两侧箭全中 {damageNumber.format(preview.all)}</small>
      </span>}
      {preview?.kind==='health' && <span className="ew-relic-change">
        <span>入场生命</span>
        <b>{preview.before.hp}/{preview.before.maxHp} → {preview.after.hp}/{preview.after.maxHp}</b>
        <small>其中换区补给 +{preview.supply}</small>
      </span>}
    </p>
    <span className="ew-field-card-claim" data-finale-loadout={activeCharm!==undefined || undefined}>{claim} <ArrowRight/></span>
  </button>
}
function Meter({ value, max, name }: { value: number; max: number; name: string }) {
  return <div className="ew-meter" role="meter" aria-label={name} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}><i style={{ width: `${percent(value, max)}%` }}/></div>
}
function Action({ skill, code, label, cd, max, tap, hint, fill, state, title, mark, ariaText }: { skill: Exclude<Skill,'ultimate'>; code: string; label: string; cd: number; max: number; tap: () => void; hint?:string; fill?:number; state?:string; title?:string; mark?:ReactNode; ariaText?:string }) {
  const Icon = skill === 'attack' ? Crosshair : skill === 'dash' ? Wind : skill==='skill'?Swords:Sparkles
  return <button type="button" data-control={skill} data-state={state} title={title} className={`ew-action ew-${skill}${cd > 0 ? ' ew-cooling' : ''}`} aria-label={ariaText ?? label + (skill === 'attack' ? '，点按连段，长按连射，蓄满松手重击' : cd > 0 ? `，冷却 ${cd.toFixed(1)} 秒` : '，就绪')} onClick={e => { if (e.detail === 0) tap() }}>
    <span className="ew-charge" style={{ height: `${fill??percent(cd, max)}%` }}/><kbd>{code}</kbd>{mark??<Icon aria-hidden="true"/>}<strong>{label}</strong><small>{hint??(cd > 0 ? `${cd.toFixed(1)}s` : '就绪')}</small>
  </button>
}
function Instructions({skill,kiln}:{skill:string;kiln:boolean}) {
  return <div className="ew-instructions"><div><kbd>WASD / ↑↓←→</kbd><span>移动</span></div><div><kbd>J / 按住射击</kbd><span>点射三拍；按住连射，蓄满松手打重击</span></div><div><kbd>鼠标左键</kbd><span>朝指针连射</span></div><div><kbd>Space / 闪避</kbd><span>穿过攻击预警</span></div><div><kbd>Q / 武技</kbd><span>{skill}；{kiln?'显示「回收」时再按引月，不按则合炉。有炉时不消耗烬返。':'烬返时无视冷却，追加震断'}</span></div><div><kbd>E / 震荡</kbd><span>打断蓄力，清除敌弹</span></div><div><kbd>R / 猎印</kbd><span>主箭命中、完美闪避充能；满印释放终式</span></div><div><kbd>Esc / Ⅱ</kbd><span>暂停或继续</span></div></div>
}
function PlayRun({ bankedEmbers, trainingFocus, target, onFound, mode, element, frame='bow', bowSkill, wheelSkill, onExit, onFinish, muted, onMute, retry }: Props & { retry: () => void }) {
  const root = useRef<HTMLElement>(null), host = useRef<HTMLDivElement>(null), modal = useRef<HTMLDivElement>(null)
  const engine = useRef<PlayLoop | null>(null), latestFinish = useRef(onFinish)
  const [training]=useState(()=>({rank:trainingRank(bankedEmbers),focus:trainingFocus}))
  const entryRank=training.rank
  const [h, setHud] = useState<Hud | null>(null)
  useLayoutEffect(() => { latestFinish.current = onFinish }, [onFinish])
  useLayoutEffect(() => {
    const loop = new PlayLoop(root.current!, host.current!, mode, element, frame, bowSkill, wheelSkill, training, setHud, s => latestFinish.current(s), onFound)
    engine.current = loop; loop.start()
    return () => { loop.dispose(); engine.current = null }
  }, [mode,element,frame,bowSkill,wheelSkill,training,onFound])
  const screen = h?.screen, blocked = !!screen && screen !== 'fight'
  const runBowSkill=h?.bowSkill??bowSkill, runWheelSkill=h?h.wheelSkill??'recall':wheelSkill, tech=skillFor(frame,runBowSkill,runWheelSkill)
  useLayoutEffect(() => {
    if (!blocked || !modal.current) return
    const box = modal.current, buttons = () => Array.from(box.querySelectorAll<HTMLElement>('button:not(:disabled), summary')).filter(el=>el.getClientRects().length>0)
    const focus = () => { if (!box.contains(document.activeElement)) (box.querySelector<HTMLButtonElement>(box.querySelector('[data-prize]')?'#ew-field-dialog-title':screen==='reward'&&box.querySelector('[data-fork]')?'[data-fork][aria-pressed=true]':'.ew-field-primary, .ew-field-card') ?? buttons()[0])?.focus({ preventScroll: true }) }
    if (document.hasFocus()) focus()
    window.addEventListener('focus', focus)
    const trap = (e: KeyboardEvent) => {
      const list = Array.from(box.querySelectorAll<HTMLElement>('button:not(:disabled),summary')).filter(el=>el.getClientRects().length>0), index = list.indexOf(document.activeElement as HTMLButtonElement)
      if (!list.length) return
      if (e.key === 'Tab' && (index < 0 || (e.shiftKey ? index === 0 : index === list.length - 1))) { e.preventDefault(); list[e.shiftKey ? list.length - 1 : 0].focus() }
      else if (screen === 'reward' && document.activeElement?.matches('.ew-field-card') && ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        const cards = list.filter(b => b.matches('.ew-field-card')), at = cards.indexOf(document.activeElement as HTMLButtonElement)
        e.preventDefault(); cards[(at + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + cards.length) % cards.length].focus()
      }
    }
    window.addEventListener('keydown', trap)
    return () => { window.removeEventListener('keydown', trap); window.removeEventListener('focus', focus) }
  }, [blocked, screen])
  const stage = routeStage(h?.stage ?? 0,h?.route,h?.ferry), stageNo = pad((h?.stage ?? 0) + 1)
  const result = screen === 'won' || screen === 'lost'
  const leave = () => { sound('click'); onExit() }, again = () => { sound('select'); retry() }, pause = () => { sound('click'); engine.current?.togglePause() }
  const pickup = h?.pickup && <CharmPickup id={h.pickup} tracked={h.completed===h.pickup} worn={h[h.pickup].worn} sessionOnly={charmVault.sessionOnly()} screen={h.screen}/>
  const finaleCharm=h?.stage===1 && h.route!=='classic' ? (h.bell.worn?'bell':h.shuttle.worn?'shuttle':null) : undefined
  const charmMenu = h && (screen === 'pause' || screen === 'reward') && <><CharmMenu bell={h.bell} shuttle={h.shuttle} tryOn={id => engine.current?.tryCharm(id)}/><TrophyMenu owned={h.owned} active={h.active} wear={id=>engine.current?.tryTrophy(id)}/></>
  return <section ref={root} className="ew-play" tabIndex={-1} data-screen={screen ?? 'loading'} data-element={element} data-frame={frame} data-bow-skill={runBowSkill} data-wheel-skill={frame==='wheel'?runWheelSkill:undefined} aria-label="逐烬 · 狩猎战场">
    <div className="ew-world" ref={host}/><div className="ew-vignette" aria-hidden="true"/>
    {h && <><div className="ew-interface" inert={blocked} aria-hidden={blocked || undefined}>
      <header className="ew-sector"><Crest/><div className="ew-sector-text"><div className="ew-field-eyebrow">{modeLabel(mode)}<i/>区域 {stageNo} <em>/ 03</em></div><h1>{stage.name}</h1><div className="ew-stage-en">{stage.en}</div></div></header>
      <div className="ew-objective"><div><i className="ew-diamond"/><strong data-mist-encounter={h.mistBrief?.id} data-raven={h.raven} data-tell={h.tell??h.field.tell} data-cart-target={h.cartTarget} data-roost-open={h.roostSide}>{h.ferry?(h.raven?(h.snagged?'缆绳缠翼 · 蓄力反击':h.secondPass&&h.raven==='wind'?'单爪点地 · 再掠一次':ravenTells[h.raven]):'击败渡火鸦'):h.cartTarget?(h.cartTarget==='cart'?'掠翅扑车 · 截击':'掠翅扑你 · 引离车辙'):h.roostSide?`合击 · 走内圈${h.roostSide}侧`:h.sealSide?`${h.sealSide<0?'左':'右'}翼晶印 · 离开狭口`:h.tell?forkTells[h.tell]:h.field.tell==='pollen'?'粉环 · 贴身或退圈':h.field.tell==='lattice'?'裁线 · 斜走出十字':h.stage===2?'击败霜冠鹿王':h.mistBrief?h.mistBrief.name:h.between&&h.wave<h.waves?'准备下一波':h.stage===0||h.route==='nest'?'驱散棘羽群':'击退星织会'}</strong><span>波次 <b>{h.wave}</b> / {h.waves}</span></div><div className="ew-progress"><i style={{ width: `${percent(h.slain, h.total)}%` }}/></div>{h.mistBrief?.hint && (h.wave===1 || h.mistFinds) && !h.tell && !h.field.tell && <small>{h.mistBrief.hint}</small>}{h.mistFinds && <div className="ew-mist-finds" aria-label="雾松遗物"><b>走近拾取一件</b>{h.mistFinds.map(f=><small key={f.id} data-mist-find={f.id}>{f.direction} {f.meters}米 · {f.name} · {f.id==='twinBell'?'双敌分伤':'留钉引爆'}</small>)}</div>}<FieldNotes f={h.field}/>{h.brokenPosts!==undefined&&<small data-moorings={h.brokenPosts}>断缆 {h.brokenPosts} / 2 · {h.brokenPosts===2?'两桩已断':'诱鸦掠过缆桩'}</small>}</div>
      <nav className="ew-field-tools" aria-label="战局设置"><span className="ew-clock"><Clock3 aria-hidden="true"/>{h.time}</span><button type="button" aria-label={muted ? '开启声音' : '静音'} aria-pressed={muted} onClick={e => { onMute(); if (e.detail > 0) root.current?.focus({ preventScroll: true }) }}>{muted ? <VolumeX/> : <AudioLines/>}</button><button type="button" aria-label="暂停游戏" aria-keyshortcuts="Escape" onClick={pause}><Pause/></button></nav>
      {h.boss && <aside className="ew-boss">
        <span>{h.wingbeatRadius ? <>羽潮外沿 <i/> {h.wingbeatRadius} 米</> : <>境域领主 <i/> {h.boss.en}</>}</span>
        <div><strong>{h.boss.name}</strong><small className="ew-boss-health">{h.boss.hp} / {h.boss.max}</small><b>{Math.ceil(percent(h.boss.hp, h.boss.max))}%</b></div>
        <Meter name={h.boss.name+'生命'} value={h.boss.hp} max={h.boss.max}/>
        {h.shadeHealth ? <p className="ew-court-shade" data-shade={h.shadeHealth.casting?'casting':'ready'} role="meter" aria-label="霜影生命" aria-valuemin={0} aria-valuemax={h.shadeHealth.max} aria-valuenow={h.shadeHealth.hp}>
          {h.shadeHealth.casting?'霜影蓄势 · 紫线侧射':'霜影'} <b>{h.shadeHealth.hp} / {h.shadeHealth.max}</b>
        </p> : h.splitCrown && <p className="ew-court-shade" data-shade="broken">霜影已破 · 只余正面箭雨</p>}
        {h.guardHealth && <p className="ew-roost-guard" role="meter" aria-label="掠翅护卫生命" aria-valuemin={0} aria-valuemax={h.guardHealth.max} aria-valuenow={h.guardHealth.hp}>
          掠翅护卫 <b>{h.guardHealth.hp} / {h.guardHealth.max}</b>
        </p>}
      </aside>}
      <aside className={`ew-vitals${h.hp / h.maxHp <= .3 ? ' ew-low' : ''}`}><div className="ew-life-title"><Heart aria-hidden="true"/><strong>猎人 · {runLevel(h.stage)} 级</strong><b>{h.hp}<small> / {h.maxHp}</small></b></div><Meter name="猎人生命" value={h.hp} max={h.maxHp}/><div className="ew-tally"><span><Flame/>余烬 <b>{h.embers}</b></span><i/><span><Swords/>击败 <b>{h.kills}</b></span></div><LoadoutStrip f={h.field}/><CharmStrip bell={h.bell} shuttle={h.shuttle} burst={h.bellBurst}/><TrophyStrip id={h.active} ready={h.ready} hint={h.antlerHint} phase={h.antlerPhase}/>
        {h.mistGear && <small className="ew-mist-held" data-mist-held={h.mistGear}>{h.mistGear==='twinBell'?(h.relics.includes('bellRelay')?'双生铃 · 倒地续线':'双生铃 · 主击两敌连线'):(h.relics.includes('nailBreak')?'裂甲钉 · 满钉断咏':'裂甲钉 · 主击留钉，武技拔钉')}</small>}
        {h.link && <LinkStrip link={h.link} focus={h.focus}/>}
        <div className="ew-feedback">{h.formEvent&&<strong className="ew-form-label" data-form-event={h.formEvent}>{formNames[h.formEvent]}</strong>}{h.reaction&&<strong className="ew-reaction-label">{h.reaction}</strong>}{(h.perfect || h.riposte > 0) && <div className="ew-perfect"><Zap/>{h.riposte > 0 ? '烬返已装填' : '完美闪避'} <small>{h.riposte > 0 ? `${h.kiln.phase==='idle'?'平A贯穿 / Q震断':'平A贯穿 · 收轮保留烬返'} · ${h.riposte.toFixed(1)}s` : '震荡已就绪'}</small></div>}{h.combo >= 2 && <div className="ew-combo"><b>×{h.combo}</b> 连斩</div>}{h.loot && <div className="ew-loot">{h.loot}</div>}{screen === 'fight' && pickup}</div>
      </aside>
      <div className="ew-stick" data-control="stick" aria-label="移动摇杆"><span>▲</span><i/><small>移动</small></div>
      <div className="ew-abilities"><ArtSeal element={element} seal={h.seal} tap={() => engine.current?.tap('ultimate')}/><Action skill="skill" code="Q" {...skillAction(h.kiln,h.skillCd,h.riposte,tech)} max={tech.cd} mark={h.kiln.book?<KilnMark book={h.kiln.book} event={h.kilnEvent} seals={h.kiln.seals}/>:undefined} tap={()=>engine.current?.tap('skill')}/><Action skill="attack" label={frame==='bow'?'射击':'掷环'} code="J" cd={0} max={1} fill={percent(h.hold,FORM_RULES.charge)} state={h.hold>=FORM_RULES.charge?'full':h.hold>.15?'drawing':`beat-${h.beat}`} hint={h.antlerPhase==='loaded'&&h.hold<.15?'角扣重击':h.hold>=FORM_RULES.charge?'松手重击':h.hold>.15?'蓄力中':h.beat?`${h.beat} / 3 拍`:'点按 / 长按'} tap={() => engine.current?.tap('attack')}/><Action skill="dash" label="闪避" code="Space" cd={h.dash} max={h.dashMax} tap={() => engine.current?.tap('dash')}/><Action skill="nova" label="震荡" code="E" cd={h.nova} max={h.novaMax} tap={() => engine.current?.tap('nova')}/></div>
      <div className="ew-keyline"><kbd>WASD / ↑↓←→</kbd> 移动 <i/><MousePointer2/> 按住左键定向射击</div>
      {h.intro && screen === 'fight' && <div className="ew-intro" key={h.stage}><span>进入区域 <i/> SECTOR {stageNo}</span><strong>{stage.name}</strong>{h.stage === 0 ? <><p className="ew-intro-keys">{h.waiting?'按 WASD 移动或按住 J 射击，开始狩猎。':'空格闪避红色预警，E 打断敌人蓄力。'}</p><p className="ew-intro-touch">{h.waiting?'推动摇杆或按住射击，开始狩猎。':'按住射击自动瞄准，闪避穿过红色预警。'}</p></> : <p>{stage.line}</p>}</div>}
    </div>{screen === 'fight' && (h.hurt || h.perfect) && <div className={h.perfect ? 'ew-flash is-perfect' : 'ew-flash'} aria-hidden="true"/>}
    {blocked && <div className="ew-scrim"><div className={`ew-field-dialog${screen === 'reward' ? ' ew-reward' : ''}`} ref={modal} role="dialog" aria-modal="true" aria-labelledby="ew-field-dialog-title" key={screen}>
      <div className="ew-field-dialog-rule"><span>逐烬 <i/> EMBERWARD</span><b>{stageNo} / 03</b></div>
      {screen !== 'error' && pickup}
      {h.completed && screen !== 'error' && <p className="ew-hunt-result" role="status">寻猎完成 · {itemName(h.completed)}已入藏</p>}
      {target && (screen === 'pause' || (screen === 'reward' && h.stage === 1)) && <p className="ew-hunt-result">
        寻猎 · {itemName(target)}　{h.stage > 0 && target !== 'antler' && target !== 'whistle' && target !== 'tidehook' && (screen === 'reward' || h.stage === 2 || !targetRoutes(target).includes(h.route)) ? '下次出猎 · ' : ''}{huntingStep(target, h.owned)}
      </p>}
      {screen === 'reward' ? <><div className="ew-overline"><Check/> 区域肃清 · SECTOR CLEAR</div><h2 id="ew-field-dialog-title">择取遗物</h2><p className="ew-lede">{stage.name}已肃清。选取一件遗物，带入{h.stage===0?FORKS[h.pending].name:h.pendingFerry?FERRY.name:STAGES[2].name}。</p>
        {h.upgrade && <LevelReward growth={h.upgrade} frame={frame} skill={tech.skill}/>}
        {h.stage===1&&h.owned.includes('antler')&&<section className="ew-finales" aria-label="终点选择">
          <button type="button" data-finale="court" aria-pressed={!h.pendingFerry} onClick={()=>engine.current?.selectFinale(false)}><strong>鹿王庭</strong><small>霜冠鹿王 · 侧避角锋</small></button>
          <button type="button" data-finale="ferry" aria-pressed={h.pendingFerry} onClick={()=>engine.current?.selectFinale(true)}><strong>灰烬渡口</strong><small>渡火鸦 · {target==='tidehook'?(h.owned.includes('whistle')?'寻猎目标 · 回潮钩':'先获余羽哨，再胜获钩'):target==='whistle'?'寻猎目标 · 余羽哨':h.owned.includes('tidehook')?'两件战利品已入藏':h.owned.includes('whistle')?'再胜可得回潮钩':'躲过掠袭，收翅反击'}</small></button>
        </section>}{h.stage===1&&h.pendingFerry&&h.owned.includes('whistle')&&<label className="ew-mooring-order"><input type="checkbox" checked={h.pendingMoorings} onChange={()=>engine.current?.toggleMoorings()}/><span><b>断缆委托</b>　引渡火鸦掠过两根缆桩。断桩后，落地反击时间延长。</span></label>}{h.stage===0&&<ForkDossier mistGear={h.mistGear} nightmare={mode==='nightmare'} target={target} charm={h.bell.worn?'bell':h.shuttle.worn?'shuttle':null} trophy={h.active} contract={h.pendingContract} onToggle={()=>engine.current?.toggleContract()} selected={h.pending} owned={h.owned} onPick={r=>engine.current?.selectRoute(r)}/>} {h.stage===1&&h.prismResult&&<p className="ew-fork-award" data-prism-result>{'转棱截阵 · '+h.prismResult}</p>}{h.stage===1&&h.field.cart&&h.field.cart.status in cartResults&&<p className="ew-fork-award">护送萤车 · {cartResults[h.field.cart.status as CartResult]}</p>}{h.stage===1&&h.award&&<p className="ew-fork-award" role="status">{h.award.newlyGranted?`${SPOILS[h.award.newlyGranted].name} · ${h.active===h.award.newlyGranted?'已佩戴':'已收藏'}`:'本线战利品已集齐 · 额外 3 余烬'}{spoilsVault.sessionOnly()?'（仅本次会话）':''}</p>}{charmMenu}
        {h.stage===0 ? <StyleChoice value={h.pendingStyle} focus={h.focus} onPick={id=>engine.current?.selectStyle(id)}/> :
          h.link && <FinishChoice value={h.pendingFinish} style={h.link.style} onPick={id=>engine.current?.selectLinkFinish(id)}/>}
        <div className="ew-field-cards">{h.choices.map((choice,index)=>
          <RewardCard key={choice.id} choice={choice} frame={frame} index={index} activeCharm={finaleCharm} onChoose={id=>engine.current?.choose(id)}/>
        )}</div></> : screen === 'pause' ? <><div className="ew-overline"><Pause/> HUNT SUSPENDED</div><h2 id="ew-field-dialog-title">狩猎暂停</h2><p className="ew-lede">{stage.name} · 第 {h.wave} / {h.waves} 波　｜　已历 {h.time}</p>{h.kiln.book&&<KilnBookPanel book={h.kiln.book}/>}{charmMenu}{h.link && <LinkRecap link={h.link} focus={h.focus} detail/>}<p className="ew-field-tip"><b>{weaponName(frame,element)} · {tech.skill}</b>　{tech.skillHint}<br/><b>元素</b>　{ARMAMENTS[h.field.element].action}<br/><b>终式 · {ARTS[element].name}</b>　{ARTS[element].hint}<br/>{h.ferry?'渡火鸦伏翼时横移，双爪抓木时反击；单爪点地会再掠一次。':encounterTip}{h.active==='antler' && h.shuttle.worn && <><br/><b>星角回步</b>　{FROST_WEAVE_HINT}</>}{h.field.cart&&<><br/><b>护送萤车</b>　第二波结束前，靠近蜜蜡车送卵入巢。送达后，巢母战东侧会有幼萤。引掠翅穿群再横移，可让它落地失衡一次。</>}{h.contract&&<><br/><b>碎镜围猎</b>　近台震荡可拆镜。或诱双轨一侧压上镜面，沿中缝走开，仪主失衡时蓄力反击。掉落不变。</>}{h.stage===1&&h.route!=='classic'&&<><br/><b>{FORKS[h.route].boss}</b>　{FORKS[h.route].line}</>}{h.stage!==2&&<><br/><b>借敌招</b>　{h.stage===0||h.route==='nest'?'让粉环扫过爆萤花，或自己闪避穿花，花只炸敌人。':h.field.prism?'西座定横轨，东座定斜轨。选好后在棱镜附近震荡放轨，本波只可放一次。':'让十字裁线扫过折星棱镜，或用震荡敲响，星轨只打敌人。'}</>}</p><CharmNote bell={h.bell} shuttle={h.shuttle}/><Instructions skill={tech.skill} kiln={!!h.kiln.book}/><div className="ew-field-dialog-actions"><button type="button" className="ew-field-primary" onClick={pause}><PlayIcon/>继续狩猎</button><button type="button" onClick={leave}>返回营地</button></div></> : result ? <><div className="ew-overline"><Flame/>{screen === 'won' ? 'HUNT COMPLETE · 全境肃清' : 'HUNT ENDED · 远征失利'}</div><h2 id="ew-field-dialog-title" tabIndex={-1}>{screen === 'won' ? '余火再燃' : '余火未熄'}</h2><p className="ew-lede">{screen === 'won' ? (h.ferry?'渡火鸦已落，芦絮重新立起。':'霜冠已落，松林重归寂静。') : `你的足迹留在了${stage.name}。`} {modeLabel(mode)} · 区域 {stageNo} / 03</p>{h.finalePrize&&<FinalePrize id={h.finalePrize} active={h.active} equip={()=>{if(h.finalePrize)spoilsVault.wear(h.finalePrize);again()}} again={again} leave={leave}/>}
        {h.link && <LinkRecap link={h.link} focus={h.focus}/>}
        <p className="ew-fork-award" data-training-result>猎人修习 · 本次结算 {h.embers} 余烬　{trainingRank(bankedEmbers)>entryRank
          ? `升至 ${trainingRank(bankedEmbers)} 阶，下次出征生命 ${startingHealth(entryRank)} → ${startingHealth(trainingRank(bankedEmbers))}`
          : nextTraining(bankedEmbers)}</p>
        {h.prismResult&&<p className="ew-fork-award" data-prism-result>转棱截阵 · {h.prismResult}{h.field.claspUses!==undefined && <span data-clasp-total={h.field.claspUses}>　折星扣回转 {h.field.claspUses} 次</span>}</p>}{h.brokenPosts!==undefined&&<p className="ew-fork-award">断缆委托 · {h.brokenPosts===2?'两桩已断':'未完成'}　{h.brokenPosts} / 2</p>}
        {h.recap && <GearRecap weaves={h.frostWeaves} rows={h.recap} openCabinet={()=>{sound('click');onExit('cabinet')}}/>}
        <dl className="ew-field-stats">{[['狩猎用时', h.time], ['击败敌人', h.kills], ['拾取余烬', h.embers], ['最高连斩', `×${h.best}`], ['完美闪避', h.perfects], ['携行遗物', h.relics.length]].map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p className="ew-runstats">{h.stage>0&&<>{FORKS[h.route].name}　·　</>}{h.award?.newlyGranted&&<>新获{SPOILS[h.award.newlyGranted].name}　·　</>}{weaponName(frame,element)}　·　反应 {h.field.procs}　·　点灯 {h.field.beacons}　·　破盾 {h.field.breaks}　·　终式 {h.seal.uses}</p>{!!h.relics.length && <div className="ew-keepsakes">{h.relics.map(id => <span key={id}><RelicIcon id={id}/>{RELICS[id].name}</span>)}</div>}{!h.finalePrize&&<div className="ew-field-dialog-actions"><button type="button" className="ew-field-primary" onClick={again}><RotateCcw/>再次出猎</button><button type="button" onClick={leave}>返回营地</button></div>}</> : <><div className="ew-overline"><Flame/> SIGNAL LOST</div><h2 id="ew-field-dialog-title">战场未能显现</h2><p className="ew-lede">无法绘制 3D 森林。请确认浏览器已开启硬件加速，再重试进入。</p><div className="ew-field-dialog-actions"><button type="button" className="ew-field-primary" onClick={again}><RotateCcw/>重试进入</button><button type="button" onClick={leave}>返回营地</button></div></>}
    </div></div>}</>}
  </section>
}
export default function Play(props: Props) {
  const [attempt, setAttempt] = useState(0)
  return <PlayRun key={`${props.mode}:${props.element}:${props.frame}:${props.bowSkill}:${props.wheelSkill}:${attempt}`} {...props} retry={() => setAttempt(n => n + 1)}/>
}
