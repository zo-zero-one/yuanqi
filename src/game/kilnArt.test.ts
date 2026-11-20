import { expect, test } from 'bun:test'
import { DoubleSide, Mesh, MeshBasicMaterial, Object3D, Raycaster, Vector3 } from 'three'
import { KILN as K } from './kiln'
import { kilnBudget, kilnShape, paintKiln, paintKilnCue, type KilnBrush, type KilnShape } from './kilnArt'
import { createRun, step } from './sim'
import { combatCue } from './sound'
import { blankInput, type Effect, type KilnCue } from './types'

const at={x:1.4,z:-2.8},keys=Object.keys(kilnBudget) as KilnShape[],cues=['kilnPlant','kilnBeat','kilnDraw','kilnClose','kilnStrike'] as const
const f=(kilnCue:KilnCue,u=.35):Effect=>({kind:'blast',id:14,kilnCue,...at,age:u*.5,life:.5,size:kilnCue==='kilnDraw'?.8:kilnCue==='kilnClose'?K.core:kilnCue==='kilnStrike'?.53:K.outer,to:{x:-2,z:4.4},inner:K.inner,value:1})
type Mark=Parameters<KilnBrush>
function capture(draw:(b:KilnBrush)=>void){const m:Mark[]=[];draw((...s)=>m.push(s));return m}
const paint=(e:Effect,m=true,beat=1)=>capture(b=>paintKilnCue(b,e,m,beat))
const held=(age:number,beats:number,seals:number,m=true)=>capture(b=>paintKiln(b,Object.freeze({...at,age,beats,seals}),m))
const pose=(m:Mark[])=>m.map(s=>s.slice(0,-1))
const by=(m:Mark[],id:KilnShape)=>m.filter(s=>s[0]===id)
function withVertices(check:(visit:(m:Mark[],cb:(x:number,y:number,z:number)=>void)=>void)=>void){
  const shapes=Object.fromEntries(keys.map(k=>[k,kilnShape(k)])) as Record<KilnShape,ReturnType<typeof kilnShape>>,v=new Vector3(),o=new Object3D()
  try{check((m,cb)=>{for(const [id,x,y,z,w,h,d,a,p,r] of m){o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(p,a,r,'YXZ');o.updateMatrix();const pos=shapes[id].getAttribute('position');for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(o.matrix);cb(v.x,v.y,v.z)}}})}finally{for(const g of Object.values(shapes))g.dispose()}
}

test('front-facing cast surfaces: open crucible, thick hinge petals, hollow hammered crescent with a sharp outer bevel',()=>{
  const front=new MeshBasicMaterial(),both=new MeshBasicMaterial({side:DoubleSide}),ray=new Raycaster()
  for(const id of keys){const g=kilnShape(id),p=g.getAttribute('position'),mesh=new Mesh(g,front)
    try{for(const name of ['position','normal','color']){const a=g.getAttribute(name);expect(a.count).toBe(p.count);expect(Array.from(a.array).every(Number.isFinite)).toBe(true)}
      expect(p.count).toBeLessThan(3600)
      const cuts=(x:number,z:number,reverse=false)=>{ray.set(new Vector3(x,reverse?-2:2,z),new Vector3(0,reverse?1:-1,0));return ray.intersectObject(mesh).map(h=>h.point.y)}
      if(id==='hearth'){expect(cuts(0,0)).toHaveLength(0);expect(cuts(.8,0).length).toBeGreaterThan(0)}
      if(id==='moon'||id==='jaw'){const z=id==='moon'?.81:.49;const top=Math.max(...cuts(.009,z)),bottom=Math.min(...cuts(.009,z,true));expect(top-bottom).toBeGreaterThan(.12)
        mesh.material=both;expect(Math.max(...cuts(.009,z))).toBeCloseTo(top,5);expect(Math.min(...cuts(.009,z))).toBeCloseTo(bottom,5)
        if(id==='moon'){expect(cuts(0,.30)).toHaveLength(0);expect(cuts(0,-.8)).toHaveLength(0);expect(Math.max(...cuts(.009,.993))).toBeLessThan(top/2)}
      }
    }finally{g.dispose()}
  }
  front.dispose();both.dispose()
})

