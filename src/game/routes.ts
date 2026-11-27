import { regionalStats, territoryStats } from './enemyStats'
import { STAGES, type Foe, type State, type V, type Warning } from './types'

import { FERRY } from './ferry'

export type RouteId = 'classic'|'nest'|'vault'
export type ForkCue = 'husks'|'wingbeat'|'geode'|'press'|'swoop'|'facet'|'plume'|'shell'|'lens'|'facetguard'
export const FORKS = {
  classic:{...STAGES[1], boss:'盾誓岩卫',loot:'星织梭 · 普通遗物'},
  nest:{name:'棘羽巢穴',en:'THE AMBER ROOST',tag:'棘羽群',line:'借蜜洼拖住掠翅，从巢母振翅的内圈反击。',boss:'琥珀巢母',loot:'蜕羽披扣 / 蜜壳心甲'},
  vault:{name:'沉星密室',en:'THE SUNKEN ORRERY',tag:'星织会',line:'占折光台蓄力，穿过沉重晶压之间的空隙。',boss:'碎曜仪主',loot:'折曜目镜 / 碎镜肩铠'},
} as const
export type OpponentPreview = { name:string; kind:Foe; move:string; damage:number; elite?:boolean }
export const routeOpponents:Record<RouteId,readonly OpponentPreview[]> = {
  classic:[
    {name:FORKS.classic.boss,kind:'brute',move:'重砸',damage:regionalStats('brute',1,true).damage,elite:true},
    {name:'织星司',kind:'weaver',move:'裁线',damage:regionalStats('weaver',1).damage},
  ],
  nest:[
    {name:FORKS.nest.boss,kind:'matron',move:'羽潮',damage:territoryStats.matron.wingbeat},
    {name:'棘羽掠翅',kind:'skate',move:'俯冲',damage:territoryStats.skate.swoop},
  ],
  vault:[
    {name:FORKS.vault.boss,kind:'orrery',move:'双轨单侧',damage:territoryStats.orrery.press},
    {name:'执镜侍',kind:'cantor',move:'落晶',damage:territoryStats.cantor.facet},
  ],
}
export const routeStage=(stage:number,route:RouteId='classic',ferry=false)=>stage===2&&ferry?FERRY:stage===1?FORKS[route]:STAGES[stage]??STAGES[0]
export const routeWaves:Record<'nest'|'vault',Foe[][]>={
  nest:[['skate','moth','hound','skate'],['skate','brute','moth','hound','skate'],['matron','skate']],
  vault:[['cantor','hound','weaver','brute'],['weaver','cantor','hound','brute','cantor'],['orrery','cantor']],
}
export const GROUND_PATCHES:Record<RouteId,(V & {r:number})[]>={classic:[],nest:[{x:-4.4,z:1,r:2.55},{x:3.7,z:-3.8,r:2.1}],vault:[{x:-4.8,z:-1.9,r:2.15},{x:4,z:3.9,r:2.1}]}
export function routeGround(route:RouteId,x:number,z:number){return GROUND_PATCHES[route].some(p=>(p.x-x)**2+(p.z-z)**2<=p.r*p.r)?route==='nest'?'resin':'glass':null}
export const isLord=(k:Foe)=>k==='matron'||k==='orrery'||k==='stag'||k==='raven'
export const isTerritory=(s:State)=>s.stage===1&&s.route!=='classic'
type AttackCue=Extract<ForkCue,'husks'|'wingbeat'|'geode'|'press'|'swoop'|'facet'>
type Mark=V & {shape:Warning['shape'];pattern:AttackCue;radius:number;length:number;wind:number;damage:number;angle:number;inner?:number}
export function forkCast(kind:Foe,at:V,p:V,turn:number,rage:boolean):Mark[]{
  const a=Math.atan2(p.x-at.x,p.z-at.z),d=Math.hypot(p.x-at.x,p.z-at.z),side={x:Math.cos(a),z:-Math.sin(a)}
  const clamp=(n:number)=>Math.max(-10.8,Math.min(10.8,n))
  const disc=(c:V,r:number,wind:number,damage:number,pattern:AttackCue):Mark=>({...c,shape:'disc',pattern,radius:r,length:0,wind,damage,angle:a})
  const lane=(c:V,w:number,l:number,wind:number,damage:number,pattern:AttackCue):Mark=>({...c,shape:'lane',pattern,radius:w,length:l,wind,damage,angle:a})
  if(kind==='skate')return d<=6.3?[lane(at,.71,Math.min(d+1.5,7),.75,territoryStats.skate.swoop,'swoop')]:[]
  if(kind==='cantor')return d<=13?[disc(p,1.65,.98,territoryStats.cantor.facet,'facet')]:[]
  if(kind==='matron'){
    if(turn%2===1)return [{...at,shape:'ring',pattern:'wingbeat',inner:2.4,radius:rage?7.35:6.7,length:0,wind:1.12,damage:territoryStats.matron.wingbeat,angle:a}]
    return (rage?[-1,0,1]:[0,1]).map((j,i)=>disc({x:clamp(p.x+side.x*j*3.7),z:clamp(p.z+side.z*j*3.7)},1.9,.98+.18*i,territoryStats.matron.husks,'husks'))
  }
  if(kind==='orrery'){
    if(turn%2===1)return [-1,1].map(j=>lane({x:at.x+side.x*j*2.5,z:at.z+side.z*j*2.5},rage?1.16:.94,Math.max(10,Math.min(19,d+3)),1.18,territoryStats.orrery.press,'press'))
    return [-1,0,1].map((j,i)=>disc({x:clamp(p.x+side.x*j*3.25),z:clamp(p.z+side.z*j*3.25)},rage?1.96:1.68,1.02+i*.20,territoryStats.orrery.geode,'geode'))
  }
  return []
}
export function roostRefuge(warnings:readonly Warning[]) {
  const ring=warnings.find(w=>w.roost)
  const roost=ring?.roost
  if (ring && roost && warnings.some(w=>w.id===roost.lane)) return {ring,opening:roost.opening}
}

export const forkPatterns=new Set(['husks','wingbeat','geode','press','swoop','facet'])
