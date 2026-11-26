import { entryTime, type BellLoadout } from './bell'
import type { Effect, Entity, Shot, State, V } from './types'

export type CharmId = 'bell' | 'shuttle'
export type ShuttleCue = 'shuttleDrop' | 'shuttleFind' | 'starPin' | 'starLink' | 'starCross'
export const SHUTTLE = { collect:2.3, pinLife:7, lineLife:6, minSpan:1.4, width:.16, damage:52 } as const
const point = (p:V):V => ({x:p.x,z:p.z})
type Thread = {a:V;b:V;left:number;previous:Map<number,V>;tripped:Set<number>;knot?:V; frost?:{id:number; revision:number; spent:boolean}}
export type ShuttleState = {owned:boolean;worn:boolean; previouslyWorn?:true;floor:(V & {age:number})|null;anchor:(V & {left:number})|null;line:Thread|null;crossings:number;revision:number}
export function newShuttle(load:BellLoadout):ShuttleState {return {owned:load!=='unseen',worn:load==='worn',floor:null,anchor:null,line:null,crossings:0,revision:0}}
export function clearThread(s:State){s.shuttle.anchor=null;s.shuttle.line=null}
export function wearCharm(s:State,id:CharmId|null){
  if((s.phase!=='fight'&&s.phase!=='reward')||(id&&!s[id].owned))return false
  if(s.bell.worn===(id==='bell')&&s.shuttle.worn===(id==='shuttle'))return true
  if (s.bell.worn) s.bell.previouslyWorn = true
  if (s.shuttle.worn) s.shuttle.previouslyWorn = true
  s.bell.worn=id==='bell';s.shuttle.worn=id==='shuttle';s.bell.seed=s.bell.origin=null;clearThread(s);s.shuttle.revision++;return true
}
function signal(s:State,shuttleCue:ShuttleCue,at:V,size:number,life:number,line?:Thread){
  const f:Effect={...point(at),id:++s.serial,kind:'blast',shuttleCue,size,life,age:0}
  if(line){f.threadA=point(line.a);f.threadB=point(line.b);f.angle=Math.atan2(line.b.x-line.a.x,line.b.z-line.a.z)}s.fx.push(f)
}
export function dropShuttle(s:State,e:Entity){const q=s.shuttle;if(s.stage!==1||e.kind!=='weaver'||q.owned||q.floor)return;q.floor={...point(e),age:0};signal(s,'shuttleDrop',e,1.35,.7)}
export function collectShuttle(s:State){const q=s.shuttle;if(!q.floor||q.owned)return;q.floor=null;q.owned=true;if(!s.bell.worn)wearCharm(s,'shuttle');signal(s,'shuttleFind',s.player,1.12,.62)}
export function tickShuttle(s:State,dt:number){
  const q=s.shuttle;if(q.anchor&&(q.anchor.left-=dt)<=1e-8)q.anchor=null;if(q.line&&(q.line.left-=dt)<=1e-8){const knot=q.line.knot;q.line=null;if(knot&&q.worn&&s.relics.includes('reweave')){q.anchor={...knot,left:SHUTTLE.pinLife};signal(s,'starPin',knot,.78,.40)}}
  if(q.floor){q.floor.age+=dt;if(q.floor.age>=.24&&Math.hypot(s.player.x-q.floor.x,s.player.z-q.floor.z)<=SHUTTLE.collect)collectShuttle(s)}
}
export function pinContact(s:State,shot:Shot,at:V){
  const q=s.shuttle
  if(s.phase!=='fight'||!q.worn||shot.shuttleStamp!==q.revision||shot.pinSpent||shot.hostile||!shot.primary||shot.wheel==='back'||shot.flourish!=='release')return
  shot.pinSpent=true
  if(q.line)return
  const a=q.anchor;if(!a){q.anchor={...point(at),left:SHUTTLE.pinLife};signal(s,'starPin',at,.78,.40);return}
  if(Math.hypot(at.x-a.x,at.z-a.z)<SHUTTLE.minSpan)return
  const line:Thread={a:point(a),b:point(at),left:SHUTTLE.lineLife,previous:new Map(s.enemies.filter(e=>e.hp>0).map(e=>[e.id,point(e)])),tripped:new Set()}
  q.anchor=null;q.line=line;signal(s,'starLink',at,.9,.42,line)
  if (s.kit.active === 'antler') line.frost = { id:s.serial, revision:s.kit.revision, spent:false }
}
function project(p:V,a:V,b:V):V{const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));return {x:a.x+t*dx,z:a.z+t*dz}}
export function threadEntry(from:V,to:V,a:V,b:V,r:number){
  const closest=project(from,a,b);if(Math.hypot(from.x-closest.x,from.z-closest.z)<=r+1e-9)return null
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(!len)return null
  const nx=-dz/len,nz=dx/len,vx=to.x-from.x,vz=to.z-from.z,normal=vx*nx+vz*nz,side=(from.x-a.x)*nx+(from.z-a.z)*nz
  let first=Math.min(entryTime(from,to,a,r),entryTime(from,to,b,r))
  if(Math.abs(normal)>1e-9){const t=(Math.sign(side)*r-side)/normal,along=((from.x+t*vx-a.x)*dx+(from.z+t*vz-a.z)*dz)/len;if(t>=0&&t<=1&&along>=0&&along<=len)first=Math.min(first,t)}
  return Number.isFinite(first)?project({x:from.x+first*vx,z:from.z+first*vz},a,b):null
}
export function tripThread(s:State,hit:(e:Entity,n:number)=>void){
  const q=s.shuttle,l=q.line;if(s.phase!=='fight'||!q.worn||!l)return
  for(const e of s.enemies){if(e.hp<=0||l.tripped.has(e.id))continue;const before=l.previous.get(e.id);l.previous.set(e.id,point(e));if(!before)continue
    const at=threadEntry(before,e,l.a,l.b,SHUTTLE.width+e.radius);if(!at)continue
    l.tripped.add(e.id);if(!l.knot&&s.relics.includes('reweave'))l.knot=point(at);q.crossings++;signal(s,'starCross',at,.85,.62,l);hit(e,SHUTTLE.damage)
  }
}
