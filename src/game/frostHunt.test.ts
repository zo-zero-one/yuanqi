import { expect, test } from 'bun:test'
import { chooseRelic, createRun, inside, step } from './sim'
import { frostRays, liveShade, shadeFoothold } from './frostHunt'
import { blankInput, FIXED_STEP, LIMIT, type ElementId, type Entity, type Mode, type State } from './types'

const idle=blankInput()
function tick(s:State,n:number) { for(let i=0;i<n;i++)step(s,idle,FIXED_STEP) }
function court(mode:Mode='hunt',element:ElementId='arc') {
  const s=createRun(mode,102,element)
  for(const relic of ['flint','root']) {
    s.phase='reward';s.choices=[relic];chooseRelic(s,relic)
  }
  const stag=s.enemies[0]
  Object.assign(stag,{x:0,z:-4,stun:0})
  return {s,stag}
}
function volley(s:State,stag:Entity) {
  Object.assign(stag,{turn:2,stun:0,wind:0,cooldown:0})
  tick(s,1)
}
function secondHalf(mode:Mode='hunt',element:ElementId='arc') {
  const {s,stag}=court(mode,element)
  stag.hp=stag.maxHp/2
  volley(s,stag)
  return {s,stag,shade:liveShade(s)!}
}
function shootAt(s:State,e:Entity) {
  step(s,{...idle,aim:e,fire:true},FIXED_STEP)
  tick(s,19)
}

for(const mode of ['hunt','nightmare'] as const) {
  test(mode+' locks the front volley at cast time, then summons once at half health',()=>{
    const {s,stag}=court(mode)
    stag.hp=stag.maxHp/2+1
    volley(s,stag)
    expect(s.frostShadeId).toBeUndefined()
    stag.hp-=1
    tick(s,60)
    expect(s.shots.filter(b=>b.frostVolley==='crown')).toHaveLength(5)
    expect(liveShade(s)).toBeUndefined()
    // The next charge and slam still cannot summon.
    for(const turn of [0,1]){
      Object.assign(stag,{turn,wind:0,cooldown:0})
      tick(s,1);s.warnings=[]
      expect(liveShade(s)).toBeUndefined()
    }
    volley(s,stag)
    const shade=liveShade(s)!
    expect(shade.hp).toBe(mode==='hunt'?130:172)
    expect(s.warnings.map(w=>w.frostVolley)).toEqual(['crown','shade'])
    const side=s.warnings[1],rays=frostRays(side,'shade')
    const locked={x:side.x,z:side.z}
    Object.assign(s.player,{x:9,z:9,invul:10})
    tick(s,Math.ceil(side.total/FIXED_STEP))
    const arrows=s.shots.filter(b=>b.frostVolley==='shade')
    expect(arrows).toHaveLength(4)
    arrows.forEach((b,i)=>{
      expect(b.vx).toBeCloseTo(6.7*rays[i].dx)
      expect(b.vz).toBeCloseTo(6.7*rays[i].dz)
    })
    expect([shade.x,shade.z]).toEqual([locked.x,locked.z])
    volley(s,stag)
    expect(s.enemies.filter(e=>e.kind==='frostShade')).toEqual([shade])
  })

  test(mode+' side arrows connect after launch and leave a real gap between the marked lanes',()=>{
    for(const onRay of [true,false]) {
      const {s,stag}=secondHalf(mode)
      // Isolate the side fan without changing its aim or damage.
      s.warnings=s.warnings.filter(w=>w.frostVolley==='shade');stag.stun=10
      const w=s.warnings[0],ray=frostRays(w,'shade')[2]
      const target=onRay?{x:ray.x+ray.dx*10,z:ray.z+ray.dz*10}:{x:w.x+w.dx*10,z:w.z+w.dz*10}
      expect(inside(w,target,.38)).toBe(onRay)
      Object.assign(s.player,{...target,invul:0})
      const hp=s.player.hp
      tick(s,Math.ceil(w.total/FIXED_STEP))
      expect(s.player.hp).toBe(hp)
      tick(s,105)
      expect(hp-s.player.hp).toBe(onRay?(mode==='hunt'?14:20):0)
    }
  })
}

test('destroying the shade during windup removes only its shots-to-come, and later volleys stay frontal',()=>{
  const {s,stag,shade}=secondHalf()
  shade.hp=1
  shootAt(s,shade)
  expect(s.warnings.map(w=>w.frostVolley)).toEqual(['crown'])
  expect([s.kills,s.stageKills,s.drops.length]).toEqual([0,0,0])
  tick(s,68)
  expect(s.shots.some(b=>b.frostVolley==='shade')).toBe(false)
  volley(s,stag)
  expect(liveShade(s)).toBeUndefined()
  expect(s.warnings.map(w=>w.frostVolley)).toEqual(['crown'])
})

