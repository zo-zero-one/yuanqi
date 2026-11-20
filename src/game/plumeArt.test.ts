import { expect, test } from 'bun:test'
import { DoubleSide, Mesh, MeshBasicMaterial, Object3D, Raycaster, Vector3 } from 'three'
import { PLUME } from './forms'
import { paintPlumeAnchor, paintPlumeCue, paintPlumeShoulder, plumeBudget, plumeShape, type PlumeBrush, type PlumeShape } from './plumeArt'
import { createRun, step } from './sim'
import { combatCue } from './sound'
import { blankInput, type Effect, type PlumeCue } from './types'

const ids=Object.keys(plumeBudget) as PlumeShape[], origin={x:3,z:-2}, anchor={x:0,z:-2,left:1.82}
const event=(plumeCue:PlumeCue,age=.16,angle=-Math.PI/2):Effect=>Object.freeze({id:71,kind:'blast',plumeCue,...origin,age,life:.44,size:plumeCue==='sweep'?PLUME.radius:plumeCue==='strike'?.57:1,angle})
function capture(paint:(b:PlumeBrush)=>void){
  const stamps:Parameters<PlumeBrush['stamp']>[]=[],shadows:Parameters<PlumeBrush['shadow']>[]=[],dust:Parameters<PlumeBrush['dust']>[]=[]
  paint({stamp:(...s)=>stamps.push(s),shadow:(...s)=>shadows.push(s),dust:(...s)=>dust.push(s)});return {stamps,shadows,dust}
}
const fx=(f:Effect,motion=true)=>capture(b=>paintPlumeCue(b,f,motion))
const positions=(m:ReturnType<typeof capture>)=>m.stamps.map(s=>s.slice(0,10))

test('five distinct solid geometries: cut-through copper rails, ridged enamel and a separate matte cap',()=>{
  const shapes=new Set<number>(),material=new MeshBasicMaterial({side:DoubleSide}),ray=new Raycaster()
  for(const id of ids){const g=plumeShape(id),p=g.getAttribute('position'),finish=g.getAttribute('plumeFinish'),mesh=new Mesh(g,material)
    try{
      shapes.add(Bun.hash.crc32(Buffer.from(p.array.buffer)));expect(p.count).toBeLessThan(2500)
      for(const n of ['color','normal','plumeFinish','position']){const a=g.getAttribute(n);expect(a.count).toBe(p.count);expect(Array.from(a.array).every(Number.isFinite)).toBe(true)}
      const surfaces=new Set(Array.from({length:p.count},(_,i)=>finish.getX(i)+':'+finish.getY(i)));expect(surfaces.size).toBe(id==='foil'?2:3)
      if(id==='vane'){
        const cuts=(x:number,z:number)=>{ray.set(new Vector3(x,1,z),new Vector3(0,-1,0));return ray.intersectObject(mesh).map(h=>h.point.y)}
        expect(cuts(0,.16)).toHaveLength(0);expect(cuts(.016,.16).length).toBeGreaterThan(0)
        const facet=cuts(0,.65);expect(Math.max(...facet)-Math.min(...facet)).toBeGreaterThan(.04)
        const caps=Array.from({length:p.count},(_,i)=>i).filter(i=>p.getZ(i)>.96);expect(caps.length).toBeGreaterThan(0)
        expect(caps.some(i=>finish.getX(i)>.59&&g.getAttribute('color').getX(i)>g.getAttribute('color').getZ(i))).toBe(true)
      }
    }finally{g.dispose()}
  }
  material.dispose();expect(shapes.size).toBe(ids.length)
})

test('full and reduced sweeps stay inside the actual forward sector even with an offset shoulder hinge',()=>{
  const g=plumeShape('vane'),p=g.getAttribute('position'),object=new Object3D(),v=new Vector3()
  try{for(const a of [-Math.PI/2,0,2.5])for(const motion of [true,false])for(const age of [0,.06,.17,.22,.40]){
    const f=event('sweep',age,a),m=fx(f,motion),vanes=m.stamps.filter(s=>s[0]==='vane');expect(vanes).toHaveLength(9)
    let r=0,low=Infinity,high=-Infinity,front=Infinity
    for(const [,x,y,z,w,h,d,yaw,pitch,roll] of vanes){object.scale.set(w,h,d);object.rotation.set(pitch,yaw,roll,'YXZ');object.position.set(x,y,z);object.updateMatrix()
      for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(object.matrix);const dx=v.x-f.x,dz=v.z-f.z,along=dx*Math.sin(a)+dz*Math.cos(a),angle=Math.atan2(dx*Math.cos(a)-dz*Math.sin(a),along)
        r=Math.max(r,Math.hypot(dx,dz));front=Math.min(front,along);low=Math.min(low,angle);high=Math.max(high,angle)}
    }
    expect(front).toBeGreaterThan(0);expect(r).toBeLessThanOrEqual(f.size+.001);expect(low).toBeGreaterThanOrEqual(-PLUME.halfAngle);expect(high).toBeLessThanOrEqual(PLUME.halfAngle)
    if(!motion||age>=.22){expect(r).toBeGreaterThan(f.size-.12);expect(low).toBeLessThan(-PLUME.halfAngle+.09);expect(high).toBeGreaterThan(PLUME.halfAngle-.09)}
    expect(m.shadows.length).toBeGreaterThan(0);expect(m.stamps.some(s=>s[0]==='foil')).toBe(false);expect(m.dust).toHaveLength(0)
  }}finally{g.dispose()}
})

