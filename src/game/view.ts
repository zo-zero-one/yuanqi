import { scatteredMothTracks } from './sim'
import { mistFormations, mistScouting } from './mistEncounters'
import { frostRays } from './frostHunt'
import { MIST, MIST_FINDS, hasMistFinds } from './mistRelics'
import * as T from 'three'
import { itemArt, sculpt, TAU, type Model } from './art'
import { ferryLandscape, mooringShape } from './ferryArt'
import { RAVEN } from './ferry'
import { scenery } from './environment'
import { fieldShape, KIT_INK, WHEEL_MESH, type FieldShape, type SilkMesh } from './fieldArt'
import { chargeMarks, flightMarks, formMarks, paintForm, type FormBrush } from './formMotion'
import { FIELD } from './field'
import { paintFrontier } from './frontierArt'
import { paintPrismRails, paintLandmark, paintDischarge } from './landmarkArt'
import { bellShape, paintBellFloor, paintBellSeed, paintWornBell, paintBellCue, type BellBrush, type BellShape } from './bellArt'
import { paintArt } from './artMotion'
import { shuttleBatches, shuttleShape, paintWornShuttle, paintShuttleField, paintShuttleCue, type ShuttleBrush, type ShuttleShape } from './shuttleArt'
import { forkShape,paintForkTell,paintForkImpact,type ForkShape,type ForkBrush } from './forkArt'
import { ANTLER, openFrostLine } from './antler'
import { antlerShardShape, trophyShape, trophyMount, trophyIds } from './trophyShape'
import { roostSwarm } from './cart'
import { cartBudget, cartShape, paintCart, paintCartCue, paintRoostSwarm, type CartPart, type CartBrush } from './cartArt'
import { mirrorShape, mirrorBudget, paintPost, paintBreak, type MirrorShape, type MirrorBrush } from './mirrorArt'
import { plumeBudget, plumeShape, plumeMaterial, paintPlumeAnchor, paintPlumeShoulder, paintPlumeCue, type PlumeShape, type PlumeBrush } from './plumeArt'
import { kilnBudget, kilnShape, kilnMaterial, paintKiln, paintKilnCue, type KilnBrush, type KilnShape } from './kilnArt'
import type { SpoilId } from './spoils'
import { isLord, roostRefuge, type RouteId } from './routes'
import type { Effect, Foe, State, V } from './types'

const clamp=(v:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))
const fract=(v:number)=>v-Math.floor(v)
const hash=(n:number)=>fract(Math.sin(n*127.13+31.19)*43758.5453)
const tint=new T.Color(), dummy=new T.Object3D(), pose=new T.Object3D(), limb=new T.Object3D(), mat4=new T.Matrix4()
const groundPlane=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3(),wick=new T.Vector3()
function frame(x:number,y:number,z:number,sx=1,sy=1,sz=1,ay=0,ax=0,az=0) {
  dummy.position.set(x,y,z);dummy.rotation.set(ax,ay,az,'YXZ');dummy.scale.set(sx,sy,sz);dummy.updateMatrix();return dummy.matrix
}
class Batch {
  mesh:T.InstancedMesh; n=0; data:T.InstancedBufferAttribute
  constructor(scene:T.Scene,g:T.BufferGeometry,m:T.Material,readonly cap:number,order=0){
    this.mesh=new T.InstancedMesh(g,m,cap);this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3).setUsage(T.DynamicDrawUsage)
    this.data=new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage);g.setAttribute('brushFx',this.data)
    this.mesh.frustumCulled=false;this.mesh.count=0;this.mesh.renderOrder=order;scene.add(this.mesh)
  }
  put(matrix:T.Matrix4,color?:string,a=0,b=0,c=0,d=0) {
    if(this.n>=this.cap)return
    const i=this.n++;this.mesh.setMatrixAt(i,matrix);if(color)this.mesh.setColorAt(i,tint.set(color));this.data.setXYZW(i,a,b,c,d)
  }
  flush(){const m=this.mesh;m.count=this.n;m.visible=this.n>0;if(!this.n)return;for(const a of [m.instanceMatrix,m.instanceColor!,this.data]){a.clearUpdateRanges();a.addUpdateRange(0,this.n*a.itemSize);a.needsUpdate=true}}
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.dispose()}
}
const vertex=`attribute vec4 brushFx;
varying vec2 coord; varying vec4 fx; varying vec3 ink;
void main(){coord=uv;fx=brushFx;ink=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`
function decals(fragment:string,add=false) {
  return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:`varying vec2 coord; varying vec4 fx; varying vec3 ink;
  void main(){${fragment}\n#include <colorspace_fragment>\n}`,transparent:true,side:T.DoubleSide,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,forceSinglePass:true})
}
function numberAtlas(){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=64
  const c=canvas.getContext('2d')!;c.font='bold 48px Georgia, serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=6
  Array.from('0123456789+-').forEach((n,i)=>{c.strokeStyle='#231e22';c.strokeText(n,32+i*64,34);c.fillStyle='#fff';c.fillText(n,32+i*64,34)})
  const tex=new T.CanvasTexture(canvas);tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
  const mat=new T.ShaderMaterial({uniforms:{digits:{value:tex}},vertexShader:vertex,fragmentShader:`uniform sampler2D digits; varying vec2 coord; varying vec4 fx; varying vec3 ink; void main(){vec4 glyph=texture2D(digits,vec2((fx.x+coord.x)/12.,coord.y));gl_FragColor=vec4(mix(vec3(.035,.032,.039),ink,glyph.r),glyph.a*fx.y);\n#include <colorspace_fragment>\n}`,transparent:true,depthWrite:false,depthTest:false});return {tex,mat}
}
const shadowCode=`vec2 p=2.*coord-1.;float r=dot(p,p);float opacity=(1.-smoothstep(.06,1.,r))*(.76+.24*(1.-smoothstep(.01,.39,r)));gl_FragColor=vec4(ink,opacity*fx.x);`
const glowCode=`vec2 p=2.*coord-1.;float r=dot(p,p);float f=max(0.,1.-r);float a=f*f*f*(.22+.78*exp(-r*9.));gl_FragColor=vec4(ink,fx.x*a);`
const groundCode=`vec2 p=coord*2.-1.;float r=length(p);float aa=max(fwidth(r),.006);float ang=atan(p.x,p.y);float alpha=0.;vec3 col=ink;float t=fx.y;
 if(fx.x<.5){
  float rim=1.-smoothstep(.015,.022+aa,abs(r-.967));float seal=1.-smoothstep(.014,.018+aa,abs(r-(.14+.79*t)));
  float arc=smoothstep(.22,.49,cos(ang*16.));float ticks=(1.-smoothstep(.026,.033+aa,abs(r-.88)))*arc;
  float hatching=smoothstep(.62,.96,cos((p.x+p.y)*26.))*.044;float inside=1.-smoothstep(1.-aa,1.,r);
  alpha=inside*(.12+t*.17+hatching+.65*rim+.56*seal+.36*ticks);col=mix(ink,vec3(1.,.79,.52),max(seal*.58,rim*.38)*(.38+.62*t));
 }else if(fx.x<2.5){
  float x=abs(p.x);float y=coord.y;float margin=min(min((1.-x)*fx.z,y*fx.w),(1.-y)*fx.w);float edge=1.-smoothstep(.025,.062+fwidth(margin),margin);
  float chevron=abs(fract(y*fx.w*.68-t*1.65+abs(p.x)*.24)-.5);float arrows=(1.-smoothstep(.025,.07,chevron))*(1.-smoothstep(.55,.69,x));
  float progress=(1.-smoothstep(.01,.065+fwidth(y),abs(y-t)));float volley=step(1.5,fx.x);float laser=(1.-smoothstep(.02,.078+fwidth(x),x))*(.5+.5*volley);
  alpha=.11+.11*t+.66*edge+.44*arrows+.67*laser+.33*progress;col=mix(ink,vec3(1.,.86,.69),max(laser*.8,edge*t*.51));
 }else if(fx.x<3.5){
  float w=fx.z;float band=1.-smoothstep(w,w+aa,abs(r-(1.-w-aa)));float inner=(1.-smoothstep(.012,.019+aa,abs(r-.84)))*step(.35,cos(ang*12.));alpha=t*(band+inner*.45);col=mix(ink,vec3(1.),band*.11);
 }else if(fx.x>5.5){
  float inner=fx.z;float cover=smoothstep(inner-aa,inner+aa,r)*(1.-smoothstep(1.-aa,1.,r));float rims=1.-smoothstep(.012,.025+aa,min(abs(r-inner),abs(r-.98)));float moving=1.-smoothstep(.011,.025+aa,abs(r-mix(inner+.025,.96,t)));float teeth=step(.64,cos(ang*20.))*smoothstep(.81,.95,r);
  alpha=cover*(.19+.12*t+.60*rims+.57*moving+.32*teeth);col=mix(ink,vec3(1.,.86,.61),rims*.65);
 }else if(fx.x>4.5){
  float phi=atan(p.x,p.y);float sweep=fract(phi/6.2831853+1.);float edge=1.-smoothstep(.013,.026+aa,abs(r-.94));float fat=1.-smoothstep(.033,.047+aa,abs(r-.865));float tick=step(.83,cos(phi*12.));float lit=1.-smoothstep(t,t+.008,sweep);alpha=.6*edge+fat*(lit*.88+.14*tick);col=mix(ink,vec3(.88,1.,.84),lit*.5);
 }else{
  float ring=(1.-smoothstep(.022,.031+aa,abs(r-.68)))*smoothstep(-.93,-.64,cos(ang*4.));float arrow=(1.-smoothstep(.04,.095,abs(p.x)))*smoothstep(.68,.78,p.y)*(1.-smoothstep(.92,1.,p.y));
  alpha=(ring*.71+arrow)*t;
 }gl_FragColor=vec4(col,clamp(alpha,0.,1.));`