test('three anchored jaws, stepped silver blades and two socketed amber seals; fixed reduced pose, actual beat and core footprints',()=>{
  const off=held(.28,0,0,false)
  expect(by(off,'jaw')).toHaveLength(3);expect(new Set(by(off,'moon').map(s=>s[2])).size).toBe(3)
  for(const seals of [0,1,2]){const stones=by(held(1.23,2,seals,false),'lens');expect(stones).toHaveLength(2);expect(stones.filter(s=>s[10]==='#ffffff')).toHaveLength(seals);expect(Math.abs(stones[0][1]-stones[1][1])).toBeGreaterThan(.75)}
  expect(off).toEqual(held(.52,0,0,false));expect(held(0,0,0)).not.toEqual(held(.28,0,0));expect(held(K.end,2,2)).toEqual([])
  expect(new Set(by(off,'tile').map(s=>s[4])).size).toBe(2);expect(new Set(by(held(1.23,2,2),'tile').map(s=>s[4]))).toEqual(new Set([K.core]))
  withVertices(visit=>{for(const motion of [true,false])for(const beat of [1,2])for(const u of [0,.46,.97]){
    const e={...f('kilnBeat',u),inner:1.3,size:3.2},m=paint(e,motion,beat);let min=Infinity,max=0
    visit(m,(x,_y,z)=>{const r=Math.hypot(x-e.x,z-e.z);min=Math.min(r,min);max=Math.max(r,max)})
    expect(min).toBeCloseTo(e.inner,2);expect(min).toBeGreaterThanOrEqual(e.inner-.001);expect(max).toBeCloseTo(e.size,4);expect(by(m,'clinker').length).toBeGreaterThan(0);expect(by(m,'splinter')).toHaveLength(0)
  }})
  expect(paint(f('kilnBeat'),false,1)).not.toEqual(paint(f('kilnBeat'),false,2))
})

test('every moving and reduced return stays within its recorded segment and seal width, even point-blank or reversed',()=>{
  withVertices(visit=>{for(const seals of [0,1,2])for(const [dx,dz] of [[0,0],[.16,.13],[0,6],[-5,2],[4,-6]])for(const motion of [true,false]){
    const len=Math.hypot(dx,dz),size=K.width+seals*K.perSeal,ux=dx/(len||1),uz=dz/(len||1);let prev=-Infinity
    for(const u of [0,.13,.45,.79,.99]){const e={...f('kilnDraw',u),to:Object.freeze({x:at.x+dx,z:at.z+dz}),value:seals,size},m=paint(Object.freeze(e),motion);let left=0,right=0,near=Infinity,far=0
      visit(m,(x,_y,z)=>{const ox=x-at.x,oz=z-at.z,side=ox*uz-oz*ux,along=ox*ux+oz*uz;left=Math.min(left,side);right=Math.max(right,len?side:Math.hypot(ox,oz));near=Math.min(near,along);far=Math.max(far,along)})
      expect(m.every(s=>s[0]==='moon')).toBe(true);expect(right).toBeCloseTo(size,5);if(len){expect(-left).toBeCloseTo(size,5);expect(near).toBeCloseTo(0,5);expect(far).toBeCloseTo(len,5);const blade=m.at(-1)!,t=(blade[1]-at.x)*ux+(blade[3]-at.z)*uz;expect(t).toBeGreaterThanOrEqual(prev);if(motion&&u>0&&u<.80)expect(t).toBeGreaterThan(prev);prev=t}
    }
  }})
  expect(paint({...f('kilnDraw'),to:undefined})).toEqual([])
})

test('closes inward about three fixed hinges; reduced finishes retain direction, expire and never manufacture strike fragments',()=>{
  const first=paint(f('kilnClose',0)),end=paint(f('kilnClose',.66)),jaws=by(first,'jaw')
  for(let i=0;i<3;i++){const p=jaws[i],q=by(end,'jaw')[i];expect(q.slice(1,8)).toEqual(p.slice(1,8));expect(q[8]-p[8]).toBeGreaterThan(1.8)}
  withVertices(visit=>{for(const m of [first,end,paint(f('kilnClose'),false)]){let far=0;visit(m,(x,_y,z)=>{far=Math.max(far,Math.hypot(x-at.x,z-at.z))});expect(far).toBeCloseTo(K.core,4)}})
  for(const k of cues){const e=Object.freeze(f(k));expect(combatCue(e,'rime')).toBe(k);expect(pose(paint(e,false))).toEqual(pose(paint({...e,age:.48},false)));expect(paint({...e,age:e.life})).toEqual([]);expect(paint({...e,kind:'hit'})).toEqual([])
    for(const motion of [true,false]){const m=paint(e,motion);expect(by(m,'splinter').length>0).toBe(k==='kilnStrike');if(k==='kilnStrike')expect(m.every(s=>Math.hypot(s[1]-e.x,s[3]-e.z)<=e.size)).toBe(true)}
  }
  expect(combatCue({...f('kilnStrike'),kind:'impact'},'arc')).toBe('impact-arc')
})