test('stationary grounded case and separate shoulder mount point back, without a line; pin sinks and timeout closes at the anchor',()=>{
  const held=(left:number,motion=true)=>capture(b=>paintPlumeAnchor(b,{...anchor,left},motion)),down=held(1.1)
  expect(down.stamps.map(s=>s[0])).toEqual(['rose','caseLeaf','caseLeaf','caseLeaf','caseLeaf']);expect(down.shadows).toHaveLength(1)
  expect(held(PLUME.life).stamps[0][2]).toBeGreaterThan(down.stamps[0][2]);expect(held(PLUME.life,false)).toEqual(held(.01,false));expect(held(0).stamps).toHaveLength(0)
  for(const [x,z] of [[.45,1.1],[-1.5,-2.1],[2,-3]]){const m=capture(b=>paintPlumeShoulder(b,anchor,x,1.41,z));expect(m.stamps).toHaveLength(1);const [s]=m.stamps
    expect(s.slice(0,4)).toEqual(['shoulder',x,1.41,z]);expect(s[7]).toBeCloseTo(Math.atan2(anchor.x-x,anchor.z-z),9)}
  const fold=fx({...event('fold'),...anchor});expect(fold.stamps.map(s=>s[0])).toEqual(down.stamps.map(s=>s[0]));expect(fold.stamps[0].slice(1,4)[0]).toBe(anchor.x)
  expect(fx(event('pin')).dust.length).toBeGreaterThan(0);expect(fx(event('pin'),false).dust).toHaveLength(0)
})

test('wind alone on empty sweep; chipped gold stays at the actual strike. Reduced poses hold until fade and expired cues leave nothing',()=>{
  for(const k of ['pin','sweep','strike','fold'] as const){const f=event(k);expect(combatCue(f,'cinder')).toBe(k);expect(positions(fx(f,false))).toEqual(positions(fx({...f,age:.42},false)))
    expect(fx(f)).toEqual(fx(f));for(const expired of [{age:f.life},{age:-.1},{kind:'impact' as const},{plumeCue:undefined}])expect(fx({...f,...expired})).toEqual({stamps:[],shadows:[],dust:[]})}
  const f={...event('strike'),x:-8,z:4};for(const motion of [true,false]){const m=fx(f,motion);expect(m.stamps.length).toBeGreaterThanOrEqual(3);expect(m.stamps.every(s=>s[0]==='foil'&&Math.hypot(s[1]-f.x,s[3]-f.z)<f.size+.15)).toBe(true)}
  expect(combatCue({...event('sweep'),plumeCue:undefined},'arc')).toBe('blast');expect(combatCue({...event('strike'),kind:'impact'},'arc')).toBe('impact-arc')
})

test('only a confirmed strike consumes the matching damage receipt, not another same-tick heavy hit',()=>{
  const ordinary:Effect={...event('strike'),kind:'hit',plumeCue:undefined,value:46,contact:{target:17,angle:1,tone:'heavy'}}
  expect(combatCue(ordinary,'cinder')).toBe('thump')
  const s=createRun('hunt',32,'cinder','bow','unseen','unseen',undefined,'reversePlume'),e=s.enemies[0];s.enemies=[e]
  Object.assign(e,{x:s.player.x,z:s.player.z,stun:9,hp:160,maxHp:160});s.fx=[]
  for(let j=0;j<33;j++)step(s,{...blankInput(),mx:1,skill:j===0},1/60)
  const receipt=s.fx.find(f=>f.contact?.target===e.id)!,strike=s.fx.find(f=>f.plumeCue==='strike')!
  expect([e.hp,receipt.value,receipt.contact?.plume]).toEqual([114,46,true]);expect([strike.x,strike.z,strike.size]).toEqual([e.x,e.z,e.radius]);expect(combatCue(receipt,s.element)).toBeNull()
  expect(s.fx.map(f=>combatCue(f,s.element)).filter(Boolean)).toEqual(['sweep','strike'])
})

