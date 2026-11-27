import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, ChevronRight, Clock3, Compass, Crown, Crosshair, Flag, Flame, Footprints, Gamepad2, History, Landmark, Map, Maximize, Minimize, Moon, Mouse, Mountain, ScrollText, Shield, Sparkles, Swords, Tent, Trees, Trophy, Volume2, VolumeX, Wind, X } from 'lucide-react'
import { STAGES, type BowSkill, type ElementId, type FrameId, type Mode, type State, type WheelSkill } from './types'
import { RELICS } from './sim'
import { settleEntry, BOOK_KEY, duration, entryWeapon, equipped, equippedBowSkill, equippedFrame, equippedWheelSkill, loadBook, pref, saveLoadout, savePref } from './logbook'
import { muteSound, sound, unlockSound } from './sound'
import { FORM_RULES, skillFor, weaponName } from './forms'
import { KILN } from './kiln'
import { BELL } from './bell'
import { Armory, GearCabinets } from './Armory'
import { spoilsVault, SPOILS_KEY } from './spoilsVault'
import { HuntProfile, hunts } from './TrophyCabinet'
import { FORKS, routeStage } from './routes'
import type { FinaleItem, SpoilRoute } from './spoils'
import { huntLabel } from './logbook'
import { currentTarget, huntTarget, HUNT_KEY, itemName, targetSource, type HuntItem, type HuntTarget } from './huntTarget'
import { CHARM_KEY } from './charmVault'
import { TrainingPanel } from './TrainingPanel'
import { asFocus, startingHealth, trainingRank, type Focus } from './training'
import './camp.css'
const Play = lazy(() => import('./Play'))
const locations = [
  { bio:'哨灯之外，棘羽群正沿旧巡道逼近。影狼把猎人赶离原地，棘铃蛾却专打那些向外退、又退得不够远的人。', tactic:'粉环亮起时，贴近棘铃蛾的空心或退到外缘之外。想反打，就让粉环扫过爆萤花，或自己闪避穿花；开花只伤敌人。青焰灯圈仍可守两秒，换回血与六秒疾射。', threat:'棘羽群 · 棘铃蛾、影狼；游荡咒灵与岩卫', icon:Trees, rune:'I', tint:'fir' },
  { bio:'陨星砸裂了祭坛，也留下可传导星光的石轨。星织会的双梭在空中张开，盾誓岩卫守在阵前。', tactic:'织星司锁定的是你原先的位置，向斜角走出十字。让裁线穿过折星棱镜，或自己用震荡敲响，沿星轨反打。盾誓岩卫正面挡箭，可绕侧或用震荡、烬返破盾四秒。', threat:'星织会 · 织星司、盾誓岩卫；咒灵与影狼', icon:Landmark, rune:'II', tint:'star' },
  { bio:'长冬的主人立在月光之下。它每一次低头，都让林中的古树随之弯腰。', tactic:'横移避开冲锋和冰印。半血后，箭雨会分出霜影。击破它可封住侧射，也可集中打倒鹿王。', threat:'领主 · 霜冠鹿王', icon:Crown, rune:'III', tint:'ice' },
] as const
const controls = (frame:FrameId,tech:ReturnType<typeof skillFor>,kiln:boolean) => [
  ['W A S D','移动','方向键同样可用。与兽群保持距离。'],
  ['鼠标左键',frame==='bow'?'弩箭':'回旋环刃',`左键朝指针出手；J 或触屏射击自动瞄敌，有萤种可炸到敌人时优先瞄种。${frame==='bow'?'':'掷出后横移，让回刃经过另一个目标。'}`],
  ['点按／长按','射击节奏',`按武器射速点按，连续出手的间隔不超过 ${FORM_RULES.window} 秒，第三次打出收招。按住后会自动连射，后续连射不计拍；连射满 ${FORM_RULES.charge} 秒，松手追加蓄力攻击。`],
  ['Q',tech.skill,tech.skillHint],
  ...(kiln?[
    ['炉印','轮缘与炉心',`落炉 ${KILN.ready} 秒后可再按 Q 切向当前位置，不按则在 ${KILN.end} 秒时合炉。轮缘在 ${KILN.first}、${KILN.second} 秒各拍一次，中心不吃拍击；每拍命中亮一印，每印让引月截线两侧各宽 ${KILN.perSeal} 米。`],
    ['猎谱','本局双式','一轮双截：一次引月截中至少两敌，刷新闪避。双印合炉：两印都亮，让合炉击中炉心敌人，刷新震荡。两式各奖一次，暂停可查，重试重置。'],
  ]:[]),
  ['空格','闪避与烬返','沿移动方向突进。擦过攻击触发完美闪避，立即刷新震荡。接下来 3 秒内，下一次普攻三倍贯穿；也可先按 Q，无视武技冷却，追加一圈震击打断蓄力。两者消耗同一次烬返。'+(kiln?'已有月炉时，二次 Q 只收轮，不消耗烬返。':'')],
  ['E','余火震荡','发出环形冲击，打断蓄力并清除附近敌弹。靠近拾取余烬可缩短冷却。'],
  ['R','猎印终式',`${frame==='bow'?'主箭':'主刃'}造成伤害或完美闪避可积攒猎意。满印时按 R，向最近敌人发动当前元素的终式；可以边走边放。`],
  ['近身反打','棘羽铃',`雾松哨境首只棘铃蛾掉落。完美闪避后，起点留下 ${BELL.life} 秒萤种。用主箭或飞出的主刃穿种引爆，只伤半径 ${BELL.radius} 米内的敌人。`],
  ['侧翼架线','星织梭','沉星祭坛或沉星密室的首只织星司掉落。蓄满松手命中，钉下星点；7 秒内横移，再蓄满松手，命中相隔至少 1.4 米的另一处即可架线。引敌穿过星线，每条线对每名敌人只生效一次。'],
  ['护符槽','一次佩戴一件','靠近拾取，漏捡则清场补收。空槽自动佩戴；已有护符时只收藏。暂停或择取遗物时可点「试戴」换装，也可在猎装工坊摘戴。'],
  ['借敌招','战场机关','雾松：闪避穿过爆萤花，或引棘铃蛾的粉环扫过花心。祭坛：震荡敲响折星棱镜，或引织星司的十字裁线穿过它。每波可用一次，只伤敌人。'],
  ['Esc','暂停','调整节奏或返回营地。离开页面将自动暂停。'],
]
type Panel = null | 'guide' | 'journal' | 'training' | 'mode' | 'atlas' | 'forge' | 'cabinet' | 'ferry' | SpoilRoute | number
function Sigil({small=false}:{small?:boolean}) {return <svg className={small?'ew-sigil small':'ew-sigil'} viewBox="0 0 58 62" fill="none" aria-hidden="true"><path d="M29 3 23 15l2 11L12 18 4 6l3 18 12 11-16-5 9 13 12 6 5 11 5-11 12-6 9-13-16 5 12-11 3-18-8 12-13 8 2-11z" fill="currentColor"/><path d="m29 31-6 8 6 13 6-13z" fill="#172022"/><path d="m29 34-3 6 3 6 3-6z" fill="#ee7650"/></svg>}
function Eyebrow({children}:{children:React.ReactNode}){return <div className="ew-eyebrow"><i/>{children}</div>}
const modeTitle=(m:Mode)=>m==='hunt'?'标准狩猎':'梦魇狩猎'
export default function Camp() {
  const [play,setPlay]=useState(false),[panel,setPanel]=useState<Panel>(null),[guide,setGuide]=useState<'controls'|'relics'>('controls'),[mode,setMode]=useState<Mode>(()=>pref('mode','hunt')==='nightmare'?'nightmare':'hunt'),[muted,setMuted]=useState(()=>pref('mute','0')==='1'),[book,setBook]=useState(loadBook),[full,setFull]=useState(false),[notice,setNotice]=useState('')
  const [element,setElement]=useState(equipped),[frame,setFrame]=useState(equippedFrame),[bowSkill,setBowSkill]=useState(equippedBowSkill),[wheelSkill,setWheelSkill]=useState(equippedWheelSkill)
  const rank=trainingRank(book.embers)
  const [trainingFocus,setTrainingFocus]=useState(()=>asFocus(pref('trainingFocus','weapon')))
  function train(focus:Focus){
    setTrainingFocus(focus)
    if (!savePref('trainingFocus',focus)) setNotice('专精已用于本次会话，下次打开时需重新选择。')
    sound('select')
  }
  const tech=skillFor(frame,bowSkill,wheelSkill),kiln=frame==='wheel'&&wheelSkill==='moonKiln'
  const dialog=useRef<HTMLDialogElement>(null),bookRef=useRef(book)
  const [target, setTarget] = useState(huntTarget.read)
  function mark(id: HuntTarget) {
    huntTarget.mark(id)
    setTarget(currentTarget())
    sound('click')
  }
  const found = useCallback((id: HuntItem) => {
    const matched = huntTarget.found(id)
    setTarget(huntTarget.read())
    return matched
  }, [])
  useEffect(() => {
    if (book.courtWon) spoilsVault.grantFinale('antler')
    if (book.ferryWon) spoilsVault.grantFinale('whistle')
    if (book.ferryWins>=2) spoilsVault.grantFinale('tidehook')
    setTarget(currentTarget())
    const changed = (e: StorageEvent) => {
      if (e.key===BOOK_KEY) {
        const updated=loadBook()
        if (updated.runs>bookRef.current.runs) { bookRef.current=updated; setBook(updated) }
      }
      if (e.key === null || [HUNT_KEY, CHARM_KEY, SPOILS_KEY].includes(e.key)) setTarget(currentTarget())
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [book.courtWon,book.ferryWon,book.ferryWins])
  useEffect(()=>{muteSound(muted)},[muted])
  useEffect(()=>{const change=()=>setFull(!!document.fullscreenElement);document.addEventListener('fullscreenchange',change);return()=>document.removeEventListener('fullscreenchange',change)},[])
  useEffect(()=>{const d=dialog.current;if(!d)return;if(panel!==null&&!d.open)d.showModal();if(panel===null&&d.open)d.close()},[panel])
  useEffect(()=>{if(!notice)return;const id=setTimeout(()=>setNotice(''),3500);return()=>clearTimeout(id)},[notice])
  function cue(){unlockSound();sound('click')}
  function open(p:Panel){cue();setPanel(p)}
  function toggleMute(){const next=!muted;setMuted(next);savePref('mute',next?'1':'0');muteSound(next);if(!next){unlockSound();sound('select')}}
  function equip(id:ElementId,nextFrame:FrameId,nextBow:BowSkill,nextWheel:WheelSkill){
    setElement(id);setFrame(nextFrame)
    if(nextFrame==='bow')setBowSkill(nextBow);else setWheelSkill(nextWheel)
    if(!saveLoadout(id,nextFrame,nextBow,nextWheel))setNotice('本机存储不可用；本次配装可在当前页面出征和重试。')
    sound('select');setPanel(null)
  }
  function start(){unlockSound();sound('select');setPanel(null);setPlay(true)}
  async function finish(s:State): Promise<FinaleItem | null> {const next=await settleEntry(bookRef.current,s);bookRef.current=next;setBook(next)
    if (s.phase !== 'won') return null
    const prize=s.ferry?(next.ferryWins>=2?'tidehook':'whistle'):'antler'
    const fresh = !spoilsVault.read().owned.includes(prize)
    spoilsVault.grantFinale(prize)
    return fresh ? prize : null
  }
  async function zoom(){cue();try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{setNotice('当前预览不允许全屏，可在独立预览窗口中使用。')}}
  if(play)return <Suspense fallback={<div className="ew-loading"><Sigil/><h1>正在进入雾松哨境</h1><span>ENTERING THE FRONTIER</span></div>}><Play trainingFocus={trainingFocus} bankedEmbers={book.embers} target={target} onFound={found} mode={mode} element={element} frame={frame} bowSkill={bowSkill} wheelSkill={wheelSkill} muted={muted} onMute={toggleMute} onFinish={finish} onExit={destination=>{setPlay(false);setPanel(destination ?? null)}}/></Suspense>
  const region=typeof panel==='number'?locations[panel]:null
  return <div className="ew-camp">
    <header className="ew-head"><div className="ew-wrap ew-head-inner"><button type="button" className="ew-brand" onClick={()=>open(null)} aria-label="逐烬，返回营地"><Sigil/><span><b>逐烬</b><small>EMBERWARD</small></span></button>
      <nav aria-label="营地导航"><button className={panel!=='journal'&&panel!=='guide'?'active':''} onClick={()=>open(null)}><Tent/>远征营地</button><button className={panel==='guide'?'active':''} onClick={()=>open('guide')}><BookOpen/>猎人手册</button><button className={panel==='journal'?'active':''} onClick={()=>open('journal')}><ScrollText/>远征记录</button></nav>
      <div className="ew-tools"><span className="ew-online"><i/>营地在线</span><button onClick={toggleMute} aria-label={muted?'开启声音':'关闭声音'} title={muted?'开启声音':'关闭声音'}>{muted?<VolumeX/>:<Volume2/>}</button><button onClick={zoom} title={full?'退出全屏':'全屏'} aria-label={full?'退出全屏':'全屏'}>{full?<Minimize/>:<Maximize/>}</button></div></div></header>
    <main>
      <section className="ew-hero" aria-label="逐烬，苍青边境"><div className="ew-scape"/><div className="ew-veil"/><div className="ew-motes" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i} style={{left:`${(13+i*17)%91}%`,top:`${30+(i*19)%65}%`,animationDelay:`-${i*1.3}s`}}/>)}</div>
        <div className="ew-wrap ew-hero-inner"><div className="ew-hero-copy"><div className="ew-vol"><span className="ew-star">✧</span> 第一卷 <i/> 苍青边境</div><h1>逐烬</h1><div className="ew-english">EMBERWARD</div><div className="ew-orn" aria-hidden="true"><i/><b/> <i/></div><p>极光之下，古老的鹿王已经苏醒。<br/>披上斗篷，{frame==='bow'?'执弩入林':'携月轮入林'}，寻回最后一簇余火。</p>
        <div className="ew-actions"><button className="ew-launch" onClick={start}><Swords size={21}/><strong>开始远征</strong><ArrowRight size={19}/></button><button className="ew-difficulty" onClick={()=>open('mode')}><Shield size={17}/>{modeTitle(mode)}<ChevronDown size={14}/></button></div><button className="ew-forge-trigger" aria-label="猎装工坊" onClick={()=>open('forge')}><Crosshair size={16}/>猎装工坊 <small>{weaponName(frame,element)} · {tech.short}</small><ChevronRight size={13}/></button>
        <button type="button" className="ew-forge-trigger ew-training-trigger" aria-label="猎人修习" onClick={()=>open('training')}><Flame size={16}/>猎人修习 <small>{startingHealth(rank)} 生命</small></button>{target && <div className="ew-camp-target"><Compass size={14}/><b>寻猎 · {itemName(target)}</b><span>{targetSource(target)}</span></div>}</div>
        <div className="ew-art-label" aria-hidden="true"><span/>FIG. 01 <b>/</b> THE FROSTCROWN</div></div>
      </section>
      <section className="ew-route"><div className="ew-wrap"><div className="ew-section-head"><div className="ew-section-titles"><Compass className="ew-section-icon"/><h2>远征路线</h2><span>EXPEDITION ROUTE</span></div><button className="ew-atlas" onClick={()=>open('atlas')}>查看图鉴 <ArrowUpRight size={15}/></button></div>
      <div className="ew-cards">{STAGES.map((st,i)=>{const zone=locations[i];return <button onClick={()=>open(i)} className={'ew-card '+zone.tint} key={st.en} aria-label={`查看${st.name}区域情报`}><img src={'/art/chapter-'+(i+1)+'.webp'} alt=""/><div className="ew-card-shade"/><div className="ew-card-content"><div className="ew-card-kicker"><i/> CHAPTER 0{i+1}</div><h3>{st.name}</h3><span className="ew-card-sub"><zone.icon/>{i===2?'领主挑战':i===1?'经典路线 / 两处分岔':'起始区域'}</span></div><i className="ew-card-go"><ChevronRight size={15}/></i></button>})}</div></div></section>
    </main>
    <footer className="ew-foot"><div className="ew-wrap"><span><span className="ew-foot-glyph">✧</span> 逐烬 <i/> EMBERWARD</span><span><i className="ew-dot"/> 本地存档 <b>·</b> V 1.2</span></div></footer>
    {notice&&<div role="status" className="ew-notice">{notice}</div>}
    <dialog ref={dialog} className="ew-dialog" onCancel={()=>setPanel(null)} onClick={e=>{if(e.target===e.currentTarget)setPanel(null)}} aria-labelledby="ew-dialog-title"><div className={'ew-sheet '+(region?'region':'')}><button onClick={()=>open(null)} className="ew-close" aria-label="关闭"><X size={19}/></button>
      {panel==='training'&&<TrainingPanel embers={book.embers} focus={trainingFocus} onTrain={train} frame={frame} element={element} bowSkill={bowSkill} wheelSkill={wheelSkill} mode={mode}/>}
      {panel==='cabinet'&&<><div className="ew-armory"><h2 id="ew-dialog-title">猎装藏柜</h2><GearCabinets expanded target={target} onMark={mark}/></div><button type="button" className="ew-link-btn" onClick={()=>open(null)}><Tent size={16}/>返回营地</button></>}
      {panel==='forge'&&<Armory target={target} onMark={mark} current={element} currentFrame={frame} currentBowSkill={bowSkill} currentWheelSkill={wheelSkill} equip={equip} cancel={()=>open(null)}/>}
      {panel==='guide'&&<><Eyebrow>HUNTER'S CODEX</Eyebrow><h2 id="ew-dialog-title">猎人手册</h2><div className="ew-tabs"><button className={guide==='controls'?'selected':''} onClick={()=>{cue();setGuide('controls')}}><Gamepad2 size={16}/>战斗操作</button><button className={guide==='relics'?'selected':''} onClick={()=>{cue();setGuide('relics')}}><Sparkles size={15}/>遗物目录</button></div>{guide==='controls'?<><div className="ew-guide-intro"><Crosshair/>雾松清场后先选去向，再领遗物。经典祭坛追星织梭，两座领地各有两件永久装备。密室可额外接受「碎镜围猎」：领主战近台震荡可拆镜，也可诱双轨压碎镜面、走中缝蓄力反击。普通密室掉落相同，鹿王首胜后还可改走渡口。</div><div className="ew-control-list">{controls(frame,tech,kiln).map(([key,name,line])=><div key={key}><kbd>{key}</kbd><div><strong>{name}</strong><p>{line}</p></div></div>)}</div><small className="ew-touch-note"><Mouse size={14}/>触屏：左侧摇杆移动。点按「{frame==='bow'?'射击':'掷环'}」打三拍，长按蓄满后松手打出重击。轻点「武技」发动{tech.skill}；{kiln?'看到「回收」再点同一按钮引月，不点则自动合炉。有炉时优先收轮，无炉时才用「反击」。':'完美闪避后，同一按钮变为「反击」。'}猎印蓄满后轻点释放终式。</small></>:<div className="ew-relics">{Object.values(RELICS).map(r=>{const Icon=({split:Footprints,pierce:Crosshair,rapid:Wind,nova:Flame,dash:Compass,heart:Shield})[r.icon];return <div key={r.en}><Icon/><div><small>{r.en}</small><h3>{r.name}</h3><p>{r.desc}</p></div></div>})}</div>}</>}
      {panel==='journal'&&<><Eyebrow>EXPEDITION LOG</Eyebrow><h2 id="ew-dialog-title">远征记录</h2><div className="ew-stats">{[[Flag,'出征',book.runs],[Trophy,'胜利',book.wins],[Clock3,'最快通关',book.fastest?duration(book.fastest):'—']].map(([I,label,value])=>{const Icon=I as typeof Flag;return <div key={String(label)}><Icon/><strong>{String(value)}</strong><small>{String(label)}</small></div>})}</div>{!book.entries.length?<div className="ew-empty"><History/><h3>第一页，留给你的远征。</h3><p>完成一次狩猎后，胜负、用时和战果会记在这里。</p><button className="ew-link-btn" onClick={start}>踏入雾松哨境 <ArrowRight size={16}/></button></div>:<div className="ew-log">{book.entries.map((r,i)=><div key={r.date+'-'+i}><span className={r.won?'won':'lost'}>{r.won?<Trophy size={16}/>:<Flag size={16}/>}</span><span><strong>{r.won?'狩猎成功':'远征失利'} · {routeStage(r.stage,r.hunt?.route,r.ferry).name}</strong><small>{new Date(r.date).toLocaleDateString('zh-CN')}　{modeTitle(r.mode)}</small><small className="ew-journal-kit">{entryWeapon(r)}{r.hunt&&` · ${huntLabel(r.hunt)}`}{r.mastery&&` · 反应 ${r.mastery.procs} / 点灯 ${r.mastery.beacons} / 破盾 ${r.mastery.breaks}`}{r.arts!==undefined&&` / 终式 ${r.arts}`}</small></span><span>{r.kills} 击败<br/><small>{duration(r.time)}</small></span></div>)}</div>}</>}
      {panel==='mode'&&<><Eyebrow>EXPEDITION CONTRACT</Eyebrow><h2 id="ew-dialog-title">选择狩猎难度</h2><p className="ew-lead">同一条远征路线，两种应战节奏。</p><div className="ew-modes">{(['hunt','nightmare'] as const).map(m=><button key={m} onClick={()=>{setMode(m);savePref('mode',m);open(null)}} className={mode===m?'selected':''}>{m==='hunt'?<Shield/>:<Moon/>}<span><small>{m==='hunt'?'THE HUNT':'NIGHTMARE'}</small><strong>{modeTitle(m)}</strong><p>{m==='hunt'?'标准敌人强度与预警时间，适合首次出征。':'敌人更坚韧、伤害更高，留给闪避的时间更短。'}</p></span>{mode===m?<Check size={18}/>:<ChevronRight size={16}/>}</button>)}</div></>}
      {panel==='atlas'&&<><Eyebrow>FRONTIER ATLAS</Eyebrow><h2 id="ew-dialog-title">苍青边境图鉴</h2><p className="ew-lead">雾松之后可走经典祭坛，也可为想要的装备改道。鹿王首胜后，第二次择物时也可改去灰烬渡口。</p><div className="ew-index">{STAGES.map((st,i)=><button key={st.en} onClick={()=>open(i)}><img src={`/art/chapter-${i+1}.webp`} alt=""/><span><small>CHAPTER 0{i+1}</small><strong>{st.name}</strong></span><ChevronRight size={18}/></button>)}<button onClick={()=>open('ferry')}><img src="/art/ash-ferry.webp" alt=""/><span><small>CHAPTER 03 · 首胜后开放</small><strong>灰烬渡口</strong></span><ChevronRight size={18}/></button>{hunts.map(r=><button key={r} onClick={()=>open(r)}><img src={`/art/route-${r}.webp`} alt=""/><span><small>CHAPTER 02 · 分岔领地</small><strong>{FORKS[r].name}</strong></span><ChevronRight size={18}/></button>)}</div></>}
      {panel==='ferry'&&<><img className="ew-fork-panorama" src="/art/ash-ferry.webp" alt="暮色渡口，红斗篷猎人迎向贴着木板掠过的渡火鸦"/><h2 id="ew-dialog-title">灰烬渡口</h2><p className="ew-lead">鹿王首胜后，在第二处择物时选渡口。看伏翼认飞路，双爪抓木时还击。半血后留意单爪点地的第二掠。</p><p>渡火鸦首胜 · 余羽哨。完闪留下诱饵，引开附近一名追兵。再胜获回潮钩，步行让过冲线后回身追击；复猎可接断缆委托。</p><button className="ew-link-btn" onClick={()=>open('atlas')}>返回图鉴</button></>}
      {(panel==='nest'||panel==='vault')&&<><HuntProfile route={panel}/><button className="ew-link-btn" onClick={()=>open('atlas')}><Map size={15}/>返回图鉴</button></>}
      {typeof panel==='number'&&region&&<><div className="ew-region-art" style={{backgroundImage:`url('/art/chapter-${panel+1}.webp')`}}/><div className="ew-region-body"><Eyebrow>CHAPTER 0{panel+1} / {STAGES[panel].en}</Eyebrow><h2 id="ew-dialog-title">{STAGES[panel].name}</h2><p className="ew-lead">{region.bio}</p><div className="ew-dossier"><span><Swords/>区域威胁</span><p>{region.threat}</p><span><Compass/>猎人笔记</span><p>{region.tactic}</p>{panel===2&&<><span>首胜战利品</span><p>霜角扣。蓄满命中打落霜角，绕侧拾起，下一次点射或掷环就是重击。</p></>}</div><div className="ew-region-nav"><button onClick={()=>open('atlas')}><Map size={15}/>返回图鉴</button><button onClick={()=>open((panel+1)%3)}>下一区域 <ArrowRight size={15}/></button></div></div></>}
    </div></dialog>
  </div>
}
