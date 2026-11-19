import { expect, test } from 'bun:test'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { paintShuttleCue, paintShuttleField, paintWornShuttle, shuttleBatches, shuttleShape, type ShuttleBrush, type ShuttleShape } from './shuttleArt'
import { createRun, step } from './sim'
import { combatCue } from './sound'
import { blankInput, type Effect, type V } from './types'

const A=Object.freeze({x:-5,z:-1.75}), B=Object.freeze({x:3,z:4.25}), ids=Object.keys(shuttleBatches) as ShuttleShape[]
const mix=(a:V,b:V,t:number)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
const cues=['shuttleDrop','shuttleFind','starPin','starLink','starCross'] as const
const bare={worn:true,floor:null,anchor:null,line:null}
function event(shuttleCue:typeof cues[number],age:number,at=.28,a:V=A,b:V=B):Effect{
  return Object.freeze({kind:'blast',id:81,age,life:.62,size:.85,shuttleCue,...mix(a,b,at),...(shuttleCue==='starCross'?{threadA:a,threadB:b,angle:Math.atan2(b.x-a.x,b.z-a.z)}:{})})
}
function capture(draw:(b:ShuttleBrush)=>void){
  const stamps:Parameters<ShuttleBrush['stamp']>[]=[],glows:Parameters<ShuttleBrush['glow']>[]=[]
  draw({stamp:(...p)=>stamps.push(p),glow:(...p)=>glows.push(p)});return {stamps,glows}
}
const field=(s:Parameters<typeof paintShuttleField>[1],motion=true)=>capture(b=>paintShuttleField(b,s,motion))
const fx=(f:Effect,motion=true)=>capture(b=>paintShuttleCue(b,f,motion))
const pose=(m:ReturnType<typeof capture>)=>[...m.stamps,...m.glows].map(v=>v.slice(0,-1))
const noMarks={stamps:[],glows:[]}

test('miniature is an open marquise around a separate spindle, with finite colored instanced geometry',()=>{
  for(const id of ids){const g=shuttleShape(id),mat=new MeshBasicMaterial({side:DoubleSide})
    try{
      const p=g.getAttribute('position');expect(p.count%3).toBe(0);expect(p.count).toBeGreaterThan(3);expect(p.count).toBeLessThan(2100)
      for(const k of ['color','normal','position']){const attr=g.getAttribute(k);expect(attr.count).toBe(p.count);expect(Array.from(attr.array).every(Number.isFinite)).toBe(true)}
      if(id==='hull'){const mesh=new Mesh(g,mat),ray=new Raycaster(),at=(x:number)=>{ray.set(new Vector3(x,2,0),new Vector3(0,-1,0));return ray.intersectObject(mesh).length>0}
        expect([-.33,-.19,0,.19,.33].map(at)).toEqual([true,false,true,false,true])}
    }finally{g.dispose();mat.dispose()}
  }
  const floor=(age:number,m=true)=>field({...bare,worn:false,floor:Object.freeze({...A,age})},m)
  expect(floor(1).stamps[0][0]).toBe('hull');expect(floor(1)).not.toEqual(floor(2));expect(floor(0,false)).toEqual(floor(15000,false))
  const clasp=capture(b=>paintWornShuttle(b,2,.88,-1,.32));expect(clasp.stamps).toHaveLength(1);expect(clasp.glows).toHaveLength(0);expect(clasp.stamps[0].slice(0,4)).toEqual(['hull',2,.88,-1]);expect(clasp.stamps[0][6]).toBeLessThan(floor(0).stamps[0][6]/2)
})

