import { expect, test } from 'bun:test'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { fieldShape, WHEEL_MESH } from './fieldArt'
import { chargeMarks, flightMarks, formMarks } from './formMotion'
import { FORM_RULES as R } from './forms'
import { createRun, step } from './sim'
import { combatCue } from './sound'
import { blankInput, type Effect, type FormCue, type FrameId } from './types'

const kits=['cinder','rime','arc'] as const
const radii:Record<FormCue,number>={finisher:1.3,release:1.7,starAim:R.starRadius,starRain:R.starRadius,recall:R.recallRadius,reversal:R.reverseRadius}
const signal=(cue:FormCue,u=.2,angle=.43):Effect=>({kind:'blast',formCue:cue,id:31,x:4,z:-3,angle,size:radii[cue],age:u*.4,life:.4})
const marks=(cue:FormCue,u=.2,motion=true,angle=.43)=>[...formMarks(signal(cue,u,angle),'rime',motion)]
type Mark=ReturnType<typeof marks>[number]
const meshes=(picture:Mark[],name:string)=>picture.filter(m=>m.op==='mesh').map(m=>m.args).filter(p=>p[0]===name)

test('all three flight meshes have a real hole, a hittable beveled rim and distinct blade silhouettes',()=>{
  const mat=new MeshBasicMaterial({side:DoubleSide}),profiles=new Set<string>()
  for(const kit of kits){
    const geometry=fieldShape(WHEEL_MESH[kit]),mesh=new Mesh(geometry,mat),ray=new Raycaster(new Vector3(0,2,0),new Vector3(0,-1,0))
    expect(ray.intersectObject(mesh)).toHaveLength(0)
    ray.ray.origin.x=.36;expect(ray.intersectObject(mesh).length).toBeGreaterThan(0)
    const pos=geometry.getAttribute('position'),colors=geometry.getAttribute('color');expect(colors.count).toBe(pos.count)
    geometry.computeBoundingBox();expect(geometry.boundingSphere!.radius).toBeLessThan(.8)
    expect(geometry.boundingBox!.max.y-geometry.boundingBox!.min.y).toBeGreaterThan(.12)
    profiles.add(Array.from(pos.array).join(','));geometry.dispose()
  }
  mat.dispose();expect(profiles.size).toBe(3)
  const wake=fieldShape('wake'),p=wake.getAttribute('position'),end=new Vector3().fromBufferAttribute(p,p.count-1),start=new Vector3().fromBufferAttribute(p,0)
  const bow=Math.max(...Array.from({length:p.count},(_,i)=>{const t=(p.getZ(i)-start.z)/(end.z-start.z);return p.getX(i)-(start.x+(end.x-start.x)*t)}))
  expect(start.z-end.z).toBeGreaterThan(1.8);expect(bow).toBeGreaterThan(.5);wake.dispose()
})

test('each form has a finite, bounded score, expires cleanly and takes audio priority over generic blast',()=>{
  const signatures=new Set<string>()
  for(const cue of Object.keys(radii) as FormCue[]){
    for(const k of kits)for(const reduced of [false,true])for(const age of [0,.21,.68,.99]){
      const f=Object.freeze(signal(cue,age)),pic=[...formMarks(f,k,!reduced)]
      expect(pic.length).toBeGreaterThan(2);expect(pic.length).toBeLessThanOrEqual(16)
      for(const m of pic){
        expect(m.args.every(v=>typeof v!=='number'||Number.isFinite(v))).toBe(true)
        const x=m.op==='mesh'?m.args[1]:m.args[0],z=m.op==='mesh'?m.args[3]:m.op==='ring'?m.args[1]:m.args[2]
        expect(Math.hypot(x-f.x,z-f.z)).toBeLessThanOrEqual(f.size+.001)
        if(m.op==='mesh'){expect(m.args[11]).toBeGreaterThan(0);expect(m.args[11]).toBeLessThanOrEqual(1)}
      }
      expect([...formMarks({...f,id:597},k,!reduced)]).toEqual(pic)
    }
    expect(marks(cue,1)).toHaveLength(0)
    expect(combatCue({...signal(cue),cue:'ignition',contact:{target:1,tone:'heavy',angle:0}},'arc')).toBe(cue)
    signatures.add(marks(cue).map(m=>m.op==='mesh'?m.args[0]:m.op).join('|'))
  }
  expect(signatures.size).toBe(6)
})

test('third beat cuts three arcs; release gates face along the recorded world heading',()=>{
  expect(meshes(marks('finisher'),'crescent')).toHaveLength(3)
  for(const angle of [0,Math.PI/2,-2.1]){
    const gates=meshes(marks('release',.3,true,angle),'gate'),f=signal('release',.3,angle)
    expect(gates).toHaveLength(2)
    for(const p of gates){expect(p[7]).toBe(angle);expect((p[1]-f.x)*Math.cos(angle)-(p[3]-f.z)*Math.sin(angle)).toBeCloseTo(0,6)}
  }
})

