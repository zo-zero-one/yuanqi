import type { Entity, Shot, State, V } from './types'

export type BellLoadout = 'unseen' | 'worn' | 'stored'
export type BellCue = 'drop' | 'equip' | 'plant' | 'burst'
export type BellState = { owned:boolean; worn:boolean; previouslyWorn?:true; floor:(V & {age:number})|null; seed:(V & {left:number; id:number; echo?:boolean})|null; origin:V|null; bursts:number }
export const BELL = { life:4, radius:3.5, hit:.64, damage:48, collect:2.3, autoRange:9 } as const
export function newBell(loadout:BellLoadout):BellState {
  return {owned:loadout==='worn'||loadout==='stored',worn:loadout==='worn',floor:null,seed:null,origin:null,bursts:0}
}
function cue(s:State,kind:BellCue,at:V,size:number,life:number){
  const id=++s.serial;s.fx.push({x:at.x,z:at.z,id,kind:'blast',bellCue:kind,age:0,life,size});return id
}
export function dropBell(s:State,e:Entity){
  if(s.stage!==0||e.kind!=='moth'||s.bell.owned||s.bell.floor)return
  s.bell.floor={x:e.x,z:e.z,age:0};cue(s,'drop',e,1.5,.65)
}
export function collectBell(s:State){const b=s.bell;if(!b.floor||b.owned)return;b.floor=null;b.owned=true;b.worn=!s.shuttle.worn;cue(s,'equip',s.player,1.25,.83)}
export function tickBell(s:State,dt:number){
  const b=s.bell
  if(b.seed){b.seed.left-=dt;if(b.seed.left<=1e-8)b.seed=null}
  if(b.floor){b.floor.age+=dt;if(b.floor.age>=.24&&Math.hypot(b.floor.x-s.player.x,b.floor.z-s.player.z)<=BELL.collect)collectBell(s)}
}
export function plantBell(s:State){const b=s.bell;if(!b.worn||!b.origin)return;const {x,z}=b.origin;b.seed={x,z,left:BELL.life,id:cue(s,'plant',b.origin,1,.48)}}
const affects=(p:V,e:Entity)=>e.hp>0&&Math.hypot(e.x-p.x,e.z-p.z)<=BELL.radius+e.radius
export function bellAim(s:State){const p=s.bell.seed;if(p&&Math.hypot(s.player.x-p.x,s.player.z-p.z)<=BELL.autoRange&&s.enemies.some(e=>affects(p,e)))return p}
export function entryTime(a:V,b:V,at:V,r:number){
  const vx=b.x-a.x,vz=b.z-a.z,dx=a.x-at.x,dz=a.z-at.z,c=dx*dx+dz*dz-r*r
  if(c<=0)return 0
  const v2=vx*vx+vz*vz,dot=dx*vx+dz*vz,disc=dot*dot-v2*c
  if(!v2||disc<0)return Infinity
  const u=(-dot-Math.sqrt(disc))/v2;return u>=0&&u<=1?u:Infinity
}
export function seedContact(s:State,shot:Shot,from:V){const p=s.bell.seed;return p&&shot.primary&&!shot.hostile&&shot.wheel!=='back'&&shot.id>p.id?entryTime(from,shot,p,BELL.hit+shot.radius):Infinity}
export function burstBell(s:State,hit:(e:Entity,n:number)=>void){const b=s.bell,p=b.seed;if(!p)return;b.seed=null;b.bursts++;cue(s,'burst',p,BELL.radius,.68);for(const e of s.enemies)if(affects(p,e))hit(e,p.echo?32:BELL.damage);if(!p.echo&&s.relics.includes('resound')&&s.phase==='fight')b.seed={x:p.x,z:p.z,left:BELL.life,id:cue(s,'plant',p,.85,.48),echo:true}}