test('idle line has exactly the locked ends, slim gauge and knots; low time fades without spatial motion',()=>{
  for(const [a,b] of [[A,B],[B,A],[{x:0,z:2},{x:0,z:3.4}],[{x:4,z:-3},{x:-6,z:-3}]]){
    const line=Object.freeze({a,b,left:6}),s=Object.freeze({...bare,line}),m=field(s),[rail]=m.stamps
    expect(rail[0]).toBe('filament');expect(rail[4]).toBeLessThan(.12);expect(rail[6]).toBeCloseTo(Math.hypot(b.x-a.x,b.z-a.z))
    for(const [dir,p] of [[-1,a],[1,b]] as const){expect(rail[1]+dir*Math.sin(rail[7])*rail[6]/2).toBeCloseTo(p.x,8);expect(rail[3]+dir*Math.cos(rail[7])*rail[6]/2).toBeCloseTo(p.z,8)}
    expect(m.stamps.filter(s=>s[0]==='pin').map(s=>[s[1],s[3]])).toEqual([[a.x,a.z],[b.x,b.z]]);expect(m.stamps.some(s=>s[0]==='knot')).toBe(true)
    expect(m.glows).toHaveLength(0);expect(m.stamps.length).toBeLessThanOrEqual(6);expect(m).toEqual(field(s,false));expect(pose(m)).toEqual(pose(field({...s,line:{...line,left:.1}})))
    expect(field({...s,worn:false})).toEqual(noMarks);expect(field({...s,line:{...line,left:0}})).toEqual(noMarks)
  }
  const anchor=field({...bare,anchor:{...A,left:7}});expect(anchor.stamps.filter(s=>s[0]==='pin')).toHaveLength(1);expect(anchor.stamps.every(s=>s[1]===A.x&&s[3]===A.z)).toBe(true);expect(field({...bare,anchor:{...A,left:0}})).toEqual(noMarks)
})

test('cross launch, broken wake and endpoint cadence follow the finite oblique chord, including end-cap and reversed hits',()=>{
  for(const [a,b] of [[A,B],[B,A]])for(const contact of [0,.27,.50,.81,1]){
    const start=mix(a,b,contact),dest=contact<=.5?b:a,dx=dest.x-start.x,dz=dest.z-start.z,len=Math.hypot(dx,dz);let before=-1e-5
    for(let frame=0;frame<=36;frame++){
      const age=frame/60,m=fx(event('starCross',age,contact,a,b)),h=m.stamps.find(s=>s[0]==='hull')!,ex=h[1]-start.x,ez=h[3]-start.z,d=(dx*ex+dz*ez)/len
      expect(Math.abs(dx*ez-dz*ex)).toBeLessThan(1e-7);expect(d).toBeGreaterThanOrEqual(before-1e-7);expect(d).toBeLessThanOrEqual(len+1e-7);before=d
      expect(Math.sin(h[7])).toBeCloseTo(dx/len,8);expect(Math.cos(h[7])).toBeCloseTo(dz/len,8)
      if(frame===0)expect(Math.hypot(ex,ez)).toBeLessThan(1e-8)
      if(frame===13){expect(d/len).toBeCloseTo(.5,2);const wakes=m.stamps.filter(s=>s[0]==='selvedge');expect(wakes).toHaveLength(6);expect(new Set(wakes.map(w=>w[10])).size).toBe(3)
        for(const w of wakes){const along=((w[1]-start.x)*dx+(w[3]-start.z)*dz)/len;expect(along).toBeLessThan(d);expect(along).toBeGreaterThanOrEqual(0);expect(d-along).toBeLessThan(3)}
      }
      if(frame===28){expect(d).toBeCloseTo(len,8);expect(m.stamps.some(s=>s[0]==='aster'&&Math.hypot(s[1]-dest.x,s[3]-dest.z)<1e-8)).toBe(true);expect(m.stamps.filter(s=>s[0]==='filament')).toHaveLength(3)}
    }
  }
})