test('charge locks on the weapon and stops immediately on release, including reduced motion',()=>{
  for(const motion of [true,false]){
    const charge=(t:number)=>[...chargeMarks(8,1.2,-5,.8,t,'arc',motion)]
    expect(charge(0)).toHaveLength(0);expect(meshes(charge(.16),'star')).toHaveLength(3)
    expect(charge(R.charge-.001).some(m=>m.op==='glow')).toBe(false)
    const full=charge(R.charge);expect(meshes(full,'crescent')).toHaveLength(3);expect(meshes(full,'star')).toHaveLength(4)
    expect(meshes(full,'star').every(p=>Math.hypot(p[1]-8,p[3]+5)<.84&&p[2]>=1.2)).toBe(true)
    expect(full).toEqual(charge(R.charge+1));expect(charge(0)).toHaveLength(0)
  }
})

test('actual Q events draw a fixed star seal and two paired lance strikes, or mirrored recall wakes',()=>{
  for(const frame of ['bow','wheel'] as FrameId[]){
    const s=createRun('hunt',89,'arc',frame),input=blankInput(),events=new Map<number,Effect>()
    for(let i=0;i<40;i++){step(s,{...input,skill:i===0,fire:i===0,pressed:i===0},1/60);for(const f of s.fx)if(f.formCue&&!events.has(f.id))events.set(f.id,{...f})}
    if(frame==='bow'){
      const [aim,...pulses]=[...events.values()];expect(aim.formCue).toBe('starAim');expect(meshes([...formMarks(aim,'arc',true)],'gate')).toHaveLength(1)
      expect(pulses.map(f=>f.formCue)).toEqual(['starRain','starRain'])
      for(const f of pulses){expect([f.x,f.z]).toEqual([aim.x,aim.z]);const at=(u:number)=>[...formMarks({...f,age:f.life*u},'arc',true)].filter(m=>m.op==='shard')
        expect(at(0)).toHaveLength(4);expect(at(.32)[0].args[1]).toBeLessThan(at(0)[0].args[1]-.7)
      }
    }else{
      const recall=[...events.values()].find(f=>f.formCue==='recall')!,p=meshes([...formMarks(recall,'arc',true)],'crescent')
      expect(p).toHaveLength(4);expect(p[2][7]-p[0][7]).toBeCloseTo(Math.PI);expect(p[0][4]).toBe(R.recallRadius)
    }
  }
  expect(meshes(marks('reversal'),'petal')).toHaveLength(8)
  for(const cue of ['recall','reversal'] as const){const key=cue==='recall'?'crescent':'petal',pose=(u:number,m:boolean)=>meshes(marks(cue,u,m),key)[0].slice(1,10)
    expect(pose(.06,false)).toEqual(pose(.58,false));expect(pose(.06,true)).not.toEqual(pose(.58,true))}
})

test('the real outbound and homing wheel use their velocity, different ribbon profiles, and a frozen reduced-motion bearing',()=>{
  const s=createRun('hunt',281,'rime','wheel'),input=blankInput();step(s,{...input,fire:true,pressed:true,aim:{x:7,z:2}},1/60)
  const sh=s.shots.find(b=>b.wheel==='out')!,draw=(time:number,motion:boolean)=>[...flightMarks(sh,s.element,time,motion)]
  const snapshot=JSON.stringify(s),out=draw(.22,true)
  expect(meshes(out,'rimeWheel')).toHaveLength(1);expect(meshes(out,'wake')).toHaveLength(1);expect(draw(1,false)).toEqual(draw(2,false));expect(JSON.stringify(s)).toBe(snapshot)
  const early=meshes(out,'wake')[0];expect(early[7]).toBeCloseTo(Math.atan2(sh.vx,sh.vz));expect(draw(.3,true)).not.toEqual(out)
  for(let i=0;i<10;i++)step(s,input,1/60)
  step(s,{...input,skill:true},1/60);expect(sh.wheel).toBe('back')
  const returning=meshes(draw(s.elapsed,true),'wake');expect(returning).toHaveLength(2);expect(returning[0][7]).toBeCloseTo(Math.atan2(sh.vx,sh.vz));expect(returning[0][9]).not.toBe(early[9])
  expect([...flightMarks({...sh,hostile:true},'cinder',0,true)]).toHaveLength(0)
})

test('both frames carry their third-beat triplet or charged double stream on the actual projectile',()=>{
  for(const frame of ['bow','wheel'] as const)for(const flourish of ['finisher','release'] as const){
    const s=createRun('hunt',65,'cinder',frame),input=blankInput()
    const hold=(pressed:boolean,fire:boolean,released=false)=>step(s,{...input,aim:{x:7,z:s.player.z},pressed,fire,released},1/60)
    if(flourish==='release'){for(let i=0;i<55;i++)hold(!i,true);hold(false,false,true)}
    else for(let i=0;i<3;i++){while(s.player.cd>0)hold(false,false);hold(true,true)}
    const shot=s.shots.find(sh=>sh.flourish===flourish)!,fx=s.fx.find(f=>f.formCue===flourish)!
    expect(combatCue(fx,s.element)).toBe(flourish)
    const pic=[...flightMarks(shot,s.element,s.elapsed,true)]
    if(flourish==='finisher')expect(meshes(pic,'star')).toHaveLength(3)
    else expect(meshes(pic,'wake')).toHaveLength(2)
    expect(meshes(pic,'cinderWheel')).toHaveLength(frame==='wheel'?1:0)
  }
})