function groundQuad(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,-.5,.5,0,-.5,.5,0,.5,-.5,0,.5],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,2,1,0,3,2]);return g}
const amber='#ffcc78',ivory='#fff2bf',rose='#ff657d',jade='#8bf1d6'
const tall:Record<Foe,number>={frostShade:2.25,raven:2.25,hound:1.26,hex:2.14,brute:2.31,stag:3.65,moth:1.62,weaver:2.32,skate:1.4,cantor:2.24,matron:2.83,orrery:3.5}
const sparkColor:Record<Effect['kind'],string>={muzzle:ivory,hit:'#ffe7a9',kill:'#eda88d',dash:'#ec9f64',perfect:jade,nova:'#ffc575',hurt:'#ff727e',spawn:'#b3a0cb',heal:'#c7f8bc',blast:'#ff9479',clear:'#ffdb92',invoke:'#e6d4a0',impact:'#fff1c5'}

export class WorldView {
  private renderer:T.WebGLRenderer;private scene=new T.Scene();private camera=new T.OrthographicCamera(-13,13,10.5,-10.5,.1,115)
  private ray=new T.Raycaster();private point=new T.Vector2();private batches:Batch[]=[];private materials:T.Material[]=[];private actors:Record<Model,Batch[]>
  private shapes:Record<'arrow'|'curse'|'ember'|'heart'|'spark',Batch>;private shadows:Batch;private glows:Batch;private signals:Batch;private bars:Batch;private digits:Batch;private glyphs:T.CanvasTexture;private preference=window.matchMedia('(prefers-reduced-motion: reduce)'); private get motion(){return !this.preference.matches}
  private field:Record<FieldShape,Batch>; private danger:Batch; private contacts=new Map<number,Effect>(); private aimCamera=new T.OrthographicCamera()
  private roostMarker?:Batch
  private markRoostOpening(x:number,z:number) {
    if (!this.roostMarker) {
      const material=decals(`vec2 p=abs(coord*2.-1.);float d=p.x+p.y;float aa=fwidth(d);
        float alpha=1.-smoothstep(.93-aa,.93+aa,d);
        vec3 color=mix(vec3(.015,.07,.075),ink,1.-smoothstep(.69-aa,.69+aa,d));
        color=mix(color,vec3(.96,1.,.91),1.-smoothstep(.26-aa,.26+aa,d));
        gl_FragColor=vec4(color,alpha);`)
      // The inner ring is small enough for the matron's wings to cover this waypoint.
      material.depthTest=false
      this.roostMarker=new Batch(this.scene,groundQuad(),material,1,7)
      this.batches.push(this.roostMarker)
      this.materials.push(material)
    }
    this.roostMarker.put(frame(x,.08,z,.78,1,.78),jade)
  }
  private mooringMeshes?: [Batch,Batch]
  private drawMoorings(posts: NonNullable<State['moorings']>) {
    if (!this.mooringMeshes) {
      const mat = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
      this.materials.push(mat)
      this.mooringMeshes = [new Batch(this.scene,mooringShape(false),mat,2),new Batch(this.scene,mooringShape(true),mat,2)]
      this.batches.push(...this.mooringMeshes)
    }
    for (const post of posts) {
      this.mooringMeshes[post.broken ? 1 : 0].put(frame(post.x,0,post.z,1,1,1))
      this.shadow(post.x,post.z,.9,.7,0,.4)
    }
  }
  private antlerShard: Batch
  private trophies:Record<SpoilId,Batch>
  private kiln?:Record<KilnShape,Batch>
  private kilnBrush:KilnBrush=(id,x,y,z,w,h,d,yaw,pitch,roll,color,alpha)=>{
    if(!this.kiln){
      const clay=kilnMaterial('clay'),silver=kilnMaterial('silver'),amber=kilnMaterial('amber');this.materials.push(clay,silver,amber)
      this.kiln=Object.fromEntries((Object.keys(kilnBudget) as KilnShape[]).map(k=>{
        const mat=k==='moon'?silver:k==='splinter'||k==='lens'?amber:clay
        const b=new Batch(this.scene,kilnShape(k),mat,kilnBudget[k],k==='tile'?2:k==='jaw'||k==='hearth'?3:4)
        this.batches.push(b);return [k,b]
      })) as Record<KilnShape,Batch>
    }
    this.kiln[id].put(frame(x,y,z,w,h,d,yaw,pitch,roll),color,alpha)
  }
  private plume?:Record<PlumeShape,Batch>
  private plumeBrush:PlumeBrush={
    stamp:(id,x,y,z,w,h,d,a,p,r,tint,alpha)=>this.plume![id].put(frame(x,y,z,w,h,d,a,p,r),tint,alpha),
    shadow:(x,z,w,d,a,alpha)=>this.shadow(x,z,w,d,a,alpha),
    dust:(x,y,z,w,a)=>this.shapes.spark.put(frame(x,y,z,w*1.6,w*.58,w,a),'#9b8168'),
  }
  private preparePlume(){
    const solid=plumeMaterial(false),overlay=plumeMaterial(true);this.materials.push(solid,overlay)
    this.plume=Object.fromEntries((Object.keys(plumeBudget) as PlumeShape[]).map(id=>{
      const b=new Batch(this.scene,plumeShape(id),id==='shoulder'?solid:overlay,plumeBudget[id],id==='rose'?4:id==='shoulder'?0:3)
      this.batches.push(b);return [id,b]
    })) as Record<PlumeShape,Batch>
  }
  private cartMeshes?: Record<CartPart,Batch>
  private cartBrush:CartBrush={
    stamp:(part,x,y,z,yaw,pitch=0,roll=0,size=1)=>this.cartMeshes![part].put(frame(x,y,z,size,size,size,yaw,pitch,roll)),
    ring:(...args)=>this.ring(...args), glow:(...args)=>this.glow(...args),
  }
  private prepareCart(){
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    this.materials.push(material)
    this.cartMeshes=Object.fromEntries((Object.keys(cartBudget) as CartPart[]).map(part=>{
      const batch=new Batch(this.scene,cartShape(part),material,cartBudget[part])
      this.batches.push(batch)
      return [part,batch]
    })) as Record<CartPart,Batch>
  }
  private mirrors:Record<MirrorShape,Batch>
  private mirrorBrush:MirrorBrush={stamp:(k,x,y,z,w,h,d,a,p,r,c,f)=>this.mirrors[k].put(frame(x,y,z,w,h,d,a,p,r),c,k==='lookingGlass'||k==='brokenArch'?0:f),glow:(...v)=>this.glow(...v),ring:(...v)=>this.ring(...v)}
  private fork:Record<ForkShape,Batch>;private region:RouteId|'ferry'='classic'
  private forkBrush:ForkBrush={stamp:(k,x,y,z,w,h,d,a,p,r,c,f)=>this.fork[k].put(frame(x,y,z,w,h,d,a,p,r),c,f),glow:(...v)=>this.glow(...v)}
  private bell:Record<BellShape,Batch>
  private shuttle:Record<ShuttleShape,Batch>
  private shuttleBrush:ShuttleBrush={stamp:(id,x,y,z,w,h,d,a,b,c,ink,alpha)=>this.shuttle[id].put(frame(x,y,z,w,h,d,a,b,c),ink,alpha),glow:(...p)=>this.glow(...p)}
  private bellBrush:BellBrush={stamp:(id,x,y,z,w,h,d,a,b,c,ink,alpha)=>this.bell[id].put(frame(x,y,z,w,h,d,a,b,c),ink,alpha),glow:(...p)=>this.glow(...p)}
  private brush:FormBrush={ring:(...p)=>this.ring(...p),glow:(...p)=>this.glow(...p),shard:(x,y,z,w,h,d,a,b,c,ink)=>this.field.shard.put(frame(x,y,z,w,h,d,a,b,c),ink),
    mesh:(id,x,y,z,w,h,d,a,b,c,ink,alpha)=>this.field[id].put(frame(x,y,z,w,h,d,a,b,c),ink,alpha)}
  private stage=-1;private land?:ReturnType<typeof scenery>;private time=0;private elapsed=-1;private cx=0;private cz=0;private span=21;private width=0;private height=0;private dpr=0;private mobile=false;private software=false;private freed=false
  private trails=Array.from({length:18},()=>({x:0,z:0,a:0,t:-100}));private trailAt=0;private lastTrail=-100
  private walkers=new Map<number,{x:number;z:number;speed:number;tick:number}>();private tick=0
  private sun=new T.DirectionalLight('#fff0d4',2.18);private rim=new T.DirectionalLight('#a2dacc',1.26);private sky=new T.HemisphereLight('#ecf4dc','#a29ba9',1.92)
  private motes=Array.from({length:38},(_,i)=>({x:(hash(i+31)-.5)*32,z:(hash(i+83)-.5)*25,y:.25+hash(i+6)*1.2,a:hash(i+113)*TAU}))
  constructor(private canvas:HTMLCanvasElement) {
    this.mobile=window.matchMedia('(pointer: coarse)').matches
    this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:!this.mobile,powerPreference:'high-performance',stencil:false,preserveDrawingBuffer:false});this.renderer.outputColorSpace=T.SRGBColorSpace
    const gl=this.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');this.software=/swiftshader|llvmpipe|software rasterizer/i.test(String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)))
    this.sun.position.set(-9,15,6);this.rim.position.set(5,8,-13);this.scene.add(this.sun,this.rim,this.sky)
    const skin=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});skin.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 brushFx; varying float flash;').replace('#include <begin_vertex>','#include <begin_vertex>\nflash=brushFx.x;');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float flash;').replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight*(1.+min(flash,0.)),vec3(1.8,1.46,1.07),clamp(flash,0.,1.));\n#include <opaque_fragment>')
    }
    const lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),flat=new T.MeshBasicMaterial({side:T.DoubleSide}),sh=decals(shadowCode),glow=decals(glowCode,true),sig=decals(groundCode)
    const silk=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
    silk.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 brushFx; varying float weight;').replace('#include <begin_vertex>','#include <begin_vertex>\nweight=brushFx.x;')
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float weight;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=weight;')
    }
    this.materials.push(skin,lit,flat,sh,glow,sig,silk)
    const batch=(g:T.BufferGeometry,m:T.Material,n:number,order=0)=>{const b=new Batch(this.scene,g,m,n,order);this.batches.push(b);return b}
    const build=(who:Model)=>sculpt(who).map(g=>batch(g,skin,who==='ranger'||who==='frostShade'?1:24));this.actors={ranger:build('ranger'),raven:build('raven'),hound:build('hound'),hex:build('hex'),brute:build('brute'),stag:build('stag'),frostShade:build('frostShade'),moth:build('moth'),weaver:build('weaver'),skate:build('skate'),cantor:build('cantor'),matron:build('matron'),orrery:build('orrery')}
    this.antlerShard = batch(antlerShardShape(),skin,32)
    this.trophies=Object.fromEntries(trophyIds.map(k=>[k,batch(trophyShape(k),skin,3)])) as Record<SpoilId,Batch>
    this.mirrors=Object.fromEntries((Object.keys(mirrorBudget) as MirrorShape[]).map(k=>[k,batch(mirrorShape(k),k==='lookingGlass'||k==='brokenArch'?skin:silk,mirrorBudget[k],k==='silverShard'||k==='glassGrit'?3:0)])) as Record<MirrorShape,Batch>
    this.fork=Object.fromEntries((['spire','rubble','cocoon','petalDust','plumage'] as const).map(k=>[k,batch(forkShape(k),silk,128,3)])) as Record<ForkShape,Batch>
    const item=(name:keyof typeof this.shapes,n:number)=>batch(itemArt(name),lit,n)
    this.shapes={arrow:item('arrow',128),curse:item('curse',128),ember:item('ember',96),heart:item('heart',48),spark:item('spark',512)}
    const shape=(k:FieldShape,n:number,metal=false)=>batch(fieldShape(k),metal?skin:lit,n),ribbon=(k:SilkMesh,n:number)=>batch(fieldShape(k),silk,n,3)
    this.field={wheelArm:shape('wheelArm',1,true),cinderWheel:shape('cinderWheel',48),rimeWheel:shape('rimeWheel',48),arcWheel:shape('arcWheel',48),wake:ribbon('wake',128),crescent:ribbon('crescent',64),petal:ribbon('petal',24),gate:ribbon('gate',32),star:ribbon('star',64),rimeArm:shape('rimeArm',1,true),arcArm:shape('arcArm',1,true),rimeShot:shape('rimeShot',128),arcShot:shape('arcShot',128),lamp:shape('lamp',1,true),flame:shape('flame',1),guard:shape('guard',6,true),shard:shape('shard',256)}
    const jewel=(id:BellShape,n:number,order:number)=>batch(bellShape(id),silk,n,order)
    this.bell={ray:jewel('ray',2,2),leftWing:jewel('leftWing',8,3),rightWing:jewel('rightWing',8,3),pendant:jewel('pendant',8,4),seedPod:jewel('seedPod',1,3),scale:jewel('scale',96,4)}
    this.shuttle=Object.fromEntries((Object.keys(shuttleBatches) as ShuttleShape[]).map(id=>{const {cap,order}=shuttleBatches[id];return [id,batch(shuttleShape(id),silk,cap,order)]})) as Record<ShuttleShape,Batch>
    this.shadows=batch(groundQuad(),sh,168,1);this.signals=batch(groundQuad(),sig,128,2);this.danger=batch(groundQuad(),sig,48,5);this.glows=batch(new T.PlaneGeometry(1,1),glow,512,3);this.bars=batch(new T.PlaneGeometry(1,1),flat,192)
    const text=numberAtlas();this.glyphs=text.tex;this.materials.push(text.mat);this.digits=batch(new T.PlaneGeometry(1,1),text.mat,160,8)
    this.resize();this.cameraPose()
  }
  private resize(){const box=this.canvas.getBoundingClientRect(),w=Math.max(1,Math.round(box.width)),h=Math.max(1,Math.round(box.height)),ratio=Math.min(window.devicePixelRatio||1,this.mobile?1.14:1.45,Math.sqrt((this.software?860000:this.mobile?1080000:2100000)/(w*h)))
    if(w===this.width&&h===this.height&&Math.abs(ratio-this.dpr)<.001)return false
    this.width=w;this.height=h;this.dpr=ratio;this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false);return true
  }
  private cameraPose(){const a=this.width/this.height||1;this.camera.top=this.span/2;this.camera.bottom=-this.camera.top;this.camera.right=this.camera.top*a;this.camera.left=-this.camera.right;this.camera.updateProjectionMatrix();this.camera.position.set(this.cx,28,this.cz+17.5);this.camera.lookAt(this.cx,0,this.cz);this.camera.updateMatrixWorld();this.aimCamera.copy(this.camera,false)}
  private cameraFor(s:State,dt:number,snap:boolean){const p=s.player,a=this.width/this.height,near=s.enemies.reduce<typeof s.enemies[number]|undefined>((best,e)=>!best||isLord(e.kind)||!isLord(best.kind)&&Math.hypot(e.x-p.x,e.z-p.z)<Math.hypot(best.x-p.x,best.z-p.z)?e:best,undefined)
    const portrait=a<.96,wish=Math.max(s.stage===2?23.3:22.65,(portrait?15.1:17.5)/a),gap=near?Math.abs(near.x-p.x):0,span=Math.max(wish,near?Math.min((gap+4.3)/a,24.6/a):0)
    this.span=snap?span:this.span+(span-this.span)*(1-Math.exp(-5*dt));const half=this.span*a*.5,deep=this.span*.5/.848
    let x=p.x*(portrait?.8:.23),z=-1.85+p.z*.24
    if(near&&portrait){x+=clamp((near.x-p.x)*.22,-2.6,2.6);x=clamp(x,near.x-half+1.1,near.x+half-1.1)}
    x=clamp(x,p.x-half+1.85,p.x+half-1.85);z=clamp(z,p.z-deep+2.55,p.z+deep-2.55)
    if(near&&isLord(near.kind))z=clamp(z,near.z-deep+3.2,near.z+deep-3.2)
    const follow=snap?1:1-Math.exp(-8*dt);this.cx+=(x-this.cx)*follow;this.cz+=(z-this.cz)*follow;this.cameraPose()
  }
  aim(clientX:number,clientY:number):V|null {if(this.freed||!Number.isFinite(clientX+clientY))return null;const r=this.canvas.getBoundingClientRect();if(!r.width||!r.height||clientX<r.left||clientY<r.top||clientX>r.right||clientY>r.bottom)return null
    this.point.set((clientX-r.left)/r.width*2-1,1-(clientY-r.top)/r.height*2);this.ray.setFromCamera(this.point,this.aimCamera);return this.ray.ray.intersectPlane(groundPlane,hit)?{x:hit.x,z:hit.z}:null
  }
  private billboard(x:number,y:number,z:number,w:number,h:number){dummy.position.set(x,y,z);dummy.quaternion.copy(this.camera.quaternion);dummy.scale.set(w,h,1);dummy.updateMatrix();return dummy.matrix}
  private glow(x:number,y:number,z:number,size:number,color:string,alpha:number){this.glows.put(this.billboard(x,y,z,size,size),color,alpha)}
  private shadow(x:number,z:number,w:number,h:number,a:number,opacity=.58){this.shadows.put(frame(x,.024,z,w,1,h,a),'#13272c',opacity)}
  private ring(x:number,z:number,r:number,color:string,opacity:number,width=.028,a=0){if(r>.016&&opacity>.008)this.signals.put(frame(x,.061,z,2*r,1,2*r,a),color,3,opacity,width)}
  private part(batch:Batch,flash:number,px=0,py=0,pz=0,rx=0,ry=0,rz=0,dx=0,dy=0,dz=0){
    limb.position.set(px+dx,py+dy,pz+dz);limb.scale.setScalar(1);limb.rotation.set(rx,ry,rz,'YXZ');limb.updateMatrix();mat4.makeTranslation(-px,-py,-pz).premultiply(limb.matrix).premultiply(pose.matrix);batch.put(mat4,undefined,flash)
  }
  private player(s:State,dt:number){const p=s.player,t=this.time,walk=p.moving?1:0,dash=p.dash>0,step=Math.sin(t*13.5)*walk,jump=.043*Math.abs(step);let recoil=0,flash=0
    for(const f of s.fx){if(f.kind==='muzzle')recoil=Math.max(recoil,(1-clamp(f.age/f.life))**2);if(f.kind==='hurt')flash=Math.max(flash,(1-clamp(f.age/f.life))*(.48+.44*Math.cos(f.age*33)))}
    const cast=s.art.cast,wind=cast?.strokes[0].due??1,raise=!cast||!this.motion?0:cast.age<wind?Math.sin(cast.age/wind*Math.PI*.5):Math.max(0,1-(cast.age-wind)/.24)
    const fwd=p.dx*Math.sin(p.angle)+p.dz*Math.cos(p.angle),side=p.dx*Math.cos(p.angle)-p.dz*Math.sin(p.angle),sz=1.14
    pose.position.set(p.x,.018+jump+(dash?.04:0),p.z);pose.rotation.set(dash?fwd*.32:walk*.065-recoil*.063-raise*.16,p.angle,dash?-side*.30:step*.038,'YXZ');pose.scale.setScalar(sz);pose.updateMatrix()
    const body=this.actors.ranger;this.part(body[0],flash);this.part(body[1],flash,-.13,.53,0,step*.53+(dash?.35:0));this.part(body[2],flash,.13,.53,0,-step*.53-(dash?.23:0));
    const wheel=s.frame==='wheel',arm=wheel?this.field.wheelArm:s.element==='cinder'?body[3]:this.field[s.element==='rime'?'rimeArm':'arcArm']
    this.part(arm,flash,0,.93,.20,-recoil*.22-raise*.7,wheel&&this.motion?-.47*recoil:0,-raise*.12,0,raise*.10,-recoil*.15)
    if(wheel)this.field[WHEEL_MESH[s.element]].put(frame(.54,1.04,.68,1.06,1.06,1.06,.31,-.16,.29).premultiply(mat4),'#ffffff')
    if(s.technique.held>0){wick.set(wheel?.54:.09,wheel?1.15:1.09,wheel?.69:.94).applyMatrix4(mat4);paintForm(this.brush,chargeMarks(wick.x,wick.y,wick.z,p.angle,s.technique.held,s.element,this.motion))}
    this.part(body[4],flash,0,1.15,-.17,.08*Math.sin(t*4.6)+walk*.14+(dash?.46:0)+raise*.35,step*.09+raise*.11)
    if(s.kit.active){const k=s.kit.active,[x,y,z,n]=trophyMount[k];this.trophies[k].put(frame(x,y,z,n,n,n,k==='plume'?-.40:0).premultiply(pose.matrix))}
    if (s.kit.antler?.phase === 'loaded') {
      this.antlerShard.put(frame(.38,1.09,.53,.94,.94,.94,.24,-.5,-.23).premultiply(pose.matrix))
    }
    if(s.technique.plume){wick.set(.48,1.21,-.18).applyMatrix4(pose.matrix);paintPlumeShoulder(this.plumeBrush,s.technique.plume,wick.x,wick.y,wick.z)}
    if(s.bell.worn){wick.set(-.40,.98,.03).applyMatrix4(pose.matrix);paintWornBell(this.bellBrush,wick.x,wick.y,wick.z,p.angle)}
    if(s.shuttle.worn){wick.set(-.43,.80,.02).applyMatrix4(pose.matrix);paintWornShuttle(this.shuttleBrush,wick.x,wick.y,wick.z,p.angle)}
    this.shadow(p.x+.038,p.z+.045,1.19,1.26,p.angle,.66);this.signals.put(frame(p.x,.063,p.z,1.97,1,1.97,p.angle),p.invul>.04?ivory:'#f9c96d',4,.86)
    if(dash&&dt>0&&t-this.lastTrail>.022){this.lastTrail=t;const tr=this.trails[this.trailAt++%this.trails.length];tr.x=p.x;tr.z=p.z;tr.a=Math.atan2(p.dx,p.dz);tr.t=t}
    for(const tr of this.trails){const age=t-tr.t;if(age<0||age>.29)continue;const f=1-age/.29,dx=Math.cos(tr.a)*.23,dz=-Math.sin(tr.a)*.23;for(const d of [-1,1])this.shapes.spark.put(frame(tr.x+d*dx,.33+.18*f,tr.z+d*dz,.037*f,.04*f,.36*f,tr.a),d<0?ivory:'#fa9767');this.glow(tr.x,.58,tr.z,1.05*f,'#eaa76c',f*.42)}
  }
  private enemy(s:State,dt:number){const t=this.time;this.tick++
    const frostLine = openFrostLine(s)
    const pouncing=s.warnings.find(w=>w.flankSide!==undefined)?.owner
    for(const e of s.enemies){if(e.hp<=0)continue;let m=this.walkers.get(e.id);if(!m){m={x:e.x,z:e.z,speed:0,tick:0};this.walkers.set(e.id,m)}if(dt>0)m.speed+=(clamp(Math.hypot(m.x-e.x,m.z-e.z)/dt/2.6)-m.speed)*(1-Math.exp(-14*dt));m.x=e.x;m.z=e.z;m.tick=this.tick
      const contact=this.contacts.get(e.id),customHit=contact?.contact?.plume||contact?.contact?.kiln
      const k=e.kind,body=this.actors[k],wind=e.wind>0,stun=e.stun>0,hit=customHit?0:clamp(e.flash/.12)*(k==='raven'||k==='matron'||k==='orrery'?(this.motion?.24:.10):1),gait=Math.sin(t*(k==='hound'?13:k==='stag'?6:7)+e.id*1.7)*m.speed,phase=t*2.8+e.id*4.3
      const braced=e.id===pouncing
      const offAxis=k==='orrery'&&s.mirror?.lord===e.id&&s.mirror.until>s.elapsed
      const hover=k==='frostShade'?.14+(this.motion?.06*Math.sin(phase):0):k==='raven'&&s.raven?.phase==='fly'?.31:k==='moth'?.17+(this.motion?.085*Math.sin(phase*1.4):0):k==='hex'?.12+.094*Math.sin(phase):0, lean=wind?(k==='stag'?.25:k==='hound'?.20:k==='brute'?-.14:-.07):0
      const magnitude=contact?.contact?.tone==='heavy'?.29:.115,kick=this.motion&&!customHit&&contact?(1-clamp(contact.age/.16))**2*magnitude*(k==='stag'?.48:1):0,angle=contact?.contact?.angle??0
      pose.position.set(e.x+Math.sin(angle)*kick,.014+hover+Math.abs(gait)*(k==='hound'?.087:.045)+kick*.16,e.z+Math.cos(angle)*kick);pose.rotation.set(lean-hit*.12,e.angle,gait*.035+(stun?Math.sin(phase*3)*.024:0),'YXZ');pose.scale.setScalar(k==='stag'?1.14:1.02)
      if (braced) pose.scale.set(1.16,.73,1.14)
      pose.updateMatrix()
      this.part(body[0],hit);const py=k==='hex'?1.1:k==='stag'?1.03:.54
      for(let i=1;i<=2;i++){const d=i===1?1:-1;if(k==='raven'){
        if (s.moorings) this.drawMoorings(s.moorings)
    const move=s.raven
        const fold=move?.phase==='fly'?.06:move?.phase==='wind'?(move.second?(i===1?.12:.88):.70):move?.phase==='fan'&&i===1?.15:1.02
        this.part(body[i],hit,-d*.40,1.28,0,0,d*fold*.78,-d*fold*.70)
      }else if(k==='frostShade')this.part(body[i],hit,0,1.43,0,0,0,d*(wind?.18:.045))
      else if(k==='skate'||k==='matron')this.part(body[i],hit,0,k==='matron'?1.52:.91,0,0,0,d*(wind?.68:this.motion?.32*Math.sin(phase*2.3):.14));else if(k==='orrery')this.part(body[i],hit,0,1.7,0,offAxis?d*.92:wind?d*.46:.13,offAxis?d*.48:this.motion?phase*.28*d:0,offAxis?d*.61:d*.2,offAxis?d*.22:0,offAxis?-.24:0);else if(k==='cantor')this.part(body[i],hit,0,.99,0,wind?-.32:0,0,d*.13);else if(k==='moth')this.part(body[i],hit,-d*.12,1.07,.02,0,0,d*(wind?.60:this.motion?.40*Math.sin(phase*3):.1));else if(k==='weaver')this.part(body[i],hit,-d*.30,.87,0,wind?-.16:0,0,d*(wind?.27:.05));else if(k==='hex')this.part(body[i],hit,d*-.32,py,0,Math.sin(phase)*.09-(wind?.47:0),0,d*(.10+.1*Math.cos(phase)));else this.part(body[i],hit,0,py,0,d*gait*(k==='hound'?.46:.34))}
      if(k==='raven'){
        const flight=s.raven?.phase==='fly'
        const oneFoot=s.raven?.phase==='wind' && s.raven.second
        this.part(body[3],hit,-.33,.76,0,flight?.78:0)
        this.part(body[4],hit,.33,.76,0,flight?.78:oneFoot?1.12:0,0,0,0,oneFoot?.18:0)
      }else if(k==='orrery')this.part(body[3],hit,0,1.73,0,offAxis?.58:0,offAxis?.24:this.motion?phase*.65:0,offAxis?-.52:0,0,offAxis?-.48:wind?.27:0);else if(k==='matron'||k==='skate'||k==='cantor')this.part(body[3],hit,0,k==='matron'?1.45:1.05,0,wind?-.21:0);else if(k==='moth')this.part(body[3],hit,0,.88,-.15,this.motion?.16*Math.sin(phase*2):0);else if(k==='weaver')this.part(body[3],hit,0,1.94,.29,0,0,0,this.motion?.29*Math.sin(phase*(wind?3:1)):0);else if(k==='hound')this.part(body[3],hit,0,.55,-.43,braced?.58:Math.sin(phase)*.07,braced?0:Math.sin(phase*2)*.22)
      else if(k==='frostShade')this.part(body[3],hit,0,.66,0,.10,0,0,0,wind?.10:0)
      else if(k==='hex')this.part(body[3],hit,0,1.57,-.17,0,Math.sin(phase*.46)*.4,Math.sin(phase*.55)*.26)
      else if(k==='brute')this.part(body[3],hit,0,1.6,0,wind?-.77:Math.sin(phase)*.058,0,gait*.04)
      else this.part(body[3],hit,0,1.7,.62,Math.sin(phase)*.05)
      if(k==='stag')for(const d of [-1,1]){for(let j=0;j<2;j++){wick.set(d*(j?1.51:.89),j?3.42:3.28,j?.29:1.0).applyMatrix4(pose.matrix);this.glow(wick.x,wick.y,wick.z,wind?.90:.55,wind?'#ffc1ac':'#ffe1a1',wind?.66:.41)}}
      if(e.elite){const g=e.guardAngle,r=e.radius+.35;if(e.guard<=0){this.field.guard.put(frame(e.x,0,e.z,1.13,1.13,1.13,g));for(let i=0;i<9;i++){const v=g+(i/8*2-1)*FIELD.guardHalfAngle;this.field.shard.put(frame(e.x+Math.sin(v)*r,.09,e.z+Math.cos(v)*r,.07,.028,.13,v),'#ffc580')}}else{for(const d of [-1,1]){const a=g+d*1.22;this.field.shard.put(frame(e.x+Math.sin(a)*r,.27,e.z+Math.cos(a)*r,.11,.19,.11,a,0,d*.46),'#897871')}}}
      for(let i=0;i<e.heat;i++)this.field.shard.put(frame(e.x+(i-(e.heat-1)*.5)*.18,tall[k]+.40,e.z,.065,.105,.065,0,0,.12),'#ff9856');if(e.chill>0)for(let j=0;j<3;j++){const a=j*TAU/3;this.field.shard.put(frame(e.x+Math.sin(a)*e.radius,.29,e.z+Math.cos(a)*e.radius,.085,.31,.085,a,-.28),'#9aecff')}
      this.shadow(e.x+.04,e.z+.055,e.radius*2.48,e.radius*(k==='hound'||k==='stag'?3.05:2.45),e.angle,k==='hex'?.42:.65)
      if(k==='frostShade')this.glow(e.x,1.18+hover,e.z,wind?1.45:1.1,'#a8d8ff',wind?.65:.38)
      if(k==='hex')this.glow(e.x,1.54+hover,e.z,.88,'#ef9dfb',.32+(wind?.24:0));if(wind&&k!=='hex')this.glow(e.x,.77,e.z,1.65,rose,.17+.12*Math.sin(t*16)**2)
      const w=isLord(k)?1.84:k==='brute'?1.26:.96,h=.085,ratio=clamp(e.hp/Math.max(1,e.maxHp)),y=tall[k]*(k==='stag'?1.14:1.02)+hover+.13
      if (s.escort?.phase==='casting' && s.escort.caster===e.id) {
        for (const side of [-1,1]) {
          this.field.shard.put(frame(e.x+side*.32,y+.43,e.z,.09,.26,.09,0,0,side*.55),'#9ee9dd')
        }
      }
      if (s.link?.mark?.target===e.id) {
        const x=e.x+w*.5+.28
        this.field.shard.put(frame(x,y+.1,e.z,.22,.33,.22),'#916928')
        this.field.shard.put(frame(x,y+.12,e.z+.1,.16,.22,.16),'#fff0ac')
      }
      if (frostLine?.tripped.has(e.id)) {
        const x = e.x - w*.5 - .46
        this.shuttleBrush.stamp('knot',x,y+.11,e.z,1.06,.82,1.06,0,.84,0,'#8572db',1)
        this.shuttleBrush.stamp('aster',x,y+.14,e.z,.31,.3,.31,0,.84,0,'#fff1b1',1)
      }
      this.bars.put(this.billboard(e.x,y,e.z,w+.07,h+.075),'#26343b');if(ratio>.003)this.bars.put(this.billboard(e.x-(1-ratio)*w*.5,y+.009,e.z+.009,w*ratio,h),hit>.45?'#fff6c8':k==='stag'?'#f2b882':k==='hex'?'#ef98bc':'#f58c7d')
    }
    for(const [id,m] of this.walkers)if(m.tick!==this.tick)this.walkers.delete(id)
  }
  private lamp(s:State){const b=s.beacon;if(!b)return;const c=b.lit?'#c9ffe1':'#65decc',y=1.11+.035*Math.sin(this.time*3),v=b.lit?1.14:.56+.35*b.progress;this.field.lamp.put(frame(b.x,0,b.z));this.shadow(b.x,b.z,.95,1,0);this.field.flame.put(frame(b.x,y,b.z,v,v,v,this.time*.8));this.glow(b.x,y,b.z,b.lit?2.2:1.1,c,.53);this.signals.put(frame(b.x,.057,b.z,b.radius*2,1,b.radius*2),c,5,b.progress);if(s.surge>0)this.ring(s.player.x,s.player.z,.81,c,.65,.039)}
  private reaction(f:Effect,u:number){const a=1-u,x=f.x,z=f.z,k=f.cue;if(!k)return;const color=({ignition:'#ff9757',shatter:'#a6f1ff',chain:'#d5a8ff',parry:'#ffd390',break:'#f6bf6e',beacon:'#98ffda'})[k];this.glow(x,1,z,1.3+.7*a,color,.8*a)
    if(k==='chain'&&f.to){const dx=f.to.x-x,dz=f.to.z-z,l=Math.hypot(dx,dz)||1;let px=x,pz=z;for(let i=1;i<=5;i++){const p=i/5,off=i===5?0:(hash(f.id+i*7)-.5)*.53,nx=x+dx*p-dz/l*off,nz=z+dz*p+dx/l*off;this.field.shard.put(frame((px+nx)/2,1.02,(pz+nz)/2,.052*a,.058*a,Math.hypot(nx-px,nz-pz)*.59,Math.atan2(nx-px,nz-pz)),color);px=nx;pz=nz}return}
    const n=k==='shatter'?11:k==='break'?8:k==='parry'?5:12,r=k==='ignition'?f.size:k==='beacon'?f.size:1.08;this.ring(x,z,(.25+u*.75)*r,color,a,k==='parry'?.085:.042);for(let i=0;i<n;i++){const g=i*TAU/n+f.id,b=r*(.26+.75*u);this.field.shard.put(frame(x+Math.sin(g)*b,.23+Math.sin(Math.PI*u)*(k==='beacon'?1.65:.83),z+Math.cos(g)*b,.064*a,(k==='shatter'?.36:k==='beacon'?.28:.12)*a,.13*a,g,-.42),color)}
  }
  private effect(f:Effect,s:State){const u=clamp(f.age/Math.max(.001,f.life)),a=1-u,c=sparkColor[f.kind],sz=f.size,k=f.kind,x=f.x,z=f.z,t=this.time
    if(f.frostBirth && f.to){
      const end=f.to
      for(let j=0;j<4;j++){
        const v=this.motion?clamp(u*1.28-j*.08):(j+1)/4
        this.glow(x+(end.x-x)*v,3.5-2.2*v,z+(end.z-z)*v,.60-j*.09,'#bde9fd',a*.85)
      }
      return
    }
    if(f.mistCue==='echo' && f.to){
      const progress=this.motion?u:1
      this.glow(x+(f.to.x-x)*progress,1.4,z+(f.to.z-z)*progress,.86,'#aaf9e6',a)
      return
    }
    if(f.mistCue==='extract'){
      for(let i=0;i<sz;i++)this.field.shard.put(frame(x+(i-(sz-1)/2)*(.28+.46*u),1.3+(this.motion?u:0),z,.1*a,.56*a,.12,0,0,(i-1)*.45),'#ffe1a1')
      return
    }
    if (f.antlerCue) {
      if (f.antlerCue === 'frostWeave') {
        const spread = this.motion ? .22 + u*.76 : .61
        for (const side of [-1,1]) {
          this.antlerShard.put(frame(x+side*spread,1.14,z,.82*a,.88*a,.82*a,side*.88,-.6,side*.4))
        }
        this.shuttleBrush.stamp('aster',x,1.22,z,.62,.62,.62,0,-.9,0,'#fff0bb',a)
      } else if (f.antlerCue === 'antlerCatch') {
        const dest = s.player, v = this.motion ? u : 1
        this.antlerShard.put(frame(x+(dest.x-x)*v,.4+v*.83,z+(dest.z-z)*v,.85*a,.85*a,.85*a,.32,-v,0))
      } else if (f.antlerCue === 'antlerHit' || f.antlerCue === 'antlerFall') {
        const v = this.motion ? u : .4
        for (let j=0;j<6;j++) {
          const yaw = f.id*.7+j*2.4, d=(.16+v*.72)*(j%2?.68:1)
          this.forkBrush.stamp('rubble',x+Math.sin(yaw)*d,.60+Math.sin(v*Math.PI)*.51,z+Math.cos(yaw)*d,
            .29,.35,.19,yaw,v*2,j*.3,j%2?'#bce7e6':'#f4d7ac',a)
        }
      }
      return
    }
    if(k==='blast'&&f.kilnCue){paintKilnCue(this.kilnBrush,f,this.motion,s.technique.kiln?.beats);return}
    if(k==='blast'&&f.plumeCue){paintPlumeCue(this.plumeBrush,f,this.motion);return}
    if(f.cartCue){if(this.cartMeshes)paintCartCue(this.cartBrush,f,this.motion);return}
    if(f.mirrorCue){paintBreak(this.mirrorBrush,f,this.motion);return}
    if(f.lootModel){const w=f.lootModel,py=this.motion?.54+1.05*Math.sin(Math.min(1,u*1.5)*Math.PI*.5):1.29;this.trophies[w].put(frame(x,py,z,1.12,1.12,1.12,this.motion?u*.9:.32));this.glow(x,py,z,2.6,'#ffdb94',a*.69);return}
    if(f.ferryCue){
      if (f.ferryCue==='hookStrike') this.ring(x,z,.9+u*.4,'#91e4db',a)
      if(f.ferryCue==='ravenLand')for(let j=0;j<6;j++){
        const a=j*TAU/6,d=.29+(this.motion?f.age*2:.12)
        this.forkBrush.stamp('plumage',f.x+Math.sin(a)*d,.14,f.z+Math.cos(a)*d,.22,.14,.36,a,.8,0,'#d8c7a4',1-f.age/f.life)
      }
      return
    }
    if(f.forkCue){paintForkImpact(this.forkBrush,f,this.motion);return}
    if(k==='blast'&&f.bellCue){paintBellCue(this.bellBrush,f,this.motion);return}
    if(k==='blast'&&f.shuttleCue){paintShuttleCue(this.shuttleBrush,f,this.motion);return}
    if(f.frontierCue==='bloom'||f.frontierCue==='prism'){paintDischarge(this.brush,f,this.motion);return}
    if(f.frontierCue){paintFrontier(this.brush,f,this.motion);return}
    if(f.formCue){paintForm(this.brush,formMarks(f,s.element,this.motion));return}
    if(k==='invoke'||k==='impact')return
    if(f.cue){this.reaction(f,u);return}
    if((k==='hit'||k==='hurt'||k==='heal')&&f.value){
      const n=(k==='hurt'?'-':k==='heal'?'+':'')+f.value,v=Math.max(.76,this.span/24),bold=k==='hurt'||!f.contact?.kiln&&(f.contact?.tone==='heavy'||f.value>=50),sz=(bold?.79:.61)*v*(1+.18*Math.max(0,1-u*5)),up=(s.enemies.some(e=>isLord(e.kind)&&Math.hypot(f.x-e.x,f.z-e.z)<1.8)?3.95:1.78)+.85*u,fade=clamp((1-u)*4),offset=hash(f.id)*.4-.2
      for(let j=0;j<n.length;j++){const char=n[j],glyph=char==='+'?10:char==='-'?11:Number(char);this.digits.put(this.billboard(x+offset+(j-(n.length-1)*.5)*sz*.49,up,z+.04,sz,sz),k==='hurt'?'#ff9380':k==='heal'?jade:f.contact?.tone==='guard'?'#b0babe':bold?'#ffdf8c':'#fff6df',glyph,fade)}
    }
    if(k==='hit'&&(f.contact?.plume||f.contact?.kiln))return
    if(k==='muzzle'&&s.frame==='wheel'){
      const yaw=f.angle??s.player.angle,dx=Math.sin(yaw),dz=Math.cos(yaw),xx=x+dx*.71+dz*.53,zz=z+dz*.71-dx*.53
      this.brush.mesh('crescent',xx,1.12,zz,.77,.64,.77,yaw+(this.motion?u*.48:0),-.14,.22,KIT_INK[s.element],a*.85)
      this.glow(xx,1.15,zz,.88,KIT_INK[s.element],a*.36);return
    }
    if(k==='muzzle'){const dx=Math.sin(s.player.angle),dz=Math.cos(s.player.angle),xx=x+dx*.93,zz=z+dz*.93;this.glow(xx,1.10,zz,1.35*a+.25,c,.84*a);this.shapes.spark.put(frame(xx,1.08,zz,.11*a,.12*a,.32*a,s.player.angle),ivory);return}
    if(k==='hit'&&f.contact){if(f.contact.tone==='guard')return;const heavy=f.contact.tone==='heavy',burst=1-clamp(f.age/(heavy?.21:.14)),dir=f.contact.angle
      for(let i=-1;i<=1&&burst>0;i++){const g=dir+i*.48,r=(heavy?.48:.30)+(1-burst)*.45;this.field.shard.put(frame(x+Math.sin(g)*r,.84+Math.abs(i)*.16,z+Math.cos(g)*r,.054*burst,.066*burst,(heavy?.62:.32)*burst,g,-.17),i?ivory:KIT_INK[s.element])}
    }
    if(k==='hit')this.glow(x,.72,z,1.32*a+.2,c,a*.78)
    const ground=k!=='hit'&&k!=='dash';if(ground){const wave=k==='spawn'?.45+.6*u:k==='heal'?.32+.58*u:.13+.87*(1-a*a);this.ring(x,z,Math.max(.25,sz)*wave,c,a**.68,k==='nova'||k==='blast'?.032:.045,f.id);if(k==='nova'||k==='perfect'||k==='clear')this.ring(x,z,sz*(.06+.80*u),k==='perfect'?jade:ivory,a*.8,.019,-t*.2)}
    const n=k==='nova'?26:k==='clear'?22:k==='blast'?16:k==='hit'?7:k==='dash'?6:k==='spawn'?8:12
    for(let i=0;i<n;i++){const h=hash(f.id+i*37),angle=(i+.42*h)*TAU/n+f.id,rad=(k==='nova'||k==='blast'?sz:Math.min(2.6,sz))*(k==='spawn'?.94-.4*u:(1-a*a)*(.38+.65*h));const y=k==='hit'?.58+.41*h+.47*Math.sin(u*Math.PI):k==='spawn'?.09+u*(.5+h):.16+(k==='blast'?.7:.95)*Math.sin(u*Math.PI)*(.28+.85*h);let xx=x+Math.sin(angle)*rad,zz=z+Math.cos(angle)*rad
      if(k==='dash'){xx-=s.player.dx*u*.43;zz-=s.player.dz*u*.43}
      const w=(k==='hit'?.075:.065)*(.66+.7*h)*a;this.shapes.spark.put(frame(xx,y,zz,w,w*(k==='heal'||k==='spawn'?2.9:1.45),w*(k==='nova'||k==='hit'?3.8:1.9),angle,-.34),i%4===1?ivory:c)
    }
  }
  draw(s:State,dt:number):void {if(this.freed)return;dt=Number.isFinite(dt)?clamp(dt,0,.13):0;const stage=clamp(Math.floor(s.stage),0,2),region=s.ferry?'ferry':stage===1?s.route:'classic',changed=stage!==this.stage||region!==this.region,fresh=changed||s.elapsed<this.elapsed
    if(changed){this.region=region;if(this.land){this.scene.remove(this.land.root);this.land.dispose()}this.stage=stage;this.land=region==='ferry'?ferryLandscape():scenery(stage,region);this.scene.add(this.land.root);this.scene.background=new T.Color(this.land.sky);this.scene.fog=new T.Fog(this.land.mist,43,65);this.rim.color.set(stage===1?'#dbb6f4':stage===2?'#92eedc':'#b2ddd6');this.sun.color.set(stage===1?'#ffdfda':stage===2?'#fff0d6':'#ffe4bf')}
    if(fresh){this.time=0;this.walkers.clear();this.lastTrail=-100;for(const tr of this.trails)tr.t=-100}this.elapsed=s.elapsed;this.time+=dt;const t=this.time,resize=this.resize();this.cameraFor(s,dt,resize||fresh);if(this.motion){let impact=0;for(const f of s.fx){if(f.age<.16){const force=f.kind==='impact'?.18:f.kind==='hurt'?.14:f.kind==='nova'||f.kind==='perfect'?.075:f.contact?.tone==='heavy'&&!f.contact.plume&&!f.contact.kiln ? .052:0;impact=Math.max(impact,(1-f.age/.16)**2*force)}}if(impact){this.camera.position.x+=Math.sin(t*91)*impact;this.camera.position.z+=Math.sin(t*72)*impact*.66;this.camera.updateMatrixWorld()}}this.land!.update(region==='ferry' && !this.motion ? 0 : t)
    if(!this.plume&&s.bowSkill==='reversePlume'&&s.frame==='bow')this.preparePlume()
    for(const b of this.batches)b.n=0
    this.contacts.clear();for(const f of s.fx)if(f.contact&&f.contact.tone!=='guard'&&f.age<.16){
      const old=this.contacts.get(f.contact.target)
      if(old?.age===f.age&&!!old.contact?.kiln!==!!f.contact.kiln){if(!f.contact.kiln)this.contacts.set(f.contact.target,f);continue}
      if(!old||old.age>f.age||f.contact.tone==='heavy')this.contacts.set(f.contact.target,f)
    }
    const refuge=roostRefuge(s.warnings)
    if (refuge) this.markRoostOpening(refuge.opening.x,refuge.opening.z)
    for(const w of s.warnings){const progress=1-clamp(w.time/Math.max(.001,w.total)),color=w.dodged?jade:w.pattern==='volley'?'#f078b8':'#ff775c',a=Math.atan2(w.dx,w.dz)
      if(w.frostVolley){
        const ink=w.frostVolley==='shade'?'#dc9ce8':'#ff936f'
        for(const ray of frostRays(w,w.frostVolley)){
          this.danger.put(frame(ray.x+ray.dx*w.length/2,.079,ray.z+ray.dz*w.length/2,
            2*w.radius,1,w.length,ray.angle),ink,2,progress,w.radius,w.length)
        }
        continue
      }
      paintForkTell(this.forkBrush,w,this.motion)
      if(w.shape==='ring')this.danger.put(frame(w.x,.077,w.z,2*w.radius,1,2*w.radius),color,6,progress,(w.inner??0)/w.radius)
      else if(w.shape==='cross'){for(const axis of [a,a+Math.PI/2])this.danger.put(frame(w.x,.079,w.z,2*w.radius,1,w.length,axis),w.dodged?jade:'#ef7998',2,progress,w.radius,w.length)}
      else if(w.shape==='disc')this.danger.put(frame(w.x,.077,w.z,2*w.radius,1,2*w.radius,a),color,0,progress)
      else {const l=Math.max(.015,w.length);this.danger.put(frame(w.x+Math.sin(a)*l*.5,.079,w.z+Math.cos(a)*l*.5,2*w.radius,1,l,a),color,w.pattern==='volley'?2:1,progress,w.radius,l)}
    }
    const swarm=roostSwarm(s)
    if(swarm){
      if(!this.cartMeshes)this.prepareCart()
      paintRoostSwarm(this.cartBrush,swarm,s.elapsed,this.motion)
    }
    if (s.cart) {
      if (!this.cartMeshes) this.prepareCart()
      paintCart(this.cartBrush,s.cart,s.cartOrder,s.elapsed,this.motion)
      this.shadow(s.cart.x,s.cart.z,1.97,2.1,0,.62)
    }
    if(s.mirror)for(const p of s.mirror.posts)paintPost(this.mirrorBrush,p,s.player,s.enemies.some(e=>e.id===p.guard&&e.hp>0)&&s.enemies.some(e=>e.id===s.mirror!.lord&&e.hp>0))
    if(mistScouting(s)){
      if(s.mistFormation){
        for(const {kind,x,z} of mistFormations[s.mistFormation]){
          const yaw=Math.atan2(-x,-z)
          if(kind==='hound'){
            for(const side of [-1,1])this.glow(x+side*.15*Math.cos(yaw),.59,z-side*.15*Math.sin(yaw),.33,'#ffcf84',.9)
          }else{
            for(const part of this.actors[kind])part.put(frame(x,.05,z,.87,.87,.87,yaw),undefined,-.68)
          }
        }
      }else{
        for(const {x,z} of scatteredMothTracks(s)){
          for(const part of this.actors.moth)part.put(frame(x,.26,z,.87,.87,.87,Math.atan2(-x,-z)),undefined,-.68)
        }
      }
    }
    if(hasMistFinds(s))for(const {id,x,z} of MIST_FINDS) {
      const bell=id==='twinBell',ink=bell?'#92e3d3':'#ffd394'
      this.ring(x,z,MIST.pickup,ink,.8,.055)
      this.glow(x,.45,z,1.4,ink,.45)
      if(bell)for(const side of [-1,1])this.bellBrush.stamp('pendant',x+side*.25,.66,z,.86,.86,.86,0,0,side*.2,ink,1)
      else for(const side of [-1,0,1])this.field.shard.put(frame(x+side*.2,.57,z,.12,.76,.12,0,0,-side*.22),ink)
    }
    const gear=s.mistGear
    if(gear?.id==='twinBell'){
      const one=s.enemies.find(e=>e.id===gear.first),two=s.enemies.find(e=>e.id===gear.second)
      if(one)this.glow(one.x,1.4,one.z,.58,'#88e1d0',.78)
      if(one && two){
        this.glow(two.x,1.4,two.z,.58,'#88e1d0',.78)
        const dx=two.x-one.x,dz=two.z-one.z
        this.shapes.spark.put(frame((one.x+two.x)/2,1.4,(one.z+two.z)/2,.055,.045,Math.hypot(dx,dz)/2,Math.atan2(dx,dz)),'#94decf')
      }
    }else if(gear?.id==='rendNail'){
      for(const e of s.enemies)for(let n=0;n<(e.nails??0);n++)
        this.field.shard.put(frame(e.x+(n-1)*.24,tall[e.kind]+.28,e.z,.08,.34,.08,0,0,-.24),'#ffd394')
    }
    if(s.bell.floor)paintBellFloor(this.bellBrush,s.bell.floor,this.motion)
    if(s.bell.seed)paintBellSeed(this.bellBrush,s.bell.seed,this.motion)
    if(s.technique.kiln)paintKiln(this.kilnBrush,s.technique.kiln,this.motion)
    if(s.technique.plume)paintPlumeAnchor(this.plumeBrush,s.technique.plume,this.motion)
    const piece = s.kit.antler
    if (piece?.phase === 'fallen') {
      const t = this.motion ? Math.min(1,(ANTLER.life-piece.life)/.22) : 1
      const x = piece.origin.x+(piece.x-piece.origin.x)*t, z=piece.origin.z+(piece.z-piece.origin.z)*t
      const height = .22+.45*(1-t)+.56*Math.sin(t*Math.PI)
      this.antlerShard.put(frame(x,height,z,1.55,1.55,1.55,.12+(1-t)*.55,-.84,(1-t)*1.8-.18))
      this.shadow(piece.x,piece.z,.90,.63,.28,.45)
      this.glow(piece.x,.22,piece.z,1.52,'#abe1d6',piece.life<.7?.30:.46)
    }
    paintShuttleField(this.shuttleBrush,s.shuttle,this.motion)
    if(s.prismOrder && s.stage===1 && s.wave===2 && s.landmark) paintPrismRails(this.brush,s.landmark,s.prismOrder)
    if(s.landmark)paintLandmark(this.brush,s.landmark,s.elapsed,this.motion)
    this.lamp(s);this.player(s,dt);this.enemy(s,dt);if(s.art.cast)paintArt(this.brush,s.art.cast,this.motion)
    if (s.kit.opening) {
      const marked=s.enemies.find(e=>e.id===s.kit.opening!.enemy)
      if (marked) this.glow(marked.x,.14,marked.z,1.8,'#87dfda',.55)
    }
    const decoy=s.kit.decoy
    if(decoy){
      const scale=Math.min(1,decoy.left*5)*.52, parts=this.actors.raven
      for(const part of parts)part.put(frame(decoy.x,.02,decoy.z,scale,scale,scale,-.55),'#b5c3bd')
      this.shadow(decoy.x,decoy.z,1.24,.89,-.55)
    }
    if (s.moorings) this.drawMoorings(s.moorings)
    const move=s.raven
    if (move && (move.phase==='wind'||move.phase==='fly')) {
      const start=move.phase==='fly'?s.enemies.find(e=>e.kind==='raven')??move.from:move.from
      const dx=move.to.x-start.x,dz=move.to.z-start.z,len=Math.hypot(dx,dz),a=Math.atan2(dx,dz)
      if(len>.02)this.danger.put(frame(start.x+dx*.5,.079,start.z+dz*.5,RAVEN.width*2,1,len,a),'#e45e43',1,.25,RAVEN.width,len)
      for(let j=-2;j<=2;j++)this.forkBrush.stamp('plumage',move.to.x+Math.cos(a)*j*.19,.19,move.to.z-Math.sin(a)*j*.19,.28,.5,.66,a+j*.21,1.05,0,'#eddeb1',1)
    }
    for(const sh of s.shots){const hostile=sh.hostile,a=Math.atan2(sh.vx,sh.vz),y=hostile?.76:.86,sz=hostile?Math.max(1,sh.radius/.23):sh.charged?1.8:1
      if (sh.antlerShot && sh.primary) {
        this.antlerShard.put(frame(sh.x,y,sh.z,.59,.78,.59,a,1.3,0))
        this.glow(sh.x,y,sh.z,1.22,'#d0efdf',.55)
      }
      if(sh.frostVolley){
        const ink=sh.frostVolley==='shade'?'#edb7fb':'#ffd19f'
        this.field.shard.put(frame(sh.x,y,sh.z,.13,.13,.42,a),ink)
        this.glow(sh.x,y,sh.z,.88,ink,.65)
        this.shadow(sh.x,sh.z,.34,.49,a,.34)
        continue
      }
      if(sh.ravenFeather){
        this.forkBrush.stamp('plumage',sh.x,.70,sh.z,.38,.40,.79,a,.3,0,'#e6a079',1)
        this.shadow(sh.x,sh.z,.40,.62,a);continue
      }
      if(!hostile&&(sh.wheel||sh.flourish)){
        paintForm(this.brush,flightMarks(sh,s.element,s.elapsed,this.motion))
        if(sh.wheel)continue
      }
      const bolt=hostile?this.shapes.curse:s.element==='cinder'?this.shapes.arrow:this.field[s.element==='rime'?'rimeShot':'arcShot'];bolt.put(frame(sh.x,y,sh.z,sz,sz,sz,a,0,hostile?t*7:0));this.glow(sh.x,y,sh.z,hostile?1.15:.69,hostile?rose:KIT_INK[s.element],hostile?.68:.49)
      if(sh.charged){for(let j=0;j<5;j++){const d=j*.31;this.glow(sh.x-Math.sin(a)*d,y,sh.z-Math.cos(a)*d,1.05-j*.11,jade,.78-j*.11)}}
      if(hostile)this.shadow(sh.x,sh.z,.40,.50,a,.32)
    }
    for(const d of s.drops){const heart=d.kind==='heart',y=.32+.075*Math.sin(d.age*4+d.id)+.18*Math.max(0,1-d.age*3),a=heart?.28*Math.sin(t*2+d.id):t*2+d.id;this.shapes[d.kind].put(frame(d.x,y,d.z,1.12,1.12,1.12,a));this.shadow(d.x,d.z,.51,.47,0,.37);this.glow(d.x,y,d.z,.97,heart?'#ff91a5':amber,.47);this.ring(d.x,d.z,.26,heart?'#ffd1c0':'#ffdc8f',.51,.055)}
    for(const f of s.fx)this.effect(f,s)
    for(const lamp of this.land!.lamps)this.glow(lamp.x,lamp.y,lamp.z,lamp.size,lamp.color,.51+.075*Math.sin(t*5+lamp.z))
    for(let i=0;i<this.motes.length;i++){const m=this.motes[i],x=m.x+.35*Math.sin(t*.49+m.a),z=m.z+.29*Math.cos(t*.43+m.a),y=m.y+.19*Math.sin(t*.71+m.a),f=.5+.5*Math.sin(t*.96+m.a*4);if(f<.13)continue;const c=stage===1?'#d4b8ed':stage===2?'#c2ece1':'#ffdf8a';this.shapes.spark.put(frame(x,y,z,.026*f,.043*f,.023*f,t+m.a),c);if(i%3===0)this.glow(x,y,z,.41,c,.28*f)}
    for(const b of this.batches)b.flush();this.renderer.render(this.scene,this.camera)
  }
  dispose():void {if(this.freed)return;this.freed=true;this.land?.dispose();this.walkers.clear();this.glyphs.dispose();for(const b of this.batches)b.dispose();for(const m of this.materials)m.dispose();this.scene.clear();this.renderer.dispose();this.renderer.forceContextLoss()}
}