test.skipIf(process.env.YUANQI_PLUME_WEBGL!=='1')('WebGL2 warning priority, instancing and teardown; real Web Audio separates wind from impact and respects mute',async()=>{
  const build=await Bun.build({entrypoints:['view','sound'].map(k=>new URL(`./${k}.ts`,import.meta.url).pathname),target:'browser',minify:true})
  expect(build.success).toBe(true)
  const modules=Object.fromEntries(await Promise.all(build.outputs.map(async o=>[o.path.split('/').pop()!,Buffer.from(await o.arrayBuffer()).toString('base64')])))
  const proc=Bun.spawn(['python','-c',`
import json,sys
from playwright.sync_api import sync_playwright
payload=json.load(sys.stdin)
with sync_playwright() as pw:
 b=pw.chromium.launch(args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']);p=b.new_page(viewport={'width':480,'height':360});errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.set_content('<canvas style="width:480px;height:360px"></canvas>');r=p.evaluate(payload.pop('script'),payload);assert not errors,errors;print(json.dumps(r));b.close()
`],{stdin:new Blob([JSON.stringify({modules,scene:createRun('hunt',7),script:`async ({modules,scene:s})=>{
    const load=k=>import('data:text/javascript;base64,'+modules[k+'.js']),{WorldView}=await load('view'),{sound,unlockSound,muteSound}=await load('sound');
    const v=new WorldView(document.querySelector('canvas'));s.fx=[];v.draw(s,0);const lazy=!v.plume;const generic=()=>[v.signals.n,v.glows.n,v.shapes.spark.n,v.field.shard.n];const blank=JSON.stringify(generic());
    s.bowSkill='reversePlume';s.technique.plume={x:s.player.x-2,z:s.player.z,left:1.5};v.draw(s,0);const pin=[v.plume.caseLeaf.n,v.plume.shoulder.n,v.plume.rose.n];delete s.technique.plume;
    s.warnings=[{x:s.player.x,z:s.player.z,shape:'lane',pattern:'press',time:.4,total:.8,radius:.62,length:7,dx:0,dz:1},{x:s.player.x+2,z:s.player.z,shape:'lane',pattern:'press',time:.4,total:.8,radius:.62,length:7,dx:0,dz:1}];
    const cue={id:991,x:s.player.x,z:s.player.z,kind:'blast',plumeCue:'sweep',size:4.5,age:.19,life:.44,angle:1.1};s.fx=[cue];v.draw(s,0);const batches=Object.values(v.plume);const priority=[v.plume.rose,v.plume.vane,v.plume.foil].every(b=>b.mesh.renderOrder<v.danger.mesh.renderOrder&&!b.mesh.material.depthWrite)&&v.danger.n===2;
    const whiff=[v.plume.vane.n,v.plume.foil.n],noBlast=JSON.stringify(generic())===blank;v.preference={matches:true};v.draw(s,0);const pose=()=>JSON.stringify(Array.from(v.plume.vane.mesh.instanceMatrix.array));const open=pose();cue.age=.37;s.fx.push({...cue,id:992,x:3,z:-2,size:.52,plumeCue:'strike'});v.draw(s,0);const hit=v.plume.foil.n,held=open===pose();const enemy=s.enemies[0];enemy.flash=.12;cue.age=0;const impact={...cue,id:996,plumeCue:'strike',x:enemy.x,z:enemy.z,size:enemy.radius};s.fx=[cue,{...impact,id:995,kind:'hit',plumeCue:undefined,value:46,contact:{target:enemy.id,angle:1,tone:'heavy',plume:true}},impact];v.draw(s,0);const receiptOnly=v.actors[enemy.kind][0].data.getX(0)===0&&v.digits.n===2&&JSON.stringify(generic())===blank;s.fx=[];v.draw(s,0);const cleared=batches.every(b=>!b.mesh.visible&&b.mesh.count===0);const gpu=v.renderer.info.memory;v.dispose();
    let noise=0,tones=0;const proto=AudioContext.prototype;for(const [k,bump] of [['createOscillator',()=>tones++],['createBufferSource',()=>noise++]]){const make=proto[k];proto[k]=function(...a){bump();return make.apply(this,a)}}unlockSound();await new Promise(r=>setTimeout(r,80));const voices=[];for(const k of ['pin','sweep','strike','fold']){noise=tones=0;sound(k);voices.push([noise,tones])}muteSound(true);noise=tones=0;sound('blast');return {lazy,pin,priority,whiff,hit,held,noBlast,receiptOnly,cleared,disposed:gpu.geometries===0,voices,muted:[noise,tones]}
  }`})]),stdout:'pipe',stderr:'pipe'})
  const [out,err,code]=await Promise.all([new Response(proc.stdout).text(),new Response(proc.stderr).text(),proc.exited]);if(code)throw Error(err.slice(-3500))
  expect(JSON.parse(out)).toEqual({lazy:true,pin:[4,1,1],priority:true,whiff:[9,0],hit:4,held:true,noBlast:true,receiptOnly:true,cleared:true,disposed:true,voices:[[1,2],[1,0],[0,3],[0,2]],muted:[0,0]})
},60000)