test('all five cues are bounded, read-only and silent after expiry; reduced motion changes only opacity',()=>{
  for(const k of cues){
    const f=event(k,.04),early=fx(f,false),late=fx(event(k,.60),false);expect(pose(early)).toEqual(pose(late));expect(late.stamps.every(s=>s[11]<.12)).toBe(true)
    expect(combatCue({...f,frontierCue:'bloom',formCue:'release'},'arc')).toBe(k)
    for(const age of [0,.21,.45,.619])for(const motion of [true,false]){
      const f=event(k,age),saved=JSON.stringify(f),m=fx(f,motion);expect(m).toEqual(fx(f,motion));expect(JSON.stringify(f)).toBe(saved)
      expect(m.stamps.length).toBeGreaterThan(0);expect(m.stamps.length+m.glows.length).toBeLessThan(25)
      for(const mark of m.stamps){expect(mark.slice(1,10).every(Number.isFinite)).toBe(true);expect(mark.slice(4,7).every(v=>Number(v)>0)).toBe(true);expect(mark[11]).toBeGreaterThan(0);expect(mark[11]).toBeLessThanOrEqual(1)}
      for(const g of m.glows){expect(g[3]).toBeLessThanOrEqual(2.1);expect(g[5]).toBeGreaterThan(0);expect(g[5]).toBeLessThanOrEqual(1)}
    }
    for(const patch of [{age:.62},{age:2},{age:-1},{life:0},{kind:'hit' as const},{shuttleCue:undefined}])expect(fx({...f,...patch})).toEqual(noMarks)
  }
  const cross=event('starCross',.1);for(const patch of [{threadA:undefined},{threadB:undefined},{threadB:A}])expect(fx({...cross,...patch})).toEqual(noMarks)
  expect(combatCue({...cross,kind:'impact'},'rime')).toBe('impact-rime');expect(combatCue({...cross,shuttleCue:undefined},'arc')).toBe('blast')
})

test('fixed simulated seconds drive flight, pausing freezes it, removal leaves no afterimage or cached target',()=>{
  const s=createRun('hunt',17,'cinder','bow','stored','worn'),f={...event('starCross',0)};s.fx.push(f)
  for(let i=0;i<13;i++)step(s,blankInput(),1/60)
  const mid=fx(f),h=mid.stamps.find(s=>s[0]==='hull')!,expected=fx(event('starCross',13/60)).stamps.find(s=>s[0]==='hull')!
  expect(f.age).toBeCloseTo(13/60,8);expect(h[1]).toBeCloseTo(expected[1],9);expect(h[3]).toBeCloseTo(expected[3],9);s.phase='reward';Object.assign(s.player,{x:-9,z:8})
  for(let i=0;i<100;i++){step(s,blankInput(),1/60);expect(fx(f)).toEqual(mid)}
  s.phase='fight';for(let i=0;i<25;i++)step(s,blankInput(),1/60)
  expect(s.fx.includes(f)).toBe(false);expect(fx(f)).toEqual(noMarks);expect(field(s.shuttle)).toEqual(noMarks)
})

