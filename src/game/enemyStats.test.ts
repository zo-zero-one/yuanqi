import { expect, test } from 'bun:test'
import { chooseRelic, createRun, step } from './sim'
import { blankInput, FIXED_STEP, type Mode } from './types'

type Opponent = 'mistWolf' | 'wolf' | 'weaver' | 'brute' | 'guard'
function encounter(foe:Opponent,mode:Mode,threaded=false) {
  const s=createRun(mode,21)
  if (foe!=='mistWolf') {
    const relic=threaded?'thread':'flint'
    s.phase='reward';s.choices=[relic]
    chooseRelic(s,relic,foe==='brute'?'vault':'classic')
  }
  const kind=foe==='mistWolf'||foe==='wolf'?'hound':foe==='guard'?'brute':foe
  const enemy=s.enemies.find(e=>e.kind===kind && e.elite===(foe==='guard'))!
  s.enemies=[enemy];s.warnings=[];delete s.escort
  Object.assign(enemy,{x:0,z:0,cooldown:0,stun:0,wind:0})
  Object.assign(s.player,{x:0,z:2,invul:0})
  return {s,enemy}
}

const opponents:Opponent[]=['mistWolf','wolf','weaver','brute','guard']
for (const mode of ['hunt','nightmare'] as const) {
  test(mode+': region and shield identity set actual spawn health, ordinary fire-bow kills and unmitigated hits',()=>{
    const nightmare=mode==='nightmare'
    const health=nightmare?[77,95,132,211,253]:[58,72,100,160,192]
    const arrows=nightmare?[3,4,5,8,9]:[3,3,4,6,7]
    const damage=nightmare?[19,22,29,38,44]:[13,15,20,26,30]
    for (const [i,foe] of opponents.entries()) {
      const {s,enemy}=encounter(foe,mode)
      expect([enemy.hp,enemy.maxHp]).toEqual([health[i],health[i]])
      // Isolate ordinary primary hits on the unshielded side. Holding fire adds no combo finisher.
      enemy.stun=100;enemy.guardAngle=Math.PI
      let fired=0
      for (let n=0;n<360 && enemy.hp>0;n++) {
        step(s,{...blankInput(),fire:true,aim:enemy},FIXED_STEP)
        if (s.fx.some(f=>f.kind==='muzzle' && f.age===0)) fired++
      }
      expect(enemy.hp).toBe(0)
      expect(fired).toBe(arrows[i])

      const duel=encounter(foe,mode).s
      const initial=duel.player.hp
      for (let n=0;n<200 && duel.player.hp===initial;n++) step(duel,blankInput(),FIXED_STEP)
      expect(initial-duel.player.hp).toBe(damage[i])
    }
  })
}

test('piercing core crosses the nightmare shrine wolf threshold on the third ordinary arrow',()=>{
  const {s,enemy}=encounter('wolf','nightmare',true)
  enemy.stun=100
  for (let i=0;i<3;i++) {
    step(s,{...blankInput(),fire:true,aim:enemy},FIXED_STEP)
    for(let n=0;n<20;n++)step(s,blankInput(),FIXED_STEP)
    if(i<2)expect(enemy.hp).toBeCloseTo(95-(i+1)*28.875)
  }
  expect(enemy.hp).toBe(0)
  expect(s.mastery.procs).toBe(1)
})