test('real grounded casts emit impact only for real targets; independent normal heavy hit keeps its ordinary feedback',()=>{
  for(const finish of ['kilnDraw','kilnClose'] as const)for(const miss of [true,false]){const s=createRun('hunt',32,'cinder','wheel','unseen','unseen',undefined,'starRain','moonKiln'),e=s.enemies[0];s.enemies=[e];Object.assign(s.player,{x:0,z:0});Object.assign(e,{x:3,z:0,hp:400,maxHp:400,stun:9});s.fx=[]
    const seen=new Map<number,Effect>();for(let j=0;j<132;j++){if(j===1&&miss)Object.assign(e,{x:-9,z:-9});step(s,{...blankInput(),skill:j===0||j===45&&finish==='kilnDraw'},1/60);for(const cue of s.fx)seen.set(cue.id,cue)}
    const events=[...seen.values()],sounds=events.map(v=>combatCue(v,s.element)).filter(Boolean),receipts=events.filter(v=>v.contact?.kiln),fragments=events.filter(v=>v.kilnCue==='kilnStrike')
    expect(sounds.filter(v=>v===finish)).toHaveLength(1);expect(fragments).toHaveLength(miss?0:1);expect(receipts.length).toBe(fragments.length);expect(sounds).not.toContain('thump');expect(sounds).not.toContain('hit');expect(sounds).not.toContain('blast');expect(sounds.filter(v=>v==='kilnBeat')).toHaveLength(finish==='kilnClose'?2:1)
    if(fragments.length){expect([fragments[0].x,fragments[0].z,fragments[0].size]).toEqual([e.x,e.z,e.radius]);expect(receipts[0].value).toBe(finish==='kilnClose'?48:36);expect(combatCue({...receipts[0],contact:{target:e.id,angle:0,tone:'heavy'}},s.element)).toBe('thump')}
  }
})

