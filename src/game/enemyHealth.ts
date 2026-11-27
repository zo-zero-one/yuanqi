import type { Foe, Mode } from './types'

const hp: Record<Foe,number> = { raven:960,skate:68,cantor:84,matron:580,orrery:640,hound: 58, hex: 72, brute: 145, stag: 1150, moth: 61, weaver: 82 }

export function enemyHealth(kind:Foe,stage:number,mode:Mode) {
  return Math.round(hp[kind]*(mode==='nightmare'?1.32:1)*(stage===1?1.1:1))
}
