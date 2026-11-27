import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import * as now from '../src/game/sim'
import { blankInput } from '../src/game/types'
import type { State } from '../src/game/types'

const ferry=process.argv.includes('--ferry'), antler=ferry||process.argv.includes('--antler'), cart=antler||process.argv.includes('--cart'), kiln=cart||process.argv.includes('--kiln'), plume=process.argv.includes('--plume'), base=ferry?'f19c6e5':antler?'a66a6d0':cart?'5aa7153':kiln?'5e06864':plume?'b475f87':'f9b2c10', root=join(import.meta.dir,'..'), tmp=mkdtempSync(join(tmpdir(),'yuanqi-mirror-'))
function git(args:string[]){const r=Bun.spawnSync(['git',...args],{cwd:root});if(!r.success)throw Error(r.stderr.toString());return r.stdout}
try {
  const dir=join(tmp,'src/game');mkdirSync(dir,{recursive:true})
  for(const path of git(['ls-tree','-r','--name-only',base,'src/game']).toString().trim().split('\n').filter(p=>p.endsWith('.ts')&&!p.endsWith('.test.ts')))writeFileSync(join(tmp,path),git(['show',`${base}:${path}`]))
  const old=await import(pathToFileURL(join(dir,'sim.ts')).href) as typeof now;let ticks=0,wins=0,runs=0,openers=0,roosts=0
  for(const route of ['classic','nest','vault'] as const)for(const order of (((kiln||plume)&&route==='vault'||antler&&route==='nest')?[false,true]:[false]))for(const mode of ['hunt','nightmare'] as const)for(const frame of ['bow','wheel'] as const)for(const element of ['cinder','rime','arc'] as const)for(const bowQ of kiln&&frame==='bow'?(['starRain','reversePlume'] as const):(['starRain'] as const)){
    for (const wheelQ of cart && frame==='wheel' ? ['recall','moonKiln'] as const : ['recall'] as const) {
      const run=(module:typeof now)=>module.createRun(mode,102,element,frame,'unseen','unseen',undefined,bowQ,wheelQ)
      const a=run(old),b=run(now);let checks=0,paired=false
      function compare(n:number) {
        // The post-hunt recap adds per-item observations. Compare every gameplay field with the old run.
        const { uses, ...kit } = b.kit
        const { previouslyWorn: oldBell, ...bell } = b.bell
        const { previouslyWorn: oldShuttle, ...shuttle } = b.shuttle
        const comparable = { ...b, kit, bell, shuttle }
        const { bowSkill, ...prior } = comparable
        const { mirror, mirrorOrder, aidKills, ...unchanged } = prior
        const equal = ferry ? isDeepStrictEqual(a,b) : kiln ? isDeepStrictEqual(a, comparable) : bowSkill === 'starRain' && (plume
          ? isDeepStrictEqual(a, prior) : mirror === null && !mirrorOrder && aidKills === 0 && isDeepStrictEqual(a, unchanged))
        if (!equal) throw Error(`Diverged: ${route}/${mode}/${frame}/${element}/${bowQ} tick ${n}`)
        checks++
      }
      compare(0)
      for(let n=1;n<=18000;n++){
        if(b.phase==='won'||b.phase==='lost')break
        // The nightmare shrine now has a different first wave. Its approach still matches.
        if(a.phase==='reward' && a.stage===0 && route==='classic' && mode==='nightmare')break
        if(b.phase==='reward'){
          const k=b.choices.find(k=>['twin','flint','thread'].includes(k))??b.choices[0]
          if(!paired)old.chooseRelic(a,k,route,order&&route==='vault',order&&route==='nest')
          now.chooseRelic(b,k,route,order&&route==='vault',order&&route==='nest')
          if(!paired)compare(n)
          continue
        }
        const p=b.player,x=Math.sin(b.elapsed*.65)*6.6-p.x,z=Math.cos(b.elapsed*.65)*6.6-p.z,d=Math.hypot(x,z)||1
        const input={...blankInput(),mx:x/d,mz:z/d,fire:n%78<64,released:n%78===64,pressed:n%78===0,nova:b.enemies.some(e=>Math.hypot(e.x-p.x,e.z-p.z)<4.1),skill:n%49===0,dash:b.warnings.some(w=>w.time<.13&&now.inside(w,p,.2))}
        if(!paired)old.step(a,input,1/60)
        now.step(b,input,1/60)
        if(paired)continue
        // Compare up to the first held dive or actual paired cast, then finish the new expedition.
        if(mode==='nightmare' && route==='nest' && b.stage===1 && b.wave===3){
          const heldDive=b.enemies.some(e=>e.kind==='matron' && e.hp<e.maxHp*.52 && e.turn%2===1 && e.cooldown<=1.05) &&
            a.warnings.some(w=>w.pattern==='swoop' && w.total-w.time<=1/60+1e-9 &&
              !b.warnings.some(v=>v.owner===w.owner && v.pattern==='swoop'))
          // A shot can kill the diving guard later in this same simulation step.
          const pairedCast=b.warnings.some(r=>r.roost && r.pattern==='wingbeat' &&
            a.warnings.some(w=>w.owner===r.owner && w.pattern===r.pattern && w.time===r.time))
          if(heldDive || pairedCast){paired=true;continue}
        }
        compare(n);ticks++
      }
      if(paired){
        if(b.phase!=='won')throw Error(`Roost expedition failed: ${frame}/${element}/${bowQ}/${wheelQ}`)
        roosts++;continue
      }
      if(a.phase==='reward' && a.stage===0 && route==='classic' && mode==='nightmare'){openers++;continue}
      if(!(['won','lost'] as State['phase'][]).includes(a.phase))throw Error('run did not finish');if(a.phase==='won')wins++;runs++;console.log(`${route}${order?'(order)':''}/${mode}/${frame}/${element}${kiln&&frame==='bow'?'/'+bowQ:''}: ${a.phase}, ${checks} snapshots`)
    }
  }
  console.log(`PASS ${runs} full runs + ${openers} nightmare shrine approaches + ${roosts} roost approaches (all continued to victory); ${ticks} identical simulation steps; ${wins} victories; baseline ${base}`)
}finally{rmSync(tmp,{recursive:true,force:true})}