test.skipIf(process.env.YUANQI_KILN_WEBGL!=='1')('native WebGL2 and Web Audio: only new batches draw, tells win depth, receipts do not flash or kick, six distinct sounds and mute',async()=>{
  const js:Record<string,string>={},tr=new Bun.Transpiler({loader:'ts',target:'browser'})
  function module(id:string){if(id in js)return;js[id]=tr.transformSync(require('node:fs').readFileSync(new URL(`${id}.ts`,import.meta.url),'utf8'));for(const dep of tr.scanImports(js[id]))if(dep.path.startsWith('./'))module(dep.path.slice(2))}
  module('view');module('sound')
  const s=createRun('hunt',32,'rime','wheel','unseen','unseen',undefined,'starRain','moonKiln');s.fx=[];s.enemies=s.enemies.slice(0,1);Object.assign(s.enemies[0],{x:1.3,z:1.3});Object.assign(s.player,{x:-2,z:1})
  const body=`async ({s,cues})=>{
    const {WorldView}=await import('/view'),{sound,unlockSound,muteSound}=await import('/sound'),v=new WorldView(document.querySelector('canvas')),e=s.enemies[0];v.draw(s,0);const lazy=!v.kiln;
    const counts=()=>[v.shapes.spark.n,v.field.shard.n,v.glows.n,v.signals.n].join(),baseline=counts();const gl=v.renderer.getContext();function pixels(){const p=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,p);return p}
    const empty=pixels();s.technique.kiln={x:1,z:1,age:.2,beats:0,seals:1};v.draw(s,0);const lit=pixels(),changed=lit.filter((c,i)=>i%4===0&&Math.abs(c-empty[i])>8).length,batches=Object.values(v.kiln),anchor=[v.kiln.jaw.n,v.kiln.lens.n,v.kiln.moon.n];
    delete s.technique.kiln;s.warnings=[-1.3,1.3].map(x=>({x,z:-3,shape:'lane',pattern:'press',time:.4,total:.8,radius:.6,length:8,dx:0,dz:1}));s.fx=[cues[2]];v.draw(s,0);const priority=batches.every(b=>!b.mesh.material.depthWrite&&b.mesh.renderOrder<v.danger.mesh.renderOrder)&&v.danger.n===2;
    const pure=v.kiln.splinter.n===0&&counts()===baseline;v.preference={matches:true};const matrix=()=>Array.from(v.kiln.moon.mesh.instanceMatrix.array).join();v.draw(s,0);const pose=matrix();cues[2].age=.42;v.draw(s,0);const stable=matrix()===pose;
    const receipt={...cues[4],kind:'hit',kilnCue:undefined,value:36,contact:{target:e.id,angle:.8,tone:'heavy',kiln:true},x:e.x,z:e.z,age:.016};s.fx=[receipt,{...cues[4],x:e.x,z:e.z}];e.flash=.12;v.preference={matches:false};v.draw(s,.017);const flash=()=>v.actors[e.kind][0].data.getX(0),still=()=>v.aimCamera.position.distanceTo(v.camera.position)<.000001;
    const numbersOnly=v.digits.n===2&&flash()===0&&still()&&v.kiln.splinter.n===6;const normal={...receipt,contact:{...receipt.contact,kiln:undefined}};const normalAlive=[0,1].every(order=>{s.fx=order?[normal,receipt]:[receipt,normal];v.draw(s,.017);return flash()>0&&!still()&&v.digits.n===4});
    s.fx=cues;v.draw(s,0);const reused=batches.every(b=>Object.values(v.kiln).includes(b));s.fx=[];v.draw(s,0);const cleared=batches.every(b=>b.mesh.count===0&&!b.mesh.visible),mem=v.renderer.info.memory;v.dispose();
    let notes=[],noise=0;const proto=AudioContext.prototype,makeOsc=proto.createOscillator,makeNoise=proto.createBufferSource,set=AudioParam.prototype.setValueAtTime,frequencies=new WeakSet();proto.createOscillator=function(){const o=makeOsc.call(this);frequencies.add(o.frequency);return o};proto.createBufferSource=function(){noise++;return makeNoise.call(this)};AudioParam.prototype.setValueAtTime=function(value,t){if(frequencies.has(this))notes.push(value);return set.call(this,value,t)};
    unlockSound();const wait=()=>new Promise(resolve=>setTimeout(resolve,85));await wait();const voices=[];for(const c of ['kilnPlant','kilnBeat','kilnBeat','kilnDraw','kilnClose','kilnStrike']){await wait();notes=[];noise=0;sound(c);voices.push([noise,notes])}muteSound(true);notes=[];noise=0;sound('blast');return {lazy,anchor,visible:changed>100,priority,pure,stable,numbersOnly,normalAlive,reused,cleared,disposed:mem.geometries===0,voices,muted:notes.length+noise}
  }`
  const proc=Bun.spawn(['python','-c',`
import json,sys,pathlib
from playwright.sync_api import sync_playwright
p=json.load(sys.stdin);js=p['js'];three=pathlib.Path(p['three']).parent
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']);page=b.new_page(viewport={'width':480,'height':360});errors=[]
 def serve(route):
  k=route.request.url.split('/')[-1]
  if not k:route.fulfill(content_type='text/html',body='<script type="importmap">{"imports":{"three":"/three.module.js"}}</script><canvas style="width:480px;height:360px"></canvas>')
  else:route.fulfill(content_type='text/javascript',body=(three/k).read_bytes() if k in ('three.core.js','three.module.js') else js[k])
 page.route('https://kiln.test/**',serve);page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None);page.goto('https://kiln.test/');result=page.evaluate(p['body'],p['args']);assert not errors,errors;print(json.dumps(result));b.close()
`],{stdin:new Blob([JSON.stringify({js,three:Bun.resolveSync('three',import.meta.dir),body,args:{s,cues:cues.map(k=>f(k))}})]),stdout:'pipe',stderr:'pipe'})
  const [out,err,status]=await Promise.all([new Response(proc.stdout).text(),new Response(proc.stderr).text(),proc.exited]);if(status)throw Error(err.slice(-3000))
  expect(JSON.parse(out)).toEqual({lazy:true,anchor:[3,2,3],visible:true,priority:true,pure:true,stable:true,numbersOnly:true,normalAlive:true,reused:true,cleared:true,disposed:true,voices:[[1,[211,387]],[0,[168,392,392*2.71]],[0,[168,494,494*2.71]],[1,[814,1280]],[0,[286,238,165]],[0,[1543,2617]]],muted:0})
},60000)
