import { expect, test } from 'bun:test'
import { paintArt, type ArtBrush } from './artMotion'
import { combatCue } from './sound'
import { ARTS, ART_TAIL, ARC_BEAT } from './skills'
import { createRun, step } from './sim'
import { blankInput, type ArtCast, type ElementId, type Effect } from './types'

const kits = ['cinder','rime','arc'] as const
function picture(cast:ArtCast,motion:boolean){
  const marks:(number|string)[][]=[]
  const brush:ArtBrush={shard:(...p)=>marks.push(['shard',...p]),ring:(...p)=>marks.push(['ring',...p.filter(v=>v!==undefined)]),glow:(...p)=>marks.push(['glow',...p])}
  paintArt(brush,cast,motion);return marks
}
function cast(kit:ElementId):ArtCast {
  return {element:kit,origin:{x:0,z:2},angle:.78,age:0,strokes:Array.from({length:kit==='arc'?3:1},(_,i)=>({at:{x:2+i*2,z:1},due:ARTS[kit].wind+ARC_BEAT*i,done:false}))}
}
test('each art paints a distinct, bounded and read-only windup/impact in both motion modes',()=>{
  const silhouettes=new Set<string>()
  for(const k of kits){const c=cast(k);let first=''
    for(const motion of [true,false])for(const age of [0,.12,c.strokes[0].due+.02,c.strokes.at(-1)!.due+ART_TAIL-.09]){
      c.age=age;for(const p of c.strokes)p.done=age>=p.due
      const before=JSON.stringify(c),pic=picture(c,motion)
      expect(JSON.stringify(c)).toBe(before);expect(pic.length).toBeLessThan(100)
      expect(pic.flat().every(v=>typeof v!=='number'||Number.isFinite(v))).toBe(true)
      if(age===.12&&motion){expect(pic.length).toBeGreaterThan(2);first=JSON.stringify(pic);silhouettes.add(first)}
      if(age===c.strokes[0].due+.02&&motion){expect(pic.length).toBeGreaterThan(2);expect(JSON.stringify(pic)).not.toBe(first)}
    }
  }
  expect(silhouettes.size).toBe(3)
})
test('a lost relay target paints no impact or phantom connection',()=>{
  const c=cast('arc');c.strokes=c.strokes.slice(0,1);c.age=.29;c.strokes[0].done=true;c.strokes[0].missed=true
  expect(picture(c,true)).toHaveLength(0)
})
test('contact reports arrow travel, counterbolt weight and quiet chip independently of damage and aim',()=>{
  const s=createRun('hunt',82),e=s.enemies[0];s.enemies=[e];Object.assign(e,{hp:500,maxHp:500,x:0,z:0,stun:60});s.player.x=6
  function shoot(charged:boolean){s.shots.push({id:++s.serial,hostile:false,x:-.2,z:0,vx:12,vz:0,damage:21,ttl:1,radius:.14,pierce:0,touched:[],primary:true,charged});step(s,blankInput(),1/60);return s.fx.filter(f=>f.kind==='hit').at(-1)!}
  const light=shoot(false);expect(light.contact).toEqual({target:e.id,angle:Math.PI/2,tone:'light'});expect(combatCue(light,s.element)).toBe('hit')
  const heavy=shoot(true);expect(combatCue(heavy,s.element)).toBe('thump');e.elite=true;e.guardAngle=-Math.PI/2
  const chip=shoot(false);expect(chip.contact?.tone).toBe('guard');expect(combatCue(chip,s.element)).toBeNull();expect(chip.value).toBe(4)
  const fx=s.fx.find(f=>f.cue==='parry')!;expect(combatCue(fx,s.element)).toBe('parry')
  const sounds=new Set(kits.flatMap(k=>(['invoke','impact'] as const).map(kind=>combatCue({...fx,kind,cue:undefined} as Effect,k))))
  expect(sounds.size).toBe(6)
})
