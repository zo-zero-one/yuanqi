import {expect,test} from 'bun:test'
import {mirrorShape,mirrorBudget,paintPost,paintBreak,type MirrorShape,type MirrorBrush} from './mirrorArt'
import {MIRROR,postFor} from './mirrors'
import type {Effect} from './types'
import {combatCue} from './sound'
function brush(){const stamps:Parameters<MirrorBrush['stamp']>[]=[], rings:Parameters<MirrorBrush['ring']>[]=[],glows:Parameters<MirrorBrush['glow']>[]=[];const b:MirrorBrush={stamp:(...a)=>stamps.push(a),ring:(...a)=>rings.push(a),glow:(...a)=>glows.push(a)};return {b,stamps,rings,glows}}
test('mirror meshes have depth and distinct closed / broken profiles; base and alert use rule radii',()=>{
  const heights:number[]=[];for(const k of Object.keys(mirrorBudget) as MirrorShape[]){const g=mirrorShape(k);g.computeBoundingBox();const box=g.boundingBox!;heights.push(box.max.y);expect(box.max.z-box.min.z).toBeGreaterThan(.1);expect(g.attributes.position.count).toBe(g.attributes.color.count);expect(g.attributes.position.array.every(Number.isFinite)).toBe(true);g.dispose()}expect(heights[0]-heights[1]).toBeGreaterThan(.9)
  const p=postFor(1,27);for(const guarding of [true,false])for(const cause of [null,'press','nova'] as const){p.broken=cause;const t=brush();paintPost(t.b,p,p,guarding);expect(t.stamps[0][0]).toBe(cause?'brokenArch':'lookingGlass');expect(t.rings.map(r=>r[2])).toEqual(guarding&&!cause?[MIRROR.radius,MIRROR.alert]:[MIRROR.radius])}
})
test('inward collapse versus directed plates, unique audio and zero flying geometry in reduced motion',()=>{
  for(const cue of ['collapse','refract','offAxis'] as const){const f:Effect=Object.freeze({id:19,kind:'blast',x:3,z:4,age:.22,life:.58,angle:Math.PI/2,size:.7,mirrorCue:cue});expect(combatCue(f,'cinder')).toBe(cue);const t=brush();paintBreak(t.b,f,true);const chips=t.stamps.filter(p=>p[0]==='silverShard');expect(chips.length).toBe(cue==='collapse'?7:cue==='refract'?11:0);if(cue==='refract')expect(chips.reduce((sum,m)=>sum+m[1]-f.x,0)).toBeGreaterThan(2);expect(t.stamps.every(m=>m.slice(1,10).every(n=>typeof n==='number'&&Number.isFinite(n)))).toBe(true);const still=brush();paintBreak(still.b,f,false);expect(still.stamps).toHaveLength(0);const done=brush();paintBreak(done.b,{...f,age:f.life},true);expect(done.stamps).toHaveLength(0)}
})