test('cutting one caster leaves the other windup intact; a surviving shade can fire on the next volley',()=>{
  for(const interrupt of ['shade','stag'] as const){
    const {s,stag,shade}=secondHalf()
    const target=interrupt==='shade'?shade:stag,other=target===shade?stag:shade
    Object.assign(s.player,{x:target.x+(target.x-other.x)*.22,z:target.z+(target.z-other.z)*.22})
    step(s,{...idle,nova:true},FIXED_STEP)
    expect(s.warnings.map(w=>w.owner)).toEqual([interrupt==='shade'?stag.id:shade.id])
    tick(s,88)
    expect(s.shots.some(b=>b.frostVolley===(interrupt==='shade'?'shade':'crown'))).toBe(false)
    volley(s,stag)
    expect(s.warnings.map(w=>w.frostVolley)).toEqual(['crown','shade'])
  }
})

test('the two targets can be linked; damage to the shade can finish the stag and wins without a second kill',()=>{
  const {s,stag,shade}=secondHalf()
  s.mistGear={id:'twinBell'};s.relics.push('twinBell')
  shootAt(s,stag);shootAt(s,shade)
  expect(s.mistGear).toMatchObject({first:stag.id,second:shade.id})
  const before=stag.hp
  shootAt(s,shade)
  expect(before-stag.hp).toBeCloseTo(16.8*.35)
  stag.hp=5
  shootAt(s,shade);tick(s,40)
  expect(s.phase).toBe('won')
  expect([s.kills,s.stageKills,s.embers,s.enemies.length,s.shots.length]).toEqual([1,1,1,0,0])
})

test('finishing the stag with an active shade and an incoming arrow settles just the boss reward',()=>{
  const {s,stag,shade}=secondHalf()
  s.mistGear={id:'rendNail'};s.relics.push('rendNail')
  Object.assign(stag,{hp:50,nails:3})
  Object.assign(s.player,{x:0,z:-1,invul:0})
  s.player.hp=1
  step(s,{...idle,skill:true},FIXED_STEP)
  // The first star strikes on the next step. An already flying arrow would hit that same step.
  while(s.technique.stars[0].time>FIXED_STEP+1e-8)tick(s,1)
  s.shots.push({id:++s.serial,hostile:true,frostVolley:'shade',x:0,z:-1,vx:0,vz:6.7,
    ttl:1,damage:14,radius:.23,pierce:0,touched:[]})
  tick(s,1)
  expect(s.player.hp).toBe(1);expect(liveShade(s)).toBeUndefined()
  expect(s.warnings).toHaveLength(0);expect(shade.hp).toBe(0)
  tick(s,40)
  expect(s.phase).toBe('won');expect(s.embers).toBe(1)
})

test('the shade spawns within the court with a distinct position even along walls and corners',()=>{
  for(const x of [-LIMIT,0,LIMIT])for(const z of [-LIMIT,0,LIMIT])for(let i=0;i<8;i++){
    const p=shadeFoothold({x,z},i*Math.PI/4)
    expect(Math.max(Math.abs(p.x),Math.abs(p.z))).toBeLessThan(LIMIT)
    expect(Math.hypot(p.x-x,p.z-z)).toBeGreaterThan(2.5)
  }
})

for(const mode of ['hunt','nightmare'] as const) {
  test(mode+' full-health shade: fire bow links the stag and brings down the flank in five or six ordinary shots',()=>{
    const {s,stag,shade}=secondHalf(mode,'cinder')
    s.mistGear={id:'twinBell'};s.relics.push('twinBell')
    shootAt(s,stag)
    const before=stag.hp
    let fired=0
    while(shade.hp>0 && fired<8){shootAt(s,shade);fired++}
    expect(fired).toBe(mode==='hunt'?5:6)
    expect(shade.hp).toBe(0)
    expect(before-stag.hp).toBeCloseTo((shade.maxHp-25.2)*.35)
    expect(s.phase).toBe('fight')
    expect(s.stageKills).toBe(0)
  })
}

test('side arrows already in flight survive a shade kill, but a direct boss kill clears them even midway through collision checks',()=>{
  const {s,stag,shade}=secondHalf()
  Object.assign(s.player,{x:9,z:8,invul:10})
  tick(s,82)
  expect(s.shots.filter(sh=>sh.frostVolley==='shade')).toHaveLength(4)
  Object.assign(s.player,{x:shade.x,z:shade.z+2})
  shade.hp=1;shootAt(s,shade)
  expect(shade.hp).toBe(0)
  expect(s.shots.some(sh=>sh.frostVolley==='shade')).toBe(true)
  const incoming=s.shots.find(sh=>sh.frostVolley==='shade')!
  Object.assign(incoming,{x:s.player.x,z:s.player.z})
  s.player.invul=0;s.player.hp=1
  stag.hp=1
  s.shots.unshift({id:++s.serial,x:stag.x,z:stag.z,vx:1,vz:0,ttl:1,hostile:false,
    radius:.1,damage:1,pierce:0,touched:[],primary:true})
  tick(s,1)
  expect(s.player.hp).toBe(1)
  expect(s.shots.some(sh=>sh.hostile)).toBe(false)
  tick(s,40);expect(s.phase).toBe('won')
})
