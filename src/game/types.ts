import type { AntlerCue } from './antler'
import type { Cart, CartCue, CartResult } from './cart'
import type { MirrorCue, MirrorField, MirrorSide } from './mirrors'
import type { RouteId, ForkCue } from './routes'
import type { SpoilId, SpoilsState } from './spoils'
import type { ShuttleState, ShuttleCue } from './shuttle'
import type { Landmark } from './landmarks'
import type { BellState, BellCue } from './bell'

export type V = { x: number; z: number }
export type Foe = 'frostShade' | 'raven' | 'hound' | 'hex' | 'brute' | 'stag' | 'moth' | 'weaver' | 'skate' | 'cantor' | 'matron' | 'orrery'
export type Phase = 'fight' | 'reward' | 'won' | 'lost'
export type Mode = 'hunt' | 'nightmare'
export type Zone = 'disc' | 'lane' | 'ring' | 'cross'
export type FrontierCue = 'pollen' | 'lattice' | 'bloom' | 'prism'
export type ElementId = 'cinder' | 'rime' | 'arc'
export type FrameId = 'bow' | 'wheel'
export type BowSkill = 'starRain' | 'reversePlume'
export type WheelSkill = 'recall' | 'moonKiln'
export type KilnCue = 'kilnPlant' | 'kilnBeat' | 'kilnDraw' | 'kilnClose' | 'kilnStrike'
export type Kiln = V & { age:number; beats:number; seals:number }
export type KilnBook = { doubleCut:boolean; fullSeal:boolean }
export type PlumeCue = 'pin' | 'sweep' | 'strike' | 'fold'
export type FormCue = 'finisher' | 'release' | 'starAim' | 'starRain' | 'recall' | 'reversal'
export type Technique = { kiln?:Kiln; plume?:V & {left:number}; held:number; beat:number; window:number; buffer:number; bufferAim?:V; skillCd:number; stars:(V & {time:number; beat:number})[] }
export type ArtStroke = { at: V; due: number; done: boolean; target?: number; missed?: boolean }
export type ArtCast = { element: ElementId; origin: V; angle: number; age: number; strokes: ArtStroke[] }
export type HunterArt = { focus: number; uses: number; cast: ArtCast | null }
export type FieldCue = 'ignition' | 'shatter' | 'chain' | 'beacon' | 'parry' | 'break'
export type Beacon = V & { radius: number; progress: number; lit: boolean }
export type Mastery = { procs: number; beacons: number; breaks: number }
export type FX = 'muzzle' | 'hit' | 'kill' | 'dash' | 'perfect' | 'nova' | 'hurt' | 'spawn' | 'heal' | 'blast' | 'clear' | 'invoke' | 'impact'
export type Contact = { kiln?: true; plume?: true; target: number; angle: number; tone: 'light' | 'heavy' | 'guard' }
export type Effect = V & { frostBirth?:true; mistCue?:'extract'|'echo'; brokeDraw?:true; ferryCue?:import('./ferry').FerryCue; id: number; kind: FX; age: number; life: number; size: number; value?: number; antlerCue?: AntlerCue; cartCue?: CartCue; kilnCue?:KilnCue; plumeCue?: PlumeCue; mirrorCue?: MirrorCue; lootModel?:SpoilId; forkCue?:ForkCue; reach?:number; inner?:number; bellCue?:BellCue; shuttleCue?:ShuttleCue; threadA?:V; threadB?:V; frontierCue?: FrontierCue; formCue?: FormCue; angle?: number; contact?: Contact; cue?: FieldCue; to?: V }
export type Entity = V & { fireflies?:'waiting'|{until:number}; nails?:number; prowlAt?:number; reinforcement?: boolean; id: number; kind: Foe; hp: number; maxHp: number; angle: number; flash: number; cooldown: number; wind: number; turn: number; radius: number; stun: number; target: V; heat: number; chill: number; elite: boolean; guard: number; guardAngle: number }
export type Shot = V & { frostVolley?:import('./frostHunt').FrostVolley; linkUsed?: true; claspPulse?: number; hookOpening?: number; ravenFeather?: true; id: number; hostile: boolean; vx: number; vz: number; ttl: number; damage: number; radius: number; pierce: number; touched: number[]; charged?: boolean; primary?: boolean; wheel?: 'out' | 'back'; travel?:number; antlerStamp?:number; antlerShot?:true; frostLine?:number; shuttleStamp?:number; pinSpent?:boolean; flourish?: 'finisher' | 'release' }
export type Warning = V & { frostVolley?:import('./frostHunt').FrostVolley; roost?:{lane:number; opening:V}; flankSide?:-1|1; hookLock?: import('./tidehook').HookLock; cartTarget?: 'hunter' | 'cart'; sealSide?: MirrorSide; cast?: number; id: number; owner: number; shape: Zone; inner?: number; dx: number; dz: number; radius: number; length: number; time: number; total: number; damage: number; dodged: boolean; pattern: 'slam' | 'charge' | 'volley' | 'pollen' | 'lattice' | 'swoop' | 'facet' | 'husks' | 'wingbeat' | 'geode' | 'press' }
export type Drop = V & { id: number; kind: 'ember' | 'heart'; age: number }
export type Player = V & { hp: number; maxHp: number; angle: number; invul: number; dash: number; dashCd: number; dashMax: number; dx: number; dz: number; cd: number; riposte: number; novaCd: number; novaMax: number; moving: boolean }
export type State = { mistFormation?:import('./mistEncounters').MistFormation; frostShadeId?:number; mistGear?:import('./mistRelics').MistGear; escort?:import('./shieldEscort').ShieldEscort; link?:import('./huntLink').HuntLink; training?:import('./training').Training; prismClasp?:import('./prismClasp').PrismClasp; prismOrder?: import('./prismOrder').PrismOrder; moorings?: import('./ferry').MooringPost[]; ferry?: true; raven?: import('./ferry').RavenMove; cartOrder?: 'accepted' | 'active' | CartResult; cart?: Cart; wheelSkill?:WheelSkill; kilnBook?:KilnBook; bowSkill:BowSkill; mirrorOrder:boolean; mirror:MirrorField|null; aidKills:number; route:RouteId; kit:SpoilsState; terrainTone:number; honeyWard:boolean; shuttle:ShuttleState; bell:BellState; landmark:Landmark|null; frame:FrameId; technique:Technique; art: HunterArt; element: ElementId; mastery: Mastery; beacon: Beacon | null; surge: number; arcReady: number; phase: Phase; mode: Mode; stage: number; wave: number; waves: number; stageTotal: number; stageKills: number; kills: number; embers: number; elapsed: number; between: number; stagger: number; seed: number; serial: number; player: Player; enemies: Entity[]; shots: Shot[]; warnings: Warning[]; drops: Drop[]; fx: Effect[]; relics: string[]; choices: string[]; combo: number; comboTime: number; bestCombo: number; perfects: number }
export type Input = { mx: number; mz: number; fire: boolean; aim: V | null; dash: boolean; nova: boolean; ultimate: boolean; pressed?:boolean; released?:boolean; skill?:boolean }
export const FIXED_STEP = 1 / 60
export const LIMIT = 10.8
export const STAGES = [
  { name: '雾松哨境', en: 'MISTPINE WATCH', tag: '森林', line: '沿着余火，穿过迷雾松林。' },
  { name: '沉星祭坛', en: 'STARFALL SHRINE', tag: '遗迹', line: '破碎的石环中，星火仍在低鸣。' },
  { name: '鹿王庭', en: 'THE ANTLER COURT', tag: '领主', line: '在苍蓝极光之下，直面霜冠鹿王。' },
] as const
export const blankInput = (): Input => ({ mx: 0, mz: 0, fire: false, aim: null, dash: false, nova: false, ultimate: false })
