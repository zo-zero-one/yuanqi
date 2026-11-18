import type { ElementId, Entity, FieldCue, State, V } from './types'

type Armament = { name:string; en:string; role:string; action:string; hint:string; color:string; damage:number; interval:number }
export const ELEMENTS = ['cinder','rime','arc'] as const
export const ARMAMENTS:Record<ElementId,Armament> = {
  cinder:{ name:'烬纹连弩', en:'CINDERWEAVE', role:'集火 · 群爆', action:'第三次主箭命中同一目标，引爆周围兽群。', hint:'以耐打的目标为引线，把附近小怪一起炸开。', color:'#f7a16b', damage:21, interval:.292 },
  rime:{ name:'霜棘重弩', en:'RIMEBLOOM', role:'控场 · 碎冰', action:'主箭减速目标；贴近释放震荡，击碎寒印。', hint:'先用霜箭标记多个目标，再切进敌群震荡。', color:'#8bdfef', damage:32, interval:.41 },
  arc:{ name:'引雷快弩', en:'STORMFORK', role:'游击 · 跳电', action:'闪避为主箭充电；三秒内命中可串联最多两个邻敌。', hint:'主动闪避也能充能。敌人落单时，电荷全部击中首个目标。', color:'#c4a4fa', damage:14, interval:.194 },
}
export function asElement(v:unknown):ElementId { return v==='rime'||v==='arc'?v:'cinder' }
export type Damage = (enemy:Entity, amount:number) => void
export type Signal = (cue:FieldCue, at:V, size:number, to?:V) => void
const gap=(a:V,b:V)=>Math.hypot(a.x-b.x,a.z-b.z)
export function onPrimary(s:State, e:Entity, damage:Damage, signal:Signal) {
  if(s.element==='cinder') {
    if(++e.heat<3)return
    e.heat=0; s.mastery.procs++; signal('ignition',e,2.8)
    for(const other of s.enemies)if(other.hp>0 && gap(e,other)<=2.8+other.radius)damage(other,other===e?18:33)
  }else if(s.element==='rime') {
    if(e.hp>0)e.chill=2.4
  }else if(s.arcReady>0) {
    s.arcReady=0; s.mastery.procs++
    const used=new Set<number>([e.id]); let from=e
    for(let jump=0;jump<2;jump++) {
      let next:Entity|undefined, best=5.6
      for(const candidate of s.enemies) {
        const d=gap(from,candidate)
        if(candidate.hp>0&&!used.has(candidate.id)&&d<=best&&(!next||d<best||candidate.id<next.id)){best=d;next=candidate}
      }
      if(!next){if(!jump){signal('chain',e,1.4);damage(e,21)}break}
      signal('chain',from,1,next); used.add(next.id); damage(next,jump===0?32:23); from=next
    }
  }
}
export function shatter(s:State,e:Entity,damage:Damage,signal:Signal) {
  if(s.element!=='rime'||e.chill<=0||e.hp<=0)return
  e.chill=0; s.mastery.procs++;signal('shatter',e,1.7);damage(e,42)
}
export const chillSpeed=(e:Entity)=>e.chill>0?(e.kind==='stag'?.82:.55):1
