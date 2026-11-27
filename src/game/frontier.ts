import { regionalStats } from './enemyStats'
import type { Entity, V } from './types'

export const BROODS = {
  moth: { faction:'棘羽群', name:'棘铃蛾', tell:'贴身进空心，或退到环外', inner:2.3, radius:5.1, wind:1.08, rest:3.3 },
  weaver: { faction:'星织会', name:'织星司', tell:'斜走出十字，或震荡打断', radius:.56, arm:4.7, wind:1.12, rest:3.45 },
} as const

export function inCross(at:V, p:V, dx:number, dz:number, half:number, width:number, pad=0) {
  const x=p.x-at.x,z=p.z-at.z,along=Math.abs(x*dx+z*dz),across=Math.abs(x*dz-z*dx)
  return Math.min(along,across)<=width+pad && Math.max(along,across)<=half+pad
}

export function frontierCast(e:Entity,p:V,d:number,stage:number) {
  if(e.kind==='moth'&&d<=BROODS.moth.radius){
    const c=BROODS.moth
    return {x:e.x,z:e.z,shape:'ring' as const,pattern:'pollen' as const,inner:c.inner,radius:c.radius,length:0,wind:c.wind,damage:regionalStats(e.kind,stage).damage,angle:0}
  }
  if(e.kind==='weaver'&&d<=12){
    const c=BROODS.weaver
    return {x:p.x,z:p.z,shape:'cross' as const,pattern:'lattice' as const,inner:undefined,radius:c.radius,length:c.arm*2,wind:c.wind,damage:regionalStats(e.kind,stage).damage,angle:0}
  }
}