test.skipIf(process.env.YUANQI_SHUTTLE_WEBGL!=='1')('WebGL2: real batch limits, warning priority, reset, disposal, reduced motion and Web Audio voices',async()=>{
  const build=await Bun.build({entrypoints:['view','sound'].map(n=>new URL(`./${n}.ts`,import.meta.url).pathname),target:'browser',minify:true})
  expect(build.success).toBe(true)
  const modules=Object.fromEntries(await Promise.all(build.outputs.map(async o=>[o.path.split('/').pop()!,Buffer.from(await o.arrayBuffer()).toString('base64')])))
  const scene=createRun('hunt',23,'cinder','bow','stored','worn')
  const proc=Bun.spawn(['python','-c',`
import json,sys
from playwright.sync_api import sync_playwright
payload=json.load(sys.stdin)
with sync_playwright() as pw:
 browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
 page=browser.new_page(viewport={'width':720,'height':480});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 page.set_content('<canvas style="width:720px;height:480px"></canvas>'); result=page.evaluate(payload.pop('script'),payload)
 assert not errors,errors
 print(json.dumps(result));browser.close()
`],{stdin:new Blob([JSON.stringify({modules,scene,f:event('starCross',.21),script:`async ({modules,scene:s,f})=>{
    const lib=async name=>import('data:text/javascript;base64,'+modules[name+'.js']),{WorldView}=await lib('view'),{sound,unlockSound}=await lib('sound');
    const v=new WorldView(document.querySelector('canvas')),caps=Object.entries(v.shuttle).map(([id,b])=>[id,b.cap]),actualOrders=Object.values(v.shuttle).map(b=>b.mesh.renderOrder);
    s.warnings=[{shape:'disc',pattern:'slam',time:.2,total:.6,radius:1.5,dx:0,dz:1,x:f.x,z:f.z}];s.shuttle.line={a:f.threadA,b:f.threadB,left:4};s.fx=[f];
    const check=()=>Object.values(v.shuttle).every(b=>b.mesh.count<=b.cap&&b.mesh.visible===(b.mesh.count>0));const nodes=v.scene.children.length;
    v.draw(s,0);const active=v.shuttle.selvedge.mesh.count,priority=actualOrders.concat(v.glows.mesh.renderOrder).every(o=>o<v.danger.mesh.renderOrder)&&v.danger.mesh.count===1&&Object.values(v.shuttle).every(b=>!b.mesh.material.depthWrite);
    s.fx=Array.from({length:270},(_,i)=>({...f,id:i}));v.draw(s,0);const saturated=check()&&v.shuttle.selvedge.mesh.count===v.shuttle.selvedge.cap&&v.shuttle.pin.mesh.count===2;
    const count=v.scene.children.length;s.shuttle.line=null;s.shuttle.worn=false;s.fx=[];v.draw(s,0);const clean=check()&&Object.values(v.shuttle).every(b=>!b.mesh.visible&&b.mesh.count===0)&&v.scene.children.length===count&&count===nodes+1;
    v.preference={matches:true};s.fx=[f];v.draw(s,0);const still=()=>Array.from(v.shuttle.hull.mesh.instanceMatrix.array.slice(0,16));const p=still(),camera=v.camera.position.toArray();s.fx=[{...f,age:.58}];v.draw(s,0);const reduced=v.shuttle.selvedge.mesh.count===0&&JSON.stringify(p)===JSON.stringify(still())&&JSON.stringify(camera)===JSON.stringify(v.camera.position.toArray());
    const resources=v.renderer.info.memory;v.dispose();const disposed=resources.geometries===0;
    const freqs=[];const original=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(){const o=original.call(this);o.start=new Proxy(o.start,{apply(fn,t,args){freqs.push([o.type,o.frequency.value,args[0]]);return Reflect.apply(fn,t,args)}});return o};
    unlockSound();await new Promise(r=>setTimeout(r,70));const sounds=[];for(const k of ['shuttleDrop','shuttleFind','starPin','starLink','starCross']){freqs.length=0;sound(k);sounds.push(freqs.map(v=>[v[0],Math.round((v[2]-freqs[0][2])*1000)]))}
    return {active,priority,saturated,clean,reduced,disposed,caps,sounds}
  }`})]),stdout:'pipe',stderr:'pipe'})
  const [out,err,code]=await Promise.all([new Response(proc.stdout).text(),new Response(proc.stderr).text(),proc.exited]);if(code)throw Error(err.slice(-3500));const r=JSON.parse(out)
  expect(r.active).toBe(6);expect([r.priority,r.saturated,r.clean,r.reduced,r.disposed]).toEqual([true,true,true,true,true]);expect(Object.fromEntries(r.caps)).toEqual(Object.fromEntries(ids.map(k=>[k,shuttleBatches[k].cap])))
  expect(r.sounds.map((s:unknown[])=>s.length)).toEqual([3,4,2,3,5]);expect(new Set(r.sounds.map((s:unknown)=>JSON.stringify(s))).size).toBe(5)
},35000)
