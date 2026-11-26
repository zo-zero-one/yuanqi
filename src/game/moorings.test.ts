import { expect, test } from 'bun:test'
import { mooringPosts, moveRaven, RAVEN, SNAG_RECOVERY } from './ferry'
import { chooseRelic, createRun } from './sim'
import type { SpoilId } from './spoils'

function finale(owned: SpoilId[], ferry: boolean, order: boolean) {
  const s = createRun('hunt', 54)
  s.kit.owned = owned
  s.stage = 1
  s.phase = 'reward'
  s.choices = ['root']
  chooseRelic(s, 'root', 'classic', false, false, ferry, order)
  return s
}

test('only a rematch at the ferry can commit an accepted mooring order', () => {
  expect(finale(['antler'], true, true).moorings).toBeUndefined()
  expect(finale(['antler','whistle'], false, true).moorings).toBeUndefined()
  const ordinary = finale(['antler','whistle'], true, false)
  expect(ordinary.moorings).toBeUndefined()
  expect(ordinary.landmark).toBeNull()
  expect(finale(['antler','whistle'], true, true).moorings).toEqual(mooringPosts())
})

test('only the flown part breaks a post, once, and the announced landing stays fixed', () => {
  const s = finale(['antler','whistle'], true, true)
  const bird = s.enemies[0]
  const [post, other] = s.moorings!
  const from = {x:post.x, z:post.z-6}, to = {x:post.x, z:post.z+1}
  Object.assign(bird,from)
  s.raven = { phase:'fly', left:RAVEN.flight, from, to, double:true, second:false, touched:false }
  const fly = (n:number) => {
    for (let i=0;i<n;i++) moveRaven(s,bird,s.player,1/60,()=>{},()=>{})
  }
  fly(14)
  expect(post.broken).toBe(false)
  fly(16)
  expect(post.broken).toBe(true)
  expect(other.broken).toBe(false)
  expect(s.raven).toMatchObject({phase:'perch',left:SNAG_RECOVERY,to})
  expect(bird.x).toBe(to.x)
  expect(bird.z).toBeCloseTo(to.z,10)
  Object.assign(bird,from)
  s.raven = { phase:'fly', left:RAVEN.flight, from, to, double:false, second:false, touched:false }
  fly(30)
  expect(s.raven.left).toBe(RAVEN.recover)
  expect(s.fx.filter(f=>f.ferryCue==='postBreak')).toHaveLength(1)
})
